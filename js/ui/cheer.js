// Short full-screen celebration. A tap ends it at once.
import { h } from './dom.js';
import { icon } from './icons.js';
import { reducedMotion } from './dom.js';

let open = null;
/** Closes a celebration that is still showing. */
export const endCheer = () => open?.();

export function cheer(ctx, c) {
  return new Promise(done => {
    const close = () => { clearTimeout(t); open = null; el.remove(); done(); };
    const big = c.kind === 'day' ? h('div.d', { style: { 'font-size': '190px', 'line-height': '.8', 'letter-spacing': '-.07em' } }, String(c.streak ?? 1)) : icon('star', 110);
    const el = h('div.cheer', { role: 'alertdialog', 'aria-label': ctx.tx(c.title), onclick: close },
      h('div.in', big, h('h1.d0', c.kind === 'day' ? (c.streak === 1 ? 'day in a row' : 'days in a row') : ctx.tx(c.title)), h('p.big', c.kind === 'day' ? 'Fifteen minutes done. Everything from here is a bonus.' : ctx.tx(c.text)), h('button.btn.ink', { type: 'button' }, 'Carry on')),
      h('div.bigkeys', { 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) => h('i', { style: { '--i': i } })), [1, 2, 4, 5, 6, 8, 9, 11, 12, 13].map(i => h('b', { style: { left: `${i / 14 * 100}%`, '--i': i } }))));
    open = close;
    document.body.append(el);
    if (c.kind === 'day' && !reducedMotion()) [60, 64, 67, 72].forEach((m, i) => setTimeout(() => { if (el.isConnected) ctx.audio.playNote(m, { velocity: 70, dur: 1.2 }); }, 200 + i * 130));
    const t = setTimeout(close, 6500);
    el.querySelector('button').focus();
  });
}
