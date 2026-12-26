// Illustrations, drawn as flat shapes with one ink outline. Colours come from CSS variables, so they follow the theme.
import { h, svg } from './dom.js';

const blob = (parts, extra = '', o = 7) => {
  const draw = (w, cls) => parts.map(p => p.fillPath
    ? `<path class="${cls}" d="${p.fillPath}" style="stroke-width:${(p.w ?? 0) + w}"/>`
    : `<path class="${cls} l" d="${p.d}" style="stroke-width:${p.w + w}"/>`).join('');
  return `<g>${draw(o * 2, 'ao')}${draw(0, 'as')}${extra}</g>`;
};
const FINGERS = [
  { d: 'M88 214C70 196 52 178 36 146', w: 33, tip: [36, 146], num: [50, 170], nail: [31, 138, -26] },
  { d: 'M90 186C88 150 84 112 80 74', w: 29, tip: [80, 74], num: [83, 104], nail: [79, 66, -5] },
  { d: 'M117 180C117 140 117 96 117 52', w: 30, tip: [117, 52], num: [117, 84], nail: [117, 44, 0] },
  { d: 'M143 186C146 150 150 112 154 72', w: 28, tip: [154, 72], num: [151, 102], nail: [155, 64, 5] },
  { d: 'M164 204C172 172 182 144 191 112', w: 24, tip: [191, 112], num: [184, 138], nail: [193, 105, 16] }
];
const PALM = { fillPath: 'M88 182C100 172 148 172 164 186C172 206 166 236 158 256L156 330L98 330L98 262C86 246 78 226 88 182Z', w: 12 };

/** One hand from above, fingers towards the keys. on: finger numbers to highlight. */
function handShape({ left = false, numbers = true, on = null } = {}) {
  const nails = FINGERS.map(({ nail: [x, y, r] }) => `<rect class="an" x="${x - 7}" y="${y - 7}" width="14" height="17" rx="6.500" transform="rotate(${r} ${x} ${y})"/>`).join('');
  const lit = on ? FINGERS.map((g, i) => on.includes(i + 1) ? `<path class="ah l" d="${g.d}" style="stroke-width:${g.w}" pathLength="100" stroke-dasharray="58 100" stroke-dashoffset="-42"/>` : '').join('') : '';
  const lines = '<path class="ad" d="M102 206c-1 10-1 18 1 26M130 200c1 8 1 15 0 24M152 208c-1 8-2 13-5 20"/>';
  const cuff = '<path class="ai" d="M84 306h86v44H84z"/><path class="am" d="M84 318h86v7H84z"/>';
  const nums = numbers ? FINGERS.map(({ num: [x, y] }, i) => `<text class="at" x="${left ? -x : x}" y="${y + 9}" ${left ? 'transform="scale(-1 1)"' : ''}>${i + 1}</text>`).join('') : '';
  return `<g${left ? ' transform="translate(228 0) scale(-1 1)"' : ''}>${blob([...FINGERS, PALM], lit + nails + lines)}${cuff}${nums}</g>`;
}

export const hand = (o = {}) => svg(`<svg class="art" viewBox="0 20 228 330" role="img" aria-label="${o.left ? 'Left' : 'Right'} hand with finger numbers, thumb is 1">${handShape(o)}</svg>`);
export const hands = () => svg(`<svg class="art" viewBox="0 20 500 330" role="img" aria-label="Both hands. Thumbs are 1, little fingers are 5.">${handShape({ left: true })}<g transform="translate(272 0)">${handShape()}</g></svg>`);

/** Flat keys drawn as a picture. from/white: first C and number of white keys. lit: {midi: text} */
export function keysArt({ from = 60, white = 8, lit = {}, handOver = null, up = 0, kw = 62, kh = 230, label = 'Piano keys' } = {}) {
  const steps = [0, 2, 4, 5, 7, 9, 11], blackAfter = [1, 1, 0, 1, 1, 1, 0];
  let a = '', b = '';
  for (let i = 0; i < white; i++) {
    const midi = from + 12 * Math.floor(i / 7) + steps[i % 7], x = i * kw, on = midi in lit;
    a += `<path class="${on ? 'am' : 'aw'} ko" d="M${x + 1.500} 0h${kw - 3}v${kh - 10}q0 10-10 10h${-(kw - 23)}q-10 0-10-10z"/>`;
    if (on && lit[midi]) a += `<text class="ak" x="${x + kw / 2}" y="${kh - 22 - up}">${lit[midi]}</text>`;
    if (blackAfter[i % 7] && i < white - 1) { const bk = midi + 1; b += `<path class="${bk in lit ? 'am ko' : 'ai'}" d="M${x + kw * 0.7} 0h${kw * 0.6}v${kh * 0.6 - 6}q0 6-6 6h${-(kw * 0.6 - 12)}q-6 0-6-6z"/>`; if (bk in lit && lit[bk]) b += `<text class="ak s" x="${x + kw}" y="${kh * 0.6 - 16}">${lit[bk]}</text>`; }
  }
  const w = white * kw;
  let over = '';
  if (handOver) {
    const s = handOver.scale ?? 1.28;
    over = `<g transform="translate(${handOver.x} ${handOver.y ?? kh * 0.5}) scale(${s})">${handShape({ left: handOver.left, on: handOver.on })}</g>`;
  }
  const hh = handOver ? kh * 0.5 + 330 * (handOver.scale ?? 1.28) : kh;
  return svg(`<svg class="art" viewBox="0 0 ${w} ${Math.round(hh)}" role="img" aria-label="${label}">${a}${b}${over}</svg>`);
}

/** Side view of a player: level forearm, straight back, feet on the floor. */
export const posture = () => svg(`<svg class="art" viewBox="0 0 560 420" role="img" aria-label="Sitting tall at the piano: elbows level with the keys, shoulders loose, feet flat on the floor.">
  <path class="ai" d="M0 404h560v8H0z"/>
  <path class="ai" d="M330 236h206v34H330z"/><path class="aw ko" d="M322 220h120v18H322z"/><path class="ai" d="M440 208h96v32h-96z"/><path class="ai" d="M362 270h14l58 134h-15zM508 270h14l-72 134h-15z"/>
  <path class="ai" d="M462 208l10-92h70l-10 92z"/><path class="aw" d="M477 126h54l-7 70h-54z"/><path class="ad" d="M485 142h36M484 156h36M482 170h36"/>
  <path class="ai" d="M70 306h128v20H70z"/><path class="ai" d="M84 326h14v78H84zM170 326h14v78h-14z"/>
  ${blob([{ d: 'M136 274C136 226 140 184 146 140', w: 62 }], '', 6)}
  ${blob([{ d: 'M142 284C190 280 222 282 250 288', w: 44 }, { d: 'M252 290C256 326 254 352 250 386', w: 33 }, { d: 'M250 390h36', w: 22 }], '', 6)}
  <path class="am l" d="M136 270C136 226 140 184 146 142" style="stroke-width:62"/>
  ${blob([{ d: 'M152 104v-16', w: 26 }, { fillPath: 'M130 64a29 31 0 1 1 58 0a29 31 0 1 1-58 0z', w: 0 }], '', 6)}
  <path class="ai" d="M122 74c-8-40 18-56 40-50c18 0 30 12 28 26c-16 6-32 2-40-2c0 16-6 26-14 34c-6 2-11 0-14-8z"/><circle class="ai" cx="112" cy="60" r="16"/>
  ${blob([{ d: 'M152 150C150 176 156 196 166 214', w: 32 }, { d: 'M168 216C208 214 250 212 296 208', w: 25 }, { d: 'M296 206C314 200 328 204 338 214', w: 15 }], '', 6)}
  <path class="am l" d="M152 150C150 176 156 196 166 214" style="stroke-width:32"/>
  <path class="ag" d="M150 246H330"/><path class="ag" d="M92 130V300"/>
</svg>`);

/** Side view of a curved hand, as if holding a ball. */
export const curved = () => svg(`<svg class="art" viewBox="0 0 520 330" role="img" aria-label="A curved hand, as if it holds a small ball. The wrist is level and the fingertips touch the keys.">
  <path class="aw ko" d="M190 262h330v44H190z"/><path class="ai" d="M190 306h330v24H190z"/><path class="ai" d="M330 236h190v26H330z"/>
  <circle class="am" cx="262" cy="210" r="50"/>
  ${blob([{ d: 'M0 152C60 150 110 146 160 138', w: 58 }, { d: 'M158 140C196 116 236 112 262 126', w: 56 }, { d: 'M268 124C306 128 322 164 318 242', w: 28 }], '', 7)}
  ${blob([{ d: 'M176 160C196 190 214 214 232 244', w: 27 }], '', 7)}
  <path class="as l" d="M150 146C176 136 190 134 204 134" style="stroke-width:46"/>
  <path class="ai" d="M0 116h66v72H0z"/><path class="am" d="M50 116h9v72h-9z"/>
  <path class="ag" d="M70 98H250"/>
</svg>`);

export const appMark = (size = 40) => svg(`<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><path fill="#FFC21A" d="M0 0h64v64H0z"/><g fill="#fff"><path d="M8 14h15v44a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z"/><path d="M24.500 14h15v36a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z"/><path d="M41 14h15v44a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z"/></g><path fill="#16161A" d="M8 8h48v6H8zM18 14h11.500v20a3 3 0 0 1-3 3H21a3 3 0 0 1-3-3zM34.500 14H46v20a3 3 0 0 1-3 3h-5.500a3 3 0 0 1-3-3z"/></svg>`);

/** Three stars, earned ones are solid. */
export function stars(n, size = 22) {
  const p = 'm12 2.500 2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.700l-6.100 3.400 1.400-6.800L2.200 9.600l6.900-.8z';
  return h('span.stars', { role: 'img', 'aria-label': `${n} of 3 stars` }, [0, 1, 2].map(i => svg(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" class="${i < n ? 'on' : ''}"><path d="${p}"/></svg>`)));
}

/** Goal ring. */
export function ring(part, size, inner) {
  const r = 44, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, part));
  return h('div.ring', { style: { width: `${size}px`, height: `${size}px` } },
    svg(`<svg viewBox="0 0 100 100"><circle class="rt" cx="50" cy="50" r="${r}"/><circle class="rv" cx="50" cy="50" r="${r}" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 50 50)"${p ? '' : ' style="opacity:0"'}/></svg>`), h('div.ring-in', inner));
}
