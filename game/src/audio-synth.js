// audio-synth.js — engine, wind, ring chime and fault clunk, all synthesized.
// Starts on first key/click (browser autoplay rules); silent in screenshots.
let ctx = null, engineOsc = null, engineGain = null, windGain = null;

export function startAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth";
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass";
    filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource(); wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
  } catch { ctx = null; }
}

export function updateAudio(plane) {
  if (!ctx) return;
  engineOsc.frequency.value = 52 + plane.throttle * 88 +
    (plane.faults.includes("rough-engine") ? Math.sin(performance.now() / 90) * 9 : 0);
  engineGain.gain.value = 0.015 + plane.throttle * 0.045;
  windGain.gain.value = Math.min(0.05, plane.speed / 4200);
}

export function chime(kind) {
  if (!ctx) return;
  const notes = { ring: [880, 1320], mission: [660, 880, 1100],
    fault: [160, 110], morph: [520, 780], swap: [440, 660, 880] }[kind] || [660];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(); osc.type = kind === "fault" ? "square" : "sine";
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.09;
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.3);
  });
}
