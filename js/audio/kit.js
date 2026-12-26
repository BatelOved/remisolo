// Drums and clicks, computed once into short buffers.
function noise(n, seed = 7) { const x = new Float32Array(n); let a = seed; for (let i = 0; i < n; i++) { a = (a * 16807) % 2147483647; x[i] = a / 1073741823.5 - 1; } return x; }
function band(x, rate, lo, hi) {                                  // simple band-pass
  const a = Math.exp(-2 * Math.PI * hi / rate), b = Math.exp(-2 * Math.PI * lo / rate); let l = 0, m = 0;
  return x.map(v => { l = (1 - a) * v + a * l; m = (1 - b) * l + b * m; return l - m; });
}
const shape = (x, rate, attack, decay) => x.map((v, i) => { const t = i / rate; return v * Math.min(1, t / attack) * Math.exp(-t / decay); });
const tone = (rate, s, f, decay, drop = 0) => { let ph = 0; return Float32Array.from({ length: Math.round(rate * s) }, (_, i) => { const t = i / rate; ph += 2 * Math.PI * (f + drop * Math.exp(-t / 0.02)) / rate; return Math.sin(ph) * Math.min(1, t / 0.0015) * Math.exp(-t / decay); }); };
const mix = (...xs) => { const n = Math.max(...xs.map(x => x.length)), y = new Float32Array(n); for (const x of xs) for (let i = 0; i < x.length; i++) y[i] += x[i]; return y; };
const level = (x, peak) => { let p = 1e-9; for (const v of x) p = Math.max(p, Math.abs(v)); const n = x.length; return x.map((v, i) => v * peak / p * Math.min(1, (n - i) / 200)); };

export function makeKit(rate) {
  const n = s => noise(Math.round(rate * s));
  return {
    kick: level(tone(rate, 0.35, 52, 0.09, 45), 0.7),
    brush: level(shape(band(n(0.3), rate, 900, 6500), rate, 0.012, 0.06), 0.4),
    shaker: level(shape(band(n(0.09), rate, 5000, 11000), rate, 0.014, 0.016), 0.22),
    // Wood-block clicks: tuned between piano keys and without true overtones, so the microphone does not take them for a note.
    click: level(mix(tone(rate, 0.06, 1209, 0.009), tone(rate, 0.06, 2926, 0.005).map(v => v * 0.5)), 0.5),
    accent: level(mix(tone(rate, 0.07, 1614, 0.011), tone(rate, 0.07, 3906, 0.006).map(v => v * 0.5)), 0.65)
  };
}
/** A short, soft room for the piano: two channels of fading noise. */
export function makeRoom(rate, seconds = 1.3) {
  const n = Math.round(rate * seconds);
  return [11, 23].map(seed => { const x = band(noise(n, seed), rate, 180, 4200); let e = 0; for (let i = 0; i < n; i++) { const t = i / rate; x[i] *= t < 0.008 ? 0 : Math.exp(-t / 0.26) * (1 - Math.exp(-(t - 0.008) / 0.01)); e += x[i] * x[i]; } const g = 1 / Math.sqrt(e); return x.map(v => v * g); });
}
/** Makes a held sound out of a short recording: a stretch that repeats without a seam. Returns { data, from, to } in seconds. */
export function makeLoop(x, rate, from = 0.9, to = 2.5, fade = 0.5) {
  const y = Float32Array.from(x), a = Math.round(from * rate), b = Math.min(Math.round(to * rate), x.length - 1), f = Math.min(Math.round(fade * rate), a);
  for (let i = 0; i < f; i++) { const w = i / f; y[b - f + i] = x[b - f + i] * Math.cos(w * Math.PI / 2) + x[a - f + i] * Math.sin(w * Math.PI / 2); }
  return { data: y, from: a / rate, to: b / rate };
}
