// The half-minute sound check for the microphone.
import { h, fill, createScope } from './dom.js';
import { icon } from './icons.js';
import { btn, dialog } from './widgets.js';
import { PROBLEM } from './listen.js';
import { APP_VERSION } from './pianocheck.js';
import { heardWrong } from './words.js';

const WHERE = { 60: 'It is in the middle of the piano, left of a group of two black keys.', 67: 'Four white keys further to the right.', 52: 'Now to the left: the second white key right of the lower {C3}.', 72: 'And now the next {C5}, to the right of the middle.' };
/** Runs the check inside `box`. Resolves with { ok: true, ...result }, { ok: false, problem } or null when it was stopped. */
export async function runCheck(ctx, box, scope) {
  const bar = h('i', { style: { transform: 'scaleX(.05)' } }), title = h('h2.d2', 'One moment'), text = h('p.big', { style: { 'min-height': '3em' } }, 'The iPad may ask for permission to use the microphone. Choose Allow.');
  fill(box, h('div.row', { style: { gap: '18px' } }, h('div', { style: { width: '64px', height: '76px', background: 'var(--gold)', color: '#16161A', 'border-radius': '4px 4px 14px 14px', 'border-top': '7px solid #16161A', display: 'grid', 'place-items': 'center', flex: 'none' } }, icon('mic', 30)), title), text, h('div.bar', { style: { height: '14px' } }, bar));
  const say = (t, x, p) => { title.textContent = t; text.textContent = x; bar.style.transform = `scaleX(${p})`; };
  let left = document.hidden; scope.on(document, 'visibilitychange', () => { if (document.hidden) left = true; });
  const onStep = x => {
    if (scope.closed) return;
    if (x.kind === 'quiet') say('Listening to the room', 'Stay quiet for a moment.', 0.1);
    if (x.kind === 'delay') say('Five small ticks', 'The iPad plays them and listens to itself. If you hear nothing, turn the volume up.', 0.85);
    if (x.kind === 'key') say(`Play ${ctx.note(x.midi)}`, `${ctx.tx(WHERE[x.midi] ?? '')} Press it once and hold it.`, 0.2 + 0.6 * x.index / x.count);
    if (x.kind === 'wrong') text.textContent = `I heard ${ctx.note(x.heard, true)}. Please play ${ctx.note(x.midi, true)} once more. ${ctx.tx(WHERE[x.midi] ?? '')}`;
    if (x.kind === 'heard') { title.textContent = x.ok ? 'Got it' : x.heard ? heardWrong(x.midi, x.heard, m => ctx.note(m)) : 'I heard nothing'; text.textContent = x.ok ? 'Thank you.' : 'No problem, on to the next one.'; }
  };
  try {
    ctx.audio.unlock();
    const r = await ctx.input.calibrate(onStep);
    if (scope.closed) return null;
    const st = ctx.input.status ?? {};
    if (!r || r.ok === false) return { ok: false, problem: left ? 'left' : st.problem ?? null, keys: r?.keys, losses: r?.losses };
    const patch = { checkedAt: Date.now() };
    if (r.delayFound !== false && Number.isFinite(r.offsetMs)) patch.micOffsetMs = Math.max(-200, Math.min(500, Math.round(r.offsetMs)));
    if (Number.isFinite(r.tuningCents)) patch.tuningCents = Math.max(-100, Math.min(100, Math.round(r.tuningCents)));
    ctx.set(patch);
    bar.style.transform = 'scaleX(1)';
    return { ...r, ok: true };
  } catch (e) {
    if (scope.closed) return null;
    return { ok: false, problem: left ? 'left' : PROBLEM[e?.code] ? e.code : ctx.input.status?.problem ?? null, why: e?.code ?? e?.message };
  }
}
export const soundCheck = ctx => dialog((close, scope) => {
  const box = h('div.col.g16'), acts = h('div.acts');
  scope.defer(() => { ctx.input.cancelCalibrate?.(); ctx.input.stopListening(); });
  const go = async () => {
    fill(acts, btn('Stop', () => close(null), { kind: 'soft' }));
    const r = await runCheck(ctx, box, scope); ctx.input.stopListening(); if (scope.closed || !r) return;
    const x = PROBLEM[r.problem];
    fill(box, h('h2.d2', r.ok ? 'Remisolo knows your piano' : x?.title ?? 'That didn’t work'), h('p.big', r.ok ? (r.noise > 0.03 ? 'The room is rather noisy, so an unclear note may slip through now and then.' : r.delayFound === false ? 'The notes came through clearly. I couldn’t hear my own ticks, so I use the usual delay. If right notes are marked late, turn the iPad’s volume up and repeat this check.' : 'The notes came through clearly. The microphone is off again.') : x ? x.text : 'The notes were not clear enough. Bring the iPad closer, check that no headphones are in the piano, and try again.'), r.keys?.length ? h('p', r.keys.map(k => `${ctx.note(k.midi, true)}: ${k.heard === k.midi ? 'heard' : k.heard ? `heard ${ctx.note(k.heard, true)}` : 'nothing heard'}`).join(' · ') + (r.losses?.length ? ` · microphone taken away and reopened: ${r.losses.join(', ')}` : '')) : r.why && !x ? h('p.mute', `Reason: ${r.why}`) : null, h('p.mute', `Remisolo ${APP_VERSION}`));
    fill(acts, r.ok ? btn('Done', () => close(r), { kind: 'gold' }) : [btn('Try again', go, { icon: 'restart', kind: 'gold' }), btn('Close', () => close(null), { kind: 'soft' })]);
  };
  go();
  return [box, acts];
}, { label: 'Sound check', sticky: true });
