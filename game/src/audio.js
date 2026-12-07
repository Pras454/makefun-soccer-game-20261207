// Synthesised match-day sound: whistle, boot on ball, post clang, crowd swell.
// Everything is generated with WebAudio — no files, no network. Audio only
// starts after the player's first click or keypress, as browsers require.

let ctx = null;
let master = null;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startCrowdBed();
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function startCrowdBed() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.45;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.035;
  src.connect(filter).connect(crowdGain).connect(master);
  src.start();
  // Slow swell so the stand feels alive.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(crowdGain.gain);
  lfo.start();
}

export function crowdExcite(amount = 1) {
  if (!ctx || !crowdGain) return;
  const t = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(0.035 + 0.16 * amount, t + 0.12);
  crowdGain.gain.exponentialRampToValueAtTime(0.04, t + 2.6);
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function whistle(blasts = 1) {
  if (!ctx) return;
  for (let i = 0; i < blasts; i++) {
    const t = ctx.currentTime + i * 0.34;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 2350;
    const trill = ctx.createOscillator();
    trill.frequency.value = 38;
    const trillGain = ctx.createGain();
    trillGain.gain.value = 260;
    trill.connect(trillGain).connect(osc.frequency);
    const g = ctx.createGain();
    const dur = blasts > 1 && i === blasts - 1 ? 0.55 : 0.2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.015);
    g.gain.setValueAtTime(0.055, t + dur - 0.04);
    g.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(g).connect(master);
    osc.start(t); trill.start(t);
    osc.stop(t + dur + 0.05); trill.stop(t + dur + 0.05);
  }
}

export function kick(power = 0.5) {
  if (!ctx) return;
  tone(150 - power * 50, 0.13, { type: 'sine', gain: 0.22 + power * 0.25, slideTo: 55 });
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.05);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 900;
  const g = ctx.createGain();
  g.gain.value = 0.1 + power * 0.12;
  src.connect(f).connect(g).connect(master);
  src.start();
}

export function postClang() {
  tone(1244, 0.7, { type: 'triangle', gain: 0.14 });
  tone(1868, 0.5, { type: 'triangle', gain: 0.07 });
}

export function goalHorn() {
  tone(392, 0.9, { type: 'sawtooth', gain: 0.06 });
  tone(523, 0.9, { type: 'sawtooth', gain: 0.06, delay: 0.02 });
  tone(659, 1.1, { type: 'sawtooth', gain: 0.05, delay: 0.04 });
  crowdExcite(1);
}

export function uiClick() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); }
