// The coach with the real songs and lessons: every plan of 60 days must point at something that exists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clockAt, newCoach, learner, DAY } from './coach-sim.js';

let music = null;
try { music = await import('../js/music/index.js'); } catch { /* not written yet */ }
const skip = music?.lessons?.length && music.songs.length ? false : 'no music data yet';

test('real data: the first day fits together', { skip }, async () => {
  const c = await newCoach(clockAt('2026-03-02T18:00:00Z'), undefined, music), t = c.today();
  assert.equal(t.plan[0].target.lessonId, music.lessons[0].id); assert.ok(t.plan.some(i => i.kind === 'song'));
  assert.equal(t.plan.reduce((a, i) => a + i.minutes, 0), 15);
});
for (const [name, conf] of [['average', {}], ['slow', { base: 0.5, gain: 0.04, bass: -0.15 }]]) test(`real data: 60 days, ${name} learner`, { skip }, async () => {
  const clock = clockAt('2026-03-02T18:00:00Z'), t0 = clock.t, c = await newCoach(clock, undefined, music), l = learner(music, conf), songs = new Map(music.songs.map(s => [s.id, s])), seen = new Set();
  for (let d = 0; d < 60; d++) {
    clock.set(t0 + d * DAY);
    for (const i of [...c.today().plan, ...(d % 5 ? [] : [c.next()])]) {
      if (i.kind === 'song') { const v = songs.get(i.target.songId)?.versions[i.target.versionId]; assert.ok(v && i.target.hands.every(h => v[h]), JSON.stringify(i)); seen.add(i.target.songId); }
      if (i.kind === 'warmup') { const v = music.warmups.find(w => w.id === i.target.warmupId)?.versions[i.target.versionId]; assert.ok(v && i.target.hands.every(h => v[h]), JSON.stringify(i)); }
      if (i.kind === 'lesson') assert.ok(music.lessons.some(x => x.id === i.target.lessonId));
      l.do(c, clock, i);
    }
    const t = c.today(); assert.ok(t.planDone && t.done && t.plan.length === 4, `day ${d}`);
  }
  const p = c.progress(); assert.ok(p.totals.lessonsDone >= Math.min(15, music.lessons.length), String(p.totals.lessonsDone)); assert.ok(seen.size >= (conf.base ? 6 : 8), String(seen.size));
});
