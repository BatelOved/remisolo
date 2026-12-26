// Minutes per day, streak and points, all derived from the log.
import { MIN, addDays, diffDays, dayAt } from './time.js';

export const STREAK_MIN = 15, MISSED_DAY_COST = 50;

export class Calendar {
  constructor() { this.days = new Map(); this.covered = new Map(); this.letgo = new Set(); this.bonuses = new Map(); this.total = null; }

  apply(e) {
    if (e.type === 'active') {
      let d = this.days.get(e.day);
      if (!d) this.days.set(e.day, d = { sessions: new Map(), ms: null });
      d.sessions.set(e.id, e); d.ms = null; this.total = null;
    } else if (e.type === 'cover') this.covered.set(e.day, e.cost);
    else if (e.type === 'letgo') this.letgo.add(e.upTo);
    else if (e.type === 'bonus') this.bonuses.set(e.id, e);
  }

  /** Active milliseconds of a day. The same minutes seen by two open tabs count once. */
  ms(day) {
    const d = this.days.get(day);
    if (!d) return 0;
    if (d.ms !== null) return d.ms;
    let total = 0;
    const list = [...d.sessions.values()].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)), tabs = new Set(list.map(e => e.tab));
    if (tabs.size === 1) total = list.reduce((a, e) => a + e.ms, 0);
    else {
      const taken = [];                                                                   // [start, end, tab]
      for (const e of list) for (const [s, x] of e.segs) {
        const clash = taken.filter(k => k[2] !== e.tab && k[0] < x && k[1] > s).sort((a, b) => a[0] - b[0]);
        let at = s, free = 0;
        for (const [a, b] of clash) { if (a > at) free += Math.min(a, x) - at; at = Math.max(at, Math.min(b, x)); }
        total += free + Math.max(0, x - at);
        taken.push([s, x, e.tab]);
      }
    }
    return d.ms = Math.min(total, 24 * 60 * MIN);
  }
  minutes(day) { return Math.floor(this.ms(day) / MIN); }
  practised(day) { return this.ms(day) >= STREAK_MIN * MIN; }
  practisedDays(upTo = '9999') { return [...this.days.keys()].filter(d => d <= upTo && this.practised(d)).sort(); }

  edge(day, last) {
    const all = [...this.days.get(day).sessions.values()];
    return all.reduce((a, e) => (last ? e.segs.at(-1)?.[1] > a.at : e.t < a.at) ? { at: last ? e.segs.at(-1)[1] : e.t, off: e.off } : a, { at: last ? -Infinity : Infinity, off: 0 });
  }
  /** Uncovered days strictly between two days. `when()` gives the moment and time zone of the later one. */
  missedBetween(from, toDay, when) {
    let n = diffDays(from, toDay) - 1;
    if (n <= 0) return [];
    // After a long flight the calendar can jump over a day that never happened for the traveller.
    const a = this.edge(from, true), to = when();
    if (Math.abs(to.off - a.off) >= 180) n = Math.min(n, Math.max(0, diffDays(from, dayAt(to.at, a.off)) - 1));
    const out = [];
    for (let i = 1; i <= n; i++) { const d = addDays(from, i); if (!this.covered.has(d)) out.push(d); }
    return out;
  }

  /** now: {day, at, off}. Only practised days add to the number; covered days bridge a gap. */
  streak(now) {
    const list = this.practisedDays(now.day);
    let run = 0, best = 0, before = 0, gap = null;
    list.forEach((d, i) => {
      const missed = i ? this.missedBetween(list[i - 1], d, () => this.edge(d, false)) : [];
      if (missed.length) { before = run; gap = { missed, returned: d }; run = 0; }
      best = Math.max(best, ++run);
    });
    const last = list.at(-1), done = last === now.day;
    if (last && !done) {
      const missed = this.missedBetween(last, now.day, () => now);
      if (missed.length) { before = run; gap = { missed, returned: now.day }; run = 0; }
    }
    const open = gap && gap.returned === now.day && !gap.missed.some(d => this.letgo.has(d));
    return { current: run, best, done, rescue: open ? { days: gap.missed, streak: before } : null };
  }

  points() {
    if (this.total == null) this.total = [...this.days.keys()].reduce((a, d) => a + this.ms(d), 0);
    const minutes = Math.floor(this.total / MIN), bonus = [...this.bonuses.values()].reduce((a, b) => a + b.points, 0);
    // A covered day that turns out to have been practised (found in a backup) costs nothing.
    const spent = [...this.covered].reduce((a, [d, cost]) => a + (this.practised(d) ? 0 : cost), 0);
    return { earned: minutes + bonus, bonus, spent, balance: minutes + bonus - spent, minutes };
  }
}
