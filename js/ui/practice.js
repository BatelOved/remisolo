// The practice room: notes, reading test, ear training and warm-ups.
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, level, segmented } from './widgets.js';
import { noteDrill, noteCard } from './drill.js';
import { createPiano, rangeFor } from './piano.js';
import { keysArt } from './art.js';
import { parseVersion } from '../core/notation.js';
import { incipit } from './songs.js';
import { tellApart, cap } from './words.js';

export function screen(ctx, el, scope) {
  const p = ctx.coach.progress(), read = p.reading.at(-1), warm = ctx.music.warmups.length;
  const tile = (cls, span, title, text, go, art) => h('button', { type: 'button', class: cls, style: { 'grid-column': `span ${span}` }, onclick: go }, art, h('span', icon('next', 30)), h('span', h('h2', title), h('p', text)));
  const big = noteCard(67, 'treble', 21); big.style.cssText = '--note:#16161A;--staff:#4A3A05';
  const keys = keysArt({ from: 60, white: 7, kw: 40, kh: 132 }); keys.style.width = '280px';
  const small = x => h('div.hubart', { style: { right: '26px', top: '34px' }, 'aria-hidden': 'true' }, x);
  const run = h('div.row', { style: { gap: '3px', 'align-items': 'flex-start' } }, [44, 60, 76, 92, 108].map((n, i) => h('i', { style: { width: '26px', height: `${n}px`, background: i === 4 ? 'var(--gold)' : 'var(--strong)', 'border-radius': '0 0 7px 7px' } })));
  fill(el, h('div.hub',
    tile('h-gold', 3, 'Notes', 'See a note, play it. The ones you find hard come back more often.', () => ctx.go('notes', {}), h('div.hubart', { style: { right: '28px', top: '34px' }, 'aria-hidden': 'true' }, big)),
    tile('h-ink', 3, 'Free play', 'Play whatever you like, record it and listen back.', () => ctx.go('free', {}), h('div.hubart', { style: { right: '30px' }, 'aria-hidden': 'true' }, keys)),
    tile('h-soft', 2, 'Ear training', 'Hear it, then find it on the keys.', () => ctx.go('ear', {}), small(icon('ear', 104))),
    tile('h-soft', 2, 'Warm-ups', `${plural(warm, 'short exercise')} and scales for loose fingers.`, () => ctx.go('warmups', {}), small(run)),
    tile('h-soft', 2, 'Reading test', read ? `Two minutes. Last time you reached ${read.level}.` : 'Two minutes, one number that shows how your reading grows.', () => ctx.go('reading', {}), small(h('div.d', { style: { 'font-size': read ? '104px' : '74px', 'letter-spacing': '-.06em', 'line-height': 0.9 } }, read ? String(read.level) : '2:00')))));
}

const frame = (ctx, el, title, body, dock, { onClose, pill = true, extra } = {}) => fill(el, h('div.act', h('header.top', { class: extra ? 'more' : '' }, ib('close', 'Leave', onClose ?? (() => ctx.back('practice')), { kind: '' }), h('h1.d', title), h('div.grow'), extra ? h('div.extra', extra) : null, pill ? ctx.listening.pill() : null), body, dock));

export function notes(ctx, el, scope, params) {
  const session = ctx.coach.activity.start('notes', { planId: params.planId }); scope.defer(() => session.end()); ctx.wake(scope);
  const body = h('div', { style: { 'min-height': 0 } }), dock = h('div.dock');
  let clef = params.clef ?? 'both', saved = true, drill = null, round = null;
  const pick = segmented([['both', 'Both clefs'], ['treble', 'Treble'], ['bass', 'Bass']], clef, v => { clef = v; keep(); begin(); }, { label: 'Which clef' });
  frame(ctx, el, 'Notes', body, dock, { extra: pick });
  const keep = () => { const a = drill?.answers; if (a?.length && !saved) { saved = true; ctx.coach.record({ type: 'notes', items: a, planId: params.planId }); } };
  scope.defer(keep);
  function begin() {
    round?.close(); round = scope.child(); saved = false; ctx.resting(false);
    ctx.listening.begin(round);
    const items = ctx.coach.pickNotes({ count: params.count ?? 16, ...(clef !== 'both' ? { clef } : {}), ...(params.focus ? { focus: params.focus } : {}) });
    drill = noteDrill(ctx, round, { kind: 'read', items, total: items.length, range: [48, 60, 79, ...items.map(i => i.midi)], onTouch: () => session.touch(), onDone: done });
    fill(body, drill.el); fill(dock, drill.box); drill.start();
  }
  function done(list) {
    keep(); ctx.listening.pause(); fill(dock); ctx.resting(true);
    const ok = list.filter(a => a.correct).length, slow = tellApart([...new Set(list.filter(a => !a.correct).map(a => a.midi))].slice(0, 3), m => ctx.note(m)), avg = list.filter(a => a.correct).reduce((s, a) => s + a.ms, 0) / (ok || 1) / 1000;
    const t = ctx.coach.today(), next = t.done ? t.next : t.plan.find(x => !x.done) ?? t.next;
    fill(body, h('div.task', h('div.d', { style: { 'font-size': '150px', 'letter-spacing': '-.06em', 'line-height': 0.85 } }, `${ok}/${list.length}`), h('p.big', { style: { 'max-width': '38ch' } }, slow.length ? `${cap(slow.join(', '))} will come back soon.` : 'Every note at the first try.', ok ? ` You took about ${avg.toFixed(1)} seconds per note.` : ''), h('div.row.wrap', { style: { 'justify-content': 'center' } }, btn('Another round', () => { params = { ...params, focus: undefined }; begin(); }, { icon: 'restart', kind: 'gold' }), btn(`Next: ${ctx.tx(next.title)}`, () => ctx.open(next), { kind: 'soft', after: 'next' }))));
  }
  begin();
}

export function reading(ctx, el, scope, params) {
  const body = h('div', { style: { 'min-height': 0 } }), dock = h('div.dock'), last = ctx.coach.progress().reading.at(-1);
  frame(ctx, el, 'Reading test', body, dock);
  fill(body, h('div.task', h('h1.d0', 'Two minutes of notes'), h('p.big', { style: { 'max-width': '44ch' } }, 'Notes appear one after another. Play each one as soon as you know it. They get harder or easier with you, so some mistakes are part of the test.'), last ? h('p', { style: { 'font-weight': 700 } }, `Last time: ${last.level} of 100`) : null, btn('Start the test', start, { icon: 'play', kind: 'gold xl' })));
  function start() {
    ctx.audio.unlock();
    const session = ctx.coach.activity.start('reading-test', { planId: params.planId }), run = scope.child(); run.defer(() => session.end()); ctx.wake(run);
    const test = ctx.coach.readingTest(), t0 = performance.now(), clock = h('span.num.d.d3'), left = () => Math.max(0, 120 - Math.floor((performance.now() - t0) / 1000));
    const drill = noteDrill(ctx, run, { kind: 'read', quick: true, range: [36, 96], next: () => left() > 0 ? test.next() : null, onTouch: () => session.touch(), onAnswer: a => test.answer({ correct: a.correct, ms: a.ms }), onDone: () => finish() });
    ctx.listening.begin(run);
    let over = false;
    const tick = () => { const s = left(); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (!s) finish(); };
    fill(body, h('div', { style: { height: '100%', position: 'relative' } }, h('div', { style: { position: 'absolute', right: '26px', top: '14px' }, role: 'timer' }, clock), drill.el, h('div', { style: { position: 'absolute', left: '50%', bottom: '12px', transform: 'translateX(-50%)' } }, btn('I don’t know this one', () => { session.touch(); drill.skip(); }, { kind: 'soft sm' })))); fill(dock, drill.box);
    tick(); run.interval(tick, 250); drill.start();
    function finish() {
      if (over) return; over = true;
      const r = test.finish(); run.close(); fill(dock); ctx.resting(true);
      const t = ctx.coach.today(), next = t.done ? t.next : t.plan.find(x => !x.done) ?? t.next;
      fill(body, h('div.task', r.level == null ? [h('h1.d1', 'Too few notes to measure'), h('p.big', 'Play at least eight notes and you’ll get your number.')] : [h('div.d.pop', { style: { 'font-size': '190px', 'letter-spacing': '-.07em', 'line-height': 0.85 } }, String(r.level)), h('p.big', { style: { 'font-weight': 700 } }, 'your reading level, out of 100'), h('p.big', r.change == null ? 'This is your starting point. The test comes back every two weeks.' : r.change > 0 ? `Up ${r.change} since the last test.` : r.change === 0 ? 'The same as last time. Steady.' : `${-r.change} below last time. Days differ; the trend is what counts.`)], h('div.row.wrap', { style: { 'justify-content': 'center' } }, btn('Again', () => ctx.go('reading', {}, { replace: true }), { icon: 'restart', kind: 'soft' }), btn(`Next: ${ctx.tx(next.title)}`, () => ctx.open(next), { after: 'next', kind: 'gold' }))));
    }
  }
}

const EAR = { 'same-note': 'Find the note', 'higher-lower': 'Higher or lower', melody: 'Play it back' };
export function ear(ctx, el, scope, params) {
  const session = ctx.coach.activity.start('ear', { planId: params.planId }); scope.defer(() => session.end()); ctx.wake(scope);
  const all = ctx.music.earExercises, body = h('div', { style: { 'min-height': 0 } }), dock = h('div.dock');
  const first = all.find(e => e.id === params.exerciseId) ?? all[0];
  let kind = first.kind, lvl = first.level ?? 1, round = null, score = { ok: 0, n: 0 };
  const kinds = segmented([...new Set(all.map(e => e.kind))].map(k => [k, EAR[k] ?? k]), kind, v => { kind = v; lvl = Math.min(...all.filter(e => e.kind === v).map(e => e.level)); score = { ok: 0, n: 0 }; ask(); }, { label: 'Exercise' });
  frame(ctx, el, 'Ear training', body, dock, { extra: kinds });
  let current = first;
  const pickNext = () => { const pool = all.filter(e => e.kind === kind && e.level === lvl && e !== current); return pool[Math.floor(Math.random() * pool.length)] ?? all.find(e => e.kind === kind) ?? all[0]; };
  function ask(ex = pickNext()) {
    round?.close(); round = scope.child(); const mine = round; current = ex; ctx.audio.stopAll(); session.touch();
    const v = parseVersion({ id: ex.id, title: 'Ear', time: [64, 4], key: 'C', tempo: 84, versions: { x: { R: pad(ex.notes) } } }, 'x'), seq = v.notes, beat = 60000 / (ex.tempo ?? 84);
    const reply = h('div.reply', { role: 'status' }), acts = h('div.row', { style: { 'justify-content': 'center' } }), dots = h('div.pips');
    let at = 0, slips = 0, playing = false, answered = false;
    const [from, to] = rangeFor(seq.map(n => n.midi), innerWidth > 900 ? 15 : 10);
    const piano = createPiano({ from, to, names: ctx.names, show: 'c', onDown: m => ctx.input.press(m), onUp: m => ctx.input.release(m) });
    const listen = () => {
      ctx.audio.unlock(); session.touch(); if (playing) return; playing = true; ctx.listening.pause();
      seq.forEach(n => round === mine && mine.timeout(() => ctx.audio.playNote(n.midi, { velocity: 80, dur: n.dur * beat / 1000 }), 120 + n.start * beat));
      const end = Math.max(...seq.map(n => n.start + n.dur)) * beat + 350;
      mine.timeout(() => { playing = false; if (kind !== 'higher-lower' && !answered) ctx.listening.resume({ auto: true }); }, end);
    };
    const result = ok => {
      answered = true; score.n++; if (ok) score.ok++;
      ctx.coach.record({ type: 'ear', exerciseId: ex.id, kind: ex.kind, correct: ok, planId: params.planId }); ctx.listening.pause();
      const max = Math.max(...all.filter(e => e.kind === kind).map(e => e.level)); streak = ok ? streak + 1 : 0; if (streak >= 3 && lvl < max) { lvl++; streak = 0; }
      fill(acts, btn('Next one', () => ask(), { after: 'next', kind: 'gold' }), btn('Hear it again', listen, { icon: 'ear', kind: 'soft' }));
    };
    const say = (t, c = '', i) => { reply.className = `reply ${c}`; fill(reply, i ? icon(i, 26) : null, h('span', t)); };
    fill(body, h('div.task', h('div.ask', { style: { 'font-size': '40px', 'max-width': '22ch' } }, ctx.tx(ex.prompt)), h('button', { type: 'button', class: 'pop', 'aria-label': 'Play the sound', style: { width: '128px', height: '150px', background: 'var(--gold)', color: '#16161A', 'border-radius': '4px 4px 24px 24px', 'border-top': '10px solid #16161A', display: 'grid', 'place-items': 'center' }, onclick: listen }, icon('ear', 56)), kind === 'melody' ? dots : null, reply, acts, score.n ? h('p.mute', `${score.ok} of ${score.n} so far`) : null));
    if (kind === 'higher-lower') {
      const d = seq.at(-1).midi - seq[0].midi, answer = d > 0 ? 'up' : d < 0 ? 'down' : 'same', words = { up: 'Higher', down: 'Lower', same: 'The same' };
      fill(dock);
      fill(acts, Object.entries(words).map(([k, t]) => btn(t, () => { if (answered) return; const ok = k === answer; say(ok ? `Yes, ${ctx.note(seq[0].midi)} then ${ctx.note(seq.at(-1).midi)}.` : `It was ${words[answer].toLowerCase()}: ${ctx.note(seq[0].midi)} then ${ctx.note(seq.at(-1).midi)}.`, ok ? 'ok pop' : 'bad', ok ? 'check' : 'cross'); result(ok); }, { icon: k, kind: 'soft' })));
    } else {
      fill(dots, seq.map(() => h('i'))); fill(dock, h('div.keysbox', piano.el));
      ctx.listening.begin(mine); ctx.listening.pause();
      fill(acts, btn('Hear it again', listen, { icon: 'ear', kind: 'soft' }), btn('Show me', () => { slips = 9; piano.set(seq[at].midi, 'hint'); }, { icon: 'help', kind: 'soft' }));
      mine.listen(ctx.input, 'note', e => {
        if (e.type !== 'on' || answered || playing) return; session.touch();
        const want = seq[at];
        if (e.midi === want.midi) { piano.clear(); piano.flash(e.midi, 'ok'); dots.children[at].className = 'ok'; at++; if (at === seq.length) { say(slips ? 'You found it.' : seq.length > 1 ? 'Note for note.' : `Yes, ${ctx.note(want.midi)}.`, 'ok pop', 'check'); result(slips < 3); } }
        else if ((e.confidence ?? 1) >= 0.5) { slips++; piano.flash(e.midi, 'bad'); say(e.midi < want.midi ? 'Higher than that.' : 'Lower than that.', 'bad', e.midi < want.midi ? 'up' : 'down'); if (slips >= 5) piano.set(want.midi, 'hint'); }
      });
    }
    mine.timeout(listen, 450);
  }
  let streak = 0;
  ask(first);
}
/** Ear melodies are short strings without full bars; a rest fills them up for the parser. */
function pad(notes) {
  const clean = notes.replace(/\|/g, ' ').trim(), L = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 };
  let rest = 64 - clean.split(/\s+(?![^[]*\])/).reduce((a, t) => { const m = /([whqes])(\.)?(3)?[~^\d]*$/.exec(t); return a + L[m[1]] * (m[2] ? 1.5 : 1) * (m[3] ? 2 / 3 : 1); }, 0), out = clean;
  for (const [k, d] of Object.entries(L)) while (rest >= d - 1e-6) { out += ` R${k}`; rest -= d; }
  return out;
}

export function warmups(ctx, el, scope) {
  const list = [...ctx.music.warmups].sort((a, b) => a.level - b.level);
  fill(el, h('div.page', h('div.page-head', h('h1.d1', 'Warm-ups'), btn('Back', () => ctx.back('practice'), { icon: 'back', kind: 'soft sm' })), list.map(w => {
    const v = w.versionOrder?.[0] ?? Object.keys(w.versions)[0], inc = h('div.inc', { 'aria-hidden': 'true' }, incipit(w, v));
    return h('button.songrow', { type: 'button', onclick: () => choose(w) }, h('span', h('span.t', ctx.tx(w.title)), h('span.c', { style: { display: 'block' } }, ctx.tx(w.why))), inc, level(w.level), h('span.best', icon('play', 26)));
  })));
  async function choose(w) {
    const ids = w.versionOrder ?? Object.keys(w.versions);
    const pick = ids.length === 1 ? ids[0] : await ctx.dialog(close => [h('h2.d2', ctx.tx(w.title)), h('p.big', ctx.tx(w.why)), h('div.col.g8', ids.map(id => btn(ctx.tx(w.versions[id].about ?? id), () => close(id), { kind: id === ids[0] ? 'gold' : 'soft' })))], { label: ctx.tx(w.title) });
    if (pick) ctx.go('live', { warmupId: w.id, versionId: pick });
  }
}
