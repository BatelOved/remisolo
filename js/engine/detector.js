// Microphone note detector. Feed it sound, it returns the keys that were struck. Pure: keeps about two seconds of sound
// in memory while running and nothing else.
//
// A strike is found first (onsets.js). The sound after it is then compared with the sound just before it, first over 64 ms
// and then over longer stretches up to 256 ms, until the recognizer (net.js) is sure enough. Low keys usually need longer.
import { makeResampler } from './dsp.js';
import { createOnsets } from './onsets.js';
import { look, LENGTHS, RATE, GRID } from './spectrum.js';
import { recognize } from './net.js';

const SURE = [0.95, 0.92, 0.88, 0.8, 0.6];          // needed at each look for any key
const SURE_DUE = [0.75, 0.6, 0.5, 0.4, 0.25];      // needed for a key that is due now, when no other key fits better
const SURE_APP = 0.9;                               // needed while the app itself has just struck something: its sound comes back through the room
const LOW_SURE = 0.6;                               // events below this are only a guess
const GUESS = 0.25;
const MASKS = [12, 19, 24];
const KEEP = 2 * RATE;

export function createDetector({ sampleRate, tuningCents = 0 }) {
  const resampler = makeResampler(sampleRate, RATE), onsets = createOnsets({ threshold: 0.07 });
  const buf = new Float32Array(2 * KEEP);
  let base = 0, total = 0, nextFrame = onsets.size, pending = [], due = [], playing = new Map(), cents = tuningCents;
  const dueLast = new Map(), last = new Map(), sounding = new Map(), levels = [], p = new Float32Array(61), grid = new Uint8Array(2 * GRID);
  const at = i => i - base;

  const power = (midi, from, n) => {               // strength of a key's first partials
    let sum = 0;
    for (const h of [1, 2, 3]) {
      const f = 440 * 2 ** ((midi - 69) / 12 + cents / 1200) * h; if (f > 7600) break;
      const w = 2 * Math.PI * f / RATE, c = 2 * Math.cos(w); let a = 0, b = 0;
      for (let i = 0; i < n; i++) { const s = (buf[at(from + i)] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + c * a - b; b = a; a = s; }
      sum += a * a + b * b - c * a * b;
    }
    return Math.sqrt(Math.max(0, sum)) / n;
  };
  const strength = start => {                       // loudness of a strike as a MIDI-like velocity
    let e = 0; for (let i = 0; i < 1024; i++) e += (buf[at(start + i)] ?? 0) ** 2;
    const db = 10 * Math.log10(e / 1024 + 1e-12); levels.push(db); if (levels.length > 40) levels.shift();
    const mid = [...levels].sort((a, b) => a - b)[levels.length >> 1];
    return Math.max(20, Math.min(120, Math.round(72 + 2.2 * (db - mid))));
  };

  function judge(o, step, final, events) {
    look(buf, at(o.at), step, cents, grid); recognize(grid, step, p);
    const now = o.at / RATE; let best = -1;
    const isDue = m => due.includes(m), own = m => { const t = playing.get(m); return t !== undefined && t > now - 0.15; };
    let app = false; for (const t of playing.values()) if (t > now - 0.15) app = true;
    const add = (m, conf) => {
      if (now - (last.get(m) ?? -9) < 0.12) { o.any = true; return; }
      if (own(m) && !isDue(m)) return;
      if (own(m) || app && conf < SURE_APP) conf = Math.min(conf, 0.4);     // perhaps the learner, perhaps the band
      last.set(m, now); o.done.add(m); o.any = o.any || conf >= LOW_SURE; o.vel ??= strength(o.at);
      events.push({ type: 'on', midi: m, time: now, velocity: o.vel, confidence: conf, decided: (o.at + LENGTHS[step]) / RATE });
      if (conf >= LOW_SURE) sounding.set(m, { peak: power(m, o.at + 400, 1536), low: 0, since: o.at });
    };
    let other = 0; for (let n = 0; n < 61; n++) if (!isDue(n + 36) && !own(n + 36)) other = Math.max(other, p[n]);
    for (let n = 0; n < 61; n++) {
      const m = n + 36; if (o.done.has(m)) continue;
      const v = p[n];
      const ghost = [...playing.entries()].some(([q, t]) => q !== m && t > now - 0.1 && (Math.abs(q - m) === 12 || Math.abs(q - m) === 19 || Math.abs(q - m) === 24));
      const k = final ? SURE.length - 1 : step;
      // Struck key and due key an octave apart, both clearly there: one of them is an echo of the other. Take time, then say it is unclear.
      if (!isDue(m) && v >= SURE[k] && MASKS.some(d => [m - d, m + d].some(r => isDue(r) && !o.done.has(r) && p[r - 36] >= 0.6))) { if (final) add(m, LOW_SURE - 0.01); continue; }
      if (ghost && v < 0.97) continue;
      // The key that is due must not ride along on its octave when that is what was struck.
      if (isDue(m) && MASKS.some(d => [m - d, m + d].some(r => r >= 36 && r <= 96 && !isDue(r) && !(dueLast.get(r) > now - 0.6) && Math.max(p[r - 36], o.done.has(r) ? 1 : 0) > 0.6))) continue;
      if (v >= SURE[k]) add(m, v);
      else if (isDue(m) && v >= SURE_DUE[k] && v > 1.5 * other) add(m, Math.max(v, LOW_SURE));
      if (best < 0 || v > p[best]) best = n;
    }
    // An octave (or octave and fifth) above another struck key hides inside its sound. When it is due, say that it may be there.
    if (final) for (const m of due) if (!o.done.has(m) && m >= 36 && m <= 96 && MASKS.some(d => o.done.has(m - d))) add(m, Math.max(0.1, Math.min(p[m - 36], LOW_SURE - 0.01)));
    // Something was struck but it is not clear what: say so instead of guessing loudly.
    if (final && !o.any && !o.done.size && best >= 0 && p[best] >= (isDue(best + 36) ? 0.08 : GUESS)) add(best + 36, Math.min(p[best], LOW_SURE - 0.01));
  }

  return {
    /** chunk: mono samples at sampleRate. Returns events; times are seconds of sound since the start. */
    push(chunk) {
      const x = resampler.push(chunk), events = [];
      if (total + x.length - base > buf.length) { const cut = total - base - KEEP; if (cut > 0) { buf.copyWithin(0, cut, total - base); base += cut; } }
      buf.set(x, at(total)); total += x.length;
      while (nextFrame <= total) {
        const hit = onsets.frame(buf.subarray(at(nextFrame - onsets.size), at(nextFrame)), nextFrame);
        if (hit && hit.at > 0) pending.push({ at: hit.at, step: 0, done: new Set(), any: false, strength: hit.strength });
        for (const o of pending) {
          const next = pending.find(q => q.at > o.at);
          while (o.step < LENGTHS.length && o.at + LENGTHS[o.step] <= nextFrame) {
            const later = o.at + (LENGTHS[o.step + 1] ?? 1e12), cut = next && later > next.at + 700;
            if (next && o.step > 0 && o.at + LENGTHS[o.step] > next.at + 700) { o.step = 99; break; }
            judge(o, o.step, o.step === LENGTHS.length - 1 || !!cut, events);
            o.step = cut ? 99 : o.step + 1;
          }
        }
        pending = pending.filter(o => o.step < LENGTHS.length);
        nextFrame += onsets.hop;
        if (nextFrame % (onsets.hop * 10) < onsets.hop) for (const [m, s] of sounding) {
          if (nextFrame - s.since < 3200) continue;
          const v = power(m, nextFrame - onsets.hop - 1536, 1536); s.peak = Math.max(s.peak * 0.995, v);
          s.low = v < s.peak * 0.12 ? s.low + 1 : 0;
          if (s.low >= 2) { sounding.delete(m); events.push({ type: 'off', midi: m, time: (nextFrame - 2560) / RATE, velocity: 0, confidence: 1 }); }
        }
      }
      return events;
    },
    /** Keys that are due about now. Only makes the detector a little quicker to accept them. */
    setExpected(midis) { for (const m of due) dueLast.set(m, total / RATE); due = [...midis]; },
    /** Keys the app itself struck in the last fifth of a second. */
    setPlaying(midis) { const t = total / RATE; for (const m of midis) playing.set(m, 1e9); for (const [m, v] of playing) if (!midis.includes(m)) { if (v > 1e8) playing.set(m, t); else if (v < t - 1) playing.delete(m); } },
    setTuning(c) { cents = c; },
    get seconds() { return total / RATE; },
    /** How many cents the most recent strike of this key is above or below the standard pitch, or null. */
    measureTuning(midi) {
      const t = last.get(midi); if (t === undefined || total - t * RATE < 3500) return null;
      const from = Math.round(t * RATE) + 500, keep = cents; let best = 0, top = -1, sum = 0, c0 = 0; const v = [];
      for (let c = -60; c <= 60; c += 3) { cents = c; const e = power(midi, from, Math.min(8000, total - from)); v.push(e); sum += e; if (e > top) { top = e; best = v.length - 1; } }
      cents = keep; c0 = -60 + best * 3;
      if (best === 0 || best === v.length - 1 || top < 1.5 * sum / v.length) return null;
      const a = v[best - 1], b = v[best + 1]; return c0 + 1.5 * (b - a) / (2 * top - a - b || 1);
    },
    clear() { buf.fill(0); pending = []; sounding.clear(); }
  };
}
