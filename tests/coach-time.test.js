import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore } from '../js/coach/index.js';
import { clockAt, newCoach, practise, MIN, DAY } from './coach-sim.js';

const inZone = (zone, fn) => async () => { const old = process.env.TZ; process.env.TZ = zone; try { await fn(); } finally { if (old === undefined) delete process.env.TZ; else process.env.TZ = old; } };
const zt = (name, zone, fn) => test(name, { concurrency: false }, inZone(zone, fn));
const day = (c, iso, clock, min = 15) => { clock.set(iso); practise(c, clock, min); };

zt('only active time counts; the idle tail and long pauses do not', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  const s = c.activity.start('song');
  for (let i = 0; i < 30; i++) { clock.add(10000); s.touch(); }                               // 5 min
  clock.add(80000); s.touch();                                                              // a short pause counts
  clock.add(91000); s.touch();                                                              // a long one does not
  clock.add(60000); s.touch();
  clock.add(20 * MIN);
  assert.equal(s.end().ms, 5 * MIN + 80000 + 60000);
  s.touch(); s.end();
  assert.equal(c.today().activeMs, 5 * MIN + 140000);
  assert.equal(c.today().points, 7);
});
zt('a three-hour session counts in full', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  practise(c, clock, 180);
  assert.equal(c.today().minutes, 180);
});
zt('starting a new activity ends the one before, so time is never counted twice', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  const a = c.activity.start('song'), b = c.activity.start('notes');
  for (let i = 0; i < 6; i++) { clock.add(10000); a.touch(); b.touch(); }
  b.end();
  assert.equal(c.today().activeMs, MIN);
});
zt('a sitting across midnight belongs to the day it began; a later one to the new day', 'Europe/Berlin', async () => {
  const clock = clockAt('2026-03-02T22:50:00Z'), c = await newCoach(clock);                  // 23:50 local
  practise(c, clock, 8); clock.add(MIN); practise(c, clock, 12);                             // second activity starts 23:59, ends 00:11
  clock.add(MIN); practise(c, clock, 5);
  assert.equal(c.today().day, '2026-03-02');
  assert.equal(c.today().minutes, 25);
  clock.add(6 * MIN);
  assert.equal(c.today().day, '2026-03-03');
  assert.equal(c.today().minutes, 0);
  assert.equal(c.today().streak, 1);
  practise(c, clock, 15);
  assert.equal(c.today().streak, 2);
});
zt('an activity left open overnight does not put the morning on yesterday', 'UTC', async () => {
  const clock = clockAt('2026-03-02T21:00:00Z'), c = await newCoach(clock), s = c.activity.start('song');
  for (let i = 0; i < 90; i++) { clock.add(10000); s.touch(); }
  clock.set('2026-03-03T08:00:00Z'); s.touch();
  for (let i = 0; i < 12; i++) { clock.add(10000); s.touch(); }
  s.end();
  assert.deepEqual(c.progress().days.map(d => d.minutes), [15, 2]);
});
for (const [name, dates] of [['spring', ['2026-03-28T20:00:00Z', '2026-03-29T19:00:00Z', '2026-03-30T04:30:00Z']], ['autumn', ['2026-10-24T21:50:00Z', '2026-10-25T00:30:00Z', '2026-10-26T22:30:00Z']]])
  zt(`${name} clock change keeps the streak`, 'Europe/Berlin', async () => {
    const clock = clockAt(dates[0]), c = await newCoach(clock);
    for (const d of dates) day(c, d, clock);
    assert.equal(c.today().streak, 3);
    assert.equal(c.progress().days.length, 3);
  });
zt('flying over the date line does not cost a day that never happened', 'America/Los_Angeles', async () => {
  const clock = clockAt('2026-05-10T20:00:00Z'), c = await newCoach(clock);
  day(c, '2026-05-10T20:00:00Z', clock);                                                    // Sunday 10 May, 13:00
  process.env.TZ = 'Pacific/Auckland';
  clock.set('2026-05-11T19:00:00Z');                                                        // Tuesday 12 May, 07:00
  assert.equal(c.today().day, '2026-05-12');
  assert.equal(c.streakRescue(), null);
  assert.equal(c.today().streak, 1);
  practise(c, clock, 15);
  assert.equal(c.today().streak, 2);
});
zt('flying west changes no past day', 'Asia/Tokyo', async () => {
  const clock = clockAt('2026-05-10T23:00:00Z'), c = await newCoach(clock);                  // 11 May local
  day(c, '2026-05-10T23:00:00Z', clock);
  process.env.TZ = 'America/New_York';
  clock.set('2026-05-11T22:00:00Z');                                                        // still 11 May
  assert.equal(c.today().minutes, 15);
  day(c, '2026-05-12T22:00:00Z', clock);
  assert.equal(c.today().streak, 2);
});
zt('a clock moved backwards loses nothing and breaks nothing', 'UTC', async () => {
  const clock = clockAt('2026-03-05T10:00:00Z'), c = await newCoach(clock), s = c.activity.start('song');
  for (let i = 0; i < 6; i++) { clock.add(10000); s.touch(); }
  clock.add(-30 * MIN);
  for (let i = 0; i < 7; i++) { s.touch(); clock.add(10000); }
  s.end();
  assert.equal(c.today().activeMs, 2 * MIN);
  practise(c, clock, 15);
  clock.set('2026-03-03T10:00:00Z');                                                        // two days back
  assert.equal(c.today().minutes, 0);
  assert.equal(c.streakRescue(), null);
  assert.ok(c.progress() && c.insights() && c.weekly() && c.next());
  clock.set('2026-03-05T20:00:00Z');
  assert.equal(c.today().streak, 1);
});
zt('minutes survive a crash in the middle of a session', 'UTC', async () => {
  const store = memoryStore(), clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock, store), s = c.activity.start('song');
  for (let i = 0; i < 400; i++) { clock.add(1000); s.touch(); }                               // never ended
  const again = await newCoach(clock, memoryStore(store));
  assert.ok(400000 - again.today().activeMs <= 6000, String(again.today().activeMs));
  assert.equal((await store.load()).events.filter(e => e.type === 'active').length, 1);
});
zt('two tabs hearing the same cable count the minutes once', 'UTC', async () => {
  const store = memoryStore(), clock = clockAt('2026-03-02T10:00:00Z');
  const a = await newCoach(clock, store), b = await newCoach(clock, memoryStore(store)), x = a.activity.start('song'), y = b.activity.start('song');
  for (let i = 0; i < 60; i++) { clock.add(10000); x.touch(); y.touch(); }
  x.end(); y.end(); await a.flush(); await b.flush();
  assert.equal(a.today().minutes, 10); assert.equal(b.today().minutes, 10);
  assert.equal((await newCoach(clock, memoryStore(store))).today().minutes, 10);
});

// ---- streak and points ----
zt('streak: today not yet done is never a missed day, and new learners have none', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  assert.equal(c.streakRescue(), null); assert.equal(c.today().streak, 0);
  clock.set('2026-03-20T10:00:00Z');
  assert.equal(c.streakRescue(), null);
  practise(c, clock, 14.8);
  assert.equal(c.today().minutes, 14); assert.equal(c.today().streakDone, false);
  practise(c, clock, 0.5);
  assert.equal(c.today().streak, 1); assert.equal(c.today().done, true);
  clock.add(DAY);
  assert.equal(c.today().streak, 1); assert.equal(c.streakRescue(), null);
});
zt('a bigger daily goal changes the ring, not the streak', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  c.setSettings({ dailyGoalMin: 30 }); practise(c, clock, 16);
  const t = c.today();
  assert.deepEqual([t.goal, t.done, t.streakDone, t.streak], [30, false, true, 1]);
  assert.equal(c.setSettings({ dailyGoalMin: 3 }).dailyGoalMin, 15);
});
zt('missed days cost 50 each, only with consent, and stay marked as covered', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  for (const d of ['02', '03', '04']) day(c, `2026-03-${d}T10:00:00Z`, clock, 40);
  clock.set('2026-03-07T10:00:00Z');
  const before = c.today().points, r = c.streakRescue();
  assert.deepEqual([r.missedDays, r.cost, r.canAfford, r.streak], [2, 100, true, 3]);
  assert.equal(c.today().streak, 0); assert.equal(c.today().points, before);                  // nothing is taken by itself
  const s = c.spendPoints();
  assert.ok(s.ok); assert.deepEqual(s.covered, ['2026-03-05', '2026-03-06']);
  assert.equal(c.today().points, before - 100); assert.equal(c.today().streak, 3);
  assert.equal(c.spendPoints().ok, false); assert.equal(c.today().points, before - 100);
  assert.equal(c.progress().totals.daysPractised, 3);
  assert.deepEqual(c.progress().days.filter(d => d.covered).map(d => [d.date, d.practised]), [['2026-03-05', false], ['2026-03-06', false]]);
  practise(c, clock, 15); assert.equal(c.today().streak, 4);
  clock.set('2026-03-09T10:00:00Z');
  assert.equal(c.streakRescue().missedDays, 1);
});
zt('the offer still stands after practicing on the day of return', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  day(c, '2026-03-02T10:00:00Z', clock, 45); day(c, '2026-03-04T10:00:00Z', clock);
  assert.equal(c.today().streak, 1); assert.equal(c.streakRescue().canAfford, true);
  c.spendPoints(); assert.equal(c.today().streak, 2);
});
zt('without enough points the streak ends kindly', 'UTC', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  day(c, '2026-03-02T10:00:00Z', clock); clock.set('2026-03-20T10:00:00Z');
  const r = c.streakRescue();
  assert.deepEqual([r.canAfford, r.missedDays, r.cost], [false, 17, 850]);
  assert.equal(c.spendPoints().ok, false); assert.ok(!/lost|fail|sorry|should/i.test(r.text));
});
zt('letting a streak go is remembered, also after reopening, and keeps the points', 'UTC', async () => {
  const store = memoryStore(), clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock, store);
  day(c, '2026-03-02T10:00:00Z', clock, 60); clock.set('2026-03-04T10:00:00Z');
  const p = c.today().points;
  c.letStreakGo(); assert.equal(c.streakRescue(), null); await c.flush();
  const again = await newCoach(clock, memoryStore(store));
  assert.equal(again.streakRescue(), null); assert.equal(again.today().points, p);
  practise(again, clock, 15); assert.equal(again.today().streak, 1); assert.equal(again.today().bestStreak, 1);
});
zt('"Decide later" keeps the offer open all day, also after practicing and reopening; 49 points are not enough, 50 are', 'UTC', async () => {
  for (const [minutes, enough] of [[49, false], [50, true]]) {
    const store = memoryStore(), clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock, store);
    practise(c, clock, minutes); clock.set('2026-03-04T09:00:00Z');
    assert.equal(c.today().points, minutes); const r = c.streakRescue(); assert.equal(r.canAfford, enough); assert.equal(r.later, false);
    c.decideLater(); assert.equal(c.streakRescue().later, true); await c.flush();
    clock.set('2026-03-04T22:00:00Z'); const again = await newCoach(clock, memoryStore(store)); assert.equal(again.streakRescue().later, true);
    assert.equal(again.spendPoints().ok, enough); assert.equal(again.today().points, enough ? 0 : 49); assert.equal(again.today().streak, enough ? 1 : 0);
  }
});
