// The on-screen keyboard: shows what to press and works as an instrument by touch.
import { h, svg } from './dom.js';
import { label } from '../core/notation.js';

const BLACK = new Set([1, 3, 6, 8, 10]);
export const isBlack = m => BLACK.has(m % 12);
const MARK = {
  ok: '<svg class="km" viewBox="0 0 24 24"><path d="m4 12.500 5.500 5.500L20.500 6.500"/></svg>',
  early: '<svg class="km" viewBox="0 0 24 24"><path d="M21 12H4M11 5l-7 7 7 7"/></svg>', late: '<svg class="km" viewBox="0 0 24 24"><path d="M3 12h17M13 5l7 7-7 7"/></svg>',
  bad: '<svg class="km" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>'
};

/** Range that holds these notes, starting on Do or Fa, with at least minWhite white keys, inside a 61-key piano. */
export function rangeFor(midis, minWhite = 14, lo = 36, hi = 96) {
  if (!midis.length) return [48, 72];
  let a = Math.max(lo, Math.min(...midis)), b = Math.min(hi, Math.max(...midis));
  while (a > lo && a % 12 !== 0 && a % 12 !== 5) a--;
  while (b < hi && b % 12 !== 4 && b % 12 !== 11 && b !== hi) b++;
  const whites = () => { let n = 0; for (let m = a; m <= b; m++) if (!isBlack(m)) n++; return n; };
  for (let left = false; whites() < minWhite && (a > lo || b < hi); left = !left) {
    if ((left && a > lo) || b >= hi) { do a--; while (a > lo && a % 12 !== 0 && a % 12 !== 5); }
    else { do b++; while (b < hi && b % 12 !== 4 && b % 12 !== 11); }
  }
  return [a, b];
}

/** options: from, to, names ('solfege'|'letters'), show: 'none'|'c'|'all', onDown(midi), onUp(midi), quiet (picture only) */
export function createPiano({ from = 48, to = 72, names = 'solfege', show = 'c', onDown, onUp, quiet = false } = {}) {
  const el = h('div.piano', { role: 'group', 'aria-label': 'On-screen piano keys' });
  if (quiet) el.classList.add('quiet');
  const keys = new Map(), whites = [];
  for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
  el.style.setProperty('--n', whites.length);
  whites.forEach((m, i) => {
    const text = show === 'all' || (show === 'c' && m % 12 === 0) ? label(m, names) : '';
    const k = h('div.wk', { role: quiet ? null : 'button', 'aria-label': label(m, names, true), 'data-m': String(m), style: { '--i': i } }, h('span.kl', text, show !== 'none' && m === 60 ? h('i.mid') : null));
    keys.set(m, k); el.append(k);
  });
  whites.forEach((m, i) => {
    if (!isBlack(m + 1) || m + 1 > to) return;
    const k = h('div.bk', { role: quiet ? null : 'button', 'aria-label': label(m + 1, names, true), 'data-m': String(m + 1), style: { '--i': i + 1 } }, h('span.kl'));
    keys.set(m + 1, k); el.append(k);
  });

  const touches = new Map();
  if (!quiet) {
    const keyAt = e => { const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-m]'); return t && el.contains(t) ? Number(t.dataset.m) : null; };
    const down = (id, m) => { touches.set(id, m); if (m != null) { keys.get(m).classList.add('down'); onDown?.(m); } };
    const up = id => { const m = touches.get(id); touches.delete(id); if (m != null) { if (![...touches.values()].includes(m)) keys.get(m).classList.remove('down'); onUp?.(m); } };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); down(e.pointerId, keyAt(e)); });
    el.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; const m = keyAt(e); if (m !== touches.get(e.pointerId)) { up(e.pointerId); down(e.pointerId, m); } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, e => { if (touches.has(e.pointerId)) up(e.pointerId); });
    el.addEventListener('click', e => { if (e.detail === 0) { const m = Number(e.target.closest('[data-m]')?.dataset.m); if (m) { onDown?.(m); setTimeout(() => onUp?.(m), 300); } } });
  }
  const states = ['hint', 'hintl', 'ok', 'bad', 'early', 'late', 'play', 'heat'];
  const api = {
    el, from, to, keys,
    has: m => keys.has(m),
    /** state: 'hint' (right hand), 'hintl' (left hand), 'ok', 'early', 'late', 'bad', 'play' or null; text: finger number or name */
    set(m, state, text) {
      const k = keys.get(m); if (!k) return;
      k.classList.remove(...states); k.querySelector('.km,.kf')?.remove();
      if (state) k.classList.add(state);
      if (MARK[state]) k.append(svg(MARK[state]));
      else if (text != null) k.append(h('span.kf', text));
    },
    flash(m, state, ms = 450) { api.set(m, state); clearTimeout(keys.get(m)?.timer); const k = keys.get(m); if (k) k.timer = setTimeout(() => { if (k.classList.contains(state)) api.set(m, null); }, ms); },
    press(m, on) { keys.get(m)?.classList.toggle('down', on); },
    clear() { for (const m of keys.keys()) api.set(m, null); },
    release() { for (const id of [...touches.keys()]) { const m = touches.get(id); touches.delete(id); if (m != null) onUp?.(m); } }
  };
  return api;
}
