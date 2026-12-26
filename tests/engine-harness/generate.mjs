// Writes training examples for the note recognizer. node generate.mjs <samples dir> <out prefix> <first seed> <scenes> <piano,piano,...>
import { openSync, writeSync, closeSync } from 'node:fs';
import { loadPiano, makeRandom, render, damageRandomly } from './scene.js';
import { randomNotes } from './music.js';
import { createOnsets } from '../../js/engine/onsets.js';
import { look, LENGTHS, GRID, RATE } from '../../js/engine/spectrum.js';

const [dir, out, seed0, count, names] = process.argv.slice(2);
const pianos = names.split(',').map(n => loadPiano(`${dir}/${n}`, RATE, 3.2));
const bass = loadPiano(`${dir}/band-bass`, RATE, 3), strings = loadPiano(`${dir}/band-strings`, RATE, 3);
const fx = openSync(out + '.x', 'w'), fy = openSync(out + '.y', 'w');
export const strikes = (x, threshold) => { const o = createOnsets({ threshold }), r = []; for (let e = 512; e <= x.length; e += 128) { const h = o.frame(x.subarray(e - 512, e), e); if (h) r.push(h.at); } return r; };
for (let s = 0; s < Number(count); s++) {
  const rnd = makeRandom(Number(seed0) + s), notes = randomNotes(rnd, { repeat: rnd() < 0.3 ? 0.6 : 0.12 });
  let x = render(rnd.pick(pianos), notes, 3.4, RATE, { chorus: rnd() < 0.35 ? rnd.range(2, 13) : 0, cents: rnd.normal() * 6, rnd });
  if (process.env.BAND && rnd() < 0.5) {                     // the app's backing band, which must not be taken for the learner
    const s = [], b = [], beat = rnd.range(0.35, 0.9); let root = rnd.int(48, 59);
    for (let t = rnd() * beat, k = 0; t < 3.3; t += beat, k++) { if (k % 4 === 0) { root = rnd.int(48, 59); for (const d of rnd.pick([[7, 12, 16], [12, 15, 19], [9, 12, 17]])) s.push({ midi: root + d, at: t, off: t + 4 * beat - 0.05, gain: 0.33 }); } if (k % 2 === 0) b.push({ midi: root - 12 - (k % 4 ? 5 : 0), at: t, off: t + 1.8 * beat }); }
    const y = render(strings, s, 3.4, RATE), z = render(bass, b, 3.4, RATE); for (let i = 0; i < y.length; i++) { y[i] += z[i]; }
    let e = 0, f = 0; for (let i = 0; i < x.length; i++) { e += x[i] ** 2; f += y[i] ** 2; }
    const g = Math.sqrt(e / (f + 1e-9)) * 10 ** (rnd.range(-15, 5) / 20); x = x.map((v, i) => v + g * y[i]);
  }
  if (rnd() < 0.93) x = damageRandomly(x, RATE, rnd, { drums: true });
  const ats = strikes(x, 0.07);
  if (rnd() < 0.4) ats.push(Math.round(rnd.range(0.4, 2.8) * RATE));
  for (const at of ats) {
    if (at < 200 || at + 4096 > x.length) continue;
    const X = new Uint8Array(LENGTHS.length * 2 * GRID), Y = new Uint8Array(LENGTHS.length * 61);
    LENGTHS.forEach((n, k) => {
      look(x, at, k, 0, X.subarray(k * 2 * GRID, (k + 1) * 2 * GRID));
      for (const o of notes) { const d = o.at - at / RATE, i = k * 61 + o.midi - 36; if (d > -0.05 && d < 0.045) Y[i] = 1; else if (d > -0.12 && d < n / RATE && Y[i] !== 1) Y[i] = 2; }
    });
    writeSync(fx, X); writeSync(fy, Y);
  }
}
closeSync(fx); closeSync(fy);
