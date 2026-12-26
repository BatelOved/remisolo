// Runs the trained note recognizer: for each of the 61 keys, how likely it was just struck. Pure.
import { MODEL } from './model.js';
import { GRID, LENGTHS } from './spectrum.js';

const KEYS = 61, NL = LENGTHS.length, H = 20;
const layer = l => {
  const bin = atob(l.data), w = new Float32Array(l.rows * l.cols);
  for (let r = 0; r < l.rows; r++) for (let c = 0; c < l.cols; c++) w[r * l.cols + c] = (bin.charCodeAt(r * l.cols + c) - 128) * l.scale[r];
  return { w, b: Float32Array.from(l.bias), rows: l.rows, cols: l.cols };
};
const [A, B, C, D] = MODEL.layers.map(layer);
const taps = MODEL.ratios.flatMap(r => MODEL.offs.map(o => r + o)), T = taps.length;
const run = (L, x, y, ox = 0, oy = 0, relu = true) => {
  for (let r = 0, i = 0; r < L.rows; r++) { let s = L.b[r]; for (let c = 0; c < L.cols; c++, i++) s += L.w[i] * x[ox + c]; y[oy + r] = relu && s < 0 ? 0 : s; }
};
const inp = new Float32Array(2 * T + 8 + NL), ha = new Float32Array(A.rows), h = new Float32Array((KEYS + 1) * H), g = new Float32Array(MODEL.ctx.length * H), last = new Float32Array(C.rows + H), one = new Float32Array(1);

/** grid: output of look(); step: which look. Returns 61 probabilities for keys 36 to 96. */
export function recognize(grid, step, out = new Float32Array(KEYS)) {
  for (let n = 0; n < KEYS; n++) {
    const base = (n + 13) * 4;
    for (let i = 0; i < T; i++) { const p = base + taps[i], ok = p >= 0 && p < GRID; inp[i] = ok ? grid[p] / 128 : 0; inp[T + i] = ok ? grid[GRID + p] / 128 : 0; }
    for (let i = 0; i < 8; i++) inp[2 * T + i] = Math.exp(-(((n - i * 60 / 7) / 9) ** 2));
    for (let i = 0; i < NL; i++) inp[2 * T + 8 + i] = i === step ? 1 : 0;
    run(A, inp, ha); run(B, ha, h, 0, n * H);
  }
  for (let n = 0; n < KEYS; n++) {
    MODEL.ctx.forEach((c, i) => { const m = n + c, s = (m >= 0 && m < KEYS ? m : KEYS) * H; for (let j = 0; j < H; j++) g[i * H + j] = h[s + j]; });
    run(C, g, last); for (let j = 0; j < H; j++) last[C.rows + j] = h[n * H + j];
    run(D, last, one, 0, 0, false); out[n] = 1 / (1 + Math.exp(-one[0]));
  }
  return out;
}
