// hud-instruments.js — lit instruments, wing selector, fault/parts cards,
// mission banner, archipelago map, and the cover panel that lists the game.
import { WING_FORMS, formById } from "./wing-forms.js";
import { FAULTS, PARTS } from "./faults-and-parts.js";
import { missionBrief } from "./mission-chain.js";

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = "rgba(6,24,40," + alpha + ")";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = "rgba(140,210,255,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size, color = "#eaf6ff", weight = 700, align = "left") {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px system-ui,sans-serif";
  ctx.textAlign = align; ctx.fillText(s, x, y);
}
function bar(ctx, x, y, w, frac, color, label, value) {
  text(ctx, label, x, y + 4, 12, "#9fd4f2", 800);
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath(); ctx.roundRect(x + 52, y - 8, w, 13, 6); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x + 52, y - 8, Math.max(10, w * frac), 13, 6); ctx.fill();
  }
  text(ctx, value, x + 58 + w, y + 4, 12, "#fff", 800);
}

export function drawHud(ctx, state, w, h) {
  const p = state.plane;
  const form = formById(p.form);
  // Top strip: mission, score, combo, timer.
  panel(ctx, 14, 12, w - 28, 46);
  text(ctx, missionBrief(state.mission), 28, 41, 17, "#ffe9a8", 900);
  text(ctx, "SCORE " + state.score.toLocaleString("en-US"), w - 330, 41, 17, "#fff", 900);
  text(ctx, "COMBO ×" + state.combo, w - 205, 41, 15, "#7ee2a8", 900);
  const mm = Math.max(0, Math.floor(state.timer / 60));
  const ss = String(Math.max(0, Math.floor(state.timer % 60))).padStart(2, "0");
  text(ctx, "⏱ " + mm + ":" + ss, w - 112, 41, 16, state.timer < 60 ? "#ff8a7a" : "#fff", 900);

  // Left instrument stack: ALT / SPD / HDG big enough to read shrunk.
  panel(ctx, 14, 70, 196, 196);
  const hdg = Math.round(((p.heading * 180 / Math.PI) % 360 + 360) % 360);
  const shownHdg = (hdg + (state.handling?.compass || 0) + 360) % 360;
  text(ctx, "ALT", 28, 100, 13, "#9fd4f2", 900);
  text(ctx, Math.round(p.alt * 3) + " ft", 82, 102, 26, "#fff", 900);
  text(ctx, "SPD", 28, 140, 13, "#9fd4f2", 900);
  text(ctx, Math.round(p.speed) + " kt", 82, 142, 26, p.stalled ? "#ff8a7a" : "#fff", 900);
  text(ctx, "HDG", 28, 180, 13, "#9fd4f2", 900);
  text(ctx, String(shownHdg).padStart(3, "0") + "°", 82, 182, 26, "#fff", 900);
  text(ctx, "V/S " + (state.climbRate >= 0 ? "+" : "") + Math.round(state.climbRate * 18),
    28, 208, 13, "#cfeaff", 700);
  text(ctx, "WIND " + Math.round(Math.hypot(state.wind.x, state.wind.z)) + " kt",
    28, 228, 13, "#cfeaff", 700);
  text(ctx, p.stalled ? "⚠ STALL!" :
    state.inThermal ? "🌀 THERMAL +" + Math.round(state.thermalLift * 18) :
    state.inStorm ? "⚡ STORM SHEAR!" :
    "STALL " + Math.round(state.stallSpeed || form.stall) + " kt",
    28, 250, 13, p.stalled ? "#ff8a7a" : "#7ee2a8", 800);
  // Artificial horizon.
  ctx.save();
  ctx.beginPath(); ctx.arc(168, 224, 26, 0, 7); ctx.clip();
  ctx.translate(168, 224); ctx.rotate(-p.roll * 0.7);
  ctx.fillStyle = "#3d8bfd"; ctx.fillRect(-30, -30 + p.pitch * 26, 60, 30);
  ctx.fillStyle = "#8a5a33"; ctx.fillRect(-30, p.pitch * 26, 60, 30);
  ctx.restore();
  ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(150, 224); ctx.lineTo(163, 224);
  ctx.moveTo(173, 224); ctx.lineTo(186, 224); ctx.stroke();
  ctx.beginPath(); ctx.arc(168, 224, 26, 0, 7);
  ctx.strokeStyle = "rgba(140,210,255,.6)"; ctx.stroke();

  // Right stack: fuel/hull/throttle + faults + borrowed parts.
  panel(ctx, w - 300, 70, 286, 252);
  bar(ctx, w - 284, 96, 150, p.fuel / 100, p.fuel < 22 ? "#ff6b57" : "#ffd94d",
    "FUEL", Math.round(p.fuel) + "%");
  bar(ctx, w - 284, 124, 150, p.hull / 100, p.hull < 35 ? "#ff6b57" : "#7ee2a8",
    "HULL", Math.round(p.hull) + "%");
  bar(ctx, w - 284, 152, 150, p.throttle, "#5cc8ff", "THR", Math.round(p.throttle * 100) + "%");
  text(ctx, "FAULTS " + p.faults.length + " — she flies bent:", w - 284, 182, 13, "#ffb3a3", 900);
  if (!p.faults.length) text(ctx, "✓ none — she flies true (for now)", w - 284, 202, 13, "#7ee2a8", 700);
  p.faults.slice(0, 3).forEach((fid, i) => {
    const f = FAULTS.find((x) => x.id === fid);
    text(ctx, "⚠ " + f.name + " — " + f.note, w - 284, 202 + i * 19, 12.5, "#ffd9d2", 700);
  });
  const py = 202 + Math.max(1, Math.min(3, p.faults.length)) * 19 + 8;
  text(ctx, "BORROWED PARTS (E at a sky-dock):", w - 284, py, 13, "#ffe9a8", 900);
  Object.entries(p.parts).forEach(([slot, pid], i) => {
    const part = PARTS.find((x) => x.id === pid);
    text(ctx, "• " + slot + ": " + part.name + " (" + part.donor + ")",
      w - 284, py + 19 + i * 17, 12, "#d9efff", 600);
  });

  // Archipelago map, top centre-right under the strip.
  const mx = 14, my = 276, mw = 196, mh = 118;
  panel(ctx, mx, my, mw, mh, 0.84);
  text(ctx, "ARCHIPELAGO", mx + 10, my + 17, 11, "#9fd4f2", 900);
  const toMap = (x, z) => [mx + mw / 2 + x / 62, my + mh / 2 + 8 + z / 62];
  for (const isle of state.world.islands) {
    const [ix, iy] = toMap(isle.x, isle.z);
    ctx.fillStyle = "#57b06a";
    ctx.beginPath(); ctx.arc(ix, iy, 3.4, 0, 7); ctx.fill();
  }
  const [tx, ty] = toMap(state.mission.x, state.mission.z);
  ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(tx, ty, 6 + Math.sin(state.time * 5) * 1.6, 0, 7); ctx.stroke();
  const [px2, py2] = toMap(p.x, p.z);
  ctx.save(); ctx.translate(px2, py2); ctx.rotate(p.heading);
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4.5, 5); ctx.lineTo(-4.5, 5);
  ctx.closePath(); ctx.fill(); ctx.restore();

  // Bottom wing selector: all four forms, active lit, morph progress shown.
  const bw = 196, bx = w / 2 - bw * 2 - 12, by = h - 86;
  WING_FORMS.forEach((f, i) => {
    const x = bx + i * (bw + 8);
    const active = p.form === f.id;
    ctx.fillStyle = active ? "rgba(20,70,110,.92)" : "rgba(6,24,40,.72)";
    ctx.beginPath(); ctx.roundRect(x, by, bw, 62, 12); ctx.fill();
    ctx.strokeStyle = active ? f.color : "rgba(140,210,255,.35)";
    ctx.lineWidth = active ? 3 : 1.5; ctx.stroke();
    // Mini wing glyph whose span matches the form.
    ctx.strokeStyle = f.color; ctx.lineWidth = 4; ctx.lineCap = "round";
    const half = 12 + f.span * 26, sweepY = f.sweep * 13;
    ctx.beginPath();
    ctx.moveTo(x + bw / 2 - half, by + 16 + sweepY);
    ctx.lineTo(x + bw / 2, by + 13);
    ctx.lineTo(x + bw / 2 + half, by + 16 + sweepY); ctx.stroke();
    ctx.lineCap = "butt";
    text(ctx, "[" + f.key + "] " + f.name, x + bw / 2, by + 42, 16,
      active ? "#fff" : "#cfeaff", 900, "center");
    text(ctx, f.tag, x + bw / 2, by + 57, 11.5, active ? f.color : "#8fb8d4", 700, "center");
  });
  text(ctx, "←→ roll · ↑↓ pitch · Shift/Ctrl throttle · Space brake · 1-4 morph wings · E swap part at dock · C camera · P autopilot · R restart",
    w / 2, h - 8, 13, "rgba(234,246,255,.92)", 700, "center");

  // Event banners, newest loudest, centre screen.
  const fresh = state.events.filter((e) => e.t < 3.4).slice(-3);
  fresh.forEach((e, i) => {
    const y = 118 + i * 40;
    ctx.font = "900 21px system-ui,sans-serif";
    const tw = ctx.measureText(e.text).width + 36;
    ctx.fillStyle = e.kind === "fault" ? "rgba(120,26,18,.88)" :
      e.kind === "mission" ? "rgba(16,92,52,.88)" :
      e.kind === "morph" || e.kind === "swap" ? "rgba(20,70,130,.90)" : "rgba(6,24,40,.82)";
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, y - 26, tw, 36, 10); ctx.fill();
    text(ctx, e.text, w / 2, y, 21, "#fff", 900, "center");
  });

  if (p.dead || state.won) {
    ctx.fillStyle = "rgba(4,16,28,.72)"; ctx.fillRect(0, 0, w, h);
    text(ctx, state.won ? "🏆 HOMECOMING — YOU WIN" : "SORTIE OVER", w / 2, h / 2 - 40, 46, "#ffe9a8", 900, "center");
    text(ctx, state.won ? "Every borrowed part brought her home." : p.dead,
      w / 2, h / 2 + 2, 20, "#eaf6ff", 700, "center");
    text(ctx, "Score " + state.score + " · rings " + state.ringsTaken +
      " · rescues " + state.rescued + " · part swaps " + p.swaps +
      " · faults survived " + p.faults.length + "   —   press R to fly again",
      w / 2, h / 2 + 38, 17, "#9fd4f2", 700, "center");
  }
  if (state.paused) text(ctx, "❚❚ PAUSED — Esc to resume", w / 2, h / 2, 30, "#fff", 900, "center");
}

// Cover panel: <=31% of the width, literal checklist of what the game does.
export function drawCoverPanel(ctx, w, h) {
  const pw = Math.floor(w * 0.305);
  const grad = ctx.createLinearGradient(0, 0, pw, 0);
  grad.addColorStop(0, "rgba(5,22,38,.94)"); grad.addColorStop(1, "rgba(5,22,38,.86)");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, pw, h);
  ctx.fillStyle = "#ffcf4d"; ctx.fillRect(pw - 4, 0, 4, h);
  let y = 58;
  text(ctx, "PATCHWING", 24, y, 47, "#fff", 900); y += 30;
  text(ctx, "one plane, four wings, borrowed parts", 24, y, 16.5, "#ffe9a8", 800); y += 24;
  text(ctx, "every hit bends how she flies", 24, y, 14.5, "#9fd4f2", 700); y += 30;
  const chips = ["4 wing forms", "16 mission kinds", "18 islands", "48 rings",
    "12 thermals", "8 runways", "24 faults", "36 part swaps"];
  let cx = 24;
  ctx.font = "800 13px system-ui,sans-serif";
  for (const chip of chips) {
    const cw = ctx.measureText(chip).width + 18;
    if (cx + cw > pw - 16) { cx = 24; y += 30; }
    ctx.fillStyle = "rgba(255,207,77,.16)";
    ctx.beginPath(); ctx.roundRect(cx, y - 17, cw, 24, 12); ctx.fill();
    ctx.strokeStyle = "rgba(255,207,77,.65)"; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, chip, cx + 9, y, 13, "#ffe9a8", 800);
    cx += cw + 7;
  }
  y += 38;
  const lines = [
    ["[1] DART", "fold — fast, thread narrow rings", "#ffcf4d"],
    ["[2] GLIDER", "spread — soar 12 thermals", "#7ee2a8"],
    ["[3] STOL", "stub — land on short strips", "#ff9d5c"],
    ["[4] HYDRO", "floats — ditch & rescue at sea", "#5cc8ff"],
    ["⚠ 24 FAULTS", "bent aileron, fuel weep, drift…", "#ffb3a3"],
    ["🔧 36 PARTS", "borrowed parts fly like donors", "#ffe9a8"],
    ["⛽ FUEL·HULL", "stall, wind, storm, combo ×N", "#cfeaff"],
    ["🛬 LAND·DITCH", "runway, water, or break her", "#cfeaff"],
    ["🎯 16 MISSIONS", "chained jobs, each wants a wing", "#7ee2a8"],
  ];
  for (const [head, tail, color] of lines) {
    text(ctx, "✓ " + head, 24, y, 15.5, color, 900);
    text(ctx, tail, 24, y + 17, 13, "#d9efff", 600);
    y += 42;
  }
  y += 2;
  text(ctx, "ALT · SPD · HDG lit · chase + cockpit", 24, y, 13, "#9fd4f2", 800); y += 20;
  text(ctx, "keyboard + mouse · autopilot [P]", 24, y, 13, "#9fd4f2", 700);
  return pw;
}
