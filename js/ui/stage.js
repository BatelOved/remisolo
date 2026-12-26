// The playing surface: sheet music, moving cursor, falling notes, on-screen keys, judging.
// Used by songs, warm-ups, lesson phrases and replays.
import { h, fill, svg, createScope, reducedMotion } from './dom.js';
import { engrave, barAt, barStart } from './engrave.js';
import { createPiano, rangeFor, isBlack } from './piano.js';
import { icon } from './icons.js';
import { countKeys } from './widgets.js';
import { playedTempo, replayTimeline, looksWaited } from './words.js';
import { createJudge } from '../engine/judge.js';

// Marks above the notes. Early and late are right notes: a check with an arrow to the side they leaned to.
const MARKS = { ok: 'M-6 0-2 4 6-5', ea: 'M-2 0 1.5 3.5 8-4.500M-5 0h-7M-8.500-3.500-12 0l3.500 3.500', la: 'M-8 0-4.500 3.500 2-4.500M5 0h7M8.500-3.500 12 0 8.500 3.500', no: 'M-5-5 5 5M5-5-5 5', mi: 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0', un: 'M-6 0h12' };
const KIND = { correct: 'ok', early: 'ea', late: 'la', wrong: 'no', missed: 'mi', unsure: 'un' };
const STATES = ['correct', 'early', 'late', 'wrong', 'missed', 'unsure'];
const BLOCKED = ['refused', 'unsupported', 'interrupted'];
/** What the marks mean, for the replay and the options. */
export const legend = () => h('div.legend', [['ok', 'check', 'right'], ['near', 'early', 'a little early'], ['near', 'late', 'a little late'], ['bad', 'cross', 'wrong key'], ['bad', 'ring', 'missed'], ['unsure', 'unsure', 'not heard clearly']].map(([c, i, t]) => h('span', { style: { color: `var(--${c})` } }, icon(i, 22), t)));

/**
 * cfg: { version, hands, sp, onEnd(result, take, info), onPass(result, info), onState(state), onProblem(problem) }
 * countEl shows the count-in; the caller places it where it covers no music.
 * state.opts: { mode:'flow'|'wait', tempoPct, band, click, otherHand, countIn, loop:{from,to}|null, speedUp, names, fingers, falling, piano }
 */
export function createStage(ctx, scope, cfg) {
  const { version } = cfg;
  const opts = { mode: 'flow', tempoPct: 100, band: false, click: false, otherHand: false, countIn: 1, loop: null, speedUp: false, names: 'none', fingers: true, falling: false, piano: true, hands: version.hands, ...cfg.opts };
  let state = 'idle';           // idle | counting | playing | paused | demo | done
  let run = null, player = null, judge = null, eng = null, piano = null, take = [], pos = startPos(), shown = pos;
  let speeds = [], streak = 0, lastSystem = -1, laneEl = null, laneScale = 0, resumeCancel = null, resuming = 0;
  const painted = new Map(), held = new Map();
  let kept = null;              // the marks of a finished run, shown all at once

  const sheet = h('div.sheet', { style: { overflow: 'auto', height: '100%' } });
  const pianoBox = h('div.keysbox');
  const fallBox = h('div.fallbox');
  const count = h('div.count');
  const wrap = h('div', { style: { position: 'relative', height: '100%', display: 'grid', 'grid-template-rows': 'minmax(0,1fr)', background: 'var(--paper)' } }, sheet);
  const cursor = h('div.cursor');
  const content = h('div', { style: { position: 'relative', margin: '0 auto' } });
  sheet.append(content);

  const bpm = () => version.tempo * opts.tempoPct / 100;
  const quarterMs = () => 60000 / bpm();
  function startPos() { return opts.loop ? barStart(version, opts.loop.from) : 0; }
  function endPos() { return opts.loop ? barStart(version, opts.loop.to) + (version.pickup && opts.loop.to === 0 ? version.pickup : version.barLen) : version.length; }
  let mineKey = '', mineList = [];
  /** The notes the learner plays now: chosen hands, inside the loop. */
  const mine = () => {
    const key = `${opts.hands}|${opts.loop?.from}|${opts.loop?.to}`;
    if (key !== mineKey) { mineKey = key; mineList = version.notes.filter(n => opts.hands.includes(n.hand) && n.start >= startPos() - 1e-6 && n.start < endPos() - 1e-6); }
    return mineList;
  };
  const others = () => version.hands.filter(x => !opts.hands.includes(x));

  // ---------- drawing ----------
  let hinted = '';
  function layout() {
    const box = sheet.getBoundingClientRect();
    const w = Math.max(320, box.width || 1100), sp = cfg.sp ?? (w < 900 ? 9.5 : version.hands.length > 1 ? 11 : 12.5);
    const falling = opts.falling;
    wrap.style.gridTemplateRows = falling ? 'auto minmax(0,1fr)' : 'minmax(0,1fr)';
    const draw = (sp, close) => engrave(version, { ...close, width: Math.min(w - 32, cfg.maxWidth ?? 1500), sp, names: opts.names === 'none' ? 'none' : ctx.names, fingers: opts.fingers, marks: true, single: falling, stretch: 1.25, margin: 1.4, ...cfg.engrave });
    eng = draw(falling ? sp * 0.84 : sp);
    // Two whole lines should fit, so the next line can be read ahead. The music gets a little smaller for it, never tiny.
    if (!falling && box.height > 0 && !fits(eng, box.height)) {
      const large = eng; let ok = false;
      for (const [from, to, close] of [[sp - 0.4, 8.4, { gap: 2.2 }], [sp - 0.4, 7.2, { gap: 1.4, compact: true }]]) for (let s = from; !ok && s >= to; s -= 0.4) { eng = draw(s, close); ok = fits(eng, box.height); }
      // No room for two at any readable size: one large line, and the top of the next one below it.
      if (!ok) { eng = large; for (let s = sp; s >= 8 && eng.systems.some(x => x.height > box.height - 40); s -= 0.4) eng = draw(s, { gap: 2.2 }); }
    }
    content.style.width = `${eng.width}px`; content.style.height = `${eng.height}px`;
    content.style.marginTop = falling ? '0' : `${Math.max(0, (box.height - eng.height) / 2 * (eng.height < box.height * 0.8 ? 0.8 : 0))}px`;
    fill(content, cursor, svg(eng.svg));
    sheet.style.overflow = falling ? 'hidden' : 'auto';
    sheet.style.height = falling ? `${eng.height}px` : '100%';
    if (!falling) content.style.transform = '';
    if (falling) wrap.insertBefore(fallBox, count); else fallBox.remove();
    if (opts.loop) shadeLoop();
    for (const e of version.events) if (!opts.hands.includes(e.hand)) content.querySelector(`[data-e="${e.id}"]`)?.classList.add('dim');
    lastSystem = -1;
    for (const [id, v] of painted) paintNote(id, v);
    drawPiano(); if (falling) drawLanes();
    place(shown, true); hinted = ''; showNext();   // the new keyboard starts dark
    cfg.onLayout?.(eng, content);
  }
  /** Every line together with the one after it, not only the first two. */
  const fits = (e, room) => e.systems.every((s, i) => { const n = e.systems[i + 1] ?? s; return n.y + n.height - s.y <= room - 2; });
  function shadeLoop() {
    for (const s of eng.systems) {
      const inside = s.bars.filter(b => b.bar >= opts.loop.from && b.bar <= opts.loop.to);
      if (inside.length) content.prepend(h('div.loopshade', { style: { left: `${inside[0].x0}px`, width: `${inside.at(-1).x1 - inside[0].x0}px`, top: `${s.top - 14}px`, height: `${s.bottom - s.top + 28}px` } }));
    }
  }
  function drawPiano() {
    if (!opts.piano) { pianoBox.hidden = true; piano = null; return; }
    pianoBox.hidden = false;
    const wide = (pianoBox.parentElement?.clientWidth || innerWidth) > 900;
    const [from, to] = rangeFor(version.notes.map(n => n.midi), wide ? 17 : 12);
    piano = createPiano({ from, to, names: ctx.names, show: opts.names === 'none' ? 'c' : 'all', onDown: m => { ctx.input.press(m); }, onUp: m => ctx.input.release(m) });
    fill(pianoBox, piano.el);
    showNext();
  }
  function drawLanes() {
    const [from, to] = piano ? [piano.from, piano.to] : rangeFor(version.notes.map(n => n.midi), 17);
    const whites = []; for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
    const n = whites.length, xOf = m => isBlack(m) ? (whites.indexOf(m - 1) + 1) / n - 0.31 / n : whites.indexOf(m) / n, wOf = m => (isBlack(m) ? 0.62 : 0.94) / n;
    laneScale = 92;
    laneEl = h('div.lane');
    for (const x of version.notes) laneEl.append(h('div.fn', { 'data-n': x.id, class: `${x.hand}${opts.hands.includes(x.hand) ? '' : ' dim'}`, style: { left: `${(xOf(x.midi) + (isBlack(x.midi) ? 0 : 0.03 / n)) * 100}%`, width: `${wOf(x.midi) * 100}%`, bottom: `${x.start * laneScale}px`, height: `${Math.max(20, x.dur * laneScale - 5)}px` } }, x.finger ?? ''));
    fill(fallBox, whites.filter(m => m % 12 === 0 || m % 12 === 5).map(m => h('div.gridl', { style: { left: `${xOf(m) * 100}%` } })), laneEl);
  }
  const pad = () => eng.sp * 1.9;
  /** Moves the cursor to position q. */
  function place(q, jump) {
    if (!eng) return;
    shown = q;
    const c = Math.max(startPos(), Math.min(endPos() - 1e-4, q)), { x, system } = eng.xAt(c), s = eng.systems[system];
    cursor.style.transform = `translate3d(${(x - 15).toFixed(2)}px,${(s.top - pad()).toFixed(1)}px,0)`;
    if (opts.falling) {
      content.style.transform = `translate3d(${(-x + Math.min(320, sheet.clientWidth * 0.3)).toFixed(2)}px,0,0)`;
      if (laneEl) laneEl.style.transform = `translate3d(0,${(q * laneScale).toFixed(1)}px,0)`;
    }
    if (system !== lastSystem) {
      cursor.style.height = `${s.bottom - s.top + pad() * 2}px`;
      if (!opts.falling) {
        // Whole lines only: this one and as many of the next as fit.
        const room = sheet.clientHeight, off = content.offsetTop || 0; let last = system;
        while (eng.systems[last + 1] && eng.systems[last + 1].y + eng.systems[last + 1].height - s.y <= room - 2) last++;
        const spare = room - (eng.systems[last].y + eng.systems[last].height - s.y), end = Math.max(0, sheet.scrollHeight - room);
        const now = sheet.scrollTop, ahead = eng.systems[Math.min(system + 1, eng.systems.length - 1)];
        // The page stays still as long as this line and the next one are in sight.
        const top = !jump && s.y + off >= now - 1 && ahead.y + ahead.height + off <= now + room ? now : Math.max(0, Math.min(end, s.y + off - Math.min(spare / 2, last > system ? 24 : spare * 0.4)));
        sheet.scrollTo({ top, behavior: jump || reducedMotion() ? 'auto' : 'smooth' });
        content.querySelectorAll('.sy').forEach((g, i) => { const v = eng.systems[i], y = v.y + off; g.classList.toggle('cut', i !== system && !(i === system + 1 && last === system) && y + v.height > top + 4 && y < top + room - 4 && (y < top - 3 || y + v.height > top + room + 3)); });
      }
      lastSystem = system;
    }
  }
  const noteEl = id => content.querySelectorAll(`.nt[data-n="${id}"]`);
  function paintNote(id, verdict) {
    painted.set(id, verdict);
    for (const el of noteEl(id)) { el.classList.remove(...STATES); el.classList.add(verdict); }
    laneEl?.querySelector(`[data-n="${id}"]`)?.classList.add(verdict);
    const evId = id.split('.')[0], spot = eng?.events.get(evId), ev = content.querySelector(`.ev[data-e="${evId}"]`);
    if (!spot || !ev) return;
    const all = version.notes.filter(n => n.eventId === evId).map(n => KIND[painted.get(n.id)]).filter(Boolean);
    const worst = ['no', 'mi', 'ea', 'la', 'un', 'ok'].find(k => all.includes(k));
    ev.classList.add('judged'); ev.querySelector('.mk')?.remove();
    ev.append(svg(`<svg xmlns="http://www.w3.org/2000/svg"><path class="mk ${worst}" transform="translate(${spot.x.toFixed(1)} ${(spot.markY + (spot.above ? -7 : 7)).toFixed(1)})" d="${MARKS[worst]}"/></svg>`).firstElementChild);
  }
  function clearPaint() {
    painted.clear();
    content.querySelectorAll('.mk').forEach(e => e.remove());
    content.querySelectorAll('.judged').forEach(e => e.classList.remove('judged'));
    content.querySelectorAll('.nt').forEach(e => e.classList.remove(...STATES));
    laneEl?.querySelectorAll('.fn').forEach(e => e.classList.remove(...STATES));
    piano?.clear();
  }
  /** Lights the keys that come next. */
  function showNext(notes) {
    if (!piano) return;
    const list = notes ?? nextGroup();
    const key = list.map(n => n.id).join();
    if (key === hinted && notes === undefined) return;
    piano.clear(); hinted = key;
    for (const n of list) piano.set(n.midi, n.hand === 'L' ? 'hintl' : 'hint', opts.fingers && n.finger ? String(n.finger) : undefined);
  }
  function nextGroup() {
    if (state === 'demo') { const on = version.notes.filter(n => n.start <= pos + 0.02 && n.start + n.dur * 0.92 > pos); return on; }
    const list = mine();
    if (opts.mode === 'wait' && run?.groups && state === 'playing') return (run.groups[run.at]?.notes ?? []).filter(n => !run.hit.has(n.id));
    const q = state === 'idle' ? startPos() : pos;
    const next = list.find(n => n.start >= q - 0.3 && !painted.has(n.id));
    return next ? list.filter(n => Math.abs(n.start - next.start) < 0.02 && !painted.has(n.id)) : [];
  }
  const setState = s => { state = s; wrap.dataset.state = s; cfg.onState?.(s); };

  // ---------- running ----------
  function begin() {
    end();
    run = scope.child();
    clearPaint(); kept = null; hinted = ''; take = []; streak = 0; held.clear(); pos = startPos(); speeds = [{ from: pos, pct: opts.tempoPct }];
    run.at = 0; run.hit = new Set(); run.started = performance.now();
    lastSystem = -1; place(pos);
    ctx.wake(run);
  }
  function end() { resumeCancel?.(); resumeCancel = null; run?.close(); run = null; player = null; fill(count); ctx.input.setExpected?.([]); }
  const newJudge = () => createJudge({ notes: mine(), tempo: bpm(), mode: opts.mode, source: ctx.input.status?.source ?? 'screen', beatOffset: 0 });

  function play() {
    ctx.audio.unlock();
    begin();
    judge = newJudge();
    const mineRun = run, ready = ctx.listening.begin(run, { onBackground: () => pause() });
    run.listen(ctx.input, 'note', onNote);
    run.listen(ctx.input, 'status', () => blocked());
    if (opts.mode === 'wait') startWait(); else startFlow();
    Promise.resolve(ready).then(() => { if (run === mineRun) blocked(); });
  }
  /** The microphone is gone while the song needs it: the song waits instead of running on unheard. */
  function blocked() {
    const s = ctx.input.status ?? {};
    if (document.hidden || s.source === 'cable' || s.micOn || !BLOCKED.includes(s.problem) || !ctx.listening.active || !['playing', 'counting'].includes(state)) return false;
    pause(); cfg.onProblem?.(s.problem); return true;
  }
  /** By microphone the app counts in without a sound, so it cannot hear itself. */
  const byEar = () => ctx.listening.active && ctx.input.status?.source !== 'cable';
  function startFlow() {
    player = ctx.audio.createPlayer(version, { tempo: bpm(), hands: opts.otherHand ? others() : [], band: opts.band, click: opts.click, loop: opts.loop, countIn: opts.countIn, countInClick: !byEar(), loopGap: opts.loop ? version.barLen : 0 });
    const p = player;
    run.defer(() => p.stop());
    let passes = 0;
    p.on('loop', () => { finishPass(++passes); });
    p.on('end', () => { if (state === 'playing' || state === 'counting') finish(); });
    if (opts.countIn) setState('counting'); else setState('playing');
    let lastBeat = null, expected = ''; const lead = countBeats();
    run.frame(() => {
      if (state === 'paused' || player !== p) return;
      pos = p.position();
      const left = startPos() - pos;
      if (state === 'counting') {
        const at = lead.filter(b => b.q <= pos + 0.02).length - 1;
        if (at !== lastBeat) { lastBeat = at; showCount(lead.map(b => b.n), at); }
        if (left <= 0.02) { showCount(); setState('playing'); }
      }
      place(pos);
      if (state === 'playing') applyVerdicts(judge.advance(pos));
      showNext();
      const due = judge.expected(pos), key = due.map(n => `${n.midi}@${n.start}`).join();
      if (key !== expected) { expected = key; ctx.input.setExpected?.(due); }
    });
    p.start();
  }
  const countUnit = () => 4 / version.time[1] * (version.time[1] === 8 && version.time[0] % 3 === 0 && version.time[0] > 3 ? 3 : 1);
  /** The beats before the music starts, with their real numbers in the bar: an upbeat on 4 is counted "1 2 3". */
  function countBeats() {
    const unit = countUnit(), zero = version.pickup || 0, from = startPos(), perBar = Math.round(version.barLen / unit), out = [];
    for (let k = Math.ceil((from - opts.countIn * version.barLen - zero) / unit - 1e-6); zero + k * unit < from - 1e-6; k++) out.push({ q: zero + k * unit, n: ((k % perBar) + perBar) % perBar + 1 });
    return out;
  }
  function showCount(numbers, at) {
    fill(count, numbers ? countKeys(numbers, at) : null);
    if (numbers && at >= 0 && !reducedMotion()) cursor.animate?.([{ opacity: 1 }, { opacity: 0.6 }], { duration: 260 });
  }
  function startWait() {
    const list = mine(), groups = [];
    for (const n of list) { const g = groups.at(-1); if (g && Math.abs(g.start - n.start) < 0.02) g.notes.push(n); else groups.push({ start: n.start, notes: [n] }); }
    run.groups = groups;
    if (!groups.length) { finish(); return; }
    pos = groups[0].start; setState('playing');
    if (opts.otherHand) playOthers(startPos(), pos + 0.01);
    expectGroup(); showNext();
    run.frame(() => {
      if (state !== 'playing') return;
      const d = pos - shown;
      if (Math.abs(d) > 0.002) place(Math.abs(d) > 3 ? pos : shown + d * 0.2); 
    });
  }
  function expectGroup() { ctx.input.setExpected?.(judge.expected(pos)); run.stepAt = performance.now(); }
  function playOthers(from, to) {
    for (const n of version.notes) if (!opts.hands.includes(n.hand) && n.start >= from - 1e-6 && n.start < to - 1e-6)
      run.timeout(() => ctx.audio.playNote(n.midi, { velocity: 60, dur: n.dur * quarterMs() / 1000 }), Math.max(0, (n.start - from) * quarterMs()));
  }
  function onNote(e) {
    if (e.type === 'off') { const t = held.get(e.midi); if (t) { t.dur = (e.time - t.at) / quarterMs(); held.delete(e.midi); } return; }
    if (state !== 'playing' && state !== 'counting') return;
    cfg.onTouch?.();
    const time = e.time;
    const q = opts.mode === 'wait' ? pos : player.timeToPosition(time);
    const out = judge.noteOn({ midi: e.midi, time, confidence: e.confidence, source: e.source }, q);
    const entry = { midi: e.midi, start: opts.mode === 'wait' ? (performance.now() - run.started) / quarterMs() : q, at: e.time, dur: 0.5, velocity: e.velocity, verdict: out[0]?.verdict ?? 'extra', noteId: out[0]?.noteId ?? null };
    take.push(entry); held.set(e.midi, entry);
    applyVerdicts(out, e.midi);
    if (opts.mode === 'wait') advanceWait(out);
  }
  function applyVerdicts(list, midi) {
    for (const v of list ?? []) {
      const good = v.verdict === 'correct' || v.verdict === 'early' || v.verdict === 'late';
      // A key written for both hands at once is one press; a wrong key stays marked as wrong when its note runs out.
      if (v.noteId && (opts.mode !== 'wait' || good || v.verdict === 'unsure') && !(v.verdict === 'missed' && painted.get(v.noteId) === 'wrong')) {
        const n = version.notes.find(x => x.id === v.noteId);
        for (const x of version.notes) if (x === n || (x.midi === n.midi && Math.abs(x.start - n.start) < 1e-3 && opts.hands.includes(x.hand))) paintNote(x.id, v.verdict);
      }
      if (good) { streak++; if (piano?.has(v.midi)) piano.flash(v.midi, v.verdict === 'correct' ? 'ok' : v.verdict, v.verdict === 'correct' ? 450 : 650); }
      else if (v.verdict === 'wrong' || v.verdict === 'extra') { streak = 0; if (piano && midi != null) piano.flash(midi, 'bad', 600); cfg.onWrong?.(midi, v); }
      else if (v.verdict === 'missed') streak = 0;
      cfg.onVerdict?.(v, streak, midi);
    }
  }
  function advanceWait(out) {
    for (const v of out) if (v.noteId && v.verdict !== 'wrong' && v.verdict !== 'extra') { const n = version.notes.find(x => x.id === v.noteId); for (const x of run.groups[run.at]?.notes ?? []) if (x.midi === n.midi) run.hit.add(x.id); }
    const g = run.groups[run.at];
    if (!g || !g.notes.every(n => run.hit.has(n.id))) { expectGroup(); return; }
    const from = g.start; run.at++;
    const next = run.groups[run.at];
    if (!next) {
      if (opts.otherHand) playOthers(from + 0.02, endPos());
      const r = judge.result();
      if (opts.loop && cfg.loopForever) { cfg.onPass?.(r, info()); run.timeout(() => { run.at = 0; run.hit.clear(); clearPaint(); judge = newJudge(); pos = run.groups[0].start; take = []; run.started = performance.now(); expectGroup(); hinted = ''; showNext(); }, 700); }
      else run.timeout(finish, 650);
      return;
    }
    if (opts.otherHand) playOthers(from + 0.02, next.start + 0.02);
    pos = next.start; expectGroup(); run.timeout(() => showNext(), 180);
  }
  const info = () => ({ tempoPct: opts.mode === 'wait' ? opts.tempoPct : playedTempo(speeds, endPos()), mode: opts.mode, hands: opts.hands, loop: opts.loop });
  function finishPass() {
    applyVerdicts(judge.advance(endPos() + 9));
    const r = judge.result();
    const before = opts.tempoPct, was = info();
    if (opts.speedUp && r.score >= 85 && opts.tempoPct < 100) { opts.tempoPct = Math.min(100, opts.tempoPct + 5); player.setTempo(bpm()); judge.setTempo(bpm()); }
    speeds = [{ from: startPos(), pct: opts.tempoPct }];
    cfg.onPass?.(r, { ...was, faster: opts.tempoPct > before, nextPct: opts.tempoPct, take: take.slice() });
    run.timeout(() => clearPaint(), 0); take = []; judge = newJudge(); streak = 0;
  }
  function finish() {
    if (opts.mode !== 'wait') applyVerdicts(judge.advance(endPos() + 9));
    const r = judge.result(), was = info(), t = take.map(({ at, ...x }) => ({ ...x, start: Math.round(x.start * 1000) / 1000, dur: Math.round(x.dur * 1000) / 1000 }));
    end(); setState('done'); place(startPos());
    cfg.onEnd?.(r, t, was);
  }
  function pause() {
    if (state === 'demo') { stop(); return; }
    // The count before going on is stopped as well, for example when the app is left just then.
    if (state === 'paused') { resuming++; resumeCancel?.(); resumeCancel = null; fill(count); ctx.listening.pause(); return; }
    if (state !== 'playing' && state !== 'counting') return;
    resumeCancel?.(); resumeCancel = null; fill(count);
    player?.pause(); ctx.listening.pause(); setState('paused');
  }
  async function resume() {
    if (state !== 'paused' || !run) return;
    const mineRun = run, turn = ++resuming; resumeCancel?.(); resumeCancel = null;
    ctx.audio.unlock();
    const ready = ctx.listening.resume();
    if (opts.mode === 'wait') { setState('playing'); run.stepAt = performance.now(); await ready; if (run === mineRun) blocked(); return; }
    await Promise.race([ready, new Promise(r => setTimeout(r, 2500))]);
    if (run !== mineRun || state !== 'paused' || turn !== resuming) return;
    const s = ctx.input.status ?? {};
    if (ctx.listening.active && s.source === 'none' && BLOCKED.includes(s.problem)) { ctx.listening.pause(); cfg.onProblem?.(s.problem); return; }
    const total = Math.min(4, Math.round(version.barLen / countUnit())), beat = quarterMs() * countUnit(); let n = total;
    const tick = () => {
      if (run !== mineRun) return;
      if (n <= 0) { fill(count); resumeCancel = null; player?.resume(); setState(pos < startPos() ? 'counting' : 'playing'); return; }
      showCount(Array.from({ length: total }, (_, i) => i + 1), total - n); n--; resumeCancel = run.timeout(tick, beat);
    };
    tick();
  }
  /** Plays the piece for the learner. Nothing is judged and the microphone stays off. */
  function demo({ hands = version.hands } = {}) {
    ctx.audio.unlock(); begin();
    player = ctx.audio.createPlayer(version, { tempo: bpm(), hands, band: opts.band, click: false, loop: opts.loop, countIn: 0 });
    const p = player; run.defer(() => p.stop());
    p.on('end', () => { if (state === 'demo') stop(); });
    p.on('loop', () => { hinted = ''; });
    setState('demo');
    run.frame(() => { if (player !== p) return; pos = p.position(); place(pos); showNext(); });
    run.interval(() => cfg.onTouch?.(), 10000);
    const hide = () => { if (document.hidden) stop(); }; run.on(document, 'visibilitychange', hide);
    p.start();
  }
  /** Shows how a finished run went, all of it at once. verdicts: Map(noteId -> verdict), or read from the kept keys. */
  function review(notes, verdicts) {
    const last = new Map(notes.filter(n => n.noteId).map(n => [n.noteId, n.verdict]));
    kept = new Map(mine().map(n => [n.id, STATES.includes(verdicts?.get(n.id)) ? verdicts.get(n.id) : last.get(n.id) ?? 'missed']));
    clearPaint(); for (const [id, v] of kept) paintNote(id, v);
    hinted = ''; showNext();
  }
  /** Plays back a recorded take to its last note, with its marks already in place. waited: it was played in "Wait for me". */
  function replay(notes, { waited, verdicts } = {}) {
    ctx.audio.unlock(); begin();
    const quarter = quarterMs() / 1000, written = new Map(version.notes.map(n => [n.id, n.start]));
    const slow = waited ?? looksWaited(notes, written, quarter), line = replayTimeline(notes, { written, quarter, length: version.length, waited: slow });
    const points = line.points;
    let i = 0, p = 0, on = [], t0 = 0;
    review(notes, verdicts);
    setState('demo');
    run.on(document, 'visibilitychange', () => { if (document.hidden) stop(); });
    run.frame(now => {
      t0 ||= now + 250; const t = (now - t0) / 1000;
      while (p < points.length - 1 && points[p + 1].at <= t) p++;
      const a = points[p], b = points[p + 1];
      pos = slow || !b ? a.q : a.q + (b.q - a.q) * Math.max(0, t - a.at) / (b.at - a.at);
      place(slow ? shown + (pos - shown) * (Math.abs(pos - shown) > 3 ? 1 : 0.25) : pos);
      while (i < line.keys.length && line.keys[i].at <= t) { const { note: n } = line.keys[i++], dur = Math.max(0.15, n.dur * quarter); ctx.audio.playNote(n.midi, { velocity: n.velocity || 80, dur }); piano?.set(n.midi, n.verdict === 'wrong' || n.verdict === 'extra' ? 'bad' : n.verdict === 'early' || n.verdict === 'late' ? n.verdict : 'ok'); on = on.filter(x => x.midi !== n.midi); on.push({ midi: n.midi, to: t + Math.max(0.25, dur) }); }
      on = on.filter(x => { if (x.to > t) return true; piano?.set(x.midi, null); return false; });
      if (t > line.end + 0.5) { piano?.clear(); end(); setState('done'); }
    });
  }
  function stop() { end(); ctx.audio.stopAll(); pos = startPos(); setState('idle'); hinted = ''; clearPaint(); for (const [id, v] of kept ?? []) paintNote(id, v); lastSystem = -1; place(pos); showNext(); }

  const ro = new ResizeObserver(() => { const w = sheet.clientWidth, hh = wrap.clientHeight; if (w && (w !== ro.w || Math.abs(hh - ro.h) > 2)) { ro.w = w; ro.h = hh; layout(); } });
  ro.observe(wrap);
  for (const t of ['pointerdown', 'wheel', 'touchmove']) scope.on(sheet, t, () => content.querySelectorAll('.sy.cut').forEach(g => g.classList.remove('cut')), { passive: true });   // looking around by hand shows everything
  scope.defer(() => { ro.disconnect(); end(); ctx.audio.stopAll(); });

  return {
    el: wrap, pianoEl: pianoBox, countEl: count, opts,
    get state() { return state; }, get engraving() { return eng; }, get position() { return pos; }, get streak() { return streak; }, get take() { return take; },
    play, pause, resume, stop, demo, replay, review, paintNote, clearPaint, layout, content,
    /** Wait mode: goes past a step that was not heard. It never lowers the score. */
    skip() { if (state !== 'playing' || opts.mode !== 'wait') return; const out = judge.skip(); applyVerdicts(out); advanceWait(out); },
    /** Milliseconds the current step has been waiting. */
    get waited() { return state === 'playing' && opts.mode === 'wait' && run?.stepAt ? performance.now() - run.stepAt : 0; },
    bar: () => barAt(version, Math.max(0, pos)),
    /** Changes options. A running performance stops unless only looks changed. */
    set(patch) {
      const soft = Object.keys(patch).every(k => ['names', 'fingers', 'falling', 'piano', 'speedUp', 'click'].includes(k));
      const tempoOnly = Object.keys(patch).every(k => k === 'tempoPct');
      Object.assign(opts, patch);
      if (tempoOnly) { if (run && speeds.length) speeds.push({ from: Math.max(startPos(), pos), pct: opts.tempoPct }); player?.setTempo(bpm()); judge?.setTempo(bpm()); return; }
      if (!soft && state !== 'idle') { end(); ctx.audio.stopAll(); clearPaint(); setState('idle'); }
      if (!soft) { pos = startPos(); shown = pos; }
      hinted = ''; if (eng) layout();
    }
  };
}
