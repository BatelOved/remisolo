// After a song: score, what happened in plain words, the exact bars to practice, and the replay.
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib } from './widgets.js';
import { stars } from './art.js';
import { createStage, legend } from './stage.js';
import { barNumber } from './engrave.js';
import { parseVersion } from '../core/notation.js';
import { versionName } from './songs.js';
import { problemOf } from './listen.js';
import { soundCheck } from './soundcheck.js';
import { headline, factText, unsureText, barsWord, wholeSong, easier, barMark } from './words.js';

const FACT = { wrong: ['cross', 'bad'], octave: ['cross', 'bad'], missed: ['ring', 'bad'], early: ['early', 'near'], late: ['late', 'near'], extra: ['plus', 'bad'] };
/** Neighboring weak bars become one stretch of at most four bars. */
export function stretches(bars) {
  const out = [];
  for (const b of [...bars].sort((a, c) => a - c)) { const l = out.at(-1); if (l && b - l.to <= 1 && b - l.from < 4) l.to = b; else out.push({ from: b, to: b }); }
  return out;
}

export function screen(ctx, el, scope, p) {
  const piece = p.warmupId ? ctx.warmupById.get(p.warmupId) : ctx.songById.get(p.songId), version = parseVersion(piece, p.versionId), r = p.result, num = b => barNumber(version, b), info = p.info;
  const what = p.warmupId ? { warmupId: p.warmupId } : { songId: p.songId }, title = ctx.tx(piece.title), looped = info.loop, heard = r.heard >= 80;
  const runs = (ctx.coach.progress().scores[p.songId] ?? []).filter(x => x.versionId === p.versionId), before = Math.max(0, ...runs.filter(x => x.id !== p.recordId).map(x => x.score));
  const name = w => barsWord(num(w.from), num(w.to)), slow = Math.max(40, Math.min(70, (info.tempoPct ?? 100) - 20)), calmer = easier(info.tempoPct ?? 100);
  const open = extra => ctx.go('live', { ...what, versionId: p.versionId, hands: info.hands, planId: p.planId, lesson: p.lesson, ...extra }, { replace: true });
  const whole = p.whole ?? { tempoPct: info.tempoPct, wait: info.mode === 'wait' };
  /** Opens some bars in a loop. Their score now is kept, so the loop can show how far they came. */
  const loop = w => {
    const to = Math.min(w.to, w.from + 3), list = (r.perBar ?? []).filter(b => b.bar >= w.from && b.bar <= to && b.score != null);
    open({ tempoPct: slow, loop: { from: w.from, to }, whole, before: list.length ? Math.round(list.reduce((a, b) => a + b.score, 0) / list.length) : null });
  };
  /** Late or early all the way through is not about one place: the whole song gets easier with more time. */
  const slower = () => open({ tempoPct: calmer, loop: info.loop, wait: false, whole: looped ? whole : null, before: p.before });
  const again = () => open({ tempoPct: info.tempoPct, loop: info.loop, wait: info.mode === 'wait', whole: looped ? whole : null, before: p.before });
  const t = ctx.coach.today(), next = t.done ? t.next : t.plan.find(x => !x.done) ?? t.next;
  const measure = (text, v) => h('div.measure', h('span', text), h('div.bar', h('i', { style: { transform: `scaleX(${v / 100})` } })), h('span', String(v)));
  const improve = runs.length > 1 && r.score > before && !looped, versions = piece.versionOrder ?? [], idx = versions.indexOf(p.versionId);
  const onNext = () => p.lesson ? ctx.go('lesson', { lessonId: p.lesson.id, step: p.lesson.step + 1, planId: p.planId, results: p.lesson.results }, { replace: true }) : ctx.open(next);
  const head = [h('div', { style: { margin: '0 0 0 -12px' } }, ib('close', 'Leave', () => p.lesson ? ctx.back('path') : ctx.back('songs'), { kind: '' })),
    h('p.big', { style: { 'font-weight': 700 } }, [title, versions.length > 1 ? versionName(p.versionId) : null, looped ? name(looped) : null].filter(Boolean).join(', '))];
  const foot = h('div.row.wrap', { style: { 'border-top': '2px solid var(--line)', 'padding-top': '18px' } }, h('div.grow', h('div.mute', p.lesson ? 'Your lesson' : t.done ? 'Keep going' : `${t.minutes} of ${t.goal} minutes today`), h('div', { style: { 'font-weight': 700, 'font-size': '18px' } }, p.lesson ? 'Back to the lesson' : ctx.tx(next.title))), btn('Next', onNext, { after: 'next', kind: 'soft' }));
  const replayBtn = p.take?.length && !looped ? btn('Replay', () => ctx.go('replay', { ...what, versionId: p.versionId, take: p.take, hands: info.hands, tempoPct: info.tempoPct, mode: info.mode, verdicts: (r.perNote ?? []).map(n => [n.noteId, n.verdict]) }), { icon: 'play', kind: 'line' }) : null;

  if (!heard) { fill(el, h('div.res', h('section.l.gold-field', head, h('h1.d1', r.heard ? 'I couldn’t hear enough' : 'I didn’t hear you'), h('div.nohear', { 'aria-hidden': 'true' }, icon(ctx.input.status?.source === 'cable' ? 'cable' : 'ear', 150)), h('p.big', { style: { 'max-width': '30ch' } }, r.heard ? `Only ${r.heard}% of the notes came through, so this run has no score. That says nothing about your playing.` : 'So there is no score, and nothing counts against you.')), h('section.r', unheard(), foot))); return; }

  const facts = (r.facts ?? []).slice(0, 3), both = info.hands?.length > 1;
  const spelled = (m, f) => ctx.note(version.notes.find(n => n.midi === m && n.bar >= f.bars[0] && n.bar <= f.bars[1])?.name ?? m);
  const weak = facts.length ? [] : stretches(r.weakBars ?? []), all = f => !!calmer && wholeSong(f, r.perBar?.length ?? 0), place = facts.find(f => !all(f)), first = place ? { from: place.bars[0], to: place.bars[1] } : weak[0];
  const scored = (r.perBar ?? []).filter(b => b.score != null), steady = scored.length > 0 && scored.every(b => b.score >= 85) && scored.length === (r.perBar ?? []).length;
  const praise = steady ? `Every bar is steady. ${looped ? 'Now put it back into the song.' : info.mode === 'wait' ? 'Now try it in time.' : info.tempoPct < 100 ? 'Ready for a little more speed?' : idx >= 0 && idx < versions.length - 1 ? `The ${versionName(versions[idx + 1]).toLowerCase()} version is waiting when you want it.` : 'This one is yours.'}`
    : r.score >= 85 ? 'Nearly every bar is steady. Once more, and it sits.' : r.score >= 70 ? 'No single bar stands out. Play it once more, a little slower.' : r.score >= 25 ? 'Take it slower, or let the song wait for you. Both make it easier.' : 'Listen to it first, then let the song wait for you.';
  const bar = b => {
    const worst = barMark((r.perNote ?? []).filter(n => n.bar === b.bar)), said = { wrong: 'wrong notes', missed: 'missed notes', early: 'a little early', late: 'a little late' }[worst];
    const cls = b.score == null ? '' : (r.weakBars ?? []).includes(b.bar) ? 'w' : b.score >= 85 ? 'g' : 'h', says = [b.score ?? 'not heard clearly', said].filter(v => v != null).join(', ');
    return h('button', { type: 'button', class: cls, 'aria-label': `Bar ${num(b.bar) || 'zero, the start'}: ${says}. Practice from here.`, onclick: () => loop({ from: b.bar, to: Math.min(version.bars - 1, b.bar + 1) }) }, worst ? h('span.why', h('i', { class: FACT[worst][1] }, icon(FACT[worst][0], 20))) : null, String(num(b.bar) || '•'));
  };
  const main = looped ? btn('Now the whole song', () => open({ ...whole, loop: null }), { icon: 'play', kind: 'gold' })
    : facts.length && all(facts[0]) ? btn(`Play it at ${calmer}%`, slower, { icon: 'play', kind: 'gold' })
    : first ? btn(`Practice ${name({ from: first.from, to: Math.min(first.to, first.from + 3) })}`, () => loop(first), { icon: 'loop', kind: 'gold' })
      : r.score < 70 && info.mode !== 'wait' ? btn('Play it, it waits for me', () => open({ tempoPct: info.tempoPct, wait: true }), { icon: 'play', kind: 'gold' }) : null;
  const part = r.stars === 0 && r.score >= 50 ? ' Stars come once you play at least 80% of the notes.' : '';
  const gain = looped && p.before != null && r.score > p.before;
  const under = looped ? (!gain ? `Played at ${info.tempoPct}% speed.` : `${name(looped)[0].toUpperCase()}${name(looped).slice(1)}: from ${p.before} to ${r.score}, at ${info.tempoPct}% speed.`)
    : improve ? `Your best so far, ${r.score - before} more than before.` : before > r.score ? `Your best is ${before}.` : info.mode !== 'wait' && info.tempoPct < 100 ? `Played at ${info.tempoPct}% speed.` : runs.length > 1 ? 'The same as your best.' : 'Your first score for this one.';

  fill(el, h('div.res',
    h('section.l.gold-field', head, h('h1.d1', headline(r)),
      h('div.scoreline', { class: gain ? 'gain' : '' }, gain ? [h('span.was', String(p.before)), h('span.to', icon('next', 44))] : null, h('div.score-n', { 'aria-label': `Score ${r.score}` }, String(r.score))), stars(r.stars, 54),
      h('p.big', { style: { 'max-width': '30ch' } }, under, part)),
    h('section.r',
      h('div.col.g16', measure('Notes', r.pitch), r.timing == null ? h('div.measure', h('span', 'Timing'), h('span.mute', { style: { font: '500 16px var(--body)', 'grid-column': 'span 2', 'text-align': 'left' } }, 'Not measured while the song waits for you')) : measure('Timing', r.timing), r.heard < 100 ? h('p.mute', `${r.heard}% of the notes were heard clearly. Unclear ones never lower your score.`) : null),
      facts.length ? h('div', h('h2.d3', { style: { 'margin-bottom': '10px' } }, 'What to look at'), h('div.factlist', facts.map(f => h('button.fact', { type: 'button', onclick: () => all(f) ? slower() : loop({ from: f.bars[0], to: f.bars[1] }) }, h('span', { style: { color: `var(--${FACT[f.type][1]})` } }, icon(FACT[f.type][0], 28)), h('span', factText(all(f) ? { ...f, whole: true } : f, { num, both, looped: !!looped, note: m => spelled(m, f) })), all(f) ? h('span.go', icon('play', 20), `Play it at ${calmer}%`) : h('span.go', icon('loop', 20), 'Practice')))))
        : weak.length ? h('div.col', { style: { gap: '10px' } }, h('h2.d3', weak.length === 1 ? 'One place to practice' : 'Places to practice'), h('div.factlist', weak.slice(0, 3).map(w => h('button.fact', { type: 'button', onclick: () => loop(w) }, h('span', { style: { color: 'var(--mute)' } }, icon('unsure', 28)), h('span', unsureText(r.perNote ?? [], w, num)), h('span.go', icon('loop', 20), 'Practice'))))) : h('p.big', praise),
      h('div', h('h2.d3', { style: { 'margin-bottom': '12px' } }, 'Bar by bar'), h('div.barmap', (r.perBar ?? []).map(bar))),
      h('div.row.wrap', { style: { 'margin-top': 'auto' } }, main, btn(looped ? 'Loop it again' : 'Play again', again, { icon: 'restart', kind: main ? 'line' : 'gold' }), replayBtn),
      foot)));

  /** Nothing to judge: say what to do, by the way the app was listening. */
  function unheard() {
    const st = ctx.input.status ?? {}, cable = st.source === 'cable', keys = ctx.settings.listenWith === 'screen', blocked = ['refused', 'unsupported', 'interrupted'].includes(st.problem);
    const tips = cable ? ['Is the piano switched on?', 'Press a few keys and watch them light up under “Check my piano”.', 'Pull the cable out, put it back in, and try again.']
      : keys ? ['Remisolo listens to the keys on the screen now. Tap them to play.', 'To play on your piano, choose the microphone or connect a cable in Settings, under Listening.']
        : ['Move the iPad closer, best onto the music stand.', 'Take headphones out of the piano. They switch its speakers off.', 'Turn the piano up a little, and other sounds down.'];
    return [h('h2.d2', cable ? 'No keys arrived' : keys ? 'The screen keys were quiet' : blocked ? problemOf(st.problem).title : 'What helps'), h('ul.prose.tips', tips.map(x => h('li', x))),
      h('div.row.wrap', btn('Play again', again, { icon: 'restart', kind: 'gold' }), cable || keys ? null : btn('Sound check', () => soundCheck(ctx), { icon: 'mic', kind: 'soft' }), btn('Check my piano', () => ctx.go('check'), { icon: 'practice', kind: 'soft' })),
      h('p.mute', { style: { 'margin-top': 'auto' } }, info.mode === 'wait' ? '' : 'You can also turn on “Wait for me”. Then the song stands still until a note arrives.')];
  }
}

export function replay(ctx, el, scope, p) {
  const piece = p.warmupId ? ctx.warmupById.get(p.warmupId) : ctx.songById.get(p.songId), version = parseVersion(piece, p.versionId);
  const stored = p.take ? { notes: p.take, tempoPct: p.tempoPct, mode: p.mode } : ctx.coach.take(p.takeId) ?? { notes: [] };
  const session = ctx.coach.activity.start('song', { replay: true, songId: p.songId }); scope.defer(() => session.end());
  const dock = h('div.transport'), verdicts = p.verdicts?.length ? new Map(p.verdicts) : null;
  const stage = createStage(ctx, scope, { version, onTouch: () => session.touch(), opts: { names: ctx.settings.live?.names ?? (piece.level <= 2 ? 'on' : 'none'), hands: p.hands ?? version.hands, tempoPct: stored.tempoPct ?? 100, piano: true, fingers: true }, onState: draw });
  const wrong = stored.notes.filter(n => n.verdict === 'wrong' || n.verdict === 'extra').length;
  function draw(s = stage?.state ?? 'idle') {
    const run = s === 'demo';
    fill(dock, h('button.playbtn', { type: 'button', onclick: () => run ? stage.stop() : stage.replay(stored.notes, { verdicts, waited: stored.mode ? stored.mode === 'wait' : undefined }) }, icon(run ? 'stop' : 'play', 26), run ? 'Stop' : s === 'done' ? 'Watch again' : 'Watch'),
      h('div.grow', legend()));
  }
  fill(el, h('div.act', h('header.top', ib('back', 'Back', () => ctx.back('songs'), { kind: '' }), h('div.grow', h('h1.d', ctx.tx(piece.title)), h('div.sub', `Replay, ${wrong ? plural(wrong, 'wrong key', 'wrong keys') : 'no wrong keys'}`))), h('div', { style: { 'min-height': 0 } }, stage.el), h('div.dock', dock, stage.pianoEl)));
  draw('idle'); if (stored.notes.length) stage.review(stored.notes, verdicts);
}
