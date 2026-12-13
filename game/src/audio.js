// Bamboo Banner — every sound synthesised with WebAudio; no audio files.
// A soft pentatonic pluck loop under short effects for move, hit and bell.

import { G } from './world.js';

let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;
const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const TUNE = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startMusic();
  } catch (err) { ctx = null; }
}

function tone(freq, dur, type, vol, slideTo = null, delay = 0) {
  if (!ctx || G.muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, delay = 0) {
  if (!ctx || G.muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const gain = ctx.createGain(); gain.gain.value = vol;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1400;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || G.muted || G.screen === 'title') return;
    const note = SCALE[TUNE[step % TUNE.length]];
    tone(note, 0.55, 'triangle', 0.045);
    if (step % 4 === 0) tone(note / 2, 1.1, 'sine', 0.05);
    if (step % 8 === 6) tone(note * 2, 0.3, 'sine', 0.02);
    step += 1;
  }, 430);
}

export const sfx = {
  select: () => tone(660, 0.09, 'triangle', 0.08),
  move: () => { noise(0.12, 0.05); tone(330, 0.12, 'sine', 0.04, 440); },
  swing: () => noise(0.16, 0.1),
  hit: (crit) => { noise(0.2, 0.16); tone(crit ? 180 : 140, 0.22, 'square', 0.07, 70); if (crit) tone(1180, 0.3, 'triangle', 0.09); },
  miss: () => tone(520, 0.18, 'sine', 0.06, 260),
  bow: () => { tone(880, 0.14, 'sawtooth', 0.03, 330); noise(0.1, 0.05); },
  heal: () => { tone(523.25, 0.35, 'sine', 0.08); tone(783.99, 0.45, 'sine', 0.07, null, 0.12); },
  bell: () => { tone(1567.98, 0.9, 'sine', 0.12); tone(2093, 0.7, 'sine', 0.06, null, 0.03); },
  ko: () => { tone(392, 0.4, 'triangle', 0.1, 196); noise(0.3, 0.1, 0.05); },
  turn: () => { tone(440, 0.16, 'triangle', 0.07); tone(587.33, 0.22, 'triangle', 0.07, null, 0.1); },
  win: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.14)),
  lose: () => [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.09, null, i * 0.17)),
};
