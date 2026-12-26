// The learning path, and the player for every kind of lesson step.
import { h, fill, svg, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, segmented } from './widgets.js';
import { picture, spelling } from './pictures.js';
import { noteDrill } from './drill.js';
import { rhythmGame } from './rhythm.js';
import { createStage } from './stage.js';
import { parseVersion } from '../core/notation.js';

export function screen(ctx, el, scope) {
  const p = ctx.coach.progress(), done = Object.values(p.path).filter(x => x === 'done').length, total = ctx.music.lessons.length;
  let focus = null;
  const units = ctx.music.units.map((u, i) => {
    const ls = u.lessonIds.map(id => ctx.lessonById.get(id)).filter(Boolean), shut = ls.every(l => p.path[l.id] === 'locked'), n = ls.filter(l => p.path[l.id] === 'done').length;
    return h('section.unit', { class: shut ? 'shut' : '' },
      h('div', h('div.n', { 'aria-hidden': 'true' }, String(i + 1)), h('h2.d3', { style: { margin: '14px 0 8px' } }, ctx.tx(u.title)), h('p.mute', ctx.tx(u.summary)), n ? h('p', { style: { 'font-weight': 700, 'margin-top': '10px' } }, n === ls.length ? 'All done' : `${n} of ${ls.length} done`) : null),
      h('div.lkeys', ls.map((l, j) => {
        const st = p.path[l.id] ?? 'locked';
        const b = h('button.lk', { type: 'button', class: st, 'aria-label': `Lesson ${j + 1}: ${ctx.tx(l.title)}, ${st === 'done' ? 'done' : st === 'open' ? 'next' : 'not open yet'}`, onclick: () => st === 'locked' ? peek(ctx, l) : ctx.go('lesson', { lessonId: l.id }) },
          h('span.t', ctx.tx(l.title)), h('span.s', st === 'open' ? 'Start' : String(j + 1), st === 'done' ? h('span.badge', icon('check', 18)) : st === 'locked' ? icon('lock', 18) : icon('play', 24)));
        if (st === 'open') focus = b;
        return b;
      })));
  });
  fill(el, h('div.page', h('div.page-head', h('h1.d1', done ? 'Your path' : 'From the first key to both hands'), h('p', { style: { 'font-weight': 700, 'white-space': 'nowrap' } }, `${done} of ${plural(total, 'lesson')}`)), units));
  requestAnimationFrame(() => { if (focus && done > 2) { const r = focus.getBoundingClientRect(); el.scrollTop += r.top - el.clientHeight * 0.4; } });
}
async function peek(ctx, l) {
  const ok = await ctx.dialog(close => [h('h2.d2', ctx.tx(l.title)), h('p.big', ctx.tx(l.goal)), h('p.mute', 'The lessons build on each other, so this one makes most sense after the ones before it. If you already know them, jump in.'), h('div.acts', btn('Go to my next lesson', () => close('next'), { kind: 'gold' }), btn('Open it anyway', () => close('open'), { kind: 'soft' }))], { label: ctx.tx(l.title) });
  if (ok === 'open') ctx.go('lesson', { lessonId: l.id });
  if (ok === 'next') { const p = ctx.coach.progress().path, n = ctx.music.lessons.find(x => p[x.id] !== 'done'); if (n) ctx.go('lesson', { lessonId: n.id }); }
}

export function lesson(ctx, el, scope, params) {
  const l = ctx.lessonById.get(params.lessonId), items = params.results ?? [];
  const session = ctx.coach.activity.start('lesson', { planId: params.planId, lessonId: l.id }); scope.defer(() => session.end());
  const touch = () => session.touch(); scope.on(el, 'pointerdown', touch); ctx.wake(scope);
  let at = Math.min(params.step ?? 0, l.steps.length), step = null;
  const prog = h('div.prog', { role: 'progressbar', 'aria-label': 'Lesson progress', 'aria-valuemin': '0', 'aria-valuemax': String(l.steps.length) }, l.steps.map(() => h('i')));
  const pill = ctx.listening.pill(), body = h('div', { style: { 'min-height': 0, position: 'relative', overflow: 'hidden' } }), dock = h('div.dock');
  const act = h('div.act', h('header.top', ib('close', 'Leave the lesson', () => ctx.back('path'), { kind: '' }), ib('back', 'Previous step', () => { if (at > 0) show(at - 1); }, { kind: '' }), prog, pill), body, dock);
  fill(el, act);
  const nextStep = () => show(at + 1);

  function show(n) {
    step?.close(); step = scope.child(); at = n; ctx.audio.stopAll();
    [...prog.children].forEach((x, i) => { x.className = i < n ? 'done' : i === n ? 'now' : ''; });
    prog.setAttribute('aria-valuenow', String(n)); act.querySelector('[aria-label="Previous step"]').disabled = n === 0;
    fill(dock); pill.hidden = true; touch(); ctx.resting(false);
    if (n >= l.steps.length) return finish();
    const s = l.steps[n];
    (STEP[s.type] ?? STEP.tip)(s);
    body.firstElementChild?.animate?.([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  const listenHere = () => { pill.hidden = false; ctx.listening.begin(step); };
  const spell = spelling(l.steps);
  const pic = s => { const p = picture(ctx, { ...s, spell }); return h('div.pic', { class: p.dataset.ground === 'ink' ? 'h-ink bleed' : 'gold-field' }, p); };
  const STEP = {
    explain(s) {
      fill(body, h('div.lesson', pic(s), h('div.say', h('h1.d1', ctx.tx(s.title)), h('p.big', { style: { 'max-width': '40ch', 'font-size': '21px' } }, ctx.tx(s.text)), h('div.row', btn('Next', nextStep, { after: 'next', kind: 'gold' }), s.highlight?.length ? btn('Hear it', () => { ctx.audio.unlock(); s.highlight.forEach((m, i) => step.timeout(() => ctx.audio.playNote(m, { velocity: 75, dur: 0.9 }), i * 420)); }, { icon: 'sound', kind: 'soft' }) : null))));
    },
    tip(s) {
      fill(body, h('div.task.h-gold', { style: { gap: '30px' } }, h('p.d', { style: { 'font-size': ctx.tx(s.text).length > 130 ? '30px' : '40px', 'max-width': '24ch', 'line-height': 1.14 } }, ctx.tx(s.text)), btn('Next', nextStep, { after: 'next', kind: 'ink' })));
    },
    find(s) { drill('find', s); },
    read(s) { drill('read', s); },
    rhythm(s) {
      const g = rhythmGame(ctx, step, { pattern: s.pattern, tempo: s.tempo, time: s.time, onTouch: touch, onDone: nextStep });
      pill.hidden = false; fill(body, g.el); fill(dock, g.pad);
    },
    play(s) {
      const version = parseVersion({ id: `${l.id}-${at}`, title: ctx.tx(s.title), time: s.time ?? [4, 4], key: s.key ?? 'C', tempo: s.tempo ?? 80, versions: { x: { ...s.phrase, pickup: s.pickup } } }, 'x');
      let tried = 0;
      const bar = h('div.transport'), say = h('div.reply', { role: 'status', style: { 'min-height': '40px', 'font-size': '18px', 'justify-content': 'flex-start' } });
      const stage = createStage(ctx, step, {
        version, sp: 13.5, maxWidth: Math.min(1100, 190 + version.bars * 270), engrave: { fill: true }, onTouch: touch, opts: { mode: 'wait', names: 'on', fingers: true, piano: true }, onState: draw,
        onWrong: m => { if (stage.opts.mode === 'wait') { say.className = 'reply bad'; fill(say, icon('cross', 20), `That was ${ctx.note(m)}.`); } }, onProblem: problem => ctx.listening.help({ problem, resume: () => stage.resume() }),
        onVerdict: (v, _, m) => { const near = v.verdict === 'early' || v.verdict === 'late', off = stage.opts.mode === 'flow' && (v.verdict === 'wrong' || v.verdict === 'extra'); say.className = `reply ${near ? 'near' : off ? 'bad' : ''}`; if (near) fill(say, icon(v.verdict, 24), `A little ${v.verdict}.`); else if (off) fill(say, icon('cross', 20), `That was ${ctx.note(m ?? v.midi)}.`); else if (v.verdict === 'correct') fill(say); },
        onEnd: r => { tried++; for (const x of r.perNote) if (!['unsure', 'unplayed'].includes(x.verdict)) items.push({ midi: x.midi, clef: stage.engraving?.notes.get(x.noteId)?.clef ?? (x.hand === 'L' ? 'bass' : 'treble'), correct: ['correct', 'early', 'late'].includes(x.verdict), ms: 0 }); say.className = `reply ${r.score >= 70 ? 'ok' : ''}`; fill(say, r.score >= 70 ? icon('check', 22) : null, stage.opts.mode === 'wait' ? (r.score >= 90 ? 'Every note right. Now in time?' : 'You got through it. Once more, or move on?') : r.score >= 85 ? 'Notes and rhythm, both there.' : r.score >= 60 ? 'Nearly there. Once more?' : 'Let it wait for you once more, then try again.'); if (stage.opts.mode === 'wait' && r.score >= 90) { stage.set({ mode: 'flow' }); mode.set('flow'); } draw(); }
      });
      const mode = segmented([['wait', 'Wait for me'], ['flow', 'In time']], 'wait', v => { stage.set({ mode: v }); fill(say); draw(); }, { label: 'How it moves' });
      function draw(st = stage?.state ?? 'idle') {
        const running = ['playing', 'counting'].includes(st);
        fill(bar, h('button.playbtn', { type: 'button', onclick: () => running ? stage.pause() : st === 'paused' ? stage.resume() : st === 'demo' ? stage.stop() : (fill(say), stage.play()) }, icon(running ? 'pause' : st === 'demo' ? 'stop' : 'play', 26), running ? 'Pause' : st === 'demo' ? 'Stop' : st === 'paused' ? 'Continue' : tried ? 'Again' : 'Play'),
          running || st === 'paused' ? null : [btn('Listen', () => stage.demo(), { icon: 'ear', kind: 'soft' }), mode], h('div.grow', stage?.countEl, say), btn(tried ? 'Next' : 'Skip', nextStep, { after: 'next', kind: tried ? '' : 'soft' }));
      }
      pill.hidden = false;
      fill(body, h('div', { style: { height: '100%', display: 'grid', 'grid-template-rows': 'auto minmax(0,1fr)', 'background': 'var(--paper)' } }, h('h1.d2', { style: { 'text-align': 'center', padding: '14px 20px 0' } }, ctx.tx(s.title)), stage.el));
      fill(dock, bar, stage.pianoEl); draw('idle');
    },
    song(s) {
      const song = ctx.songById.get(s.songId), v = song.versions[s.versionId] ? s.versionId : song.versionOrder[0];
      const speed = s.tempoPct ?? 100, go = extra => ctx.go('live', { songId: song.id, versionId: v, planId: params.planId, lesson: { id: l.id, step: at, results: items }, ...extra });
      fill(body, h('div.task.h-gold', { style: { gap: '22px' } }, h('p.big', { style: { 'font-weight': 700 } }, 'Now a real song'), h('h1.d0', ctx.tx(song.title)), h('p.big', { style: { 'max-width': '38ch' } }, ctx.tx(song.blurb)), h('div.row.wrap', { style: { 'justify-content': 'center' } }, btn('Play it, it waits for me', () => go({ wait: true }), { icon: 'play', kind: 'ink' }), btn(speed < 100 ? `Play it in time, at ${speed}%` : 'Play it in time', () => go({ wait: false, tempoPct: speed }), { kind: 'line' })), btn('Leave it for later', nextStep, { kind: 'sm line' })));
    }
  };
  function drill(kind, s) {
    listenHere();
    const list = []; let bag = [];
    while (list.length < (s.count ?? 6)) { if (!bag.length) bag = [...s.notes].sort(() => Math.random() - 0.5); const m = bag.pop(); if (list.at(-1)?.midi === m && s.notes.length > 1) { bag.unshift(m); continue; } list.push({ midi: m, name: spell.get(m), clef: s.clef ?? (m < 60 ? 'bass' : 'treble') }); }
    const d = noteDrill(ctx, step, { kind, items: list, total: list.length, range: s.notes, onTouch: touch, onAnswer: a => { if (kind === 'read') items.push(a); }, onDone: a => {
      const ok = a.filter(x => x.correct).length;
      ctx.listening.pause();
      fill(body, h('div.task', h('div.d', { style: { 'font-size': '110px', 'letter-spacing': '-.05em', 'line-height': 0.9 } }, `${ok}/${a.length}`), h('p.big', ok === a.length ? 'Every one, first time.' : ok >= a.length * 0.6 ? 'Most of them at the first try.' : 'New notes need a few visits. They will come back tomorrow.'), h('div.row', btn('Next', nextStep, { after: 'next', kind: 'gold' }), btn('Once more', () => show(at), { kind: 'soft', icon: 'restart' }))));
      fill(dock); pill.hidden = true;
    } });
    fill(body, d.el); fill(dock, d.box); d.start();
  }
  let recorded = false;
  function finish() {
    if (!recorded) { recorded = true; try { ctx.coach.record({ type: 'lesson', lessonId: l.id, completed: true, items, planId: params.planId }); } catch (e) { console.error(e); } }
    ctx.resting(true);
    const t = ctx.coach.today(), next = t.done ? t.next : t.plan.find(x => !x.done) ?? t.next;
    fill(body, h('div.task.h-gold', { style: { gap: '20px' } }, h('div.pop', icon('check', 92)), h('h1.d0', 'Lesson done'), h('p.big', { style: { 'max-width': '34ch' } }, ctx.tx(l.done ?? l.goal ?? l.title)), h('div.row.wrap', { style: { 'justify-content': 'center', 'margin-top': '12px' } }, btn(ctx.tx(next.title), () => ctx.open(next), { after: 'next', kind: 'ink' }), btn('Back to the path', () => ctx.go('path'), { kind: 'line' })), h('p', { style: { 'font-weight': 600 } }, t.done ? 'Today’s minutes are complete.' : `${t.minutes} of ${t.goal} minutes today`)));
  }
  show(at);
}
