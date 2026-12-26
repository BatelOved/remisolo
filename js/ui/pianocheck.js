// "Check my piano": nine things to play, then a plain answer about what arrives. Works by cable and by microphone.
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, dialog } from './widgets.js';
import { createPiano, rangeFor } from './piano.js';
import { BLOCKED, problemOf } from './listen.js';
import { soundCheck } from './soundcheck.js';

export const APP_VERSION = '1.4';
const STEPS = [
  { keys: [60], where: 'In the middle of the piano, left of a group of two black keys.' }, { keys: [62], where: 'One key to the right.' }, { keys: [64], where: 'One more to the right.' },
  { keys: [65], where: 'And the next one.' }, { keys: [67], where: 'One more.' }, { keys: [64], where: 'Back two keys to the left.' },
  { keys: [52], where: 'The same note, but lower: seven keys to the left.' }, { keys: [76], where: 'And now the high one, far to the right.' }, { keys: [60, 64, 67], where: 'Three keys at the same time, in the middle.' }
];

/** The answer as text, for copying. */
export function checkReport({ rows, name, source, device, delay, lag, noise, rate, problem, screen, browser, date, flow = null, trail = [], losses = [] }) {
  const list = l => l.length ? l.map(name).join(' ') : 'nothing';
  return [
    `Remisolo ${APP_VERSION}, Check my piano, ${date}`,
    `Listening: ${source}${device ? ` (${device})` : ''}`,
    `Asked > heard: ${rows.map(r => `${list(r.keys)} > ${list(r.heard)}`).join(', ')}`,
    `Delay: ${delay == null ? 'not measured' : `${delay} ms`}${lag == null ? '' : `, arrives after ${lag} ms`}`,
    `Room noise: ${noise ?? 'not measured'}`, `Sample rate: ${rate ? `${rate} Hz` : 'unknown'}`, `Problem: ${problem ?? 'none'}`, `Screen: ${screen}`, `Browser: ${browser}`,
    ...(rows.some(r => r.sound) ? ['Measurements (numbers only, no sound):', ...rows.map(r => `${list(r.keys)}: ${r.sound ? `${r.sound.level} dB over ${r.sound.floor}, breaks ${r.sound.clicks}, tones ${r.sound.tones.map(t => `${t.hz}(${t.db})`).join(' ') || 'none'}` : 'nothing measured'}; ideas ${r.ideas?.join(' ') || 'none'}`)] : []),
    ...(trail.length ? [`Microphone opened by: ${trail.map(t => `${t.way} ${t.ok ? 'works' : 'silent'} (peak ${t.peak ? `${Math.round(20 * Math.log10(t.peak))} dB` : 'none'}, engine ${t.engine}, ${t.rate} Hz${t.muted ? ', muted' : ''}, ${t.ms} ms)`).join('; ')}`] : []),
    ...(losses.length ? [`Microphone taken away: ${losses.join(', ')}`] : []),
    ...(flow ? [`Stream: ${Object.entries(flow).map(([k, v]) => `${k} ${v}`).join(', ')}`] : [])
  ].join('\n');
}
export const rowOk = r => r.heard.length === r.keys.length && r.keys.every(m => r.heard.includes(m));

export function screen(ctx, el, scope) {
  const body = h('div', { style: { 'min-height': 0 } }), dock = h('div.dock');
  fill(el, h('div.act', h('header.top', ib('close', 'Leave', () => ctx.back('settings'), { kind: '' }), h('h1.d', 'Check my piano'), h('div.grow'), ctx.listening.pill()), body, dock));
  ctx.wake(scope);
  const how = () => { const s = ctx.input.status ?? {}; return s.source === 'cable' ? 'cable' : ctx.settings.listenWith === 'screen' ? 'keys on the screen' : 'microphone'; };
  let run = null;

  function intro() {
    fill(dock);
    fill(body, h('div.task', h('h1.d0', 'Nine things to play'), h('p.big', { style: { 'max-width': '42ch' } }, 'I say what to play, you play it, and at the end you see what arrived. It takes about a minute.'),
      h('p', { style: { 'font-weight': 700 } }, how() === 'cable' ? 'The cable is connected.' : how() === 'microphone' ? 'I listen with the microphone. It goes off again at the end.' : 'I listen to the keys on the screen.'),
      h('div.row.wrap', { style: { 'justify-content': 'center' } }, btn('Start', start, { icon: 'play', kind: 'gold xl' }), how() === 'cable' ? null : btn('Connect a cable', async () => { await ctx.connectCable(); if (!scope.closed && !run) intro(); }, { icon: 'cable', kind: 'soft' }))));
  }

  function start() {
    ctx.audio.unlock(); run?.close(); run = scope.child();
    const mine = run, rows = [], lags = [], ideas = []; let probe = null, flow = null; const [from, to] = rangeFor([52, 76], innerWidth > 900 ? 17 : 14);
    let at = -1, open = false, problem = null, source = how(), device = null, asked = 0;
    const piano = createPiano({ from, to, names: ctx.names, show: 'all', onDown: m => ctx.input.press(m), onUp: m => ctx.input.release(m) });
    const ask = h('div.ask'), where = h('p.big'), reply = h('div.reply', { role: 'status' }), pips = h('div.pips', { 'aria-hidden': 'true' }, STEPS.map(() => h('i')));
    const none = btn('Nothing happened', () => take([]), { kind: 'soft' });
    fill(body, h('div.task', ask, where, reply, pips, none)); fill(dock, h('div.keysbox', piano.el));
    let got = [];
    const look = () => { const s = ctx.input.status ?? {}; if (document.hidden) return; /* leaving the app is no fault of the microphone */ if (s.source !== 'none') source = s.source === 'cable' ? 'cable' : 'microphone'; device = s.device ?? device; if (s.problem) problem = s.problem; if (BLOCKED.includes(s.problem) && ctx.listening.active && !asked) { asked = 1; ctx.listening.help().then(() => { asked = 0; }); } };
    mine.listen(ctx.input, 'status', look); Promise.resolve(ctx.listening.begin(mine)).then(() => { if (run === mine && !mine.closed) { look(); probe = ctx.input.probe?.() ?? null; probe?.mark(); } });
    mine.listen(ctx.input, 'note', e => {
      if (e.type === 'on' && e.source === 'mic') ideas.push(`${ctx.note(e.midi, true)}@${(e.confidence ?? 1).toFixed(2)}`);
      if (e.type !== 'on' || !open) return;
      if ((e.confidence ?? 1) < 0.5) { reply.className = 'reply'; reply.textContent = 'I heard something, but not clearly. Once more?'; return; }
      if (e.source !== 'screen') lags.push(performance.now() - e.time);
      if (!got.includes(e.midi)) got.push(e.midi);
      const want = STEPS[at].keys;
      if (want.length === 1) take(got); else { reply.className = 'reply'; reply.textContent = got.map(m => ctx.note(m)).join(', '); if (want.every(m => got.includes(m))) take(got); else if (got.length === 1) { const n = at; mine.timeout(() => { if (open && at === n) take(got); }, 2500); } }
    });
    function next() {
      if (at >= 0 && probe) { rows[at].sound = probe.describe(); rows[at].ideas = ideas.slice(0, 8); flow = probe.flow(); }
      ideas.length = 0; probe = ctx.input.probe?.() ?? probe; probe?.mark();   // a new one after the microphone was opened again
      at++; got = []; piano.clear(); reply.textContent = '';
      if (at >= STEPS.length) { probe?.stop(); mine.close(); done({ rows, lags, problem, source, device, flow }); return; }
      const s = STEPS[at]; [...pips.children].forEach((p, i) => p.classList.toggle('now', i === at));
      fill(ask, s.keys.length > 1 ? 'Together: ' : 'Play ', s.keys.map((m, i) => [i ? ' ' : '', h('em', { class: 'pop' }, ctx.note(m))])); where.textContent = s.where;
      s.keys.forEach(m => piano.set(m, 'hint')); ctx.input.setExpected?.([]);   // no hints for the listener: this is a test
      open = true; none.disabled = false;
    }
    function take(heard) {
      if (!open) return; open = false; none.disabled = true;
      const row = { keys: STEPS[at].keys, heard: [...heard].sort((a, b) => a - b) }, ok = rowOk(row); rows.push(row);
      const pip = pips.children[at]; pip.className = ok ? 'ok' : 'bad'; pip.append(icon(ok ? 'check' : 'cross', 16)); piano.clear(); heard.forEach(m => piano.set(m, row.keys.includes(m) ? 'ok' : 'bad'));
      reply.className = `reply ${ok ? 'ok pop' : ''}`; fill(reply, ok ? icon('check', 26) : null, heard.length ? `I heard ${heard.map(m => ctx.note(m, !ok)).join(', ')}.` : 'Noted. On to the next one.');
      mine.timeout(next, 1000);
    }
    next();
  }

  function done({ rows, lags, problem, source, device, flow }) {
    const good = rows.filter(rowOk).length, silent = rows.every(r => !r.heard.length), mic = source === 'microphone', cable = source === 'cable', s = ctx.settings;
    const text = checkReport({ rows, name: m => ctx.note(m, true), source, device, delay: mic ? s.micOffsetMs ?? null : cable ? 0 : null, lag: lags.length ? Math.round(lags.reduce((a, b) => a + b, 0) / lags.length) : null, noise: mic ? (problem === 'noisy' ? 'loud' : 'normal') : 'not used', rate: ctx.audio.context?.sampleRate, problem, screen: `${innerWidth} x ${innerHeight}`, browser: navigator.userAgent, date: new Date().toLocaleDateString('en-CA'), flow, trail: mic ? ctx.input.micTrail ?? [] : [], losses: mic ? ctx.input.micLosses ?? [] : [] });
    const copy = async () => { try { await navigator.clipboard.writeText(text); ctx.toast('Copied. Paste it wherever you need it.'); } catch { showText(text); } };
    const title = good === rows.length ? 'Everything arrives' : silent ? 'No keys arrived' : good >= 7 ? 'Nearly everything arrives' : 'Some keys are not heard right';
    const advice = good === rows.length ? (cable ? 'The cable works. Every key comes through exactly.' : mic ? 'The microphone hears your piano well.' : 'The keys on the screen work. Run this once more with your piano when it is near.')
      : silent ? (cable ? 'Pull the cable out, switch the piano on, plug it in again and repeat the check.' : problem ? problemOf(problem).text : mic ? 'Move the iPad closer, take headphones out of the piano, turn it up, and repeat the check.' : 'Tap the gold keys on the screen, or choose the microphone in Settings.')
        : mic ? 'Bring the iPad closer to the piano and do the sound check. Very low notes and chords are the hardest to hear; a cable solves that.' : 'Play one key at a time, just the gold one, and repeat the check.';
    fill(dock);
    fill(body, h('div.checkres', h('section.gold-field', h('h1.d1', title), h('p.big', advice), h('div.row.wrap', { style: { 'margin-top': 'auto' } }, btn('Copy results', copy, { icon: 'copy', kind: 'ink' }), btn('Once more', start, { icon: 'restart', kind: 'line' })), h('div.row.wrap', mic && good < rows.length ? btn('Sound check', () => soundCheck(ctx), { icon: 'mic', kind: 'line' }) : null, btn('Done', () => ctx.back('settings'), { kind: 'line' }))),
      h('section', h('h2.d3', `${good} of ${rows.length} right`), h('ul.checklist', rows.map(r => { const ok = rowOk(r); return h('li', h('span', { style: { color: `var(--${ok ? 'ok' : 'bad'})` } }, icon(ok ? 'check' : 'cross', 22)), h('b', r.keys.map(m => ctx.note(m, r.keys.length < 2)).join(' ')), h('span', ok ? 'heard' : r.heard.length ? `heard ${r.heard.map(m => ctx.note(m, true)).join(' ')}` : 'nothing came')); })), h('details.checkmore', h('summary', 'Details'), h('pre.checktext', text)))));
  }
  const showText = text => dialog(close => { const t = h('textarea.search', { rows: '9', readonly: true, 'aria-label': 'Results', style: { width: '100%', padding: '14px', resize: 'none' } }); t.value = text; setTimeout(() => { t.focus(); t.select(); }, 50); return [h('h2.d2', 'Copy this text'), t, h('div.acts', btn('Done', () => close()))]; }, { label: 'Results' });
  intro();
}
