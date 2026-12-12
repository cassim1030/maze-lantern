// Synthesised WebAudio sounds: no audio files, everything is oscillators.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur = 0.16, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

export const sfx = {
  step() { tone(320 + Math.random() * 60, 0.07, 'triangle', 0.035); },
  bump() { tone(140, 0.11, 'square', 0.05, 0, 90); },
  star(n) { const base = 660 * Math.pow(1.122, n); tone(base, 0.22, 'sine', 0.14); tone(base * 1.5, 0.3, 'sine', 0.1, 0.07); },
  unlock() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.13, i * 0.09)); },
  hurt() { tone(392, 0.3, 'sawtooth', 0.09, 0, 147); },
  hint() { tone(880, 0.18, 'sine', 0.08); tone(1175, 0.24, 'sine', 0.07, 0.1); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.42, 'triangle', 0.14, i * 0.12)); },
  lose() { [440, 349, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, i * 0.16)); },
  click() { tone(740, 0.08, 'triangle', 0.07); },
};
