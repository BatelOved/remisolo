// The half-minute sound check for the microphone.
import { h, fill, createScope } from './dom.js';
import { icon } from './icons.js';
import { btn, dialog } from './widgets.js';

const TEXT = {
  quiet: ['Listening to the room', 'Stay quiet for a moment.'], noise: ['Listening to the room', 'Stay quiet for a moment.'], room: ['Listening to the room', 'Stay quiet for a moment.'],
  done: ['All set', '']
};
/** Runs the check inside `box`. Resolves with the result, or null when it failed or was stopped. */
export async function runCheck(ctx, box, scope) {
  const bar = h('i', { style: { transform: 'scaleX(.05)' } }), title = h('h2.d2', 'One moment'), text = h('p.big', { style: { 'min-height': '3em' } }, 'The iPad may ask for permission to use the microphone. Choose Allow.');
  fill(box, h('div.row', { style: { gap: '18px' } }, h('div', { style: { width: '64px', height: '76px', background: 'var(--gold)', color: '#16161A', 'border-radius': '4px 4px 14px 14px', 'border-top': '7px solid #16161A', display: 'grid', 'place-items': 'center', flex: 'none' } }, icon('mic', 30)), title), text, h('div.bar', { style: { height: '14px' } }, bar));
  let n = 0;
  const onStep = st => {
    if (scope.closed) return; n++;
    const x = typeof st === 'string' ? { step: st } : st ?? {}, id = x.step ?? x.id ?? x.name;
    const midi = x.midi ?? x.ask;
    title.textContent = ctx.tx(x.title) || (midi ? `Play ${ctx.note(midi)}` : TEXT[id]?.[0] ?? 'Keep going');
    text.textContent = ctx.tx(x.text) || (midi ? (x.where ?? `${midi === 60 ? 'The one in the middle of the piano' : midi < 60 ? 'One further to the left' : 'One further to the right'}. Hold it for a second.`) : TEXT[id]?.[1] ?? '');
    bar.style.transform = `scaleX(${x.progress ?? Math.min(0.95, n / 6)})`;
  };
  try {
    ctx.audio.unlock();
    const r = await ctx.input.calibrate(onStep);
    if (scope.closed) return null;
    const st = ctx.input.status ?? {};
    if (!r || st.problem === 'refused' || st.problem === 'unsupported') throw Object.assign(new Error('no microphone'), { code: st.problem });
    const patch = { checkedAt: Date.now() };
    if (Number.isFinite(r.offsetMs)) patch.micOffsetMs = Math.max(-200, Math.min(500, Math.round(r.offsetMs)));
    if (Number.isFinite(r.tuningCents)) patch.tuningCents = Math.max(-100, Math.min(100, Math.round(r.tuningCents)));
    ctx.set(patch);
    bar.style.transform = 'scaleX(1)';
    return r;
  } catch (e) { if (!scope.closed) console.info('Sound check stopped:', e?.message ?? e); return null; }
}
export const soundCheck = ctx => dialog((close, scope) => {
  const box = h('div.col.g16'), acts = h('div.acts');
  scope.defer(() => { ctx.input.cancelCalibrate?.(); ctx.input.stopListening(); });
  const go = async () => {
    fill(acts, btn('Stop', () => close(null), { kind: 'soft' }));
    const r = await runCheck(ctx, box, scope); ctx.input.stopListening(); if (scope.closed) return;
    fill(box, h('h2.d2', r ? 'Remisolo knows your piano' : 'That didn’t work'), h('p.big', r ? (r.noise > 0.5 ? 'The room is rather noisy, so an unclear note may slip through now and then.' : 'The notes came through clearly. The microphone is off again.') : ctx.input.status?.problem === 'refused' ? 'The microphone is blocked. Allow it in the iPad’s Settings under the browser’s name, then try again.' : 'The notes were not clear enough. Bring the iPad closer, check that no headphones are in the piano, and try again.'));
    fill(acts, r ? btn('Done', () => close(r), { kind: 'gold' }) : [btn('Try again', go, { icon: 'restart', kind: 'gold' }), btn('Close', () => close(null), { kind: 'soft' })]);
  };
  go();
  return [box, acts];
}, { label: 'Sound check', sticky: true });
