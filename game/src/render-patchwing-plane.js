// render-patchwing-plane.js — the hero aircraft, drawn big in chase view.
// Wing span/sweep animate with the morph; borrowed parts change her colours;
// faults show as smoke, a bent aileron and patched fabric.
import { formById } from "./wing-forms.js";
import { PARTS } from "./faults-and-parts.js";

const PART_TINTS = ["#e4572e", "#f2a541", "#3d8bfd", "#43aa8b", "#9b5de5",
  "#ef476f", "#118ab2", "#06d6a0", "#ffd166"];

function partTint(plane, slot) {
  const part = PARTS.find((p) => p.id === plane.parts[slot]);
  if (!part) return "#e4572e";
  return PART_TINTS[Number(part.id.split("-")[1]) % PART_TINTS.length];
}

export function drawPatchwing(ctx, state, cx, cy, size) {
  const p = state.plane;
  const form = formById(p.form);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll * 0.55);
  const s = size;
  const span = s * (0.42 + p.spanNow * 0.60);
  const sweep = p.sweepNow * s * 0.34;
  const wingTint = partTint(p, "wing");
  const tailTint = partTint(p, "tail");

  // Prop blur disc at the nose (ahead of us, seen from behind-above).
  ctx.fillStyle = "rgba(230,240,250,.20)";
  ctx.beginPath(); ctx.ellipse(0, -s * 0.52, s * 0.30, s * 0.085, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.52, s * 0.30, s * 0.085, 0, 0, 7); ctx.stroke();

  // Main wings: span and sweep ARE the morph, readable at a glance.
  for (const side of [-1, 1]) {
    // Dihedral lifts the tips; sweep folds them back — the morph reads.
    const tipX = side * span, tipY = -s * 0.20 + sweep;
    const bent = p.faults.includes("bent-aileron") && side < 0 ? s * 0.09 : 0;
    const wingGrad = ctx.createLinearGradient(0, -s * 0.3, 0, s * 0.15);
    wingGrad.addColorStop(0, wingTint); wingGrad.addColorStop(1, "rgba(20,30,50,.55)");
    ctx.fillStyle = wingTint;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.09, -s * 0.26);
    ctx.lineTo(tipX, tipY + bent);
    ctx.lineTo(tipX - side * s * 0.05, tipY + s * 0.13 + bent);
    ctx.lineTo(side * s * 0.09, s * 0.0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = wingGrad; ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
    // Panel ribs + a cream leading-edge stripe.
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = Math.max(2, s * 0.014);
    ctx.beginPath(); ctx.moveTo(side * s * 0.09, -s * 0.26);
    ctx.lineTo(tipX, tipY + bent); ctx.stroke();
    ctx.strokeStyle = "rgba(20,30,50,.28)"; ctx.lineWidth = 1.6;
    for (const t of [0.3, 0.55, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(side * span * t, -s * 0.26 + (tipY + s * 0.26) * t + bent * t);
      ctx.lineTo(side * span * t, s * 0.0 + (tipY + s * 0.13) * t + bent * t);
      ctx.stroke();
    }
    // Wingtip stripe + navigation light.
    ctx.fillStyle = form.color;
    ctx.beginPath();
    ctx.moveTo(tipX - side * s * 0.16, tipY + s * 0.02 + bent);
    ctx.lineTo(tipX, tipY + bent);
    ctx.lineTo(tipX - side * s * 0.06, tipY + s * 0.17 + bent);
    ctx.lineTo(tipX - side * s * 0.20, tipY + s * 0.15 + bent);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = side < 0 ? "#ff4757" : "#2ed573";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(tipX, tipY + s * 0.07 + bent, s * 0.028, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    // Borrowed-part patch squares stitched onto the wing.
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.fillRect(side * span * 0.45 - s * 0.05, -s * 0.16 + sweep * 0.5, s * 0.1, s * 0.09);
    ctx.strokeStyle = "rgba(40,30,20,.55)"; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.strokeRect(side * span * 0.45 - s * 0.05, -s * 0.16 + sweep * 0.5, s * 0.1, s * 0.09);
    ctx.setLineDash([]);
  }

  // Tailplane + fin in the borrowed tail's colour.
  for (const side of [-1, 1]) {
    ctx.fillStyle = tailTint;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.05, s * 0.36);
    ctx.lineTo(side * s * 0.54, s * 0.47);
    ctx.lineTo(side * s * 0.51, s * 0.59);
    ctx.lineTo(side * s * 0.05, s * 0.52);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * s * 0.05, s * 0.36);
    ctx.lineTo(side * s * 0.54, s * 0.47); ctx.stroke();
  }
  ctx.fillStyle = tailTint;
  ctx.beginPath();
  ctx.moveTo(-s * 0.035, s * 0.34); ctx.lineTo(0, s * 0.08);
  ctx.lineTo(s * 0.035, s * 0.34); ctx.lineTo(s * 0.035, s * 0.56);
  ctx.lineTo(-s * 0.035, s * 0.56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "900 " + Math.round(s * 0.11) + "px system-ui,sans-serif";
  ctx.textAlign = "center"; ctx.fillText("PW", 0, s * 0.44);

  // Fuselage: cream body, racing stripe, patched panels.
  ctx.fillStyle = "#f7ecd2";
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.58);
  ctx.quadraticCurveTo(s * 0.17, -s * 0.34, s * 0.15, s * 0.05);
  ctx.quadraticCurveTo(s * 0.13, s * 0.38, s * 0.06, s * 0.58);
  ctx.lineTo(-s * 0.06, s * 0.58);
  ctx.quadraticCurveTo(-s * 0.13, s * 0.38, -s * 0.15, s * 0.05);
  ctx.quadraticCurveTo(-s * 0.17, -s * 0.34, 0, -s * 0.58);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(90,70,40,.35)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(-s * 0.045, -s * 0.56); ctx.lineTo(s * 0.045, -s * 0.56);
  ctx.lineTo(s * 0.03, s * 0.56); ctx.lineTo(-s * 0.03, s * 0.56);
  ctx.closePath(); ctx.fill();
  // Rivet lines + a stitched patch that says "borrowed, not born".
  ctx.strokeStyle = "rgba(90,70,40,.4)"; ctx.lineWidth = 1.4;
  for (const yy of [-0.28, -0.02, 0.24]) {
    ctx.beginPath(); ctx.moveTo(-s * 0.14, s * yy);
    ctx.quadraticCurveTo(0, s * (yy + 0.05), s * 0.14, s * yy); ctx.stroke();
  }
  ctx.fillStyle = "rgba(61,139,253,.5)";
  ctx.fillRect(s * 0.055, s * 0.12, s * 0.075, s * 0.11);
  ctx.strokeStyle = "rgba(30,40,60,.6)"; ctx.setLineDash([3, 3]);
  ctx.strokeRect(s * 0.055, s * 0.12, s * 0.075, s * 0.11); ctx.setLineDash([]);

  // Canopy with the pilot's helmet and scarf.
  const glass = ctx.createLinearGradient(0, -s * 0.34, 0, s * 0.02);
  glass.addColorStop(0, "#bfe9ff"); glass.addColorStop(1, "#2e6da8");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -s * 0.16, s * 0.095, s * 0.17, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#274b63"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#f2c14e";
  ctx.beginPath(); ctx.arc(0, -s * 0.13, s * 0.052, 0, 7); ctx.fill();
  ctx.fillStyle = "#274b63"; ctx.fillRect(-s * 0.052, -s * 0.145, s * 0.104, s * 0.026);
  ctx.strokeStyle = "#e4572e"; ctx.lineWidth = s * 0.03; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(s * 0.03, -s * 0.07);
  ctx.quadraticCurveTo(s * 0.16, -s * 0.02 + Math.sin(state.time * 9) * s * 0.02,
    s * 0.24, s * 0.05); ctx.stroke();
  ctx.lineCap = "butt";
  if (p.faults.includes("cracked-canopy")) {
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, -s * 0.26); ctx.lineTo(0, -s * 0.16);
    ctx.lineTo(s * 0.07, -s * 0.24); ctx.moveTo(0, -s * 0.16); ctx.lineTo(s * 0.02, -s * 0.05);
    ctx.stroke();
  }

  // HYDRO floats swing down with the morph; wheels otherwise.
  const floatY = s * (0.34 + p.floatNow * 0.16);
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#5d6b7a"; ctx.lineWidth = s * 0.028;
    ctx.beginPath(); ctx.moveTo(side * s * 0.10, s * 0.12);
    ctx.lineTo(side * s * 0.24, floatY); ctx.stroke();
    if (p.floatNow > 0.25) {
      ctx.fillStyle = "#5cc8ff";
      ctx.beginPath();
      ctx.moveTo(side * s * 0.24 - s * 0.055, floatY + s * 0.16);
      ctx.lineTo(side * s * 0.24 - s * 0.04, floatY - s * 0.20);
      ctx.quadraticCurveTo(side * s * 0.24, floatY - s * 0.30, side * s * 0.24 + s * 0.04, floatY - s * 0.20);
      ctx.lineTo(side * s * 0.24 + s * 0.055, floatY + s * 0.16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(side * s * 0.24 - s * 0.05, floatY - s * 0.02, s * 0.1, s * 0.045);
    } else {
      ctx.fillStyle = "#232a33";
      ctx.beginPath(); ctx.ellipse(side * s * 0.24, floatY + s * 0.05, s * 0.045, s * 0.085, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#cfd8e3";
      ctx.beginPath(); ctx.arc(side * s * 0.24, floatY + s * 0.05, s * 0.02, 0, 7); ctx.fill();
    }
  }

  // Smoke trail when hurt; spray when taxiing on the floats.
  if (p.faults.length > 0 || p.hull < 62) {
    for (let i = 0; i < 7; i++) {
      const t = (state.time * 1.4 + i / 7) % 1;
      ctx.fillStyle = "rgba(60,60,66," + (0.34 * (1 - t)) + ")";
      ctx.beginPath();
      ctx.arc(s * 0.05 + t * s * 0.35, s * 0.5 + t * s * 0.55,
        s * (0.05 + t * 0.16), 0, 7); ctx.fill();
    }
  }
  if (p.onWater) {
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.42, s * 0.62 + Math.sin(a) * s * 0.1,
        2.5 + (i % 3), 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}
