// Finds key strikes in a 16 kHz signal: sudden growth across many pitch bands at once.
// Sensitive on purpose. The note recognizer discards strikes that bring no new note.
import { makeFFT, hann } from './dsp.js';

const RATE = 16000, SIZE = 512, HOP = 128, BANDS = 32, LAG = 3;

export function createOnsets({ threshold = 0.16 } = {}) {
  const fft = makeFFT(SIZE), win = hann(SIZE), x = new Float32Array(SIZE), mag = new Float32Array(SIZE / 2 + 1);
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => Math.max(3 + i * 0.5, 130 * (7600 / 130) ** (i / BANDS) / (RATE / SIZE)));
  const floor = new Float32Array(BANDS).fill(1e-4), hist = Array.from({ length: LAG + 2 }, () => new Float32Array(BANDS));
  const flux = [0, 0, 0, 0, 0, 0, 0], recent = new Float32Array(48).fill(0.02);
  let frames = 0, last = -1e9, sorted = [];
  return {
    hop: HOP, size: SIZE,
    /** Takes the SIZE samples ending at `end` (in samples). Returns { at, strength } for a strike, else null. */
    frame(samples, end) {
      for (let i = 0; i < SIZE; i++) x[i] = samples[i] * win[i];
      fft.magnitudes(x, null, SIZE, mag);
      const cur = hist[frames % hist.length], a = hist[(frames + hist.length - 2) % hist.length], b = hist[(frames + hist.length - 3) % hist.length];
      let f = 0;
      for (let k = 0; k < BANDS; k++) {
        const lo = edges[k], hi = edges[k + 1]; let e = 0, w = 0;
        for (let i = Math.floor(lo); i <= Math.min(hi, SIZE / 2); i++) { e += mag[i] ** 2; w++; }
        e = Math.sqrt(e / w);
        floor[k] = e < floor[k] ? floor[k] * 0.9 + e * 0.1 : Math.min(floor[k] * 1.004, e + 1e-9);
        floor[k] = Math.max(floor[k], 2e-5);
        cur[k] = Math.log10(1 + e / floor[k] / 3);
        if (frames > LAG) f += Math.max(0, cur[k] - Math.max(a[k], b[k]));
      }
      f /= BANDS;
      frames++;
      flux.push(f); flux.shift();
      recent[frames % recent.length] = f;
      if (frames % 8 === 0 || !sorted.length) sorted = Array.from(recent).sort((p, q) => p - q);
      const mid = flux[3], limit = threshold * 0.5 + 1.6 * sorted[Math.floor(recent.length * 0.6)];
      if (mid < Math.max(limit, threshold * 0.6) || mid < Math.max(...flux) || frames < 8) return null;
      const at = end - 3 * HOP - SIZE / 2 - 40;
      if (at - last < RATE * 0.045) return null;
      last = at;
      return { at, strength: mid };
    }
  };
}
