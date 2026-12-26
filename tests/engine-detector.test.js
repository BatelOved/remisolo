// The microphone detector on recorded piano notes (Fluid R3 GM by Frank Wen, CC BY 3.0), damaged like a small speaker, a room and a tablet.
// Broader measurements: tests/engine-harness/evaluate.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDetector } from '../js/engine/detector.js';
import { makeResampler } from '../js/engine/dsp.js';
import { makeRandom, render, damage as D, rms } from './engine-harness/scene.js';
import { runOld } from './engine-harness/old-detector.js';

const RATE = 48000, bin = readFileSync(new URL('./engine-notes.bin', import.meta.url)), keys = [...bin.subarray(0, 16)].filter(Boolean), cache = new Map();
const recorded = m => { const k = keys.indexOf(m), x = Float32Array.from({ length: 16000 }, (_, i) => { const v = (bin[16 + k * 16000 + i] - 128) / 127; return Math.sign(v) * (256 ** Math.abs(v) - 1) / 255; }); const y = makeResampler(16000, RATE).push(x), g = 0.1 / rms(y.subarray(0, 14400)); return y.map(v => v * g); };
const piano = midi => { if (cache.has(midi)) return cache.get(midi); let x; if (keys.includes(midi)) x = recorded(midi); else { const near = keys.reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a), src = piano(near), r = 2 ** ((midi - near) / 12); x = Float32Array.from({ length: Math.floor((src.length - 2) / r) }, (_, i) => { const p = i * r, k = Math.floor(p); return src[k] + (p - k) * (src[k + 1] - src[k]); }); } cache.set(midi, x); return x; };
const loud = (x, l = 0.03) => { const g = l / rms(x); return x.map(v => v * g); };
const DAMAGE = {
  'mains hum': (x, r) => D.hum(x, RATE, r, { base: 60, snr: 2 }),
  'small speaker': (x, r) => D.smallSpeaker(x, RATE, r, { hp: 300, steep: true, lp: 6000 }),
  'room and noise': (x, r) => D.noise(D.room(x, RATE, r, { rt: 0.6, wet: 0.7 }), RATE, r, { snr: 14 }),
  'level pumping': (x, r) => D.pumping(D.rumble(x, RATE, r, { snr: 0, f: 45 }), RATE, r, { ratio: 0.7, release: 0.2 })
};
const hear = (x, { due, playing } = {}) => { const d = createDetector({ sampleRate: RATE }), out = []; if (due) d.setExpected(due); for (let i = 0; i < x.length; i += 512) { if (playing) d.setPlaying(playing(i / RATE)); out.push(...d.push(x.subarray(i, i + 512))); } return out; };
const sure = (ev, t = 0) => ev.filter(e => e.type === 'on' && e.confidence >= 0.6 && e.time > t).map(e => e.midi);
const ASKED = [60, 62, 64, 65, 67, 64, 52, 76];
const tune = (list, gap, hold) => list.map((midi, i) => ({ midi, at: 0.5 + i * gap, off: 0.5 + i * gap + hold }));

test('the first detector hears notes octaves too low, the new one does not', () => {
  let oldRight = 0, oldLow = 0, right = 0, low = 0, n = 0;
  for (const [name, f] of Object.entries(DAMAGE)) {
    const x = loud(f(render(piano, tune(ASKED, 0.8, 0.95), 7.2, RATE, { chorus: 6 }), makeRandom(5))), a = runOld(x, RATE), b = hear(x);
    ASKED.forEach((m, i) => {
      const t = 0.5 + 0.8 * i, isLow = h => h < m && Math.abs(2 ** ((m - h) / 12) - Math.round(2 ** ((m - h) / 12))) < 0.06;
      const o = a.find(e => e.time > t && e.time < t + 0.75)?.midi, w = b.filter(e => e.type === 'on' && e.confidence >= 0.6 && Math.abs(e.time - t) < 0.1).map(e => e.midi);
      n++; oldRight += o === m; oldLow += o !== undefined && isLow(o); right += w.length === 1 && w[0] === m; low += w.some(isLow);
    });
    void name;
  }
  assert.ok(oldLow >= 2, `old detector went low ${oldLow} times, right ${oldRight} of ${n}`);
  assert.ok(right >= n - 1, `new detector right ${right} of ${n}`); assert.equal(low, 0);
});
test('every key from Do 2 to Do 7 through a small speaker', () => {
  let right = 0, wrong = 0; const missed = [];
  for (let m = 36; m <= 96; m++) { const r = makeRandom(m), x = loud(D.noise(D.smallSpeaker(render(piano, [{ midi: m, at: 0.4 }], 1.0, RATE), RATE, r), RATE, r, { snr: 25 }), 0.01), s = sure(hear(x)); if (s.includes(m)) right++; else missed.push(m); if (s.some(v => v !== m)) wrong++; }
  assert.ok(right >= 59, `missed ${missed}`); assert.ok(wrong <= 2, `${wrong} with a wrong extra`);
});
test('expecting another key never turns a wrong note into a right one', () => {
  let fooled = 0;
  for (const m of [48, 55, 60, 64, 67, 72, 79]) for (const d of [-12, -2, -1, 1, 2, 12]) { const r = makeRandom(m * 50 + d), x = loud(D.noise(render(piano, [{ midi: m, at: 0.4 }], 0.9, RATE), RATE, r, { snr: 18 })); if (sure(hear(x, { due: [m + d] })).includes(m + d)) fooled++; }
  assert.equal(fooled, 0);
});
test('chords, repeated keys, and a held note under a new one', () => {
  const r = makeRandom(3), chord = loud(D.noise(render(piano, [60, 64, 67].map((midi, i) => ({ midi, at: 0.4 + i * 0.01 })), 1.1, RATE), RATE, r, { snr: 25 }));
  assert.deepEqual(sure(hear(chord)).sort(), [60, 64, 67]);
  assert.deepEqual(sure(hear(loud(render(piano, tune([64, 64, 64, 64], 0.35, 0.3), 2.2, RATE)))), [64, 64, 64, 64]);
  assert.deepEqual(sure(hear(loud(render(piano, [{ midi: 48, at: 0.4 }, { midi: 67, at: 0.9 }], 1.6, RATE)))), [48, 67]);
});
test('times are the moment of the strike, answers come within a third of a second', () => {
  for (const rate of [44100, 48000]) { const d = createDetector({ sampleRate: rate }), src = render(piano, [{ midi: 62, at: 0.7 }], 1.3, RATE), x = rate === RATE ? src : makeResampler(RATE, rate).push(src); let got, when; for (let i = 0; i < x.length && !got; i += 512) { got = d.push(x.subarray(i, i + 512)).find(e => e.type === 'on'); when = (i + 512) / rate; } assert.equal(got.midi, 62); assert.ok(Math.abs(got.time - 0.7) < 0.025, String(got.time)); assert.ok(when - 0.7 < 0.33, String(when)); }
});
test('the sound of the app itself is not taken for the learner', () => {
  const x = loud(render(piano, [{ midi: 48, at: 0.5 }, { midi: 72, at: 1.1 }], 1.9, RATE));
  assert.deepEqual(sure(hear(x, { playing: t => t > 0.45 && t < 1.05 ? [48] : [] })), [72]);
});
test('noise, knocks and a metronome are not notes', () => {
  const r = makeRandom(8); let x = Float32Array.from({ length: RATE * 6 }, () => 0.01 * (r() - 0.5)); x = D.knocks(x, RATE, r, { count: 8 });
  x = D.appDrums(x, RATE, r, { db: 12, names: ['click', 'accent', 'kick', 'brush', 'shaker'] });
  assert.deepEqual(sure(hear(x)), []);
});
test('tuning is measured', () => {
  const d = createDetector({ sampleRate: RATE }), x = render(piano, [{ midi: 60, at: 0.4, cents: 14 }], 1.2, RATE), y = render(piano, [{ midi: 60, at: 0.4 }], 1.2, RATE), e = createDetector({ sampleRate: RATE });
  d.push(x); e.push(y); assert.ok(Math.abs(d.measureTuning(60) - e.measureTuning(60) - 14) < 4);
});
test('chords of the backing band do not make the note that is due sound right; the learner playing along still counts', () => {
  const chords = [[43, 60, 67], [60, 67], [55, 62, 71], [48, 65, 72], [36, 55, 64], [41, 57, 60]], dues = [[64], [64], [67], [69], [60], [65]]; let fooled = 0, heard = 0;
  for (const seed of [1, 2, 3, 4]) chords.forEach((c, i) => {
    const r = makeRandom(seed * 31 + i), band = c.map((midi, k) => ({ midi, at: 0.5 + 0.018 * k })), playing = t => t > 0.42 && t < 0.72 ? c : [];
    const room = (x, l) => loud(D.noise(D.room(D.smallSpeaker(x, RATE, r), RATE, r, { rt: 0.4, wet: 0.5 }), RATE, r, { snr: 22 }), l), app = room(render(piano, band, 1.3, RATE), 0.01), key = loud(render(piano, [{ midi: dues[i][0], at: 0.5 }], 1.3, RATE), 0.03);
    if (sure(hear(app, { due: dues[i], playing })).length) fooled++;
    if (sure(hear(app.map((v, k) => v + key[k]), { due: dues[i], playing })).includes(dues[i][0])) heard++;
  });
  assert.equal(fooled, 0); assert.ok(heard >= 22, `${heard} of 24`);
});
