// Decides when the app may listen, and shows it. The microphone is only ever opened from here.
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { btn, dialog } from './widgets.js';

export function createListening(ctx) {
  const { input } = ctx;
  let owner = null;          // the activity that is allowed to listen now
  let off = false;           // the learner turned listening off here
  let held = false;          // paused, or the app was in the background
  let starting = false;
  const pills = new Set();

  const want = () => owner && !off && !held && ctx.settings.listenWith !== 'screen';
  async function apply() {
    if (want()) {
      if (starting) return;
      starting = true; draw();
      try { await input.startListening({ mic: true }); } catch { /* the status carries the reason */ }
      starting = false;
      if (!want()) input.stopListening();
    } else input.stopListening();
    draw();
  }
  function stopNow() { held = true; input.stopListening(); draw(); }

  const api = {
    /** Lets one activity listen until its scope closes. onBackground runs when the app is hidden. */
    begin(scope, { onBackground } = {}) {
      const me = { onBackground };
      owner = me; held = false; if (ctx.settings.listenWith === 'screen') off = true; apply();
      scope.defer(() => { if (owner === me) { owner = null; input.stopListening(); draw(); } });
    },
    /** A new screen: a microphone turned off on the last one may be used again. */
    reset() { off = false; held = false; },
    pause: stopNow,
    resume() { if (!owner) return; held = false; return apply(); },
    get active() { return !!want(); },
    pill() {
      const el = h('div.pill', { role: 'status' }); pills.add(el); drawOne(el);
      return el;
    }
  };
  function drawOne(el) {
    const s = input.status ?? {}, cable = s.source === 'cable';
    el.className = 'pill'; el.style.paddingRight = '';
    if (cable) { el.classList.add('cable'); fill(el, icon('cable', 20), h('span', 'Cable connected')); return; }
    if (s.micOn) { el.classList.add('on'); fill(el, h('i.dot'), h('span', s.problem === 'noisy' ? 'Listening, noisy room' : 'Microphone on'), h('button', { type: 'button', onclick: () => { off = true; apply(); } }, 'Turn off')); return; }
    el.classList.add('off');
    if (starting && want()) { fill(el, h('i.dot'), h('span', 'Starting the microphone…')); return; }
    if (s.problem && want()) { fill(el, icon('micOff', 20), h('span', s.problem === 'refused' ? 'Microphone blocked' : 'Can’t hear the piano'), h('button', { type: 'button', onclick: help }, 'Fix')); return; }
    if (!owner && !off) { el.style.paddingRight = '16px'; fill(el, icon('micOff', 20), h('span', 'Microphone off until you play')); return; }
    fill(el, icon('micOff', 20), h('span', 'Microphone off'), h('button', { type: 'button', onclick: () => { off = false; held = false; if (ctx.settings.listenWith === 'screen') ctx.set({ listenWith: 'auto' }); apply(); } }, 'Turn on'));
  }
  function draw() { for (const p of pills) if (p.isConnected || !p.dataset.seen) { if (p.isConnected) p.dataset.seen = '1'; drawOne(p); } else pills.delete(p); }

  async function help() {
    const s = input.status ?? {};
    const pick = await dialog(close => [
      h('h2.d2', s.problem === 'refused' ? 'The microphone is blocked' : 'Remisolo can’t hear your piano'),
      h('p', s.problem === 'refused'
        ? 'The browser said no. Open the iPad’s Settings, find MIDIWeb Browser (or Safari), and switch Microphone on. Then come back and try again.'
        : s.problem === 'interrupted' ? 'Another app took the microphone, for example a call. Close it and try again.'
          : 'This browser gave no sound to work with. Close other apps that use the microphone and try again.'),
      h('p.mute', 'A USB cable works too, and is more exact. Or play on the keys on the screen for now.'),
      h('div.acts', btn('Try again', () => close('again'), { icon: 'mic' }), btn('Connect a cable', () => close('cable'), { icon: 'cable', kind: 'soft' }), btn('Use the screen keys', () => close('screen'), { kind: 'soft' }))
    ], { label: 'Microphone help' });
    if (pick === 'again') { held = false; off = false; apply(); }
    if (pick === 'cable') await ctx.connectCable();
    if (pick === 'screen') { off = true; apply(); }
  }
  api.help = help;

  input.on('status', draw);
  const hide = () => { if (!owner) { input.stopListening(); return; } const wasOn = !held; stopNow(); if (wasOn) owner.onBackground?.(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else if (owner && held && !owner.onBackground) ctx.toast('The microphone went off when you left. Tap “Turn on” to go on.', 6000); });
  addEventListener('pagehide', hide);
  return api;
}
