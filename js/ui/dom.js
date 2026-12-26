// Small DOM helpers and the Scope that guarantees nothing keeps running after a screen closes.
export function h(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += ` ${v}`;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of [kids].flat(9)) if (k != null && k !== false) el.append(k instanceof Node ? k : String(k));
  return el;
}
export function fill(el, ...kids) { el.replaceChildren(); return add(el, kids); }
export const svg = markup => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'less';
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Everything a screen starts is registered here and stopped when the screen closes. */
export function createScope() {
  const undo = new Set();
  let closed = false;
  const scope = {
    get closed() { return closed; },
    defer(fn) { if (closed) fn(); else undo.add(fn); return () => { if (undo.delete(fn)) fn(); }; },
    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); return scope.defer(() => target.removeEventListener(type, fn, opts)); },
    /** Subscribes to an emitter whose on() may or may not return an unsubscribe function. */
    listen(emitter, type, fn) {
      let live = true;
      const off = emitter.on(type, e => { if (live) fn(e); });
      return scope.defer(() => { live = false; if (typeof off === 'function') off(); else emitter.off?.(type, fn); });
    },
    timeout(fn, ms) { const cancel = scope.defer(() => clearTimeout(id)); const id = setTimeout(() => { cancel(); fn(); }, ms); return cancel; },
    interval(fn, ms) { const id = setInterval(fn, ms); return scope.defer(() => clearInterval(id)); },
    frame(fn) {
      let id = 0, live = true;
      const step = t => { if (!live) return; id = requestAnimationFrame(step); fn(t); };
      id = requestAnimationFrame(step);
      return scope.defer(() => { live = false; cancelAnimationFrame(id); });
    },
    child() { const c = createScope(); const off = scope.defer(() => c.close()); c.defer(off); return c; },
    close() { if (closed) return; closed = true; for (const fn of [...undo].reverse()) { undo.delete(fn); try { fn(); } catch (e) { console.error(e); } } }
  };
  return scope;
}
