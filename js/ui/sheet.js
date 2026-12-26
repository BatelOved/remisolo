// PRACTICE: the sheet music alone. No microphone, no judging, no score.
import { h, fill, svg, reducedMotion } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, segmented, toggle, stepper, setrow } from './widgets.js';
import { engrave, barNumber } from './engrave.js';
import { parseVersion } from '../core/notation.js';
import { versionName } from './songs.js';

export function screen(ctx, el, scope, params) {
  const s = ctx.songById.get(params.songId), versionId = s.versions[params.versionId] ? params.versionId : s.versionOrder[0], version = parseVersion(s, versionId);
  const saved = ctx.settings.sheet ?? {}, both = version.hands.length > 1;
  const o = { size: saved.size ?? 2, names: saved.names ?? false, fingers: saved.fingers ?? true, hands: version.hands, tempoPct: 80 };
  const session = ctx.coach.activity.start('song', { planId: params.planId, songId: s.id, mode: 'practice' });
  ctx.wake(scope);
  let eng = null, pages = [], page = 0, player = null, playing = null;
  const touched = () => { session.touch(); nudge.hidden = true; last = performance.now(); };
  let last = performance.now();
  scope.defer(() => {
    stopSound();
    if (session.activeMs >= 45000) try { ctx.coach.record({ type: 'song', mode: 'practice', songId: s.id, versionId, hands: o.hands, planId: params.planId }); } catch (e) { console.error(e); }
    session.end();
  });

  const view = h('div.sheet', { style: { height: '100%' } }), content = h('div.move'), cursor = h('div.cursor', { hidden: true });
  view.append(content);
  const nudge = h('button.livemsg', { type: 'button', hidden: true, style: { top: 'auto', bottom: '14px' }, onclick: touched }, icon('sound', 20), 'Still playing? Tap to keep your minutes counting');
  const pageText = h('span.num', { 'aria-live': 'polite', style: { 'font-weight': 600, 'min-width': '92px', 'text-align': 'center' } });
  const prev = ib('back', 'Previous page', () => turn(-1)), next = ib('next', 'Next page', () => turn(1));

  function layout() {
    const w = view.clientWidth, hh = view.clientHeight; if (!w) return;
    const sp = [8.5, 10, 11.5, 14][o.size];
    const draw = sp => engrave(version, { width: Math.min(w - 56, 1400), sp, names: o.names ? ctx.names : 'none', fingers: o.fingers, hands: o.hands, margin: 1.6, gap: 2.8, label: `Sheet music of ${s.title}` });
    eng = draw(sp);
    // A page with a single line wastes half the screen. A little smaller, two lines fit on every page.
    const pairs = e => e.systems.every((x, i) => { const n = e.systems[i + 1] ?? x; return n.y + n.height - x.y <= hh - 20; });
    if (o.size < 3 && !pairs(eng)) for (let k = 0.97; k >= 0.8; k -= 0.03) { const e = draw(sp * k); if (pairs(e)) { eng = e; break; } }
    content.style.left = `${(w - eng.width) / 2}px`; content.style.width = `${eng.width}px`;
    fill(content, cursor, svg(eng.svg));
    pages = [];
    let start = 0;
    eng.systems.forEach((x, i) => { if (i > start && x.y + x.height - eng.systems[start].y > hh - 20) { pages.push({ from: start, to: i - 1 }); start = i; } });
    pages.push({ from: start, to: eng.systems.length - 1 });
    content.querySelectorAll('.sy').forEach(g => { g.style.transition = 'opacity .2s'; });
    show(Math.min(page, pages.length - 1), true);
  }
  function show(n, jump) {
    page = Math.max(0, Math.min(pages.length - 1, n));
    const p = pages[page], a = eng.systems[p.from], z = eng.systems[p.to], used = z.y + z.height - a.y, room = view.clientHeight;
    const y = -(a.y - Math.max(14, (room - used) / (pages.length === 1 || p.to - p.from < 1 ? 2.4 : 2)));
    content.style.transition = jump || reducedMotion() ? 'none' : 'transform .38s cubic-bezier(.2,.8,.2,1)';
    content.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
    content.querySelectorAll('.sy').forEach((g, i) => { g.style.opacity = i >= p.from && i <= p.to ? 1 : 0; });
    pageText.textContent = `Page ${page + 1} of ${pages.length}`; prev.disabled = page === 0; next.disabled = page === pages.length - 1;
  }
  const turn = d => { touched(); show(page + d); };

  // ---------- metronome and listening ----------
  const bpm = () => version.tempo * o.tempoPct / 100;
  function stopSound() { player?.scope.close(); player = null; playing = null; cursor.hidden = true; }
  function sound(kind) {
    if (playing === kind) { stopSound(); drawBar(); return; }
    stopSound(); ctx.audio.unlock(); touched();
    const sc = scope.child(), p = ctx.audio.createPlayer(version, { tempo: bpm(), hands: kind === 'listen' ? o.hands : [], band: false, click: kind === 'click', loop: kind === 'click' ? { from: 0, to: version.bars - 1 } : null, countIn: 0 });
    player = { p, scope: sc }; playing = kind;
    sc.defer(() => p.stop());
    p.on('end', () => { if (player?.p === p) { stopSound(); drawBar(); } });
    sc.interval(touched, 10000);
    sc.on(document, 'visibilitychange', () => { if (document.hidden) { stopSound(); drawBar(); } });
    if (kind === 'listen') {
      cursor.hidden = false; let sys = -1;
      sc.frame(() => {
        const at = eng.xAt(Math.max(0, p.position())), x = eng.systems[at.system];
        if (at.system !== sys) { sys = at.system; cursor.style.height = `${x.bottom - x.top + eng.sp * 3.8}px`; const n = pages.findIndex(v => sys >= v.from && sys <= v.to); if (n !== page) show(n); }
        cursor.style.transform = `translate3d(${(at.x - 15).toFixed(2)}px,${(x.top - eng.sp * 1.9).toFixed(1)}px,0)`;
      });
    }
    p.start(); drawBar();
  }
  const dock = h('div.transport');
  const tempo = stepper(o.tempoPct, { min: 40, max: 120, step: 5, format: v => `${v}%`, sub: v => `${Math.round(version.tempo * v / 100)} bpm`, label: 'tempo', onchange: v => { o.tempoPct = v; player?.p.setTempo(bpm()); touched(); } });
  function drawBar() {
    fill(dock, prev, pageText, next, h('div.grow'), btn(playing === 'click' ? 'Stop' : 'Metronome', () => sound('click'), { icon: playing === 'click' ? 'stop' : 'metronome', kind: playing === 'click' ? 'gold' : 'soft' }), btn(playing === 'listen' ? 'Stop' : 'Listen', () => sound('listen'), { icon: playing === 'listen' ? 'stop' : 'ear', kind: playing === 'listen' ? 'gold' : 'soft' }), tempo, h('div.grow'), ib('settings', 'Page options', options));
  }
  let drawer = null;
  function options() {
    if (drawer) { drawer.remove(); drawer = null; return; }
    const set = patch => { Object.assign(o, patch); ctx.set({ sheet: { size: o.size, names: o.names, fingers: o.fingers } }); page = 0; if (playing) { stopSound(); drawBar(); } layout(); };
    drawer = h('aside.drawer', { 'aria-label': 'Page options' }, h('div.row.between', h('h2.d2', 'Page'), ib('close', 'Close options', options, { kind: '' })), h('div', { style: { 'margin-top': '10px' } },
      setrow('Size', 'Large reads well from the music stand', segmented([[0, 'S'], [1, 'M'], [2, 'L'], [3, 'XL']], o.size, v => set({ size: v }), { label: 'Size of the music', wide: true }), true),
      setrow('Note names', null, toggle(o.names, v => set({ names: v }), 'Note names')), setrow('Finger numbers', null, toggle(o.fingers, v => set({ fingers: v }), 'Finger numbers')),
      both ? setrow('Hands', null, segmented([['RL', 'Both'], ['R', 'Right'], ['L', 'Left']], o.hands.length > 1 ? 'RL' : o.hands[0], v => set({ hands: v === 'RL' ? ['R', 'L'] : [v] }), { label: 'Hands', wide: true }), true) : null));
    act.append(drawer); drawer.querySelector('button').focus();
  }

  const box = h('div', { style: { position: 'relative', 'min-height': 0, background: 'var(--paper)' } }, view, nudge);
  const act = h('div.act', h('header.top', ib('close', 'Leave', () => ctx.back('songs'), { kind: '' }), h('div.grow', { style: { 'min-width': 0 } }, h('h1.d', ctx.tx(s.title)), h('div.sub', s.versionOrder.length > 1 ? versionName(versionId) : s.composer)), h('span.pill', { style: { 'padding-right': '16px' } }, icon('micOff', 20), 'Not listening, no score'), btn('Play live', () => ctx.go('live', { songId: s.id, versionId }, { replace: true }), { kind: 'soft sm', icon: 'play' })), box, h('div.dock', dock));
  fill(el, act); drawBar();
  // Tap the right half for the next page, the left third for the previous one, or swipe.
  let x0 = null;
  scope.on(view, 'pointerdown', e => { x0 = e.clientX; });
  scope.on(view, 'pointerup', e => { if (x0 == null) return; const d = e.clientX - x0, r = view.getBoundingClientRect(); x0 = null; if (drawer) { options(); return; } if (Math.abs(d) > 50) turn(d < 0 ? 1 : -1); else if (e.clientX - r.left > r.width / 2) turn(1); else if (e.clientX - r.left < r.width / 3) turn(-1); else touched(); });
  scope.on(document, 'keydown', e => { if (e.key === 'ArrowRight' || e.key === 'PageDown') turn(1); if (e.key === 'ArrowLeft' || e.key === 'PageUp') turn(-1); });
  scope.listen(ctx.input, 'note', e => { if (e.type === 'on') touched(); });
  scope.interval(() => { if (performance.now() - last > 65000) nudge.hidden = false; }, 4000);
  scope.interval(() => ctx.remember({ songId: s.id, versionId, kind: 'sheet', bar: barNumber(version, eng?.systems[pages[page]?.from]?.from ?? 0) || 1, params: { planId: params.planId } }), 5000);
  const ro = new ResizeObserver(() => layout()); ro.observe(view); scope.defer(() => ro.disconnect());
}
