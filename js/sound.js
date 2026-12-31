// Every sound is synthesised here: no audio files to download.
import { S } from './store.js';
let ac, out;
const on = () => S.set.sound;
export function audio() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    try {
      ac = new A();
      out = ac.createGain();
      out.gain.value = 0.8;
      out.connect(ac.destination);
    } catch {
      return null;
    }
  }
  if (!['running', 'closed'].includes(ac.state)) ac.resume().catch(() => {}); // suspended, or on an iPhone interrupted by a phone call
  return ac;
}
const env = (g, t, a, d, v) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
};
export function tone(f, d = 0.12, v = 0.12, type = 'sine', when = 0, slide = 0) {
  if (!on() || !audio()) return;
  const t = ac.currentTime + when,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
  env(g, t, 0.008, d, v);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + d + 0.05);
}
let nb;
const noise = () => {
  if (!nb) {
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource();
  s.buffer = nb;
  s.loop = true;
  return s;
};
export function hiss(f, q, d, v, when = 0, shape = 'fall', type = 'bandpass') {
  if (!on() || !audio()) return;
  const t = ac.currentTime + when,
    s = noise(),
    b = ac.createBiquadFilter(),
    g = ac.createGain();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  if (shape === 'diamond') {
    g.gain.linearRampToValueAtTime(v, t + d / 2);
    g.gain.linearRampToValueAtTime(0.0001, t + d);
  } else if (shape === 'flat') {
    g.gain.linearRampToValueAtTime(v, t + 0.02);
    g.gain.setValueAtTime(v, t + d - 0.03);
    g.gain.linearRampToValueAtTime(0.0001, t + d);
  } else {
    g.gain.linearRampToValueAtTime(v, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  }
  s.connect(b).connect(g).connect(out);
  s.start(t);
  s.stop(t + d + 0.05);
}
export const lub = (v = 0.5, when = 0) => {
    tone(58, 0.11, v, 'sine', when, 0.7);
    tone(92, 0.06, v * 0.35, 'triangle', when, 0.6);
  },
  dub = (v = 0.38, when = 0) => {
    tone(82, 0.07, v, 'sine', when, 0.7);
    tone(150, 0.04, v * 0.22, 'triangle', when, 0.7);
  };
export const beep = () => tone(880, 0.07, 0.06, 'sine'),
  tick = () => tone(1500, 0.025, 0.03, 'square'),
  good = () => {
    tone(523, 0.1, 0.12, 'triangle');
    tone(784, 0.18, 0.12, 'triangle', 0.09);
  },
  bad = () => {
    tone(196, 0.16, 0.14, 'triangle');
    tone(147, 0.22, 0.12, 'triangle', 0.1);
  },
  win = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.12, 'triangle', i * 0.1)),
  whoosh = () => hiss(700, 0.7, 0.35, 0.12),
  alarm = () => {
    tone(740, 0.14, 0.1, 'square');
    tone(988, 0.14, 0.1, 'square', 0.18);
  };
export const buzz = p => {
  try {
    navigator.vibrate?.(p);
  } catch {}
};
