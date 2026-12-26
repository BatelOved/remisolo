import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHand, parseVersion, label, midiOf } from '../js/core/notation.js';

test('reads notes, chords, rests, dots, triplets and fingers', () => {
  const { events, bars } = parseHand('C4q^1 [C4 E4 G4]q^135 Rh | F#4q. Bb3e D4e3 D4e3 D4e3 Rq |', 'R');
  assert.equal(bars, 2);
  assert.deepEqual(events[1].midis, [60, 64, 67]);
  assert.deepEqual(events[1].fingers, [1, 3, 5]);
  assert.equal(events[3].midis[0], 66);
  assert.equal(events[4].midis[0], 58);
});
test('rejects a bar that is too short or a tie to nothing', () => {
  assert.throws(() => parseHand('C4q C4q |', 'R'), /bar 1/);
  assert.throws(() => parseHand('C4h~ D4h |', 'R'), /tie/);
});
test('merges ties into one key press and handles a pickup', () => {
  const v = parseVersion({ id: 'x', title: 'X', time: [3, 4], key: 'C', tempo: 90, versions: { easy: { pickup: 1, R: 'G4q | C5h.~ | C5h. |', L: 'Rq | C3h. | C3h. |' } } }, 'easy');
  assert.equal(v.notes.filter(n => n.hand === 'R').length, 2);
  assert.equal(v.notes.find(n => n.midi === 72).dur, 6);
  assert.equal(v.length, 7);
});
test('names notes both ways', () => {
  assert.equal(label('F#4'), 'Fa♯');
  assert.equal(label(60, 'letters', true), 'C4');
  assert.equal(midiOf('C2'), 36);
});
test('a clef change marks the notes after it and takes no time', () => {
  const { events, bars } = parseHand('E3h <treble> E5h | D5h <bass> C3h |', 'L');
  assert.equal(bars, 2);
  assert.deepEqual(events.map(e => e.clef), [null, 'treble', 'treble', 'bass']);
});
