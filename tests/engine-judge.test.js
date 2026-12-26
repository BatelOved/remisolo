import test from 'node:test';
import assert from 'node:assert/strict';
import { createJudge } from '../js/engine/judge.js';
import { parseVersion } from '../js/core/notation.js';

const notes = (R, L, time = [4, 4]) => parseVersion({ id: 't', title: 't', key: 'C', time, tempo: 60, versions: { x: { R, ...(L ? { L } : {}) } } }, 'x').notes;
const on = (j, midi, q, confidence = 1, source = 'cable') => j.noteOn({ midi, time: q * 1000, confidence, source }, q);
const FOUR = 'C4q D4q E4q F4q |';

test('flow: a perfect take gets everything', () => {
  const j = createJudge({ notes: notes(FOUR), tempo: 60, source: 'cable' });
  [60, 62, 64, 65].forEach((m, i) => { assert.equal(on(j, m, i + 0.02)[0].verdict, 'correct'); j.advance(i + 0.5); }); j.advance(9);
  const r = j.result(); assert.equal(r.score, 100); assert.equal(r.stars, 3); assert.equal(r.heard, 100); assert.deepEqual(r.weakBars, []);
});
test('flow: early, late, wrong, missed and extra; nothing stops', () => {
  const j = createJudge({ notes: notes(FOUR + ' G4q R'.slice(0, 4) + ' Rq Rh |'), tempo: 60 });
  assert.equal(on(j, 60, 0.3)[0].verdict, 'late'); assert.equal(on(j, 62, 0.72)[0].verdict, 'early');
  const w = on(j, 63, 2.05)[0]; assert.equal(w.verdict, 'wrong'); assert.equal(w.midi, 63);
  assert.equal(on(j, 64, 2.15)[0].verdict, 'correct', 'a slip can be put right');
  assert.equal(on(j, 80, 3.5)[0].verdict, 'extra');
  assert.deepEqual(j.advance(4.2).map(v => v.verdict), ['missed']); on(j, 67, 4); j.advance(9);
  const r = j.result(); assert.equal(r.perNote.find(n => n.midi === 65).verdict, 'missed'); assert.equal(r.extras, 1); assert.ok(r.score > 40 && r.score < 80); assert.deepEqual(r.weakBars, [0]);
});
test('flow: a wrong key that is never put right counts as wrong', () => {
  const j = createJudge({ notes: notes(FOUR), tempo: 60 }); on(j, 61, 0); [62, 64, 65].forEach((m, i) => on(j, m, i + 1)); j.advance(9);
  const n = j.result().perNote[0]; assert.equal(n.verdict, 'wrong'); assert.equal(n.playedMidi, 61);
});
test('chords, both hands and doubled keys', () => {
  const j = createJudge({ notes: notes('[C4 E4 G4]h [C4 F4 A4]h |', 'C4h C3h |'), tempo: 60 });
  assert.equal(on(j, 67, 0.05)[0].verdict, 'correct'); on(j, 60, 0.01); on(j, 64, 0.1); for (const m of [60, 65, 69, 48]) on(j, m, 2.03); j.advance(9);
  const r = j.result(); assert.equal(r.score, 100); assert.ok(r.perNote.every(n => n.verdict === 'correct')); assert.equal(r.perNote.length, 8);
});
test('repeated keys go to their own notes, also when all of them are a little late', () => {
  const j = createJudge({ notes: notes('C4e C4e C4e C4e C4h |'), tempo: 60 });
  const ids = [0, 0.5, 1, 1.5, 2].map(q => on(j, 60, q + 0.18)[0].noteId); assert.equal(new Set(ids).size, 5); assert.deepEqual(ids, [...ids].sort());
  const k = createJudge({ notes: notes('C4e C4e C4e C4e C4h |'), tempo: 60 }); [0, 1, 1.5, 2].forEach(q => on(k, 60, q)); k.advance(9);
  assert.deepEqual(k.result().perNote.map(n => n.verdict), ['correct', 'missed', 'correct', 'correct', 'correct']);
});
test('tied notes are struck once', () => { const n = notes('C4h~ C4h | D4w |'); assert.equal(n.length, 2); const j = createJudge({ notes: n, tempo: 60 }); on(j, 60, 0); on(j, 62, 4); j.advance(20); assert.equal(j.result().score, 100); });
test('doubt never lowers the score, and an unheard song earns no stars', () => {
  const mic = (c = 1) => (j, m, q) => on(j, m, q, c, 'mic');
  const j = createJudge({ notes: notes(FOUR), tempo: 60, source: 'mic' }); mic()(j, 60, 0); mic()(j, 62, 1); mic()(j, 64, 2); assert.deepEqual(mic(0.4)(j, 65, 3), []); 
  assert.deepEqual(j.advance(9).map(v => v.verdict), ['unsure']); let r = j.result(); assert.equal(r.score, 100); assert.equal(r.heard, 75); assert.equal(r.stars, 0);
  const k = createJudge({ notes: notes(FOUR), tempo: 60, source: 'mic' }); k.advance(9); r = k.result(); assert.equal(r.stars, 0); assert.equal(r.heard, 0); assert.equal(r.score, 0);
  const s = createJudge({ notes: notes(FOUR), tempo: 60, source: 'mic' }); assert.deepEqual(mic(0.3)(s, 80, 0), [], 'a guess is never called wrong'); assert.deepEqual(s.advance(2).map(v => v.verdict), ['unsure', 'missed']);
  assert.deepEqual(mic(0.7)(s, 76, 2), [], 'a possible octave mix-up is doubt'); assert.equal(mic(0.99)(s, 76, 3)[0].verdict, 'wrong', 'a certain one is not');
});
test('the microphone gets wider windows and more time before a note counts as missed', () => {
  const a = createJudge({ notes: notes(FOUR), tempo: 60, source: 'cable' }), b = createJudge({ notes: notes(FOUR), tempo: 60, source: 'mic' });
  assert.equal(on(a, 60, 0.24)[0].verdict, 'late'); assert.equal(on(b, 60, 0.24, 1, 'mic')[0].verdict, 'correct');
  assert.equal(createJudge({ notes: notes(FOUR), tempo: 60 }).advance(0.6).length, 1); assert.equal(createJudge({ notes: notes(FOUR), tempo: 60, source: 'mic' }).advance(0.6).length, 0);
});
test('wait mode: stands still until the step is right, and slips count once', () => {
  const j = createJudge({ notes: notes('[C4 E4]h G4h |'), mode: 'wait' });
  assert.deepEqual(j.waitingFor(), [60, 64]); assert.equal(on(j, 62, 0)[0].verdict, 'wrong'); assert.equal(on(j, 62, 1)[0].verdict, 'wrong'); on(j, 60, 2); assert.deepEqual(j.waitingFor(), [64]);
  assert.deepEqual(j.advance(99), []); on(j, 64, 3); assert.deepEqual(j.waitingFor(), [67]); assert.equal(j.waitingAt(), 2); on(j, 67, 4); assert.deepEqual(j.waitingFor(), []); assert.equal(j.waitingAt(), null);
  const r = j.result(); assert.equal(r.timing, null); assert.equal(r.pitch, 80); assert.equal(r.complete, true); assert.equal(r.stars, 2);
  const k = createJudge({ notes: notes(FOUR), mode: 'wait', source: 'mic' }); on(k, 60, 0, 1, 'mic'); assert.equal(k.skip()[0].verdict, 'unsure'); on(k, 64, 1, 1, 'mic'); on(k, 65, 1, 1, 'mic'); assert.equal(k.result().score, 100); assert.equal(k.result().heard, 75);
});
test('tempo changes and loop rounds', () => {
  const j = createJudge({ notes: notes(FOUR), tempo: 60 }); assert.equal(on(j, 60, 0.35)[0].verdict, 'late'); j.setTempo(180); assert.equal(on(j, 62, 1.35)[0].verdict, 'correct');
  j.restart(); assert.equal(j.result().heard, 0); [60, 62, 64, 65].forEach((m, i) => on(j, m, i)); assert.equal(j.result().score, 100);
});
test('microphone: a key hidden under its lower octave is doubt, not a miss, and does not cost stars', () => {
  const j = createJudge({ notes: notes('C4w |', 'C3w |'), tempo: 60, source: 'mic' }); on(j, 48, 0, 1, 'mic'); assert.deepEqual(j.advance(9).map(v => v.verdict), ['unsure']); assert.equal(j.result().heard, 100); assert.equal(j.result().stars, 3);
  const c = createJudge({ notes: notes('C4w |', 'C3w |'), tempo: 60 }); on(c, 48, 0); assert.deepEqual(c.advance(9).map(v => v.verdict), ['missed'], 'the cable knows');
  const w = createJudge({ notes: notes('C4h D4h |', 'C3w |'), mode: 'wait', source: 'mic' }); assert.deepEqual(on(w, 60, 0, 0.2, 'mic'), []); on(w, 48, 0.1, 1, 'mic'); assert.equal(on(w, 60, 0.1, 0.2, 'mic')[0].verdict, 'unsure'); assert.deepEqual(w.waitingFor(), [62]);
});
test('microphone: overtones and ringing keys are not counted as stray notes, real ones are', () => {
  const j = createJudge({ notes: notes('C4h E4h |', 'C3w |'), tempo: 60, source: 'mic' }); on(j, 48, 0, 1, 'mic'); on(j, 60, 0, 1, 'mic'); assert.deepEqual(on(j, 67, 0.02, 0.95, 'mic'), []); assert.deepEqual(on(j, 60, 0.6, 0.95, 'mic'), []);
  assert.equal(on(j, 66, 0.9, 0.95, 'mic')[0].verdict, 'extra'); assert.equal(on(createJudge({ notes: notes('C4w |'), tempo: 60 }), 67, 0.9)[0].verdict, 'extra');
});
