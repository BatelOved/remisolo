// Hands microphone samples to the page in small pieces. Nothing is kept here.
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.on = true; this.x = new Float32Array(512); this.n = 0; this.port.onmessage = () => { this.on = false; this.x.fill(0); }; }
  process(inputs) {
    if (!this.on) return false;
    const c = inputs[0]?.[0];
    if (this.n === 0) this.t = currentTime;
    if (c) this.x.set(c, this.n); else this.x.fill(0, this.n, this.n + 128);
    this.n += 128;
    if (this.n >= 512) { this.port.postMessage({ t: this.t, x: this.x }, [this.x.buffer]); this.x = new Float32Array(512); this.n = 0; }
    return true;
  }
}
registerProcessor('remisolo-capture', Capture);
