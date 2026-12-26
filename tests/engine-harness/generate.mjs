// Writes training examples for the note recogniser. node generate.mjs <samples dir> <out prefix> <first seed> <scenes> <piano,piano,...>
import { openSync, writeSync, closeSync } from 'node:fs';
import { loadPiano, makeRandom, render, damageRandomly } from './scene.js';
import { randomNotes } from './music.js';
import { createOnsets } from '../../js/engine/onsets.js';
import { look, LENGTHS, GRID, RATE } from '../../js/engine/spectrum.js';

const [dir, out, seed0, count, names] = process.argv.slice(2);
const pianos = names.split(',').map(n => loadPiano(`${dir}/${n}`, RATE, 3.2));
const fx = openSync(out + '.x', 'w'), fy = openSync(out + '.y', 'w');
export const strikes = (x, threshold) => { const o = createOnsets({ threshold }), r = []; for (let e = 512; e <= x.length; e += 128) { const h = o.frame(x.subarray(e - 512, e), e); if (h) r.push(h.at); } return r; };
for (let s = 0; s < Number(count); s++) {
  const rnd = makeRandom(Number(seed0) + s), notes = randomNotes(rnd, { lo: 36, hi: 96 });
  let x = render(rnd.pick(pianos), notes, 3.4, RATE, { chorus: rnd() < 0.35 ? rnd.range(2, 13) : 0, cents: rnd.normal() * 6, rnd });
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
