// archipelago-world.js — the seeded island chain: 18 islands, 8 runways,
// 48 rings, 12 thermals, sky-docks, a storm cell and people to rescue.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ISLAND_NAMES = ["Kite", "Brine", "Lantern", "Gullwing", "Tern", "Anchor",
  "Cinder", "Marrow", "Saffron", "Lowtide", "Pumice", "Harbour", "Vesper",
  "Copper", "Mistral", "Osprey", "Saltpan", "Home"];

export function buildArchipelago(seed) {
  const rng = mulberry32(seed);
  const islands = ISLAND_NAMES.map((name, i) => {
    const ang = (i / ISLAND_NAMES.length) * Math.PI * 2 + rng() * 0.22;
    const dist = i === 17 ? 0 : 900 + (i % 6) * 780 + rng() * 420;
    return {
      name, x: Math.cos(ang) * dist, z: Math.sin(ang) * dist,
      radius: 260 + rng() * 300, height: 40 + rng() * 150,
      hue: 95 + rng() * 55, palms: 5 + Math.floor(rng() * 9),
      lighthouse: i % 5 === 2, village: i % 3 === 0,
    };
  });
  // 8 of the islands carry a runway strip, each at its own heading/length.
  const runways = islands.filter((_, i) => i % 2 === 0 || i === 17).slice(0, 8)
    .map((isle, i) => ({
      island: isle.name, x: isle.x, z: isle.z, alt: isle.height + 6,
      heading: rng() * Math.PI, length: 340 + rng() * 320,
      short: i % 3 === 1, id: "RWY " + String(9 + i * 3),
    }));
  if (runways.length < 8) throw new Error("runway count");
  // 48 rings: chains of 6 over 8 legs, alternating narrow (DART) and wide.
  const rings = [];
  for (let leg = 0; leg < 8; leg++) {
    const a = islands[(leg * 2 + 17) % 18], b = islands[(leg * 2 + 3) % 18];
    for (let k = 0; k < 6; k++) {
      const t = (k + 1) / 7;
      rings.push({
        x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        alt: 260 + Math.sin(t * Math.PI) * 420 + rng() * 90,
        radius: k % 2 ? 95 : 52, narrow: k % 2 === 0, leg, taken: false,
      });
    }
  }
  // 12 thermals: rising columns the GLIDER form can ride for free height.
  const thermals = Array.from({ length: 12 }, (_, i) => {
    const isle = islands[(i * 3 + 1) % 18];
    return { x: isle.x + (rng() - 0.5) * 700, z: isle.z + (rng() - 0.5) * 700,
      radius: 190 + rng() * 120, lift: 7 + rng() * 6, birds: 3 + (i % 4) };
  });
  const docks = [2, 7, 11, 15].map((i) => ({
    island: islands[i].name, x: islands[i].x + 420, z: islands[i].z - 260,
    alt: 520, name: islands[i].name + " sky-dock",
  }));
  const castaways = [1, 4, 9, 13].map((i) => ({
    island: islands[i].name, x: islands[i].x + islands[i].radius * 1.5,
    z: islands[i].z + 180, rescued: false,
  }));
  const storm = { x: -2600, z: 2400, radius: 1500, drift: 0.004 };
  return { islands, runways, rings, thermals, docks, castaways, storm, rng };
}

export function groundHeightAt(world, x, z) {
  let h = 0;
  for (const isle of world.islands) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.radius) {
      const t = 1 - d / isle.radius;
      h = Math.max(h, isle.height * t * t * (3 - 2 * t));
    }
  }
  return h;
}

export function nearestRunway(world, x, z) {
  let best = null, bd = 1e18;
  for (const r of world.runways) {
    const d = Math.hypot(x - r.x, z - r.z);
    if (d < bd) { bd = d; best = r; }
  }
  return { runway: best, dist: bd };
}

export function worldCounts(world) {
  return {
    islands: world.islands.length, runways: world.runways.length,
    rings: world.rings.length, thermals: world.thermals.length,
    docks: world.docks.length, castaways: world.castaways.length,
  };
}
