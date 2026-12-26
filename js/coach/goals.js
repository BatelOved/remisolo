// Weekly goals and badges. Both reward practice itself, never opening the app.
import { addDays, diffDays } from './time.js';
import { counts } from './log.js';
import { pairOf, say, clefName } from './catalog.js';

/** Chosen once at the start of the week and then stored, so they never change under the learner's hands. */
export function chooseGoals({ skills, calendar, day, monday }) {
  const left = 7 - diffDays(monday, day), cat = skills.catalog;
  const before = calendar.practisedDays(addDays(monday, -1)), lastWeek = before.filter(d => d >= addDays(monday, -7)).length;
  const goals = [];
  const days = Math.min(left, Math.max(lastWeek >= 6 ? 6 : 3, Math.min(6, lastWeek + 1)));
  goals.push({ id: 'days', kind: 'days', title: `Practice 15 minutes on ${days} ${days === 1 ? 'day' : 'days'}`, target: days, bonus: 5 + days, params: {} });
  const share = Math.min(1, left / 7), scaled = x => Math.max(1, Math.round(x * share));

  // The weak spot of the week.
  const weak = skills.pairs().map(k => ({ k, s: skills.get('n:' + k) })).filter(({ s }) => s && s.n >= 4 && s.acc < 0.8).sort((a, b) => a.s.acc - b.s.acc);
  const bass = weak.filter(x => x.k[0] === 'b');
  if (bass.length >= 2) goals.push({ id: 'bass', kind: 'notes', title: `Read ${scaled(40)} bass clef notes correctly`, target: scaled(40), bonus: 10, params: { clef: 'bass' } });
  else if (weak.length) { const p = pairOf(weak[0].k), t = scaled(10); goals.push({ id: 'note', kind: 'notes', title: `Read ${say(p.midi)} in the ${clefName(p.clef)} correctly ${t} times`, target: t, bonus: 10, params: p }); }
  else if (skills.openLesson()) {
    const open = cat.lessons.filter(l => !skills.lessonDone(l.id)).length, t = Math.min(open, left >= 5 ? 2 : 1);
    goals.push({ id: 'lessons', kind: 'lessons', title: t === 1 ? 'Finish a lesson on your path' : `Finish ${t} lessons on your path`, target: t, bonus: 10, params: {} });
  } else goals.push({ id: 'notes', kind: 'notes', title: `Read ${scaled(80)} notes correctly`, target: scaled(80), bonus: 10, params: {} });

  const known = new Set([...skills.songs.values()].filter(s => skills.known(s.songId, s.versionId)).map(s => s.songId));
  const working = [...skills.songs.values()].filter(s => !known.has(s.songId) && cat.song.has(s.songId) && s.scores.length && s.scores.at(-1).score >= 55 && diffDays(s.lastDay, day) <= 14).sort((a, b) => b.last - a.last)[0];
  if (working) goals.push({ id: 'song', kind: 'song', title: `Reach 75 or more in ${cat.song.get(working.songId).title}`, target: 1, bonus: 12, params: { songId: working.songId, score: 75 } });
  else if (known.size >= 3 && left >= 3) goals.push({ id: 'again', kind: 'songs', title: 'Revisit 2 songs you already know', target: 2, bonus: 10, params: { among: [...known].slice(0, 100) } });
  else { const t = Math.min(cat.songs.length || 1, left >= 4 ? 2 : 1); goals.push({ id: 'songs', kind: 'songs', title: t === 1 ? 'Play a song from start to end' : `Play ${t} different songs`, target: t, bonus: 10, params: {} }); }
  return goals;
}

/** events: those of the week. */
export function goalProgress(goal, events, calendar, monday) {
  const p = goal.params ?? {};
  const got = {
    days: () => Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter(d => calendar.practised(d)).length,
    notes: () => events.reduce((a, e) => a + (e.items ?? []).filter(i => i[2] && (!p.clef || (i[1] === 'b' ? 'bass' : 'treble') === p.clef) && (!p.midi || i[0] === p.midi)).length, 0),
    lessons: () => new Set(events.filter(e => e.type === 'lesson' && e.completed).map(e => e.lessonId)).size,
    songs: () => new Set(events.filter(e => e.type === 'song' && !e.partial && counts(e) && (!p.among || p.among.includes(e.songId))).map(e => e.songId)).size,
    song: () => events.some(e => e.type === 'song' && e.songId === p.songId && !e.partial && counts(e) && e.score >= p.score && (e.heard ?? 100) >= 80) ? 1 : 0
  }[goal.kind];
  return Math.min(goal.target, got ? got() : 0);
}

const one = (n, a, b) => n === 1 ? a : b;
export const BADGES = [
  ['first-song', 'First song', 'You played your first song.', 1, x => x.songs],
  ['first-day', 'First full session', 'Fifteen minutes at the piano.', 1, x => x.days],
  ...[[3, 'Three days in a row'], [7, 'A whole week'], [14, 'Two weeks running'], [30, 'A month of music'], [60, 'Sixty days'], [100, 'One hundred days'], [365, 'A year at the piano']].map(([n, t]) => [`streak-${n}`, t, `${n} days in a row.`, n, x => x.best]),
  ...[[1, 'First hour'], [5, 'Five hours'], [15, 'Fifteen hours'], [50, 'Fifty hours'], [100, 'One hundred hours']].map(([n, t]) => [`hours-${n}`, t, `${n} ${one(n, 'hour', 'hours')} of real playing time.`, n * 60, x => x.minutes]),
  ['both-hands', 'Both hands', 'You played a song with both hands and scored 70 or more.', 1, x => x.bothHands],
  ['three-stars', 'Three stars', 'A song with three stars.', 1, x => x.threeStars],
  ...[[5, 'Small repertoire'], [15, 'Growing repertoire'], [30, 'Full songbook']].map(([n, t]) => [`songs-${n}`, t, `${n} songs you can play well.`, n, x => x.known]),
  ...[[5, 'First five notes'], [12, 'A dozen notes'], [24, 'Two dozen notes']].map(([n, t]) => [`notes-${n}`, t, `${n} notes you read reliably.`, n, x => x.notes]),
  ...[[25, 'Reading level 25'], [50, 'Reading level 50'], [75, 'Reading level 75']].map(([n, t]) => [`reading-${n}`, t, 'From the reading test.', n, x => x.reading]),
  ['path-half', 'Halfway along the path', 'Half of all lessons finished.', 50, x => x.path],
  ['path-done', 'The whole path', 'Every lesson finished.', 100, x => x.path],
  ['comeback', 'Good to have you back', 'You returned to the piano after a break.', 1, x => x.comeback]
].map(([id, title, text, target, of]) => ({ id, title, text, target, of }));

export function facts({ skills, calendar, streak }) {
  const songs = [...skills.songs.values()], days = calendar.practisedDays(), scores = songs.flatMap(s => s.scores);
  const total = skills.catalog.lessons.length, done = skills.catalog.lessons.filter(l => skills.lessonDone(l.id)).length;
  const both = s => skills.catalog.version(skills.catalog.song.get(s.songId), s.versionId)?.hands.length === 2;
  return {
    songs: new Set(songs.filter(s => s.played).map(s => s.songId)).size, days: days.length, best: streak.best, minutes: calendar.points().minutes,
    bothHands: songs.some(s => both(s) && s.scores.some(x => x.hands === 'RL' && x.score >= 70)) ? 1 : 0, threeStars: scores.some(s => s.stars === 3) ? 1 : 0,
    known: new Set(songs.filter(s => skills.known(s.songId, s.versionId)).map(s => s.songId)).size,
    notes: skills.pairs().filter(k => skills.steady('n:' + k)).length, reading: Math.max(0, ...skills.reading.map(r => r.level)),
    path: total ? Math.floor(100 * done / total) : 0, lessons: done, comeback: days.some((d, i) => i && diffDays(days[i - 1], d) > 7) ? 1 : 0
  };
}
