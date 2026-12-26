// Chooses the illustration for a lesson page.
import { h, svg } from './dom.js';
import { hand, hands, keysArt, posture, curved } from './art.js';
import { noteCard } from './drill.js';
import { engrave } from './engrave.js';
import { parseVersion, midiOf } from '../core/notation.js';
import { GLYPHS } from '../../vendor/bravura/glyphs.js';

const paper = (el, max = 520) => h('div', { style: { background: '#fff', padding: '22px 26px', width: '100%', 'max-width': `${max}px`, display: 'grid', 'place-items': 'center', '--note': '#16161A', '--staff': '#6F6F78', '--mute': '#5B5B65' } }, el);
function music(versions, { time = [4, 4], key = 'C', sp = 13, names = 'none', width = 440, fingers = false, ...rest } = {}) {
  const v = parseVersion({ id: 'pic', title: 'Example', time, key, tempo: 80, versions: { x: versions } }, 'x');
  return svg(engrave(v, { sp, names, width, fingers, numbers: false, fill: true, margin: 0.8, ...rest }).svg);
}
/** How a lesson spells its black keys: midi -> name, taken from its texts and phrases. */
export function spelling(steps) {
  const out = new Map();
  for (const s of steps) for (const [, n] of [...`${s.title ?? ''} ${s.text ?? ''}`.matchAll(/\{([A-G][#b]\d)\}/g), ...`${s.phrase?.R ?? ''} ${s.phrase?.L ?? ''}`.matchAll(/([A-G][#b]\d)/g)]) if (!out.has(midiOf(n))) out.set(midiOf(n), n);
  // The same letter in other octaves is spelled alike.
  for (const [m, n] of [...out]) for (let o = m % 12; o < 108; o += 12) if (!out.has(o)) out.set(o, n.slice(0, -1) + (Math.floor(o / 12) - 1));
  return out;
}
function keys(ctx, step, whole) {
  const said = step.spell ?? spelling([step]), say = m => ctx.note(said.get(m) ?? m);
  const hi = step.highlight ?? [60], lo = Math.min(...hi, 60), top = Math.max(...hi), one = hi.length === 1;
  let from = lo - (lo % 12); if (one && hi[0] === 60) from = 48;
  const white = whole || top - from > 12 ? 15 : one && hi[0] === 60 ? 14 : top - from === 12 ? 8 : 7, kw = white > 8 ? 44 : 66;
  const start = Math.max(36, Math.min(from, 96 - (white > 8 ? 24 : 12)));
  const el = ink(keysArt({ from: start, white, kw, kh: 400, up: white > 8 ? 60 : 70, lit: Object.fromEntries(hi.map(m => [m, say(m)])), label: `Piano keys with ${hi.map(say).join(', ')} marked` }), white > 8 ? 135 : 112);
  // The picture may run off the edges, but never cut a marked key.
  const at = m => Math.floor((m - start) / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6][(m - start) % 12];
  const cut = Math.ceil((white > 8 ? 0.35 / 1.35 : 0.12 / 1.12) * white), first = Math.min(...hi.map(at)), last = Math.max(...hi.map(at));
  if (first >= cut / 2 && last < white - cut / 2) return el;
  if (last < white - cut) el.style.justifySelf = 'start'; else if (first >= cut) el.style.justifySelf = 'end'; else el.style.width = '100%';
  return el;
}
/** Keys fill the picture from edge to edge on the dark ground. */
function ink(el, width) { el.dataset.ground = 'ink'; el.style.width = `${width}%`; return el; }
const place = (ctx, left, step) => {
  const hi = step.highlight?.length ? step.highlight : left ? [48, 50, 52, 53, 55] : [60, 62, 64, 65, 67], from = hi[0] - (hi[0] % 12);
  return ink(keysArt({ from, white: 7, kw: 74, kh: 250, lit: Object.fromEntries(hi.map(m => [m, ctx.note(m)])), handOver: { x: left ? 62 : 6, y: 175, scale: 1.42, left }, up: 40, label: `${left ? 'Left' : 'Right'} hand resting on ${hi.map(m => ctx.note(m)).join(', ')}` }), 104);
};
/** These notes, one after another, on the staff they belong to. */
function noteRow(ctx, list, grand) {
  const low = m => grand ? m < 60 || (m === 60 && list.every(x => x <= 60)) : list.every(x => x < 60), R = list.map(m => low(m) ? 'Rq' : `${name(m)}q`).join(' '), L = list.map(m => low(m) ? `${name(m)}q` : 'Rq').join(' ');
  const onlyL = !grand && low(list[0]), v = parseVersion({ id: 'pic', title: 'Notes', time: [list.length, 4], key: 'C', tempo: 80, versions: { x: grand ? { R, L } : onlyL ? { L } : { R } } }, 'x');
  v.events = v.events.filter(e => !e.rest);
  return svg(engrave(v, { sp: 15, names: ctx.names, width: 440, fill: true, bare: true, numbers: false, margin: 0.8 }).svg);
}
const PICTURES = {
  posture: () => posture(), 'hand-right': () => hand(), 'hand-left': () => hand({ left: true }), hands: () => hands(), fingers: () => hands(), curved: () => curved(), 'curved-hand': () => curved(),
  keyboard: keys, keys, 'position-right': (c, s) => place(c, false, s), 'position-left': (c, s) => place(c, true, s), 'hand-position': (c, s) => place(c, (s.highlight?.[0] ?? 60) < 58, s),
  staff: (c, s) => s.highlight?.length ? paper(noteRow(c, s.highlight)) : /three/i.test(s.title) ? paper(music({ R: 'C4q E4q G4q | C5h.' }, { time: [3, 4], sp: 14 })) : paper(music({ R: 'C4q D4q E4q F4q | G4q A4q B4q C5q' }, { names: c.names, sp: 12 })),
  treble: (c, s) => paper(noteCard(s.highlight?.[0] ?? 67, 'treble', 26, c.names), 420), bass: (c, s) => paper(noteCard(s.highlight?.[0] ?? 53, 'bass', 26, c.names), 420),
  'grand-staff': (c, s) => paper(s.highlight?.length ? noteRow(c, s.highlight, true) : music({ R: 'C4q D4q E4q F4q', L: 'C4q B3q A3q G3q' }, { names: c.names, sp: 13 })),
  rhythm: (c, s) => { const [notes, time, pickup] = beat(s.title); return paper(music({ R: notes.replace(/(^|\s)(?=[whqes])/g, '$1B4'), ...(pickup ? { pickup } : {}) }, { rhythm: true, time, sp: 14 })); },
  volume: () => h('div.row', { style: { gap: '4px', width: '100%' } }, [['dynP', 'soft'], ['dynF', 'loud']].map(([g, t], i) => h('div.grow', { style: { background: i ? '#16161A' : '#fff', color: i ? '#fff' : '#16161A', padding: '40px 10px 26px', 'text-align': 'center', 'border-radius': '4px 4px 16px 16px' } }, svg(`<svg viewBox="-2.4 -3 6 5.4" width="150" height="135" aria-hidden="true"><path fill="currentColor" d="${GLYPHS[g].d}"/></svg>`), h('div.d.d3', t))))
};
/** The rhythm picture follows what the page is about. */
const BEATS = [
  [/silence|rest/i, 'q q q Rq | h Rh | Rw'], [/before the bar|upbeat/i, 'q | h. q | h. Rq', [4, 4], 1], [/dotted quarter/i, 'q. e h | q. e q q'], [/very short|sixteenth/i, 'e. s e. s | q e. s', [2, 4]],
  [/two big beats|6\/8/i, 'e e e e e e | q. q.', [6, 8]], [/written smaller/i, 's s s s s s | e s s s s', [3, 8]], [/eighth/i, 'q q e e q | e e e e h']
];
const beat = title => (BEATS.find(([r]) => r.test(title)) ?? [0, 'w | h h | q q q q']).slice(1);
const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], name = m => N[m % 12] + (Math.floor(m / 12) - 1);

export function picture(ctx, step) {
  const draw = /volume|forte/i.test(step.title) ? PICTURES.volume : PICTURES[step.picture];
  if (step.music) return paper(music(step.music, { time: step.time, names: ctx.names, fingers: true }));
  try { if (draw) return draw(ctx, step); } catch (e) { console.error(e); }
  return step.highlight?.length ? keys(ctx, step) : hand();
}
export const pictureNames = Object.keys(PICTURES);
