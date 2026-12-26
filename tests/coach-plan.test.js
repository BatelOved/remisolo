import test from 'node:test';
import assert from 'node:assert/strict';
import { TEST_ITEMS } from '../js/coach/notes.js';
import { createCoach, memoryStore } from '../js/coach/index.js';
import { clockAt, newCoach, practise, learner, perform, music, DAY, MIN } from './coach-sim.js';
import { barText } from '../js/coach/plan.js';
import { seeded } from '../js/coach/time.js';

const START = '2026-03-02T18:00:00Z';                                                       // a Monday
const notes = (c, list) => c.record({ type: 'notes', items: list.map(([midi, clef, correct, ms = 1800]) => ({ midi, clef, correct, ms })) });
const many = (n, ...x) => Array.from({ length: n }, () => x);
const GUILT = /\b(lost|fail|failed|shame|lazy|must|should have|disappoint|bad|sorry)\b/i;

test('the first day: a lesson, its notes, and a song with only those notes', async () => {
  const c = await newCoach(clockAt(START)), t = c.today();
  assert.deepEqual(t.plan.map(i => i.kind), ['lesson', 'notes', 'song', 'ear']); assert.equal(t.plan[2].target.songId, 'three');
  assert.equal(t.plan.reduce((a, i) => a + i.minutes, 0), 15); assert.equal(t.next.id, t.plan[0].id);
});
test('without any music data nothing breaks', async () => {
  const c = await createCoach({ music: { songs: [{ id: 'broken', title: 'x', versions: { easy: { R: 'nonsense' } } }], lessons: [] }, now: clockAt(START).now, store: memoryStore() });
  assert.ok(c.today().plan.length && c.next().kind && c.pickNotes({ count: 5 }).length === 5 && c.progress() && c.weekly().length && c.insights());
});
test('the plan stays the same all day, also after reopening, and ticks off', async () => {
  const store = memoryStore(), clock = clockAt(START), c = await newCoach(clock, store), ids = c.today().plan.map(i => i.id + i.title);
  c.record({ type: 'lesson', lessonId: 'l1' }); notes(c, [...many(6, 60, 'treble', true), ...many(6, 64, 'treble', false)]); clock.add(3 * 3600000); await c.flush();
  const t = (await newCoach(clock, memoryStore(store))).today();
  assert.deepEqual(t.plan.map(i => i.id + i.title), ids); assert.deepEqual(t.plan.map(i => i.done), [true, true, false, false]); assert.equal(t.next.kind, 'song');
});
test('practice without scoring also completes a plan item', async () => {
  const clock = clockAt(START), c = await newCoach(clock), item = c.today().plan[2];
  c.record({ type: 'song', songId: item.target.songId, versionId: 'easy', mode: 'practice', hands: 'R' }); assert.equal(c.today().plan[2].done, true); assert.deepEqual(c.progress().scores.three ?? [], []);
  const other = c.today().plan[3]; practise(c, clock, 2, 'free', { planId: other.id }); assert.equal(c.today().plan[3].done, true);
});
test('yesterday\'s slip is named and comes back', async () => {
  const clock = clockAt(START), c = await newCoach(clock);
  c.record({ type: 'lesson', lessonId: 'l1' }); c.record({ type: 'lesson', lessonId: 'l4' });
  notes(c, [...many(6, 60, 'treble', true), ...many(6, 48, 'bass', true), ...many(2, 52, 'bass', false), [52, 'bass', true]]);
  clock.add(DAY); const item = c.today().plan.find(i => i.kind === 'notes');
  assert.match(item.reason, /^\{E3\} in the bass clef slipped twice yesterday/); assert.deepEqual(item.target.focus[0], { midi: 52, clef: 'bass' });
  const picks = c.pickNotes(item.target); assert.ok(picks.filter(p => p.midi === 52).length >= picks.length / 5);
});
test('unsure notes are not mistakes, and octave confusion by the microphone is not held against the learner', async () => {
  const c = await newCoach(clockAt(START)); c.record({ type: 'lesson', lessonId: 'l1' });
  c.record({ type: 'notes', items: many(10).map(() => ({ midi: 60, clef: 'treble', correct: false, unsure: true, ms: 0 })) });
  const perfect = perform(music, 'three', 'easy', { chance: () => 1, rnd: () => 0.5, onTime: 1 });
  perfect.perNote.forEach((p, i) => { if (i % 2) Object.assign(p, { verdict: 'unsure' }); else if (i % 4 === 0) Object.assign(p, { verdict: 'wrong', playedMidi: p.midi - 12 }); });
  for (let i = 0; i < 4; i++) c.record({ type: 'song', songId: 'three', versionId: 'easy', hands: 'R', result: perfect });
  assert.deepEqual(c.insights().working.filter(w => w.action.kind === 'notes'), []); assert.ok(!c.today().plan.some(i => /slip/.test(i.reason)));
});
test('new notes join one at a time, and only when the earlier ones are steady', async () => {
  const clock = clockAt(START), c = await newCoach(clock); c.record({ type: 'lesson', lessonId: 'l1' });
  const met = new Set(['60', '62', '64']), sizes = [];
  for (let d = 0; d < 12; d++) {
    const picks = c.pickNotes({ count: 20 }), fresh = [...new Set(picks.map(p => String(p.midi)))].filter(m => !met.has(m));
    assert.ok(fresh.length <= 1); fresh.forEach(m => met.add(m)); sizes.push(met.size);
    notes(c, picks.map(p => [p.midi, p.clef, d < 3 ? p.midi !== 62 : true])); clock.add(DAY);
  }
  assert.equal(sizes[0], 3); assert.ok(sizes.at(-1) > 5 && sizes.at(-1) <= 13, String(sizes));
});
test('pickNotes: right count, right clef, no note twice in a row, not always the same order', async () => {
  const c = await newCoach(clockAt(START)); for (const l of ['l1', 'l2', 'l4']) c.record({ type: 'lesson', lessonId: l });
  const a = c.pickNotes({ count: 30, clef: 'treble' }); assert.equal(a.length, 30); assert.ok(a.every((p, i) => p.clef === 'treble' && (!i || p.midi !== a[i - 1].midi)));
  notes(c, [[60, 'treble', true]]); assert.notDeepEqual(c.pickNotes({ count: 30, clef: 'treble' }), a);
});
test('what is known comes back with growing gaps and is never dropped', async () => {
  const clock = clockAt(START), c = await newCoach(clock); for (const l of ['l1', 'l2', 'l4', 'l5']) c.record({ type: 'lesson', lessonId: l });
  const last = new Map(), gaps = [];
  for (let d = 0; d < 60; d++) {
    const picks = c.pickNotes({ count: 16 }); for (const k of new Set(picks.map(p => p.midi))) { if (last.has(k)) gaps.push([d, d - last.get(k)]); last.set(k, d); }
    notes(c, picks.map(p => [p.midi, p.clef, true])); clock.add(DAY);
  }
  const avg = l => l.reduce((a, g) => a + g[1], 0) / l.length;
  assert.ok(avg(gaps.filter(g => g[0] > 40)) > avg(gaps.filter(g => g[0] < 10)) * 1.5); assert.ok(Math.min(...last.values()) > 40, JSON.stringify([...last]));
});
test('knowledge fades on paper after a long gap', async () => {
  const clock = clockAt(START), c = await newCoach(clock); c.record({ type: 'lesson', lessonId: 'l1' });
  for (let d = 0; d < 8; d++) { notes(c, many(4, 60, 'treble', true)); clock.add(DAY); }
  const before = c.insights().noteMastery[60].treble; clock.add(60 * DAY); const after = c.insights().noteMastery[60].treble;
  assert.ok(before > 0.6 && after < before * 0.8, `${before} ${after}`);
  assert.ok(c.insights().refreshers.some(r => r.kind === 'notes')); assert.match(c.today().plan.find(i => i.kind === 'notes').reason, /Welcome back/);
});

// ---- insights and goals ----
test('no claims without enough played notes', async () => {
  const c = await newCoach(clockAt(START)); notes(c, [[60, 'treble', false], [62, 'treble', true]]);
  const i = c.insights(); assert.deepEqual([i.strengths, i.working], [[], []]); assert.ok(i.text);
});
test('early playing is told apart from late playing and from wrong notes', async () => {
  const clock = clockAt(START), c = await newCoach(clock); let k = 0;
  for (let d = 0; d < 6; d++) { c.record({ type: 'song', songId: 'joy', versionId: 'easy', hands: 'R', result: perform(music, 'joy', 'easy', { chance: () => 1, onTime: 0.4, rnd: () => (k += 0.137) % 1 * 0.999 }) }); clock.add(DAY); }
  const text = c.insights().working.map(w => w.text).join(' '); assert.match(text, /You find the right notes. The rhythm/); assert.ok(c.insights().working.every(w => w.action.kind && w.action.label));
});
test('weekly goals: same all week, new on Monday, paid once, reachable when starting on a Sunday', async () => {
  const store = memoryStore(), clock = clockAt(START), c = await newCoach(clock, store), key = x => x.weekly().map(g => g.id + g.title + g.target).join();
  const k = key(c), won = []; c.on('celebrate', x => x.kind === 'goal' && won.push(x.id));
  for (let d = 0; d < 7; d++) { practise(c, clock, 15); c.record({ type: 'lesson', lessonId: 'l' + (d + 1) }); c.record({ type: 'song', songId: ['three', 'steps', 'joy'][d % 3], versionId: 'easy', mode: 'practice' }); assert.equal(key(c), k); if (d < 6) clock.add(DAY); }
  assert.deepEqual(won.sort(), ['days', 'lessons', 'songs']); assert.ok(c.weekly().every(g => g.done));
  const bonus = c.weekly().reduce((a, g) => a + g.bonus, 0); assert.equal(c.progress().totals.pointsBonus, bonus);
  await c.flush(); const again = await newCoach(clock, memoryStore(store)); assert.equal(key(again), k); assert.equal(again.progress().totals.pointsBonus, bonus);
  clock.add(DAY); assert.ok(again.weekly().every(g => !g.done && g.progress === 0));
  const late = await newCoach(clockAt('2026-03-08T18:00:00Z')); assert.deepEqual(late.weekly().map(g => g.target), [1, 1, 1]);
});

// ---- reading test ----
const sit = (c, clock, skill, slip = -1) => { const t = c.readingTest(), rnd = seeded('r' + skill); let q, n = 0; while ((q = t.next())) { clock.add(3500); const at = TEST_ITEMS.find(i => i.midi === q.midi && i.clef === q.clef).at; t.answer({ correct: n++ !== slip && rnd() < 1 / (1 + Math.exp((at - skill) / 4)), ms: 2500 }); } return { ...t.finish(), n }; };
test('reading test: finds the level, takes two minutes, one slip hardly matters', async () => {
  for (const skill of [10, 30, 50, 75]) {
    const clock = clockAt(START), t0 = clock.t, r = sit(await newCoach(clock), clock, skill);
    assert.ok(Math.abs(r.level - skill) <= 12, `${skill} -> ${r.level}`); assert.ok(clock.t - t0 <= 130000 && r.n >= 20);
    const again = clockAt(START); assert.ok(Math.abs(sit(await newCoach(again), again, skill, 12).level - r.level) <= 10);
  }
});
test('reading test: all right, all wrong, too short, repeated, recorded once', async () => {
  const clock = clockAt(START), c = await newCoach(clock), run = (ok, n = 99) => { const t = c.readingTest(); for (let i = 0; i < n && t.next(); i++) { clock.add(2000); t.answer({ correct: ok, ms: 2000 }); } return t.finish(); };
  assert.deepEqual(run(true, 4), { level: null, change: null, enough: false }); assert.equal(c.progress().reading.length, 0);
  const low = run(false); assert.ok(low.level <= 5 && low.change === null); clock.add(DAY);
  const high = run(true); assert.ok(high.level >= 90 && high.change > 80, JSON.stringify(high));
  c.record({ type: 'reading-test', level: high.level }); assert.equal(c.progress().reading.length, 2);
});

test('bars are named as printed, also with an upbeat', () => {
  assert.equal(barText([1], { pickup: 0 }), 'bar 2'); assert.equal(barText([2, 1], { pickup: 1 }), 'bars 1 and 2'); assert.equal(barText([0], { pickup: 1 }), 'the upbeat'); assert.equal(barText([0, 1], { pickup: 1 }), 'the upbeat and bar 1');
});
test('playing only one hand of a two-hand song counts as a whole play of that hand', async () => {
  const m = { ...music, songs: [...music.songs, { ...music.songs[0], id: 'turns', title: 'Turns', versions: { easy: { R: 'C4w | Rw | Rw | Rw', L: 'Rw | C3w | D3w | C3w' } } }] };
  const c = await newCoach(clockAt(START), undefined, m); c.record({ type: 'song', songId: 'turns', versionId: 'easy', hands: ['R'], result: perform(m, 'turns', 'easy', { hands: 'R', chance: () => 1, rnd: () => 0.5 }) });
  assert.equal(c.progress().scores.turns.length, 1);
});

// ---- sixty days with pretend learners ----
async function live(conf, skip = () => false, days = 60) {
  const clock = clockAt(START), t0 = clock.t, c = await newCoach(clock), l = learner(music, conf), log = [];
  for (let d = 0; d < days; d++) {
    clock.set(t0 + d * DAY); if (skip(d)) continue;
    const r = c.streakRescue(); if (r) r.canAfford ? c.spendPoints() : c.letStreakGo();
    const t = c.today(); log.push({ d, plan: t.plan, reading: c.progress().reading });
    for (const i of t.plan) { assert.ok(i.reason && i.title && !GUILT.test(i.reason), i.reason); l.do(c, clock, i); }
    for (let k = 0; k < (d % 4 === 0 ? 3 : 0); k++) { const n = c.next(); assert.ok(n.kind && n.reason); l.do(c, clock, n); }
    const u = c.today(); assert.ok(u.planDone && u.done, `day ${d}`); assert.equal(u.plan.length, 4); assert.equal(u.plan.reduce((a, i) => a + i.minutes, 0), 15);
  }
  return { c, log };
}
const share = (log, f) => { const all = log.flatMap(x => x.plan); return all.filter(f).length / all.length; };
test('60 days, steady learner', async () => {
  const { c, log } = await live({}), p = c.progress();
  assert.equal(p.totals.streak, 60); assert.equal(p.totals.lessonsDone, 10); assert.ok(p.totals.songsKnown >= 6 && p.totals.notesKnown >= 20); assert.ok(p.thenNow.change >= 0 && p.reading.length >= 4);
  assert.ok(new Set(log.flatMap(x => x.plan.map(i => i.kind))).size >= 5); assert.ok(p.badges.filter(b => b.earned).length > 10);
  assert.ok(!GUILT.test(JSON.stringify([c.insights(), c.weekly(), p.badges])));
});
test('60 days, irregular learner', async () => {
  const { c } = await live({}, d => d % 7 === 2 || d % 7 === 5 || d % 11 === 4), p = c.progress();
  assert.ok(p.totals.pointsSpent > 0 && p.totals.pointsSpent % 50 === 0); assert.ok(p.totals.points >= 0); assert.ok(p.totals.lessonsDone >= 8); assert.equal(p.days.length, 60);
});
test('60 days, weak in the bass clef: more bass, slower new material, and it is said plainly', async () => {
  const weak = await live({ bass: -0.3, gain: 0.035 }), steady = await live({}), bass = i => i.kind === 'notes' && i.target.clef === 'bass';
  assert.ok(share(weak.log, bass) > share(steady.log, bass) * 1.5); assert.match(JSON.stringify(weak.c.insights().working), /bass clef|left hand/);
  const done = x => x.log.find(l => l.plan.some(i => i.target.lessonId === 'l10'))?.d ?? 99; assert.ok(done(weak) > done(steady));
});
test('60 days with a two-week gap: a soft return, no new lesson that day', async () => {
  const { c, log } = await live({ forgets: 8 }, d => d >= 8 && d < 22), back = log.find(x => x.d === 22);
  assert.ok(!back.plan.some(i => i.kind === 'lesson')); assert.match(back.plan[1].reason, /Welcome back/); assert.ok(c.progress().badges.find(b => b.id === 'comeback').earned); assert.equal(c.progress().totals.lessonsDone, 10);
});
test('60 days, everything right: keeps moving and still revisits', async () => {
  const { c, log } = await live({ perfect: true }), late = log.slice(-14).flatMap(x => x.plan);
  assert.deepEqual(c.insights().working, []); assert.ok(late.filter(i => i.kind === 'song').length >= 14); assert.ok(new Set(late.filter(i => i.kind === 'song').map(i => i.target.songId)).size >= 4);
});

// ---- after the plan ----
test('tomorrow and keep going: a preview that comes true, three different choices, nothing stored by asking', async () => {
  const clock = clockAt(START), t0 = clock.t, c = await newCoach(clock), l = learner(music, {});
  for (let d = 0; d < 20; d++) {
    clock.set(t0 + d * DAY); for (const i of c.today().plan) l.do(c, clock, i);
    const before = c.exportBackup().events.length, next = c.tomorrow(), more = c.keepGoing();
    assert.equal(c.exportBackup().events.length, before); assert.ok(next.title && next.reason); assert.doesNotMatch(next.reason, /yesterday|today|days ago/i); assert.doesNotMatch(next.reason, GUILT);
    assert.equal(more.length, 3); assert.equal(new Set(more.map(i => i.id)).size, 3); assert.equal(more[2].kind, 'free'); assert.ok(['song', 'notes'].includes(more[0].kind)); assert.notEqual(JSON.stringify(more[0].target), JSON.stringify(more[1].target));
    if (more[1].kind === 'song') assert.notEqual(more[0].target.songId, more[1].target.songId);
    clock.set(t0 + (d + 1) * DAY); assert.ok(c.today().plan.some(i => i.title === next.title), `${d}: ${next.title}`);
  }
  const f = await newCoach(clockAt(START)); f.toggleFavourite('joy'); f.record({ type: 'song', songId: 'joy', versionId: 'easy', hands: 'R', mode: 'practice' }); f.record({ type: 'song', songId: 'steps', versionId: 'easy', hands: 'R', mode: 'practice' }); f.record({ type: 'song', songId: 'three', versionId: 'easy', hands: 'R', mode: 'practice' });
  assert.equal(f.keepGoing()[0].target.songId, 'joy'); const empty = await createCoach({ now: clockAt(START).now, store: memoryStore() }); assert.equal(empty.keepGoing().length, 3); assert.ok(empty.tomorrow().title);
});
test('a song nobody played earns nothing; half of its notes make it count', async () => {
  const total = 13, run = async (share, meta = {}) => {                                         // 'three' has 13 notes
    const clock = clockAt(START), c = await newCoach(clock), won = []; c.today(); c.on('celebrate', x => won.push(x.id)); let i = 0; const result = perform(music, 'three', 'easy', { chance: () => 1, rnd: () => 0.5 });
    assert.equal(result.perNote.length, total); for (const p of result.perNote) if (i++ >= share * total) Object.assign(p, { verdict: 'missed', playedMidi: null }); if (!share) Object.assign(result, { heard: 0, score: 0, stars: 0 }); else Object.assign(result, { score: 100 * share, stars: 0 });
    c.record({ type: 'song', songId: 'three', versionId: 'easy', hands: 'R', mode: 'live', result, ...meta });
    return { won, songs: c.progress().totals.songsPlayed, goal: c.weekly().find(g => g.id === 'songs').progress, done: c.today().plan.find(x => x.kind === 'song').done, scores: c.progress().scores.three?.length ?? 0, working: c.insights().working.length };
  };
  assert.deepEqual(await run(0), { won: [], songs: 0, goal: 0, done: false, scores: 0, working: 0 });
  assert.deepEqual(await run(0.4), { won: [], songs: 0, goal: 0, done: false, scores: 0, working: 0 });
  assert.deepEqual(await run(0.5), { won: ['first-song'], songs: 1, goal: 1, done: true, scores: 1, working: 0 });
  assert.equal((await run(1, { planId: '2026-03-02:notes' })).done, true, 'played inside the lesson of the plan');
  const c = await newCoach(clockAt(START)); c.today(); c.record({ type: 'notes', items: [] }); assert.equal(c.today().plan.find(i => i.kind === 'notes').done, false);
});
test('reading test: opens with taught notes around middle Do, then climbs', async () => {
  const ask = async (lessons, right) => { const clock = clockAt(START), c = await newCoach(clock); for (const l of lessons) c.record({ type: 'lesson', lessonId: l }); const t = c.readingTest(), seen = []; let q; while ((q = t.next())) { seen.push(q); clock.add(3000); t.answer({ correct: right, ms: 2000 }); } return seen; };
  for (const lessons of [[], ['l1'], ['l1', 'l2']]) {
    const up = await ask(lessons, true); assert.ok(up.slice(0, 4).every(q => q.clef === 'treble' && [60, 62, 64, 65, 67].includes(q.midi)), JSON.stringify(up.slice(0, 4))); assert.ok(up.slice(0, 8).every(q => q.clef === 'treble')); assert.ok(up.some(q => q.clef === 'bass') && up.some(q => q.midi > 76), 'climbs');
    assert.ok((await ask(lessons, false)).every(q => q.clef === 'treble'), 'a beginner in trouble is never shown a clef not taught yet');
  }
  assert.ok((await ask(['l1', 'l4'], true)).slice(0, 4).every(q => [60, 62, 64, 48, 50, 52].includes(q.midi)));
});
test('a slow learner still meets new songs', async () => {
  const clock = clockAt(START), t0 = clock.t, c = await newCoach(clock), l = learner(music, { base: 0.45, gain: 0.04, seed: 'a' }), stay = []; let last;
  for (let d = 0; d < 30; d++) { clock.set(t0 + d * DAY); for (const i of c.today().plan) { if (i.slot === 'song') { if (i.target.songId === last) stay[stay.length - 1]++; else stay.push(1); last = i.target.songId; } l.do(c, clock, i); } }
  assert.ok(Math.max(...stay) <= 6, String(stay));
});
