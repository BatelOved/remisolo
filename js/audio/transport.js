// The song clock. Pure: it turns a steadily running clock (seconds) into a place in the music and back, and lists what
// must sound in the next moment. Every time is computed from one fixed point, so tempo changes and loops cannot drift.
//
// "run" counts quarter notes since the start and never jumps back. "q" is the written place: it jumps back at a loop.

export function createTransport({ from, to, lead = 0, loop = false, gap = 0, tempo }) {
  const len = to - from, lap = len + gap;
  let marks = [{ t: 0, run: 0, rate: 0 }];                       // where the clock stood when tempo or state changed
  let bpm = tempo;
  const markAt = t => { let m = marks[0]; for (const x of marks) if (x.t <= t + 1e-9) m = x; return m; };
  const runAt = t => { const m = markAt(t); return m.run + Math.max(0, t - m.t) * m.rate; };
  const mark = (t, run, rate) => { marks = marks.filter(m => m.t < t - 1e-9); marks.push({ t, run, rate }); if (marks.length > 40) marks.shift(); };
  const placeOf = run => {
    const x = run - lead;
    if (x < 0 || !loop) return { q: from + x, lap: 0 };
    const n = Math.floor(x / lap + 1e-9), into = x - n * lap;
    // In the breath between rounds the first half still belongs to the round that ended, the second half leads into the next.
    return into <= len + gap / 2 ? { q: from + into, lap: n } : { q: from + into - lap, lap: n + 1 };
  };
  return {
    lead, len, lap, loop,
    get rate() { return marks.at(-1).rate; },
    get tempo() { return bpm; },
    runAt,
    place: t => placeOf(runAt(t)),
    placeOf,
    timeOf: run => { const m = marks.at(-1); return m.rate ? m.t + (run - m.run) / m.rate : Infinity; },
    play(t) { mark(t, runAt(t), bpm / 60); },
    pause(t) { mark(t, runAt(t), 0); },
    setTempo(t, v) { bpm = v; if (marks.at(-1).rate) mark(t, runAt(t), v / 60); },
    seek(t, q) { const m = marks.at(-1), run = q < from ? Math.max(0, lead - (from - q)) : lead + Math.min(len, q - from); mark(t, run, m.rate); },
    /** Calls fn(event, run) for every event with a run place in [a, b). events: sorted by q, inside [from, to). lead events have q < from. */
    between(events, a, b, fn) {
      const laps = loop ? Math.max(0, Math.floor((b - lead) / lap)) : 0, firstLap = loop ? Math.max(0, Math.floor((a - lead) / lap)) : 0;
      for (let n = firstLap; n <= laps; n++) for (const e of events) {
        if (n > 0 && e.once) continue;
        const run = lead + n * lap + e.q - from;
        if (run >= b - 1e-9) break;
        if (run >= a - 1e-9) fn(e, run, n);
      }
    }
  };
}
