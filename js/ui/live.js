// LIVE: the app listens, shows each note as it is played and scores it. Also warm-ups and "listen first".
import { h, fill, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, segmented, toggle, stepper, setrow } from './widgets.js';
import { createStage, legend } from './stage.js';
import { barsWord, bestRound } from './words.js';
import { barNumber } from './engrave.js';
import { parseVersion } from '../core/notation.js';
import { versionName } from './songs.js';

export function screen(ctx, el, scope, params) {
  const warm = !!params.warmupId, piece = warm ? ctx.warmupById.get(params.warmupId) : ctx.songById.get(params.songId);
  const versionId = params.versionId && piece.versions[params.versionId] ? params.versionId : piece.versionOrder?.[0] ?? Object.keys(piece.versions)[0];
  const version = parseVersion(piece, versionId), both = version.hands.length > 1, saved = ctx.settings.live ?? {};
  const session = ctx.coach.activity.start(warm ? 'warmup' : 'song', { planId: params.planId, ...(warm ? { warmupId: piece.id } : { songId: piece.id }) });
  scope.defer(() => session.end());
  // Note names go away by themselves only when this version went really well several times, and never while a part is being repeated.
  const known = (ctx.coach.progress().scores[piece.id] ?? []).filter(s => s.versionId === versionId && s.score >= 90).length >= 3;
  const autoNames = loop => piece.level > 2 || known && !loop ? 'none' : 'on';
  const passes = [];   // rounds of a loop that were heard: { score, tempoPct, result }

  const stage = createStage(ctx, scope, {
    version, hands: version.hands, loopForever: true,
    opts: {
      mode: params.wait != null ? (params.wait ? 'wait' : 'flow') : saved.mode ?? 'flow', tempoPct: params.tempoPct ?? 100, hands: params.hands?.filter?.(x => version.hands.includes(x)) ?? version.hands,
      band: warm ? false : saved.band ?? false, click: params.click ?? saved.click ?? false, otherHand: saved.otherHand ?? true, countIn: 1,
      names: saved.names ?? autoNames(params.loop), fingers: saved.fingers ?? true, falling: saved.falling ?? false, piano: saved.piano ?? true,
      loop: params.loop ? { from: Math.max(0, params.loop.from), to: Math.min(version.bars - 1, params.loop.to) } : null, speedUp: !!params.loop && (saved.speedUp ?? true)
    },
    onTouch: () => session.touch(),
    onState: drawDock,
    onLayout: addBarTargets,
    onVerdict: (v, streak, midi) => verdict(v, streak, midi),
    onWrong: midi => { if (stage.opts.mode === 'wait') say(`That was ${ctx.note(midi)}. Look for ${stageWanted()}.`, 6000); },
    onProblem: problem => ctx.listening.help({ problem, resume: () => stage.resume() }),
    onPass: (result, info) => {
      session.touch();
      const silent = result.heard === 0 || !result.perNote.some(n => n.playedMidi != null || ['correct', 'early', 'late'].includes(n.verdict));
      if (silent) { say('I didn’t hear you that time. Still going.', 3500); return; }
      passes.push({ score: result.score, tempoPct: info.tempoPct, result });
      say(result.heard < 80 ? 'I heard only part of that. Once more.' : info.faster ? `${result.score} points at ${info.tempoPct}%. Now ${info.nextPct}%.` : `${result.score} points at ${info.tempoPct}%. ${result.score >= 85 ? 'That sits well.' : 'Once more.'}`, 3500);
      tempo.set(info.nextPct ?? opts.tempoPct); drawDock();
      save(result, info, [], true);
    },
    onEnd: (result, take, info) => {
      const kept = save(result, info, take, !!info.loop);
      results(result, take, info, kept?.id);
    }
  });
  const { opts } = stage;
  /** A song played inside a lesson also counts for that song in today's plan. */
  const counted = () => (params.lesson && !warm ? ctx.coach.today().plan.find(i => i.kind === 'song' && !i.done && i.target?.songId === piece.id)?.id : null) ?? params.planId;
  const results = (result, take, info, recordId) => ctx.go('results', { songId: warm ? null : piece.id, warmupId: warm ? piece.id : null, versionId, result, take, info, recordId, planId: params.planId, lesson: params.lesson, whole: opts.loop ? params.whole ?? { tempoPct: 100, wait: false } : null, before: opts.loop ? params.before ?? (passes.length > 1 ? passes[0].score : null) : null }, { replace: true });
  const stageWanted = () => { const list = version.notes.filter(n => opts.hands.includes(n.hand) && Math.abs(n.start - stage.position) < 0.02).map(n => ctx.note(n.midi)); return list.join(' and ') || 'the next note'; };
  function save(result, info, take, partial) {
    try {
      return ctx.coach.record({ type: warm ? 'warmup' : 'song', ...(warm ? { warmupId: piece.id } : { songId: piece.id }), versionId, mode: 'live', hands: info.hands, tempoPct: info.tempoPct, result, loop: info.loop ?? undefined, partial: partial || undefined, source: ctx.input.status?.source, planId: partial || info.loop ? params.planId : counted(), ...(take.length && !partial && !warm ? { take: { notes: take, tempoPct: info.tempoPct, mode: info.mode } } : {}) });
    } catch (e) { console.error(e); return null; }
  }
  const setOpt = patch => {
    if (patch.loop && ctx.settings.live?.names == null && opts.names !== autoNames(true)) { stage.set({ ...patch, names: autoNames(true) }); names.remove(); }
    else stage.set(patch);
    const keep = {}; for (const k of ['mode', 'band', 'click', 'otherHand', 'names', 'fingers', 'falling', 'piano', 'speedUp']) if (k in patch) keep[k] = patch[k]; if (Object.keys(keep).length) ctx.set({ live: { ...(ctx.settings.live ?? {}), ...keep } }); refresh();
  };

  // ---------- top ----------
  // Messages live in the top bar, so they never cover the music.
  const msg = h('div.livemsg', { role: 'status', hidden: true });
  // Songs the learner knows start without note names. Say so, or it looks as if something is missing.
  const names = h('div.livemsg', { hidden: true }, h('span', 'Note names are hidden.'), h('button', { type: 'button', onclick: () => { setOpt({ names: 'on' }); names.remove(); } }, 'Show names'));
  const namesGone = saved.names == null && known && piece.level <= 2 && !params.loop;
  const title = h('div', { style: { 'min-width': '90px', flex: '0 1 auto' } }, h('h1.d', ctx.tx(piece.title)), h('div.sub'));
  const top = h('header.top', ib('close', 'Leave', () => leave(), { kind: '' }), title, h('div.said', namesGone ? names : null, msg), ctx.listening.pill(), ib('settings', 'Options', () => openDrawer()));
  const leave = () => { if (params.lesson) ctx.back('path'); else ctx.back('songs'); };
  // ---------- transport ----------
  const dock = h('div.transport'), runEl = h('span.verdict', { 'aria-hidden': 'true' });
  /** The last note in words, beside the keys: what came, and what was meant. */
  function verdict(v, streak, midi) {
    const show = (cls, ic, text) => { runEl.className = `verdict ${cls}`; fill(runEl, ic ? icon(ic, 24) : null, h('span', text)); };
    const n = v.noteId ? version.notes.find(x => x.id === v.noteId) : null, name = n ? ctx.note(n.name ?? n.midi) : '';
    if (v.verdict === 'correct') { if (opts.mode === 'wait') hush(); show('ok', 'check', streak >= 5 ? `${streak} in a row` : name); }
    else if (v.verdict === 'early' || v.verdict === 'late') show('near', v.verdict, `${name}, a little ${v.verdict}`);
    else if (v.verdict === 'wrong' || v.verdict === 'extra') { const got = midi ?? v.midi; show('bad', 'cross', opts.mode === 'wait' || !n ? `That was ${ctx.note(got)}` : got % 12 === n.midi % 12 ? `${name}, but too ${got > n.midi ? 'high' : 'low'}` : `${ctx.note(got)}, not ${name}`); }
    else if (v.verdict === 'missed' && !runEl.classList.contains('bad')) show('bad', 'ring', `${name} was missing`);
    else if (v.verdict === 'missed') runEl.classList.remove('bad');
  }
  const tempo = stepper(opts.tempoPct, { min: 40, max: 100, step: 5, format: v => `${v}%`, sub: v => `${Math.round(version.tempo * v / 100)} bpm`, label: 'tempo', onchange: v => stage.set({ tempoPct: v }) });
  const mode = segmented([['flow', 'Keep going'], ['wait', 'Wait for me']], opts.mode, v => setOpt({ mode: v }), { label: 'How the song moves' });
  const hands = both ? segmented([['RL', 'Both'], ['R', 'Right'], ['L', 'Left']], opts.hands.length > 1 ? 'RL' : opts.hands[0], v => setOpt({ hands: v === 'RL' ? ['R', 'L'] : [v] }), { label: 'Hands' }) : null;
  const loopBtn = h('button.chip', { type: 'button', 'aria-pressed': 'false', onclick: () => pickLoop() }, icon('loop', 20), h('span', 'Loop'));
  const bandBtn = warm ? null : h('button.chip', { type: 'button', 'aria-pressed': 'false', onclick: () => setOpt({ band: !opts.band }) }, icon('band', 20), 'Band');
  function refresh() {
    act.classList.toggle('falling', opts.falling);
    title.querySelector('.sub').textContent = [warm ? 'Warm-up' : versionName(versionId), both && opts.hands.length === 1 ? `${opts.hands[0] === 'R' ? 'right' : 'left'} hand` : null, opts.loop ? loopText() : null].filter(Boolean).join(', ');
    if (bandBtn) { bandBtn.setAttribute('aria-pressed', String(opts.band)); bandBtn.hidden = opts.mode === 'wait'; }
    loopBtn.setAttribute('aria-pressed', String(!!opts.loop)); loopBtn.lastChild.textContent = opts.loop ? loopText() : 'Loop';
    tempo.set(opts.tempoPct); mode.set(opts.mode); hands?.set(opts.hands.length > 1 ? 'RL' : opts.hands[0]);
  }
  const num = b => barNumber(version, b), loopText = () => barsWord(num(opts.loop.from), num(opts.loop.to));
  function drawDock(s = stage?.state ?? 'idle') {
    const big = (name, text, fn) => h('button.playbtn', { type: 'button', onclick: fn }, icon(name, 26), text);
    names.hidden = s !== 'idle';
    if (s === 'playing' || s === 'counting') { const good = opts.loop && passes.some(p => p.score >= 85); fill(dock, big('pause', 'Pause', () => stage.pause()), ib('restart', 'Start again', () => stage.play()), tempo, h('div.grow', stage.countEl), runEl, skipBtn, opts.loop && passes.length ? btn('Finish loop', finishLoop, { kind: good ? 'gold sm' : 'soft sm', after: 'next' }) : loopBtnQuiet()); if (s === 'counting') fill(runEl); }
    else if (s === 'paused') fill(dock, big('play', 'Continue', () => stage.resume()), ib('restart', 'Start again', () => stage.play()), tempo, h('div.grow', stage.countEl), opts.loop && passes.length ? btn('Finish loop', finishLoop, { kind: 'soft sm', after: 'next' }) : btn('Stop here', () => stage.stop(), { kind: 'soft sm' }));
    else if (s === 'demo') fill(dock, big('stop', 'Stop', () => stage.stop()), tempo, h('span', { style: { 'font-weight': 600 } }, 'Listen and watch the keys. Nothing is recorded.'));
    else fill(dock, big('play', 'Play', () => stage.play()), btn('Listen', () => stage.demo(), { icon: 'ear', kind: 'soft', label: 'Listen first' }), mode, tempo, hands, h('div.grow'), bandBtn, loopBtn);
    ctx.remember(s === 'idle' ? null : place());
  }
  // Offers a way on when a step has not been heard for a while.
  const skipBtn = btn('Go on to the next note', () => { stage.skip(); skipBtn.hidden = true; }, { kind: 'soft sm', after: 'next' }); skipBtn.hidden = true;
  scope.interval(() => { skipBtn.hidden = stage.waited < 9000; }, 500);
  const loopBtnQuiet = () => opts.loop ? h('span.row.g8', { style: { 'font-weight': 600 } }, icon('loop', 20), loopText()) : null;
  const finishLoop = () => { const best = bestRound(passes); stage.stop(); results(best.result, [], { mode: opts.mode, hands: opts.hands, loop: opts.loop, tempoPct: best.tempoPct }); };
  const place = () => warm ? null : { songId: piece.id, versionId, kind: 'live', bar: num(stage.bar()) || 1, params: { hands: opts.hands, tempoPct: opts.tempoPct, loop: opts.loop, wait: opts.mode === 'wait', planId: params.planId } };
  scope.interval(() => { if (stage.state === 'playing') ctx.remember(place()); }, 1500);

  let msgTimer = null;
  function say(text, ms = 2600) { msg.textContent = text; msg.hidden = false; names.classList.add('short'); msgTimer?.(); msgTimer = scope.timeout(hush, ms); }
  const hush = () => { msg.hidden = true; names.classList.remove('short'); };

  // ---------- loop picking ----------
  let picking = false, first = null;
  function pickLoop() {
    if (opts.loop && !picking) { setOpt({ loop: null, speedUp: false }); return; }
    picking = !picking; first = null; stageBox.classList.toggle('picking', picking);
    if (picking) say('Tap the first bar, then the last bar.', 60000); else hush();
  }
  function addBarTargets(eng, content) {
    for (const s of eng.systems) for (const b of s.bars) content.append(h('button.barhit', { type: 'button', tabindex: '-1', 'aria-label': `Bar ${num(b.bar) || 'zero, the start'}`, 'data-bar': String(b.bar), style: { left: `${b.x0}px`, width: `${b.x1 - b.x0}px`, top: `${s.top - 18}px`, height: `${s.bottom - s.top + 36}px` }, onclick: () => tapBar(b.bar) }));
  }
  function tapBar(b) {
    if (!picking) { if (stage.state === 'idle') say('To repeat a part, tap Loop and choose the bars.'); return; }
    if (first == null) { first = b; stageBox.querySelectorAll('.barhit').forEach(x => { x.style.background = Number(x.dataset.bar) === b ? 'rgba(255,194,26,.4)' : ''; }); say('Now tap the last bar, or the same one again.', 60000); return; }
    const loop = { from: Math.min(first, b), to: Math.max(first, b) };
    picking = false; first = null; stageBox.classList.remove('picking'); setOpt({ loop }); say(`Looping ${loopText()}. Press Play.`, 2500);
  }

  // ---------- options ----------
  let drawer = null;
  function openDrawer() {
    if (drawer) { drawer.remove(); drawer = null; return; }
    if (stage.state !== 'idle') { if (stage.state === 'demo') stage.stop(); else stage.pause(); }
    const close = () => { drawer?.remove(); drawer = null; };
    const sw = (t, x, key, on = opts[key], set = v => ({ [key]: v })) => setrow(t, x, toggle(on, v => setOpt(set(v)), t));
    const bars = stepper(opts.loop?.from ?? 0, { min: 0, max: version.bars - 1, step: 1, format: v => num(v) ? `Bar ${num(v)}` : 'Start', label: 'first bar', onchange: v => setOpt({ loop: { from: v, to: Math.max(v, opts.loop?.to ?? v) } }) });
    const bars2 = stepper(opts.loop?.to ?? version.bars - 1, { min: 0, max: version.bars - 1, step: 1, format: v => num(v) ? `Bar ${num(v)}` : 'Start', label: 'last bar', onchange: v => setOpt({ loop: { from: Math.min(v, opts.loop?.from ?? 0), to: v } }) });
    drawer = h('aside.drawer', { 'aria-label': 'Options' }, h('div.row.between', h('h2.d2', 'Options'), ib('close', 'Close options', close, { kind: '' })),
      h('div', { style: { 'margin-top': '10px' } },
        warm ? null : sw('Backing band', opts.mode === 'wait' ? 'Plays only when the song keeps going' : 'Bass, drums and chords play with you', 'band'),
        both ? sw('Play the other hand for me', 'When you practice one hand alone', 'otherHand') : null,
        sw('Metronome', 'A click on every beat', 'click'),
        sw('Note names', `Write ${ctx.names === 'letters' ? 'C, D, E' : 'Do, Re, Mi'} under the notes`, 'names', opts.names !== 'none', v => ({ names: v ? 'on' : 'none' })),
        sw('Finger numbers', 'Which finger to use, 1 is the thumb', 'fingers'),
        sw('Falling notes', 'Notes drop onto the keys below', 'falling'),
        sw('Keys on the screen', 'Shows which key comes next', 'piano'),
        setrow('Loop', opts.loop ? loopText() : 'Repeat only a part', h('div.row.wrap.g8', bars, bars2, opts.loop ? btn('Whole song', () => { setOpt({ loop: null }); close(); }, { kind: 'soft sm' }) : null), true),
        sw('Speed up by itself', 'In a loop: 5% faster after every good round', 'speedUp'),
        setrow('What the marks mean', null, legend(), true)));
    act.append(drawer); drawer.querySelector('button').focus();
  }

  const stageBox = h('div', { style: { position: 'relative', 'min-height': 0 } }, stage.el);
  const act = h('div.act', top, stageBox, h('div.dock.split', dock, stage.pianoEl));
  act.classList.toggle('falling', opts.falling);
  fill(el, act);
  refresh(); drawDock('idle');
  if (params.demo) scope.timeout(() => stage.demo(), 350);
  if (params.loop && !params.start) say(`Looping ${loopText()} at ${opts.tempoPct}%. Press Play.`, 2500);
}
