// The microphone. Opens only when asked, and closes completely: track stopped, audio engine closed, samples wiped.
// Sound is examined in memory as it arrives and dropped. It is never stored or sent.
import { createClock } from '../audio/clock.js';
import { endMicSession, micSession } from '../audio/session.js';
import { TAPS } from './capture.js';
import { createProbe } from './probe.js';

const PLAIN = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
// Ways to open the microphone, best first. Some browsers open it, show it as on, and then deliver pure silence. A real microphone
// is never perfectly silent, so a way counts only once it has delivered sound. The one that worked is used first the next time.
//   session: what the tablet is told, tap: see capture.js, renew: sound engine made after the microphone opened,
//   ask: open the microphone again with this wish, hush: the app's own sound engine rests while the microphone opens
const WAYS = [
  { name: 'meter', session: 'auto', tap: 'meter' },
  { name: 'meter+new engine', session: 'auto', tap: 'meter', renew: true },
  { name: 'worklet', session: 'play-and-record', tap: 'worklet', renew: true },
  { name: 'script', session: 'play-and-record', tap: 'script', renew: true },
  { name: 'meter+asked again', session: 'play-and-record', tap: 'meter', renew: true, ask: true, hush: true }
];
const QUIET_CHECKS = 3;                                                    // seconds of pure silence after which an open microphone counts as dead
const MUTE_PATIENCE = 1200, RESCUES = 3, RESCUE_SPAN = 30000;             // milliseconds; at most this many repairs in this time

export function createMic({ nav, AudioCtx, Worklet, now, every, cancel, wait = 900, visible = () => true, getSound = null, makeDetector, onEvents, onState }) {
  let token = 0, live = null, opening = null, starting = null, best = null, trail = [], rescues = [], losses = [];
  const env = { every, cancel, Worklet };

  function untap(s) {                                                      // lets go of the way in, keeps the microphone
    try { s.tap?.stop(); } catch {} s.tap = null;
    try { s.source?.disconnect(); } catch {} s.source = null;
  }
  function shut(s) { if (s.ctx) { s.ctx.onstatechange = null; try { Promise.resolve(s.ctx.close()).catch(() => {}); } catch {} s.ctx = null; } }
  function release(s) { for (const t of s.stream?.getTracks?.() ?? []) { t.onended = t.onmute = null; try { t.stop(); } catch {} } s.stream = null; }
  function unhush(s) { const c = s.hushed; s.hushed = null; if (c) try { Promise.resolve(c.resume()).catch(() => {}); } catch {} }
  function drop(s) {                                                       // releases everything a session holds
    if (!s) return;
    if (s.guard) { cancel(s.guard); s.guard = null; }
    release(s); untap(s); shut(s); unhush(s);
    s.detector?.clear(); s.probe?.clear(); s.listen = s.probe = null;
    if (!live && !opening) endMicSession(nav);
  }

  function close(reason = null) {
    token++; opening = null;
    const had = live ?? starting; live = starting = null;
    drop(had);
    onState(reason);
  }

  /**
   * The browser took the microphone away or feeds silence, for example because the app itself started to play. Opens it again at once,
   * but only while the page is in front and it was on: a microphone that was turned off stays off.
   */
  function lost(s, reason, what) {
    if (live !== s) return;
    losses.push(what); if (losses.length > 8) losses.shift();
    const t = now(); rescues = rescues.filter(x => t - x < RESCUE_SPAN);
    if (!visible() || rescues.length >= RESCUES) { close(reason); return; }
    rescues.push(t);
    const mine = ++token; live = null; opening = Promise.resolve();        // counts as opening from here on
    // The running sound engine was started by a tap. A new one might not be allowed to start now, so it is kept.
    let ctx = null; if (s.ctx?.state === 'running') { ctx = s.ctx; ctx.onstatechange = null; s.ctx = null; }
    drop(s); start(mine, reason, ctx); onState(null);
  }
  function start(mine, reason, ctx) { const p = begin(mine, reason, ctx).finally(() => { if (opening === p) opening = null; }); return opening = p; }

  async function begin(mine, before = null, ctx = null) {                  // before: why it has to be opened again, ctx: a sound engine to go on with
    const s = starting = { stream: null, ctx, kept: !!ctx };
    const stale = () => mine !== token;
    trail = [];
    try {
      if (!nav?.mediaDevices?.getUserMedia || !AudioCtx) throw Object.assign(new Error('no microphone support'), { name: 'NotSupportedError' });
      let way = null;
      for (const w of best ? [best, ...WAYS.filter(x => x !== best)] : WAYS) {
        const ok = await attempt(s, w, stale);
        if (stale()) { drop(s); return; }
        if (ok) { way = w; break; }
      }
      if (!way) throw Object.assign(new Error('only silence'), { name: 'Silent' });
      best = way; go(s);
    } catch (e) {
      if (stale()) { drop(s); return; }
      starting = null; drop(s); endMicSession(nav);
      onState(before ? before : e.name === 'Silent' ? 'silent' : e.name === 'NotSupportedError' || e.name === 'NotFoundError' || e.name === 'TypeError' ? 'unsupported' : e.name === 'AbortError' ? 'interrupted' : 'refused');
    }
  }

  /** Opens the microphone in one way and waits for sound. False: this way brings only silence or does not exist here. */
  async function attempt(s, w, stale) {
    untap(s); micSession(nav, w.session);
    const note = { way: w.name, samples: 0, peak: 0 }, began = now(); trail.push(note);
    if (w.ask && s.stream) { release(s); shut(s); }
    if (w.hush) { const c = getSound?.(); if (c?.state === 'running') { s.hushed = c; try { await c.suspend(); } catch {} if (stale()) return false; } }
    const make = () => { const c = new AudioCtx({ latencyHint: 'interactive' }); Promise.resolve(c.resume?.()).catch(() => {}); return c; };
    if (w.renew && !(s.kept && trail.length === 1)) shut(s); else s.ctx ??= make();
    if (!s.stream) {
      const stream = await nav.mediaDevices.getUserMedia({ audio: w.ask ? true : PLAIN });   // a refusal ends the whole search
      s.stream = stream;
      if (stale()) { release(s); return false; }                           // stop was called while the question was on screen
    }
    if (s.stream.getTracks().some(t => t.readyState === 'ended')) throw Object.assign(new Error('ended'), { name: 'AbortError' });
    let ok = false;
    try {
      s.ctx ??= make();
      if (s.ctx.state !== 'running') Promise.resolve(s.ctx.resume?.()).catch(() => {});   // some browsers let it run only once the microphone is open
      const ctx = s.ctx; s.source = ctx.createMediaStreamSource(s.stream);
      const sounds = new Promise(done => {
        s.onSound = (t, x) => { for (const v of x) { const a = Math.abs(v); if (a > 0) { note.samples++; if (a > note.peak) note.peak = a; } } if (note.samples > 200) done(true); };
        setTimeout(() => done(false), trail.length > 1 ? wait : 1.6 * wait);   // a microphone may need a moment to wake up
      });
      const tap = await TAPS[w.tap](ctx, s.source, (t, x) => { if (s.ctx === ctx) s.onSound?.(t, x); }, env);
      if (stale()) { tap.stop(); return false; }
      s.tap = tap; ok = await sounds;
    } catch { ok = false; }
    if (stale()) return false;
    const track = s.stream?.getTracks()[0];
    Object.assign(note, { ok, engine: s.ctx?.state ?? 'none', rate: s.ctx?.sampleRate ?? 0, muted: !!track?.muted, ms: Math.round(now() - began) });
    if (!ok) unhush(s);
    return ok;
  }

  /** From here on every sample goes to the detector. */
  function go(s) {
    const rate = s.ctx.sampleRate;
    s.detector = makeDetector(rate); s.fed = 0; s.start = null;
    s.clock = createClock({ read: () => s.ctx?.currentTime ?? 0, now });   // strikes are timed by the sound itself, not by when it was delivered
    let sound = true, still = 0;
    s.onSound = (t, x) => {
      if (live !== s) return;
      if (!sound) for (const v of x) if (v !== 0) { sound = true; break; }
      s.clock.sample(t + x.length / rate);
      s.start ??= t; s.listen?.(t, x); s.probe?.push(t, x, now());
      const lost = t - (s.start + s.fed / rate); if (lost > 0.02) s.start += lost;
      s.fed += x.length;
      const ev = s.detector.push(x);
      if (ev.length) onEvents(ev.map(e => ({ ...e, time: s.clock.toPage(s.start + e.time) })));
      s.watch?.(x);
    };
    s.guard = every(() => { still = sound ? 0 : still + 1; sound = false; if (still >= QUIET_CHECKS && live === s) { best = null; lost(s, 'silent', 'silence'); } }, 1000);
    for (const t of s.stream.getTracks()) {
      t.onended = () => lost(s, 'interrupted', 'ended');
      t.onmute = () => { setTimeout(() => { if (t.muted) lost(s, 'interrupted', 'muted'); }, wait && MUTE_PATIENCE * wait / 900); };   // often only for a moment
    }
    let ran = s.ctx.state === 'running';
    s.ctx.onstatechange = () => { if (s.ctx.state === 'running') ran = true; else if (live === s && (ran || s.ctx.state === 'interrupted')) lost(s, 'interrupted', `engine ${s.ctx.state}`); };
    live = s; starting = null; unhush(s); onState(null);
  }
  return {
    /** Starts measuring for "Check my piano". */
    probe() {
      const s = live; if (!s) return null;
      s.probe ??= createProbe(s.ctx.sampleRate); const t = s.stream.getTracks()[0]?.getSettings?.() ?? {};
      return {
        mark: () => s.probe?.mark(), describe: () => s.probe?.describe() ?? null,
        flow: () => s.probe ? { ...s.probe.flow(), trackRate: t.sampleRate ?? null, echo: t.echoCancellation ?? null, gain: t.autoGainControl ?? null, noise: t.noiseSuppression ?? null } : null,
        stop() { s.probe?.clear(); s.probe = null; }
      };
    },
    /** What the last opening tried, in numbers: [{ way, ok, samples, peak, engine, rate, muted, ms }]. */
    get trail() { return trail; },
    /** What took the microphone away since it was turned on. */
    get losses() { return losses; },
    get on() { return !!live; },
    get opening() { return !!opening; },
    get live() { return live; },
    open() {
      if (live) return Promise.resolve();
      if (opening) return opening;
      rescues = []; losses = [];
      return start(++token);
    },
    close
  };
}
