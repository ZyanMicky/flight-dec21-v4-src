// faults-and-parts.js — damage that bends how she flies, and the borrowed
// parts you bolt on at sky-docks. Every fault changes the handling numbers;
// every part flies a little like the plane it was borrowed from.
export const FAULTS = [
  { id: "bent-aileron", name: "Bent aileron", rollBias: 0.22, note: "rolls left on its own" },
  { id: "torn-flap", name: "Torn flap", stall: 9, note: "stalls 9 kt sooner" },
  { id: "rough-engine", name: "Rough engine", thrust: 0.78, note: "thrust at 78%" },
  { id: "fuel-weep", name: "Fuel weep", leak: 0.55, note: "fuel leaks away" },
  { id: "draggy-gear", name: "Draggy gear leg", drag: 1.3, note: "gear hangs in the wind" },
  { id: "compass-drift", name: "Compass drift", compass: 24, note: "heading reads 24° off" },
  { id: "heavy-tail", name: "Waterlogged tail", pitchBias: -0.18, note: "nose wants to rise" },
  { id: "cracked-canopy", name: "Cracked canopy", drag: 1.12, note: "wind screams through" },
  { id: "weak-magneto", name: "Weak magneto", thrust: 0.86, note: "misfires at full power" },
  { id: "stiff-rudder", name: "Stiff rudder", turn: 0.7, note: "turns answer slowly" },
  { id: "patched-spar", name: "Patched spar", gLimit: 2.2, note: "gentle turns only" },
  { id: "oil-on-glass", name: "Oil on the glass", drag: 1.05, note: "hard to see, harder to fly" },
  { id: "loose-cowl", name: "Loose cowl", drag: 1.18, thrust: 0.94, note: "cowl flaps in the slipstream" },
  { id: "bent-prop-tip", name: "Bent prop tip", thrust: 0.82, note: "vibration through the stick" },
  { id: "soggy-float", name: "Soggy float", rollBias: -0.16, note: "right float rides low" },
  { id: "frayed-cable", name: "Frayed elevator cable", pitchBias: 0.14, note: "nose wants to drop" },
  { id: "clogged-filter", name: "Clogged fuel filter", thrust: 0.9, leak: 0.2, note: "starves in a climb" },
  { id: "dented-leading-edge", name: "Dented leading edge", stall: 6, lift: 0.9, note: "left wing lets go first" },
  { id: "sticky-throttle", name: "Sticky throttle", thrust: 0.95, note: "power comes in lumps" },
  { id: "torn-fabric", name: "Torn wing fabric", lift: 0.85, drag: 1.15, note: "fabric drums and drags" },
  { id: "weak-battery", name: "Weak battery", compass: -15, note: "instruments flicker" },
  { id: "bent-tailwheel", name: "Bent tailwheel", turn: 0.85, note: "ground loops if you rush" },
  { id: "salted-plugs", name: "Salted spark plugs", thrust: 0.88, note: "sea air in the engine" },
  { id: "cracked-exhaust", name: "Cracked exhaust", thrust: 0.92, drag: 1.06, note: "loud, hot, down on power" },
];

// 36 borrowed parts: 9 donors for each of 4 slots. A part carries the
// handling flavour of its old plane, shown on the dock card when swapped.
const DONORS = ["mail plane", "crop duster", "racer", "seaplane tender",
  "bush plane", "glider tug", "ambulance", "fire spotter", "ferry hack"];
const SLOTS = [
  { slot: "wing", names: ["long wing", "clipped wing", "gull wing", "tapered wing",
    "fabric wing", "metal wing", "slatted wing", "twin-spar wing", "patched wing"] },
  { slot: "engine", names: ["radial engine", "flat-four", "turbo prop", "rotary engine",
    "diesel engine", "racing engine", "tug engine", "floatplane engine", "mail engine"] },
  { slot: "tail", names: ["big rudder", "split tail", "tall fin", "trim tab tail",
    "bush tail", "racer tail", "twin tail", "fabric tail", "armoured tail"] },
  { slot: "gear", names: ["tundra tyres", "floats", "skis", "spatted gear",
    "tail skid", "nose wheel", "mud guards", "reef shoes", "dock bumpers"] },
];
export const PARTS = [];
for (const s of SLOTS) {
  s.names.forEach((name, i) => {
    PARTS.push({
      id: s.slot + "-" + i, slot: s.slot, name,
      donor: DONORS[i],
      thrust: s.slot === "engine" ? 0.92 + i * 0.03 : 1,
      lift: s.slot === "wing" ? 0.94 + i * 0.02 : 1,
      turn: s.slot === "tail" ? 0.9 + i * 0.035 : 1,
      drag: s.slot === "gear" ? 1.12 - i * 0.02 : 1,
      note: "flies like the old " + DONORS[i],
    });
  });
}

export function handlingWithFaultsAndParts(plane) {
  const h = { rollBias: 0, pitchBias: 0, thrust: 1, drag: 1, lift: 1,
    stall: 0, leak: 0, turn: 1, compass: 0, gLimit: 4 };
  for (const fid of plane.faults) {
    const f = FAULTS.find((x) => x.id === fid);
    if (!f) continue;
    if (f.rollBias) h.rollBias += f.rollBias;
    if (f.pitchBias) h.pitchBias += f.pitchBias;
    if (f.thrust) h.thrust *= f.thrust;
    if (f.drag) h.drag *= f.drag;
    if (f.lift) h.lift *= f.lift;
    if (f.stall) h.stall += f.stall;
    if (f.leak) h.leak += f.leak;
    if (f.turn) h.turn *= f.turn;
    if (f.compass) h.compass += f.compass;
    if (f.gLimit) h.gLimit = Math.min(h.gLimit, f.gLimit);
  }
  for (const pid of Object.values(plane.parts)) {
    const p = PARTS.find((x) => x.id === pid);
    if (!p) continue;
    h.thrust *= p.thrust; h.lift *= p.lift; h.turn *= p.turn; h.drag *= p.drag;
  }
  return h;
}

export function inflictFault(plane, rng, events, cause) {
  const pool = FAULTS.filter((f) => !plane.faults.includes(f.id));
  if (!pool.length) return null;
  const f = pool[Math.floor(rng() * pool.length)];
  plane.faults.push(f.id);
  events.push({ kind: "fault", text: "FAULT: " + f.name + " — " + f.note, t: 0 });
  if (cause) events.push({ kind: "note", text: cause, t: 0 });
  return f;
}

// At a sky-dock (or landed) E swaps the next slot's part for a borrowed one
// and clears one fault: the plane you leave with is not the plane you came in.
export function swapBorrowedPart(plane, rng, events) {
  const slots = ["wing", "engine", "tail", "gear"];
  const slot = slots[plane.swaps % slots.length];
  const options = PARTS.filter((p) => p.slot === slot && p.id !== plane.parts[slot]);
  const part = options[Math.floor(rng() * options.length)];
  plane.parts[slot] = part.id;
  plane.swaps += 1;
  const fixed = plane.faults.shift() || null;
  events.push({ kind: "swap",
    text: "BORROWED " + part.name.toUpperCase() + " — " + part.note +
      (fixed ? " · fixed: " + fixed.replaceAll("-", " ") : ""), t: 0 });
  return part;
}
