// Ember Banner Tactics — every sound is synthesized with WebAudio at play
// time: bow twangs, blade clashes, a low drum for the enemy phase and a
// small banner-fanfare for victory. No audio files, no network.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0, lowpass = 2400) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { noiseBurst(0.12, 0.04, 0, 900); tone(180, 0.1, 'sine', 0.04, 130); },
  undo: () => tone(520, 0.1, 'triangle', 0.06, 340),
  bow: () => { tone(900, 0.16, 'sawtooth', 0.05, 240); noiseBurst(0.08, 0.05, 0, 4000); },
  blade: () => { noiseBurst(0.14, 0.12, 0, 5200); tone(1500, 0.12, 'square', 0.03, 700); },
  magic: () => { tone(320, 0.35, 'sine', 0.1, 980); tone(480, 0.3, 'triangle', 0.06, 1440, 0.05); },
  hit: () => { noiseBurst(0.16, 0.14, 0, 1600); tone(140, 0.18, 'sine', 0.12, 70); },
  crit: () => { noiseBurst(0.22, 0.16, 0, 3000); tone(1180, 0.2, 'square', 0.05, 590); tone(90, 0.3, 'sine', 0.14, 45); },
  miss: () => tone(700, 0.18, 'sine', 0.05, 1050),
  heal: () => { tone(523, 0.18, 'sine', 0.07); tone(659, 0.18, 'sine', 0.07, null, 0.1); tone(784, 0.26, 'sine', 0.07, null, 0.2); },
  rally: () => { tone(392, 0.16, 'triangle', 0.09); tone(523, 0.16, 'triangle', 0.09, null, 0.12); tone(659, 0.3, 'triangle', 0.09, null, 0.24); },
  drum: () => { tone(72, 0.4, 'sine', 0.16, 48); noiseBurst(0.1, 0.05, 0, 500); },
  death: () => tone(300, 0.45, 'triangle', 0.09, 80),
  victory: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.18)),
};
