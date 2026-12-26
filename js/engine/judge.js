// Compares what the learner plays with the written notes. Pure: positions are quarter notes, clocks are milliseconds.
//
// flow: the song keeps going; every written note gets one verdict. wait: the song stands still at each step until it is right.
// Nothing here ever stops or ends a song. Doubt always counts for the learner: 'unsure' never lowers the score.
const EPS = 1e-6;
const MASKS = [12, 19, 24];                                // above a struck key these hide inside its sound
const OVERTONES = [12, 19, 24, 28, 31];
const SURE = 0.6;                                          // microphone events below this are only a guess

const WINDOWS = {                                          // milliseconds: full marks, still on time, can match at all; drift: fine once, but not again and again
  cable: { perfect: 90, good: 200, match: 420, drift: 120 },
  mic: { perfect: 130, good: 260, match: 500, drift: 190 },
  screen: { perfect: 120, good: 240, match: 480, drift: 150 }
};
const DRIFT_COST = 0.9;                                    // timing marks kept by a note that drags or rushes along with its neighbors

/**
 * notes: parseVersion().notes, or the part of them being practiced (a loop, one hand).
 * tempo: quarter notes a minute. source: 'cable' | 'mic' | 'screen'. beatOffset: milliseconds to take off every key press.
 */
export function createJudge({ notes, tempo = 80, mode = 'flow', source = 'cable', beatOffset = 0 }) {
  const list = notes.map(n => ({ ...n, state: null, deltaMs: null, playedMidi: null, timing: null, heardWrong: false, slip: null, doubt: false }))
    .sort((a, b) => a.start - b.start || a.midi - b.midi);
  // The same key written for both hands at the same moment is one key press.
  const twins = new Map();
  for (const n of list) { const k = n.start.toFixed(4) + ':' + n.midi, first = twins.get(k); if (first) (first.twins ??= []).push(n); else twins.set(k, n); }
  const heads = [...twins.values()];
  const steps = []; for (const n of heads) { const s = steps.at(-1); if (s && Math.abs(s.start - n.start) < 1e-3) s.notes.push(n); else steps.push({ start: n.start, notes: [n] }); }
  let msPerQuarter = 60000 / tempo, input = source, pos = -Infinity, step = 0, extras = [], lastWrong = null;
  const slipped = {};                                      // hand -> 12 or -12 while that hand is playing in the wrong octave
  const w = () => WINDOWS[input] ?? WINDOWS.mic;
  // At speed the windows of neighboring notes must not swallow each other, but stay generous.
  const windowQ = ms => ms / msPerQuarter;

  const settle = (n, state, extra = {}) => { Object.assign(n, { state, ...extra }); for (const t of n.twins ?? []) Object.assign(t, { state, ...extra }); };
  const hit = (n, midi, deltaMs) => {
    const a = Math.abs(deltaMs), W = w();
    const verdict = mode === 'wait' || a <= W.good ? 'correct' : deltaMs < 0 ? 'early' : 'late';
    const timing = mode === 'wait' ? null : a <= W.perfect ? 1 : a <= W.good ? 1 - 0.3 * (a - W.perfect) / (W.good - W.perfect) : Math.max(0.15, 0.7 - 0.55 * (a - W.good) / (W.match - W.good));
    slipped[n.hand] = 0;
    settle(n, verdict, { deltaMs: mode === 'wait' ? null : Math.round(deltaMs), playedMidi: midi, timing });
    return { noteId: n.id, midi, verdict, deltaMs: Math.round(deltaMs) };
  };

  const good = n => ['correct', 'early', 'late'].includes(n.state);

  /** The lower key, played right at the same moment, whose sound covers this one. */
  const under = n => heads.some(o => Math.abs(o.start - n.start) < 1e-3 && MASKS.includes(n.midi - o.midi) && good(o));

  /** How far a wrong key is from a note it may have been meant for. An octave is an easy slip, and a hand that has made it probably stays there. */
  const away = (n, midi) => { const d = midi - n.midi; return Math.abs(d) !== 12 ? Math.abs(d) : slipped[n.hand] === d ? 0 : 2.5; };

  /**
   * Early or late again and again, although each note alone would pass. Returns { notes: Map(note -> 'early'|'late'), whole: null|{ type, count, ms } }.
   * whole: most of the song, by about the same time.
   */
  function drifts() {
    const out = { notes: new Map(), whole: null }, limit = w().drift;
    if (mode === 'wait') return out;
    const hits = heads.filter(n => good(n) && n.deltaMs !== null), side = n => n.deltaMs > limit ? 'late' : n.deltaMs < -limit ? 'early' : null;
    const mark = (n, type) => { for (const x of [n, ...n.twins ?? []]) out.notes.set(x, type); };
    for (const type of ['late', 'early']) {
      const off = hits.filter(n => side(n) === type);
      if (off.length >= Math.max(5, hits.length * 0.7, heads.length * 0.5)) {
        const ms = off.map(n => Math.abs(n.deltaMs)).sort((a, b) => a - b);
        out.whole = { type, count: off.length, ms: ms[ms.length >> 1] };
        for (const n of off) mark(n, type);
      }
    }
    let run = [], kind = null;                                                 // four moments in a row, whole chords counting once
    const close = () => { if (kind && run.length >= 4) for (const n of run.flat()) mark(n, kind); run = []; };
    for (const s of steps) {
      const at = s.notes.filter(n => good(n) && n.deltaMs !== null); if (!at.length) continue;
      const k = at.every(n => side(n) === side(at[0])) ? side(at[0]) : null;
      if (k !== kind) { close(); kind = k; }
      run.push(at);
    }
    close();
    return out;
  }

  function flowNote(midi, conf, at) {
    const reach = windowQ(w().match), open = heads.filter(n => (!n.state || n.state === 'missed') && Math.abs(n.start - at) <= reach + EPS);
    const same = open.filter(n => n.midi === midi).sort((a, b) => Math.abs(a.start - at) - Math.abs(b.start - at));
    let n = same[0];
    if (n) {
      // A repeated key played late belongs to the older note while that one is still waiting.
      const older = same.find(o => o.start < n.start && !o.state && at - o.start < windowQ(w().good) && Math.abs(n.start - at) > windowQ(w().perfect));
      n = older ?? n;
      if (conf < SURE) { n.doubt = true; return []; }                          // plausible, not certain: becomes 'unsure' if nothing better comes
      n.hitAt = at; return [hit(n, midi, (at - n.start) * msPerQuarter)];
    }
    if (conf < SURE) {
      // Something was struck but not understood. Give the notes due now the benefit of the doubt.
      for (const o of open) if (!o.state && Math.abs(o.start - at) <= windowQ(w().good)) o.doubt = true;
      return [];
    }
    // The microphone can mistake a key for its octave, or hear a ringing key again. That is doubt, not a mistake by the learner.
    if (input === 'mic') {
      const recent = heads.some(o => o.hitAt !== undefined && o.midi === midi && at - o.hitAt < windowQ(900));
      const octave = conf < 0.9 && heads.some(o => Math.abs(o.start - at) <= reach && Math.abs(o.midi - midi) === 12);
      if (recent && conf < 0.9) return [];
      if (octave) { for (const o of open) if (!o.state && Math.abs(o.midi - midi) === 12) o.doubt = true; return []; }
    }
    const near = open.filter(o => !o.state && !o.heardWrong && Math.abs(o.start - at) <= windowQ(w().good))
      .sort((a, b) => (Math.abs(a.start - at) - Math.abs(b.start - at)) || (away(a, midi) - away(b, midi)))[0];
    if (near) { slipped[near.hand] = Math.abs(midi - near.midi) === 12 ? midi - near.midi : 0; near.heardWrong = true; near.slip = near.playedMidi = midi; near.deltaMs = Math.round((at - near.start) * msPerQuarter); return [{ noteId: near.id, midi, verdict: 'wrong', deltaMs: near.deltaMs }]; }
    if (input === 'mic') {                                                     // a ringing key heard twice, or an overtone of a key just played, is not the learner's doing
      const played = heads.filter(o => o.hitAt !== undefined);
      if (played.some(o => o.midi === midi && at - o.hitAt < windowQ(900)) || played.some(o => OVERTONES.includes(midi - o.midi) && Math.abs(at - o.hitAt) < windowQ(180))) return [];
    }
    extras.push({ midi, pos: at });
    return [{ noteId: null, midi, verdict: 'extra', deltaMs: 0 }];
  }

  function waitNote(midi, conf, time) {
    const s = steps[step];
    if (!s) return [];
    const n = s.notes.find(o => o.midi === midi && !o.state);
    if (n) {
      if (conf < SURE) {
        // Hidden above a lower key that was just struck with it: go on, but do not claim to know. Any other guess is not enough.
        if (!s.notes.some(o => MASKS.includes(midi - o.midi) && o.at !== undefined && Math.abs(time - o.at) < 200)) return [];
        settle(n, 'unsure'); if (s.notes.every(o => o.state)) { step++; lastWrong = null; }
        return [{ noteId: n.id, midi, verdict: 'unsure', deltaMs: 0 }];
      }
      n.at = time;
      const r = hit(n, midi, 0);
      if (s.notes.every(o => o.state)) { step++; lastWrong = null; }
      return [r];
    }
    if (conf < SURE || s.notes.some(o => o.midi === midi)) return [];
    if (input === 'mic' && (steps[step - 1]?.notes.some(o => o.midi === midi) || conf < 0.9 && s.notes.some(o => Math.abs(o.midi - midi) === 12))) return [];
    // The same key bouncing is ignored. Looking for the right key costs its note once; from the third different wrong key on, each is a stray.
    if (lastWrong && lastWrong.midi === midi && time - lastWrong.time < 150) return [];
    lastWrong = { midi, time };
    const target = s.notes.filter(o => !o.state).sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0];
    target.heardWrong = true; target.slip ??= midi;
    if (!(s.tried ??= new Set()).has(midi)) { s.tried.add(midi); if (s.tried.size > 2) extras.push({ midi, pos: s.start }); }
    return [{ noteId: target.id, midi, verdict: 'wrong', deltaMs: 0 }];
  }

  /** The bar a stray key fell into: that of the last written note before it. */
  const barAt = q => (heads.findLast(n => n.start <= q + EPS) ?? heads[0])?.bar ?? 0;

  const judge = {
    noteOn({ midi, time = 0, confidence = 1, source: from }, posQuarters) {
      if (from) input = from;
      return mode === 'wait' ? waitNote(midi, confidence, time) : flowNote(midi, confidence, posQuarters - windowQ(beatOffset));
    },
    /** Moves on to posQuarters and settles notes that can no longer be played. */
    advance(posQuarters) {
      if (mode === 'wait') return [];
      pos = posQuarters; const out = [];
      // The microphone needs up to a third of a second to name a low note, so wait a little longer before calling it missed.
      const late = windowQ(w().match + (input === 'mic' ? 320 : 40) + beatOffset);
      for (const n of heads) {
        if (n.start + late >= posQuarters) break;
        if (n.state) continue;
        const hidden = input === 'mic' && !n.heardWrong && under(n);
        const verdict = (n.doubt || hidden) && !n.heardWrong ? 'unsure' : 'missed';
        settle(n, verdict, { playedMidi: n.playedMidi }); out.push({ noteId: n.id, midi: n.midi, verdict });
      }
      return out;
    },
    waitingFor: () => mode === 'wait' ? (steps[step]?.notes.filter(n => !n.state).map(n => n.midi) ?? []) : [],
    /** Wait mode: where the song is standing, in quarter notes, or null when every step is done. */
    waitingAt: () => mode === 'wait' ? steps[step]?.start ?? null : null,
    /** Wait mode: moves past a step the microphone cannot confirm. Its open notes become 'unsure'. */
    skip() { const s = steps[step]; if (mode !== 'wait' || !s) return []; const open = s.notes.filter(n => !n.state); open.forEach(n => settle(n, 'unsure')); step++; lastWrong = null; return open.map(n => ({ noteId: n.id, midi: n.midi, verdict: 'unsure' })); },
    /** Notes due around a position: feed these to input.setExpected(). */
    expected: (posQuarters, beforeMs = 400, afterMs = 500) => mode === 'wait' ? (steps[step]?.notes ?? []).filter(n => !n.state).map(n => ({ midi: n.midi, start: n.start }))
      : heads.filter(n => (!n.state) && n.start >= posQuarters - windowQ(beforeMs) && n.start <= posQuarters + windowQ(afterMs)).map(n => ({ midi: n.midi, start: n.start })),
    /** The tempo changed. Written positions stay the same. */
    setTempo(bpm) { msPerQuarter = 60000 / bpm; },
    /** Starts a loop pass: forgets the verdicts from `from` up to `to` (quarters), or everything. */
    restart(from = -Infinity, to = Infinity) {
      for (const n of list) if (n.start >= from - EPS && n.start < to - EPS) Object.assign(n, { state: null, deltaMs: null, playedMidi: null, timing: null, heardWrong: false, slip: null, doubt: false, at: undefined, hitAt: undefined });
      for (const s of steps) if (s.start >= from - EPS && s.start < to - EPS) s.tried = null;
      extras = extras.filter(e => e.pos < from || e.pos >= to); pos = from; lastWrong = null; slipped.R = slipped.L = 0;
      step = Math.max(0, steps.findIndex(s => s.notes.some(n => !n.state)));
    },
    result() {
      const drift = drifts();
      const value = n => {                                                     // how right the key was, 0 to 1; null when it cannot be judged
        if (n.state === 'unsure') return null;
        if (!n.state) return mode === 'wait' ? 0 : null;                       // a song that waits was left before its end
        if (n.state === 'missed') return 0;
        return n.heardWrong ? (mode === 'wait' ? 0.4 : 0.6) : 1;               // corrected after a slip
      };
      const mean = (a, f) => a.length ? a.reduce((s, x) => s + f(x), 0) / a.length : 0;
      // Every stray key costs half a note. Timing counts only for the notes that were played: a song half played cannot earn more than half.
      const grade = (ns, strays, least) => {
        const judged = ns.filter(n => value(n) !== null), hits = judged.filter(good), timed = hits.filter(n => n.timing !== null);
        const cost = strays / 2 / Math.max(least, judged.length), pitch = 100 * Math.max(0, mean(judged, value) - cost), timing = 100 * mean(timed, n => n.timing * (drift.notes.has(n) ? DRIFT_COST : 1));
        return { judged, pitch, timing, score: mode === 'wait' ? pitch : 0.7 * pitch + 0.3 * timing * Math.max(0, (hits.length / Math.max(1, judged.length)) - cost) };
      };
      const { pitch, score, ...all } = grade(heads, extras.length, 8), timing = mode === 'wait' ? null : all.timing, settled = heads.filter(n => n.state);
      // A key hidden under its lower octave counts as heard: nobody could tell, and the learner should not lose stars for it.
      // Heard: how much of the song there is an honest verdict for. Silence is not an answer either:
      // a song in which nothing was picked up was not heard. By microphone a key or two in a whole song may have been the app itself.
      const played = n => good(n) || n.heardWrong, clear = heads.filter(n => n.state && played(n)).length, heard = clear > (input === 'mic' ? heads.length * 0.04 : 0) ? 100 * settled.filter(n => n.state !== 'unsure' || under(n)).length / heads.length : 0;
      const attempted = heads.filter(n => n.state === 'unsure' || played(n)).length / Math.max(1, heads.length);
      const stars = heard < 80 || attempted < 0.8 || extras.length > Math.max(2, heads.length * 0.2) ? 0 : score >= 90 ? 3 : score >= 75 ? 2 : score >= 55 ? 1 : 0;
      const bars = [...new Set(list.map(n => n.bar))].sort((a, b) => a - b);
      const strays = extras.map(e => ({ ...e, bar: barAt(e.pos) }));
      const perBar = bars.map(bar => {
        const g = grade(heads.filter(n => n.bar === bar), strays.filter(e => e.bar === bar).length, 4);
        return { bar, score: g.judged.length ? Math.round(g.score) : null };
      });
      const weakBars = perBar.filter(b => b.score !== null && b.score < 75).sort((a, b) => a.score - b.score).slice(0, 4).map(b => b.bar).sort((a, b) => a - b);
      return {
        score: Math.round(score), pitch: Math.round(pitch), timing: timing === null ? null : Math.round(timing), heard: Math.round(heard), stars, attempted: Math.round(100 * attempted),
        perNote: list.map(n => ({ noteId: n.id, midi: n.midi, bar: n.bar, hand: n.hand, verdict: n.state === 'missed' && n.heardWrong ? 'wrong' : drift.notes.get(n) ?? n.state ?? 'unplayed', deltaMs: n.deltaMs, playedMidi: n.playedMidi ?? n.slip ?? null })),
        perBar, weakBars, extras: extras.length, complete: settled.length === heads.length,
        facts: heard < 80 ? [] : factsOf(heads, strays, input, drift)
      };
    }
  };
  return judge;
}

/**
 * What stood out, at most three things, the most serious first. Data only; the page puts it into words.
 * { type: 'wrong'|'octave'|'missed'|'early'|'late'|'extra', bars: [from, to], hand: 'R'|'L'|null, expected: midi|null, played: midi|null, count }
 * early and late also have ms, the usual distance, and whole: true when it was so all through the song (then it stands once, for all bars).
 * octave: the right note name one octave off. up: true when it was played too high. expected and played are always set: the first such note.
 * Neighboring bars are merged. null: it was not always the same (hand or key), or it does not apply.
 */
function factsOf(heads, strays, source, drift) {
  const mic = source === 'mic', found = [];
  for (const n of heads) {
    const f = { bar: n.bar, hand: n.twins ? null : n.hand, expected: n.midi, played: null };
    // The microphone can mix up octaves. That is not certain enough to tell the learner.
    if (n.heardWrong && !mic && Math.abs(n.slip - n.midi) === 12) found.push({ ...f, type: 'octave', played: n.slip, up: n.slip > n.midi, weight: n.state === 'missed' ? 1 : 0.5 });
    else if (n.heardWrong && !(mic && (n.slip - n.midi) % 12 === 0)) found.push({ ...f, type: 'wrong', played: n.slip, weight: n.state === 'missed' ? 1 : 0.5 });
    else if (n.state === 'missed' && !n.heardWrong) found.push({ ...f, type: 'missed', weight: 0.9 });
    const off = drift.notes.get(n) ?? n.state;
    if ((off === 'early' || off === 'late') && off !== drift.whole?.type) found.push({ ...f, type: off, played: n.midi, ms: Math.abs(n.deltaMs), weight: 0.5 });
  }
  for (const e of strays) found.push({ type: 'extra', bar: e.bar, hand: null, expected: null, played: e.midi, weight: 0.4 });
  const same = (a, b) => a === b ? a : null;
  const merge = (list, near) => {
    const out = [];
    for (const f of list) {
      const g = out.findLast(o => near(o, f));
      if (!g) { out.push({ type: f.type, bars: f.bars ?? [f.bar, f.bar], hand: f.hand, expected: f.expected, played: f.played, count: f.count ?? 1, weight: f.weight, ...(f.up !== undefined && { up: f.up }), ...(f.ms !== undefined && { all: [f.ms] }) }); continue; }
      const [a, b] = f.bars ?? [f.bar, f.bar];
      Object.assign(g, { bars: [Math.min(g.bars[0], a), Math.max(g.bars[1], b)], hand: same(g.hand, f.hand), expected: same(g.expected, f.expected), played: same(g.played, f.played), count: g.count + (f.count ?? 1), weight: g.weight + f.weight, ...(g.up !== undefined && { expected: g.expected, played: g.played }), ...(g.all && { all: [...g.all, f.ms] }) });
    }
    return out;
  };
  const touches = (o, f) => { const [a, b] = f.bars ?? [f.bar, f.bar]; return a - o.bars[1] <= 1 && o.bars[0] - b <= 1; };
  const of = type => found.filter(f => f.type === type).sort((a, b) => a.bar - b.bar);
  // The same mix-up is one fact. Many different ones in one place are one fact as well.
  let wrong = merge(of('wrong'), (o, f) => touches(o, f) && o.expected === f.expected && o.played === f.played);
  for (const f of [...wrong]) { const near = wrong.filter(o => touches(o, f)); if (near.length > 2) wrong = [...wrong.filter(o => !near.includes(o)), ...merge(near, () => true)].sort((a, b) => a.bars[0] - b.bars[0]); }
  const whole = drift.whole ? [{ type: drift.whole.type, bars: [heads[0].bar, heads.at(-1).bar], hand: null, expected: null, played: null, count: drift.whole.count, ms: drift.whole.ms, whole: true, weight: drift.whole.count * 0.5 }] : [];
  return [...wrong, ...whole, ...merge(of('octave'), (o, f) => touches(o, f) && o.up === f.up), ...['missed', 'early', 'late', 'extra'].flatMap(t => merge(of(t), touches))]
    .filter(f => !mic || f.count > 1 || f.type === 'wrong')                   // a single miss or late key by microphone may be the microphone's
    .sort((a, b) => b.weight - a.weight || a.bars[0] - b.bars[0]).slice(0, 3).map(({ weight: _, all, ...f }) => all ? { ...f, ms: all.sort((a, b) => a - b)[all.length >> 1] } : f);
}
