// The AI tutor (Claude, when the page runs on claude.ai) and reading aloud.
import { onClaude } from './net.js';
import { S } from './store.js';
const use = async n => {
  try {
    return window.claude?.use ? await window.claude.use(n) : null;
  } catch {
    return null;
  }
};
export const ai = use('sample'),
  voice = use('tts');
const RULES = `You are the tutor inside PhysioQuest, a physiology learning app for students and their teachers. Be warm, exact and brief: at most 130 words unless asked for more. Explain the mechanism step by step in plain words, then give one vivid everyday comparison and say where it stops being true. Use units and typical adult values when they help. If the learner is wrong, say so kindly and show why. Never invent references. You are not a clinician: if someone describes their own symptoms, say you cannot assess them and suggest seeing one. Write plain text; you may use **bold** for key words and lines starting with "- " for short lists. No headings, no tables.`;
export async function askTutor(turns, { context = '', onText, signal, tier = 'default' } = {}) {
  const s = await ai;
  if (!s) throw Object.assign(new Error('The AI tutor works when this page is opened on claude.ai.'), { code: 'none' });
  const input = [
    {
      role: 'user',
      content: `${RULES}\n\nThe learner is looking at this lesson:\n"""\n${context.slice(0, 7000)}\n"""\n\nAnswer the messages that follow.`,
    },
    { role: 'assistant', content: 'Ready.' },
    ...turns,
  ];
  const r = await s(input, { onText, signal, cache: false, modelTier: tier });
  return r.text;
}
export async function askJSON(prompt) {
  const s = await ai;
  if (!s) return null;
  return s.json(prompt);
}
export const aiError = e =>
  ({
    none: 'The AI tutor works when this page is opened on claude.ai.',
    not_granted: 'The tutor stays off until you allow it. Reload the page to be asked again.',
    sampling_disabled: 'The AI tutor is not available for this account.',
    session_expired: 'Sign in to Claude again, then ask once more.',
    rate_limited:
      e?.reason === 'usage_limit'
        ? 'You have reached your Claude usage limit for now. The lessons and games still work.'
        : 'The tutor needs a short rest. Try again in a minute.',
    refused: 'The tutor could not answer that one. Try asking it another way.',
    empty_completion: 'No answer came back. Try a shorter question.',
    cancelled: '',
  })[e?.code] ?? 'The tutor could not answer just now. Try again.';
/* reading aloud: Claude's voice when offered, otherwise the device's own */
export const reader = {
  on: false,
  i: 0,
  async start(lines, onLine, onEnd) {
    this.stop();
    this.on = true;
    const me = (this.tok = {});
    const t = await Promise.race([voice, new Promise(r => setTimeout(() => r(null), 2500))]);
    if (me !== this.tok) return;
    const rate = S.set.voice || 1;
    if (t) {
      try {
        this.t = t;
        const off = t.onLine?.(({ id }) => {
          if (me === this.tok) onLine(+id);
        });
        await t.speak(
          lines.map((text, i) => ({ text: text.slice(0, 1900), id: String(i) })),
          { rate, language: 'en' },
        );
        off?.();
      } catch (e) {
        if (e?.code === 'not_granted') this.t = null;
      }
      if (me === this.tok) {
        this.on = false;
        onEnd();
      }
      return;
    }
    const sy = window.speechSynthesis;
    if (!sy) {
      this.on = false;
      onEnd('Reading aloud is not available in this browser');
      return;
    }
    const next = i => {
      if (me !== this.tok) return;
      if (i >= lines.length) {
        this.on = false;
        return onEnd();
      }
      onLine(i);
      const u = new SpeechSynthesisUtterance(lines[i]);
      u.rate = rate;
      u.lang = 'en';
      u.onend = () => next(i + 1);
      u.onerror = () => {
        if (me === this.tok) {
          this.on = false;
          onEnd();
        }
      };
      sy.speak(u);
    };
    next(0);
  },
  stop() {
    this.tok = null;
    this.on = false;
    try {
      this.t?.stop();
    } catch {}
    try {
      window.speechSynthesis?.cancel();
    } catch {}
  },
};
export { onClaude };
