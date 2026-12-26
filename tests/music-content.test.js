import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkLessons, fingerFaults } from '../tools/check-music.mjs';
import { songs, lessons, warmups, earExercises, units } from '../js/music/index.js';
import { parseVersion } from '../js/core/notation.js';
import { shift, hand, chordTones, harmonise, chooseFingers, addFingers } from '../js/music/source/build.js';
import { parseHand } from '../js/core/notation.js';

test('all songs, lessons, warm-ups and ear exercises pass the checker', async () => {
  const { errors } = await check();
  assert.deepEqual(errors, []);
});
test('the library has what was promised', () => {
  assert.equal(songs.length, 44);
  assert.equal(lessons.length, 43);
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
  'yankee-doodle/medium': '0 0 2 4 0 4 2 -5 0 0 2 4 0 -1 0 0 2 4 5 4 2 0 -1 -5 -3 -1 0 0 -3 -1 -3 -5 -3 -1 0 -5 -3 -5 -7 -8 -5 -3 -1 -3 -5 -3 -1 0 -3 -5 0 -1 2 0 0',
  'clementine/easy': '0 0 0 -5 4 4 4 0 0 4 7 7 5 4 2 2 4 5 5 4 2 4 0 0 4 2 -5 -1 2 0',
  'go-down-moses/easy': '0 8 8 7 7 8 8 5 0 0 4 4 5',
  'goodnight-ladies/easy': '0 -4 -9 -4 0 -4 -2 -2 0 -4 1 1 1 0 0 -2 -2 -4 -12 -14 -16 -14 -12 -12 -12 -14 -14 -14 -12 -9 -9 0 -2 -4 -2 0 0 0 -2 -2 0 -2 -4',
  'jingle-bells/full': '0 9 7 5 0 0 0 0 9 7 5 2 2 10 9 7 4 12 12 10 7 9 0 9 7 5 0 0 9 7 5 2 2 2 10 9 7',
  'amazing-grace/medium': '0 5 9 5 9 7 5 2 0 0 5 9 5 9 7 12 9 12 12 9 5 9 7 5 2 0 0 5 9 5 9 7 5'
};
for (const [key, want] of Object.entries(tunes)) test(`melody of ${key}`, () => {
  const [id, v] = key.split('/'), all = parseVersion(songs.find(s => s.id === id), v).notes;
  const notes = all.filter(n => n.hand === 'R' || ['frere-jacques', 'goodnight-ladies'].includes(id)).map(n => n.midi), steps = want.split(' ').map(Number);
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

const faults = (text, h = 'R', level = 3) => fingerFaults(parseHand(text, h).events, h, { level });
test('the checker finds needless finger changes', () => {
  assert.equal(faults('C4q^1 C4q^2 D4q^3 E4q^4').length, 1);
  assert.equal(faults('C4q^3 C4q^1 E4q^3 G4q^5').length, 0);           // the hand has to move
  assert.equal(faults('C4q^3 C4q^1 E4q^3 G4q^5', 'R', 1).length, 1);   // but not for a beginner
  assert.equal(faults('C4q^1 Rq C4q^2 D4q^3').length, 0);
  assert.equal(faults('[C4 E4]h^13 [C4 E4]h^24').length, 1);
  assert.equal(faults('F2q^5 [C3 F3]q^21 F2q^5 [C3 F3]q^52', 'L').length, 1);
  const f = chooseFingers(parseHand('C3q [E3 G3]q [E3 G3]q [E3 G3]q | [C3 E3 G3]q [C3 E3 G3]q [C3 F3 A3]q [C3 E3 G3]q', 'L').events, 'L');
  assert.deepEqual([...f.values()].map(x => x.join('')), ['5', '31', '31', '31', '531', '531', '521', '531']);
});
test('the checker finds dry stretches, broken promises, sudden speed and false reviews', () => {
  const bad = change => { const c = structuredClone(lessons); change(id => c.find(l => l.id === id)); return checkLessons({ lessons: c, units, songs }).errors.join('\n'); };
  const noSong = l => { l.steps = l.steps.filter(s => s.type !== 'song'); };
  assert.match(bad(get => { noSong(get('l08')); noSong(get('l09')); }), /l09: no song here nor/);
  assert.match(bad(get => noSong(get('l33'))), /l33: A5 is taught but no song/);
  assert.match(bad(get => { delete get('l22').steps.at(-1).tempoPct; }), /l22: .*oh-susanna\/easy is new at 112/);
  assert.match(bad(get => { get('l01').steps.at(-1).review = true; }), /l01: .*marked as an old song/);
  assert.match(bad(get => { get('l01').done = 'Well done'; }), /l01: needs a done line/);
  assert.match(bad(get => { get('l01').goal = 'Practise colours.'; }), /l01: British spelling/);
});
test('hands echo each other in F\u00fcr Elise', () => {
  const v = parseVersion(songs.find(s => s.id === 'fur-elise'), 'full');
  for (const first of [20, 34]) {
    const n = v.notes.filter(x => x.bar >= first && x.bar < first + 3);
    assert.deepEqual(n.filter(x => x.midi !== 71).map(x => x.name).join(' '), 'E2 E3 E4 E4 E5 E4 E5 E5 E6 D#5 E5 D#5 E5 D#5 E5 D#5 E5 D#5');
    assert.ok(n.filter(x => x.hand === 'L').length === 9);
  }
});
test('the left hand of F\u00fcr Elise is written in the treble clef while it echoes, and only then', () => {
  const at = (v, from, to) => v.events.filter(e => e.hand === 'L' && !e.rest && e.bar >= from && e.bar <= to).map(e => `${e.names}${e.clef === 'treble' ? '+' : ''}`).join(' ');
  const v = parseVersion(songs.find(s => s.id === 'fur-elise'), 'full'), want = 'E2 E3 E4 E4+ E5+ D#5+ E5+ D#5+ E5+ A2 E3 A3';
  assert.equal(at(v, 20, 24), want); assert.equal(at(v, 34, 38), want); assert.equal(at(v, 0, 4), 'A2 E3 A3 E2 E3 G#3 A2 E3 A3');
  const p = lessons.find(l => l.id === 'l40b').steps.filter(s => s.type === 'play').map(s => parseVersion({ id: 'x', title: '', key: 'Am', time: s.time, tempo: 40, versions: { x: s.phrase } }, 'x'));
  assert.equal(at(p[1], 0, 9), 'E2 E3 E4 E4+ E5+ D#5+ E5+ D#5+ E5+'); assert.match(at(p[2], 0, 9), /E5\+ A2 E3 A3$/); assert.equal(at(p[0], 0, 0), 'A2 E3 A3');
});
test('writing helpers pass clef changes through', () => {
  assert.equal(harmonise('<bass> E4h <treble> G4h', 'C'), '<bass> [C4 E4]h <treble> [E4 G4]h');
  assert.equal(addFingers('E3h <treble> E5h', 'L').replace(/\^\d/g, ''), 'E3h <treble> E5h');
});
