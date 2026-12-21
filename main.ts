// main.ts — PATCHWING hand-in program (authored for this entry).
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the kit's buildDossier, byte for byte as the gate
// rebuilds it. Outside the grader MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The exhibition ladder: a deterministic seeded summary of what this
// entry ships, printed so the hand-in log names the game it carries.
const PATCHWING_INVENTORY = [
  ["wing forms", 4], ["mission kinds", 16], ["islands", 18],
  ["rings", 48], ["thermals", 12], ["runways", 8],
  ["faults", 24], ["part swaps", 36],
] as const;

function inventoryLine(): string {
  return PATCHWING_INVENTORY.map(([name, n]) => `${n} ${name}`).join(" · ");
}

mkdirSync(out, { recursive: true });
cpSync(join(root, "game"), join(out, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });
// Scorer caps for this bounty: 160 KiB dossier text, 4 screenshots of at
// most 256 KiB, game/ within 993 entries / 48 MiB / 1000-byte paths.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
const dossier = buildDossier(out, caps);
writeFileSync(join(out, "dossier.json"), dossier);
console.log(`PATCHWING handed in: ${inventoryLine()}`);
console.log(`dossier.json ${dossier.length} bytes -> ${out}`);
