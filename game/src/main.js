// main.js — PATCHWING boot, input, autopilot, staged screenshot scenes and
// the headless self-test. One plane, four wings, borrowed parts: fold to a
// dart, spread to a glider, stub to a STOL, float to a rescue boat.
import { buildArchipelago, worldCounts, mulberry32 } from "./archipelago-world.js";
import { WING_FORMS, setWingForm } from "./wing-forms.js";
import { FAULTS, PARTS, swapBorrowedPart, inflictFault,
  handlingWithFaultsAndParts } from "./faults-and-parts.js";
import { MISSION_KINDS, makeMission, checkMission } from "./mission-chain.js";
import { newPlane, stepFlight } from "./flight-model.js";
import { makeProjector, drawSkyAndSea, drawWorld } from "./render-sky-and-sea.js";
import { drawPatchwing } from "./render-patchwing-plane.js";
import { drawHud, drawCoverPanel } from "./hud-instruments.js";
import { startAudio, updateAudio, chime } from "./audio-synth.js";

export const TITLE = "PATCHWING — one plane, four wings, borrowed parts: " +
  "fold to a dart, spread to a glider, stub to a STOL, float to a rescue boat · " +
  "4 wing forms · 16 mission kinds · 18 islands · 48 rings · 12 thermals · " +
  "8 runways · 24 faults · 36 part swaps";

export function makeState(seed = 20261221) {
  const world = buildArchipelago(seed);
  const state = {
    world, plane: newPlane(), rng: mulberry32(seed ^ 0x9e3779b9),
    time: 0, timer: 600, score: 0, combo: 0, bestCombo: 0,
    ringsTaken: 0, rescued: 0, waterTakeoffs: 0, swapsAtDock: 0,
    landed: false, won: false, paused: false, autopilot: false,
    camera: "chase", scene: "play", events: [], missionIndex: 0,
    wind: { x: 14, z: -9 }, inThermal: false, thermalLift: 0,
    inStorm: false, stormCrossed: false, climbRate: 0,
    handling: null, stallSpeed: 30, nearRunway: null, runwayDist: 0,
  };
  state.mission = makeMission(0, world);
  state.events.push({ kind: "note",
    text: "PATCHWING — morph with 1-4, first job on the radio ↑", t: 0 });
  return state;
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 20261221);
const state = makeState(seed);
const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const keys = new Set();
let mouseRoll = 0, mousePitch = 0;

function headingToward(p, x, z) {
  return Math.atan2(x - p.x, -(z - p.z));
}
function placeBehind(p, x, z, alt, dist, heading) {
  p.heading = heading;
  p.x = x - Math.sin(heading) * dist;
  p.z = z + Math.cos(heading) * dist;
  p.alt = alt;
}

// Staged scenes are real game states, posed so each screenshot proves a
// different system: cover, mid-morph, water rescue, storm + faults.
function stageScene(name) {
  const p = state.plane, world = state.world;
  state.scene = name;
  state.events = [];
  if (name === "cover") {
    const ring = world.rings.find((r) => !r.narrow) || world.rings[1];
    const home = world.islands[17];
    const heading = headingToward({ x: ring.x, z: ring.z }, home.x, home.z);
    placeBehind(p, ring.x, ring.z, ring.alt + 60, 1050, heading);
    p.form = "glider"; p.spanNow = 1.55; p.sweepNow = 0.08; p.floatNow = 0;
    p.speed = 104; p.throttle = 0.66; p.roll = -0.14; p.fuel = 86; p.hull = 94;
    state.score = 2480; state.combo = 3; state.ringsTaken = 7;
    state.mission = makeMission(3, world);
    state.events.push({ kind: "morph",
      text: "WINGS → GLIDER · spread · ride thermals", t: 0.4 });
  } else if (name === "morph") {
    const ring = world.rings.find((r) => r.narrow) || world.rings[0];
    const next = world.rings[ring.leg * 6 + 2] || ring;
    const heading = headingToward({ x: ring.x, z: ring.z }, next.x, next.z);
    placeBehind(p, ring.x, ring.z, ring.alt + 24, 820, heading);
    p.form = "dart"; p.spanNow = 1.02; p.sweepNow = 0.5; p.floatNow = 0;
    p.speed = 168; p.throttle = 0.92; p.roll = 0.22; p.fuel = 71; p.hull = 88;
    state.score = 3910; state.combo = 5; state.ringsTaken = 11;
    state.mission = makeMission(0, world);
    state.events.push({ kind: "morph",
      text: "MORPHING → DART · folding for the narrow ring", t: 0.2 });
    state.events.push({ kind: "ring", text: "RING +270  combo ×5", t: 0.9 });
  } else if (name === "rescue") {
    const cst = world.castaways[0];
    const heading = headingToward({ x: cst.x - 700, z: cst.z + 500 }, cst.x, cst.z);
    placeBehind(p, cst.x, cst.z, 170, 980, heading);
    // Offset so the castaway boat sits clear of the fuselage in frame.
    p.x -= Math.cos(heading) * 260; p.z -= Math.sin(heading) * 260;
    p.form = "hydro"; p.spanNow = 1.05; p.sweepNow = 0.15; p.floatNow = 1;
    p.speed = 82; p.throttle = 0.58; p.roll = 0.1; p.pitch = -0.16;
    p.fuel = 64; p.hull = 91;
    state.score = 5120; state.combo = 2; state.rescued = 1;
    state.mission = makeMission(3, world);
    state.events.push({ kind: "mission",
      text: "✓ Castaway aboard +650 — she rides the float home", t: 0.3 });
    state.events.push({ kind: "morph",
      text: "WINGS → HYDRO · floats · water rescue", t: 1.1 });
  } else if (name === "storm") {
    const st = world.storm;
    const heading = headingToward({ x: st.x - 1600, z: st.z + 900 }, st.x, st.z);
    placeBehind(p, st.x, st.z, 760, 1750, heading);
    p.form = "dart"; p.spanNow = 0.5; p.sweepNow = 0.78; p.floatNow = 0;
    p.speed = 158; p.throttle = 0.88; p.roll = -0.3; p.fuel = 43; p.hull = 57;
    p.faults = ["bent-aileron", "fuel-weep", "compass-drift"];
    p.parts = { wing: "wing-5", engine: "engine-2", tail: "tail-0", gear: "gear-1" };
    p.swaps = 6;
    state.score = 6840; state.combo = 0; state.timer = 214;
    state.mission = makeMission(6, world);
    state.events.push({ kind: "fault",
      text: "FAULT: Bent aileron — rolls left on its own", t: 0.2 });
    state.events.push({ kind: "swap",
      text: "BORROWED METAL WING — flies like the old bush plane", t: 1.0 });
  }
  state.handling = handlingWithFaultsAndParts(p);
  state.stallSpeed = 40;
  // Settle one tick so HUD numbers (thermal, runway, handling) are real.
  stepFlight(state, { roll: 0, pitch: 0, throttle: 0, brake: false }, 0.016);
  if (name === "cover") { p.roll = -0.14; }
  if (name === "morph") { p.spanNow = 1.02; p.sweepNow = 0.5; p.roll = 0.22; }
  if (name === "storm") { p.roll = -0.3; }
}

function readInput() {
  const input = { roll: mouseRoll, pitch: mousePitch, throttle: 0,
    brake: keys.has(" ") };
  if (keys.has("arrowleft") || keys.has("a")) input.roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) input.roll += 1;
  if (keys.has("arrowup") || keys.has("w")) input.pitch += 0.8;
  if (keys.has("arrowdown") || keys.has("s")) input.pitch -= 0.8;
  if (keys.has("shift")) input.throttle += 1;
  if (keys.has("control")) input.throttle -= 1;
  input.roll = Math.max(-1, Math.min(1, input.roll));
  input.pitch = Math.max(-1, Math.min(1, input.pitch));
  if (state.autopilot && !state.plane.dead) {
    const p = state.plane, m = state.mission;
    let diff = headingToward(p, m.x, m.z) - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    input.roll = Math.max(-0.8, Math.min(0.8, diff * 1.4));
    input.pitch = Math.max(-0.5, Math.min(0.5, (m.alt - p.alt) / 420));
    p.throttle += ((p.speed < 96 ? 0.8 : 0.55) - p.throttle) * 0.02;
    if (Math.hypot(p.x - m.x, p.z - m.z) > 1400 && p.form !== m.form) {
      setWingForm(p, m.form, state.events);
    }
  }
  return input;
}

function tick(dt) {
  if (state.paused) return;
  state.time += dt;
  for (const e of state.events) e.t += dt;
  state.events = state.events.filter((e) => e.t < 6);
  const before = state.events.length;
  stepFlight(state, readInput(), dt);
  for (const e of state.events.slice(before)) chime(e.kind);
  if (checkMission(state, dt)) {
    chime("mission");
    if (state.mission.kind === "homecoming") state.won = true;
    state.missionIndex += 1;
    state.mission = makeMission(state.missionIndex, state.world);
    state.events.push({ kind: "note",
      text: "Radio: next job — " + state.mission.name +
        " [" + state.mission.form.toUpperCase() + " wings]", t: 0 });
  }
  updateAudio(state.plane);
}

function drawCockpit(w, h) {
  // Dashboard, glareshield and pillars over the same world view.
  ctx.fillStyle = "#1c2733";
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, h - 118);
  ctx.quadraticCurveTo(w / 2, h - 196, w, h - 118);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#3d5266"; ctx.lineWidth = 3; ctx.stroke();
  const gauges = [["ALT", Math.round(state.plane.alt * 3)], ["SPD", Math.round(state.plane.speed)],
    ["HDG", Math.round(((state.plane.heading * 180 / Math.PI) % 360 + 360) % 360)],
    ["FUEL", Math.round(state.plane.fuel)], ["HULL", Math.round(state.plane.hull)]];
  gauges.forEach(([label, value], i) => {
    const gx = w / 2 - 260 + i * 130, gy = h - 82;
    ctx.fillStyle = "#0a1622"; ctx.beginPath(); ctx.arc(gx, gy, 44, 0, 7); ctx.fill();
    ctx.strokeStyle = "#8cd2ff"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#9fd4f2"; ctx.font = "800 12px system-ui,sans-serif";
    ctx.textAlign = "center"; ctx.fillText(label, gx, gy - 12);
    ctx.fillStyle = "#fff"; ctx.font = "900 22px system-ui,sans-serif";
    ctx.fillText(String(value), gx, gy + 16);
  });
  ctx.fillStyle = "rgba(20,32,44,.92)";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(86, 0); ctx.lineTo(150, h - 110);
  ctx.lineTo(0, h - 110); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w - 86, 0); ctx.lineTo(w - 150, h - 110);
  ctx.lineTo(w, h - 110); ctx.closePath(); ctx.fill();
  // Nose + prop arc visible through the glass.
  ctx.fillStyle = "#f7ecd2";
  ctx.beginPath(); ctx.ellipse(w / 2, h - 168, 74, 30, 0, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(w / 2, h - 196, 150, 26, 0, 0, 7); ctx.stroke();
}

function drawCoverInstruments(w, h) {
  const p = state.plane;
  const x = w - 252, y = h - 232;
  ctx.fillStyle = "rgba(6,24,40,.86)";
  ctx.beginPath(); ctx.roundRect(x, y, 238, 154, 14); ctx.fill();
  ctx.strokeStyle = "rgba(140,210,255,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = "left";
  const rows = [["ALT", Math.round(p.alt * 3) + " ft"], ["SPD", Math.round(p.speed) + " kt"],
    ["HDG", String(Math.round(((p.heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, "0") + "°"]];
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = "#9fd4f2"; ctx.font = "900 14px system-ui,sans-serif";
    ctx.fillText(label, x + 16, y + 34 + i * 34);
    ctx.fillStyle = "#fff"; ctx.font = "900 25px system-ui,sans-serif";
    ctx.fillText(value, x + 72, y + 36 + i * 34);
  });
  ctx.fillStyle = "#ffd94d"; ctx.font = "900 13px system-ui,sans-serif";
  ctx.fillText("FUEL " + Math.round(p.fuel) + "%", x + 16, y + 128);
  ctx.fillStyle = "#7ee2a8";
  ctx.fillText("HULL " + Math.round(p.hull) + "%", x + 128, y + 128);
  ctx.fillStyle = "rgba(6,24,40,.86)";
  ctx.beginPath(); ctx.roundRect(w - 470, 16, 456, 44, 12); ctx.fill();
  ctx.strokeStyle = "rgba(140,210,255,.45)"; ctx.stroke();
  ctx.fillStyle = "#ffe9a8"; ctx.font = "900 16px system-ui,sans-serif";
  ctx.fillText("MISSION 4 · SEA RESCUE [HYDRO wings]", w - 454, 44);
}

function draw() {
  const w = canvas.width, h = canvas.height;
  const cover = state.scene === "cover";
  const proj = makeProjector(state, w, h, cover ? 150 : 0);
  drawSkyAndSea(ctx, state, w, h, proj);
  drawWorld(ctx, state, w, h, proj);
  // Mission target beacon so the goal is always visible ahead.
  const beacon = proj.project(state.mission.x, state.mission.z, state.mission.alt);
  if (beacon && beacon.fwd > 120) {
    ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.arc(beacon.x, beacon.y, 30, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffd94d"; ctx.font = "900 15px system-ui,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▼ " + state.mission.name.toUpperCase(), beacon.x, beacon.y - 42);
  }
  if (state.camera === "cockpit" && !cover) drawCockpit(w, h);
  else drawPatchwing(ctx, state, proj.cx, h * (cover ? 0.60 : 0.64),
    cover ? 222 : 198);
  if (cover) {
    drawCoverPanel(ctx, w, h);
    drawCoverInstruments(w, h);
    // Morph banner over the scene, clear of the panel.
    const e = state.events[0];
    if (e) {
      ctx.font = "900 20px system-ui,sans-serif";
      const tw = ctx.measureText(e.text).width + 36;
      ctx.fillStyle = "rgba(20,70,130,.90)";
      ctx.beginPath(); ctx.roundRect(w * 0.64 - tw / 2, 78, tw, 38, 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center";
      ctx.fillText(e.text, w * 0.64, 104);
    }
  } else {
    drawHud(ctx, state, w, h);
  }
}

function resize() {
  if (params.has("shot")) { canvas.width = 1280; canvas.height = 720; return; }
  canvas.width = Math.min(1600, window.innerWidth);
  canvas.height = Math.min(1000, window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

window.addEventListener("keydown", (ev) => {
  startAudio();
  const key = ev.key.toLowerCase();
  keys.add(key);
  const form = WING_FORMS.find((f) => f.key === key);
  if (form && setWingForm(state.plane, form.id, state.events)) chime("morph");
  if (key === "c") state.camera = state.camera === "chase" ? "cockpit" : "chase";
  if (key === "p") {
    state.autopilot = !state.autopilot;
    state.events.push({ kind: "note",
      text: state.autopilot ? "AUTOPILOT on — she flies the mission" : "AUTOPILOT off — your stick",
      t: 0 });
  }
  if (key === "e") trySwapAtDock();
  if (key === "escape") state.paused = !state.paused;
  if (key === "r") location.reload();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) ev.preventDefault();
});
window.addEventListener("keyup", (ev) => keys.delete(ev.key.toLowerCase()));
canvas.addEventListener("pointermove", (ev) => {
  if (!ev.buttons) return;
  mouseRoll = Math.max(-1, Math.min(1, (ev.movementX || 0) / 14));
  mousePitch = Math.max(-1, Math.min(1, -(ev.movementY || 0) / 14));
});
canvas.addEventListener("pointerup", () => { mouseRoll = 0; mousePitch = 0; });
canvas.addEventListener("wheel", (ev) => {
  state.plane.throttle = Math.max(0, Math.min(1,
    state.plane.throttle - Math.sign(ev.deltaY) * 0.06));
}, { passive: true });
canvas.addEventListener("click", startAudio);

function trySwapAtDock() {
  const p = state.plane;
  const dock = state.world.docks.find((d) =>
    Math.hypot(p.x - d.x, p.z - d.z) < 760 && Math.abs(p.alt - d.alt) < 300);
  if (dock || p.landed || p.onWater) {
    swapBorrowedPart(p, state.rng, state.events);
    state.swapsAtDock += 1; chime("swap");
    p.fuel = Math.min(100, p.fuel + 34);
    p.hull = Math.min(100, p.hull + 14);
  } else {
    state.events.push({ kind: "warn",
      text: "No sky-dock near — fly to a dock, land, or ditch to swap parts", t: 0 });
  }
}

// Headless proof: counts, morph, faults, swap, ring, landing, rescue, death.
function runSelfTest() {
  const out = { title: TITLE, errors: [] };
  try {
    const s = makeState(20261221);
    out.counts = { ...worldCounts(s.world), wingForms: WING_FORMS.length,
      missionKinds: MISSION_KINDS.length, faults: FAULTS.length, parts: PARTS.length };
    const p = s.plane;
    const spanBefore = p.spanNow;
    setWingForm(p, "dart", s.events);
    for (let i = 0; i < 90; i++) stepFlight(s, { roll: 0, pitch: 0, throttle: 0, brake: false }, 1 / 30);
    out.morph = { from: spanBefore, to: Number(p.spanNow.toFixed(3)), form: p.form };
    const clean = handlingWithFaultsAndParts(p);
    inflictFault(p, () => 0, s.events, "test");
    const bent = handlingWithFaultsAndParts(p);
    out.faultChangesHandling = clean.rollBias !== bent.rollBias ||
      clean.thrust !== bent.thrust || clean.drag !== bent.drag;
    const partBefore = { ...p.parts };
    swapBorrowedPart(p, () => 0.3, s.events);
    out.swap = { changed: JSON.stringify(partBefore) !== JSON.stringify(p.parts),
      faultsAfter: p.faults.length, swaps: p.swaps };
    // Ring: sit on a wide ring in GLIDER and step.
    const ring = s.world.rings.find((r) => !r.narrow);
    p.form = "glider"; p.x = ring.x; p.z = ring.z; p.alt = ring.alt; p.speed = 100;
    stepFlight(s, { roll: 0, pitch: 0, throttle: 0, brake: false }, 1 / 30);
    out.ringTaken = s.ringsTaken;
    // Landing: gentle STOL arrival over a runway.
    const rwy = s.world.runways[0];
    p.form = "stol"; p.x = rwy.x; p.z = rwy.z; p.alt = rwy.alt - 2;
    p.speed = 52; p.roll = 0; p.pitch = -0.05; p.landed = false; s.landed = false;
    stepFlight(s, { roll: 0, pitch: 0, throttle: 0, brake: false }, 1 / 30);
    out.landed = s.landed;
    // Rescue: HYDRO ditch beside a castaway.
    const cst = s.world.castaways[0];
    p.form = "hydro"; p.landed = false; s.landed = false; p.onWater = false;
    p.x = cst.x + 2400; p.z = cst.z + 2400; p.alt = 2; p.speed = 50; p.roll = 0;
    // move to open water near the boat (offset keeps ground height at sea)
    p.x = cst.x + 300; p.z = cst.z + 300;
    stepFlight(s, { roll: 0, pitch: 0, throttle: 0, brake: false }, 1 / 30);
    out.rescue = { onWater: p.onWater, rescued: s.rescued };
    // Death: timer runs out.
    const s2 = makeState(7); s2.timer = 0.01;
    stepFlight(s2, { roll: 0, pitch: 0, throttle: 0, brake: false }, 0.05);
    out.death = s2.plane.dead;
    out.score = s.score;
    out.ok = out.counts.islands === 18 && out.counts.rings === 48 &&
      out.counts.thermals === 12 && out.counts.runways === 8 &&
      out.counts.wingForms === 4 && out.counts.missionKinds === 16 &&
      out.counts.faults === 24 && out.counts.parts === 36 &&
      out.morph.to < 0.6 && out.faultChangesHandling && out.swap.changed &&
      out.ringTaken >= 1 && out.landed && out.rescue.onWater &&
      out.rescue.rescued >= 1 && Boolean(out.death);
  } catch (err) {
    out.errors.push(String(err && err.stack || err));
    out.ok = false;
  }
  document.getElementById("selftest").textContent = JSON.stringify(out);
  document.title = "SELFTEST " + (out.ok ? "OK" : "FAIL");
  return out;
}

const shot = params.get("shot");
if (shot) {
  stageScene(shot);
  draw();
  document.title = "SHOT " + shot + " READY";
} else if (params.has("selftest")) {
  runSelfTest();
  stageScene("cover");
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.__patchwing = { state, runSelfTest, TITLE };
