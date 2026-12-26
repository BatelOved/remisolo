// Ties a sound clock (AudioContext.currentTime, seconds) to the page clock (performance.now(), milliseconds). Pure.
//
// The two run apart: the sound clock moves in small jumps, drifts, and stands still when the device is short of time.
// So the pair is taken again and again, and a short history is kept: a key pressed a moment ago is placed with the pairs around it.
const KEEP = 6000, WINDOW = 400;                            // milliseconds

/** read(): sound time now. now(): page time now. */
export function createClock({ read, now }) {
  let list = [], lag = null, jumps = [], still = 0, since = -Infinity;      // lag: page time minus sound time, in ms
  const reset = () => { list = []; lag = null; jumps = []; };
  /** How far the reading may fall behind the true sound time: about one jump of the clock. */
  const slack = () => { if (!jumps.length) return 25; const mid = [...jumps].sort((a, b) => a - b)[jumps.length >> 1]; return Math.max(8, Math.min(120, 1.6 * mid + 4)); };

  /** Takes a pair. sound: another reading that is known to be reached already, for example the end of a piece of sound that arrived. */
  function sample(sound = -Infinity) {
    const p = now(), a = Math.max(read(), sound) * 1000, last = list.at(-1);
    if (last && (a < last.a - 1 || p < last.p)) reset();                    // a new or restarted clock
    else if (last && p === last.p && a === last.a) return;
    const prev = list.at(-1);
    if (!prev) { still = since = p; }
    else if (a > prev.a) {
      if (p - prev.p < 40) { jumps.push(Math.min(a - prev.a, 120)); if (jumps.length > 15) jumps.shift(); }
      // Stood still for longer than a normal jump, or fell behind while nobody looked: older pairs say nothing about now.
      if (p - a - lag > slack()) since = p;
      still = p;
    }
    let low = p - a; for (let i = list.length - 1; i >= 0 && list[i].p >= since && list[i].p > p - WINDOW; i--) low = Math.min(low, list[i].p - list[i].a);
    // Small corrections are eased in, so that a moving picture does not shake. A real break is followed at once.
    lag = lag === null || Math.abs(low - lag) > 25 || !prev ? low : lag + Math.max(-0.3 * (p - prev.p), Math.min(0.3 * (p - prev.p), low - lag));
    list.push({ p, a, lag });
    while (list.length > 2 && list[0].p < p - KEEP) list.shift();
  }
  const before = (key, x) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m][key] <= x) lo = m + 1; else hi = m; } return lo - 1; };

  return {
    sample, reset,
    /** Sound time (seconds) at a page time (milliseconds), now or a few seconds back. */
    toSound(at = now()) {
      sample();
      const i = before('p', at), here = list[Math.max(0, i)], next = list[i + 1];
      let a = at - here.lag;
      if (i >= 0) a = Math.max(a, here.a);
      a = Math.min(a, (next ?? here).a + slack());
      return a / 1000;
    },
    /** Page time (milliseconds) at which the sound clock showed `sound` seconds. */
    toPage(sound) {
      const a = sound * 1000, i = before('a', a), here = list[Math.max(0, i)];
      if (!here) return now();
      const next = list[i + 1]; let p = a + here.lag;
      if (i >= 0 && a > here.a + slack()) p = Math.max(p, here.p);
      if (next) p = Math.min(p, next.p);
      return p;
    },
    get lag() { return lag; }
  };
}
