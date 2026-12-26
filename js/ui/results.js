// After a song: score, what went well, the exact bars to practise, and the replay.
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, link } from './widgets.js';
import { stars } from './art.js';
import { createStage } from './stage.js';
import { barNumber } from './engrave.js';
import { parseVersion } from '../core/notation.js';
import { versionName } from './songs.js';

const headline = r => r.heard < 80 ? 'I couldn’t hear enough' : r.score >= 95 ? 'Beautiful' : r.score >= 85 ? 'That was lovely' : r.score >= 70 ? 'Good work' : r.score >= 50 ? 'It’s coming together' : 'A first step';
/** Neighbouring weak bars become one stretch of at most four bars. */
export function stretches(bars) {
  const out = [];
  for (const b of [...bars].sort((a, c) => a - c)) { const l = out.at(-1); if (l && b - l.to <= 1 && b - l.from < 4) l.to = b; else out.push({ from: b, to: b }); }
  return out;
}

export function screen(ctx, el, scope, p) {
  const piece = p.warmupId ? ctx.warmupById.get(p.warmupId) : ctx.songById.get(p.songId), version = parseVersion(piece, p.versionId), r = p.result, num = b => barNumber(version, b);
  const what = p.warmupId ? { warmupId: p.warmupId } : { songId: p.songId };
  const weak = r.heard < 80 ? [] : stretches(r.weakBars ?? []), runs = (ctx.coach.progress().scores[p.songId] ?? []).filter(x => x.versionId === p.versionId), before = Math.max(0, ...runs.filter(x => x.id !== p.recordId).map(x => x.score));
  const name = w => w.from === w.to ? `bar ${num(w.from) || 'zero, the upbeat'}` : `bars ${num(w.from) || 1} to ${num(w.to)}`;
  const slow = Math.max(40, Math.min(70, (p.info.tempoPct ?? 100) - 20));
  const loop = w => ctx.go('live', { ...what, versionId: p.versionId, hands: p.info.hands, tempoPct: slow, loop: w, planId: p.planId, lesson: p.lesson }, { replace: true });
  const again = () => ctx.go('live', { ...what, versionId: p.versionId, hands: p.info.hands, tempoPct: p.info.tempoPct, loop: p.info.loop, wait: p.info.mode === 'wait', planId: p.planId, lesson: p.lesson }, { replace: true });
  const t = ctx.coach.today(), next = t.done ? t.next : t.plan.find(x => !x.done) ?? t.next;
  const measure = (text, v) => h('div.measure', h('span', text), h('div.bar', h('i', { style: { transform: `scaleX(${v / 100})` } })), h('span', String(v)));
  const scoreEl = h('div.score-n', { 'aria-label': `Score ${r.score}` }, String(r.score));
  const improve = runs.length > 1 && r.score > before && !p.info.loop && r.heard >= 80;
  const onNext = () => p.lesson ? ctx.go('lesson', { lessonId: p.lesson.id, step: p.lesson.step + 1, planId: p.planId, results: p.lesson.results }, { replace: true }) : ctx.open(next);
  const both = piece.versionOrder?.length > 1, idx = piece.versionOrder?.indexOf(p.versionId) ?? 0;

  fill(el, h('div.res',
    h('section.l.gold-field',
      h('div', { style: { margin: '0 0 0 -12px' } }, ib('close', 'Leave', () => p.lesson ? ctx.back('path') : ctx.back('songs'), { kind: '' })),
      h('p.big', { style: { 'font-weight': 700 } }, [piece.title, both ? versionName(p.versionId) : null, p.info.loop ? name(p.info.loop) : null].filter(Boolean).join(', ')),
      h('h1.d1', headline(r)),
      h('div', { style: { 'margin-top': 'auto' } }, scoreEl), stars(r.stars, 54),
      h('p.big', { style: { 'max-width': '30ch' } }, r.heard < 80 ? `Only ${r.heard}% of the notes came through clearly, so there are no stars this time. Move the iPad closer to the piano, or check the sound in Settings.` : improve ? `Your best so far, ${r.score - before} more than before.` : before > r.score ? `Your best is ${before}.` : p.info.tempoPct < 100 ? `Played at ${p.info.tempoPct}% of full speed.` : 'Your first score for this one.')),
    h('section.r',
      h('div.col.g16', measure('Notes', r.pitch), r.timing == null ? h('div.measure', h('span', 'Timing'), h('span.mute', { style: { font: '500 16px var(--body)', 'grid-column': 'span 2', 'text-align': 'left' } }, 'Not measured while the song waits for you')) : measure('Timing', r.timing), r.heard < 100 ? h('p.mute', `${r.heard}% of the notes were heard clearly. Unclear ones never lower your score.`) : null),
      h('div', h('h2.d3', { style: { 'margin-bottom': '12px' } }, 'Bar by bar'), h('div.barmap', (r.perBar ?? []).map(b => { const w = (r.weakBars ?? []).includes(b.bar); return h('button', { type: 'button', class: b.score == null ? '' : w ? 'w' : b.score >= 85 ? 'g' : 'h', 'aria-label': `Bar ${num(b.bar) || 'upbeat'}: ${b.score ?? 'not heard clearly'}. Practise from here.`, onclick: () => loop({ from: b.bar, to: Math.min(version.bars - 1, b.bar + 1) }) }, String(num(b.bar) || '•')); }))),
      weak.length ? h('div.col', { style: { gap: '10px' } }, h('h2.d3', weak.length === 1 ? 'One place to practise' : 'Places to practise'), h('p.mute', `Opens the bars in a loop at ${slow}% speed.`), h('div.row.wrap', weak.slice(0, 4).map((w, i) => btn(`Practise ${name(w)}`, () => loop(w), { icon: 'loop', kind: i ? 'soft' : 'gold' }))))
        : h('p.big', r.heard < 80 ? 'Try once more when the sound is better, or turn on “Wait for me”.' : r.score >= 85 ? (p.info.tempoPct < 100 ? 'Every bar is steady. Ready for a little more speed?' : both && idx < piece.versionOrder.length - 1 ? `Every bar is steady. The ${versionName(piece.versionOrder[idx + 1]).toLowerCase()} version is waiting when you want it.` : 'Every bar is steady. This one is yours.') : 'No single bar stands out. Play it once more, a little slower.'),
      h('div.row.wrap', { style: { 'margin-top': 'auto' } }, btn('Play again', again, { icon: 'restart', kind: weak.length ? 'line' : '' }), p.take?.length && !p.info.loop ? btn('Watch the replay', () => ctx.go('replay', { ...what, versionId: p.versionId, take: p.take, hands: p.info.hands, tempoPct: p.info.tempoPct }), { icon: 'play', kind: 'line' }) : null),
      h('div.row.wrap', { style: { 'border-top': '2px solid var(--line)', 'padding-top': '18px' } }, h('div.grow', h('div.mute', p.lesson ? 'Your lesson' : t.done ? 'Keep going' : `${t.minutes} of ${t.goal} minutes today`), h('div', { style: { 'font-weight': 700, 'font-size': '18px' } }, p.lesson ? 'Back to the lesson' : ctx.tx(next.title))), btn('Next', onNext, { after: 'next' })))));
}

export function replay(ctx, el, scope, p) {
  const piece = p.warmupId ? ctx.warmupById.get(p.warmupId) : ctx.songById.get(p.songId), version = parseVersion(piece, p.versionId);
  const stored = p.take ? { notes: p.take, tempoPct: p.tempoPct } : ctx.coach.take(p.takeId) ?? { notes: [] };
  const session = ctx.coach.activity.start('song', { replay: true, songId: p.songId }); scope.defer(() => session.end());
  const dock = h('div.transport');
  const stage = createStage(ctx, scope, { version, onTouch: () => session.touch(), opts: { hands: p.hands ?? version.hands, tempoPct: stored.tempoPct ?? 100, piano: true, fingers: false }, onState: draw });
  const wrong = stored.notes.filter(n => n.verdict === 'wrong' || n.verdict === 'extra').length;
  function draw(s = stage?.state ?? 'idle') {
    const run = s === 'demo';
    fill(dock, h('button.playbtn', { type: 'button', onclick: () => run ? stage.stop() : stage.replay(stored.notes) }, icon(run ? 'stop' : 'play', 26), run ? 'Stop' : s === 'done' ? 'Watch again' : 'Watch'),
      h('div.row.wrap.grow', { style: { gap: '20px' } }, [['ok', 'check', 'right'], ['bad', 'cross', 'wrong key'], ['bad', 'minus', 'missed'], ['unsure', 'more', 'not heard clearly']].map(([c, i, t]) => h('span.row.g8', { style: { color: `var(--${c})`, 'font-weight': 600 } }, icon(i, 20), t))));
  }
  fill(el, h('div.act', h('header.top', ib('back', 'Back', () => ctx.back('songs'), { kind: '' }), h('div.grow', h('h1.d', piece.title), h('div.sub', `Replay, ${wrong ? plural(wrong, 'wrong key', 'wrong keys') : 'no wrong keys'}`))), h('div', { style: { 'min-height': 0 } }, stage.el), h('div.dock', dock, stage.pianoEl)));
  draw('idle');
}
