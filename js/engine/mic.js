// The microphone. Opens only when asked, and closes completely: track stopped, audio engine closed, samples wiped.
// Sound is examined in memory as it arrives and dropped. It is never stored or sent.
import { createClock } from '../audio/clock.js';

export function createMic({ nav, AudioCtx, Worklet, now, makeDetector, onEvents, onState }) {
  let token = 0, live = null, opening = null, starting = null;

  function drop(s) {                                                       // releases everything a session holds
    if (!s) return;
    for (const t of s.stream?.getTracks?.() ?? []) { t.onended = t.onmute = null; try { t.stop(); } catch {} }
    try { s.node?.port?.postMessage('stop'); if (s.node?.port) s.node.port.onmessage = null; } catch {}
    if (s.node) s.node.onaudioprocess = null;
    for (const n of [s.source, s.node, s.mute]) try { n?.disconnect(); } catch {}
    if (s.ctx) { s.ctx.onstatechange = null; try { Promise.resolve(s.ctx.close()).catch(() => {}); } catch {} s.ctx = null; }
    s.detector?.clear(); s.tap = null; s.stream = null;
    if (!live && !opening) session('playback');
  }
  const session = kind => { try { if (nav.audioSession) nav.audioSession.type = kind; } catch {} };

  function close(reason = null) {
    token++; opening = null;
    const had = live ?? starting; live = starting = null;
    drop(had);
    onState(reason);
  }

  async function begin(mine) {
    const s = starting = { stream: null, ctx: null };
    const stale = () => mine !== token;
    try {
      if (!nav?.mediaDevices?.getUserMedia || !AudioCtx) throw Object.assign(new Error('no microphone support'), { name: 'NotSupportedError' });
      session('play-and-record');
      s.ctx = new AudioCtx({ latencyHint: 'interactive' });
      Promise.resolve(s.ctx.resume?.()).catch(() => {});
      s.stream = await nav.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      if (stale()) { drop(s); return; }                                    // stop was called while the question was on screen
      s.detector = makeDetector(s.ctx.sampleRate);
      s.source = s.ctx.createMediaStreamSource(s.stream);
      s.mute = s.ctx.createGain(); s.mute.gain.value = 0; s.mute.connect(s.ctx.destination);
      const feed = (t, x) => {
        if (live !== s) return;
        s.clock.sample(t + x.length / s.ctx.sampleRate);
        s.start ??= t; s.tap?.(t, x);
        const lost = t - (s.start + s.fed / s.ctx.sampleRate); if (lost > 0.02) s.start += lost;
        s.fed += x.length;
        const ev = s.detector.push(x);
        if (ev.length) onEvents(ev.map(e => ({ ...e, time: s.clock.toPage(s.start + e.time) })));
        s.watch?.(x);
      };
      s.fed = 0; s.clock = createClock({ read: () => s.ctx?.currentTime ?? 0, now });   // strikes are timed by the sound itself, not by when it was delivered
      let node = null;
      if (s.ctx.audioWorklet) {
        try {
          await s.ctx.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url).href);
          if (stale()) { drop(s); return; }
          node = new Worklet(s.ctx, 'remisolo-capture', { numberOfOutputs: 1 });
        } catch { node = null; }
        if (stale()) { drop(s); return; }
        if (node) node.port.onmessage = e => feed(e.data.t, e.data.x);
      }
      if (!node) {
        node = s.ctx.createScriptProcessor(1024, 1, 1);
        node.onaudioprocess = e => feed((e.playbackTime ?? s.ctx.currentTime) - 2 * e.inputBuffer.getChannelData(0).length / s.ctx.sampleRate, Float32Array.from(e.inputBuffer.getChannelData(0)));
      }
      s.node = node; s.source.connect(node); node.connect(s.mute);
      for (const t of s.stream.getTracks()) { t.onended = () => { if (live === s) close('interrupted'); }; t.onmute = () => { if (live === s) close('interrupted'); }; }
      let ran = s.ctx.state === 'running';
      s.ctx.onstatechange = () => { if (s.ctx.state === 'running') ran = true; else if (live === s && (ran || s.ctx.state === 'interrupted')) close('interrupted'); };
      if (s.stream.getTracks().some(t => t.readyState === 'ended')) { drop(s); throw Object.assign(new Error('ended'), { name: 'AbortError' }); }
      live = s; starting = null; onState(null);
    } catch (e) {
      if (stale()) { drop(s); return; }
      starting = null; drop(s); session('playback');
      onState(e.name === 'NotSupportedError' || e.name === 'NotFoundError' || e.name === 'TypeError' ? 'unsupported' : e.name === 'AbortError' ? 'interrupted' : 'refused');
    }
  }
  return {
    get on() { return !!live; },
    get opening() { return !!opening; },
    get live() { return live; },
    open() {
      if (live) return Promise.resolve();
      if (opening) return opening;
      const mine = ++token, p = begin(mine).finally(() => { if (opening === p) opening = null; });
      return opening = p;
    },
    close
  };
}
