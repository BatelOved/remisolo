// Draws sheet music from a parsed version (js/core/notation.js) as one SVG.
// Works in staff spaces (sp, the distance between two staff lines) and writes pixels.
// No DOM here: engrave() returns markup plus the positions the players and cursors need.
import { GLYPHS } from '../../vendor/bravura/glyphs.js';
import { KEY_SIGNATURES, label } from '../core/notation.js';

const LETTERS = 'CDEFGAB';
const SHARP_ORDER = 'FCGDAEB', FLAT_ORDER = 'BEADGCF';
const FINGER = 1.38, CUE = 0.74, HEAD = 1.18, STEM = 0.13, EPS = 1e-6;
const CLEFS = {
  treble: { glyph: 'gClef', line: 3, bottom: 30, sharps: [0, 1.5, -0.5, 1, 2.5, 0.5, 2], flats: [2, 0.5, 2.5, 1, 3, 1.5, 3.5] },
  bass: { glyph: 'fClef', line: 1, bottom: 18, sharps: [1, 2.5, 0.5, 2, 3.5, 1.5, 3], flats: [3, 1.5, 3.5, 2, 4, 2.5, 4.5] },
  perc: { glyph: 'percClef', line: 2, bottom: 30, sharps: [], flats: [] }
};

const split = name => { const m = /^([A-G])(#|b|n)?(-?\d)$/.exec(name); return { l: m[1], acc: m[2] ?? '', o: Number(m[3]) }; };
const diatonic = name => { const p = split(name); return p.o * 7 + LETTERS.indexOf(p.l); };
const f = v => String(Math.round(v * 100) / 100);

/** Bar number as printed: a pickup bar has none. */
export const barNumber = (version, bar) => version.pickup ? bar : bar + 1;
/** Quarter-note position where a bar starts and ends. */
export const barStart = (version, bar) => version.pickup ? (bar === 0 ? 0 : version.pickup + (bar - 1) * version.barLen) : bar * version.barLen;
export const barAt = (version, q) => {
  const b = version.pickup ? (q < version.pickup - EPS ? 0 : 1 + Math.floor((q - version.pickup + EPS) / version.barLen)) : Math.floor((q + EPS) / version.barLen);
  return Math.max(0, Math.min(version.bars - 1, b));
};

function keyMap(key) {
  const n = KEY_SIGNATURES[key] ?? 0, map = {};
  for (const l of n > 0 ? SHARP_ORDER.slice(0, n) : FLAT_ORDER.slice(0, -n)) map[l] = n > 0 ? '#' : 'b';
  return map;
}

/** How long a beam group is, in quarter notes. */
function beamUnit(time) {
  if (time[1] === 8) return time[0] % 3 === 0 ? 1.5 : 0.5 * time[0];
  return 1;
}

function clefFor(events, hand) {
  const m = events.flatMap(e => e.midis);
  if (!m.length) return hand === 'R' ? 'treble' : 'bass';
  const avg = m.reduce((a, b) => a + b, 0) / m.length;
  if (hand === 'R') return avg < 53 ? 'bass' : 'treble';
  return avg > 62 ? 'treble' : 'bass';
}

/** Turns events of one hand into drawable items: accidentals, stems, beams, triplets. */
function prepare(version, hand, opt) {
  const own = version.events.filter(e => e.hand === hand), fixed = opt.rhythm ? 'perc' : opt.clef;
  // The clef most of the part is written in; <treble> and <bass> in the song text change it on the way.
  const usual = fixed ?? clefFor(own.some(e => !e.clef && !e.rest) ? own.filter(e => !e.clef) : [], hand), signature = keyMap(version.key);
  const evs = own.map(e => ({ ...e, clef: fixed ?? e.clef ?? usual }));
  const open = new Map();
  let bar = -1, seen = {}, before = null;
  const byBar = Array.from({ length: version.bars }, () => []);
  for (const e of evs) {
    if (e.bar !== bar) { bar = e.bar; seen = {}; }
    // A new clef stands small in front of its first note, or, for a whole new bar, in front of the bar line.
    if (before && before !== e.clef) e.newClef = byBar[e.bar].length ? 'note' : 'bar';
    before = e.clef; byBar[e.bar].push(e);
    const { bottom } = CLEFS[e.clef], order = e.names.map((n, i) => ({ n, i, d: diatonic(n), midi: e.midis[i] })).sort((a, b) => a.d - b.d || a.midi - b.midi);
    e.heads = order.map(({ n, i, d, midi }) => {
      const p = split(n), key = p.l + p.o, want = p.acc === 'n' ? '' : p.acc;
      const held = e.tiedFrom ? open.get(midi) : null;
      const now = key in seen ? seen[key] : signature[p.l] ?? '';
      let acc = null;
      if (want !== now && !(held && e.bar !== held.bar)) { acc = want === '#' ? 'sharp' : want === 'b' ? 'flat' : 'natural'; seen[key] = want; }
      const id = held ? held.id : `${e.id}.${i}`;
      return { id, i, name: n, midi, d, y: 4 - (d - bottom) / 2, acc, dx: 0, finger: e.fingers[i] ?? null };
    });
    for (const h of e.heads) if (e.tie) open.set(h.midi, { id: h.id, bar: e.bar }); else open.delete(h.midi);
    if (e.heads.length) { e.hi = Math.min(...e.heads.map(h => h.y)); e.lo = Math.max(...e.heads.map(h => h.y)); }
    e.stemmed = !e.rest && e.length !== 'w';
    e.flags = e.length === 'e' ? 1 : e.length === 's' ? 2 : 0;
    e.up = !e.rest && (opt.rhythm || 2 - e.hi < e.lo - 2);
  }
  // A bar that holds only one rest shows a centered whole-bar rest.
  byBar.forEach(list => { if (list.length === 1 && list[0].rest && !(version.pickup && list[0].bar === 0)) list[0].full = true; });
  const clefAt = byBar.map(list => list[0]?.clef ?? usual);

  // Beams
  const unit = beamUnit(version.time);
  const beams = [];
  for (const list of byBar) {
    if (!list.length) continue;
    // In 4/4 four plain eighths share a beam over half a bar.
    const offset = version.pickup && list[0].bar === 0 ? version.barLen - version.pickup : 0;
    const at = e => e.start - barStart(version, e.bar) + offset;
    const plain = version.time[0] === 4 && version.time[1] === 4;
    const halfOk = [0, 1].map(k => {
      const inside = list.filter(e => at(e) >= k * 2 - EPS && at(e) < k * 2 + 2 - EPS);
      return plain && inside.length === 4 && inside.every(e => !e.rest && e.length === 'e' && !e.triplet && !e.dotted);
    });
    let group = [], key = null;
    const flush = () => { if (group.length > 1) beams.push(group); group = []; };
    for (const e of list) {
      const p = at(e), half = Math.floor((p + EPS) / 2);
      const k = halfOk[half] ? `h${half}` : `u${Math.floor((p + EPS) / unit)}`;
      if (!e.flags || e.rest) { flush(); key = null; continue; }
      if (k !== key) flush();
      key = k; group.push(e);
    }
    flush();
  }
  for (const g of beams) {
    const hi = Math.min(...g.map(e => e.hi)), lo = Math.max(...g.map(e => e.lo));
    const up = opt.rhythm || 2 - hi < lo - 2;
    for (const e of g) { e.up = up; e.beam = g; }
  }
  for (const e of evs) {
    if (e.rest) continue;
    // Neighboring notes in a chord sit on both sides of the stem.
    const hs = e.up ? e.heads : [...e.heads].reverse();
    hs.forEach((h, i) => { const p = hs[i - 1]; if (p && Math.abs(p.d - h.d) <= 1 && !p.dx) h.dx = e.up ? 1.06 : -1.06; });
    const width = e.length === 'w' ? GLYPHS.headWhole.w : HEAD;
    const cols = [];
    for (const h of [...e.heads].reverse()) {
      if (!h.acc) continue;
      let c = cols.findIndex(last => Math.abs(last - h.y) >= 2.9);
      if (c < 0) { c = cols.length; cols.push(h.y); } else cols[c] = h.y;
      h.accCol = c;
    }
    const left = Math.min(0, ...e.heads.map(h => h.dx));
    e.accLeft = left;
    e.left = -left + (cols.length ? 0.2 + cols.length * 1.12 : 0);
    e.right = width + Math.max(0, ...e.heads.map(h => h.dx)) + (e.dotted ? 0.75 : 0) + (e.flags && !e.beam && e.up ? 0.7 : 0);
    e.width = width;
  }
  for (const e of evs) if (e.rest) { e.left = 0; e.width = GLYPHS[restGlyph(e)].w; e.right = e.width + (e.dotted ? 0.6 : 0); }

  for (const e of evs) if (e.newClef === 'note') e.left = (e.clefX = e.left + cueWidth(e.clef) + 0.25) + 0.1;

  // Triplets
  const triplets = [];
  let t = [], sum = 0;
  for (const e of evs) {
    if (!e.triplet) { t = []; sum = 0; continue; }
    t.push(e); sum += e.dur;
    if (Math.abs(sum * 2 - Math.round(sum * 2)) < 1e-4) { if (t.length > 1) triplets.push(t); t = []; sum = 0; }
  }
  return { hand, clef: usual, clefAt, events: evs, byBar, beams, triplets };
}

const cueWidth = clef => GLYPHS[CLEFS[clef].glyph].w * CUE;
const restGlyph = e => ({ w: 'restWhole', h: 'restHalf', q: 'restQuarter', e: 'rest8', s: 'rest16' })[e.full ? 'w' : e.length];
const ideal = d => 2.35 + 1.25 * Math.log2(Math.max(d, 0.2) / 0.25);

function measureBars(version, staves, opt) {
  const bars = [];
  for (let b = 0; b < version.bars; b++) {
    const start = barStart(version, b), len = b === 0 && version.pickup ? version.pickup : version.barLen;
    const at = new Map();
    for (const s of staves) for (const e of s.byBar[b]) {
      if (e.full) continue;
      const k = Math.round(e.start * 960);
      if (!at.has(k)) at.set(k, { q: e.start, events: [], left: 0, right: HEAD });
      const c = at.get(k);
      c.events.push(e);
      let left = e.left, right = e.right;
      if (opt.names !== 'none' && !e.rest) {
        const w = Math.max(...e.heads.map(h => h.tie ? 0 : label(h.name, opt.names).length)) * 0.55 * Math.max(1.42, 16 / opt.sp) + 0.5;
        left = Math.max(left, w / 2 - HEAD / 2); right = Math.max(right, w / 2 + HEAD / 2);
      }
      c.left = Math.max(c.left, left); c.right = Math.max(c.right, right);
    }
    const cols = [...at.values()].sort((x, y) => x.q - y.q);
    if (!cols.length) cols.push({ q: start, events: [], left: 0, right: 2, empty: true });
    const gaps = cols.map((c, i) => {
      const next = cols[i + 1], d = (next ? next.q : start + len) - c.q;
      return { ideal: ideal(d) * (next ? 1 : 0.9), min: c.right + (next ? next.left + 0.35 : 0.7) };
    });
    const tail = Math.max(0, ...staves.map(s => s.byBar[b + 1]?.[0]?.newClef === 'bar' ? cueWidth(s.clefAt[b + 1]) + 0.55 : 0));   // room for a clef before the next bar line
    bars.push({ bar: b, start, len, cols, gaps, lead: 1.15 + cols[0].left, tail });
  }
  return bars;
}
const widthAt = (bars, k) => bars.reduce((s, b) => s + b.lead + b.tail + b.gaps.reduce((a, g) => a + Math.max(g.min, g.ideal * k), 0), 0);

function breakLines(bars, version, first, rest, opt) {
  if (opt.single) return [bars];
  const n = bars.length, best = Array(n + 1).fill(Infinity), from = Array(n + 1).fill(0);
  best[0] = 0;
  for (let j = 1; j <= n; j++) for (let i = j - 1; i >= 0; i--) {
    const line = bars.slice(i, j), room = i === 0 ? first : rest, w = widthAt(line, 1);
    const tight = widthAt(line, 0.86);
    if (tight > room && j - i > 1) break;
    const r = room / w;
    let cost = r < 1 ? (1 - r) ** 2 * 14 : (r - 1) ** 2 * (j === n ? 0.12 : 1);
    if (j < n && barNumber(version, j) % 4 !== 1) cost += barNumber(version, j) % 2 === 1 ? 0.05 : 0.14;
    if (j === n && j - i === 1 && n > 1) cost += 0.3;
    if (best[i] + cost < best[j]) { best[j] = best[i] + cost; from[j] = i; }
  }
  const lines = [];
  for (let j = n; j > 0; j = from[j]) lines.unshift(bars.slice(from[j], j));
  return lines;
}

/** Stem ends, beam lines and the space every event needs above and below its staff. */
function shape(staff, x, opt) {
  for (const g of staff.beams) {
    if (!g.every(e => x.has(e.id))) continue;
    const up = g[0].up, sx = e => x.get(e.id) + (up ? HEAD - STEM / 2 : STEM / 2);
    const deep = Math.max(...g.map(e => e.flags)), len = deep > 1 ? 3.6 : 3.25, s = up ? -1 : 1;
    const base = e => up ? e.hi : e.lo;
    const a = g[0], z = g.at(-1), dx = Math.max(0.1, sx(z) - sx(a));
    let rise = base(z) - base(a);
    const inner = g.slice(1, -1);
    if (inner.some(e => up ? base(e) < Math.min(base(a), base(z)) : base(e) > Math.max(base(a), base(z)))) rise = 0;
    rise = Math.sign(rise) * Math.min(Math.abs(rise) * 0.5, 1, dx * 0.14);
    const m = rise / dx;
    let y0 = base(a) + s * len;
    for (const e of g) {
      const need = base(e) + s * (deep > 1 ? 3.1 : 2.7) - m * (sx(e) - sx(a));
      y0 = up ? Math.min(y0, need) : Math.max(y0, need);
    }
    const worst = g.map(e => y0 + m * (sx(e) - sx(a)));
    if (up && Math.max(...worst) > 2) y0 -= Math.max(...worst) - 2;
    if (!up && Math.min(...worst) < 2) y0 += 2 - Math.min(...worst);
    g.line = { x0: sx(a), y0, m, up };
    for (const e of g) e.tip = y0 + m * (sx(e) - sx(a));
  }
  for (const e of staff.events) {
    if (!x.has(e.id)) continue;
    if (e.rest) { e.top = 0.5; e.bottom = 3.5; continue; }
    if (e.stemmed && !e.beam) e.tip = e.up ? Math.min(e.hi - (e.flags > 1 ? 4 : 3.5), 2) : Math.max(e.lo + (e.flags > 1 ? 4 : 3.5), 2);
    if (opt.rhythm && e.stemmed && !e.beam) e.tip = -1.5;
    e.top = Math.min(e.hi - 0.55, e.stemmed && e.up ? e.tip - 0.3 : 9);
    e.bottom = Math.max(e.lo + 0.55, e.stemmed && !e.up ? e.tip + 0.3 : -9);
    for (const h of e.heads) if (h.acc) { e.top = Math.min(e.top, h.y - 1.5); e.bottom = Math.max(e.bottom, h.y + 1.3); }
  }
}

const DEFAULTS = {
  width: 1000, sp: 11, names: 'none', fingers: true, numbers: true, single: false, stretch: 1.12, rhythm: false, compact: false,
  bare: false, time: true, hands: null, gap: 3.2, margin: 1.2
};

/**
 * options: width (px), sp (px), names 'none'|'solfege'|'letters', fingers, numbers, single (one long line),
 *          compact (staves and names a little closer), rhythm (one-line staff), open (no final bar line), clef ('treble'|'bass', otherwise chosen from the notes), bare (no bar lines or time signature), hands (['R'], ['L'] or both; default: all)
 * returns { svg, width, height, sp, systems, notes: Map(id -> {x, y, system}), events, xAt(q) -> {x, system} }
 */
export function engrave(version, options = {}) {
  const opt = { ...DEFAULTS, ...options }, { sp } = opt;
  const hands = (opt.hands ?? version.hands).filter(h => version.hands.includes(h));
  const staves = ['R', 'L'].filter(h => hands.includes(h)).map(h => prepare(version, h, opt));
  const W = opt.width / sp, sigCount = Math.abs(KEY_SIGNATURES[version.key] ?? 0);
  const left = (staves.length > 1 ? 1.6 : 0.15) + (opt.edge ?? 0);
  const clefW = 0.7 + 2.75 + 0.55, sigW = sigCount && !opt.rhythm ? sigCount * (KEY_SIGNATURES[version.key] > 0 ? 1 : 0.92) + 0.5 : 0;
  const timeW = opt.time && !opt.bare ? 2.6 : 0;
  const head0 = left + clefW + sigW + timeW, head = left + clefW + sigW;
  const right = 0.2 + (opt.edge ?? 0);
  const bars = measureBars(version, staves, opt);
  const lines = breakLines(bars, version, W - head0 - right, W - head - right, opt);

  const out = [], systems = [], notes = new Map(), events = new Map();
  const px = v => f(v * sp);
  const nameSize = opt.compact ? Math.max(1.3, 14.5 / sp) : Math.max(1.42, 16 / sp), barSize = Math.max(1.25, 16 / sp);   // never smaller than what can be read from the music stand
  const hair = Math.max(1, Math.round(sp * 0.115)); // staff lines land on whole pixels so they stay crisp
  const glyph = (name, x, y, cls = '', scale = 1) => `<path${cls ? ` class="${cls}"` : ''} transform="translate(${px(x)} ${px(y)}) scale(${f(sp * scale)})" d="${GLYPHS[name].d}"/>`;
  const rect = (x, y, w, h, cls) => `<rect class="${cls}" x="${px(x)}" y="${px(y)}" width="${px(w)}" height="${px(h)}"/>`;
  const digits = (n, cx, y) => { const s = String(n), w = [...s].reduce((a, c) => a + GLYPHS[`time${c}`].w, 0); let x = cx - w / 2; return [...s].map(c => { const g = glyph(`time${c}`, x, y); x += GLYPHS[`time${c}`].w; return g; }).join(''); };
  let y = opt.margin, prevK = 1;

  lines.forEach((line, li) => {
    const x0 = li === 0 ? head0 : head, room = W - x0 - right, last = li === lines.length - 1;
    let k = 1;
    if (opt.single) k = opt.stretch;
    else {
      let lo = 0.5, hi = 12;
      for (let i = 0; i < 40; i++) { k = (lo + hi) / 2; if (widthAt(line, k) > room) hi = k; else lo = k; }
      if (last && !opt.fill) k = Math.min(k, Math.max(1.25, prevK * 1.12));
      prevK = k;
    }
    // Horizontal places
    const x = new Map(), marks = [], edges = [];
    let at = x0;
    for (const b of line) {
      const barX = at;
      at += b.lead;
      b.cols.forEach((c, i) => {
        for (const e of c.events) x.set(e.id, at);
        if (!c.empty) marks.push({ q: c.q, x: at + HEAD / 2 });
        else marks.push({ q: b.start, x: at });
        at += Math.max(b.gaps[i].min, b.gaps[i].ideal * k);
      });
      at += b.tail;
      edges.push({ bar: b.bar, x0: barX, x1: at });
    }
    const x1 = at;
    // Full-bar rests sit in the middle.
    for (const s of staves) for (const [i, b] of line.entries()) for (const e of s.byBar[b.bar]) if (e.full) x.set(e.id, (edges[i].x0 + edges[i].x1) / 2 - GLYPHS.restWhole.w / 2);

    // Vertical places
    staves.forEach(s => shape(s, x, opt));
    const info = staves.map((s, si) => {
      const mine = s.events.filter(e => x.has(e.id));
      const above = si === 0; // the upper staff has its fingerings above, the lower one below
      let top = -0.3, bottom = 4.3;
      for (const e of mine) {
        if (e.newClef) { top = Math.min(top, -0.5); bottom = Math.max(bottom, 5); }
        if (e.rest) continue;
        e.fingersShown = opt.fingers ? e.heads.filter(h => h.finger && !e.tiedFrom).map(h => h.finger) : [];
        const size = Math.max(e.fingersShown.length * FINGER, opt.marks ? 1.3 : 0);
        if (above) { e.markY = Math.min(e.top, -0.2) - 0.55; top = Math.min(top, e.zone = e.markY - size); bottom = Math.max(bottom, e.bottom); }
        else { e.markY = Math.max(e.bottom, 4.2) + 0.55; bottom = Math.max(bottom, e.zone = e.markY + size); top = Math.min(top, e.top); }
      }
      for (const t of s.triplets) {
        if (!x.has(t[0].id)) continue;
        // The 3 stands outside the finger numbers, so they never touch.
        t.up = t.find(e => !e.rest)?.up ?? true; const shared = t.up === above;
        t.y = t.up ? Math.min(...t.map(e => shared ? e.zone ?? e.top : e.top)) - 0.35 : Math.max(...t.map(e => shared ? e.zone ?? e.bottom : e.bottom)) + 1.35;
        if (t.up) top = Math.min(top, t.y - 1.75); else bottom = Math.max(bottom, t.y + 0.25);
      }
      const tall = opt.names === 'none' ? 0 : Math.max(0, ...mine.filter(e => !e.rest && !e.tiedFrom).map(e => e.heads.length));
      const nameY = bottom + nameSize * 0.88;
      if (tall) bottom = nameY + (tall - 1) * (nameSize + 0.05) + 0.35;
      return { s, mine, top, bottom, nameY, tall };
    });
    const snap = v => Math.round(v * sp) / sp;
    const y0 = snap(y + Math.max(opt.numbers ? 1.7 : 0.4, -info[0].top));
    const ys = [y0];
    if (info[1]) ys.push(snap(y0 + Math.max(opt.compact ? 7.6 : 9.4, info[0].bottom + (opt.compact ? 0.5 : 1.1) - info[1].top)));
    const yEnd = ys.at(-1) + Math.max(4.4, info.at(-1).bottom);
    const sysTop = ys[0], sysBottom = ys.at(-1) + 4;

    const g = [];
    // Staff lines
    info.forEach((_, i) => {
      const rows = opt.rhythm ? [2] : [0, 1, 2, 3, 4];
      for (const r of rows) g.push(`<rect class="st" x="${px(left)}" y="${Math.round((ys[i] + r) * sp) - (hair >> 1)}" width="${px(x1 - left)}" height="${hair}"/>`);
    });
    if (staves.length > 1) {
      const h = sysBottom - sysTop;
      g.push(`<path class="gl" transform="translate(${px(left - 1.3)} ${px(sysBottom)}) scale(${f(sp * 2.6)} ${f(sp * h / 3.988)})" d="${GLYPHS.brace.d}"/>`);
      g.push(rect(left, sysTop - 0.05, 0.14, h + 0.1, 'bl'));
    }
    info.forEach(({ s }, i) => {
      const clef = s.clefAt[line[0].bar], c = CLEFS[clef];
      let cx = left + 0.7;
      g.push(glyph(c.glyph, clef === 'perc' ? cx + 0.6 : cx, ys[i] + c.line, 'gl'));
      cx += 2.75 + 0.55;
      if (!opt.rhythm) {
        const n = KEY_SIGNATURES[version.key] ?? 0, spots = n > 0 ? c.sharps : c.flats;
        for (let j = 0; j < Math.abs(n); j++) { g.push(glyph(n > 0 ? 'sharp' : 'flat', cx, ys[i] + spots[j], 'gl')); cx += n > 0 ? 1 : 0.92; }
        if (n) cx += 0.5;
      }
      const cue = (name, x) => g.push(`<g class="cc" data-clef="${name}">${glyph(CLEFS[name].glyph, x, ys[i] + CLEFS[name].line, 'gl', CUE)}</g>`);
      line.forEach((b, j) => {
        const next = s.byBar[b.bar + 1]?.[0];
        if (next?.newClef === 'bar') cue(next.clef, edges[j].x1 - cueWidth(next.clef) - 0.4);
        for (const e of s.byBar[b.bar]) if (e.newClef === 'note') cue(e.clef, x.get(e.id) - e.clefX);
      });
      if (li === 0 && timeW) g.push(`<g class="gl">${digits(version.time[0], cx + 1, ys[i] + 1)}${digits(version.time[1], cx + 1, ys[i] + 3)}</g>`);
    });
    if (opt.numbers && barNumber(version, line[0].bar) > 0) g.push(`<text class="bn" x="${px(left + 0.1)}" y="${px(sysTop - (staves[0].clefAt[line[0].bar] === 'treble' ? 1.75 : 0.9))}" font-size="${px(barSize)}">${barNumber(version, line[0].bar)}</text>`);
    // Bar lines
    if (!opt.bare) edges.forEach((e, i) => {
      const top = opt.rhythm ? sysTop + 1 : sysTop, h = opt.rhythm ? 2 : sysBottom - sysTop;
      if (last && !opt.open && i === edges.length - 1) { g.push(rect(e.x1 - 0.95, top, 0.16, h, 'bl'), rect(e.x1 - 0.5, top, 0.5, h, 'bl')); }
      else g.push(rect(e.x1 - 0.08, top, 0.16, h, 'bl'));
    });

    info.forEach(({ s, mine, nameY }, i) => {
      const oy = ys[i];
      for (const e of mine) {
        const ex = x.get(e.id);
        if (e.rest) {
          const ry = e.full || e.length === 'w' ? 1 : 2;
          g.push(`<g class="rs">${glyph(restGlyph(e), ex, oy + ry)}${e.dotted && !e.full ? glyph('dot', ex + e.width + 0.25, oy + 1.5) : ''}</g>`);
          continue;
        }
        const parts = [];
        const hw = e.length === 'w' ? GLYPHS.headWhole.w : HEAD;
        // Ledger lines
        for (const h of e.heads) {
          for (let l = -1; l >= Math.ceil(h.y); l--) parts.push(rect(ex + h.dx - 0.38, oy + l - 0.08, hw + 0.76, 0.16, 'st'));
          for (let l = 5; l <= Math.floor(h.y); l++) parts.push(rect(ex + h.dx - 0.38, oy + l - 0.08, hw + 0.76, 0.16, 'st'));
        }
        if (e.stemmed) {
          const sx = ex + (e.up ? HEAD - STEM : 0), a = e.up ? e.lo - 0.17 : e.hi + 0.17;
          parts.push(rect(sx, oy + Math.min(a, e.tip), STEM, Math.abs(a - e.tip), 'sm'));
          if (e.flags && !e.beam) parts.push(glyph(`flag${e.flags > 1 ? 16 : 8}${e.up ? 'Up' : 'Down'}`, sx, oy + e.tip, 'gl'));
        }
        for (const h of e.heads) {
          const glyphName = e.length === 'w' ? 'headWhole' : e.length === 'h' ? 'headHalf' : 'headBlack';
          let inner = glyph(glyphName, ex + h.dx, oy + h.y);
          if (h.acc) inner += glyph(h.acc, ex + e.accLeft - 0.22 - (h.accCol + 1) * 1.12 + (1.12 - GLYPHS[h.acc].w), oy + h.y);
          if (e.dotted) inner += glyph('dot', ex + e.width + Math.max(0, ...e.heads.map(v => v.dx)) + 0.3, oy + (Number.isInteger(h.y) ? h.y - 0.5 : h.y));
          parts.push(`<g class="nt" data-n="${h.id}">${inner}</g>`);
          if (!notes.has(h.id)) notes.set(h.id, { x: (ex + h.dx + hw / 2) * sp, y: (oy + h.y) * sp, system: li, event: e.id, midi: h.midi, bar: e.bar, clef: e.clef });
        }
        const cx = ex + hw / 2, above = i === 0;
        events.set(e.id, { x: cx * sp, markY: (oy + e.markY) * sp, above, system: li });
        if (e.fingersShown.length) {
          const list = above ? [...e.fingersShown].reverse() : [...e.fingersShown].reverse();
          const fy = above ? e.markY - (list.length - 1) * FINGER : e.markY + 1.1;
          parts.push(`<g class="fg">${list.map((n, j) => glyph(`finger${n}`, cx - 0.31 * 1.12, oy + fy + j * FINGER, '', 1.12)).join('')}</g>`);
        }
        if (opt.names !== 'none' && !e.tiedFrom) {
          const list = [...e.heads].reverse();
          parts.push(`<g class="nn">${list.map((h, j) => `<text x="${px(cx)}" y="${px(oy + nameY + j * (nameSize + 0.05))}" font-size="${px(nameSize)}" text-anchor="middle">${label(h.name, opt.names)}</text>`).join('')}</g>`);
        }
        g.push(`<g class="ev" data-e="${e.id}">${parts.join('')}</g>`);
      }
      // Beams
      for (const b of s.beams) {
        if (!b.line || !x.has(b[0].id)) continue;
        const { x0: bx, y0: by, m, up } = b.line, dir = up ? 1 : -1;
        const sx = e => x.get(e.id) + (up ? HEAD - STEM / 2 : STEM / 2);
        const bar = (xa, xb, level) => {
          const o = level * 0.78 * dir, t = 0.5 * dir, ya = by + m * (xa - bx) + o, yb = by + m * (xb - bx) + o;
          return `<path class="bm" d="M${px(xa)} ${px(oy + ya)}L${px(xb)} ${px(oy + yb)}L${px(xb)} ${px(oy + yb + t)}L${px(xa)} ${px(oy + ya + t)}Z"/>`;
        };
        g.push(bar(sx(b[0]) - STEM / 2, sx(b.at(-1)) + STEM / 2, 0));
        for (let j = 0; j < b.length; j++) {
          if (b[j].flags < 2) continue;
          let z = j; while (b[z + 1]?.flags >= 2) z++;
          if (z > j) g.push(bar(sx(b[j]) - STEM / 2, sx(b[z]) + STEM / 2, 1));
          else if (j === 0) g.push(bar(sx(b[j]) - STEM / 2, sx(b[j]) + 1.1, 1));
          else g.push(bar(sx(b[j]) - 1.1, sx(b[j]) + STEM / 2, 1));
          j = z;
        }
      }
      // Triplet numbers
      for (const t of s.triplets) {
        if (!x.has(t[0].id)) continue;
        const beamed = t[0].beam && t.every(e => e.beam === t[0].beam) && t[0].beam.length === t.length;
        const { up, y: ty } = t;
        const xa = x.get(t[0].id), xb = x.get(t.at(-1).id) + t.at(-1).width, mid = (xa + xb) / 2;
        if (!beamed) {
          const by = ty - 0.5, hook = up ? 0.7 : -0.7;
          g.push(`<path class="br" d="M${px(xa)} ${px(oy + by + hook)}V${px(oy + by)}H${px(mid - 0.8)}M${px(mid + 0.8)} ${px(oy + by)}H${px(xb)}V${px(oy + by + hook)}" stroke-width="${px(0.13)}"/>`);
        }
        g.push(glyph('tup3', mid - 0.55, oy + ty, 'gl', 0.92));
      }
      // Ties
      mine.forEach(e => {
        if (e.rest) return;
        const hw = e.width;
        const curve = (xa, xb, yy, dir) => {
          const w = xb - xa, d = Math.min(1.1, 0.45 + w * 0.07) * dir, c = w * 0.28, a = oy + yy + dir * 0.72;
          return `<path class="gl" d="M${px(xa)} ${px(a)}C${px(xa + c)} ${px(a + d)} ${px(xb - c)} ${px(a + d)} ${px(xb)} ${px(a)}C${px(xb - c)} ${px(a + d + 0.2 * dir)} ${px(xa + c)} ${px(a + d + 0.2 * dir)} ${px(xa)} ${px(a)}Z"/>`;
        };
        const side = (h, ev) => ev.heads.length > 1 ? (ev.heads.indexOf(h) >= ev.heads.length / 2 ? -1 : 1) : (ev.up ? 1 : -1);
        const idx = s.events.indexOf(e);
        if (e.tie) {
          const n = s.events[idx + 1];
          for (const h of e.heads) {
            const to = n.heads.find(v => v.midi === h.midi);
            if (!to) continue;
            const xa = x.get(e.id) + hw * 0.62, dir = side(h, e);
            const xb = x.has(n.id) ? x.get(n.id) + hw * 0.38 : x1 - 0.3;
            g.push(curve(xa, xb, h.y, dir));
          }
        }
        const p = s.events[idx - 1];
        if (e.tiedFrom && p && !x.has(p.id)) for (const h of e.heads) if (p.heads.some(v => v.midi === h.midi)) g.push(curve(x.get(e.id) - 1.7, x.get(e.id) + hw * 0.38, h.y, side(h, e)));
      });
    });

    marks.push({ q: line.at(-1).start + line.at(-1).len, x: x1 });
    systems.push({
      index: li, y: y * sp, height: (yEnd - y) * sp, top: sysTop * sp, bottom: sysBottom * sp, x0: x0 * sp, x1: x1 * sp,
      from: line[0].bar, to: line.at(-1).bar, q0: line[0].start, q1: line.at(-1).start + line.at(-1).len,
      marks: marks.map(m => ({ q: m.q, x: m.x * sp })), bars: edges.map(e => ({ bar: e.bar, x0: e.x0 * sp, x1: e.x1 * sp }))
    });
    out.push(`<g class="sy" data-s="${li}">${g.join('')}</g>`);
    y = yEnd + (last ? opt.margin : opt.gap);
  });

  const width = opt.single ? systems[0].x1 + right * sp + 4 : opt.width, height = y * sp;
  const xAt = q => {
    let s = systems.find(v => q < v.q1 - EPS) ?? systems.at(-1);
    const m = s.marks;
    let i = 0; while (i < m.length - 2 && q >= m[i + 1].q) i++;
    const a = m[i], b = m[i + 1] ?? a, t = b.q > a.q ? Math.max(0, Math.min(1, (q - a.q) / (b.q - a.q))) : 0;
    return { x: a.x + (b.x - a.x) * t, system: s.index };
  };
  return {
    svg: `<svg class="score" xmlns="http://www.w3.org/2000/svg" width="${f(width)}" height="${f(height)}" viewBox="0 0 ${f(width)} ${f(height)}" role="img" aria-label="${opt.label ?? 'Sheet music'}">${out.join('')}</svg>`,
    width, height, sp, systems, notes, events, xAt, clefs: Object.fromEntries(staves.map(s => [s.hand, s.clef]))
  };
}
