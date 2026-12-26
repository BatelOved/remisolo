// The first prototype's microphone detector, kept unchanged as the baseline that failed on the real piano.
export function pitch(x, rate) {
  const W = 1100, max = Math.min(Math.floor(rate / 60), x.length - W), min = Math.floor(rate / 2200);
  const off = x.length - W - max, d = new Float32Array(max + 1);
  let sum = 0;
  for (let t = 1; t <= max; t++) {
    let s = 0;
    for (let i = off; i < off + W; i++) { const k = x[i] - x[i + t]; s += k * k; }
    sum += s; d[t] = sum ? s * t / sum : 1;
  }
  for (let t = min; t < max; t++) if (d[t] < 0.15) {
    while (t + 1 < max && d[t + 1] < d[t]) t++;
    const a = d[t - 1], b = d[t], c = d[t + 1], q = a - 2 * b + c;
    return rate / (t + (q ? (a - c) / (2 * q) : 0));
  }
  return 0;
}
export function makeTracker() {
  let quiet = 0.003, prev = 0, cand = -1, count = 0, current = -1, old = -1, hit = -1e9;
  return (level, readPitch, t) => {
    if (level < quiet * 2) { current = old = -1; quiet = quiet * 0.98 + Math.max(level, 0.0008) * 0.02; prev = level; return -1; }
    if (level > prev * 1.6 && t - hit > 180) { old = current; current = -1; count = 0; hit = t; }
    prev = level * 0.3 + prev * 0.7;
    const f = readPitch();
    if (!f) { count = 0; return -1; }
    const m = Math.round(69 + 12 * Math.log2(f / 440));
    if (m === cand) count++; else { cand = m; count = 1; }
    if (count < 2 || m === current || m < 30 || m > 100) return -1;
    if (m === old && t - hit < 130) return -1;
    current = m; old = -1;
    return m;
  };
}
/** Runs the prototype over a whole recording at 60 looks a second. Returns [{midi, time}]. */
export function runOld(x, rate) {
  const track = makeTracker(), out = [], buf = new Float32Array(2048);
  for (let end = 2048; end <= x.length; end += Math.round(rate / 60)) {
    buf.set(x.subarray(end - 2048, end));
    let s = 0; for (let i = 1024; i < 2048; i++) s += buf[i] * buf[i];
    const m = track(Math.sqrt(s / 1024), () => pitch(buf, rate), end / rate * 1000);
    if (m >= 0) out.push({ midi: m, time: end / rate });
  }
  return out;
}
