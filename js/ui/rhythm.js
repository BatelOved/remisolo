// Clapping a rhythm on one key: count-in, tap along, then see which taps were on time.
import { h, fill, svg, clamp } from './dom.js';
import { icon } from './icons.js';
import { engrave } from './engrave.js';
import { btn, countKeys } from './widgets.js';
import { parseVersion } from '../core/notation.js';

/** options: pattern "q q h | ...", tempo, time, onDone({ok, total}) */
export function rhythmGame(ctx, scope, { pattern, tempo = 80, time = [4, 4], onDone, onTouch }) {
  const text = pattern.trim().replace(/\|\s*$/, '').trim().split(/\s+/).map(t => t === '|' ? t : /^R/.test(t) ? t : `B4${t}`).join(' ');
  const version = parseVersion({ id: 'rhythm', title: 'Rhythm', time, key: 'C', tempo, versions: { r: { R: text } } }, 'r'), notes = version.notes;
  const beat = 60000 / tempo, music = h('div'), track = h('div.rtrack', { 'aria-hidden': 'true' }), head = h('b'), reply = h('div.reply', { role: 'status' }), action = h('div.row', { style: { 'justify-content': 'center' } });
  const width = Math.min(860, (document.querySelector('.stage')?.clientWidth ?? 900) - 60);
  const eng = engrave(version, { width, sp: 15, rhythm: true, fingers: false, numbers: false, fill: true, label: 'Rhythm to play' });
  music.append(svg(eng.svg));
  const marks = notes.map(n => h('i', { style: { left: `${n.start / version.length * 100}%`, width: `calc(${n.dur / version.length * 100}% - 4px)` } }));
  track.append(...marks, head); track.style.width = '100%';
  const cue = h('div.count');
  const pad = h('button.tapkey', { type: 'button', 'aria-label': 'Tap the rhythm here' }, 'Tap here, or play any key');
  let run = null; const byEar = () => ctx.settings.listenWith !== 'screen' && ctx.input.status?.source !== 'cable';
  const idle = () => { fill(action, btn('Listen', () => go(true), { icon: 'ear', kind: 'soft' }), btn('Start', () => go(false), { icon: 'play', kind: 'gold' })); };
  function go(demo) {
    run?.close(); run = scope.child(); const mine = run; ctx.audio.unlock();
    if (!demo) ctx.listening.begin(run, { onBackground: stop });
    marks.forEach(m => m.className = ''); reply.textContent = demo ? 'Listen to the rhythm.' : 'Wait for the count, then play.'; reply.className = 'reply';
    fill(action, btn('Stop', stop, { icon: 'stop', kind: 'soft' }));
    const p = ctx.audio.createPlayer(version, { tempo, hands: demo ? ['R'] : [], band: false, click: demo || !byEar(), loop: null, countIn: 1, countInClick: demo || !byEar() }), hits = notes.map(() => null);   // with the microphone the count is only shown, so the app does not hear itself
    run.defer(() => { p.stop(); fill(cue); });
    const unit = 4 / time[1] * (time[1] === 8 && time[0] % 3 === 0 && time[0] > 3 ? 3 : 1), total = Math.round(version.barLen / unit); let extra = 0, last = -1, ended = false;
    const tap = at => {
      if (demo || ended) return; onTouch?.();
      const q = p.timeToPosition(at), win = clamp(190 / beat, 0.22, 0.42);
      const i = notes.map((n, i) => ({ i, d: q - n.start })).filter(x => hits[x.i] == null && Math.abs(x.d) < win).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
      if (i) { hits[i.i] = i.d; marks[i.i].className = 'ok'; } else if (q > -0.4) extra++;
    };
    run.listen(ctx.input, 'note', e => { if (e.type === 'on') tap(e.time); });
    run.on(pad, 'pointerdown', e => { e.preventDefault(); pad.classList.add('down'); ctx.audio.playNote(60, { velocity: 70, dur: 0.25 }); tap(performance.now()); });
    run.on(pad, 'keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tap(performance.now()); } });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) run.on(pad, t, () => pad.classList.remove('down'));
    const end = () => {
      if (ended) return; ended = true;
      const ok = hits.filter(x => x != null).length; mine.close(); 
      if (demo) { reply.textContent = 'Your turn.'; idle(); return; }
      hits.forEach((x, i) => { marks[i].className = x == null ? 'bad' : 'ok'; });
      const good = ok >= Math.ceil(notes.length * 0.8) && extra <= Math.max(1, notes.length * 0.25), off = hits.filter(x => x != null), avg = off.reduce((a, b) => a + b, 0) / (off.length || 1) * beat;
      reply.className = `reply pop ${good ? 'ok' : ''}`; fill(reply, good ? icon('check', 28) : null, good ? 'Right in time.' : ok < notes.length / 2 ? 'Listen once, then try again.' : avg > 60 ? 'A touch late. Feel the click coming.' : avg < -60 ? 'A touch early. Let the click lead.' : `${ok} of ${notes.length} in time. Once more?`);
      fill(action, btn('Again', () => go(false), { icon: 'restart', kind: good ? 'soft' : 'gold' }), good ? btn('Next', () => onDone({ ok, total: notes.length }), { after: 'next', kind: 'gold' }) : btn('Move on', () => onDone({ ok, total: notes.length }), { kind: 'soft' }));
    };
    p.on('end', () => run === mine && end());
    run.frame(() => { const q = p.position(); head.style.transform = `translate3d(${clamp(q / version.length, 0, 1) * track.clientWidth}px,0,0)`; const n = q < 0 ? Math.ceil(-q / unit - 0.02) : 0; if (n !== last) { last = n; fill(cue, n > 0 ? countKeys(Array.from({ length: total }, (_, i) => i + 1), total - n) : null); } if (q > version.length + 0.6) end(); });
    p.start();
  }
  function stop() { run?.close(); reply.textContent = ''; marks.forEach(m => m.className = ''); head.style.transform = ''; idle(); }
  const el = h('div.task', { style: { position: 'relative' } }, h('p.big', 'Play this rhythm on any key'), h('div', { style: { width: `${width}px`, 'max-width': '100%' } }, music, track), cue, reply, action);
  idle();
  return { el, pad: h('div.keysbox.small', { style: { background: '#16161A', padding: '5px 3px 0' } }, pad) };
}
