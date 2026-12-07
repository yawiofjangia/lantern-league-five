// audio.js — every sound is synthesized with WebAudio: a crowd bed of
// filtered noise that swells on goals, the referee's whistle, boot-on-ball
// thumps, the clang of the post, and small interface clicks. No audio
// files; the context starts on the first user gesture, as browsers require.

let ctx = null;
let master = null;
let crowdGain = null;
let muted = false;
let crowdLevel = 0.05;
let crowdTarget = 0.05;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startCrowdBed();
}

function startCrowdBed() {
  const seconds = 2;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // soften toward a murmur
    data[i] = last * 0.9;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = crowdLevel;
  source.connect(filter).connect(crowdGain).connect(master);
  source.start();
}

// Ease the crowd toward its target level; called once per frame.
export function updateCrowd(dt) {
  if (!ctx || !crowdGain) return;
  crowdLevel += (crowdTarget - crowdLevel) * Math.min(1, dt * 2.4);
  crowdGain.gain.value = crowdLevel;
}

export function setCrowdExcitement(level) {
  crowdTarget = 0.05 + level * 0.3;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

function tone({ type = 'sine', from = 440, to = null, dur = 0.15, gain = 0.2, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst({ dur = 0.08, gain = 0.25, freq = 1800, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  source.connect(filter).connect(g).connect(master);
  source.start(t0);
}

export function playKick(power = 0.4) {
  tone({ type: 'sine', from: 150, to: 55, dur: 0.12, gain: 0.25 + power * 0.3 });
  noiseBurst({ dur: 0.05, gain: 0.12 + power * 0.12, freq: 2400 });
}

export function playWhistle(blasts = 1) {
  for (let i = 0; i < blasts; i++) {
    tone({ type: 'square', from: 2250, to: 2150, dur: blasts > 1 && i === blasts - 1 ? 0.5 : 0.16, gain: 0.06, delay: i * 0.22 });
  }
}

export function playPostClang() {
  tone({ type: 'triangle', from: 1900, to: 1500, dur: 0.4, gain: 0.16 });
  tone({ type: 'triangle', from: 2850, to: 2400, dur: 0.25, gain: 0.08 });
}

export function playGoalCheer() {
  setCrowdExcitement(1);
  tone({ type: 'sawtooth', from: 392, dur: 0.5, gain: 0.05 });
  tone({ type: 'sawtooth', from: 523, dur: 0.5, gain: 0.05, delay: 0.08 });
  tone({ type: 'sawtooth', from: 659, dur: 0.7, gain: 0.05, delay: 0.16 });
  noiseBurst({ dur: 0.7, gain: 0.14, freq: 3200 });
}

export function playTackle() {
  noiseBurst({ dur: 0.09, gain: 0.2, freq: 900 });
}

export function playClick() {
  tone({ type: 'sine', from: 660, to: 520, dur: 0.07, gain: 0.12 });
}
