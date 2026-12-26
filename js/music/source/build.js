// Small helpers for writing songs: left-hand patterns from chord names, transposing, and fingering.
// Everything returns plain notation text (see js/core/notation.js).
import { midiOf, parseHand } from '../../core/notation.js';

const LETTERS = 'CDEFGAB';

/** Join parts of music with bar lines. */
export const seq = (...parts) => parts.join(' | ');
/** Repeat a passage n times. */
export const rep = (part, n) => Array(n).fill(part).join(' | ');

/** Move every note by whole letters and semitones, e.g. shift(text, -3, -5) turns C major into G major below. */
export function shift(text, letters, semitones) {
  return text.replace(/([A-G])([#b]?)(-?\d)/g, (_, l, a, o) => {
    const deg = LETTERS.indexOf(l) + 7 * Number(o) + letters;
    const nl = LETTERS[((deg % 7) + 7) % 7], no = Math.floor(deg / 7);
    const diff = midiOf(l + a + o) + semitones - midiOf(nl + no);
    if (Math.abs(diff) > 1) throw new Error(`Cannot spell ${l}${a}${o} moved by ${semitones}`);
    return nl + (diff === 1 ? '#' : diff === -1 ? 'b' : '') + no;
  });
}
/** Whole octaves up or down. */
export const octave = (text, n) => shift(text, 7 * n, 12 * n);

// Close positions that keep the left hand in one place: [notes low to high].
const CLOSE = {
  C: 'C3 E3 G3', C7: 'C3 E3 Bb3', Cm: 'C3 Eb3 G3', G: 'B2 D3 G3', G7: 'B2 F3 G3', Gm: 'Bb2 D3 G3',
  F: 'C3 F3 A3', Fm: 'C3 F3 Ab3', Am: 'C3 E3 A3', A: 'C#3 E3 A3', A7: 'C#3 G3 A3', Dm: 'D3 F3 A3', D: 'D3 F#3 A3', D7: 'C3 F#3 A3',
  Em: 'B2 E3 G3', E: 'B2 E3 G#3', E7: 'B2 D3 G#3', Bb: 'Bb2 D3 F3', Bm: 'B2 D3 F#3', B7: 'A2 D#3 F#3', 'F#m': 'C#3 F#3 A3'
};
// Root positions: [root, third, fifth, octave].
const ROOT = {
  C: 'C3 E3 G3 C4', C7: 'C3 E3 G3 Bb3', Cm: 'C3 Eb3 G3 C4', G: 'G2 B2 D3 G3', G7: 'G2 B2 D3 F3', Gm: 'G2 Bb2 D3 G3',
  F: 'F2 A2 C3 F3', Fm: 'F2 Ab2 C3 F3', Am: 'A2 C3 E3 A3', A: 'A2 C#3 E3 A3', A7: 'A2 C#3 E3 G3', Dm: 'D3 F3 A3 D4', D: 'D3 F#3 A3 D4', D7: 'D3 F#3 A3 C4',
  Em: 'E2 G2 B2 E3', E: 'E2 G#2 B2 E3', E7: 'E2 G#2 B2 D3', Bb: 'Bb2 D3 F3 Bb3', Bm: 'B2 D3 F#3 B3', B7: 'B2 D#3 F#3 A3', 'F#m': 'F#2 A2 C#3 F#3'
};
const pick = (table, c) => { const t = table[c]; if (!t) throw new Error(`No shape for chord ${c}`); return t.split(' '); };
const LEN = { 4: 'w', 3: 'h.', 2: 'h', 1.5: 'q.', 1: 'q', 0.5: 'e' };
export const len = q => { const l = LEN[q]; if (!l) throw new Error(`No length for ${q}`); return l; };

// Each pattern fills `d` quarter notes with one chord.
const PATTERNS = {
  bass: (c, d) => `${pick(ROOT, c)[0]}${len(d)}`,
  high: (c, d) => `${pick(ROOT, c)[0].replace('2', '3')}${len(d)}`,
  fifth: (c, d) => { const r = pick(ROOT, c); return `[${r[0]} ${r[2]}]${len(d)}`; },
  block: (c, d) => `[${pick(CLOSE, c).join(' ')}]${len(d)}`,
  beats: (c, d) => Array(d).fill(`[${pick(CLOSE, c).join(' ')}]q`).join(' '),
  rocking: (c, d) => { const r = pick(ROOT, c); return Array.from({ length: d }, (_, i) => r[i % 2 ? 2 : 0] + 'q').join(' '); },
  broken: (c, d) => { const p = pick(CLOSE, c), o = [0, 1, 2, 1]; return Array.from({ length: d }, (_, i) => p[o[i % 4]] + 'q').join(' '); },
  alberti: (c, d) => { const p = pick(CLOSE, c), o = [0, 2, 1, 2]; return Array.from({ length: d * 2 }, (_, i) => p[o[i % 4]] + 'e').join(' '); },
  waltz: (c, d) => { const p = pick(ROOT, c); const up = midiOf(p[0]) < 45 ? `[${p[2]} ${p[3]}]` : `[${p[1]} ${p[2]}]`; return d === 3 ? `${p[0]}q ${up}q ${up}q` : d === 2 ? `${p[0]}q ${up}q` : `${p[0]}${len(d)}`; },
  march: (c, d) => { const p = pick(ROOT, c); const up = midiOf(p[0]) < 45 ? `[${p[2]} ${p[3]}]` : `[${p[1]} ${p[2]}]`; return Array.from({ length: d }, (_, i) => (i % 2 ? up : i % 4 ? p[2] : p[0]) + 'q').join(' '); },
  // Rolling eighths: root, fifth, octave and back.
  rolling: (c, d) => { const p = pick(ROOT, c), o = d === 3 ? [0, 2, 3, 2, 3, 2] : [0, 2, 3, 2]; return Array.from({ length: d * 2 }, (_, i) => p[o[i % o.length]] + 'e').join(' '); },
  // 6/8: a rising and falling wave.
  jig: (c, d) => { const p = pick(ROOT, c); return Array.from({ length: d * 2 }, (_, i) => p[(d === 3 ? [0, 2, 3, 2, 1, 2] : [0, 1, 2])[i % (d * 2)]] + 'e').join(' '); },
  sway: (c, d) => { const p = pick(ROOT, c); return Array.from({ length: d / 1.5 }, () => `${p[0]}q ${p[2]}e`).join(' '); }
};

/** Left hand from a chord string. N means silence. barLen in quarter notes, pickup in quarter notes. */
export function hand(style, chords, barLen = 4, pickup = 0) {
  return chords.split('|').map((bar, i) => {
    const cs = bar.trim().split(/\s+/), total = i === 0 && pickup ? pickup : barLen;
    if (cs.every(c => c === 'N')) return rests(total);
    if (cs.length > 1 && cs.every(c => c === cs[0])) cs.length = 1;
    const runs = [], each = total / cs.length;           // C G G G in a bar of four: one beat of C, then three of G
    for (const c of cs) if (cs.length === 4 && runs.at(-1)?.c === c) runs.at(-1).d += each; else runs.push({ c, d: each });
    return runs.map(({ c, d }) => c === 'N' ? rests(d) : PATTERNS[style](c, d)).join(' ');
  }).join(' | ');
}
/** Rests that fill q quarter notes. */
export function rests(q) {
  const out = [];
  for (const [n, l] of [[4, 'w'], [3, 'h.'], [2, 'h'], [1.5, 'q.'], [1, 'q'], [0.75, 'e.'], [0.5, 'e'], [0.25, 's']]) while (q >= n - 1e-9) { out.push('R' + l); q -= n; }
  return out.join(' ');
}

const ROOTS = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], dim7: [0, 3, 6, 9], sus4: [0, 5, 7] };
/** Pitch classes of a chord name such as F#m7 or C/G; N gives an empty list. */
export function chordTones(name) {
  if (name === 'N') return [];
  const m = /^([A-G][#b]?)(maj7|m7|dim7|dim|sus4|m|7)?(?:\/([A-G][#b]?))?$/.exec(name);
  if (!m) throw new Error(`Unknown chord ${name}`);
  const t = QUALITY[m[2] ?? ''].map(x => (x + ROOTS[m[1]]) % 12);
  if (m[3] && !t.includes(ROOTS[m[3]])) t.push(ROOTS[m[3]]);
  return t;
}
/** Splits a chord string into bars: [[{name, at, dur}]], times in quarter notes from bar 1. */
export function chordBars(chords, barLen, pickup = 0) {
  let at = 0;
  return chords.split('|').map((b, i) => {
    const cs = b.trim().split(/\s+/), total = i === 0 && pickup ? pickup : barLen;
    const bar = cs.map((name, k) => ({ name, at: at + k * total / cs.length, dur: total / cs.length }));
    at += total; return bar;
  });
}

const SPELL = { sharp: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], flat: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] };
/** Adds one chord note below the longer melody notes. floor: lowest key allowed. */
export function harmonise(text, chords, { time = [4, 4], pickup = 0, floor = 60, minDur = 1, flats = false } = {}) {
  const beat = 4 / time[1], barLen = time[0] * beat;
  const { events } = parseHand(text, 'R', time, pickup);
  const all = chordBars(chords, barLen, pickup * beat).flat();
  let i = 0;
  return text.replace(/\[[^\]]*\]\S*|\S+/g, tok => {
    if (tok === '|') return tok;
    if (tok[0] === '<') return tok;                     // a clef change is not an event
    const e = events[i++];
    if (e.midis.length !== 1 || e.dur < minDur || e.tie || e.tiedFrom) return tok;
    const c = [...all].reverse().find(x => x.at <= e.start + 1e-6), tones = chordTones(c.name), top = e.midis[0];
    if (!tones.includes(top % 12)) return tok;
    for (let m = top - 3; m >= Math.max(floor, top - 9); m--) if (tones.includes(m % 12)) {
      const n = SPELL[flats ? 'flat' : 'sharp'][m % 12] + (Math.floor(m / 12) - 1);
      return tok.replace(e.names[0], `[${n} ${e.names[0]}]`);
    }
    return tok;
  });
}

// ---- Fingering ----------------------------------------------------------------------------
// Comfortable [min, max] and furthest reach in semitones between two fingers of one hand.
const REACH = { 12: [1, 5, 8], 13: [3, 8, 10], 14: [4, 10, 12], 15: [6, 12, 13], 23: [1, 3, 5], 24: [2, 5, 7], 25: [4, 8, 10], 34: [1, 3, 4], 35: [2, 5, 7], 45: [1, 3, 5] };
const BLACK = new Set([1, 3, 6, 8, 10]);
const degree = n => LETTERS.indexOf(n[0]) + 7 * Number(n.at(-1));
export const reach = (a, b) => REACH[Math.min(a, b) * 10 + Math.max(a, b)];

function pairCost(f, g, d, dd) {            // d semitones, dd letter steps; both positive when moving towards finger 5
  if (f === g) return d === 0 ? 0 : 6 + Math.min(Math.abs(d), 12) * 0.25;
  if (d === 0) return 9;                         // a repeated key keeps its finger unless the hand really has to move
  if ((g > f) === (d > 0)) {
    const [lo, hi, max] = reach(f, g), a = Math.abs(d);
    const mismatch = Math.abs(Math.abs(dd) - Math.abs(g - f));
    return mismatch * 0.8 + (a < lo ? 1.5 * (lo - a) : 0) + (a > hi ? 2 * (a - hi) : 0) + (a > max ? 6 : 0);
  }
  const lowF = Math.min(f, g), thumbMoves = (g === 1 && d > 0) || (f === 1 && d < 0);
  if (lowF === 1 && thumbMoves && Math.abs(d) <= 5) return 3.2 + (Math.max(f, g) === 5 ? 5 : Math.max(f, g) === 2 ? 0.8 : 0) + Math.max(0, Math.abs(d) - 2) * 0.8;
  return 9 + Math.min(Math.abs(d), 12) * 0.25;
}
const sets = n => { const out = []; const go = (s, from) => { if (s.length === n) return out.push(s); for (let f = from; f <= 5; f++) go([...s, f], f + 1); }; go([], 1); return out; };
const SETS = { 1: sets(1), 2: sets(2), 3: sets(3), 4: sets(4) };

// One fixed fingering for each everyday left-hand chord, so a shape always feels the same.
export const LEFT_CHORDS = {
  'C3 E3 G3': [5, 3, 1], 'C3 E3 Bb3': [5, 3, 1], 'C3 F3 A3': [5, 2, 1], 'B2 F3 G3': [5, 2, 1], 'B2 D3 G3': [5, 3, 1],
  'C3 F3': [2, 1], 'E3 G3': [3, 1], 'D3 F3': [3, 1], 'D3 G3': [2, 1]
};

/** Chooses fingers for one hand. Existing ^ marks are kept. Returns one array of fingers (low to high note) per event. */
export function chooseFingers(events, handName) {
  if (handName !== 'L') return solve(events, handName, {});
  // The left hand accompanies: the same chord gets the same fingers from beginning to end.
  const count = {}, first = solve(events, handName, LEFT_CHORDS), pins = { ...LEFT_CHORDS };
  for (const e of events) if (e.midis.length > 1 && first.has(e.id)) { const c = count[e.names.join(' ')] ??= {}, k = first.get(e.id).join(''); c[k] = (c[k] ?? 0) + e.dur; }
  for (const [chord, c] of Object.entries(count)) pins[chord] ??= Object.entries(c).sort((a, b) => b[1] - a[1])[0][0].split('').map(Number);
  return solve(events, handName, pins);
}
function solve(events, handName, pins) {
  const dir = handName === 'R' ? 1 : -1, strikes = events.filter(e => !e.rest && !e.tiedFrom);
  let prev = null;
  for (const e of strikes) {
    // order keys from thumb side to little-finger side
    const idx = e.midis.map((_, i) => i).sort((a, b) => dir * (e.midis[a] - e.midis[b]));
    const m = idx.map(i => e.midis[i]), dg = idx.map(i => degree(e.names[i]));
    const given = e.fingers.length ? e.fingers : pins[e.names.join(' ')], fixed = given ? idx.map(i => given[i]) : null;
    const options = fixed ? [fixed] : SETS[m.length];
    const cur = options.map(fs => {
      let c = 0;
      fs.forEach((f, i) => { if (BLACK.has(m[i] % 12)) c += f === 1 ? 1.6 : f === 5 ? 0.5 : 0; c += f === 4 ? 0.25 : f === 5 ? 0.2 : f === 3 && m.length === 3 ? -0.1 : 0; });
      for (let i = 1; i < fs.length; i++) { const [lo, hi, max] = reach(fs[i - 1], fs[i]), d = Math.abs(m[i] - m[i - 1]); c += d < lo ? 2 * (lo - d) : d > max ? 8 : d > hi ? 1.5 * (d - hi) : 0; c += 0.4 * Math.abs(Math.abs(dg[i] - dg[i - 1]) - (fs[i] - fs[i - 1])); }
      if (fs.length > 1) { const d = Math.abs(m.at(-1) - m[0]), [lo, hi, max] = reach(fs[0], fs.at(-1)); c += d > max ? 10 : d > hi ? 2 * (d - hi) : d < lo ? lo - d : 0; }
      return { fs, c, back: null };
    });
    if (prev) {
      const gap = e.start - prev.e.start - prev.e.dur, slow = prev.e.dur >= 2 ? 0.7 : 1, ease = gap >= 0.99 ? 0.25 : gap >= 0.45 ? 0.5 : slow, same = m.length > 1 && String(m) === String(prev.m);
      for (const o of cur) {
        let best = Infinity, from = null;
        for (const p of prev.cur) {
          let t = 0, n = 0;
          if (same && gap < 0.45 && String(p.fs) !== String(o.fs)) t += 1000;   // never change fingers on a repeated chord
          for (let i = 0; i < m.length; i++) for (let k = 0; k < prev.m.length; k++) {
            if (m.length > 1 && prev.m.length > 1 && i !== k && !(i === m.length - 1 && k === prev.m.length - 1)) continue;
            t += pairCost(p.fs[k], o.fs[i], dir * (m[i] - prev.m[k]), dir * (dg[i] - prev.dg[k])); n++;
          }
          const total = p.c + ease * t / Math.max(1, n);
          if (total < best) { best = total; from = p; }
        }
        o.c += best; o.back = from;
      }
    }
    prev = { e, m, dg, idx, cur, before: prev };
  }
  const result = new Map();
  let node = prev && prev.cur.reduce((a, b) => b.c < a.c ? b : a);
  for (let p = prev; p; p = p.before) {
    const fs = []; p.idx.forEach((orig, i) => { fs[orig] = node.fs[i]; });
    result.set(p.e.id, fs); node = node.back;
  }
  return new Map([...result].reverse());
}

/** Writes fingers into the text. all: on every note; otherwise at starts, after rests and where the hand moves. */
export function addFingers(text, handName, { time = [4, 4], pickup = 0, all = true } = {}) {
  const { events } = parseHand(text, handName, time, pickup), chosen = chooseFingers(events, handName);
  let i = 0, before = null, rest = true;
  const dir = handName === 'R' ? 1 : -1, shown = new Set();
  return text.replace(/\[[^\]]*\]\S*|\S+/g, tok => {
    if (tok === '|' || tok[0] === '<') return tok;
    const e = events[i++], fs = chosen.get(e.id);
    if (e.rest) { if (e.dur >= 0.5) rest = true; return tok; }
    if (!fs) return tok;
    let show = all || rest || e.fingers.length > 0;
    if (!show && before) {
      if (fs.length !== before.fs.length) show = true;
      else show = fs.some((f, k) => dir * (degree(e.names[k]) - degree(before.e.names[k])) !== f - before.fs[k]);
    }
    const key = `${e.names}:${fs}`;                     // the same key with the same finger is not marked again and again
    if (!all && !rest && show && shown.has(key) && handName === 'L') show = false;
    if (show) shown.add(key);
    before = { e, fs }; rest = false;
    return show && !e.fingers.length ? `${tok}^${fs.join('')}` : tok;
  });
}

/** Finishes a list of songs: fills in the fingering of every version. */
export function finish(songs) {
  for (const s of songs) for (const v of Object.values(s.versions)) {
    const time = v.time ?? s.time, all = v.fingers ? v.fingers === 'all' : (v.level ?? s.level) <= 2;
    for (const h of ['R', 'L']) if (v[h]) {
      try { v[h] = addFingers(v[h].replace(/\s+/g, ' ').trim(), h, { time, pickup: v.pickup ?? 0, all }); }
      catch (err) { throw new Error(`${s.id}: ${err.message}`); }
    }
  }
  return songs;
}
