// Small signal-processing helpers. Pure: no browser APIs.

/** Real-input FFT magnitudes. size must be a power of two. */
export function makeFFT(size) {
  const cos = new Float64Array(size / 2), sin = new Float64Array(size / 2), rev = new Uint32Array(size);
  for (let i = 0; i < size / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / size); sin[i] = Math.sin(2 * Math.PI * i / size); }
  const bits = Math.log2(size);
  for (let i = 0; i < size; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  const re = new Float64Array(size), im = new Float64Array(size);
  const run = () => {
    for (let half = 1; half < size; half *= 2) {
      const step = size / half / 2;
      for (let i = 0; i < size; i += 2 * half) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half, a = re[l] * cos[k] + im[l] * sin[k], b = im[l] * cos[k] - re[l] * sin[k];
          re[l] = re[j] - a; im[l] = im[j] - b; re[j] += a; im[j] += b;
        }
      }
    }
  };
  return {
    size,
    /** Magnitudes of two real, windowed signals in one pass (the second may be null). Shorter input is zero-padded. */
    magnitudes(x, y, n, outX, outY) {
      re.fill(0); im.fill(0);
      for (let i = 0; i < n; i++) { const r = rev[i]; re[r] = x[i]; if (y) im[r] = y[i]; }
      run();
      const N = size;
      for (let k = 0; k <= N / 2; k++) {
        const m = (N - k) & (N - 1), a = re[k], b = im[k], c = re[m], d = im[m];
        outX[k] = Math.hypot(a + c, b - d) / 2;
        if (y) outY[k] = Math.hypot(b + d, c - a) / 2;
      }
    }
  };
}

/** Streaming resampler to `to` Hz with a windowed-sinc low-pass. push(chunk) returns the new output samples. */
export function makeResampler(from, to) {
  if (from === to) return { delay: 0, push: x => x };
  const ratio = from / to, zeros = 14, scale = Math.min(1, to / from) * 0.94, half = Math.ceil(zeros / scale), PH = 64;
  const table = [];
  for (let p = 0; p <= PH; p++) {
    const row = new Float32Array(2 * half); let sum = 0;
    for (let i = 0; i < 2 * half; i++) {
      const t = i - half + 1 - p / PH, a = Math.PI * t * scale;
      row[i] = Math.abs(t) >= half ? 0 : (a ? Math.sin(a) / a : 1) * (0.5 + 0.5 * Math.cos(Math.PI * t / half));
      sum += row[i];
    }
    for (let i = 0; i < 2 * half; i++) row[i] /= sum;
    table.push(row);
  }
  let tail = new Float32Array(2 * half), pos = half;          // pos: read position inside `tail`+chunk, starts at the first new sample
  return {
    delay: half / from,
    push(chunk) {
      const x = new Float32Array(tail.length + chunk.length);
      x.set(tail); x.set(chunk, tail.length);
      const out = [];
      while (Math.floor(pos) + half + 1 < x.length) {
        const i0 = Math.floor(pos), row = table[Math.round((pos - i0) * PH)], base = i0 - half + 1;
        let s = 0;
        for (let i = 0; i < row.length; i++) s += x[base + i] * row[i];
        out.push(s); pos += ratio;
      }
      const keep = Math.max(0, Math.floor(pos) - half);
      tail = x.slice(keep); pos -= keep;
      return Float32Array.from(out);
    }
  };
}

export const hann = n => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n));
export const freqOf = midi => 440 * 2 ** ((midi - 69) / 12);
