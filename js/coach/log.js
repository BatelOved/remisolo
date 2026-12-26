// The practice log: what an event may look like, and how two copies of the same event are merged.
// Everything the coach shows is derived from these events. clean() is the only way in, for the app and for backup files alike.
import { isDay } from './time.js';

export const SCHEMA = 1;
/** MIGRATIONS[n] turns an event of schema n into schema n + 1. */
export const MIGRATIONS = {};

const T_MIN = Date.UTC(2020, 0, 1), T_MAX = Date.UTC(2100, 0, 1), DAY_MS = 86400000;
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v, lo, hi) => num(v, lo, hi) && Number.isInteger(v);
const str = (v, max = 120) => typeof v === 'string' && v.length > 0 && v.length <= max;
const bad = why => { throw new Error(why); };
const need = (ok, why) => ok || bad(why);
const optional = (v, ok) => v !== undefined && v !== null && ok(v) ? v : undefined;
const pct = v => optional(v, x => num(x, 0, 100));
const KEYS = /^[A-Za-z0-9:#.\-_]{1,60}$/;

/** {key: [right, wrong]} */
function tally(o, max = 200) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o).slice(0, max)) if (KEYS.test(k) && k !== '__proto__' && Array.isArray(v) && int(v[0], 0, 1e5) && int(v[1], 0, 1e5)) out[k] = [v[0], v[1]];
  return out;
}

function digest(d) {
  if (!d || typeof d !== 'object') return undefined;
  const out = {};
  for (const k of ['n', 'iv', 'rh', 'sk']) out[k] = tally(d[k]);
  out.bars = (Array.isArray(d.bars) ? d.bars : []).slice(0, 1000).filter(b => Array.isArray(b) && int(b[0], 0, 2000) && num(b[1], 0, 100)).map(b => [b[0], b[1]]);
  return out;
}

const items = list => (Array.isArray(list) ? list : []).slice(0, 2000)
  .filter(i => Array.isArray(i) && int(i[0], 0, 127) && (i[1] === 't' || i[1] === 'b') && (i[2] === 0 || i[2] === 1))
  .map(i => [i[0], i[1], i[2], num(i[3], 0, 6e5) ? Math.round(i[3]) : 0]);

/** Plain JSON values only, limited in depth and size. For plans and goals, which the app wrote itself. */
export function plain(v, depth = 5) {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') return v.slice(0, 300);
  if (typeof v !== 'object' || depth === 0) return null;
  if (Array.isArray(v)) return v.slice(0, 200).map(x => plain(x, depth - 1));
  const out = {};
  for (const [k, x] of Object.entries(v).slice(0, 40)) if (KEYS.test(k) && k !== '__proto__' && x !== undefined) out[k] = plain(x, depth - 1);
  return out;
}

const played = e => {
  const o = {
    mode: e.mode === 'practice' ? 'practice' : 'live', hands: ['R', 'L', 'RL'].includes(e.hands) ? e.hands : 'RL',
    tempoPct: optional(e.tempoPct, x => num(x, 10, 300)) ?? 100,
    score: pct(e.score), pitch: pct(e.pitch), timing: pct(e.timing), heard: pct(e.heard), stars: optional(e.stars, x => int(x, 0, 3)), tried: pct(e.tried),
    partial: e.partial === true || undefined, digest: digest(e.digest)
  };
  return o;
};

const KINDS = ['lesson', 'notes', 'song', 'warmup', 'ear', 'reading-test', 'free'];
const TYPES = {
  active(e) {
    need(Array.isArray(e.segs) && e.segs.length <= 5000, 'segments');
    const segs = e.segs.map(s => { need(Array.isArray(s) && num(s[0], T_MIN, T_MAX) && num(s[1], s[0], T_MAX) && s[1] - s[0] <= 3 * DAY_MS, 'segment'); return [s[0], s[1]]; });
    const m = e.meta && typeof e.meta === 'object' ? e.meta : {}, meta = {};
    for (const k of ['planId', 'songId', 'versionId', 'lessonId', 'warmupId', 'exerciseId', 'mode']) if (str(m[k])) meta[k] = m[k];
    return { kind: str(e.kind, 40) ? e.kind : 'other', meta, segs, ms: segs.reduce((a, s) => a + s[1] - s[0], 0), tab: str(e.tab) ? e.tab : 'old', off: int(e.off, -900, 900) ? e.off : 0 };
  },
  song(e) { need(str(e.songId), 'songId'); return { songId: e.songId, versionId: str(e.versionId) ? e.versionId : 'easy', ...played(e) }; },
  warmup(e) { return { warmupId: optional(e.warmupId, str), ...played(e) }; },
  lesson(e) { need(str(e.lessonId), 'lessonId'); return { lessonId: e.lessonId, completed: e.completed !== false, items: items(e.items) }; },
  notes(e) { return { items: items(e.items), unsure: int(e.unsure, 0, 5000) ? e.unsure : 0 }; },
  'reading-test'(e) { need(num(e.level, 0, 100), 'level'); return { level: Math.round(e.level), items: items(e.items) }; },
  ear(e) { need(int(e.total, 0, 1000) && int(e.correct, 0, e.total), 'ear'); return { exerciseId: optional(e.exerciseId, str), kind: optional(e.kind, str), correct: e.correct, total: e.total }; },
  free(e) { return { recordingId: optional(e.recordingId, str) }; },
  cover(e) { return { cost: int(e.cost, 0, 1000) ? e.cost : 50 }; },
  letgo(e) { need(isDay(e.upTo), 'upTo'); return { upTo: e.upTo }; },
  bonus(e) { need(int(e.points, 0, 100), 'points'); return { points: e.points }; },
  badge(e) { need(str(e.badge), 'badge'); return { badge: e.badge }; },
  week(e) {
    need(Array.isArray(e.goals) && e.goals.length <= 6, 'goals');
    return { goals: e.goals.map(g => { need(g && str(g.id) && ['days', 'notes', 'lessons', 'songs', 'song'].includes(g.kind) && str(g.title, 300) && int(g.target, 1, 10000) && int(g.bonus, 0, 100), 'goal'); return { id: g.id, kind: g.kind, title: g.title, target: g.target, bonus: g.bonus, params: plain(g.params ?? {}) }; }) };
  },
  plan(e) {
    need(Array.isArray(e.items) && e.items.length <= 12, 'plan');
    return { items: e.items.map(i => { need(i && str(i.id) && KINDS.includes(i.kind) && str(i.title, 300) && num(i.minutes, 0, 240), 'plan item'); return { id: i.id, kind: i.kind, slot: str(i.slot) ? i.slot : i.kind, title: i.title, reason: String(i.reason ?? '').slice(0, 400), minutes: i.minutes, target: target(i.kind, i.target) }; }) };
  }
};
// One per day or week by design: the id says what it is about, so a second copy can never pay or cost twice.
const FIXED = { cover: e => `cover:${e.day}`, letgo: e => `letgo:${e.upTo}`, badge: e => `badge:${e.badge}`, week: e => `week:${e.day}`, plan: e => `plan:${e.day}` };

/** Returns a safe copy holding only known fields, or throws. */
export function clean(raw) {
  need(raw && typeof raw === 'object' && !Array.isArray(raw), 'not an event');
  let e = raw, v = raw.v ?? 1;
  need(int(v, 1, SCHEMA), 'made by a newer version');
  for (; v < SCHEMA; v++) e = MIGRATIONS[v]?.(e) ?? e;
  need(Object.hasOwn(TYPES, e.type), 'unknown type');
  need(str(e.id) && num(e.t, T_MIN, T_MAX) && isDay(e.day), 'id or date');
  const out = { id: e.id, v: SCHEMA, type: e.type, t: e.t, day: e.day, ...TYPES[e.type](e) };
  if (str(e.planId)) out.planId = e.planId;
  if (Object.hasOwn(FIXED, e.type)) need(out.id === FIXED[e.type](out), 'id does not match');
  // The day an event belongs to is the day it happened, give or take time zones and a sitting past midnight.
  else need(Math.abs(Date.parse(out.day + 'T12:00:00Z') - out.t) <= (out.type === 'bonus' ? 8 : 2.5) * DAY_MS, 'day does not match');
  if (e.type === 'bonus') need(/^bonus:20\d\d-\d\d-\d\d:[a-z0-9-]+$/.test(out.id), 'id does not match');
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

/**
 * Was the piece really played? At least half of its notes were attempted and heard.
 * Practice without listening counts by itself; so does a result from before `tried` was kept, unless it is empty.
 */
export const counts = e => e.mode === 'practice' || (e.tried !== undefined ? e.tried >= 50 : (e.score ?? 1) > 0 && (e.heard ?? 100) > 0);

const ID = { song: 'songId', lesson: 'lessonId', warmup: 'warmupId', ear: 'exerciseId' };
/** What a plan item points at: known fields with sensible values only. */
function target(kind, x) {
  const t = plain(x && typeof x === 'object' && !Array.isArray(x) ? x : {}), out = {};
  for (const k of ['songId', 'versionId', 'lessonId', 'warmupId', 'exerciseId']) if (str(t[k])) out[k] = t[k];
  need(!Object.hasOwn(ID, kind) || out[ID[kind]], 'plan target');
  if (t.mode === 'live' || t.mode === 'practice') out.mode = t.mode;
  if (Array.isArray(t.hands)) { const h = ['R', 'L'].filter(y => t.hands.includes(y)); if (h.length) out.hands = h; }
  if (num(t.tempoPct, 10, 300)) out.tempoPct = t.tempoPct;
  if (int(t.count, 1, 500)) out.count = t.count;
  if (t.clef === 'treble' || t.clef === 'bass') out.clef = t.clef;
  if (t.loop && int(t.loop.from, 0, 2000) && int(t.loop.to, t.loop.from, 2000)) out.loop = { from: t.loop.from, to: t.loop.to };
  if (Array.isArray(t.focus)) out.focus = t.focus.filter(n => n && int(n.midi, 0, 127) && (n.clef === 'treble' || n.clef === 'bass')).map(n => ({ midi: n.midi, clef: n.clef }));
  for (const k of ['wait', 'click']) if (typeof t[k] === 'boolean') out[k] = t[k];
  return out;
}

/** The one rule for two copies with the same id. The order of merging does not matter. */
export function mergeEvent(a, b) {
  if (!a || !b) return a ?? b;
  if (a.type === 'active' && b.type === 'active' && a.ms !== b.ms) return a.ms > b.ms ? a : b;   // a session only grows
  if (a.t !== b.t) return a.t < b.t ? a : b;
  return JSON.stringify(a) <= JSON.stringify(b) ? a : b;
}
/** Settings, recordings and takes: the latest change wins. */
export const mergeKv = (a, b) => !a || !b ? a ?? b : b.t > a.t ? b : a;

const NOTE_FIELDS = { midi: [0, 127], start: [-1e4, 1e7], time: [-1e4, 1e8], dur: [0, 1e7], velocity: [0, 127], end: [-1e4, 1e8] };
/** Played notes of a recording or a take: numbers only, never sound. */
export function cleanNotes(list) {
  need(Array.isArray(list), 'notes');
  return list.slice(0, 50000).filter(n => n && int(n.midi, 0, 127)).map(n => {
    const o = {};
    for (const [k, [lo, hi]] of Object.entries(NOTE_FIELDS)) if (num(n[k], lo, hi)) o[k] = n[k];
    if (n.type === 'on' || n.type === 'off') o.type = n.type;
    if (n.hand === 'R' || n.hand === 'L') o.hand = n.hand;
    if (str(n.noteId, 20)) o.noteId = n.noteId;
    if (str(n.verdict, 12)) o.verdict = n.verdict;
    return o;
  });
}
export function cleanRecording(r, fallback = T_MIN) {
  need(r && typeof r === 'object' && str(r.id), 'recording');
  return { id: r.id, title: str(r.title, 200) ? r.title : 'Recording', date: num(r.date, T_MIN, T_MAX) ? r.date : fallback, durationMs: num(r.durationMs, 0, 1e9) ? r.durationMs : 0, notes: cleanNotes(r.notes) };
}
export function cleanTake(x) {
  need(x && typeof x === 'object', 'take');
  const out = { notes: cleanNotes(Array.isArray(x) ? x : x.notes) };
  for (const k of ['tempo', 'tempoPct', 'durationMs']) if (num(x[k], 0, 1e9)) out[k] = x[k];
  return out;
}

/** For values from a file: a setting that names a moment or a day that is still to come. */
export const fromFuture = (k, v, now) => /At$/.test(k) && typeof v === 'number' && v > now + 2 * DAY_MS || k === 'rescueLater' && Date.parse(v) > now + 2 * DAY_MS;

export const DEFAULTS = {
  noteNames: 'solfege', dailyGoalMin: 15, theme: 'auto', sound: true, volume: 80, micOffsetMs: undefined, tuningCents: 0, onboarded: false, name: '', favourites: []
};
const flag = x => typeof x === 'boolean', named = x => flag(x) || str(x, 20);
/** An object of switches: known fields with a wrong value are left out, unknown ones pass as plain values. */
function shape(v, k, fields) {
  need(v && typeof v === 'object' && !Array.isArray(v), k);
  return Object.fromEntries(Object.entries(plain(v)).filter(([f, x]) => !Object.hasOwn(fields, f) || fields[f](x)));
}
/** Checks one setting. Unknown names are allowed for the app's own switches, as simple values only. */
export function cleanSetting(k, v) {
  need(KEYS.test(k) && !['__proto__', 'constructor', 'prototype'].includes(k), 'setting name');
  switch (k) {
    case 'noteNames': return need(v === 'solfege' || v === 'letters', k) && v;
    case 'theme': return need(['light', 'dark', 'auto'].includes(v), k) && v;
    case 'dailyGoalMin': need(num(v, 0, 1440), k); return Math.min(240, Math.max(15, Math.round(v)));
    case 'micOffsetMs': if (v === undefined || v === null) return null; need(num(v, -5000, 5000), k); return v;   // null: not measured
    case 'tuningCents': need(num(v, -200, 200), k); return v;
    case 'volume': need(num(v, 0, 100), k); return v;
    case 'onboarded': case 'sound': case 'lessMotion': case 'cableUsed': need(typeof v === 'boolean', k); return v;
    case 'listenWith': return need(['auto', 'screen'].includes(v), k) && v;
    case 'backupAt': case 'checkedAt': need(num(v, T_MIN, T_MAX), k); return v;
    case 'rescueLater': need(isDay(v), k); return v;
    case 'live': return shape(v, k, { mode: x => x === 'flow' || x === 'wait', names: named, band: flag, click: flag, otherHand: flag, fingers: flag, falling: flag, piano: flag, speedUp: flag });
    case 'sheet': return shape(v, k, { size: x => int(x, 0, 3), names: named, fingers: flag });
    case 'name': need(typeof v === 'string', k); return v.slice(0, 60);
    case 'favourites': need(Array.isArray(v), k); return [...new Set(v.filter(x => str(x)))].slice(0, 200);
    default:
      if (/At$/.test(k)) { need(num(v, T_MIN, T_MAX), k); return v; }           // any other moment the app may keep
      need(v !== undefined && (v === null || ['string', 'number', 'boolean', 'object'].includes(typeof v)), k); return plain(v);
  }
}
