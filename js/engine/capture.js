// Three ways to take sound samples out of the browser. Which of them really delivers differs between browsers, so mic.js tries them.
// Each takes (ctx, source, onSound, env) and gives { stop() }. onSound(t, x): t is the sound-clock time of the first sample, in seconds.
const SIZE = 32768, TAIL = 64, EVERY = 10, PIECE = 512;

/**
 * How many samples at the end of `buf` are new, judged by finding the end of the last reading again. -1: it is not in there any more.
 * guess: the number the sound clock suggests; the match nearest to it wins.
 */
export function newSamples(buf, tail, guess) {
  const n = buf.length, k = tail.length, most = n - k, same = c => { const o = n - c - k; for (let i = k - 1; i >= 0; i--) if (buf[o + i] !== tail[i]) return false; return true; };
  let flat = true; for (let i = 1; i < k; i++) if (tail[i] !== tail[0]) { flat = false; break; }
  if (flat) return guess <= most ? Math.max(0, guess) : -1;                 // silence looks the same everywhere: only the clock can tell
  for (let d = 0; d <= Math.max(guess, most); d++) { if (guess - d >= 0 && guess - d <= most && same(guess - d)) return guess - d; if (d && guess + d <= most && same(guess + d)) return guess + d; }
  return -1;
}

/** Reads the browser's sound meter very often and joins the readings without a seam. */
function meter(ctx, source, onSound, env) {
  const an = ctx.createAnalyser(); an.fftSize = SIZE; source.connect(an);
  const buf = new Float32Array(SIZE), tail = new Float32Array(TAIL), rate = ctx.sampleRate;
  let clock = null, end = 0;
  const id = env.every(() => {
    const c = ctx.currentTime; if (c === clock) return;
    an.getFloatTimeDomainData(buf);
    if (clock === null) { clock = c; end = c; tail.set(buf.subarray(SIZE - TAIL)); return; }
    const guess = Math.round((c - clock) * rate); let n = newSamples(buf, tail, guess); clock = c;
    if (n < 0) { n = Math.min(SIZE, guess); end += (guess - n) / rate; }     // the page stood still for too long: a piece is missing
    tail.set(buf.subarray(SIZE - TAIL));
    for (let i = SIZE - n; i < SIZE; i += PIECE) { const x = buf.slice(i, Math.min(SIZE, i + PIECE)), t = end; end += x.length / rate; onSound(t, x); }
  }, EVERY);
  return { stop() { env.cancel(id); try { an.disconnect(); } catch {} buf.fill(0); tail.fill(0); } };
}

/** A small program on the browser's sound thread. */
async function worklet(ctx, source, onSound, env) {
  await ctx.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url).href);
  const node = new env.Worklet(ctx, 'remisolo-capture', { numberOfOutputs: 1 }), mute = silent(ctx);
  node.port.onmessage = e => onSound(e.data.t, e.data.x);
  source.connect(node); node.connect(mute);
  return { stop() { try { node.port.postMessage('stop'); } catch {} node.port.onmessage = null; for (const n of [node, mute]) try { n.disconnect(); } catch {} } };
}

/** The old way, for browsers without the one above. */
function script(ctx, source, onSound) {
  const node = ctx.createScriptProcessor(1024, 1, 1), mute = silent(ctx);
  node.onaudioprocess = e => { const x = Float32Array.from(e.inputBuffer.getChannelData(0)); onSound((e.playbackTime ?? ctx.currentTime) - 2 * x.length / ctx.sampleRate, x); };
  source.connect(node); node.connect(mute);
  return { stop() { node.onaudioprocess = null; for (const n of [node, mute]) try { n.disconnect(); } catch {} } };
}
const silent = ctx => { const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination); return g; };

export const TAPS = { meter, worklet, script };
