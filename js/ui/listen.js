// Decides when the app may listen, and shows it. The microphone is only ever opened from here.
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { btn, dialog } from './widgets.js';

/** Every problem the listening part can report: a short label, what it means, and what to do about it. */
export const PROBLEM = {
  refused: { label: 'Microphone blocked', title: 'The microphone is blocked', text: 'The browser is not allowed to use it. Open the iPad’s Settings, find the app you opened Remisolo in (MIDIWeb Browser or Safari) and switch Microphone on. Then come back and tap Try again.' },
  unsupported: { label: 'No microphone', title: 'There is no microphone to use', text: 'This browser gives Remisolo no microphone. On an iPad, open Remisolo in MIDIWeb Browser or Safari. You can still play with a cable or with the keys on the screen.' },
  interrupted: { label: 'Microphone interrupted', title: 'The microphone was interrupted', text: 'Another app took it, for example a call, or the iPad was locked. Close the other app, then tap Try again.' },
  silent: { label: 'Microphone is silent', title: 'The microphone sends no sound', text: 'It is on, but only silence comes in. Close other apps that use the microphone, take off a cover that lies over the iPad, and disconnect headphones. Then tap Try again. If it stays silent, close the browser completely and open Remisolo again.' },
  noisy: { label: 'Noisy room', title: 'It is loud in here', text: 'I hear your piano, but other sounds get mixed in. Turn music and voices down, bring the iPad closer to the piano, or turn the piano up a little. Notes I am not sure about never lower your score.' },
  left: { label: 'Microphone off', title: 'You left the app', text: 'Remisolo stops listening as soon as you go somewhere else. That is on purpose. Tap Try again to go on.' },
  'no-answer': { label: 'No answer from the cable', title: 'The browser did not answer', text: 'It was asked for the piano, but nothing came back. Close any question the browser is still showing, unplug the cable, plug it in again and tap Try again. If that does not help, close the browser app completely and open it again.' }
};
/** Problems that stop listening altogether. */
export const BLOCKED = ['refused', 'unsupported', 'interrupted', 'silent'];
export const problemOf = p => PROBLEM[p] ?? { label: 'Can’t hear the piano', title: 'Remisolo can’t hear your piano', text: 'The browser gave no sound to work with. Close other apps that use the microphone and try again.' };

export function createListening(ctx) {
  const { input } = ctx;
  let owner = null;          // the activity that is allowed to listen now
  let off = false;           // the learner turned listening off here
  let held = false;          // false | 'paused' by the activity, which also goes on by itself | 'left': the app was in the background
  let away = false;          // the app was left since the learner last said go on
  let starting = null;
  const pills = new Set();

  const want0 = () => owner && !off && ctx.settings.listenWith !== 'screen', want = () => want0() && !held;
  async function apply() {
    if (want()) {
      if (starting) return starting;
      starting = (async () => { try { await input.startListening({ mic: true }); } catch { /* the status carries the reason */ } })(); draw();
      await starting; starting = null;
      if (!want()) input.stopListening();
    } else input.stopListening();
    draw();
  }
  // stopListening() clears the reason, so it is kept for the label while the song is paused.
  let blocked = null;
  function stopNow(why) { held = why; const p = input.status?.problem ?? null; blocked = want0() && !(p === 'interrupted' && away) ? p : null; input.stopListening(); draw(); }

  const api = {
    /** Lets one activity listen until its scope closes. onBackground runs when the app is hidden. */
    begin(scope, { onBackground } = {}) {
      const me = { onBackground };
      owner = me; held = false; away = false; if (ctx.settings.listenWith === 'screen') off = true;
      scope.defer(() => { if (owner === me) { owner = null; input.stopListening(); draw(); } });
      return apply();
    },
    /** A new screen: a microphone turned off on the last one may be used again. */
    reset() { off = false; held = false; away = false; },
    pause: () => stopNow('paused'),
    /** auto: the activity goes on without a tap. After the app was left that needs a tap first. */
    resume({ auto = false } = {}) { if (!owner) return; if (!auto) away = false; if (away || document.hidden) { stopNow('left'); return; } held = false; return apply(); },
    get active() { return !!want(); },
    pill() {
      const el = h('div.pill', { role: 'status' }); pills.add(el); drawOne(el);
      return el;
    }
  };
  function drawOne(el) {
    const s = input.status ?? {}, cable = s.source === 'cable';
    el.className = 'pill'; el.style.paddingRight = '';
    // Who chose the keys on the screen needs no word about the microphone.
    el.style.display = ctx.settings.listenWith === 'screen' && !cable && !s.micOn ? 'none' : '';
    if (cable) { el.classList.add('cable'); fill(el, icon('cable', 20), h('span', 'Cable connected')); return; }
    if (s.micOn) { el.classList.add('on'); fill(el, h('i.dot'), h('span', s.problem === 'noisy' ? PROBLEM.noisy.label : 'Microphone on'), s.problem === 'noisy' ? h('button', { type: 'button', onclick: () => help() }, 'Tips') : null, h('button', { type: 'button', onclick: () => { off = true; apply(); } }, 'Turn off')); return; }
    el.classList.add('off');
    if (want() && (starting || !s.problem && input.micOpening)) { fill(el, h('i.dot'), h('span', 'Starting the microphone…')); return; }
    const issue = want() ? s.problem : held && want0() ? blocked : null;
    if (issue && issue !== 'no-answer') { fill(el, icon('micOff', 20), h('span', problemOf(issue).label), h('button', { type: 'button', onclick: () => help({ problem: issue }) }, 'Fix')); return; }
    if (!owner && !off) { el.style.paddingRight = '16px'; fill(el, icon('micOff', 20), h('span', 'Microphone off until you play')); return; }
    // Paused: it comes back when the learner goes on, not before.
    if (held === 'paused' && !off) { el.style.paddingRight = '16px'; fill(el, icon('micOff', 20), h('span', owner?.onBackground ? 'Microphone off until you go on' : 'Microphone off')); return; }
    fill(el, icon('micOff', 20), h('span', 'Microphone off'), h('button', { type: 'button', onclick: () => { off = false; if (held !== 'paused') { held = false; away = false; } if (held) draw(); else apply(); } }, 'Turn on'));
  }
  function draw() { for (const p of pills) if (p.isConnected || !p.dataset.seen) { if (p.isConnected) p.dataset.seen = '1'; drawOne(p); } else pills.delete(p); }

  /** Explains what is wrong and offers a way on. resume: carries on with the paused song after the answer. */
  async function help({ problem, resume } = {}) {
    const kind = problem ?? input.status?.problem, x = problemOf(kind), noisy = kind === 'noisy';
    const pick = await dialog(close => [
      h('h2.d2', x.title), h('p', x.text), resume ? h('p', h('b', 'Your song is paused. '), 'Nothing is lost.') : null,
      h('p.mute', 'A USB cable hears every key exactly. Without a piano nearby you can play on the keys on the screen.'),
      h('div.acts', noisy ? btn('OK, go on', () => close(null), { kind: 'gold' }) : btn('Try again', () => close('again'), { icon: 'mic', kind: 'gold' }), btn('Connect a cable', () => close('cable'), { icon: 'cable', kind: 'soft' }), btn('Use the screen keys', () => close('screen'), { kind: 'soft' }))
    ], { label: x.title });
    if (pick === 'again') { off = false; if (resume) resume(); else { held = false; away = false; await apply(); } }
    if (pick === 'cable' && await ctx.connectCable() === 'connected') resume?.();
    if (pick === 'screen') { off = true; if (resume) resume(); else apply(); }
  }
  api.help = help;

  input.on('status', draw);
  const hide = () => { if (!owner) { input.stopListening(); return; } const wasOn = !held; away = true; stopNow(held === 'paused' ? 'paused' : 'left'); if (wasOn) owner.onBackground?.(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else if (held === 'left' && want0() && !owner.onBackground && input.status?.source !== 'cable') ctx.toast('The microphone went off when you left. Tap “Turn on” to go on.', 6000, { top: true }); });
  addEventListener('pagehide', hide);
  return api;
}
