// Measures the detector on recorded pianos. node evaluate.mjs <samples dir> [quick]
// Tuned: pianos and damages the recogniser was trained with (other random scenes). Held out: pianos, damages or both it never met.
import { loadPiano, makeRandom, render, damage as D, damageRandomly, rms } from './scene.js';
import { createDetector } from '../../js/engine/detector.js';
import { runOld } from './old-detector.js';

const dir = process.argv[2], per = process.argv[3] === 'quick' ? 1 : 3, R = 48000, only = process.argv[4];
const TUNED = ['sal4', 'sal8', 'sal12', 'musyng', 'fatboy', 'bright'], HELD = ['fluid', 'egrand', 'nbro', 'sal15'];
const tuned = damageRandomly;
const held = (x, r, rnd) => {
  const pick = rnd.int(0, 5);
  x = D.smallSpeaker(x, r, rnd); if (rnd() < 0.5) x = D.deskEcho(x, r, rnd);
  if (pick === 0) x = D.phoneBand(x, r); if (pick === 1) x = D.gate(x, r, rnd); if (pick === 2) x = D.fan(x, r, rnd);
  if (pick === 3) x = D.room(x, r, rnd, { rt: 1.3, wet: 0.9 }); if (pick === 4) { x = D.hum(x, r, rnd, { base: 100, snr: 0 }); }
  x = D.noise(x, r, rnd, { snr: rnd.range(15, 35) });
  const g = 10 ** (rnd.range(-46, -14) / 20) / rms(x); return x.map(v => v * g);
};
const SURE = 0.6;
function listen(x, { due, old } = {}) {
  if (old) return runOld(x, R).map(e => ({ midi: e.midi, time: e.time, confidence: 1, decided: e.time }));
  const d = createDetector({ sampleRate: R }), out = [];
  if (due) d.setExpected(due);
  for (let i = 0; i < x.length; i += 1024) for (const e of d.push(x.subarray(i, i + 1024))) if (e.type === 'on') out.push({ ...e, decided: Math.max(e.decided, 0) });
  return out;
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1).padStart(5) + '%' : '    -';
const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const pianos = {}; const piano = n => pianos[n] ??= loadPiano(`${dir}/${n}`, R, 2.2);

function trial(names, dmg, seed, midis, { opts = {}, ringing = true } = {}) {
  const rnd = makeRandom(seed), at = 1.0, notes = midis.map(m => ({ midi: m, at: at + rnd() * 0.02, off: 1.7, gain: 10 ** (rnd.range(-3, 3) / 20) }));
  if (ringing) { const p = midis[0] + rnd.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7]); if (p >= 36 && p <= 96 && !midis.includes(p)) notes.push({ midi: p, at: 0.45, off: rnd() < 0.7 ? 1.0 : 2, gain: 1 }); }
  const x = dmg(render(piano(rnd.pick(names)), notes, 1.9, R, { chorus: rnd() < 0.5 ? rnd.range(2, 12) : 0, cents: rnd.normal() * 5 }), R, rnd);
  const ev = listen(x, opts), near = ev.filter(e => e.time > 0.93), sure = near.filter(e => e.confidence >= SURE);
  return { right: midis.filter(m => sure.some(e => e.midi === m)).length, wrong: sure.filter(e => !midis.includes(e.midi)), guess: near.filter(e => e.confidence < SURE), ev: near, sure };
}
const SETS = [['Tuned pianos, tuned damage', TUNED, tuned, 1e6], ['Held-out pianos, tuned damage', HELD, tuned, 2e6], ['Tuned pianos, held-out damage', TUNED, held, 3e6], ['Held-out pianos, held-out damage', HELD, held, 4e6]];
if (!only || only === 'singles') for (const old of [true, false]) for (const [name, ps, dmg, s0] of SETS) {
  const rows = [[36, 47], [48, 59], [60, 71], [72, 83], [84, 96]].map(([lo, hi]) => {
    let n = 0, ok = 0, only = 0, miss = 0, wrong = 0, sub = 0; const lat = [];
    for (let m = lo; m <= hi; m++) for (let k = 0; k < per * 2; k++) {
      const t = trial(ps, dmg, s0 + m * 100 + k, [m], { opts: { old } }); n++;
      const first = t.sure[0]; if (old ? first?.midi === m : t.right) { ok++; const e = t.sure.find(e => e.midi === m); lat.push(1000 * (e.decided - 1.01)); }
      if (t.right && !t.wrong.length) only++; if (!t.sure.length) miss++; if (t.wrong.length) wrong++;
      if (t.wrong.some(e => e.midi < m && Math.abs(2 ** ((m - e.midi) / 12) - Math.round(2 ** ((m - e.midi) / 12))) < 0.06)) sub++;
    }
    return `${lo}-${hi}: right ${pct(ok, n)} exact ${pct(only, n)} wrong ${pct(wrong, n)} low-octave ${pct(sub, n)} nothing ${pct(miss, n)} ms ${lat.length ? Math.round(q(lat, 0.5)) + '/' + Math.round(q(lat, 0.95)) : '-'} (n=${n})`;
  });
  console.log(`\nSINGLE NOTES, ${old ? 'OLD' : 'NEW'} detector. ${name}\n  ` + rows.join('\n  '));
}
if (!only || only === 'chords') for (const [label, shapes] of [['TWO NOTES', [[3], [4], [5], [7], [8], [9], [12], [16], [19], [24]]], ['TRIADS', [[4, 7], [3, 7], [5, 9], [3, 8], [4, 9], [5, 8]]]]) for (const [name, ps, dmg, s0] of SETS) {
  let n = 0, all = 0, got = 0, extra = 0, oct = 0, octN = 0;
  for (let i = 0; i < 40 * per; i++) { const rnd = makeRandom(s0 + 7e5 + i), sh = rnd.pick(shapes), r = rnd.int(43, 84 - sh.at(-1)), set = [r, ...sh.map(d => r + d)]; const t = trial(ps, dmg, s0 + 8e5 + i, set); n++; got += t.right; if (t.right === set.length) all++; if (t.wrong.length) extra++; if (sh[0] === 12 || sh[0] === 24) { octN++; if (t.right === 2) oct++; } }
  console.log(`${label}, ${name}: all found ${pct(all, n)}, notes found ${pct(got, n * (label === 'TRIADS' ? 3 : 2))}, with a false extra ${pct(extra, n)}${octN ? `, octaves both found ${pct(oct, octN)} of ${octN}` : ''}`);
}
if (!only || only === 'wrong') for (const [name, ps, dmg, s0] of SETS) {
  // The learner plays the wrong key while another one is expected.
  const res = {};
  for (const [kind, ds] of [['semitone', [-1, 1]], ['neighbour', [-2, 2]], ['octave', [-12, 12]], ['third/fifth', [-7, -4, 4, 7]]]) {
    let n = 0, fooled = 0, caught = 0, unsure = 0;
    for (let i = 0; i < 40 * per; i++) { const rnd = makeRandom(s0 + 5e5 + i), m = rnd.int(48, 84), due = m + rnd.pick(ds); const t = trial(ps, dmg, s0 + 6e5 + i, [m], { opts: { due: [due] }, ringing: false }); n++; if (t.sure.some(e => e.midi === due)) fooled++; else if (t.right) caught++; else unsure++; }
    res[kind] = `${kind}: caught ${pct(caught, n)} not sure ${pct(unsure, n)} FOOLED ${pct(fooled, n)}`;
  }
  console.log(`WRONG NOTE, ${name}\n  ` + Object.values(res).join('\n  '));
}
if (!only || only === 'silence') {
  let f = 0, g = 0, sec = 0;
  for (let i = 0; i < 12 * per; i++) { const rnd = makeRandom(9e6 + i); let x = new Float32Array(R * 5).map(() => 1e-3 * (rnd() - 0.5)); x = D.noise(x, R, rnd, { snr: 0, color: rnd() }); if (i % 2) x = D.knocks(x, R, rnd, { count: 5 }); if (i % 3 === 0) x = D.voice(x, R, rnd, { snr: -15 }); if (i % 3 === 1) x = D.hum(x, R, rnd, { snr: -10 }); const e = listen(x.map(v => v * 10)); f += e.filter(v => v.confidence >= SURE).length; g += e.filter(v => v.confidence < SURE).length; sec += 5; }
  console.log(`NO PIANO (noise, knocks, voice, hum): ${(60 * f / sec).toFixed(1)} false notes a minute, ${(60 * g / sec).toFixed(1)} low-confidence guesses a minute`);
}
