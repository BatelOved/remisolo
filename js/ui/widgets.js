// Shared building blocks: buttons, switches, dialogs, toasts.
import { h, add, createScope } from './dom.js';
import { icon } from './icons.js';

/** btn('Start', fn, {icon, kind:'gold'|'line'|'soft'|'sm'|'xl', after}) */
export function btn(text, onclick, { icon: i, kind = '', after, label, disabled } = {}) {
  return h('button.btn', { type: 'button', class: kind, onclick, disabled, 'aria-label': label }, i ? icon(i, kind.includes('sm') ? 20 : 24) : null, h('span', text), after ? icon(after) : null);
}
export const ib = (name, label, onclick, { kind = 'soft', pressed } = {}) =>
  h('button.ib', { type: 'button', class: kind, 'aria-label': label, title: label, onclick, 'aria-pressed': pressed == null ? null : String(pressed) }, icon(name));
export const link = (text, onclick, i) => h('button.link', { type: 'button', onclick }, i ? icon(i, 20) : null, text);

/** options: [[value, label, icon?]] */
export function segmented(options, value, onchange, { label, wide } = {}) {
  const el = h('div.seg', { role: 'group', 'aria-label': label, class: wide ? 'wide' : '' });
  const draw = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === value)));
  add(el, options.map(([v, t, i]) => h('button', { type: 'button', onclick: () => { if (v === value) return; value = v; draw(); onchange(v); } }, i ? icon(i, 20) : null, t)));
  draw();
  el.set = v => { value = v; draw(); };
  return el;
}
export function toggle(value, onchange, label) {
  const el = h('button.sw', { type: 'button', role: 'switch', 'aria-label': label, 'aria-checked': String(!!value), onclick() { value = !value; el.setAttribute('aria-checked', String(value)); onchange(value); } });
  el.set = v => { value = v; el.setAttribute('aria-checked', String(!!v)); };
  return el;
}
export function stepper(value, { min, max, step, format, sub, onchange, label }) {
  const v = h('span.v', { 'aria-live': 'polite' });
  const draw = () => { v.replaceChildren(h('span', format ? format(value) : String(value)), sub ? h('small', sub(value)) : ''); };
  const move = d => { const n = Math.min(max, Math.max(min, Math.round((value + d) / step) * step)); if (n !== value) { value = n; draw(); onchange(n); } };
  const el = h('div.step', { role: 'group', 'aria-label': label }, ib('minus', `Less: ${label}`, () => move(-step), { kind: '' }), v, ib('plus', `More: ${label}`, () => move(step), { kind: '' }));
  el.set = n => { value = n; draw(); }; el.redraw = draw;
  draw();
  return el;
}
/** A visible count-in: one key for every beat, lit one after another. beats: the numbers to say; at: the one sounding now. */
export const countKeys = (beats, at) => h('div.countin', { role: 'status', 'aria-label': at < 0 ? 'Count-in' : `Count ${beats[at]}` }, beats.map((b, i) => h('i', { class: i === at ? 'now' : i < at ? 'gone' : '' }, String(b))));
export const setrow = (title, note, control, stack) => h('div.setrow', { class: stack ? 'stack' : '' }, h('div', h('div.t', title), note ? h('div.x', note) : null), control);
export const level = n => h('span.lvl', { role: 'img', 'aria-label': `Level ${n} of 6` }, [1, 2, 3, 4, 5, 6].map(i => h('i', { class: i <= n ? 'on' : '' })));
export const bar = (part, label) => h('div.bar', { role: 'img', 'aria-label': label }, h('i', { style: { transform: `scaleX(${Math.max(0, Math.min(1, part || 0))})` } }));

let toastEl = null, toastTimer = 0;
export function toast(text, ms = 3200, { top = false } = {}) {
  toastEl?.remove(); clearTimeout(toastTimer);
  toastEl = h('div.toast', { role: 'status', class: top ? 'top' : '' }, text);
  document.querySelector('.stage').append(toastEl);
  toastTimer = setTimeout(() => toastEl?.remove(), ms);
}

/** Opens a dialog. build(close) returns its content. Resolves with the value given to close(). */
export function dialog(build, { wide = false, sticky = false, label = 'Dialog' } = {}) {
  return new Promise(resolve => {
    const scope = createScope(), before = document.activeElement;
    const close = value => { if (scope.closed) return; scope.close(); veil.remove(); before?.focus?.({ preventScroll: true }); resolve(value); };
    const box = h('div.dlg', { role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1', class: wide ? 'wide' : '' });
    const veil = h('div.veil', { onclick: e => { if (e.target === veil && !sticky) close(null); } }, box);
    add(box, build(close, scope));
    scope.on(document, 'keydown', e => {
      if (e.key === 'Escape' && !sticky) close(null);
      if (e.key !== 'Tab') return;
      const f = [...box.querySelectorAll('button:not(:disabled),input,textarea,a[href]')], first = f[0], last = f.at(-1);
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    });
    document.body.append(veil); box.focus({ preventScroll: true });
    openDialogs.add(close); scope.defer(() => openDialogs.delete(close));
  });
}
const openDialogs = new Set();
export const closeDialogs = () => { for (const c of [...openDialogs]) c(null); };
export const confirmBox = (title, text, yes, { danger, no = 'Cancel' } = {}) => dialog(close => [
  h('h2.d2', title), h('p.big', text), h('div.acts', btn(yes, () => close(true), { kind: danger ? 'danger' : '' }), btn(no, () => close(false), { kind: 'soft' }))
], { label: title }).then(v => v === true);
export const askText = (title, value, yes = 'Save') => dialog(close => {
  const input = h('input.search', { type: 'text', value, maxlength: '60', 'aria-label': title, style: { width: '100%' } });
  setTimeout(() => { input.focus(); input.select(); }, 60);
  return h('form.col.g16', { onsubmit: e => { e.preventDefault(); close(input.value.trim() || value); } }, h('h2.d2', title), input, h('div.acts', h('button.btn', { type: 'submit' }, yes), btn('Cancel', () => close(null), { kind: 'soft' })));
}, { label: title });
