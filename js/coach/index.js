// The coach: remembers all practice, plans the day and describes progress. No page code in here.
import { MIN, DAY, offsetOf, dayAt, addDays, diffDays, mondayOf, newId } from './time.js';
import { SCHEMA, DEFAULTS, clean, cleanSetting, cleanNotes, cleanRecording, cleanTake, counts, fromFuture, mergeEvent, mergeKv } from './log.js';
import { createCatalog, digestOf, handsKey, handsList } from './catalog.js';
import { Skills } from './skills.js';
import { Calendar, STREAK_MIN, MISSED_DAY_COST } from './calendar.js';
import { planner } from './plan.js';
import { pickNotes, readingTest } from './notes.js';
import { chooseGoals, goalProgress, BADGES, facts } from './goals.js';
import { insightsOf, then } from './insights.js';

const IDLE = 90000, SAVE_EVERY = 5000, SITTING = 5 * MIN;
const NOT_PRACTICE = { plan: 1, week: 1, bonus: 1, badge: 1, cover: 1, letgo: 1 };

export async function createCoach({ music = {}, now = () => new Date(), store }) {
  const catalog = createCatalog(music), tab = newId();
  const time = () => { const d = now(); return { at: +d, off: offsetOf(d instanceof Date ? d : new Date(d)) }; };
  const events = new Map(), kv = new Map(), listeners = {};
  const byTime = (a, b) => a.t - b.t || (a.id < b.id ? -1 : 1);
  let skills, calendar, byDay, latest = 0, live = null, lastActive = null, lastWritten = Promise.resolve(true);

  const emit = (name, data) => { for (const f of [...listeners[name] ?? []]) try { f(data); } catch (e) { console.error(e); } };

  // ---- log ----
  function apply(e) {
    latest = Math.max(latest, e.t);
    calendar.apply(e);
    skills.apply(e, Math.max(+now(), 0));
    if (!byDay.has(e.day)) byDay.set(e.day, new Map());
    byDay.get(e.day).set(e.id, e);
    if (e.type === 'active' && e.segs.length) { const end = e.segs.at(-1)[1]; if (!lastActive || end > lastActive.end) lastActive = { end, day: e.day }; }
  }
  function rebuild() {
    skills = new Skills(catalog); calendar = new Calendar(); byDay = new Map(); lastActive = null; latest = 0;
    [...events.values()].sort(byTime).forEach(apply);
  }
  /** Takes in events and settings from storage, another tab or a backup. Returns what was new. */
  function absorb({ events: list = [], kv: pairs = [] }) {
    const fresh = [], changed = [], freshKv = [];
    for (const raw of list) {
      let e; try { e = clean(raw); } catch { continue; }                                     // a damaged record must not stop the app
      const old = events.get(e.id), m = mergeEvent(old, e);
      if (m === old || old && JSON.stringify(m) === JSON.stringify(old)) continue;
      if (live?.event?.id === e.id) continue;
      events.set(e.id, m); (old ? changed : fresh).push(m);
    }
    for (const x of pairs) {
      const c = cleanKv(x); if (!c) continue;
      const old = kv.get(c.k), m = mergeKv(old, c);
      if (m !== old) { kv.set(c.k, m); freshKv.push(m); }
    }
    // News from another tab is usually the latest event or a session that grew: no need to replay everything.
    if (fresh.every(e => e.t >= latest) && changed.every(e => e.type === 'active')) [...fresh.sort(byTime), ...changed].forEach(apply);
    else rebuild();
    return { fresh, changed, freshKv };
  }
  function cleanKv(x) {
    try {
      if (!x || typeof x.k !== 'string' || x.k.length > 200 || !Number.isFinite(x.t)) return null;
      const [area] = x.k.split(':', 1), rest = x.k.slice(area.length + 1);
      if (area === 'set') return { k: x.k, t: x.t, v: cleanSetting(rest, x.v) };
      if (area === 'rec') { if (x.v === null) return { k: x.k, t: x.t, v: null }; const v = cleanRecording(x.v, Math.max(+new Date(2020, 0, 2), Math.min(x.t, +now()))); return v.id === rest ? { k: x.k, t: x.t, v } : null; }
      if (area === 'take') return { k: x.k, t: x.t, v: x.v === null ? null : cleanTake(x.v) };
    } catch { /* unreadable: skipped */ }
    return null;
  }
  const save = batch => lastWritten = store.write(batch).catch(() => false);
  /** Adds events that are not there yet. The same id twice changes nothing. */
  function add(...list) {
    const fresh = list.map(clean).filter(e => !events.has(e.id));
    for (const e of fresh) { events.set(e.id, e); apply(e); }
    if (fresh.length) save({ events: fresh });
    return fresh;
  }
  function putKv(k, v) {
    const old = kv.get(k), x = { k, v, t: Math.max(+now(), (old?.t ?? 0) + 1) };
    kv.set(k, x); save({ kv: [x] });
  }
  const eventsOf = day => [...byDay.get(day)?.values() ?? []];

  // ---- the practice day ----
  /** Normally the calendar day. A sitting that runs past midnight stays on the day it began. */
  function today() {
    const n = time(), cal = dayAt(n.at, n.off);
    if (lastActive && addDays(lastActive.day, 1) === cal && n.at - lastActive.end >= 0 && n.at - lastActive.end <= SITTING) return { ...n, day: lastActive.day };
    return { ...n, day: cal };
  }
  const settings = () => { const out = { ...DEFAULTS, favourites: [] }; for (const [k, x] of kv) if (k.startsWith('set:')) out[k.slice(4)] = x.v ?? DEFAULTS[k.slice(4)]; return out; };

  // ---- rewards ----
  /** Pays finished weekly goals and new badges, once each. */
  function reward() {
    const n = today(), news = [], monday = mondayOf(n.day);
    for (const g of weekly(n)) if (g.done) {
      const [e] = add({ id: `bonus:${monday}:${g.id}`, type: 'bonus', t: n.at, day: n.day, points: g.bonus });
      if (e) news.push({ kind: 'goal', id: g.id, title: 'Weekly goal reached', text: g.title, bonus: g.bonus });
    }
    const streak = calendar.streak(n), f = facts({ skills, calendar, streak });
    for (const b of BADGES) if (!events.has(`badge:${b.id}`) && b.of(f) >= b.target) {
      add({ id: `badge:${b.id}`, type: 'badge', badge: b.id, t: n.at, day: n.day });
      news.push({ kind: 'badge', id: b.id, title: b.title, text: b.text });
    }
    if (streak.done && !reached.has(n.day)) { reached.add(n.day); news.unshift({ kind: 'day', id: n.day, title: 'Fifteen minutes done', text: streak.current === 1 ? 'A good day at the piano.' : `${streak.current} days in a row.`, streak: streak.current }); }
    for (const c of news) emit('celebrate', c);
    return news;
  }
  const reached = new Set();
  const changed = what => { const celebrations = reward(); emit('change', { what, celebrations }); return celebrations; };

  // ---- active time ----
  function start(kind, meta = {}) {
    live?.end();
    let event = null, saved = 0, savedMs = -1, timer = null, over = false;
    const n0 = today();
    const flush = () => {
      clearTimeout(timer); timer = null;
      if (!event || event.ms <= savedMs || event.ms === 0) return;
      saved = +now(); savedMs = event.ms;
      save({ events: [event] });
      changed('time');
    };
    const begin = n => { event = clean({ id: 'a-' + newId(), type: 'active', kind, meta: { ...meta, planId: meta.planId }, t: n.at, day: n.day, off: n.off, segs: [[n.at, n.at]], tab }); savedMs = 0; saved = n.at; };
    const session = {
      kind, meta,
      get event() { return event; },
      get activeMs() { return event?.ms ?? 0; },
      /** Any sign of practice: a note, a tap, or the music running. */
      touch() {
        if (over) return;
        const n = time();
        if (!event) { begin(today()); return; }
        const seg = event.segs.at(-1), gap = n.at - seg[1];
        if (gap >= 0 && gap <= IDLE) {
          if (!gap) return;
          seg[1] = n.at; event.ms += gap;
          events.set(event.id, event); apply(event);
        } else if (dayAt(n.at, n.off) !== event.day && Math.abs(gap) > SITTING) { flush(); begin(today()); return; }   // left open and picked up on another day
        else event.segs.push([n.at, n.at]);
        if (event.ms > savedMs && (n.at - saved >= SAVE_EVERY || n.at < saved)) flush();
        else if (!timer) { timer = setTimeout(flush, SAVE_EVERY); timer.unref?.(); }
      },
      flush,
      /** The time after the last touch is not counted. A result with a `type` is recorded as well. */
      end(result) {
        if (over) return { ms: event?.ms ?? 0, minutes: Math.floor((event?.ms ?? 0) / MIN) };
        over = true; if (live === session) live = null;
        flush();
        if (result?.type) record({ planId: meta.planId, ...result });
        return { ms: event?.ms ?? 0, minutes: Math.floor((event?.ms ?? 0) / MIN) };
      }
    };
    if (n0) begin(n0);
    return live = session;
  }

  // ---- results ----
  const noteItems = list => (list ?? []).filter(i => i && (i.correct === true || i.correct === false) && !i.unsure).map(i => [i.midi, i.clef === 'bass' ? 'b' : 't', i.correct ? 1 : 0, Math.max(0, Math.round(i.ms ?? 0)) || 0]);
  function judged(r, piece) {
    const res = r.mode === 'practice' ? null : r.result, hands = handsKey(r.hands), v = piece && catalog.version(piece, r.versionId ?? piece.versionOrder?.[0] ?? Object.keys(piece.versions)[0]);
    const out = { mode: r.mode === 'practice' ? 'practice' : 'live', tempoPct: r.tempoPct ?? 100, hands: v && v.hands.length === 1 ? v.hands[0] : hands };
    if (!res) return out;
    // How much of the whole piece (with these hands) was attempted and heard. In a loop that is only a part of it.
    const by = res.perNote ?? [], did = by.filter(p => p.noteId != null && ['correct', 'early', 'late', 'wrong'].includes(p.verdict)).length;
    const whole = Math.max(by.length, v ? [...v.rows.values()].filter(x => out.hands.includes(x.hand)).length : 0);
    if (by.length) out.tried = Math.round(1000 * did / whole) / 10;
    if (out.tried === 0) return { ...out, score: res.score ?? undefined, heard: res.heard ?? undefined, stars: 0, partial: true };   // nothing was played: nothing to learn from it
    const digest = digestOf(v, { ...res, handsTogether: out.hands === 'RL' }, r.source ?? res.source);
    const covered = new Set((res.perBar ?? []).map(b => b.bar)).size;
    Object.assign(out, { score: res.score ?? undefined, pitch: res.pitch ?? undefined, timing: res.timing ?? undefined, heard: res.heard ?? undefined, stars: res.stars ?? undefined, digest,
      partial: r.partial === true || !!r.loop || !!(v && covered && covered < v.played[out.hands] * 0.75) });
    return out;
  }
  function record(r) {
    const n = today(), base = { id: r.id ?? 'e-' + newId(), type: r.type, t: n.at, day: n.day, planId: r.planId };
    if (r.id && events.has(r.id)) return { id: r.id, celebrations: [] };
    let e;
    if (r.type === 'song') e = { ...base, songId: r.songId, versionId: r.versionId, ...judged(r, catalog.song.get(r.songId)) };
    else if (r.type === 'warmup') e = { ...base, warmupId: r.warmupId ?? r.songId, ...judged(r, catalog.warmup.get(r.warmupId ?? r.songId)) };
    else if (r.type === 'notes' || r.type === 'lesson') { const items = noteItems(r.items); e = { ...base, lessonId: r.lessonId, completed: r.completed ?? r.done, items, unsure: Math.min(5000, (r.items ?? []).length - items.length) }; }
    else if (r.type === 'reading-test') {
      const twin = eventsOf(n.day).find(x => x.type === 'reading-test' && x.level === Math.round(r.level) && Math.abs(x.t - n.at) < 2 * MIN);
      if (twin) return { id: twin.id, celebrations: [] };                                     // finish() has already kept it
      e = { ...base, level: r.level, items: r.compact ?? noteItems(r.items) };
    }
    else if (r.type === 'ear') { const items = r.items ?? []; e = { ...base, exerciseId: r.exerciseId, kind: r.kind, total: r.total ?? (items.length || 1), correct: r.correct === true ? 1 : r.correct === false ? 0 : r.correct ?? items.filter(i => i.correct).length }; }
    else e = { ...base, recordingId: r.recordingId };
    if (r.planId === undefined && live?.meta.planId) e.planId = live.meta.planId;
    const [kept] = add(e);
    if (r.take && r.type === 'song' && counts(kept)) keepTake(kept, r.take);
    return { id: kept.id, celebrations: changed(r.type) };
  }
  /** Of each version the first, the best and the latest performance are kept, to listen back to. */
  function keepTake(e, take) {
    let t; try { t = cleanTake(take); } catch { return; }
    putKv('take:' + e.id, t);
    const own = [...events.values()].filter(x => x.type === 'song' && x.songId === e.songId && x.versionId === e.versionId && x.hands === e.hands && kv.get('take:' + x.id)?.v).sort((a, b) => a.t - b.t);
    const best = own.reduce((a, b) => (b.score ?? 0) > (a.score ?? 0) ? b : a), keep = new Set([own[0].id, best.id, e.id]);
    for (const x of own) if (!keep.has(x.id)) putKv('take:' + x.id, null);
  }

  // ---- plan ----
  const lastDay = before => [...byDay].filter(([d, m]) => d < before && [...m.values()].some(e => !Object.hasOwn(NOT_PRACTICE, e.type))).map(([d]) => d).sort().at(-1) ?? null;
  const planNow = n => planner({ skills, now: n.at, day: n.day, favourites: settings().favourites, todays: eventsOf(n.day).filter(e => e.type !== 'active').sort((a, b) => a.t - b.t), lastPractised: lastDay(n.day) });
  function planItems(n) {
    const exists = ({ kind, target: t }) => kind === 'song' ? !!catalog.version(catalog.song.get(t.songId), t.versionId) : kind === 'warmup' ? !!catalog.version(catalog.warmup.get(t.warmupId), t.versionId)
      : kind === 'lesson' ? catalog.lesson.has(t.lessonId) : kind === 'ear' ? catalog.ear.has(t.exerciseId) : true;
    let e = events.get(`plan:${n.day}`);
    if (!e) { [e] = add({ id: `plan:${n.day}`, type: 'plan', t: n.at, day: n.day, items: planNow(n).build() }); }
    const done = eventsOf(n.day), used = new Set();
    return e.items.filter(exists).map(i => {
      const own = { song: 'songId', lesson: 'lessonId', warmup: 'warmupId' }[i.kind], same = x => own && x[own] === i.target[own];
      // The same song counts wherever it was played, also inside a lesson. Other activities count for their own item, or when started freely.
      const fits = x => x.type === i.kind && !used.has(x.id) && (x.planId === i.id || same(x) || !x.planId && (!own || i.kind === 'warmup'));
      const real = x => i.kind === 'lesson' ? x.completed : i.kind === 'song' || i.kind === 'warmup' ? counts(x) : i.kind === 'notes' ? x.items.length > 0 : true;
      const hit = done.find(x => x.planId === i.id && fits(x) && real(x)) ?? done.find(x => fits(x) && real(x));
      if (hit) used.add(hit.id);
      const spent = done.reduce((a, x) => a + (x.type === 'active' && x.meta.planId === i.id ? x.ms : 0), 0);
      const v = i.kind === 'song' && catalog.version(catalog.song.get(i.target.songId), i.target.versionId), item = structuredClone(i);
      if (item.target.loop && (!v || item.target.loop.to >= v.bars)) delete item.target.loop;
      return { ...item, done: !!hit || spent >= i.minutes * MIN * 0.9 };
    });
  }
  function weekly(n = today()) {
    const monday = mondayOf(n.day);
    let e = events.get(`week:${monday}`);
    if (!e) [e] = add({ id: `week:${monday}`, type: 'week', t: n.at, day: monday, goals: chooseGoals({ skills, calendar, day: n.day, monday }) });
    const list = []; for (let i = 0; i < 7; i++) list.push(...eventsOf(addDays(monday, i)));
    return e.goals.map(g => { const paid = events.has(`bonus:${monday}:${g.id}`), progress = paid ? g.target : goalProgress(g, list, calendar, monday); return { id: g.id, kind: g.kind, title: g.title, progress, target: g.target, bonus: g.bonus, done: paid || progress >= g.target }; });
  }

  // ---- start ----
  const first = await store.load();
  rebuild(); absorb(first);
  store.persist?.();
  { const n = today(); if (calendar.practised(n.day)) reached.add(n.day); reward(); }
  store.onRemote?.(batch => { const got = absorb(batch); if (got.fresh.length || got.changed.length || got.freshKv.length) emit('change', { what: 'other-tab', celebrations: [] }); });
  store.onProblem?.(p => emit('storage', p));

  const coach = {
    get settings() { return settings(); },
    /** Checks every value first; throws on a value that makes no sense and then changes nothing. */
    setSettings(patch) {
      const ok = Object.entries(patch).map(([k, v]) => [k, cleanSetting(k, v)]);
      for (const [k, v] of ok) putKv('set:' + k, v);
      emit('change', { what: 'settings', celebrations: [] });
      return settings();
    },
    toggleFavourite(songId) {
      const f = settings().favourites, on = !f.includes(songId);
      coach.setSettings({ favourites: on ? [...f, songId] : f.filter(x => x !== songId) });
      return on;
    },
    activity: { start, get current() { return live; } },
    record,
    today() {
      const n = today(), plan = planItems(n), s = calendar.streak(n), goal = settings().dailyGoalMin, ms = calendar.ms(n.day), points = calendar.points();
      const open = plan.find(i => !i.done);
      return { day: n.day, minutes: Math.floor(ms / MIN), activeMs: ms, goal, done: ms >= goal * MIN, streakDone: s.done, streakMin: STREAK_MIN, streak: s.current, bestStreak: Math.max(s.best, 0), points: Math.max(0, points.balance), plan, planDone: !open, next: open ?? planNow(n).next() };
    },
    /** The activity to offer after the plan. */
    next() { return planNow(today()).next(); },
    /** A look ahead for the end of the day: { title, reason, kind }. Nothing is fixed by asking. */
    tomorrow() { const n = today(), day = addDays(n.day, 1); return planner({ skills, now: n.at + DAY, day, favourites: settings().favourites, todays: [], lastPractised: calendar.ms(n.day) ? n.day : lastDay(n.day) }).preview(); },
    /** Three plan items to choose from after the plan: something known, something new, free play. */
    keepGoing() { return planNow(today()).choices(); },
    streakRescue() {
      const r = calendar.streak(today()).rescue;
      if (!r) return null;
      const missedDays = r.days.length, cost = missedDays * MISSED_DAY_COST, points = Math.max(0, calendar.points().balance), canAfford = points >= cost;
      const what = missedDays === 1 ? 'One day' : `${missedDays} days`;
      return { missedDays, days: r.days, cost, points, canAfford, streak: r.streak, later: settings().rescueLater === today().day,
        text: canAfford ? `${what} went by without practice. You can cover ${missedDays === 1 ? 'it' : 'them'} with ${cost} points and carry on from ${r.streak}, or start a new streak today. Both are fine.` : `Good to see you. A new streak starts today, and everything you have learned is still yours.` };
    },
    /** The learner wants to think about it. The offer stays open all day; streakRescue().later is then true, so the page need not ask again. */
    decideLater() { coach.setSettings({ rescueLater: today().day }); },
    /** Covers the missed days. Only ever call this after the learner said yes. */
    spendPoints() {
      const r = coach.streakRescue();
      if (!r?.canAfford) return { ok: false, covered: [], points: Math.max(0, calendar.points().balance) };
      const n = time();
      add(...r.days.map(day => ({ id: `cover:${day}`, type: 'cover', day, t: n.at, cost: MISSED_DAY_COST })));
      changed('streak');
      return { ok: true, covered: r.days, points: Math.max(0, calendar.points().balance), streak: calendar.streak(today()).current };
    },
    letStreakGo() {
      const r = calendar.streak(today()).rescue, n = today();
      if (!r) return;
      const upTo = r.days.at(-1);
      add({ id: `letgo:${upTo}`, type: 'letgo', upTo, day: n.day, t: n.at });
      emit('change', { what: 'streak', celebrations: [] });
    },
    pickNotes({ count, clef, focus } = {}) { const n = today(); return pickNotes(skills, { count, clef, focus, now: n.at, day: n.day, salt: String(eventsOf(n.day).filter(e => e.type === 'notes').length) }); },
    readingTest() {
      const last = skills.reading.at(-1);
      return readingTest({
        clock: () => +now(), start: last ? Math.max(8, last.level - 10) : 12, seed: `${today().day}${skills.reading.length}`, known: new Set(skills.pairs()),
        onFinish(level, compact) {
          const r = record({ type: 'reading-test', level, compact });
          return { level, change: last ? level - last.level : null, enough: true, right: compact.filter(a => a[2]).length, asked: compact.length, id: r.id, celebrations: r.celebrations };
        }
      });
    },
    insights() { const n = today(); return insightsOf({ skills, now: n.at, day: n.day, refreshers: planNow(n).refreshers() }); },
    weekly() { return weekly().map(g => ({ ...g })); },
    progress() {
      const n = today(), s = calendar.streak(n), points = calendar.points(), f = facts({ skills, calendar, streak: s });
      const used = [...calendar.days.keys(), ...calendar.covered.keys()].filter(d => d <= n.day).sort(), days = [];
      if (used.length) for (let d = used[0]; d <= n.day; d = addDays(d, 1)) days.push({ date: d, minutes: calendar.minutes(d), practised: calendar.practised(d), covered: calendar.covered.has(d) && !calendar.practised(d) });
      const scores = {};
      for (const x of skills.songs.values()) (scores[x.songId] ??= []).push(...x.scores.map(({ id, date, score, stars, versionId, hands, tempoPct, pitch, timing }) => ({ id, date, score, stars, versionId, hands: handsList(hands), tempoPct, pitch: pitch ?? null, timing: timing ?? null, hasTake: !!kv.get('take:' + id)?.v })));
      for (const l of Object.values(scores)) l.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
      const path = {}; let open = true;
      for (const l of catalog.lessons) { const done = skills.lessonDone(l.id); path[l.id] = done ? 'done' : open ? 'open' : 'locked'; if (!done) open = false; }
      const pack = x => ({ id: x.id, date: x.date, score: x.score, stars: x.stars, tempoPct: x.tempoPct, pitch: x.pitch ?? null, timing: x.timing ?? null, take: kv.get('take:' + x.id)?.v ?? null });
      const compare = then(skills).map(x => ({ ...x, then: pack(x.then), now: pack(x.now), days: diffDays(x.then.date, x.now.date) }));
      const stars = {};
      for (const [id, l] of Object.entries(scores)) stars[id] = Math.max(0, ...l.map(x => x.stars));
      return {
        days, scores, stars, reading: skills.reading.map(({ date, level }) => ({ date, level })), path, level: skills.level(),
        totals: { minutes: points.minutes, daysPractised: f.days, streak: s.current, bestStreak: s.best, songsPlayed: f.songs, songsKnown: f.known, notesKnown: f.notes, notesMet: skills.pairs().length, lessonsDone: f.lessons, lessons: catalog.lessons.length, stars: Object.values(stars).reduce((a, b) => a + b, 0), points: Math.max(0, points.balance), pointsEarned: points.earned, pointsBonus: points.bonus, pointsSpent: points.spent },
        badges: BADGES.map(b => { const e = events.get(`badge:${b.id}`); return { id: b.id, title: b.title, text: b.text, earned: !!e, date: e?.day ?? null, progress: e ? b.target : Math.min(b.target, b.of(f)), target: b.target }; }),
        thenNow: compare[0] ?? null, thenNowAll: compare
      };
    },
    take: id => structuredClone(kv.get('take:' + id)?.v ?? null),
    recordings: {
      list: () => [...kv].filter(([k, x]) => k.startsWith('rec:') && x.v).map(([, x]) => ({ id: x.v.id, title: x.v.title, date: x.v.date, durationMs: x.v.durationMs, count: x.v.notes.length })).sort((a, b) => b.date - a.date),
      get: id => structuredClone(kv.get('rec:' + id)?.v ?? null),
      save(r) {
        const notes = cleanNotes(r.notes), end = notes.reduce((a, x) => Math.max(a, (x.time ?? x.start ?? 0) + (x.dur ?? 0)), 0);
        const v = cleanRecording({ id: r.id ?? newId(), title: r.title, date: r.date ?? +now(), durationMs: r.durationMs ?? end, notes });
        putKv('rec:' + v.id, v); emit('change', { what: 'recordings', celebrations: [] });
        return structuredClone(v);
      },
      rename(id, title) { const v = kv.get('rec:' + id)?.v; if (!v) return false; putKv('rec:' + id, cleanRecording({ ...v, title: String(title).trim() || v.title })); emit('change', { what: 'recordings', celebrations: [] }); return true; },
      remove(id) { if (!kv.get('rec:' + id)?.v) return false; putKv('rec:' + id, null); emit('change', { what: 'recordings', celebrations: [] }); return true; }
    },
    exportBackup() {
      live?.flush();
      return structuredClone({ app: 'remisolo', kind: 'backup', schema: SCHEMA, exportedAt: +now(), day: today().day, events: [...events.values()], kv: [...kv.values()].filter(x => x.v !== null) });
    },
    /** Adds what is missing. Resolves to { added, updated, settings, recordings, skipped, saved }: how many of each. Throws an Error with a readable message when the file is not usable; then nothing has changed. */
    async importBackup(obj) {
      if (typeof obj === 'string') try { obj = JSON.parse(obj); } catch { throw new Error('This file cannot be read. Please choose a Remisolo backup.'); }
      if (!obj || typeof obj !== 'object' || obj.app !== 'remisolo' || obj.kind !== 'backup' || !Array.isArray(obj.events) || obj.events.length > 500000 || !(obj.kv === undefined || Array.isArray(obj.kv) && obj.kv.length <= 100000)) throw new Error('This is not a Remisolo backup.');
      if (!(Number.isInteger(obj.schema) && obj.schema >= 1)) throw new Error('This is not a Remisolo backup.');
      if (obj.schema > SCHEMA) throw new Error('This backup comes from a newer Remisolo. Reload the app and try again.');
      let skipped = 0;
      const good = []; for (const e of obj.events) try { const x = clean(e); if (x.t > +now() + 2 * DAY) throw new Error('from the future'); good.push(x); } catch { skipped++; }
      if (obj.events.length && !good.length) throw new Error('Nothing in this backup could be read.');
      const pairs = [];
      for (const x of obj.kv ?? []) {
        const c = cleanKv(x); if (!c || c.v === null) { skipped++; continue; }
        if (c.k.startsWith('set:') && fromFuture(c.k.slice(4), c.v, +now())) { skipped++; continue; }
        if (c.k.startsWith('rec:')) c.v.date = Math.min(c.v.date, +now());
        c.t = Math.min(c.t, +now());                                                       // a wrong date in a file must not win for ever
        const old = kv.get(c.k);
        if (old && c.k.startsWith('rec:') && old.v === null) c.t = old.t + 1;               // brings back a recording deleted here
        if (old?.v && /^set:(micOffsetMs|tuningCents|checkedAt)$/.test(c.k)) continue;                // measured on this device
        pairs.push(c);
      }
      const { fresh, changed: grown, freshKv } = absorb({ events: good, kv: pairs });
      const saved = await save({ events: [...fresh, ...grown], kv: freshKv });
      changed('import');
      return { added: fresh.length, updated: grown.length, settings: freshKv.filter(x => x.k.startsWith('set:')).length, recordings: freshKv.filter(x => x.k.startsWith('rec:')).length, skipped, saved };
    },
    /** null, or {code, text} to show the learner. */
    get storageProblem() { return store.problem ?? null; },
    /** Call when the page is hidden or closed, and after reopening a full or lost store. True when everything is saved. */
    async flush() { live?.flush(); await lastWritten; return store.retry(); },
    on(name, fn) { (listeners[name] ??= new Set()).add(fn); return () => listeners[name].delete(fn); }
  };
  return coach;
}
export { openStore, memoryStore } from './store.js';

