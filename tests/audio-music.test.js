import test from 'node:test';
import assert from 'node:assert/strict';
import { createTransport } from '../js/audio/transport.js';
import { writeBand, readChord, layChords } from '../js/audio/band.js';
import { parseVersion } from '../js/core/notation.js';
import { songs } from '../js/music/index.js';

test('clock: tempo changes, pauses and thousands of loops do not drift', () => {
  const t = createTransport({ from: 4, to: 8, lead: 4, loop: true, gap: 0, tempo: 60 }); t.play(10);
  assert.equal(t.place(10).q, 0); assert.equal(t.place(14).q, 4); assert.ok(Math.abs(t.place(17.5).q - 7.5) < 1e-9);
  t.setTempo(16, 120); assert.ok(Math.abs(t.place(15.5).q - 5.5) < 1e-9, 'the past keeps its old tempo'); assert.ok(Math.abs(t.place(16.5).q - 7) < 1e-9);
  const p = t.place(16 + 2 * 4000); assert.ok(Math.abs(p.q - 6) < 1e-6); assert.equal(p.lap, 4000);
  t.pause(9000); const q = t.place(9000).q; assert.equal(t.place(9100).q, q); t.play(9200); assert.ok(Math.abs(t.place(9200.25).q - q - 0.5) < 1e-6);
});
test('clock: the breath between rounds belongs half to each round', () => {
  const t = createTransport({ from: 0, to: 4, loop: true, gap: 2, tempo: 60 }); t.play(0);
  assert.equal(t.place(4.9).lap, 0); assert.ok(Math.abs(t.place(4.9).q - 4.9) < 1e-9); assert.equal(t.place(5.1).lap, 1); assert.ok(Math.abs(t.place(5.1).q + 0.9) < 1e-9); assert.ok(Math.abs(t.place(6).q) < 1e-9);
});
test('clock: every event sounds exactly once per round, however the time is cut', () => {
  const t = createTransport({ from: 0, to: 4, lead: 2, loop: true, gap: 1, tempo: 90 }), ev = [{ q: -2, once: true }, { q: -1, once: true }, { q: 0 }, { q: 3.5 }]; t.play(0); let a = 0; const got = [];
  for (let s = 0; s < 30; s += 0.037) { const b = t.runAt(s); t.between(ev, a, b, (e, run) => got.push(run)); a = Math.max(a, b); }
  assert.deepEqual(got.slice(0, 8), [0, 1, 2, 5.5, 7, 10.5, 12, 15.5]); assert.equal(new Set(got).size, got.length);
});
test('chords are read, unknown ones stay silent', () => {
  assert.deepEqual(readChord('D7').tones, [2, 6, 9, 0]); assert.deepEqual(readChord('F#m').tones, [6, 9, 1]); assert.equal(readChord('C/E').bass, 4); assert.equal(readChord('N'), null); assert.equal(readChord('Xyz'), null);
  const v = parseVersion({ id: 't', title: 't', key: 'C', time: [4, 4], tempo: 90, chords: 'C G | F', versions: { x: { R: 'C4w | F4w |' } } }, 'x'); assert.deepEqual(layChords(v).map(c => [c.start, c.dur, c.name]), [[0, 2, 'C'], [2, 2, 'G'], [4, 4, 'F']]);
});
test('band: every song in every version gets a sensible part', () => {
  for (const s of songs) for (const id of s.versionOrder) {
    const v = parseVersion(s, id), ev = writeBand(v); if (!v.chords) continue;
    assert.ok(ev.length, s.id);
    for (const e of ev) {
      assert.ok(e.q >= 0 && e.q + e.dur <= v.length + 1e-6 && e.dur > 0, `${s.id} ${e.part} ${e.q}`);
      if (e.part === 'bass') assert.ok(e.midi >= 28 && e.midi <= 52, `${s.id} bass ${e.midi}`);
      if (e.part === 'strings') { assert.ok(e.midi >= 53 && e.midi <= 80, `${s.id} strings ${e.midi}`); const c = layChords(v).find(x => x.start <= e.q + 1e-6 && x.start + x.dur > e.q + 1e-6); assert.ok(c.chord.tones.includes(e.midi % 12)); }
      assert.ok(e.velocity <= 80);
    }
  }
});
