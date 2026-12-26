// First run: note names, how the app listens, a sound check, and straight into the first lesson.
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { btn, link } from './widgets.js';
import { keysArt, appMark, posture } from './art.js';
import { runCheck } from './soundcheck.js';

export function screen(ctx, el, scope) {
  const left = h('div.l.gold-field'), right = h('div.r');
  fill(el, h('div.wel', left, right));
  const art = (from, lit, on) => { const a = keysArt({ from, white: 7, kw: 70, kh: 420, lit, up: 118, handOver: { x: 0, y: 296, scale: 1.55, on } }); a.style.cssText = 'width:118%;max-width:none;position:absolute;top:0;left:0'; return a; };
  const pick = (ic, title, text, fn, pressed) => h('button.pick', { type: 'button', onclick: fn, 'aria-pressed': pressed == null ? null : String(pressed) }, h('span.i', icon(ic, 26)), h('span', h('b', title), h('small', text)), icon('next', 24));
  let inner = scope.child();
  const step = (picture, ...kids) => { inner.close(); inner = scope.child(); fill(left, picture); fill(right, kids); right.scrollTop = 0; right.querySelector('button')?.focus({ preventScroll: true }); };

  const hello = () => step(art(60, { 60: ctx.note(60), 62: ctx.note(62), 64: ctx.note(64) }, [1, 2, 3]),
    h('h1.d0', 'Play your first song today'), h('p.big', { style: { 'max-width': '38ch' } }, 'Fifteen minutes a day at your own piano. Remisolo shows you what to play, listens, and remembers what you find easy and what you don’t.'), h('div', btn('Begin', names, { kind: 'gold xl', after: 'next' })), link('I have a backup from before', () => { ctx.set({ onboarded: true }); ctx.go('settings', { tab: 'backup' }); }));
  const names = () => {
    const choose = v => { ctx.set({ noteNames: v }); listen(); };
    step(art(60, ctx.names === 'letters' ? { 60: 'C', 62: 'D', 64: 'E' } : { 60: 'Do', 62: 'Re', 64: 'Mi' }, []), h('h1.d1', 'What do you call the notes?'), h('p.big', 'You can change this at any time in Settings.'), pick('songs', 'Do Re Mi Fa Sol La Si', 'Used in many countries and in singing', () => choose('solfege')), pick('songs', 'C D E F G A B', 'Used in English books and chord charts', () => choose('letters')));
  };
  const listen = () => step(posturePic(), h('h1.d1', 'How should I hear you?'),
    pick('cable', 'With a USB cable', 'The most exact. Needs a data cable from the piano to the iPad.', cable), pick('mic', 'With the microphone', 'Works right away. Put the iPad on the music stand.', check), pick('practice', 'With the keys on the screen', 'No piano nearby? You can start here too.', () => { ctx.set({ listenWith: 'screen' }); ready(); }),
    h('div.note-msg', icon('lock', 22), h('p', { style: { 'font-size': '15.5px' } }, h('b', 'The microphone is on only while you play. '), 'Sound is never recorded, saved or sent, and nothing about you leaves this iPad. With a cable the microphone stays off.')));
  const cable = async () => { ctx.audio.unlock(); const r = await ctx.connectCable(); if (r === 'connected') { ctx.set({ listenWith: 'auto' }); ready(); } };
  const check = () => {
    ctx.set({ listenWith: 'auto' });
    const box = h('div.col.g24'), acts = h('div.row.wrap'), me = () => inner;
    step(art(60, { 60: ctx.note(60) }, [1]), box, acts);
    const mine = me(); mine.defer(() => { ctx.input.cancelCalibrate?.(); ctx.input.stopListening(); });
    const go = async () => {
      fill(acts, link('Skip the sound check', ready));
      const r = await runCheck(ctx, box, mine); ctx.input.stopListening(); if (mine.closed) return;
      if (r) { fill(box, h('h1.d1', 'I can hear you'), h('p.big', 'Your piano came through clearly. The microphone is off again until you play.')); fill(acts, btn('Continue', ready, { kind: 'gold xl', after: 'next' })); }
      else { const refused = ctx.input.status?.problem === 'refused'; fill(box, h('h1.d1', refused ? 'The microphone is blocked' : 'I couldn’t hear the piano well'), h('p.big', refused ? 'Allow it in the iPad’s Settings under the name of this browser, then try again. Or start with the keys on the screen.' : 'Bring the iPad closer and make sure no headphones are plugged into the piano.')); fill(acts, btn('Try again', go, { kind: 'gold', icon: 'restart' }), btn('Use the screen keys', () => { ctx.set({ listenWith: 'screen' }); ready(); }, { kind: 'soft' }), link('Continue anyway', ready)); }
    };
    go();
  };
  const ready = () => { const l = ctx.music.lessons[0]; step(art(60, { 60: ctx.note(60), 62: ctx.note(62), 64: ctx.note(64) }, [1, 2, 3]), h('h1.d0', 'Ready when you are'), h('p.big', { style: { 'max-width': '36ch' } }, `Your first lesson is short: three keys, three fingers. It ends with a real song.`), h('div.row.wrap', btn('Start the first lesson', () => { ctx.set({ onboarded: true }); ctx.audio.unlock(); const plan = ctx.coach.today().plan.find(p => p.kind === 'lesson' && p.target?.lessonId === l.id); ctx.go('lesson', { lessonId: l.id, planId: plan?.id }, { replace: true }); }, { kind: 'gold xl', icon: 'play' })), link('Look around first', () => { ctx.set({ onboarded: true }); ctx.go('today', {}, { replace: true }); })); };
  const posturePic = () => { const a = posture(); a.style.cssText = 'width:92%;margin:0 auto 60px'; return a; };
  hello();
}
