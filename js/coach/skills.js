// What the learner can do, rebuilt from the log.
// Each skill keeps an accuracy (recent attempts count most), a response time and a stability `h` in days:
// after h days without practice about 90% is expected to be left, and the skill is due. A good review after some
// days makes h longer; a mistake makes it short, so the item is back tomorrow.
import { DAY } from './time.js';
import { pairKey } from './catalog.js';
import { counts } from './log.js';

const H_MIN = 0.5, H_MAX = 120;
const group = { n: 'n', iv: 'iv', rh: 'rh', sk: 'sk' };

export class Skills {
  constructor(catalog) { this.catalog = catalog; this.map = new Map(); this.songs = new Map(); this.taught = new Set(); this.lessons = new Map(); this.ears = new Map(); this.warmups = new Map(); this.reading = []; this.met = new Map(); }

  update(key, right, wrong, t, day, { ms = 0, weight = 1, gentle = false } = {}) {
    const n = right + wrong;
    if (!n) return;
    let s = this.map.get(key);
    const q = right / n;
    if (!s) this.map.set(key, s = { n: 0, right: 0, acc: q, ms: 0, h: 0, last: t, seen: t, first: day, days: 0, day: null, slips: [], lastQ: q });
    s.acc += (1 - (1 - 0.22 * weight) ** n) * (q - s.acc);
    s.n += n * weight; s.right += right;
    if (ms) s.ms = s.ms ? s.ms + 0.3 * (ms - s.ms) : ms;
    if (s.day !== day) { s.days++; s.day = day; }
    if (wrong) { const x = s.slips.at(-1); if (x?.[0] === day) x[1] += wrong; else s.slips = [...s.slips.slice(-4), [day, wrong]]; }
    const gone = Math.max(0, (t - s.last) / DAY);
    if (q >= 0.8) {
      const pace = s.ms > 7000 ? 0.5 : s.ms > 4000 ? 0.8 : 1;
      s.h = s.h ? Math.min(H_MAX, s.h * (1 + 1.6 * pace * (gentle ? 0.5 : 1) * Math.min(1.5, gone / s.h))) : 1;
    } else if (!gentle) s.h = q < 0.5 ? Math.max(H_MIN, Math.min(1, s.h * 0.35)) : Math.max(H_MIN, Math.min(3, s.h * 0.6));
    // Playing a note in a song only counts as a review when it went well.
    if (!gentle || q >= 0.8) { s.last = Math.max(s.last, t); s.lastQ = q; }
    s.seen = Math.max(s.seen, t);
  }

  apply(e, now) {
    const t = Math.min(e.t, now), { day } = e;
    const reads = (items, weight = 1) => {
      const by = new Map();
      for (const [m, c, ok, ms] of items) { const k = pairKey(m, c), x = by.get(k) ?? [0, 0, 0, 0]; x[ok ? 0 : 1]++; if (ok && ms) { x[2] += Math.min(ms, 20000); x[3]++; } by.set(k, x); }
      for (const [k, [a, b, ms, c]] of by) { this.meet(k, day); this.update('n:' + k, a, b, t, day, { ms: c ? ms / c : 0, weight }); }
    };
    switch (e.type) {
      case 'notes': reads(e.items); break;
      case 'reading-test':
        // Notes that were never taught are part of the test, not a weakness.
        reads(e.items.filter(i => this.met.has(pairKey(i[0], i[1])))); this.reading.push({ date: day, level: e.level, t: e.t }); break;
      case 'lesson': {
        const l = this.lessons.get(e.lessonId) ?? { times: 0, done: null };
        l.times++; l.last = day;
        if (e.completed) { l.done ??= day; for (const k of this.catalog.lessonPairs.get(e.lessonId) ?? []) this.meet(k, day); }
        this.lessons.set(e.lessonId, l);
        reads(e.items); break;
      }
      case 'ear': { const x = this.ears.get(e.exerciseId) ?? { times: 0, right: 0, total: 0 }; x.times++; x.right += e.correct; x.total += e.total; x.last = t; this.ears.set(e.exerciseId, x); break; }
      case 'warmup': { const x = this.warmups.get(e.warmupId) ?? { times: 0 }; x.times++; x.last = t; this.warmups.set(e.warmupId, x); this.digest(e, t); break; }
      case 'song': this.song(e, t); this.digest(e, t); break;
    }
  }

  meet(pair, day) { if (!this.met.has(pair)) this.met.set(pair, day); }

  digest(e, t) {
    if (!e.digest || e.mode === 'practice') return;
    for (const g in group) for (const [k, [a, b]] of Object.entries(e.digest[g])) {
      if (k === 'early' || k === 'late') { const c = this.map.get(k) ?? { n: 0 }; c.n = c.n * 0.8 + a; this.map.set(k, c); continue; }
      // A note that only turned up in a song is remembered, but joins the reading rounds when its turn comes.
      this.update(`${g}:${k}`, a, b, t, e.day, { weight: 0.4, gentle: g === 'n' });
    }
  }

  song(e, t) {
    if (e.tried === 0) return;                                                               // the song ran, nobody played
    const key = `${e.songId}/${e.versionId}`;
    let s = this.songs.get(key);
    if (!s) this.songs.set(key, s = { songId: e.songId, versionId: e.versionId, plays: 0, days: new Set(), hands: {}, bars: new Map(), scores: [], played: 0, last: 0, first: e.day });
    if (counts(e)) s.played++;
    s.plays++; s.days.add(e.day); s.last = Math.max(s.last, t); s.lastDay = e.day;
    if (e.mode === 'practice' || e.score === undefined) return;
    for (const [bar, score] of e.digest?.bars ?? []) { const b = s.bars.get(bar) ?? []; b.push(score); if (b.length > 3) b.shift(); s.bars.set(bar, b); }
    if (e.heard !== undefined && e.heard < 80) return;                                   // too little was heard to judge the piece
    if (e.partial || !counts(e)) return;
    const h = s.hands[e.hands] ??= { best: 0, bestFull: 0, plays: 0 };
    h.plays++; h.last = e.score; h.tempoPct = e.tempoPct; h.best = Math.max(h.best, e.score);
    if (e.tempoPct >= 85) h.bestFull = Math.max(h.bestFull, e.score);
    s.scores.push({ id: e.id, date: e.day, t: e.t, score: Math.round(e.score), stars: e.stars ?? 0, versionId: e.versionId, hands: e.hands, tempoPct: e.tempoPct, pitch: e.pitch, timing: e.timing });
    this.update('song:' + e.songId, e.score >= 75 ? 1 : 0, e.score >= 75 ? 0 : 1, t, e.day);
  }

  // ---- questions the planner and the texts ask ----
  get(key) { return this.map.get(key); }
  retention(s, now) { return s.h ? 0.9 ** (Math.max(0, now - s.last) / DAY / s.h) : 0.5; }
  /** 0-1: how safely this is known today. */
  mastery(key, now) {
    const s = this.map.get(key);
    if (!s?.n) return 0;
    const pace = s.ms ? Math.max(0.7, Math.min(1, 1 - (s.ms - 2500) / 15000)) : 1;
    return Math.max(0, Math.min(1, s.acc ** 1.5 * this.retention(s, now) * (0.45 + 0.55 * Math.min(1, s.h / 12)) * pace * Math.min(1, s.n / 6)));
  }
  overdue(key, now) { const s = this.map.get(key); return s ? (now - s.last) / DAY + 0.4 - s.h : 0; }
  due(key, now) { return this.overdue(key, now) >= 0; }
  /** Right most of the time, on more than one day. */
  steady(key) { const s = this.map.get(key); return !!s && s.n >= 5 && s.acc >= 0.8 && s.days >= 2; }
  weak(key) { const s = this.map.get(key); return !!s && s.n >= 3 && s.acc < 0.75; }
  pairs() { return [...this.met.keys()]; }
  /** Every note with any practice behind it, taught or picked up in songs. */
  played() { return [...new Set([...this.met.keys(), ...[...this.map.keys()].filter(k => k.startsWith('n:')).map(k => k.slice(2))])]; }
  shaky() { return this.pairs().filter(k => !this.steady('n:' + k)); }
  lessonDone(id) { return !!this.lessons.get(id)?.done; }
  openLesson() { return this.catalog.lessons.find(l => !this.lessonDone(l.id)) ?? null; }
  /** Bars whose latest results stay under 70, worst first. */
  weakBars(songId, versionId) {
    const s = this.songs.get(`${songId}/${versionId}`);
    return [...s?.bars ?? []].map(([bar, x]) => ({ bar, score: Math.round((x.at(-1) * 2 + (x.at(-2) ?? x.at(-1))) / 3) })).filter(x => x.score < 70).sort((a, b) => a.score - b.score || a.bar - b.bar);
  }
  /** Best score with all the hands the version has, near full tempo. */
  bestScore(songId, versionId) {
    const s = this.songs.get(`${songId}/${versionId}`), v = this.catalog.version(this.catalog.song.get(songId), versionId);
    if (!s) return 0;
    const all = v ? v.hands.slice().sort().reverse().join('') : 'RL';
    return Math.max(s.hands[all]?.bestFull ?? 0, all !== 'RL' ? s.hands.RL?.bestFull ?? 0 : 0);
  }
  known(songId, versionId) { return this.bestScore(songId, versionId) >= 80; }
  /** How hard a new song may be: one step above what already goes well, never above the path. */
  songLevel() {
    const own = [...this.songs.values()].filter(s => this.known(s.songId, s.versionId)).map(s => this.catalog.version(this.catalog.song.get(s.songId), s.versionId)?.level ?? 1);
    return Math.min(this.level(), 1 + Math.max(0, ...own));
  }
  level() {
    const total = this.catalog.lessons.length, done = [...this.lessons.values()].filter(l => l.done).length;
    let level = 1 + (total ? Math.floor(5 * done / total) : 0);
    const count = {};
    for (const s of this.songs.values()) { const v = this.catalog.version(this.catalog.song.get(s.songId), s.versionId); if (v && this.known(s.songId, s.versionId)) count[v.level] = (count[v.level] ?? 0) + 1; }
    for (const [l, c] of Object.entries(count)) level = Math.max(level, Number(l) + (c >= 3 ? 1 : 0));
    return Math.min(6, level);
  }
}
