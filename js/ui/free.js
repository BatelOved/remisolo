// Free play: just play. Recording keeps notes, never sound.
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, askText, confirmBox, segmented } from './widgets.js';
import { createPiano } from './piano.js';
import { freshTitle } from './words.js';

const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
export function screen(ctx, el, scope, params) {
  const session = ctx.coach.activity.start('free', { planId: params.planId }); ctx.wake(scope);
  let count = 0, rec = null, playing = null, oct = innerWidth > 900 ? 0 : 1;
  scope.defer(() => { finishRec(false); if (session.activeMs > 60000 || count > 20) try { ctx.coach.record({ type: 'free', planId: params.planId }); } catch (e) { console.error(e); } session.end(); });
  const lane = h('div', { style: { position: 'relative', overflow: 'hidden', background: '#16161A', height: '100%' } }), trail = h('canvas', { 'aria-hidden': 'true', style: { position: 'absolute', inset: 0, width: '100%', height: '100%' } });
  const last = h('div.d', { style: { position: 'absolute', left: '28px', top: '20px', color: '#FFC21A', 'font-size': '92px', 'letter-spacing': '-.05em', 'line-height': 1 }, role: 'status' }), hint = h('p.big', { style: { position: 'absolute', left: '30px', bottom: '22px', color: '#fff', 'max-width': '40ch' } }, 'Play anything. There is nothing to get right.');
  lane.append(trail, last, hint);
  const box = h('div.keysbox', { style: { height: '210px' } }), dock = h('div.transport');
  let piano;
  const drawPiano = () => { const [a, b] = innerWidth > 900 ? [36, 96] : [[36, 59], [48, 71], [60, 83], [72, 96]][oct]; piano = createPiano({ from: a, to: b, names: ctx.names, show: 'c', onDown: m => { ctx.audio.unlock(); if (ctx.input.status?.source !== 'cable') ctx.audio.playNote(m, { velocity: 80, dur: 1.4 }); ctx.input.press(m); }, onUp: m => ctx.input.release(m) }); fill(box, piano.el); };
  drawPiano();

  // Falling trail of what was just played, drawn upwards from the keys.
  const notes = []; let c2d = null, W = 0, H = 0;
  const size = () => { const r = lane.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; trail.width = W * d; trail.height = H * d; c2d = trail.getContext('2d'); c2d.scale(d, d); };
  const ro = new ResizeObserver(size); ro.observe(lane); scope.defer(() => ro.disconnect());
  scope.frame(t => {
    if (!c2d || !W) return;
    c2d.clearRect(0, 0, W, H);
    while (notes.length && notes[0].off && (t - notes[0].off) * 0.11 > H) notes.shift();
    for (const n of notes) {
      const k = piano.keys.get(n.midi); if (!k) continue;
      n.x ??= k.offsetLeft; n.w ??= k.offsetWidth;
      const isB = k.classList.contains('bk'), y0 = H - (t - n.on) * 0.11, y1 = n.off ? H - (t - n.off) * 0.11 : H;
      c2d.fillStyle = isB ? '#fff' : '#FFC21A'; c2d.beginPath(); c2d.roundRect(n.x - (isB ? n.w / 2 : -1.5), y0, n.w - 3, Math.max(6, y1 - y0), 4); c2d.fill();
    }
  });
  const held = new Map();
  scope.listen(ctx.input, 'note', e => {
    if (e.type === 'on') {
      session.touch(); count++; hint.hidden = true; last.textContent = ctx.note(e.midi);
      const n = { midi: e.midi, on: performance.now(), off: 0 }; notes.push(n); if (notes.length > 300) notes.shift(); held.set(e.midi, n); piano.press(e.midi, true); if (e.source !== 'screen') piano.set(e.midi, 'play');
      if (rec) { const r = { midi: e.midi, time: Math.round(e.time - rec.t0), dur: 400, velocity: Math.max(1, Math.min(127, Math.round(e.velocity ?? 80))) }; rec.notes.push(r); rec.open.set(e.midi, { r, at: e.time }); }
    } else {
      const n = held.get(e.midi); if (n) { n.off = performance.now(); held.delete(e.midi); } piano.press(e.midi, false); piano.set(e.midi, null);
      const o = rec?.open.get(e.midi); if (o) { o.r.dur = Math.max(60, Math.round(e.time - o.at)); rec.open.delete(e.midi); }
    }
  });
  const time = h('span.num', { style: { 'font-weight': 700, 'min-width': '52px' } });
  scope.interval(() => { if (rec) time.textContent = clock(performance.now() - rec.t0); if (rec && performance.now() - rec.t0 > 30 * 60000) finishRec(true); }, 250);
  function startRec() { stopPlay(); ctx.audio.unlock(); rec = { t0: performance.now(), notes: [], open: new Map() }; time.textContent = '0:00'; draw(); }
  function finishRec(show) {
    if (!rec) return; const r = rec; rec = null;
    if (r.notes.length) { const lead = r.notes[0].time; r.notes.forEach(n => { n.time -= lead; }); ctx.coach.recordings.save({ title: freshTitle(ctx.coach.recordings.list().map(x => x.title)), notes: r.notes }); if (show) { ctx.toast('Saved. Find it under Recordings.'); } } else if (show) ctx.toast('Nothing was played, so nothing was saved.');
    if (show) draw();
  }
  function stopPlay() { playing?.scope.close(); playing = null; ctx.audio.stopAll(); piano.clear(); }
  function play(id) {
    const r = ctx.coach.recordings.get(id); if (!r) return; stopPlay(); ctx.audio.unlock(); ctx.listening.pause();
    const sc = scope.child(); playing = { id, scope: sc }; const t0 = performance.now(); let i = 0; const offs = [];
    sc.frame(() => {
      const t = performance.now() - t0;
      while (i < r.notes.length && r.notes[i].time <= t) { const n = r.notes[i++]; ctx.audio.playNote(n.midi, { velocity: n.velocity, dur: n.dur / 1000 }); piano.set(n.midi, 'play'); const v = { midi: n.midi, on: performance.now(), off: 0 }; notes.push(v); offs.push({ n: v, at: n.time + n.dur }); }
      for (const o of [...offs]) if (o.at <= t) { o.n.off = performance.now(); piano.set(o.n.midi, null); offs.splice(offs.indexOf(o), 1); }
      if (i >= r.notes.length && !offs.length) { stopPlay(); ctx.listening.resume({ auto: true }); draw(); }
    });
    sc.interval(() => session.touch(), 10000);
    draw();
  }
  scope.on(document, 'visibilitychange', () => { if (document.hidden) { if (playing) { stopPlay(); draw(); } finishRec(true); } });
  let drawer = null;
  function list() {
    if (drawer) { drawer.remove(); drawer = null; return; }
    drawer = h('aside.drawer', { 'aria-label': 'Recordings' }); act.append(drawer); fillList();
  }
  function fillList() {
    if (!drawer) return; const all = ctx.coach.recordings.list();
    fill(drawer, h('div.row.between', h('h2.d2', 'Recordings'), ib('close', 'Close recordings', list, { kind: '' })), h('p.mute', { style: { margin: '6px 0 12px' } }, 'Only the notes are kept, never sound.'),
      all.length ? all.map(r => h('div.lrow', { style: { gap: '8px' } }, ib(playing?.id === r.id ? 'stop' : 'play', `${playing?.id === r.id ? 'Stop' : 'Play'} ${r.title}`, () => { if (playing?.id === r.id) { stopPlay(); ctx.listening.resume(); draw(); } else play(r.id); fillList(); }, { kind: 'soft' }), h('div.grow', h('div', { style: { 'font-weight': 700, 'line-height': 1.2 } }, r.title), h('div.mute', { style: { 'font-size': '15px' } }, `${new Date(r.date).toLocaleDateString('en', { day: 'numeric', month: 'short' })}, ${clock(r.durationMs)}, ${plural(r.count, 'note')}`)),
        ib('edit', `Rename ${r.title}`, async () => { const t = await askText('Name this recording', r.title); if (t) { ctx.coach.recordings.rename(r.id, t); fillList(); } }, { kind: '' }), ib('trash', `Delete ${r.title}`, async () => { if (await confirmBox('Delete this recording?', `“${r.title}” will be gone for good.`, 'Delete', { danger: true, no: 'Keep it' })) { if (playing?.id === r.id) stopPlay(); ctx.coach.recordings.remove(r.id); fillList(); draw(); } }, { kind: '' }))) : h('p.empty', 'Nothing here yet. Press Record, play, and press Stop.'));
  }
  function draw() {
    const n = ctx.coach.recordings.list().length;
    fill(dock, rec ? h('button.playbtn', { type: 'button', style: { background: 'var(--bad)', color: '#fff' }, onclick: () => finishRec(true) }, icon('stop', 26), 'Stop and save') : playing ? h('button.playbtn', { type: 'button', onclick: () => { stopPlay(); ctx.listening.resume(); draw(); fillList(); } }, icon('stop', 26), 'Stop') : h('button.playbtn', { type: 'button', onclick: startRec }, icon('record', 26), 'Record'), rec ? time : null, h('div.grow'), innerWidth > 900 ? null : segmented([[0, 'Low'], [1, 'Middle'], [2, 'High'], [3, 'Top']], oct, v => { oct = v; drawPiano(); }, { label: 'Part of the keyboard' }), btn(n ? `Recordings (${n})` : 'Recordings', list, { icon: 'more', kind: 'soft' }));
    fillList();
  }
  const act = h('div.act.falling', h('header.top', ib('close', 'Leave', () => ctx.back('practice'), { kind: '' }), h('h1.d', 'Free play'), h('div.grow'), ctx.listening.pill()), h('div', { style: { 'min-height': 0 } }, lane), h('div.dock.split', dock, box));
  fill(el, act); draw(); ctx.listening.begin(scope);
}
