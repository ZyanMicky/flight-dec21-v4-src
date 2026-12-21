// mission-chain.js — 16 kinds of job the archipelago asks of one morphing
// plane. Missions chain: finish one, the next is already on the radio, and
// most of them quietly demand a different wing form than the last.
export const MISSION_KINDS = [
  { id: "ring-run", name: "Ring run", form: "dart", goal: "thread 3 narrow rings" },
  { id: "thermal-climb", name: "Thermal climb", form: "glider", goal: "gain 400 ft in a thermal" },
  { id: "short-strip", name: "Short strip", form: "stol", goal: "land on a short runway" },
  { id: "sea-rescue", name: "Sea rescue", form: "hydro", goal: "ditch by a castaway, pick them up" },
  { id: "mail-drop", name: "Mail drop", form: "stol", goal: "drop mail over a village" },
  { id: "cargo-haul", name: "Cargo haul", form: "glider", goal: "haul cargo island to island" },
  { id: "storm-skirt", name: "Storm skirt", form: "dart", goal: "cross the storm edge and live" },
  { id: "lighthouse", name: "Lighthouse pass", form: "glider", goal: "circle a lighthouse low" },
  { id: "dock-swap", name: "Dock swap", form: "stol", goal: "swap a borrowed part at a sky-dock" },
  { id: "fuel-dash", name: "Fuel dash", form: "dart", goal: "reach a runway before the tank dries" },
  { id: "photo-pass", name: "Photo pass", form: "glider", goal: "slow pass over the reef" },
  { id: "water-takeoff", name: "Water takeoff", form: "hydro", goal: "take off from open sea" },
  { id: "night-ferry", name: "Dusk ferry", form: "stol", goal: "land before dark" },
  { id: "fault-ferry", name: "Limp home", form: "glider", goal: "land with a fault aboard" },
  { id: "combo-chain", name: "Combo chain", form: "dart", goal: "5 rings without breaking combo" },
  { id: "homecoming", name: "Homecoming", form: "stol", goal: "land at Home island to win" },
];

export function makeMission(index, world) {
  const kind = MISSION_KINDS[index % MISSION_KINDS.length];
  const targets = {
    "ring-run": world.rings[0], "combo-chain": world.rings[6],
    "thermal-climb": world.thermals[0], "photo-pass": world.thermals[3],
    "short-strip": world.runways[1], "fuel-dash": world.runways[3],
    "night-ferry": world.runways[5], "fault-ferry": world.runways[2],
    "homecoming": world.runways[7], "sea-rescue": world.castaways[0],
    "water-takeoff": world.castaways[1], "dock-swap": world.docks[0],
    "mail-drop": world.islands[3], "cargo-haul": world.islands[6],
    "lighthouse": world.islands[7], "storm-skirt": world.storm,
  };
  const t = targets[kind.id] || world.islands[0];
  return { index, kind: kind.id, name: kind.name, form: kind.form,
    goal: kind.goal, x: t.x, z: t.z, alt: t.alt ?? 320,
    progress: 0, need: kind.id === "combo-chain" ? 5 : kind.id === "ring-run" ? 3 : 1,
    done: false };
}

export function missionBrief(m) {
  return "MISSION " + (m.index + 1) + " · " + m.name.toUpperCase() +
    " — " + m.goal + "  [wings: " + m.form.toUpperCase() + "]";
}

// Returns true when the active mission completes this tick.
export function checkMission(state, dt) {
  const m = state.mission, p = state.plane;
  const dist = Math.hypot(p.x - m.x, p.z - m.z);
  let done = false;
  switch (m.kind) {
    case "ring-run": case "combo-chain":
      m.progress = Math.min(m.need, state.ringsTaken);
      done = state.ringsTaken >= m.need; break;
    case "thermal-climb":
      if (state.inThermal) m.progress += dt * state.thermalLift;
      done = m.progress >= 26; break;
    case "short-strip": case "fuel-dash": case "night-ferry":
    case "fault-ferry": case "homecoming":
      done = state.landed && dist < 900 &&
        (m.kind !== "fault-ferry" || p.faults.length > 0 || state.swapsAtDock > 0);
      break;
    case "sea-rescue":
      done = state.rescued > 0; break;
    case "water-takeoff":
      done = state.waterTakeoffs > 0; break;
    case "dock-swap":
      done = state.swapsAtDock > 0; break;
    case "storm-skirt":
      done = state.stormCrossed; break;
    default:
      done = dist < 520 && Math.abs(p.alt - m.alt) < 260;
  }
  if (done && !m.done) {
    m.done = true;
    state.score += 400 + state.combo * 25;
    state.events.push({ kind: "mission",
      text: "✓ " + m.name + " complete  +" + (400 + state.combo * 25), t: 0 });
  }
  return done;
}
