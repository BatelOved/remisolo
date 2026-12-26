// Random but piano-like material: single notes, small steps, chords, two hands, held and repeated keys.
export function randomNotes(rnd, { seconds = 3.2, first = 0.35, lo = 36, hi = 96 } = {}) {
  const notes = [], center = rnd.range(lo + 4, hi - 4), poly = rnd(), hold = rnd(); let t = first, prev = Math.round(center);
  while (t < seconds - 0.4) {
    const kind = rnd(); let set;
    if (rnd() < 0.12) prev = prev;                                                 // same key again
    else prev = rnd() < 0.35 ? rnd.int(lo, hi) : Math.round(prev + rnd.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 12, -12]));
    prev = Math.max(lo, Math.min(hi, prev));
    if (poly < 0.45 || kind < 0.35) set = [prev];
    else if (kind < 0.7) set = [prev, prev + rnd.pick([3, 4, 5, 7, 8, 9, 12, 12, 1, 2, 6, 10, 11, 15, 16, 19, 24, -12, -17, -24])];
    else if (kind < 0.92) { const c = rnd.pick([[0, 4, 7], [0, 3, 7], [0, 3, 8], [0, 5, 9], [0, 4, 9], [0, 5, 8], [0, 4, 10], [0, 2, 7], [0, 7, 12], [-24, 0, 4], [-12, 0, 7]]); set = c.map(d => prev + d); }
    else set = [prev, prev + 4, prev + 7, prev - rnd.pick([12, 17, 20, 24])];
    set = [...new Set(set)].filter(m => m >= lo && m <= hi);
    const g = 10 ** (rnd.range(-14, 0) / 20), spread = rnd() < 0.6 ? 0.008 : 0.035;
    const step = rnd.pick([0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 0.9]) * rnd.range(0.9, 1.1);
    for (const midi of set) {
      const at = t + rnd() * spread;
      for (const o of notes) if (o.midi === midi && o.off > at - 0.02) o.off = at - 0.02;
      notes.push({ midi, at, off: at + (hold < 0.25 ? 3 : step * rnd.range(0.6, 1.3)), gain: g * 10 ** (rnd.range(-5, 5) / 20) });
    }
    t += step;
  }
  return notes;
}
