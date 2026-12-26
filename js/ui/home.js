// Today: the daily session on the gold field, streak and goals beside it.
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, bar, dialog, link } from './widgets.js';
import { ring } from './art.js';

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let rescueAsked = null;

export function screen(ctx, el, scope) {
  const { coach } = ctx;
  let timer = 0, shown = '';
  const draw = () => {
    const t = coach.today(); shown = t.day; const next = t.next ?? coach.next?.();
    fill(el, h('div.home', hero(ctx, t, next), side(ctx, t)));
  };
  draw();
  scope.listen(coach, 'change', () => { clearTimeout(timer); timer = setTimeout(() => { if (!scope.closed) draw(); }, 60); });
  scope.on(document, 'visibilitychange', () => { if (!document.hidden) { draw(); rescue(ctx); } });
  // At midnight a new day begins, also on a page that stays open.
  scope.interval(() => { if (!document.hidden && coach.today().day !== shown) { draw(); rescue(ctx); } }, 15000);
  rescue(ctx);
}

function meter(t) {
  const per = t.goal / 15, m = (t.activeMs ?? t.minutes * 60000) / 60000 / per;
  const keys = Array.from({ length: 15 }, (_, i) => h('i', { style: { '--p': Math.max(0, Math.min(1, m - i)).toFixed(3) } }));
  const blacks = [1, 2, 4, 5, 6, 8, 9, 11, 12, 13].map(i => h('b', { style: { left: `calc(${i} * (100% + 3px) / 15)` } }));
  return h('div.meter', { role: 'img', 'aria-label': `${t.minutes} of ${t.goal} minutes practiced today` }, keys, blacks);
}

function hero(ctx, t, next) {
  const started = t.minutes > 0 || t.plan.some(p => p.done), left = Math.max(0, t.goal - t.minutes), all = t.plan.every(p => p.done);
  const first = !started && !ctx.coach.progress().totals.songsPlayed;
  const title = t.done ? ['Done.', h('br'), 'Keep going?'] : ['Today’s', h('br'), `${t.goal} minutes`];
  const target = t.done || all ? next : t.plan.find(p => !p.done);
  const more = t.done && ctx.coach.keepGoing?.()?.length ? ctx.coach.keepGoing() : null, ahead = more ? ctx.coach.tomorrow?.() : null;
  return h('section.hero.gold-field',
    h('h1.d0', title), meter(t),
    h('p', { style: { 'font-weight': 600 } }, t.done ? `${plural(t.minutes, 'minute')} at the piano today. Everything more is extra.` : started ? `${t.minutes ? `${plural(t.minutes, 'minute')} done` : 'Started'}, ${left} to go.` : 'One key for every minute. Fill them all to keep your streak.'),
    more ? h('div.choices', { role: 'group', 'aria-label': 'What next' }, more.map(p => h('button', { type: 'button', onclick: () => ctx.open(p) }, h('span', h('span.t', ctx.tx(p.title)), h('span.r', ctx.tx(p.reason))), icon(p.kind === 'free' ? 'practice' : 'play', 28)))) : h('ol.plan', { 'aria-label': 'Today’s plan' }, t.plan.map(p => h('li', { class: p.done ? 'done' : '' },
      h('button', { type: 'button', onclick: () => ctx.open(p) }, h('span.tick', p.done ? icon('check', 18) : null), h('span', h('span.t', { style: { display: 'block' } }, ctx.tx(p.title)), h('span.r', ctx.tx(p.reason))), h('span', { style: { 'font-weight': 600 } }, p.done ? 'Done' : `${p.minutes} min`))))),
    more ? (ahead ? h('p', { style: { 'font-size': '18px' } }, h('b', `Tomorrow: ${ctx.tx(ahead.title)}. `), ctx.tx(ahead.reason)) : null) : h('div.row.wrap',
      btn(t.done || all ? `Keep going: ${ctx.tx(target.title)}` : started ? 'Continue' : first ? 'Start your first session' : 'Start', () => ctx.open(target), { icon: 'play', kind: 'ink xl' }),
      (t.done || all) && target.reason ? h('p', { style: { flex: '1 1 200px', 'max-width': '32ch' } }, ctx.tx(target.reason)) : null));
}

function side(ctx, t) {
  const { coach } = ctx, now = new Date(`${t.day ?? iso(new Date())}T12:00`), monday = new Date(now); monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const p = coach.progress(), days = new Map(p.days.map(d => [d.date, d]));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const late = coach.streakRescue();
  const goals = coach.weekly(), ins = coach.insights(), tip = ins.working[0] ?? null, good = ins.strengths[0];
  return h('aside.side',
    h('section', { 'aria-label': 'Streak' },
      h('div.row.between', { style: { 'align-items': 'flex-end' } },
        h('div', h('div.d', { style: { 'font-size': t.streak ? '76px' : '52px', 'line-height': '.85', 'letter-spacing': '-.05em' } }, t.streak ? String(t.streak) : 'Day 1'), h('div', { style: { 'font-weight': 700, 'margin-top': '10px' } }, t.streak ? (t.streak === 1 ? 'day in a row' : 'days in a row') : 'of your streak starts today')),
        h('button.col', { type: 'button', style: { 'align-items': 'flex-end', gap: '6px' }, onclick: () => pointsInfo(ctx, t), 'aria-label': `${t.points} points. What are points?` }, h('span.row.g8.d.d2', icon('point', 26), String(t.points)), h('span.link', { style: { 'min-height': '28px', 'font-size': '16px' } }, 'points'))),
      late ? h('div', { style: { 'margin-top': '8px' } }, link(late.canAfford ? `Save your ${late.streak ? `${late.streak}-day ` : ''}streak` : 'Start a new streak', () => rescue(ctx, true), 'flame')) : null,
      h('div.week', week.map(d => {
        const key = iso(d), x = days.get(key), today = key === iso(now), part = today ? Math.min(1, t.minutes / t.goal) : x ? Math.min(1, x.minutes / 15) : 0;
        const face = x?.covered ? h('div.full.cov', icon('point', 18)) : part >= 1 ? h('div.full', icon('check', 20)) : ring(part, 38, today ? h('span', { style: { 'font-size': '14px' } }, String(t.minutes)) : '');
        return h('div.day', { class: today ? 'now' : '', role: 'img', 'aria-label': `${d.toLocaleDateString('en', { weekday: 'long' })}: ${x?.covered ? 'covered with points' : `${today ? t.minutes : x?.minutes ?? 0} minutes`}` }, face, d.toLocaleDateString('en', { weekday: 'short' }).slice(0, 2));
      }))),
    h('section', h('h2.d3', 'This week'), h('ul.col', { style: { gap: '14px', 'margin-top': '14px' } }, goals.map(g => h('li', h('div.row.between', { style: { 'align-items': 'baseline', 'margin-bottom': '6px' } }, h('span', { style: { 'font-weight': 600, 'line-height': 1.25 } }, ctx.tx(g.title)), h('span.num.mute', { style: { 'white-space': 'nowrap', 'font-size': '16px' } }, g.done ? h('span.row.g8', { style: { color: 'var(--ok)', 'font-weight': 700 } }, icon('check', 18), `+${g.bonus}`) : `${g.progress} of ${g.target}`)), bar(g.progress / g.target, `${g.progress} of ${g.target}`))))),
    h('section.col', { style: { gap: '10px' } }, h('h2.d3', tip ? 'Worth a look' : 'Your coach'),
      h('p', ctx.tx(tip?.text ?? good?.text ?? ins.text ?? 'You are on track. Follow today’s plan and enjoy it.')),
      tip?.action ? h('div', btn(tip.action.label ?? 'Practice this', () => ctx.open(tip.action), { kind: 'soft sm', after: 'next' })) : h('div', link('See your progress', () => ctx.go('progress')))));
}

const pointsInfo = (ctx, t) => dialog(close => [
  h('h2.d2', `${t.points} points`),
  h('p', 'You earn one point for every minute you really practice, and bonus points for weekly goals.'),
  h('p', 'If you miss a day, 50 points can cover it so your streak goes on. Remisolo always asks you first and never spends points by itself.'),
  h('div.acts', btn('Got it', () => close()))
], { label: 'About points' });

async function rescue(ctx, asked) {
  const r = ctx.coach.streakRescue();
  if (!r) return;
  const key = `${r.missedDays}:${ctx.coach.today().day}`;
  if (!asked && (r.later || rescueAsked === key)) return; rescueAsked = key;
  if (!r.canAfford) {
    await dialog(close => [h('h2.d2', 'Good to see you'), h('p.big', 'A new streak starts today, and everything you have learned is still yours.'), h('div.acts', btn('Start fresh', () => close(true), { kind: 'gold' }))], { label: 'New streak' });
    ctx.coach.letStreakGo(); return;
  }
  const yes = await dialog(close => [
    h('h2.d2', r.missedDays === 1 ? 'You missed a day' : `You missed ${r.missedDays} days`),
    h('p.big', `Use ${r.cost} of your ${r.points ?? ctx.coach.today().points} points to keep your ${r.streak ? `${r.streak}-day ` : ''}streak, or start a new one today. Both are fine.`),
    h('div.acts', btn(`Use ${r.cost} points`, () => close('spend'), { kind: 'gold', icon: 'point' }), btn('Start a new streak', () => close('go'), { kind: 'soft' }), link('Decide later', () => close(null)))
  ], { label: 'Keep your streak?', sticky: true });
  if (yes === 'spend') { ctx.coach.spendPoints(); ctx.toast('Your streak goes on. Welcome back.'); }
  if (yes === 'go') ctx.coach.letStreakGo();
  if (yes == null) ctx.coach.decideLater?.();
}
