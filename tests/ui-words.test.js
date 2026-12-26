import test from 'node:test';
import assert from 'node:assert/strict';
import { headline, factText, unsureText, direction, hoursText, freshTitle, bestRound, playedTempo, replayTimeline, looksWaited, barsWord } from '../js/ui/words.js';
import { checkReport, rowOk } from '../js/ui/pianocheck.js';
import { engrave } from '../js/ui/engrave.js';
import { parseVersion } from '../js/core/notation.js';

const NAMES = { 60: 'Do', 62: 'Re', 64: 'Mi', 65: 'Fa', 67: 'Sol' }, o = { num: b => b + 1, note: m => NAMES[m] ?? 'Do' };
test('a weak bar without a certain fact still says what happened', () => {
  const notes = [{ bar: 3, verdict: 'missed' }, { bar: 4, verdict: 'correct' }], num = b => b + 1;
  assert.equal(unsureText(notes, { from: 3, to: 3 }, num), 'Bar 4: one note did not reach me.');
  assert.equal(unsureText(notes, { from: 4, to: 4 }, num), 'Bar 5: play this once more, slowly.');
});
test('the headline follows the score and gives no praise for a bad or unheard run', () => {
  const at = (score, heard = 100) => headline({ score, heard });
  assert.equal(new Set([96, 88, 72, 55, 30, 5].map(s => at(s))).size, 6);
  for (const s of [0, 20, 40]) assert.doesNotMatch(at(s), /good|lovely|beautiful|great/i);
  assert.match(at(96, 50), /hear/);
});
test('facts become plain sentences', () => {
  const f = x => factText({ hand: 'R', expected: null, played: null, count: 1, ...x }, o);
  assert.equal(f({ type: 'wrong', bars: [0, 0], expected: 67, played: 65 }), 'Bar 1: you played Fa, the note was Sol.');
  assert.equal(f({ type: 'late', bars: [3, 4], count: 5 }), 'Bars 4–5: a little late.');
  assert.equal(f({ type: 'missed', bars: [1, 1], expected: 64 }), 'Bar 2: Mi was missing.');
  assert.equal(f({ type: 'missed', bars: [1, 2], count: 3 }), 'Bars 2–3: 3 notes were missing.');
  assert.match(f({ type: 'wrong', bars: [0, 0], expected: 60, played: 72 }), /further left/);
  assert.equal(f({ type: 'wrong', bars: [0, 2], count: 4 }), 'Bars 1–3: 4 wrong keys.');
  assert.match(factText({ type: 'early', bars: [0, 0], hand: 'L', count: 2 }, { ...o, both: true, num: b => b }), /^The start, left hand: a little early/);
  assert.equal(barsWord(0, 3), 'the start to bar 3');
});
test('direction to the wanted key', () => {
  assert.equal(direction(62, 64), 'one key to the right');
  assert.equal(direction(65, 64), 'the very next key to the left');
  assert.equal(direction(67, 60), 'four keys to the left');
  assert.equal(direction(60, 72), 'seven keys to the right');
  assert.equal(direction(61, 64), 'two keys to the right');
  assert.equal(direction(64, 61), 'a black key to the left');
});
test('hours, recording names, best round, played speed', () => {
  assert.equal(hoursText(643), '10 h 43 min'); assert.equal(hoursText(5), '5 min'); assert.equal(hoursText(120), '2 h');
  assert.equal(freshTitle(['Recording 1', 'Recording 3', 'My tune']), 'Recording 4'); assert.equal(freshTitle([]), 'Recording 1');
  assert.deepEqual(bestRound([{ score: 99, tempoPct: 60 }, { score: 88, tempoPct: 75 }, { score: 70, tempoPct: 80 }]), { score: 88, tempoPct: 75 });
  assert.equal(playedTempo([{ from: 0, pct: 100 }], 16), 100);
  assert.equal(playedTempo([{ from: 0, pct: 100 }, { from: 8, pct: 60 }], 16), 80);
});
test('a replay of a run that waited plays to its last note', () => {
  const written = new Map([['a', 0], ['b', 1], ['c', 2]]), take = [{ start: 0.5, dur: 1, noteId: 'a', verdict: 'correct' }, { start: 9, dur: 1, noteId: 'b', verdict: 'correct' }, { start: 40, dur: 1, noteId: 'c', verdict: 'correct' }];
  assert.ok(looksWaited(take, written, 0.6));
  const x = replayTimeline(take, { written, quarter: 0.6, length: 4, waited: true });
  assert.equal(x.keys.length, 3); assert.ok(x.end > x.keys.at(-1).at); assert.ok(x.end < 8, 'thinking pauses are shortened');
  assert.deepEqual(x.points.map(p => p.q), [0, 1, 2]);
  const late = replayTimeline([{ start: 3.9, dur: 2, noteId: 'c', verdict: 'late' }], { written, quarter: 0.5, length: 4, waited: false });
  assert.equal(late.end, 2.95);
});
test('the piano check says what arrived', () => {
  assert.ok(rowOk({ keys: [60, 64], heard: [60, 64] })); assert.ok(!rowOk({ keys: [60], heard: [] })); assert.ok(!rowOk({ keys: [64], heard: [64, 52] }));
  const t = checkReport({ rows: [{ keys: [60], heard: [60] }, { keys: [64], heard: [] }], name: m => `n${m}`, source: 'cable', device: 'CT-S1', delay: 0, lag: 3, noise: 'not used', rate: 48000, problem: null, screen: '1 x 1', browser: 'B', date: 'D' });
  assert.match(t, /n60 > n60, n64 > nothing/); assert.match(t, /cable \(CT-S1\)/); assert.match(t, /48000 Hz/);
});
test('the 3 of a triplet stays clear of finger numbers', () => {
  const v = parseVersion({ id: 't', title: 'T', time: [4, 4], key: 'C', tempo: 80, versions: { x: { R: 'C4e3^1 E4e3^3 G4e3^5 C4q^1 C4h^1' } } }, 'x'), sp = 10, svg = engrave(v, { sp, fingers: true, width: 700 }).svg;
  const fingers = [...svg.matchAll(/<g class="fg">.*?translate\([\d.-]+ ([\d.-]+)\)/g)].slice(0, 3).map(m => +m[1]);
  const three = +/<path class="gl" transform="translate\([\d.-]+ ([\d.-]+)\) scale\(9\.2\)"/.exec(svg)[1];
  assert.equal(fingers.length, 3); assert.ok(three < Math.min(...fingers) - sp * 1.2, `${three} above ${fingers}`);
});
