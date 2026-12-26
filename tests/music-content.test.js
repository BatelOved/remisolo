import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../tools/check-music.mjs';
import { songs, lessons, warmups, earExercises, units } from '../js/music/index.js';
import { parseVersion } from '../js/core/notation.js';
import { shift, hand, chordTones, harmonise, chooseFingers } from '../js/music/source/build.js';
import { parseHand } from '../js/core/notation.js';

test('all songs, lessons, warm-ups and ear exercises pass the checker', async () => {
  const { errors } = await check();
  assert.deepEqual(errors, []);
});
test('the library has what was promised', () => {
  assert.equal(songs.length, 40);
  assert.equal(lessons.length, 40);
  assert.equal(units.length, 10);
  assert.ok(warmups.length >= 16 && earExercises.length >= 40);
  assert.ok(songs.filter(s => ['easy', 'medium', 'full'].every(v => s.versions[v])).length >= 12);
  assert.equal(lessons[0].steps.at(-1).type, 'song');
});
// Melodies written down a second time, by hand, as steps in semitones from the first note.
const tunes = {
  'ode-to-joy/medium': '0 0 1 3 3 1 0 -2 -4 -4 -2 0 0 -2 -2',
  'twinkle-twinkle/easy': '0 0 7 7 9 9 7 5 5 4 4 2 2 0 7 7 5 5 4 4 2',
  'happy-birthday/easy': '0 0 2 0 5 4 0 0 2 0 7 5 0 0 12 9 5 4 2 10 10 9 5 7 5',
  'fur-elise/full': '0 -1 0 -1 0 -5 -2 -4 -7 -16 -12 -7 -5 -12 -8 -5 -4',
  'silent-night/easy': '0 2 0 -3 0 2 0 -3 7 7 4 5 5 0 2 2 5 4 2 0 2 0 -3',
  'frere-jacques/easy': '0 2 4 0 0 2 4 0 4 5 7 4 5 7 7 9 7 5 4 0 7 9 7 5 4 0 0 -5 0 0 -5 0',
  'london-bridge/easy': '0 2 0 -2 -3 -2 0 -5 -3 -2 -3 -2 0 0 2 0 -2 -3 -2 0 -5 0 -3 -7',
  'mary-had-a-little-lamb/easy': '0 -2 -4 -2 0 0 0 -2 -2 -2 0 3 3 0 -2 -4 -2 0 0 0 0 -2 -2 0 -2 -4',
  'row-your-boat/easy': '0 0 0 2 4 4 2 4 5 7 12 12 12 7 7 7 4 4 4 0 0 0 7 5 4 2 0',
  'amazing-grace/medium': '0 5 9 5 9 7 5 2 0 0 5 9 5 9 7 12 9 12 12 9 5 9 7 5 2 0 0 5 9 5 9 7 5'
};
for (const [key, want] of Object.entries(tunes)) test(`melody of ${key}`, () => {
  const [id, v] = key.split('/'), all = parseVersion(songs.find(s => s.id === id), v).notes;
  const notes = all.filter(n => n.hand === 'R' || id === 'frere-jacques').map(n => n.midi), steps = want.split(' ').map(Number);
  assert.deepEqual(notes.slice(0, steps.length).map(m => m - notes[0]), steps);
});
test('writing helpers', () => {
  assert.equal(shift('C4q E4q^3 | F4h', 4, 7), 'G4q B4q^3 | C5h');
  assert.equal(shift('B4q', 3, 5), 'E5q');
  assert.equal(shift('F4q', 3, 5), 'Bb4q');
  assert.equal(hand('block', 'C | F G7'), '[C3 E3 G3]w | [C3 F3 A3]h [B2 F3 G3]h');
  assert.deepEqual(chordTones('F#m'), [6, 9, 1]);
  assert.throws(() => chordTones('H'));
  assert.equal(harmonise('E4h G4h', 'C'), '[C4 E4]h [E4 G4]h');
  const f = chooseFingers(parseHand('C4q D4q E4q F4q | G4w', 'R').events, 'R');
  assert.deepEqual([...f.values()].flat(), [1, 2, 3, 4, 5]);
});
