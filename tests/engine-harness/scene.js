// Renders test scenes from recorded piano notes and damages them the way a room, a small speaker and a tablet microphone do.
import { readFileSync, readdirSync } from 'node:fs';
import { makeResampler } from '../../js/engine/dsp.js';
import { makeKit } from '../../js/audio/kit.js';

export function makeRandom(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1));
  r.pick = a => a[Math.floor(r() * a.length)];
  r.normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return r;
}

const shift = (x, ratio) => {                        // plays x faster by ratio (cubic interpolation)
  const n = Math.floor((x.length - 3) / ratio), y = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * ratio, k = Math.floor(p), f = p - k, a = x[k - 1] ?? 0, b = x[k], c = x[k + 1], d = x[k + 2];
    y[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  }
  return y;
};

/** Loads one piano: a folder of <midi>.f32 files (48 kHz mono) -> note(midi) at the wanted rate, starting at the key strike. */
export function loadPiano(dir, rate, seconds = 3) {
  const have = readdirSync(dir).map(f => parseInt(f)).filter(Boolean).sort((a, b) => a - b), cache = new Map(), base = new Map();
  const load = m => {
    if (base.has(m)) return base.get(m);
    const b = readFileSync(`${dir}/${m}.f32`);
    let x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    base.set(m, trim(x, 48000, rate, seconds));
    return base.get(m);
  };
  return midi => {
    if (cache.has(midi)) return cache.get(midi);
    const near = have.reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a);
    const x = near === midi ? load(near) : shift(load(near), 2 ** ((midi - near) / 12));
    cache.set(midi, x);
    return x;
  };
}
/** Cuts silence before the strike, resamples and evens out the level. */
export function trim(x, from, rate, seconds) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  let s = 0; while (s < x.length && Math.abs(x[s]) < peak * 0.03) s++;
  x = x.slice(Math.max(0, s - Math.round(from * 0.002)), s + Math.round(from * (seconds + 0.1)));
  if (rate !== from) { const pad = new Float32Array(x.length + 256); pad.set(x); x = makeResampler(from, rate).push(pad); }
  let e = 0; const n = Math.min(x.length, Math.round(rate * 0.3));
  for (let i = 0; i < n; i++) e += x[i] * x[i];
  const g = 0.1 / Math.sqrt(e / n + 1e-12);
  return x.map(v => v * g);
}

/** notes: [{midi, at, off, gain}] in seconds. */
export function render(piano, notes, seconds, rate, { cents = 0, chorus = 0, rnd } = {}) {
  const out = new Float32Array(Math.ceil(seconds * rate));
  const voice = (x, at, off, g, ratio) => {
    const start = Math.round(at * rate), end = Math.min(out.length, start + Math.floor((x.length - 3) / ratio)), rel = Math.round((off ?? 1e9) * rate);
    let env = 1; const decay = Math.exp(-1 / (0.06 * rate));
    for (let i = start; i < end; i++) {
      if (i > rel) { env *= decay; if (env < 1e-4) break; }
      const p = (i - start) * ratio, k = Math.floor(p), f = p - k;
      out[i] += g * env * (x[k] * (1 - f) + x[k + 1] * f);
    }
  };
  for (const n of notes) {
    const x = piano(n.midi), r = 2 ** ((cents + (n.cents ?? 0)) / 1200);
    voice(x, n.at, n.off, n.gain ?? 1, r);
    if (chorus) { voice(x, n.at + 0.011, n.off, 0.6 * (n.gain ?? 1), r * 2 ** (chorus / 1200)); voice(x, n.at + 0.017, n.off, 0.5 * (n.gain ?? 1), r * 2 ** (-chorus * 0.8 / 1200)); }
  }
  return out;
}

export const rms = x => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };
const biquad = (x, b0, b1, b2, a0, a1, a2) => {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
};
export function filter(x, rate, type, f, q = 0.707, db = 0) {
  const w = 2 * Math.PI * Math.min(f, rate * 0.48) / rate, c = Math.cos(w), al = Math.sin(w) / 2 / q, A = 10 ** (db / 40);
  if (type === 'hp') biquad(x, (1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
  if (type === 'lp') biquad(x, (1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
  if (type === 'peak') biquad(x, 1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
}
function convolve(x, h) {
  // Overlap-add through a complex FFT kept local to the harness.
  const N = 2 ** Math.ceil(Math.log2(x.length + h.length)), re = new Float64Array(N), im = new Float64Array(N);
  re.set(x); im.set(h); fft(re, im);
  const R = new Float64Array(N), I = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    const m = (N - k) & (N - 1), xr = (re[k] + re[m]) / 2, xi = (im[k] - im[m]) / 2, hr = (im[k] + im[m]) / 2, hi = (re[m] - re[k]) / 2;
    R[k] = xr * hr - xi * hi; I[k] = -(xr * hi + xi * hr);          // conjugated, so a forward FFT inverts it
  }
  fft(R, I);
  return Float32Array.from({ length: x.length }, (_, i) => R[i] / N);
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len *= 2) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a), H = len / 2;
    const cr = new Float64Array(H), ci = new Float64Array(H); cr[0] = 1;
    for (let k = 1; k < H; k++) { cr[k] = Math.cos(a * k); ci[k] = Math.sin(a * k); }
    void wr; void wi;
    for (let i = 0; i < n; i += len) for (let k = 0; k < H; k++) {
      const p = i + k, q = p + H, xr = re[q] * cr[k] - im[q] * ci[k], xi = re[q] * ci[k] + im[q] * cr[k];
      re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
    }
  }
}

const kits = new Map();
// ---- damage. Each takes (x, rate, rnd, amount) and returns the damaged signal.
export const damage = {
  room(x, rate, rnd, { rt = rnd.range(0.2, 0.8), wet = rnd.range(0.1, 0.8) } = {}) {
    const n = Math.floor(rate * Math.min(1, rt)), h = new Float32Array(n); let e = 0;
    for (let i = Math.floor(rate * 0.004); i < n; i++) { h[i] = rnd.normal() * Math.exp(-6.9 * i / rate / rt); e += h[i] ** 2; }
    for (let i = 0; i < n; i++) h[i] *= wet / Math.sqrt(e);
    h[0] = 1;
    return convolve(x, h);
  },
  noise(x, rate, rnd, { snr = rnd.range(12, 45), color = rnd.range(0, 1) } = {}) {
    const level = rms(x) * 10 ** (-snr / 20), n = new Float32Array(x.length); let b = 0;
    for (let i = 0; i < n.length; i++) { const w = rnd() * 2 - 1; b = 0.97 * b + 0.25 * w; n[i] = color * b + (1 - color) * w; }
    const g = level / rms(n);
    return x.map((v, i) => v + n[i] * g);
  },
  hum(x, rate, rnd, { base = rnd.pick([50, 60]), snr = rnd.range(-8, 36) } = {}) {
    const g = rms(x) * 10 ** (-snr / 20), amp = [1, 0.7, 0.5, 0.2, 0.25, 0.1].map(a => a * rnd()), ph = amp.map(() => rnd() * 6.28);
    return x.map((v, i) => { let h = 0; for (let k = 0; k < 6; k++) h += amp[k] * Math.sin(2 * Math.PI * base * (k + 1) * i / rate + ph[k]); return v + g * h; });
  },
  rumble(x, rate, rnd, { snr = rnd.range(-12, 24), f = rnd.range(20, 80) } = {}) {
    const n = Float32Array.from(x, () => rnd() * 2 - 1); filter(n, rate, 'lp', f); filter(n, rate, 'lp', f);
    const g = rms(x) * 10 ** (-snr / 20) / rms(n);
    return x.map((v, i) => v + n[i] * g);
  },
  smallSpeaker(x, rate, rnd, { hp = rnd.range(80, 350), steep = rnd() < 0.5, lp = rnd.range(3500, 9000) } = {}) {
    x = Float32Array.from(x); filter(x, rate, 'hp', hp); if (steep) filter(x, rate, 'hp', hp); filter(x, rate, 'lp', lp);
    for (let k = 0; k < 4; k++) filter(x, rate, 'peak', 100 * 60 ** rnd(), rnd.range(0.7, 5), rnd.range(-12, 9));
    return x;
  },
  pumping(x, rate, rnd, { ratio = rnd.range(0.3, 0.9), release = rnd.range(0.1, 0.6) } = {}) {
    let env = 0.001; const a = Math.exp(-1 / (0.005 * rate)), r = Math.exp(-1 / (release * rate)), ref = rms(x);
    return x.map(v => { const m = Math.abs(v); env = m > env ? a * env + (1 - a) * m : r * env + (1 - r) * m; return v * (ref / (env + ref * 0.05)) ** ratio; });
  },
  clipping(x, rate, rnd, { at = rnd.range(0.15, 0.7) } = {}) { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const c = p * at; return x.map(v => Math.max(-c, Math.min(c, v))); },
  knocks(x, rate, rnd, { count = 2 } = {}) {
    x = Float32Array.from(x); const g = rms(x) * 3;
    for (let k = 0; k < count; k++) { const s = Math.floor(rnd() * x.length * 0.95), f = rnd.range(60, 900), d = rnd.range(0.004, 0.04); for (let i = 0; i < rate * 0.15 && s + i < x.length; i++) { const t = i / rate; x[s + i] += g * Math.exp(-t / d) * (0.6 * Math.sin(2 * Math.PI * f * t) + 0.5 * (rnd() - 0.5)); } }
    return x;
  },
  voice(x, rate, rnd, { snr = rnd.range(3, 20) } = {}) {
    // A humming or speaking voice: gliding buzz through moving resonances.
    const n = new Float32Array(x.length); let ph = 0, f = rnd.range(100, 260), target = f, on = 0;
    for (let i = 0; i < n.length; i++) {
      if (i % Math.floor(rate * 0.12) === 0) { target = rnd.range(90, 320); on = rnd() < 0.6 ? 1 : 0; }
      f += (target - f) * 8 / rate; ph += f / rate; ph -= Math.floor(ph);
      n[i] = (on ? 1 : 0) * (ph < 0.1 ? 1 : -0.11) * (1 + 0.2 * (rnd() - 0.5));
    }
    filter(n, rate, 'peak', rnd.range(400, 800), 4, 18); filter(n, rate, 'peak', rnd.range(1000, 2300), 5, 16); filter(n, rate, 'lp', 3000);
    const g = rms(x) * 10 ** (-snr / 20) / (rms(n) + 1e-9);
    return x.map((v, i) => v + n[i] * g);
  },
  appDrums(x, rate, rnd, { db = rnd.range(-18, 6), names = null } = {}) {
    // The app's own metronome and drums coming out of the tablet next to the microphone.
    const kit = kits.get(rate) ?? makeKit(rate); kits.set(rate, kit); x = Float32Array.from(x);
    const g = rms(x) * 10 ** (db / 20) * 8, set = names ?? rnd.pick([['click', 'accent'], ['kick', 'shaker', 'brush', 'shaker'], ['click'], ['kick', 'brush']]), step = rnd.range(0.2, 0.8);
    for (let t = rnd() * step, k = 0; t < x.length / rate; t += step, k++) { const b = kit[set[k % set.length]], s = Math.floor(t * rate); for (let i = 0; i < b.length && s + i < x.length; i++) x[s + i] += g * b[i]; }
    return x;
  },
  // ---- the four below are never used for tuning
  deskEcho(x, rate, rnd, { ms = rnd.range(0.6, 3), g = rnd.range(0.5, 0.85) } = {}) { const d = Math.round(rate * ms / 1000); return x.map((v, i) => v + g * (x[i - d] ?? 0)); },
  phoneBand(x, rate) { x = Float32Array.from(x); for (let k = 0; k < 2; k++) { filter(x, rate, 'hp', 280); filter(x, rate, 'lp', 3400); } return x; },
  gate(x, rate, rnd, { floor = 0.25 } = {}) { let env = 0; const th = rms(x) * 0.5, r = Math.exp(-1 / (0.05 * rate)); let g = 1; return x.map(v => { env = Math.max(Math.abs(v), env * r); g += ((env > th ? 1 : floor) - g) * 0.002; return v * g; }); },
  fan(x, rate, rnd, { snr = rnd.range(6, 20) } = {}) { const n = Float32Array.from(x, () => rnd() * 2 - 1); filter(n, rate, 'peak', 180, 12, 24); filter(n, rate, 'peak', 420, 9, 18); filter(n, rate, 'lp', 1500); const g = rms(x) * 10 ** (-snr / 20) / rms(n); return x.map((v, i) => v + n[i] * g * (1 + 0.4 * Math.sin(2 * Math.PI * 5.3 * i / rate))); }
};

/** A random mix of the damages used for tuning, then a random recording level. */
export function damageRandomly(x, rate, rnd, { drums = false } = {}) {
  const has = p => rnd() < p;
  if (drums && has(0.4)) x = damage.appDrums(x, rate, rnd);
  if (has(0.75)) x = damage.smallSpeaker(x, rate, rnd);
  if (has(0.7)) x = damage.room(x, rate, rnd);
  if (has(0.15)) x = damage.knocks(x, rate, rnd, { count: rnd.int(1, 3) });
  if (has(0.12)) x = damage.voice(x, rate, rnd);
  if (has(0.3)) x = damage.hum(x, rate, rnd);
  if (has(0.35)) x = damage.rumble(x, rate, rnd);
  if (has(0.85)) x = damage.noise(x, rate, rnd);
  if (has(0.3)) x = damage.pumping(x, rate, rnd);
  if (has(0.15)) x = damage.clipping(x, rate, rnd);
  const g = 10 ** (rnd.range(-46, -14) / 20) / (rms(x) + 1e-9);
  return x.map(v => v * g);
}
