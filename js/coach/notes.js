// Which notes to read next, and the reading test.
import { seeded } from './time.js';
import { pairKey, pairOf } from './catalog.js';

const LEARNING_MAX = 3, NEW_PER_DAY = 2;

/** Notes the learner may be asked: what has been met, or the first notes of the course. */
export function pool(skills, clef) {
  const fits = k => !clef || pairOf(k).clef === clef;
  const met = skills.pairs().filter(fits);
  return met.length ? met : skills.catalog.order.filter(fits).slice(0, 3);
}

/** The next note to introduce, or null while earlier ones still need work. */
export function nextNew(skills, day, clef) {
  const met = skills.pairs();
  if (!met.length || skills.shaky().length >= LEARNING_MAX) return null;
  if ([...skills.met.values()].filter(d => d === day).length >= NEW_PER_DAY) return null;
  return skills.catalog.order.find(k => !skills.met.has(k) && (!clef || pairOf(k).clef === clef)) ?? null;
}

export function pickNotes(skills, { count = 20, clef, focus, now, day, salt = '' } = {}) {
  count = Math.max(1, Math.min(200, Math.round(count) || 20));
  const rnd = seeded(`${day}|${salt}|${clef ?? ''}`), key = k => 'n:' + k;
  let all = pool(skills, clef);
  const wanted = (focus ?? []).map(f => pairKey(f.midi, f.clef)).filter(k => !clef || pairOf(k).clef === clef);
  all = [...new Set([...all, ...wanted])];
  const fresh = wanted.length ? null : nextNew(skills, day, clef);
  if (fresh) all.push(fresh);
  const need = k => {
    const s = skills.get(key(k));
    if (!s) return 2.2;
    return (s.lastQ < 0.8 ? 3.5 : 0) + (skills.due(key(k), now) ? 1.5 : 0) + 2 * (1 - skills.mastery(key(k), now)) + (skills.weak(key(k)) ? 1 : 0);
  };
  const ranked = all.map(k => ({ k, w: need(k) + (wanted.includes(k) ? 1.5 : 0) + rnd() * 0.3 })).sort((a, b) => b.w - a.w);
  const size = Math.min(all.length, Math.max(3, Math.ceil(count / 2.5)));
  // A few well-known notes always come along: they keep fresh and give the eye something to compare with.
  const extra = size >= 5 ? Math.floor(size * 0.25) : 0, chosen = ranked.slice(0, size - extra);
  if (fresh && !chosen.some(x => x.k === fresh)) chosen[chosen.length - 1] = ranked.find(x => x.k === fresh);
  const rest = ranked.filter(x => !chosen.includes(x)).sort((a, b) => (skills.get(key(a.k))?.last ?? 0) - (skills.get(key(b.k))?.last ?? 0));
  chosen.push(...rest.slice(0, extra));

  const out = [], given = new Map(chosen.map(x => [x.k, 0]));
  while (out.length < count) {
    const last = out.at(-1), options = chosen.filter(x => chosen.length < 2 || x.k !== last);
    // The note that is furthest behind its share comes next, with a little chance so no pattern can be learned.
    options.sort((a, b) => (given.get(a.k) + 0.5) / (a.w + 0.7) - (given.get(b.k) + 0.5) / (b.w + 0.7));
    const pick = options[Math.min(options.length - 1, Math.floor(rnd() * Math.min(2, options.length)))];
    given.set(pick.k, given.get(pick.k) + 1); out.push(pick.k);
  }
  return out.map(pairOf);
}

// ---- reading test ----
// Every note has a fixed difficulty from 0 to 100, so the level means the same thing in every test.
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const steps = m => WHITE.indexOf(m % 12) + 7 * Math.floor(m / 12);
export const TEST_ITEMS = [];
for (const clef of ['treble', 'bass']) for (let m = 36; m <= 96; m++) {
  const white = WHITE.includes(m % 12), base = white ? m : m - 1, home = steps(60), d = steps(base) - home;
  const away = clef === 'treble' ? d : -d;                                                 // steps away from middle Do
  if (away < 0 || away > 17) continue;
  const at = (clef === 'treble' ? 3 : 14) + away * 4.6 + (white ? 0 : 14);
  if (at <= 100) TEST_ITEMS.push({ midi: m, clef, at: Math.min(99, at) });
}
const QUESTIONS = 24, SECONDS = 120, LAPSE = 0.1, WIDTH = 5;
const GRID = Array.from({ length: 101 }, (_, i) => i);

const WARM = 4;
/** What the first questions may ask: notes that were taught, or the first ones above middle Do. Easy ones first. */
function opening(known) {
  const met = TEST_ITEMS.filter(i => known.has(pairKey(i.midi, i.clef))).sort((a, b) => a.at - b.at);
  return met.length ? met : TEST_ITEMS.filter(i => i.clef === 'treble' && [60, 62, 64].includes(i.midi));
}

/**
 * Adaptive test: each answer moves the estimate, one slip hardly does.
 * known: Set of taught notes. The test opens with these and then climbs; a clef that was never taught comes only after the start went well.
 */
export function readingTest({ clock, start = 20, seed = '', known = new Set(), onFinish }) {
  const rnd = seeded('test' + seed), begun = clock();
  let belief = GRID.map(() => 1), current = null, finished = null;
  const asked = [], answers = [], first = opening(known), clefs = new Set(first.map(i => i.clef));
  const mean = () => { const sum = belief.reduce((a, b) => a + b, 0); return belief.reduce((a, b, i) => a + b * i, 0) / sum; };
  return {
    next() {
      if (finished || answers.length >= QUESTIONS || clock() - begun > SECONDS * 1000) return null;
      if (current) return current;
      // Early questions climb from an easy start; later ones stay close to the estimate.
      const k = answers.length, est = k < 3 ? Math.min(start + k * 8, mean() + 10) : mean() + (rnd() - 0.5) * 12;
      const recent = asked.slice(k < WARM ? -Math.min(4, first.length - 1) || Infinity : -4), good = answers.filter(a => a[2]).length;
      const from = k < WARM ? first : k < 2 * WARM || good < answers.length * 0.6 ? TEST_ITEMS.filter(i => clefs.has(i.clef)) : TEST_ITEMS;
      const options = from.filter(i => !recent.includes(i)).sort((a, b) => Math.abs(a.at - est) - Math.abs(b.at - est)).slice(0, 4);
      const item = options[Math.floor(rnd() * options.length)];
      asked.push(item);
      return current = { midi: item.midi, clef: item.clef, number: k + 1, of: QUESTIONS, secondsLeft: Math.max(0, Math.round(SECONDS - (clock() - begun) / 1000)) };
    },
    answer({ correct, ms = 0 } = {}) {
      if (!current || finished) return;
      const item = asked.at(-1);
      current = null;
      if (correct !== true && correct !== false) { asked.pop(); return; }                    // not heard clearly: ask something else
      // Right but slow is worth a little less than right and quick.
      const at = item.at + (correct && ms > 5000 ? -Math.min(12, (ms - 5000) / 500) : 0);
      belief = belief.map((b, level) => { const p = 0.03 + (0.97 - LAPSE) / (1 + Math.exp((at - level) / WIDTH)); return b * (correct ? p : 1 - p); });
      const top = Math.max(...belief); belief = belief.map(b => b / top);
      answers.push([item.midi, item.clef === 'bass' ? 'b' : 't', correct ? 1 : 0, Math.round(ms)]);
    },
    finish() { return finished ??= answers.length < 8 ? { level: null, change: null, enough: false } : onFinish(Math.round(answers.some(a => a[2]) ? mean() : 0), answers); }
  };
}
