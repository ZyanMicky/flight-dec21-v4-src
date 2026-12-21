// wing-forms.js — the four morphing wing shapes and what each one is for.
// One airframe, four wings: fold it, spread it, stub it, float it.
export const WING_FORMS = [
  { id: "dart", key: "1", name: "DART", tag: "folded · fast gates",
    span: 0.42, sweep: 0.85, lift: 0.72, drag: 0.55, stall: 58, topSpeed: 212,
    turn: 0.8, climb: 0.75, water: false, color: "#ffcf4d",
    blurb: "wings folded to a dart — thread the narrow rings" },
  { id: "glider", key: "2", name: "GLIDER", tag: "spread · ride thermals",
    span: 1.55, sweep: 0.08, lift: 1.5, drag: 0.8, stall: 30, topSpeed: 118,
    turn: 0.62, climb: 1.15, water: false, color: "#7ee2a8",
    blurb: "wings spread wide — soar the thermals, sip fuel" },
  { id: "stol", key: "3", name: "STOL", tag: "stub · short strips",
    span: 0.78, sweep: 0.25, lift: 1.25, drag: 1.15, stall: 36, topSpeed: 132,
    turn: 1.25, climb: 1.3, water: false, color: "#ff9d5c",
    blurb: "stub wings, huge flaps — land on a postage stamp" },
  { id: "hydro", key: "4", name: "HYDRO", tag: "floats · water rescue",
    span: 1.05, sweep: 0.15, lift: 1.1, drag: 1.0, stall: 40, topSpeed: 126,
    turn: 0.9, climb: 0.95, water: true, color: "#5cc8ff",
    blurb: "pontoons down — ditch, rescue, take off from the sea" },
];

export function formById(id) {
  return WING_FORMS.find((f) => f.id === id) || WING_FORMS[1];
}

// Morphing is animated: span and sweep ease toward the target form so the
// screenshot (and the pilot) can see the wing halfway between two shapes.
export function morphStep(plane, dt) {
  const target = formById(plane.form);
  const rate = Math.min(1, dt * 1.6);
  plane.spanNow += (target.span - plane.spanNow) * rate;
  plane.sweepNow += (target.sweep - plane.sweepNow) * rate;
  plane.floatNow += ((target.water ? 1 : 0) - plane.floatNow) * rate;
  plane.morphing = Math.abs(target.span - plane.spanNow) > 0.03;
  return plane.morphing;
}

export function setWingForm(plane, id, events) {
  if (plane.form === id) return false;
  plane.form = id;
  const f = formById(id);
  events.push({ kind: "morph", text: "WINGS → " + f.name + " · " + f.tag, t: 0 });
  return true;
}
