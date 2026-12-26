// Stand-ins for the browser, used by the engine tests.
export class FakeTarget { constructor() { this.l = {}; } addEventListener(n, f) { (this.l[n] ??= new Set()).add(f); } removeEventListener(n, f) { this.l[n]?.delete(f); } fire(n, e = {}) { for (const f of [...(this.l[n] ?? [])]) f(e); } }
export class FakePort extends FakeTarget {
  constructor(name, { via = 'both', id } = {}) { super(); this.name = name; this.id = id ?? name; this.state = 'connected'; this.connection = 'open'; this.via = via; this.onmidimessage = null; }
  open() { return Promise.resolve(this); }
  send(...bytes) {
    const make = () => ({ data: new Uint8Array(bytes) });
    if (this.via === 'property') this.onmidimessage?.(make());
    else if (this.via === 'event') this.fire('midimessage', make());
    else if (this.via === 'same') { const e = make(); this.onmidimessage?.(e); this.fire('midimessage', e); }
    else { this.onmidimessage?.(make()); this.fire('midimessage', make()); }
  }
}
export function fakeWorld({ midi = true, micAnswer = 'ok', rate = 48000, worklet = true, silent = [] } = {}) {   // silent: the ways of capture.js that bring only zeros
  const doc = new FakeTarget(); doc.hidden = false;
  const access = new FakeTarget(); access.inputs = new Map();
  const log = { tracks: [], contexts: [], asks: 0, wires: [], hold: null };
  class Track extends FakeTarget { constructor() { super(); this.readyState = 'live'; log.tracks.push(this); } stop() { this.readyState = 'ended'; } }
  const node = extra => ({ connect() {}, disconnect() {}, gain: { value: 1 }, ...extra });
  class Ctx {
    constructor() { this.sampleRate = rate; this.state = 'running'; this.destination = {}; this.currentTime = 0; log.contexts.push(this); if (worklet) this.audioWorklet = { addModule: () => log.moduleHold ?? Promise.resolve() }; }
    resume() { return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
    // An open microphone is never perfectly silent: a little noise comes in as soon as something is connected.
    createMediaStreamSource() { return node({ connect: to => { for (let k = 0; k < 4; k++) setTimeout(() => to.wire?.(Float32Array.from({ length: 512 }, () => log.dead || silent.includes(to.kind) ? 0 : (Math.random() - 0.5) * 1e-4)), 2 * k); } }); }
    createAnalyser() {
      const ctx = this, n = node({ kind: 'meter', fftSize: 2048, ring: new Float32Array(32768), getFloatTimeDomainData(b) { b.set(n.ring.subarray(n.ring.length - b.length)); } });
      n.wire = x => { n.ring.copyWithin(0, x.length); n.ring.set(x, n.ring.length - x.length); ctx.currentTime += x.length / rate; for (const f of [...timers]) if (f.ms < 100) f(); };
      log.wires.push(x => n.wire(x)); return n;
    } createGain() { return node(); }
    createScriptProcessor() { const n = node({ kind: 'script', onaudioprocess: null, wire: x => n.onaudioprocess?.({ playbackTime: 0, inputBuffer: { getChannelData: () => x } }) }); log.wires.push(n.wire); return n; }
  }
  class Worklet { constructor(ctx) { let t = 0; Object.assign(this, node({ kind: 'worklet', port: { onmessage: null, sent: [], postMessage(m) { this.sent.push(m); } } })); this.wire = x => { this.port.onmessage?.({ data: { t, x } }); t += x.length / ctx.sampleRate; }; log.wires.push(this.wire); } }
  const timers = new Set();
  const env = {
    document: doc, performance: { now: () => env.time }, time: 1000, AudioContext: Ctx, AudioWorkletNode: Worklet,
    micWait: 40, setInterval: (g, ms) => { const f = () => g(); f.ms = ms; timers.add(f); return f; }, clearInterval: f => timers.delete(f), setTimeout, console: { error(e) { throw e; } },
    addEventListener: (n, f) => (env.win[n] ??= []).push(f), win: {},
    navigator: { mediaDevices: { getUserMedia: () => { log.asks++; const give = () => { if ((log.micAnswer ?? micAnswer) === 'no') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); const t = new Track(); return { getTracks: () => [t] }; }; return log.hold ? log.hold.then(give) : Promise.resolve().then(give); } } }
  };
  if (midi) env.navigator.requestMIDIAccess = () => midi === 'no' ? Promise.reject(Object.assign(new Error(), { name: 'SecurityError' })) : Promise.resolve(access);
  return { env, doc, access, log, tick: () => { for (const f of [...timers]) f(); }, timers: () => timers.size, plug(p) { access.inputs.set(p.id, p); access.fire('statechange'); }, unplug(p) { p.state = 'disconnected'; access.inputs.delete(p.id); access.fire('statechange'); }, micLive: () => log.tracks.some(t => t.readyState === 'live') || log.contexts.some(c => c.state !== 'closed') };
}
export const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); await new Promise(r => setTimeout(r, 15)); };
