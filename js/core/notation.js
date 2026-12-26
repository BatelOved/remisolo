// Song text notation -> events. The single source of truth for songs, sheet music, playback and scoring.
//
// One hand is one string. Tokens are separated by spaces; | ends a bar.
//   C4q      note: letter, optional # or b or n, octave, length
//   [C4 E4 G4]h   chord
//   Rq       rest
// Lengths: w h q e s (whole, half, quarter, eighth, sixteenth). Add . for dotted, 3 for triplet (e3).
// Suffixes, in any order: ~ ties to the next same note; ^1 finger 1-5 (chords: ^135, low to high).
//   <treble> <bass>  the notes that follow are written in this clef (drawing only)
// Every bar must fill the time signature. The first bar may be short when the version has pickup (in beats).
// A beat is the lower number of the time signature: time [6,8] counts eighths.

const LENGTH = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 };            // in quarter notes
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const KEY_SIGNATURES = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, F: -1, Bb: -2, Eb: -3, Ab: -4, Am: 0, Em: 1, Bm: 2, 'F#m': 3, Dm: -1, Gm: -2, Cm: -3, Fm: -4 };

export function midiOf(name) {
  const m = /^([A-G])(#|b|n)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note "${name}"`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const NOTE = /^(?:([A-G](?:#|b|n)?\d)|\[([^\]]+)\]|(R))([whqes])(\.)?(3)?((?:~|\^\d+)*)$/;

/** Parses one hand. Returns { events, bars }. Times are in quarter notes from the start of bar 1. */
export function parseHand(text, hand, time = [4, 4], pickup = 0) {
  const barLen = time[0] * 4 / time[1], pick = pickup * 4 / time[1];
  const events = [];
  const tokens = text.match(/\[[^\]]*\]\S*|\S+/g) ?? [];
  let bar = 0, at = 0, barStart = 0, clef = null;              // null: the hand's usual clef
  const close = () => {
    const want = bar === 0 && pick ? pick : barLen, got = at - barStart;
    if (Math.abs(got - want) > 1e-6) throw new Error(`${hand} bar ${bar + 1}: ${got} quarter notes, expected ${want}`);
    bar++; barStart = at = barStart + want;
  };
  for (const tok of tokens) {
    if (tok === '|') { close(); continue; }
    if (tok === '<treble>' || tok === '<bass>') { clef = tok.slice(1, -1); continue; }
    const m = NOTE.exec(tok);
    if (!m) throw new Error(`${hand} bar ${bar + 1}: cannot read "${tok}"`);
    const names = m[1] ? [m[1]] : m[2] ? m[2].trim().split(/\s+/) : [];
    const dur = LENGTH[m[4]] * (m[5] ? 1.5 : 1) * (m[6] ? 2 / 3 : 1);
    const fingers = /\^(\d+)/.exec(m[7])?.[1].split('').map(Number) ?? [];
    events.push({
      id: `${hand}${events.length}`, hand, bar, start: at, dur, clef,
      names, midis: names.map(midiOf), rest: !names.length,
      length: m[4], dotted: !!m[5], triplet: !!m[6], tie: m[7].includes('~'), tiedFrom: false, fingers
    });
    at += dur;
  }
  if (at > barStart + 1e-6) close();
  // A tied-to event is drawn but not struck again.
  events.forEach((e, i) => {
    if (!e.tie) return;
    const next = events[i + 1];
    if (!next || next.rest || !next.midis.some(n => e.midis.includes(n))) throw new Error(`${hand} bar ${e.bar + 1}: tie leads nowhere`);
    next.tiedFrom = true;
  });
  return { events, bars: bar };
}

/** Parses a version of a song into everything the app needs. */
export function parseVersion(song, versionId) {
  const v = song.versions[versionId];
  if (!v) throw new Error(`${song.id}: no version ${versionId}`);
  const time = v.time ?? song.time, key = v.key ?? song.key;
  const hands = {};
  for (const h of ['R', 'L']) if (v[h]) hands[h] = parseHand(v[h], h, time, v.pickup ?? 0);
  const bars = Math.max(...Object.values(hands).map(h => h.bars));
  for (const [h, x] of Object.entries(hands)) if (x.bars !== bars) throw new Error(`${song.id}/${versionId}: hand ${h} has ${x.bars} bars, expected ${bars}`);
  const events = Object.values(hands).flatMap(h => h.events).sort((a, b) => a.start - b.start || (a.hand < b.hand ? 1 : -1));
  const barLen = time[0] * 4 / time[1], pick = (v.pickup ?? 0) * 4 / time[1];
  return {
    songId: song.id, versionId, title: song.title, time, key, tempo: v.tempo ?? song.tempo,
    hands: Object.keys(hands), bars, pickup: pick, barLen, length: pick ? pick + (bars - 1) * barLen : bars * barLen,
    events, notes: strikes(events), chords: v.chords ?? song.chords ?? null
  };
}

/** One entry per key press: ties are merged into the first press. */
export function strikes(events) {
  const out = [];
  for (const hand of ['R', 'L']) {
    const open = new Map();
    for (const e of events.filter(x => x.hand === hand)) {
      e.midis.forEach((midi, i) => {
        const held = e.tiedFrom && open.get(midi);
        if (held) { held.dur = e.start + e.dur - held.start; if (!e.tie) open.delete(midi); return; }
        const n = { id: `${e.id}.${i}`, eventId: e.id, hand, midi, name: e.names[i], finger: e.fingers[i] ?? null, bar: e.bar, start: e.start, dur: e.dur };
        out.push(n);
        if (e.tie) open.set(midi, n);
      });
    }
  }
  return out.sort((a, b) => a.start - b.start || a.midi - b.midi);
}

const SOLFEGE = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** Display name for a note name ("F#4") or midi number. style: 'solfege' (default) or 'letters'. */
export function label(note, style = 'solfege', octave = false) {
  const s = typeof note === 'number' ? SHARPS[note % 12] + (Math.floor(note / 12) - 1) : note;
  const [, l, acc = '', o] = /^([A-G])(#|b|n)?(-?\d)?$/.exec(s);
  return (style === 'letters' ? l : SOLFEGE[l]) + (acc === '#' ? '♯' : acc === 'b' ? '♭' : '') + (octave ? o : '');
}
