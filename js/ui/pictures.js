// Chooses the illustration for a lesson page.
import { h, svg } from './dom.js';
import { hand, hands, keysArt, posture, curved } from './art.js';
import { noteCard } from './drill.js';
import { engrave } from './engrave.js';
import { parseVersion } from '../core/notation.js';

const paper = (el, max = 520) => h('div', { style: { background: '#fff', padding: '22px 26px', width: '100%', 'max-width': `${max}px`, display: 'grid', 'place-items': 'center', '--note': '#16161A', '--staff': '#6F6F78', '--mute': '#5B5B65' } }, el);
function music(versions, { time = [4, 4], key = 'C', sp = 13, names = 'none', width = 440, fingers = false, ...rest } = {}) {
  const v = parseVersion({ id: 'pic', title: 'Example', time, key, tempo: 80, versions: { x: versions } }, 'x');
  return svg(engrave(v, { sp, names, width, fingers, numbers: false, fill: true, margin: 0.8, ...rest }).svg);
}
function keys(ctx, step, whole) {
  const hi = step.highlight ?? [60], lo = Math.min(...hi, 60), top = Math.max(...hi), one = hi.length === 1;
  let from = lo - (lo % 12); if (one && hi[0] === 60) from = 48;
  const white = whole || top - from > 12 ? 15 : one && hi[0] === 60 ? 14 : top - from === 12 ? 8 : 7, kw = white > 8 ? 44 : 66;
  return ink(keysArt({ from: Math.max(36, Math.min(from, 96 - (white > 8 ? 24 : 12))), white, kw, kh: 400, up: white > 8 ? 60 : 70, lit: Object.fromEntries(hi.map(m => [m, ctx.note(m)])), label: `Piano keys with ${hi.map(m => ctx.note(m)).join(', ')} marked` }), white > 8 ? 135 : 112);
}
/** Keys fill the picture from edge to edge on the dark ground. */
function ink(el, width) { el.dataset.ground = 'ink'; el.style.width = `${width}%`; return el; }
const place = (ctx, left, step) => {
  const hi = step.highlight?.length ? step.highlight : left ? [48, 50, 52, 53, 55] : [60, 62, 64, 65, 67], from = hi[0] - (hi[0] % 12);
  return ink(keysArt({ from, white: 7, kw: 74, kh: 250, lit: Object.fromEntries(hi.map(m => [m, ctx.note(m)])), handOver: { x: left ? 62 : 6, y: 175, scale: 1.42, left }, up: 40, label: `${left ? 'Left' : 'Right'} hand resting on ${hi.map(m => ctx.note(m)).join(', ')}` }), 104);
};
const PICTURES = {
  posture: () => posture(), 'hand-right': () => hand(), 'hand-left': () => hand({ left: true }), hands: () => hands(), fingers: () => hands(), curved: () => curved(), 'curved-hand': () => curved(),
  keyboard: keys, keys, 'position-right': (c, s) => place(c, false, s), 'position-left': (c, s) => place(c, true, s), 'hand-position': (c, s) => place(c, (s.highlight?.[0] ?? 60) < 58, s),
  staff: (c, s) => paper(s.highlight?.length ? music({ R: `${s.highlight.map(m => name(m)).join('q ')}q` }, { names: c.names, time: [s.highlight.length, 4], time_: 0, sp: 16, bare: true }) : music({ R: 'C4q D4q E4q F4q | G4q A4q B4q C5q' }, { names: c.names, sp: 12 })),
  treble: (c, s) => paper(noteCard(s.highlight?.[0] ?? 67, 'treble', 26, c.names), 420), bass: (c, s) => paper(noteCard(s.highlight?.[0] ?? 53, 'bass', 26, c.names), 420),
  'grand-staff': c => paper(music({ R: 'C4q D4q E4q F4q', L: 'C4q B3q A3q G3q' }, { names: c.names, sp: 13 })),
  rhythm: () => paper(music({ R: 'B4w | B4h B4h | B4q B4q B4q B4q' }, { rhythm: true, sp: 14 }))
};
const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], name = m => N[m % 12] + (Math.floor(m / 12) - 1);

export function picture(ctx, step) {
  const draw = PICTURES[step.picture];
  if (step.music) return paper(music(step.music, { time: step.time, names: ctx.names, fingers: true }));
  try { if (draw) return draw(ctx, step); } catch (e) { console.error(e); }
  return step.highlight?.length ? keys(ctx, step) : hand();
}
export const pictureNames = Object.keys(PICTURES);
