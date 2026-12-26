// Measures what the microphone delivers while "Check my piano" runs: loudness, the strongest tones, and breaks in the sound.
// Only numbers leave this file. The sound itself stays in a short memory that is overwritten all the time and wiped at the end. Pure.
import { makeFFT, hann } from './dsp.js';

const SECONDS = 8, SIZE = 16384;
const db = v => Math.round(20 * Math.log10(v + 1e-7));

export function createProbe(rate) {
  const n = Math.round(rate * SECONDS), ring = new Float32Array(n), fft = makeFFT(SIZE), mag = new Float32Array(SIZE / 2 + 1);
  let total = 0, mark = 0, first = null, firstWall = 0, lastWall = 0, lastT = 0, gaps = 0, lost = 0, empty = 0, clipped = 0, longest = 0;
  const get = i => i < 0 || i < total - n || i >= total ? 0 : ring[i % n];
  return {
    /** t: sound-clock time of the first sample in seconds; wall: page clock in milliseconds. */
    push(t, x, wall) {
      if (first === null) { first = t; firstWall = wall; } else { const d = t - lastT; if (Math.abs(d) > 0.002) { gaps++; lost += d; } longest = Math.max(longest, wall - lastWall); }
      lastT = t + x.length / rate; lastWall = wall;
      let z = 0; for (const v of x) { ring[total++ % n] = v; if (v === 0) z++; if (v >= 0.99 || v <= -0.99) clipped++; }
      if (z > x.length / 4) empty++;
    },
    /** Start of a question: only sound from here on is measured. */
    mark() { mark = total; },
    /** The loudest moment since the mark, in numbers, or null when nothing arrived. */
    describe() {
      const hop = Math.round(rate * 0.02), from = Math.max(mark, total - n), levels = [];
      for (let i = from; i + hop <= total; i += hop) { let e = 0; for (let k = 0; k < hop; k++) e += get(i + k) ** 2; levels.push(Math.sqrt(e / hop)); }
      if (levels.length < 5) return null;
      let top = 0; for (let i = 0; i < levels.length; i++) if (levels[i] > levels[top]) top = i;
      const floor = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.1)];
      const start = from + (top + 1) * hop, len = Math.min(8192, total - start); if (len < 2048) return { level: db(levels[top]), floor: db(floor), tones: [], clicks: 0 };
      const w = hann(len), x = new Float32Array(SIZE); for (let i = 0; i < len; i++) x[i] = get(start + i) * w[i];
      fft.magnitudes(x, null, len, mag); x.fill(0);
      const bin = rate / SIZE, peaks = [], gap = Math.ceil(2.5 * rate / len / bin);
      for (let k = Math.ceil(40 / bin); k < Math.min(SIZE / 2 - 1, 5000 / bin); k++) {
        let best = true; for (let j = Math.max(1, k - gap); j <= k + gap; j++) if (mag[j] > mag[k] || mag[j] === mag[k] && j < k) { best = false; break; }
        if (best) { const a = mag[k - 1], b = mag[k], c = mag[k + 1]; peaks.push({ hz: (k + 0.5 * (a - c) / (a - 2 * b + c || 1)) * bin, m: b }); }
      }
      peaks.sort((a, b) => b.m - a.m); const loud = peaks[0]?.m || 1;
      // A break in the sound shows as a jump far larger than its neighbours.
      let clicks = 0, avg = 0; for (let i = 2; i < len; i++) { const d = Math.abs(get(start + i) - 2 * get(start + i - 1) + get(start + i - 2)); if (i > 200 && d > 12 * avg + 1e-5) { clicks++; i += 32; } avg += (d - avg) * 0.01; }
      return { level: db(levels[top]), floor: db(floor), clicks, tones: peaks.slice(0, 9).filter(p => p.m > loud * 0.01).sort((a, b) => a.hz - b.hz).map(p => ({ hz: Math.round(p.hz * 10) / 10, db: db(p.m / loud) })) };
    },
    /** How steadily sound arrives. speed: samples received against the page clock, 1 is right. */
    flow() { const s = (lastWall - firstWall) / 1000; return { rate, seconds: +s.toFixed(1), speed: s > 2 ? +((lastT - first) / s).toFixed(3) : null, received: s > 2 ? +(total / rate / s).toFixed(3) : null, gaps, lostMs: Math.round(lost * 1000), empty, clipped, longestWaitMs: Math.round(longest) }; },
    clear() { ring.fill(0); mag.fill(0); total = mark = 0; }
  };
}
