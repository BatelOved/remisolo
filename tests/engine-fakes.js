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
export function fakeWorld({ midi = true, micAnswer = 'ok', rate = 48000, worklet = true } = {}) {
  const doc = new FakeTarget(); doc.hidden = false;
  const access = new FakeTarget(); access.inputs = new Map();
  const log = { tracks: [], contexts: [], asks: 0, wires: [], hold: null };
  class Track extends FakeTarget { constructor() { super(); this.readyState = 'live'; log.tracks.push(this); } stop() { this.readyState = 'ended'; } }
  const node = extra => ({ connect() {}, disconnect() {}, gain: { value: 1 }, ...extra });
  class Ctx {
    constructor() { this.sampleRate = rate; this.state = 'running'; this.destination = {}; this.currentTime = 0; log.contexts.push(this); if (worklet) this.audioWorklet = { addModule: () => log.moduleHold ?? Promise.resolve() }; }
    resume() { return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); }
    createMediaStreamSource() { return node(); } createGain() { return node(); }
    createScriptProcessor() { const n = node({ onaudioprocess: null }); log.wires.push(x => n.onaudioprocess?.({ playbackTime: 0, inputBuffer: { getChannelData: () => x } })); return n; }
  }
  class Worklet { constructor(ctx) { let t = 0; Object.assign(this, node({ port: { onmessage: null, sent: [], postMessage(m) { this.sent.push(m); } } })); log.wires.push(x => { this.port.onmessage?.({ data: { t, x } }); t += x.length / ctx.sampleRate; }); } }
  const timers = new Set();
  const env = {
    document: doc, performance: { now: () => env.time }, time: 1000, AudioContext: Ctx, AudioWorkletNode: Worklet,
    setInterval: f => { timers.add(f); return f; }, clearInterval: f => timers.delete(f), setTimeout, console: { error(e) { throw e; } },
    addEventListener: (n, f) => (env.win[n] ??= []).push(f), win: {},
    navigator: { mediaDevices: { getUserMedia: () => { log.asks++; const give = () => { if (micAnswer === 'no') throw Object.assign(new Error('no'), { name: 'NotAllowedError' }); const t = new Track(); return { getTracks: () => [t] }; }; return log.hold ? log.hold.then(give) : Promise.resolve().then(give); } } }
  };
  if (midi) env.navigator.requestMIDIAccess = () => midi === 'no' ? Promise.reject(Object.assign(new Error(), { name: 'SecurityError' })) : Promise.resolve(access);
  return { env, doc, access, log, tick: () => { for (const f of [...timers]) f(); }, plug(p) { access.inputs.set(p.id, p); access.fire('statechange'); }, unplug(p) { p.state = 'disconnected'; access.inputs.delete(p.id); access.fire('statechange'); }, micLive: () => log.tracks.some(t => t.readyState === 'live') || log.contexts.some(c => c.state !== 'closed') };
}
export const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); };
