// What the note recognizer looks at: the sound just after a key strike next to the sound just before it,
// both as loudness on a musical scale (quarter-semitone steps). Pure.
import { makeFFT, hann } from './dsp.js';

export const RATE = 16000;
export const LENGTHS = [1024, 1536, 2048, 2944, 4096];        // samples after the strike: 64 to 256 ms
export const LOW = 23, STEPS = 4, GRID = (119 - LOW) * STEPS + 1;
const FFT = 4096, LEAD = 64;                                  // start a little before the strike

const fft = makeFFT(FFT), wins = LENGTHS.map(hann), a = new Float32Array(FFT), b = new Float32Array(FFT);
const ma = new Float32Array(FFT / 2 + 1), mb = new Float32Array(FFT / 2 + 1);
const tables = new Map();
function table(cents) {
  if (tables.has(cents)) return tables.get(cents);
  const t = Array.from({ length: GRID }, (_, i) => {
    const f = s => 440 * 2 ** ((LOW + i / STEPS + s / STEPS - 69) / 12 + cents / 1200) / (RATE / FFT);
    return { at: f(0), lo: f(-0.5), hi: f(0.5) };
  });
  tables.set(cents, t);
  return t;
}
const read = (m, t) => {
  if (t.hi >= FFT / 2) return 0;
  const k = Math.floor(t.at), f = t.at - k; let v = m[k] * (1 - f) + m[k + 1] * f;
  for (let i = Math.ceil(t.lo); i <= t.hi; i++) if (m[i] > v) v = m[i];
  return v;
};
/** x: samples, at: strike position in x, step: index into LENGTHS. Writes two rows of GRID bytes into out. */
export function look(x, at, step, cents = 0, out = new Uint8Array(2 * GRID)) {
  const n = LENGTHS[step], w = wins[step], s = at - LEAD, t = table(Math.round(cents));
  for (let i = 0; i < n; i++) { a[i] = (x[s + i] ?? 0) * w[i]; b[i] = (x[s - n + i] ?? 0) * w[i]; }
  fft.magnitudes(a, b, n, ma, mb);
  const post = new Float32Array(GRID), pre = new Float32Array(GRID); let ref = 0, c = 0;
  for (let i = 0; i < GRID; i++) { post[i] = read(ma, t[i]); pre[i] = read(mb, t[i]); if (i >= 88) { ref += post[i] ** 2; c++; } }
  ref = Math.sqrt(ref / c) + 1e-9;
  const q = v => Math.max(0, Math.min(255, Math.round((Math.log10(v / ref + 1e-6) + 2.6) * 60)));   // 1 byte = 0.33 dB
  for (let i = 0; i < GRID; i++) { out[i] = q(post[i]); out[GRID + i] = q(pre[i]); }
  return out;
}
