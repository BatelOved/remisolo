import test from 'node:test';
import assert from 'node:assert/strict';
import { createClock } from '../js/audio/clock.js';

/** A sound clock that moves in jumps, drifts and stands still at times, read by a page that is not always on time. */
function run({ quantum = 0.0107, drift = 0, stalls = [], hide = [], end = 20000 }) {
  const truth = t => (t - stalls.reduce((a, [s, len]) => a + Math.max(0, Math.min(len, t - s)), 0)) / 1000 * (1 + drift);
  let t = 1000, seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, read = () => Math.floor(truth(t) / quantum) * quantum;
  const c = createClock({ read, now: () => t }), live = [], past = [], back = [];
  while (t < end) {
    t += 12 + 10 * rnd(); if (hide.some(([a, len]) => t > a && t < a + len)) continue;
    live.push(Math.abs(c.toSound() - truth(t)) * 1000); const at = t - 200 * rnd();                    // a key press reported up to 0.2 s later
    if (at > 1000) { past.push(Math.abs(c.toSound(at) - truth(at)) * 1000); if (!stalls.some(([a, len]) => at > a - 20 && at < a + len + 20)) back.push(Math.abs(c.toPage(truth(at)) - at)); }
  }
  const q = (a, f) => a.sort((x, y) => x - y)[Math.floor(a.length * f)]; return { live: q(live, 0.95), worst: q(live, 1 - 1e-9), past: q(past, 0.95), page: q(back, 0.95) };
}
test('two clocks: drift, coarse steps and pauses never add up', () => {
  for (const [name, world, limit] of [
    ['steady', {}, 5], ['slow drift', { drift: -0.003 }, 5], ['fast drift', { drift: 0.003 }, 5], ['coarse clock', { quantum: 0.0464 }, 12],
    ['many short pauses', { stalls: Array.from({ length: 9 }, (_, i) => [2000 + 2000 * i, 60 + 10 * i]) }, 25], ['a long pause', { stalls: [[5000, 800]] }, 10],
    ['a page that is held up', { hide: [[5000, 1000]] }, 5], ['both', { hide: [[5000, 1000]], stalls: [[5200, 500], [9000, 120]] }, 15]
  ]) {
    const r = run(world); for (const k of ['live', 'past', 'page']) assert.ok(r[k] < limit, `${name}, ${k}: ${r[k].toFixed(1)} ms`); assert.ok(r.worst < 60, `${name}: ${r.worst}`);
  }
});
test('two clocks: a restarted sound clock is picked up again', () => {
  let t = 0, a = 50; const c = createClock({ read: () => a, now: () => t }); for (let i = 0; i < 50; i++) { t += 16; a += 0.016; c.sample(); }
  a = 0; for (let i = 0; i < 5; i++) { t += 16; a += 0.016; c.sample(); } assert.ok(Math.abs(c.toSound() - a) < 0.03);
});
