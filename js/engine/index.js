// One stream of key presses, whichever way they arrive: cable, microphone or the keys on the screen.
// The cable always wins: while a piano is plugged in the microphone is closed.
import { createCable } from './cable.js';
import { createMic } from './mic.js';
import { createDetector } from './detector.js';
export { createJudge } from './judge.js';

const DEFAULT_DELAY = 35;                                 // milliseconds; used until the microphone has been calibrated
const TEST_KEYS = [60, 67, 52, 72], KEY_TIME = 20000;   // milliseconds to find and play one of them

/**
 * getSettings() may return { micOffsetMs, tuningCents }.
 * getPlaying(): optional, keys the app is sounding now (audio.sounding), so its own sound is not taken for the learner's.
 * getSound(): optional, the app's own sound engine (audio.context); it rests for a moment when the microphone stays silent otherwise.
 * env: replaces browser parts in tests.
 */
export function createInput({ getSettings = () => ({}), getPlaying = null, getSound = null, env = globalThis } = {}) {
  const nav = env.navigator, doc = env.document, now = () => env.performance.now();
  const handlers = { note: new Set(), status: new Set() };
  let checking = false, wanted = false, problem = null, expected = [], playing = [], status = { source: 'none', device: null, micOn: false, problem: null }, shown = '';
  const settings = () => getSettings?.() ?? {};
  const emit = (name, x) => { for (const f of [...handlers[name]]) try { f(x); } catch (e) { env.console?.error?.(e); } };
  const onScreen = new Set(), heard = new Set();

  const cable = createCable({
    nav, now, every: env.setInterval?.bind(env) ?? setInterval, cancel: env.clearInterval?.bind(env) ?? clearInterval,
    later: env.setTimeout?.bind(env) ?? setTimeout, cancelLater: env.clearTimeout?.bind(env) ?? clearTimeout,
    onNote: e => emit('note', { ...e, source: 'cable', confidence: 1 }),
    onChange: () => {
      if (cable.device) { if (mic.on || mic.opening) closeMic(); problem = null; }
      else if (wanted && !hidden()) { openMic(); }        // unplugged during an activity: carry on by ear
      update();
    }
  });

  // ---- microphone
  let recent = [], quiet = [];
  const mic = createMic({
    nav, AudioCtx: env.AudioContext ?? env.webkitAudioContext, Worklet: env.AudioWorkletNode, now, getSound, wait: env.micWait, visible: () => !hidden(),
    every: env.setInterval?.bind(env) ?? setInterval, cancel: env.clearInterval?.bind(env) ?? clearInterval,
    makeDetector: rate => {
      const d = createDetector({ sampleRate: rate, tuningCents: settings().tuningCents ?? 0 });
      d.setExpected(expected); recent = []; quiet = [];
      const push = d.push;
      d.push = x => { if (getPlaying) d.setPlaying([...new Set([...playing, ...getPlaying()])]); noiseCheck(x, d.seconds); return push(x); };
      return d;
    },
    onEvents: list => {
      const off = settings().micOffsetMs ?? DEFAULT_DELAY;
      for (const e of list) {
        if (e.type === 'on') { recent.push(e.confidence); if (recent.length > 12) recent.shift(); heard.add(e.midi); } else if (!heard.delete(e.midi)) continue;
        emit('note', { type: e.type, midi: e.midi, velocity: e.velocity, time: e.time - off, source: 'mic', confidence: +e.confidence.toFixed(3) });
      }
    },
    onState: reason => { problem = reason; if (reason) { wanted = false; } if (!mic?.on) quietAll(); update(); }
  });
  const quietAll = () => { for (const m of [...heard]) { heard.delete(m); emit('note', { type: 'off', midi: m, velocity: 0, time: now(), source: 'mic', confidence: 1 }); } };
  // Loud steady background, or mostly unclear strikes: tell the learner instead of scoring badly.
  function noiseCheck(x, seconds) {
    let s = 0; for (const v of x) s += v * v; quiet.push(Math.sqrt(s / x.length)); if (quiet.length > 400) quiet.shift();
    if (quiet.length < 200 || quiet.length % 50 && quiet.length < 400) return;
    if (Math.floor(seconds * 2) === noiseCheck.last) return; noiseCheck.last = Math.floor(seconds * 2);
    const floor = [...quiet].sort((a, b) => a - b)[Math.floor(quiet.length * 0.05)], unclear = recent.filter(c => c < 0.6).length;
    const noisy = floor > 0.05 || (recent.length >= 6 && unclear >= recent.length * 0.6);
    if (noisy !== (problem === 'noisy') && (noisy || problem === 'noisy')) { problem = noisy ? 'noisy' : null; update(); }
  }
  const hidden = () => !!doc?.hidden;
  const openMic = () => mic.open();
  const closeMic = (reason = null) => mic.close(reason);

  function update() {
    const device = cable.device;
    status = { source: device ? 'cable' : mic.on ? 'mic' : 'none', device, micOn: mic.on, problem: device ? null : problem };
    const s = JSON.stringify(status); if (s !== shown) { shown = s; emit('status', status); }
  }
  // Leaving the page always ends listening. It never starts again by itself.
  const leave = () => { if (wanted || mic.on || mic.opening) { const was = mic.on || mic.opening; wanted = false; closeMic(was ? 'interrupted' : null); } };
  doc?.addEventListener?.('visibilitychange', () => { if (doc.hidden) leave(); });
  doc?.addEventListener?.('freeze', leave);
  env.addEventListener?.('pagehide', leave);
  env.addEventListener?.('focus', () => { if (!hidden()) cable.recheck(); });

  const input = {
    get status() { return status; },
    get listening() { return wanted; },
    /** 'connected' | 'none' | 'unsupported' | 'refused' | 'no-answer'. Call from a tap; every call may be the one that finds the piano. */
    connectCable: async () => {
      if (problem === 'no-answer') { problem = null; update(); }
      const r = await cable.connect();
      if (r === 'no-answer' && !problem && !mic.on && !mic.opening) problem = r;
      update(); return r;
    },
    async startListening({ mic: useMic = true } = {}) {
      if (!useMic) { if (mic.on || mic.opening) closeMic(); wanted = false; update(); return; }
      if (hidden()) return;
      wanted = true; problem = null;
      if (cable.device) { update(); return; }
      await openMic(); update();
    },
    stopListening() { wanted = false; if (mic.on || mic.opening) closeMic(); else { problem = null; update(); } },
    setExpected(list) { expected = (list ?? []).map(n => typeof n === 'number' ? n : n.midi); mic.live?.detector.setExpected(expected); },
    setPlaying(midis) { playing = midis ?? []; mic.live?.detector.setPlaying(playing); },
    on(name, fn) { handlers[name].add(fn); return () => handlers[name].delete(fn); },
    off(name, fn) { handlers[name].delete(fn); },
    press(midi, velocity = 80) { onScreen.add(midi); emit('note', { type: 'on', midi, velocity, time: now(), source: 'screen', confidence: 1 }); },
    release(midi) { if (onScreen.delete(midi)) emit('note', { type: 'off', midi, velocity: 0, time: now(), source: 'screen', confidence: 1 }); },

    /** Measurements of the arriving sound for "Check my piano", or null without a microphone: { mark(), describe(), flow(), stop() }. */
    probe: () => mic.probe(),
    /** The ways the microphone was last opened, and what each brought. */
    get micTrail() { return mic.trail; },
    /** True while the microphone is being opened, also when it is opened again after a break. */
    get micOpening() { return mic.opening; },
    get micLosses() { return mic.losses; },

    /** Ends a running calibration and closes the microphone. */
    cancelCalibrate() { if (checking) input.stopListening(); },

    /**
     * Measures room noise, delay and piano tuning. onStep receives, in order:
     *   {kind:'quiet'} {kind:'key', midi, index, count} {kind:'wrong', midi, heard} {kind:'heard', midi, heard, ok} ... {kind:'delay'} {kind:'done', result}
     * A wrong or stray sound does not end a key: it goes on until the right one comes or the time is up.
     * Resolves with { offsetMs, delayFound, tuningCents, noise, keys:[{midi, heard}], ok }. Rejects when the microphone cannot be used or is closed meanwhile.
     */
    async calibrate(onStep = () => {}) {
      if (cable.device) throw Object.assign(new Error('The cable is connected'), { code: 'cable' });
      const was = wanted; checking = true;
      await input.startListening({ mic: true });
      const s = mic.live;
      if (!s) checking = false;
      if (!s) throw Object.assign(new Error('Microphone not available'), { code: problem ?? 'refused' });
      const check = () => { if (!mic.on && !mic.opening) throw Object.assign(new Error('Stopped'), { code: problem ?? 'stopped' }); };   // the reason is gone once the microphone is closed for good
      const wait = async ms => { for (let t = 0; t < ms; t += 50) { await new Promise(r => env.setTimeout(r, 50)); check(); } };
      let stopKeys = () => {};
      try {
        onStep({ kind: 'quiet' });
        const levels = []; s.watch = x => { let e = 0; for (const v of x) e += v * v; levels.push(Math.sqrt(e / x.length)); };
        await wait(1500); s.watch = null;
        const noise = levels.sort((a, b) => a - b)[levels.length >> 1] ?? 0;

        const cents = [], keys = []; input.setExpected([]);
        for (const [index, midi] of TEST_KEYS.entries()) {
          onStep({ kind: 'key', midi, index, count: TEST_KEYS.length });
          let got = null; stopKeys(); stopKeys = input.on('note', e => { if (e.source !== 'mic' || e.type !== 'on' || e.confidence < 0.6 || got === midi) return; got = e.midi; if (got !== midi) onStep({ kind: 'wrong', midi, heard: got }); });
          for (let t = 0; t < KEY_TIME && got !== midi; t += 50) await wait(50);
          stopKeys();
          if (got === midi) { await wait(200); const c = mic.live?.detector.measureTuning(midi) ?? null; if (c !== null) cents.push(c); }
          keys.push({ midi, heard: got }); onStep({ kind: 'heard', midi, heard: got, ok: got === midi });
          await wait(500);
        }
        const tuningCents = cents.length >= 2 ? Math.round(cents.sort((a, b) => a - b)[cents.length >> 1]) : 0;
        mic.live?.detector.setTuning(tuningCents);
        // Last, because some tablets take the microphone away when it hears the app play. Then the usual delay has to do.
        const ok = keys.filter(k => k.heard === k.midi).length >= 3; let delay = null;
        if (ok) { onStep({ kind: 'delay' }); try { for (let i = 0; i < 2 && delay === null; i++) { for (let t = 0; t < 6000 && !mic.live; t += 50) await wait(50); if (mic.live) delay = await measureDelay(mic.live, wait); } } catch (e) { if (hidden() || !['interrupted', 'silent'].includes(e.code)) throw e; } }
        const result = { offsetMs: Math.round(delay ?? DEFAULT_DELAY), delayFound: delay !== null, tuningCents, noise: +noise.toFixed(5), keys, ok, losses: [...mic.losses] };
        onStep({ kind: 'done', result });
        return result;
      } finally { checking = false; stopKeys(); s.watch = s.listen = null; if (!was) input.stopListening(); }
    }
  };
  return input;
}

/** Plays five short ticks from the speaker and finds them in the microphone: the full way out and back in milliseconds, or null. */
async function measureDelay(s, wait) {
  const ctx = s.ctx, rate = ctx.sampleRate, n = Math.round(rate * 0.012), f = 2600, times = [], pieces = [];
  s.listen = (t, x) => pieces.push([t, x.slice()]);
  const b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = 0.5 * Math.sin(2 * Math.PI * f * i / rate) * Math.sin(Math.PI * i / n);
  for (let k = 0; k < 5; k++) { const at = ctx.currentTime + 0.15 + k * 0.3, q = ctx.createBufferSource(); q.buffer = b; q.connect(ctx.destination); q.start(at); times.push(at); }
  await wait(2100); s.listen = null;
  const found = times.map(at => tickDelay(pieces, rate, at, f)).filter(v => v !== null).sort((a, b) => a - b);
  for (const p of pieces) p[1].fill(0);
  if (found.length < 3) return null;
  const mid = found[found.length >> 1];
  return found.filter(v => Math.abs(v - mid) < 12).length >= 3 ? mid : null;
}
/** Finds a tick of frequency f, sent at `at` seconds, within the next 250 ms. pieces: [[time, samples]]. */
export function tickDelay(pieces, rate, at, f) {
  const hop = Math.round(rate * 0.002), win = Math.round(rate * 0.012), total = Math.round(rate * 0.26), x = new Float32Array(total);
  for (const [t, p] of pieces) { const o = Math.round((t - at) * rate); for (let i = Math.max(0, -o); i < p.length && o + i < total; i++) x[o + i] = p[i]; }
  const e = [];
  for (let s = 0; s + win < total; s += hop) { let re = 0, im = 0; for (let i = 0; i < win; i++) { const a = 2 * Math.PI * f * i / rate, w = Math.sin(Math.PI * i / win); re += x[s + i] * w * Math.cos(a); im += x[s + i] * w * Math.sin(a); } e.push(Math.hypot(re, im)); }
  let best = 0; for (let i = 0; i < e.length; i++) if (e[i] > e[best]) best = i;
  const mid = [...e].sort((a, b) => a - b)[e.length >> 1];
  return e[best] > 6 * mid + 1e-6 ? best * hop / rate * 1000 : null;
}
