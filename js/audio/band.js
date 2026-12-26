// Writes a quiet accompaniment from a chord string. Pure: returns events in quarter notes, plays nothing.
const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = {
  '': [0, 4, 7], maj: [0, 4, 7], m: [0, 3, 7], min: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '+': [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus4': [0, 5, 7, 10], 9: [0, 4, 10, 14], 5: [0, 7]
};
/** "D7", "F#m", "C/E" -> { root, bass, tones } (pitch classes), or null for N and anything unknown. */
export function readChord(text) {
  const m = /^([A-G])(#|b)?([^/]*)(?:\/([A-G])(#|b)?)?$/.exec(text ?? '');
  if (!m || !(m[3] in QUALITY)) return null;
  const pc = (l, a) => (ROOT[l] + (a === '#' ? 1 : a === 'b' ? 11 : 0)) % 12, root = pc(m[1], m[2]);
  return { root, bass: m[4] ? pc(m[4], m[5]) : root, tones: QUALITY[m[3]].map(t => (root + t) % 12) };
}
/** Chords with their place: [{ start, dur, bar, chord }]. A repeated chord inside a bar is joined. */
export function layChords(version) {
  const { barLen, bars, pickup = 0, length } = version, text = (version.chords ?? '').split('|').map(b => b.trim().split(/\s+/).filter(Boolean));
  const out = [];
  for (let bar = 0; bar < bars; bar++) {
    const names = text[bar]?.length ? text[bar] : text.length ? [] : [];
    const start = bar === 0 ? 0 : (pickup || barLen) + (bar - 1) * barLen, full = bar === 0 && pickup ? pickup : barLen, dur = Math.min(full, length - start);
    names.forEach((n, i) => {
      const at = start + i * dur / names.length, d = dur / names.length, prev = out.at(-1);
      if (prev && prev.bar === bar && prev.name === n) prev.dur += d; else out.push({ start: at, dur: d, bar, name: n, chord: readChord(n) });
    });
  }
  return out;
}
const near = (pc, target) => { let m = target - ((target - pc) % 12 + 12) % 12; if (target - m > 6) m += 12; return m; };

/** Picks the inversion that moves least from the chord before, between G3 and E5. */
function voice(chord, prev) {
  let tones = chord.tones.length > 3 ? chord.tones.filter(t => t !== (chord.root + 7) % 12) : chord.tones, best = null, cost = 1e9;
  for (let low = 55; low <= 66; low++) {
    if (!tones.includes(low % 12)) continue;
    const v = [low]; let k = tones.indexOf(low % 12);
    for (let i = 1; i < tones.length; i++) { k = (k + 1) % tones.length; let m = v.at(-1) + 1; while (m % 12 !== tones[k]) m++; v.push(m); }
    const c = (prev ? v.reduce((s, m, i) => s + Math.abs(m - (prev[i] ?? prev.at(-1))), 0) : Math.abs(low - 60)) + (v.at(-1) > 74 ? 8 : 0);
    if (c < cost) { cost = c; best = v; }
  }
  return best;
}

/**
 * Events: { q, dur, part:'bass'|'strings'|'pluck'|'kick'|'brush'|'shaker'|'stick', midi?, velocity }.
 * version needs time, bars, barLen, pickup, length, chords. Chords change softly, drums come in after the first bar.
 */
export function writeBand(version) {
  const { time: [top, unit], barLen, length } = version, laid = layChords(version), ev = [];
  if (!laid.some(c => c.chord)) return ev;
  const beat = 4 / unit, compound = unit === 8 && top % 3 === 0, pulse = compound ? 1.5 : top === 2 && unit === 2 ? 2 : beat, pulses = Math.round(barLen / pulse);
  const add = (q, dur, part, velocity, midi) => { if (q >= -1e-6 && q < length - 1e-6) ev.push({ q, dur: Math.min(dur, length - q), part, velocity, ...(midi === undefined ? {} : { midi }) }); };

  // Strings: held, voice-led. Neighbouring equal chords are tied together for up to two bars.
  let prev = null; const held = [];
  for (const c of laid) { const h = held.at(-1); if (h && c.chord && h.name === c.name && h.start + h.dur > c.start - 1e-6 && h.dur + c.dur <= 2 * barLen + 1e-6) h.dur += c.dur; else held.push({ ...c }); }
  for (const h of held) { if (!h.chord) { prev = null; continue; } const v = voice(h.chord, prev); prev = v; v.forEach((m, i) => add(h.start, h.dur, 'strings', i === 0 ? 52 : 46, m)); }

  // Bass: root on the first beat, fifth or octave in the middle, a step leading into the next chord now and then.
  laid.forEach((c, i) => {
    if (!c.chord) return;
    const next = laid.slice(i + 1).find(x => x.chord), last = !next, low = near(c.chord.bass, 38) < 33 ? near(c.chord.bass, 38) + 12 : near(c.chord.bass, 38);
    if (last && c.dur > pulse) { add(c.start, c.dur, 'bass', 74, low); return; }
    const n = Math.max(1, Math.round(c.dur / pulse)), second = n >= 4 ? 2 : n === 2 ? 1 : 0, fifth = c.chord.tones.includes((c.chord.root + 7) % 12) ? (c.chord.root + 7) % 12 : c.chord.root;
    let up = low + ((fifth - low % 12) + 12) % 12; if (up - low > 7 || up > 50) up -= 12; if (up < 29) up = low;
    add(c.start, (second ? second : n) * pulse * 0.92, 'bass', 74, low);
    if (second) add(c.start + second * pulse, (n - second) * pulse * 0.9, 'bass', 62, up);
    if (n === 3 && next && next.name !== c.name && (c.bar % 2)) {
      const goal = near(next.chord.bass, low), step = goal > low ? goal - 2 : goal + 2, scale = laid.flatMap(x => x.chord?.tones ?? []);
      add(c.start + 2 * pulse, pulse * 0.85, 'bass', 54, scale.includes(((step % 12) + 12) % 12) ? step : goal > low ? goal - 1 : goal + 1);
    }
  });

  // Plucked chord notes between the main beats, and light percussion.
  const at = q => laid.find(c => q >= c.start - 1e-6 && q < c.start + c.dur - 1e-6)?.chord;
  const first = version.pickup ? 1 : 0;
  for (let bar = first; bar < version.bars; bar++) {
    const s = version.pickup ? version.pickup + (bar - 1) * barLen : bar * barLen, end = bar === version.bars - 1, late = bar > first;
    const strum = (q, v) => { const c = at(q); if (c) voice(c, [62, 65, 69]).forEach((m, i) => add(q + i * 0.018, pulse * 0.6, 'pluck', v - 3 * i, m)); };
    if (end) { strum(s, 40); if (late) add(s, 1, 'kick', 40); continue; }
    if (compound) for (let p = 0; p < pulses; p++) {
      const c = at(s + p * pulse); if (c) { const v = voice(c, [62, 65, 69]); [0, 1, 2].forEach(k => add(s + p * pulse + k * beat, beat * 0.95, 'pluck', k ? 36 : 40, v[Math.min(k, v.length - 1)])); }
      if (late) { add(s + p * pulse, 0.3, p % 2 ? 'brush' : 'kick', p % 2 ? 34 : 46); for (let k = 0; k < 3; k++) add(s + p * pulse + k * beat, 0.1, 'shaker', k ? 20 : 30); }
    } else {
      for (let p = 0; p < pulses; p++) {
        const q = s + p * pulse, strong = pulses === 3 ? p === 0 : p % 2 === 0;
        if (!strong || pulses === 1) strum(q, pulses === 3 && p === 2 ? 34 : 38);
        if (late) {
          if (strong) add(q, 0.3, 'kick', p === 0 ? 50 : 40); else add(q, 0.3, 'brush', pulses === 3 && p === 2 ? 26 : 36);
          add(q, 0.1, 'shaker', 26); add(q + pulse / 2, 0.1, 'shaker', 18);
        }
      }
      if (late && pulses >= 4 && (bar - first) % 4 === 3) { add(s + barLen - pulse / 2, 0.2, 'brush', 24); }
    }
  }
  // Leave room for the learner: never double a written key at the moment it is struck.
  const written = new Set((version.notes ?? []).map(n => `${n.midi}@${n.start.toFixed(2)}`)), clash = (q, m) => [-0.04, -0.02, 0, 0.02].some(d => written.has(`${m}@${(q + d).toFixed(2)}`));
  const free = ev.flatMap(e => {
    if ((e.part !== 'pluck' && e.part !== 'bass') || !clash(e.q, e.midi)) return [e];
    return e.part === 'bass' && e.midi - 12 >= 28 ? [{ ...e, midi: e.midi - 12 }] : e.part === 'bass' ? [e] : [];
  });
  return free.sort((a, b) => a.q - b.q);
}
