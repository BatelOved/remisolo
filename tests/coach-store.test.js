// The IndexedDB tests need fake-indexeddb, installed outside the repository:
//   REMISOLO_IDB=/path/to/node_modules/fake-indexeddb/build/esm/index.js node --test tests/coach-store.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, memoryStore } from '../js/coach/index.js';
import { clean, mergeEvent } from '../js/coach/log.js';
import { clockAt, newCoach, practise, perform, music, MIN } from './coach-sim.js';

let fake = null;
if (process.env.REMISOLO_IDB) { fake = await import(process.env.REMISOLO_IDB); Object.assign(globalThis, { IDBKeyRange: fake.IDBKeyRange }); }
const idb = (name, fn) => test(name, { skip: fake ? false : 'REMISOLO_IDB not set' }, () => fn(new fake.IDBFactory()));
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const result = { score: 80, pitch: 85, timing: 70, heard: 100, stars: 2, perNote: [], perBar: [{ bar: 0, score: 80 }, { bar: 1, score: 50 }, { bar: 2, score: 90 }, { bar: 3, score: 90 }] };
const fill = async (store, clock = clockAt('2026-03-02T10:00:00Z')) => {
  const c = await newCoach(clock, store);
  practise(c, clock, 20);
  c.record({ type: 'song', songId: 'steps', versionId: 'easy', mode: 'live', hands: ['R'], tempoPct: 100, result, take: { notes: [{ midi: 60, start: 0, dur: 1, velocity: 70 }] } });
  c.record({ type: 'notes', items: [{ midi: 60, clef: 'treble', correct: true, ms: 1200 }, { midi: 62, clef: 'treble', correct: false, ms: 3000 }, { midi: 64, clef: 'treble', unsure: true }] });
  c.recordings.save({ title: 'My tune', notes: [{ midi: 60, time: 0, dur: 400, velocity: 80 }] });
  c.setSettings({ noteNames: 'letters' });
  c.today(); await c.flush();
  return { c, clock };
};
const view = c => { const { totals, days, scores, badges } = c.progress(); return JSON.stringify([totals, days, scores, badges, c.weekly(), c.recordings.list(), c.settings, c.today()]); };

test('no storage at all: the app works and says so', async () => {
  const store = await openStore({ indexedDB: null, channel: null }), { c } = await fill(store);
  assert.equal(c.storageProblem.code, 'unsupported'); assert.ok(c.storageProblem.text.length > 20);
  assert.equal(c.today().minutes, 20); assert.equal(await c.flush(), false);
});
test('storage refused on opening', async () => {
  const store = await openStore({ indexedDB: { open() { throw new DOMException('no', 'SecurityError'); } }, channel: null });
  assert.equal(store.problem.code, 'blocked'); await fill(store);
});
test('storage that never answers does not hang the app', async () => {
  const store = await openStore({ indexedDB: { open: () => ({}) }, channel: null, timeout: 30 });
  assert.equal(store.problem.code, 'blocked');
  const { c } = await fill(store); assert.equal(c.today().minutes, 20);
});
idb('everything comes back after reopening', async indexedDB => {
  const a = await openStore({ indexedDB, channel: null }), { c, clock } = await fill(a);
  assert.equal(c.storageProblem, null);
  const again = await newCoach(clock, await openStore({ indexedDB, channel: null }));
  assert.equal(view(again), view(c)); assert.equal(again.settings.noteNames, 'letters');
});
idb('full storage: practice is kept, shown as unsaved, and saved later', async indexedDB => {
  const store = await openStore({ indexedDB, channel: null }), proto = fake.IDBObjectStore.prototype, put = proto.put, seen = [];
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock, store); await c.flush();
  c.on('storage', p => seen.push(p?.code ?? null));
  proto.put = () => { throw new DOMException('full', 'QuotaExceededError'); };
  practise(c, clock, 5); assert.equal(await c.flush(), false);
  assert.equal(c.storageProblem.code, 'full'); assert.equal(c.today().minutes, 5);
  proto.put = put; assert.equal(await c.flush(), true); assert.equal(c.storageProblem, null);
  assert.deepEqual(seen, ['full', null]);
  assert.equal((await newCoach(clock, await openStore({ indexedDB, channel: null }))).today().minutes, 5);
});
idb('a connection dropped in the background is reopened', async indexedDB => {
  let last; const open = { open: (...a) => { const r = indexedDB.open(...a); r.addEventListener('success', () => { last = r.result; }); return r; } };
  const store = await openStore({ indexedDB: open, channel: null }), clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock, store);
  await c.flush(); last.close();
  practise(c, clock, 3); assert.equal(await c.flush(), true); assert.equal(c.storageProblem, null);
});
idb('two tabs write at the same time', async indexedDB => {
  const clock = clockAt('2026-03-02T10:00:00Z'), name = 'tabs' + Math.random();
  const a = await newCoach(clock, await openStore({ indexedDB, name })), b = await newCoach(clock, await openStore({ indexedDB, name }));
  practise(a, clock, 60); clock.add(MIN); practise(b, clock, 5);
  a.record({ type: 'song', songId: 'steps', versionId: 'easy', hands: 'R', result }); b.record({ type: 'song', songId: 'joy', versionId: 'easy', hands: 'R', result });
  a.setSettings({ theme: 'dark' }); clock.add(10); b.setSettings({ noteNames: 'letters' });
  await Promise.all([a.flush(), b.flush()]); await wait(60);
  for (const c of [a, b]) { assert.equal(c.today().minutes, 65); assert.equal(c.progress().totals.songsPlayed, 2); assert.equal(c.settings.theme, 'dark'); assert.equal(c.settings.noteNames, 'letters'); }
  clock.set('2026-03-04T10:00:00Z');
  a.record({ type: 'free' }); const p = a.today().points; a.spendPoints(); b.spendPoints();                              // both say yes to the same day
  await Promise.all([a.flush(), b.flush()]); await wait(60);
  assert.equal(a.today().points, p - 50); assert.equal(b.today().points, p - 50);
  a.record({ type: 'free' }); await a.flush();
});
idb('a database from a newer version is left alone', async indexedDB => {
  await new Promise(ok => { const r = indexedDB.open('remisolo', 99); r.onsuccess = () => { r.result.close(); ok(); }; });
  const store = await openStore({ indexedDB, channel: null }); assert.equal(store.problem.code, 'outdated');
});

// ---- backup ----
test('backup: restored on an empty iPad, importing twice adds nothing', async () => {
  const { c, clock } = await fill(memoryStore()), file = JSON.stringify(c.exportBackup());
  const d = await newCoach(clock), got = await d.importBackup(file);
  assert.ok(got.added > 3 && got.saved);
  const before = view(d); assert.equal(view(c), before);
  assert.equal((await d.importBackup(JSON.parse(file))).added, 0); assert.equal(view(d), before);
  assert.equal((await c.importBackup(file)).added, 0); assert.equal(view(c), before);
});
test('backup: two histories merge, a shared start is not doubled', async () => {
  const { c, clock } = await fill(memoryStore()), d = await newCoach(clock); await d.importBackup(c.exportBackup());
  practise(c, clock, 10); clock.add(10 * MIN); practise(d, clock, 7);
  const ab = c.exportBackup(), ba = d.exportBackup();
  await c.importBackup(ba); await d.importBackup(ab);
  assert.equal(c.today().minutes, 37); assert.equal(d.today().minutes, 37);
  assert.equal(c.progress().totals.points, d.progress().totals.points);
  assert.equal(c.progress().totals.pointsBonus, d.progress().totals.pointsBonus);
});
test('backup taken in the middle of a session updates it later', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock), s = c.activity.start('song');
  for (let i = 0; i < 30; i++) { clock.add(10000); s.touch(); }
  const half = c.exportBackup(); for (let i = 0; i < 30; i++) { clock.add(10000); s.touch(); } s.end();
  const d = await newCoach(clock); await d.importBackup(c.exportBackup()); await d.importBackup(half); assert.equal(d.today().minutes, 10);
  const e = await newCoach(clock); await e.importBackup(half); assert.equal(e.today().minutes, 5); await e.importBackup(c.exportBackup()); assert.equal(e.today().minutes, 10);
});
test('backup: files that are not ours are refused with words, and change nothing', async () => {
  const { c } = await fill(memoryStore()), before = view(c);
  for (const bad of ['{oops', null, 5, [], {}, { app: 'remisolo' }, { app: 'remisolo', kind: 'backup', schema: 1, events: 'x' }, { app: 'remisolo', kind: 'backup', schema: 9, events: [] }, { app: 'remisolo', kind: 'backup', schema: 1, events: [{ a: 1 }] }])
    await assert.rejects(c.importBackup(bad), e => e instanceof Error && e.message.length > 20);
  assert.equal(view(c), before);
});
test('backup: damaged and hostile records are left out one by one', async () => {
  const { c, clock } = await fill(memoryStore()), file = c.exportBackup(), ok = file.events.length, t = clock.t;
  file.events.push(
    { id: 'x1', type: 'active', t, day: '2026-03-02', segs: [[t, t - 5]] }, { id: 'x2', type: 'active', t, day: '2026-13-45', segs: [] }, { id: 'x3', type: 'song', t, day: '2026-03-02' },
    { id: 'bonus:2026-03-02:x', type: 'bonus', t, day: '2026-03-02', points: 1e9 }, { id: 'other', type: 'cover', t, day: '2026-03-01' }, { id: 'x4', type: '__proto__', t, day: '2026-03-02' }, { id: 'x5', type: 'free', t: 1e300, day: '2026-03-02' }, null, 'text');
  file.events.push(JSON.parse(`{"id":"x6","type":"plan","day":"2026-03-09","t":${t},"items":[{"id":"a","kind":"notes","title":"<b>x</b>","minutes":2,"target":{"__proto__":{"polluted":1}}}]}`));
  file.kv.push({ k: 'set:theme', v: '<img>', t }, { k: 'set:__proto__', v: {}, t }, { k: 'rec:a', v: { id: 'b', notes: [] }, t }, { k: 'evil', v: 1, t });
  const d = await newCoach(clock), got = await d.importBackup(file);
  assert.equal(got.added + (await newCoach(clock)).exportBackup().events.length >= ok, true); assert.ok(got.skipped >= 13);
  assert.equal({}.polluted, undefined); assert.equal(d.settings.theme, 'auto'); assert.equal(d.today().minutes, 20);
});
test('merging does not depend on the order', () => {
  const a = clean({ id: 'a', type: 'active', kind: 'song', t: 1.7e12, day: '2023-11-14', segs: [[1.7e12, 1.7e12 + 5000]] }), b = clean({ ...a, segs: [[1.7e12, 1.7e12 + 9000]] });
  assert.equal(mergeEvent(a, b).ms, 9000); assert.equal(mergeEvent(b, a).ms, 9000);
});
test('damaged records in storage do not stop the app', async () => {
  const store = memoryStore(); store.data.events.set('bad', { id: 'bad', type: 'song' }); store.data.kv.set('set:theme', { k: 'set:theme', v: 4, t: 1 });
  const c = await newCoach(clockAt('2026-03-02T10:00:00Z'), store); assert.equal(c.settings.theme, 'auto'); assert.ok(c.today());
});

// ---- settings, recordings, takes ----
test('settings are checked', async () => {
  const c = await newCoach(clockAt('2026-03-02T10:00:00Z'));
  assert.equal(c.settings.noteNames, 'solfege');
  assert.throws(() => c.setSettings({ theme: 'dark', noteNames: 'klingon' })); assert.equal(c.settings.theme, 'auto');
  assert.equal(c.setSettings({ handedness: 'left' }).handedness, 'left');
  assert.equal(c.toggleFavourite('joy'), true); assert.deepEqual(c.settings.favourites, ['joy']); assert.equal(c.toggleFavourite('joy'), false);
});
test('recordings: save, list, rename, remove; sound data is dropped', async () => {
  const c = await newCoach(clockAt('2026-03-02T10:00:00Z')), r = c.recordings.save({ title: 'One', audio: 'data:audio', notes: [{ midi: 60, time: 0, dur: 500, velocity: 80, blob: 'x' }, { midi: 900 }] });
  assert.deepEqual(r.notes, [{ midi: 60, time: 0, dur: 500, velocity: 80 }]); assert.equal(r.durationMs, 500); assert.equal(r.audio, undefined);
  c.recordings.rename(r.id, 'Two'); assert.equal(c.recordings.list()[0].title, 'Two'); assert.equal(c.recordings.get(r.id).notes.length, 1);
  const file = c.exportBackup(); c.recordings.remove(r.id); assert.equal(c.recordings.list().length, 0); assert.equal(c.recordings.get(r.id), null);
  await c.importBackup(file); assert.equal(c.recordings.list().length, 1);
});
test('then and now: first and latest take are kept, old ones in between are not', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock), ids = [];
  for (const score of [50, 60, 90, 70, 80]) { ids.push(c.record({ type: 'song', songId: 'steps', versionId: 'easy', hands: ['R'], result: { ...result, score }, take: { notes: [{ midi: 60, start: 0, dur: score }] } }).id); clock.add(2 * 86400000); }
  assert.deepEqual(ids.map(id => !!c.take(id)), [true, false, true, false, true]);
  const x = c.progress().thenNow; assert.deepEqual([x.then.score, x.now.score, x.change, x.days, x.now.take.notes[0].dur], [50, 80, 30, 8, 80]);
});
test('a result can be given once by id, and a session ending with a result records it', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), c = await newCoach(clock);
  c.record({ id: 'r1', type: 'ear', exerciseId: 'ear1', correct: true }); c.record({ id: 'r1', type: 'ear', exerciseId: 'ear1', correct: true });
  assert.equal(c.exportBackup().events.filter(e => e.type === 'ear').length, 1);
  const s = c.activity.start('song', { planId: 'p' }); clock.add(5000); s.touch(); s.end({ type: 'song', songId: 'steps', versionId: 'easy', hands: 'R', result: perform(music, 'steps', 'easy', { chance: () => 1, rnd: () => 0.5 }) });
  assert.equal(c.exportBackup().events.find(e => e.type === 'song').planId, 'p');
});
test('backup: a setting, plan or date that makes no sense never gets in, from a file or from storage', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), t = clock.t, bad = [['volume', 'loud'], ['volume', {}], ['volume', 500], ['sound', 'yes'], ['listenWith', 'ears'], ['live', 'fast'], ['sheet', 7], ['lessMotion', 1], ['micOffsetMs', '40'], ['favourites', 'joy'], ['dailyGoalMin', 'many'], ['checkedAt', 'soon'], ['checkedAt', 1e300], ['checkedAt', 5], ['backupAt', {}], ['tunedAt', 'x'], ['rescueLater', 'x']];
  for (const [k, v] of bad) {
    const c = await newCoach(clock), before = JSON.stringify(c.settings); await c.importBackup({ app: 'remisolo', kind: 'backup', schema: 1, events: [], kv: [{ k: 'set:' + k, v, t }] }); assert.equal(JSON.stringify(c.settings), before, k);
    const store = memoryStore(); store.data.kv.set('set:' + k, { k: 'set:' + k, v, t }); assert.equal(JSON.stringify((await newCoach(clock, store)).settings), before, `${k} in storage`);
    assert.throws(() => c.setSettings({ [k]: v }), undefined, k);
  }
  const c = await newCoach(clock); assert.deepEqual(c.setSettings({ live: { band: true, mode: 'x', click: 'y', names: 'on' }, sheet: { size: 9, fingers: false } }).live, { band: true, names: 'on' }); assert.deepEqual(c.settings.sheet, { fingers: false });
  const item = (kind, target, extra) => ({ id: 'a' + Math.random(), kind, title: 'x', minutes: 5, target, ...extra }), plan = items => ({ id: 'plan:2026-03-02', type: 'plan', t, day: '2026-03-02', items });
  const load = async (...events) => { const d = await newCoach(clock); await d.importBackup({ app: 'remisolo', kind: 'backup', schema: 1, events: [{ id: 'f', type: 'free', t, day: '2026-03-02' }, ...events] }); return d; };
  const d = await load(plan([item('song', { songId: 'joy', versionId: 'easy', hands: 'both', tempoPct: 'x', loop: { from: 2, to: 900 }, evil: 1 }), item('song', { songId: 'joy', versionId: 'nope' }), item('notes', { count: -3, focus: [{ midi: 'x' }] })])), p = d.today().plan;
  assert.deepEqual(p.map(i => i.target), [{ songId: 'joy', versionId: 'easy' }, { focus: [] }]); assert.equal((await load(plan([item('dance', {})]))).today().plan.length, 4); assert.equal((await load(plan([item('song', {})]))).today().plan.length, 4);
  const e = await load({ id: 'x', type: 'free', t, day: '2031-01-01' }, { id: 'y', type: 'reading-test', t: Date.UTC(2090, 0, 1), day: '2090-01-01', level: 5 }, { id: 'z', type: 'active', kind: 'song', t: Date.UTC(2090, 0, 1), day: '2090-01-01', segs: [[Date.UTC(2090, 0, 1), Date.UTC(2090, 0, 1) + 5]] });
  assert.equal(e.progress().reading.length, 0); assert.ok(e.exportBackup().events.every(x => x.day <= '2026-03-03')); assert.equal(e.settings.micOffsetMs, undefined);
});
test('storage whose very name throws', async () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB'); Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get() { throw new DOMException('no', 'SecurityError'); } });
  try { const store = await openStore({ channel: class { constructor() { throw new Error('no'); } } }); assert.equal(store.problem.code, 'blocked'); await fill(store); } finally { if (old) Object.defineProperty(globalThis, 'indexedDB', old); else delete globalThis.indexedDB; }
});
test('backup: dates still to come are left out, and settings are counted', async () => {
  const clock = clockAt('2026-03-02T10:00:00Z'), t = clock.t, later = Date.UTC(2090, 0, 1), c = await newCoach(clock), set = (k, v) => ({ k: 'set:' + k, v, t });
  const got = await c.importBackup({ app: 'remisolo', kind: 'backup', schema: 1, events: [], kv: [set('checkedAt', later), set('backupAt', later), set('rescueLater', '2090-01-01'), set('theme', 'dark'), set('volume', 40), { k: 'rec:a', v: { id: 'a', title: 'A', date: later, notes: [] }, t }, { k: 'rec:b', v: { id: 'b', title: 'B', date: 'x', notes: [] }, t }] });
  assert.deepEqual([got.added, got.settings, got.recordings, got.skipped], [0, 2, 2, 3]); assert.equal(c.settings.checkedAt, undefined); assert.equal(c.settings.rescueLater, undefined); assert.equal(c.settings.theme, 'dark');
  assert.ok(c.recordings.list().every(r => r.date === t));
  const again = await c.importBackup({ app: 'remisolo', kind: 'backup', schema: 1, events: [], kv: [set('checkedAt', t - 5000), set('volume', 40)] }); assert.equal(again.settings, 1); assert.equal(c.settings.checkedAt, t - 5000);
});
