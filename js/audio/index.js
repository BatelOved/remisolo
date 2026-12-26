// All sound the app makes: the sampled piano, the metronome, the backing band and the player that keeps time.
import { createTransport } from './transport.js';
import { createClock } from './clock.js';
import { writeBand } from './band.js';
import { makeKit, makeRoom, makeLoop } from './kit.js';

const PIANO = Array.from({ length: 21 }, (_, i) => 36 + 3 * i), BASS = [28, 32, 36, 40, 44, 48], STRINGS = [48, 52, 56, 60, 64, 68, 72, 76];
const LOOKAHEAD = 0.25, TICK = 25, TAIL = 0.55;                // seconds, milliseconds, seconds
const LEVEL = { piano: 0.95, bass: 0.033, strings: 0.011,          // bass and strings: loudness (RMS) at a normal touch
  pluck: 0.2, kick: 0.3, brush: 0.22, shaker: 0.14, click: 0.5 };
const SOFT_BAND = 0.5;
const ROOT = new URL('../../assets/sounds/', import.meta.url);

export function createAudio({ env = globalThis } = {}) {
  const Ctx = env.AudioContext ?? env.webkitAudioContext, nav = env.navigator, doc = env.document;
  const pageNow = () => env.performance.now();
  let ctx = null, out = null, volume = 0.8 ** 1.5, wanted = false;
  const files = new Map(), buffers = {}, voices = new Set(), players = new Set(), ringing = [];

  // ---- engine and iPad rules: sound may only start from a tap, and must be woken again after a call or another app
  function build() {
    if (ctx) return ctx;
    ctx = new Ctx({ latencyHint: 'interactive' });
    const master = ctx.createGain(), squash = ctx.createDynamicsCompressor(), dry = ctx.createGain(), wet = ctx.createGain(), room = ctx.createConvolver(), band = ctx.createGain();
    master.gain.value = volume;
    squash.threshold.value = -9; squash.knee.value = 8; squash.ratio.value = 6; squash.attack.value = 0.003; squash.release.value = 0.18;
    const ir = makeRoom(ctx.sampleRate), b = ctx.createBuffer(2, ir[0].length, ctx.sampleRate); ir.forEach((x, c) => b.copyToChannel(x, c));
    room.normalize = false; room.buffer = b; wet.gain.value = 0.16;
    dry.connect(master); dry.connect(room); band.connect(master); band.connect(room); room.connect(wet); wet.connect(master); master.connect(squash); squash.connect(ctx.destination);
    out = { master, piano: dry, band };
    ctx.onstatechange = () => pair.reset();
    return ctx;
  }
  const wake = () => { if (ctx && wanted && ctx.state !== 'running' && ctx.state !== 'closed' && !doc?.hidden) { try { Promise.resolve(ctx.resume()).catch(() => {}); } catch {} } };
  doc?.addEventListener?.('visibilitychange', wake);
  for (const t of ['pointerup', 'touchend', 'keydown']) doc?.addEventListener?.(t, wake, { passive: true, capture: true });   // any tap wakes sound after an interruption
  env.addEventListener?.('pageshow', wake);

  /** Audio clock (seconds) for a page time (milliseconds), now or a moment ago. Follows every drift and pause of the audio clock. */
  const pair = createClock({ read: () => ctx.currentTime, now: pageNow });
  function clock(at) {
    if (!ctx) return 0;
    if (ctx.state !== 'running') return ctx.currentTime + (at === undefined ? 0 : Math.min(0, (at - pageNow()) / 1000));
    return pair.toSound(at);
  }

  // ---- loading
  async function fetchAll(onProgress) {
    const list = [...PIANO.map(m => ['piano', m, `piano/${m}.mp3`]), ...BASS.map(m => ['bass', m, `band/bass/${m}.mp3`]), ...STRINGS.map(m => ['strings', m, `band/strings/${m}.mp3`])];
    let done = 0; const step = () => onProgress?.(++done / (2 * list.length));
    const c = build();
    await Promise.all(list.map(async ([kind, midi, path]) => {
      const key = kind + midi; if (files.has(key)) { step(); step(); return; }
      let data; for (let k = 0; ; k++) try { const r = await env.fetch(new URL(path, ROOT)); if (!r.ok) throw new Error(`${path}: ${r.status}`); data = await r.arrayBuffer(); break; } catch (e) { if (k >= 2) throw e; await new Promise(r => setTimeout(r, 400 * (k + 1))); }
      step();
      const b = await new Promise((ok, no) => { const p = c.decodeAudioData(data, ok, no); p?.catch?.(no); });
      files.set(key, prepare(kind, midi, b)); step();
    }));
    const kit = makeKit(c.sampleRate);
    for (const [k, x] of Object.entries(kit)) { const b = c.createBuffer(1, x.length, c.sampleRate); b.copyToChannel(x, 0); buffers[k] = b; }
  }
  function prepare(kind, midi, b) {
    // Encoders add a little silence in front, and not every browser removes it: find where the sound begins.
    const x = b.getChannelData(0); let peak = 0; for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
    let s = 0; while (s < x.length && Math.abs(x[s]) < peak * 0.02) s++;
    const start = Math.max(0, s / b.sampleRate - 0.003);
    let e = 0; const a = Math.round((start + (kind === 'strings' ? 0.8 : 0)) * b.sampleRate), n = Math.min(x.length - a, Math.round(b.sampleRate * (kind === 'strings' ? 1.5 : 0.5)));
    for (let i = 0; i < n; i++) e += x[a + i] ** 2;
    const rms = Math.sqrt(e / n) + 1e-6;
    if (kind !== 'strings') return { midi, buffer: b, start, rms };
    const l = makeLoop(x, b.sampleRate), y = ctx.createBuffer(1, l.data.length, b.sampleRate); y.copyToChannel(l.data, 0);
    return { midi, buffer: y, start, rms, from: l.from, to: l.to };
  }
  let loading = null;
  const load = onProgress => loading ??= fetchAll(onProgress).catch(e => { loading = null; throw e; });
  const sample = (kind, list, midi) => files.get(kind + list.reduce((a, b) => Math.abs(b - midi) < Math.abs(a - midi) ? b : a));

  // ---- voices. `at` is audio-clock seconds.
  function start(owner, src, chain, at, end, release, midi, sharp = true) {
    const gain = chain[chain.length - 1];
    let node = src; for (const n of chain) { node.connect(n); node = n; }
    const v = {
      owner, at, midi, end, gone: false,
      stop(t = ctx.currentTime, fade = 0.03) { if (v.gone) return; v.end = Math.min(v.end, t); try { gain.gain.cancelScheduledValues?.(t); gain.gain.setTargetAtTime(0, Math.max(t, ctx.currentTime), fade); src.stop(Math.max(t, ctx.currentTime) + fade * 7); } catch {} if (t <= at) { v.gone = true; voices.delete(v); } }
    };
    src.onended = () => { v.gone = true; voices.delete(v); for (const n of [src, ...chain]) try { n.disconnect(); } catch {} };
    if (end < Infinity) { gain.gain.setTargetAtTime(0, end, release); src.stop(end + release * 8); }
    voices.add(v);
    if (midi !== undefined && sharp) { ringing.push(v); if (ringing.length > 400) ringing.splice(0, 200); }
    if (voices.size > 90) { const old = [...voices].filter(x => x.at < ctx.currentTime).sort((a, b) => a.at - b.at)[0]; old?.stop(); }
    return v;
  }
  function piano(owner, midi, velocity, at, dur, gainScale = 1, to = out.piano) {
    const s = sample('piano', PIANO, midi); if (!s) return null;
    const src = ctx.createBufferSource(), soft = ctx.createBiquadFilter(), g = ctx.createGain(), v = Math.max(1, Math.min(127, velocity)) / 127;
    src.buffer = s.buffer; src.playbackRate.value = 2 ** ((midi - s.midi) / 12);
    const f = 440 * 2 ** ((midi - 69) / 12);
    soft.type = 'lowpass'; soft.frequency.value = Math.min(19000, Math.max(f * 3, 900 + 17000 * v ** 1.6)); soft.Q.value = 0.3;
    g.gain.value = LEVEL.piano * gainScale * (0.1 + 0.9 * v ** 1.7); g.connect(to);
    src.start(at, s.start);
    return start(owner, src, [soft, g], at, midi > 90 ? at + Math.max(dur, 1.2) : at + Math.max(dur, 0.08), midi < 48 ? 0.13 : 0.09, midi);
  }
  function bandVoice(owner, e, at, dur) {
    const v = e.velocity / 127, src = ctx.createBufferSource(), g = ctx.createGain(); g.connect(out.band);
    if (e.part === 'bass') {
      const s = sample('bass', BASS, e.midi); src.buffer = s.buffer; src.playbackRate.value = 2 ** ((e.midi - s.midi) / 12);
      g.gain.value = LEVEL.bass / s.rms * v / 0.58; src.start(at, s.start); return start(owner, src, [g], at, at + dur, 0.06, e.midi);
    }
    if (e.part === 'strings') {
      const s = sample('strings', STRINGS, e.midi), dark = ctx.createBiquadFilter(), rise = 0.22; dark.type = 'lowpass'; dark.frequency.value = 2300; dark.Q.value = 0.2;
      src.buffer = s.buffer; src.loop = true; src.loopStart = s.from; src.loopEnd = s.to; src.playbackRate.value = 2 ** ((e.midi - s.midi) / 12);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(LEVEL.strings / s.rms * v / 0.38, at + rise);
      src.start(at, s.start); return start(owner, src, [dark, g], at, at + Math.max(rise + 0.02, dur - 0.05), 0.16, e.midi, false);
    }
    if (e.part === 'pluck') { g.disconnect(); return piano(owner, e.midi, e.velocity, at, dur, LEVEL.pluck * 2.2, out.band); }
    src.buffer = buffers[e.part]; g.gain.value = (LEVEL[e.part] ?? 0.2) * v * 2; src.start(at); return start(owner, src, [g], at, Infinity, 0);
  }
  function tick(owner, accent, at) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buffers[accent ? 'accent' : 'click']; g.gain.value = LEVEL.click; g.connect(out.master); src.start(at); return start(owner, src, [g], at, Infinity, 0); }

  /** While the microphone listens, the band plays at half its level, so that less of it comes back through the room. */
  let asked = -Infinity, soft = false;
  function balance() { const s = pageNow() - asked < 1000; if (s === soft || !out) return; soft = s; out.band.gain.setTargetAtTime(s ? SOFT_BAND : 1, ctx.currentTime, 0.15); }

  // ---- player
  function createPlayer(version, { tempo = version.tempo, hands = [], band = false, click = false, loop = null, countIn = 0, countInClick = true, loopGap = 0 } = {}) {
    build();
    const { barLen, pickup = 0, length, time } = version, barAt = b => b <= 0 ? 0 : pickup ? pickup + (b - 1) * barLen : b * barLen;
    const from = loop ? barAt(loop.from) : 0, to = loop ? Math.min(length, barAt(loop.to + 1)) : length;
    const beat = 4 / time[1], compound = time[1] === 8 && time[0] % 3 === 0 && time[0] > 3, pulse = compound ? 1.5 : beat;
    const move = createTransport({ from, to, lead: countIn * barLen, loop: !!loop, gap: loop ? loopGap : 0, tempo });
    const owner = {}, on = { beat: new Set(), bar: new Set(), loop: new Set(), end: new Set() };
    let state = 'idle', timer = 0, sent = 0, told = -1e-6, dead = false;

    // Everything that sounds in one round, sorted by place.
    const barOf = q => { const x = q - pickup; return pickup ? (x < -1e-6 ? 0 : 1 + Math.floor(x / barLen + 1e-6)) : Math.floor(q / barLen + 1e-6); };
    const inBar = q => { const x = pickup ? q - pickup : q; return ((x % barLen) + barLen) % barLen; };
    const isDown = q => { const r = inBar(q); return r < 1e-4 || barLen - r < 1e-4; };
    const list = [];
    for (const n of version.notes) if (hands.includes(n.hand) && n.start >= from - 1e-6 && n.start < to - 1e-6) {
      const inner = inBar(n.start), v = isDown(n.start) ? 84 : inner % 1 < 1e-4 ? 77 : 72;
      list.push({ q: n.start, dur: Math.min(n.dur, to - n.start), play: (t, d) => piano(owner, n.midi, n.hand === 'L' ? v - 12 : v, t, d * 0.97) });
    }
    if (band) for (const e of writeBand(version)) {
      const start = e.q < from && e.part === 'strings' && e.q + e.dur > from + 0.05 ? from : e.q;
      if (start < from - 1e-6 || start >= to - 1e-6) continue;
      const dur = Math.min(e.q + e.dur, to) - start;
      list.push({ q: start, dur, play: (t, d) => bandVoice(owner, e, t, d) });
    }
    const beats = [];                                          // the first beat of the piece may fall before `from` in an upbeat bar
    const firstBeat = Math.ceil((from - countIn * barLen - pickup) / pulse - 1e-6) * pulse + pickup;
    for (let q = firstBeat; q < to + (loop ? loopGap : 0) - 1e-6; q += pulse) beats.push({ q, beat: true, once: q < from - 1e-6, down: isDown(q) });
    // The count-in is heard unless countInClick is off. The metronome goes on only when asked for.
    for (const b of beats) if (b.q < from - 1e-6 ? countInClick : click) list.push({ q: b.q, dur: 0.1, once: b.once, play: t => tick(owner, b.down, t) });
    list.sort((a, b) => a.q - b.q);

    const fire = (name, x) => { for (const f of [...on[name]]) try { f(x); } catch (e) { env.console?.error?.(e); } };
    const endRun = move.lead + move.len;
    function pump() {
      if (state !== 'playing' || dead) return;
      balance();
      if (ctx.state !== 'running') return;                     // interrupted: the clock stands still and so does the song
      const now = clock(), here = move.runAt(now), until = move.runAt(now + LOOKAHEAD), limit = loop ? until : Math.min(until, endRun);
      if (limit > sent) {
        // After a hiccup, skip what is long past instead of playing it all at once.
        const a = Math.max(sent, here - 0.05 * move.rate);
        move.between(list, a, limit, (e, run) => { const at = move.timeOf(run); e.play(Math.max(at, ctx.currentTime + 0.001), e.dur / move.rate); });
        sent = limit;
      }
      const before = move.placeOf(Math.max(0, told)).lap, place = move.placeOf(here);
      if (here > told) {
        move.between(beats, told, here + 1e-9, (b, run) => { const x = { position: b.q, bar: barOf(b.q), time: pair.toPage(move.timeOf(run)) }; fire('beat', x); if (b.down) fire('bar', x); });
        told = here;
        for (let n = before + 1; n <= place.lap; n++) { if (dead || state !== 'playing') return; fire('loop', { round: n }); }
      }
      if (!loop && here >= endRun + TAIL * move.rate) { finish(); }
    }
    function finish() { state = 'ended'; clearInterval(timer); players.delete(player); fire('end', {}); }
    const silence = fade => { for (const v of [...voices]) if (v.owner === owner) v.stop(ctx.currentTime, fade); };
    /** Takes back what was planned but has not sounded, then plans again from here. */
    const takeBack = now => { for (const v of [...voices]) if (v.owner === owner && v.at > now + 0.005) v.stop(now, 0.005); sent = move.runAt(now + 0.005); };
    const player = {
      from, to,
      start() { if (state !== 'idle' || dead) return; wanted = true; wake(); const t = clock() + 0.06; move.play(t); state = 'playing'; sent = 0; timer = setInterval(pump, TICK); players.add(player); pump(); },
      pause() { if (state !== 'playing') return; move.pause(clock()); state = 'paused'; silence(0.05); },
      resume() { if (state !== 'paused') return; wanted = true; wake(); const t = clock() + 0.03; sent = move.runAt(t); move.play(t); state = 'playing'; pump(); },
      stop() { if (dead) return; dead = true; clearInterval(timer); players.delete(player); if (state === 'playing') move.pause(clock()); state = 'stopped'; silence(0.05); },
      seek(q) { silence(0.03); const now = clock(); move.seek(now, Math.max(from - move.lead, Math.min(to, q))); sent = told = move.runAt(now); if (state === 'ended') { state = 'playing'; move.play(now); timer = setInterval(pump, TICK); } pump(); },
      setTempo(v) { if (v === move.tempo) return; const now = clock(); if (state === 'playing') takeBack(now); move.setTempo(now, v); pump(); },
      position() { return move.place(clock()).q; },
      /** Where the song was at a page time (performance.now()), for example when a key went down. */
      timeToPosition(ms) { return move.place(clock(ms)).q; },
      on(name, fn) { on[name].add(fn); return () => on[name].delete(fn); },
      get state() { return state; }, get tempo() { return move.tempo; }
    };
    return player;
  }

  return {
    /** Call from a tap. Safe to call again and again. */
    unlock() {
      wanted = true;
      try { if (nav?.audioSession && nav.audioSession.type !== 'play-and-record') nav.audioSession.type = 'playback'; } catch {}   // sound also with the mute switch on
      build();
      if (ctx.state !== 'running') { wake(); const b = ctx.createBuffer(1, 1, ctx.sampleRate), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); }
      return ctx.state === 'running';
    },
    load,
    /** when: audio-clock seconds (audio.now), default at once. dur: seconds. Returns { stop() }. */
    playNote(midi, { velocity = 80, when, dur = 1 } = {}) { build(); const at = Math.max(when ?? 0, ctx.currentTime + 0.002), v = piano(null, midi, velocity, at, dur); return { stop: () => v?.stop(ctx.currentTime, 0.08) }; },
    stopAll() { if (ctx) for (const v of [...voices]) v.stop(ctx.currentTime, 0.03); },
    createPlayer,
    /** Keys the app itself struck a moment ago. Give this to the listening engine (getPlaying): a held note cannot be mistaken for a new key press.
     *  Only the open microphone asks, which is how the band knows to play softer. */
    sounding() { if (!ctx) return []; asked = pageNow(); balance(); const t = ctx.currentTime, r = new Set(); for (let i = ringing.length - 1; i >= 0; i--) { const v = ringing[i]; if (v.at < t - 0.2 || v.gone && v.at > t) { ringing.splice(i, 1); continue; } if (v.at <= t + 0.03) r.add(v.midi); } return [...r]; },
    /** 0 to 1. Never throws: a value that is no number leaves the volume as it was. */
    setVolume(v) { if (typeof v !== 'number' || !Number.isFinite(v)) return; volume = Math.max(0, Math.min(1, v)) ** 1.5; try { out?.master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02); } catch { /* closed */ } },
    get now() { return ctx?.currentTime ?? 0; },
    get context() { return ctx; },
    get running() { return ctx?.state === 'running'; },
    credits: 'Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0, shortened. Bass and strings: Fluid R3 by Frank Wen, CC BY 3.0. Drums and clicks are made by the app.'
  };
}
