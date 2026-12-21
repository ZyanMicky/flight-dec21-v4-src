// flight-model.js — throttle/turn discipline, stall, wind, fuel, hull,
// thermals, storm shear, landings, ditchings and the ways a sortie ends.
import { formById, morphStep } from "./wing-forms.js";
import { handlingWithFaultsAndParts, inflictFault } from "./faults-and-parts.js";
import { groundHeightAt, nearestRunway } from "./archipelago-world.js";

export function newPlane() {
  return {
    x: -1500, z: -1500, alt: 620, heading: Math.PI * 0.25, speed: 96,
    throttle: 0.62, pitch: 0, roll: 0, form: "glider",
    spanNow: 1.55, sweepNow: 0.08, floatNow: 0, morphing: false,
    fuel: 100, hull: 100, faults: [], swaps: 0,
    parts: { wing: "wing-2", engine: "engine-1", tail: "tail-2", gear: "gear-0" },
    stalled: false, onWater: false, landed: false, dead: "",
  };
}

export function stepFlight(state, input, dt) {
  const p = state.plane, world = state.world;
  const form = formById(p.form);
  const h = handlingWithFaultsAndParts(p);
  morphStep(p, dt);
  if (p.dead) return;

  // Controls answer at every speed, but faults lean on the stick.
  const authority = Math.min(1, p.speed / 70);
  p.roll += ((input.roll * 0.95 + h.rollBias) * authority - p.roll) * Math.min(1, dt * 4);
  p.pitch += ((input.pitch * 0.5 + h.pitchBias) - p.pitch) * Math.min(1, dt * 3);
  p.throttle = Math.max(0, Math.min(1, p.throttle + input.throttle * dt * 0.55));

  const stallSpeed = form.stall + h.stall;
  p.stalled = p.speed < stallSpeed && !p.landed && !p.onWater;
  const gLoad = 1 + Math.abs(p.roll) * (p.speed / 90);
  if (gLoad > h.gLimit && state.rng() < dt * 0.25) {
    inflictFault(p, state.rng, state.events, "overstressed the patched airframe");
    p.hull -= 6;
  }

  // Speed: thrust vs drag vs gravity; the DART is fast, the HYDRO drags.
  const thrust = p.throttle * 46 * h.thrust * (p.fuel > 0 ? 1 : 0);
  const drag = (p.speed * p.speed) / 900 * form.drag * h.drag +
    (input.brake ? 26 : 0) + (p.onWater ? 30 : 0);
  const gravity = -p.pitch * 34;
  p.speed = Math.max(0, Math.min(form.topSpeed + 30,
    p.speed + (thrust - drag + gravity) * dt));

  // Heading from bank; wind pushes the whole archipelago sideways.
  p.heading += p.roll * form.turn * h.turn * authority * dt * 0.55;
  const windX = state.wind.x, windZ = state.wind.z;
  const vx = Math.sin(p.heading) * p.speed * 1.7 + windX;
  const vz = -Math.cos(p.heading) * p.speed * 1.7 + windZ;
  if (!p.landed) { p.x += vx * dt; p.z += vz * dt; }

  // Lift, thermals (GLIDER rides them best), storm shear.
  let climb = (p.pitch * p.speed * 0.55 + (p.speed - stallSpeed) * 0.16) *
    form.lift * h.lift;
  state.inThermal = false; state.thermalLift = 0;
  for (const th of world.thermals) {
    if (Math.hypot(p.x - th.x, p.z - th.z) < th.radius) {
      const gain = th.lift * (p.form === "glider" ? 2.4 : 0.7);
      climb += gain; state.inThermal = true; state.thermalLift = gain;
    }
  }
  const stormDist = Math.hypot(p.x - world.storm.x, p.z - world.storm.z);
  state.inStorm = stormDist < world.storm.radius;
  if (state.inStorm) {
    climb += Math.sin(state.time * 2.7) * 26;
    p.roll += Math.sin(state.time * 3.9) * dt * 0.5;
    if (!state.stormCrossed && stormDist < world.storm.radius * 0.55) {
      state.stormCrossed = true;
      inflictFault(p, state.rng, state.events, "hail in the storm core");
      p.hull -= 9;
    }
  }
  if (p.stalled) climb = -46;
  if (!p.landed && !p.onWater) p.alt += climb * dt;
  state.climbRate = climb;

  // Fuel burns with throttle; a weep makes every minute a decision.
  p.fuel = Math.max(0, p.fuel - dt * (0.32 + p.throttle * 1.15 + h.leak));
  state.timer -= dt;
  if (p.fuel <= 0 && p.alt > 40) {
    state.events.push({ kind: "warn", text: "TANK DRY — glide her in!", t: 0 });
  }

  // Rings: narrow ones want the DART, wide ones forgive any wing.
  for (const ring of world.rings) {
    if (ring.taken) continue;
    const d = Math.hypot(p.x - ring.x, p.z - ring.z);
    if (d < ring.radius && Math.abs(p.alt - ring.alt) < ring.radius) {
      if (ring.narrow && p.form !== "dart") {
        state.events.push({ kind: "warn",
          text: "Too wide for that ring — fold to DART [1]", t: 0 });
        ring.taken = true; state.combo = 0;
      } else {
        ring.taken = true; state.ringsTaken += 1; state.combo += 1;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const pts = 120 + state.combo * 30;
        state.score += pts;
        state.events.push({ kind: "ring",
          text: "RING +" + pts + "  combo ×" + state.combo, t: 0 });
      }
    }
  }

  // Ground, water, runway: land, ditch, rescue — or break her.
  const ground = groundHeightAt(world, p.x, p.z);
  const { runway, dist: rwyDist } = nearestRunway(world, p.x, p.z);
  state.nearRunway = runway; state.runwayDist = rwyDist;
  if (p.alt <= Math.max(ground, 0) + 12 && climb < 14) {
    const overWater = ground < 3;
    const gentle = p.speed < 78 && Math.abs(p.roll) < 0.45 && climb > -34;
    if (overWater && p.form === "hydro" && gentle) {
      if (!p.onWater) {
        p.onWater = true; p.alt = 2;
        state.events.push({ kind: "note",
          text: "On the floats — taxi to the castaway, throttle to take off", t: 0 });
        for (const c of world.castaways) {
          if (!c.rescued && Math.hypot(p.x - c.x, p.z - c.z) < 700) {
            c.rescued = true; state.rescued += 1; state.score += 650;
            state.events.push({ kind: "mission",
              text: "✓ Castaway aboard +" + 650 + " — she rides the float home", t: 0 });
          }
        }
      }
      p.speed = Math.max(0, p.speed - dt * 18);
      if (p.throttle > 0.75 && p.speed > 52) {
        p.onWater = false; p.alt = 30; state.waterTakeoffs += 1;
        state.events.push({ kind: "note", text: "Off the water — HYDRO earns her keep", t: 0 });
      }
    } else if (!overWater && rwyDist < 620 && gentle &&
               (p.form === "stol" || !runway.short || p.speed < 56)) {
      if (!p.landed) {
        p.landed = true; state.landed = true; p.alt = runway.alt;
        state.score += 500;
        state.events.push({ kind: "mission",
          text: "✓ Landed " + runway.id + " (" + runway.island + ") +500", t: 0 });
      }
      p.speed = Math.max(0, p.speed - dt * 22);
      if (p.throttle > 0.8 && p.speed > 48) {
        p.landed = false; state.landed = false; p.alt += 26;
      }
    } else if (!p.landed && !p.onWater) {
      p.hull -= gentle ? 16 : 44;
      inflictFault(p, state.rng, state.events,
        overWater ? "ditched without floats" : "hard arrival off-strip");
      p.alt = Math.max(ground, 0) + 46; p.speed = Math.max(p.speed, 62);
      state.combo = 0;
      if (p.hull <= 0) p.dead = "Hull broken — the archipelago keeps her.";
    }
  }
  if (p.hull <= 0) p.dead = "Hull broken — the archipelago keeps her.";
  if (state.timer <= 0) p.dead = "Dark fell — sortie over.";
  if (p.fuel <= 0 && p.alt <= 6 && !p.landed && !p.onWater) {
    p.dead = "Out of fuel, out of sky.";
  }
  state.handling = h;
  state.stallSpeed = stallSpeed;
}
