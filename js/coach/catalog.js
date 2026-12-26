// What the coach needs to know about the music: which notes each lesson and song uses, and how hard it is.
import { parseVersion } from '../core/notation.js';

export const pairKey = (midi, clef) => (clef === 'bass' || clef === 'b' ? 'b' : 't') + midi;
export const pairOf = key => ({ midi: Number(key.slice(1)), clef: key[0] === 'b' ? 'bass' : 'treble' });
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** The {C4} placeholder the app turns into Do or C. */
export const say = midi => `{${SHARPS[midi % 12]}${Math.floor(midi / 12) - 1}}`;
export const clefName = c => c === 'bass' || c === 'b' ? 'bass clef' : 'treble clef';

/** 'R' | 'L' | 'RL' from whatever way the caller names hands. */
export function handsKey(h) {
  const s = (Array.isArray(h) ? h.join('') : String(h ?? 'RL')).toUpperCase();
  if (s === 'RIGHT') return 'R';
  if (s === 'LEFT') return 'L';
  const r = s.includes('R'), l = s.includes('L');
  return r && l ? 'RL' : s === 'R' ? 'R' : s === 'L' ? 'L' : 'RL';
}
export const handsList = key => key === 'RL' ? ['R', 'L'] : [key];
const LETTERS = 'CDEFGAB';
const staffStep = name => LETTERS.indexOf(name[0]) + 7 * Number(/-?\d+$/.exec(name)[0]);

export function createCatalog(music = {}) {
  const songs = music.songs ?? [], lessons = music.lessons ?? [], units = music.units ?? [], warmups = music.warmups ?? [], ears = music.earExercises ?? [];
  const byId = list => new Map(list.map(x => [x.id, x]));
  const song = byId(songs), lesson = byId(lessons), warmup = byId(warmups), ear = byId(ears);
  const cache = new Map();
  /** Facts about one version, or null when the data cannot be read. */
  function version(s, versionId) {
    if (!s) return null;
    const key = `${s.id}/${versionId}`;
    if (cache.has(key)) return cache.get(key);
    let v = null;
    try {
      const p = parseVersion(s, versionId), ev = new Map(p.events.map(e => [e.id, e]));
      const count = new Map();
      for (const n of p.notes) count.set(n.eventId, (count.get(n.eventId) ?? 0) + 1);
      const rows = new Map(), prev = {};
      for (const n of p.notes) {
        const e = ev.get(n.eventId), chord = count.get(n.eventId) > 1, before = prev[n.hand];
        rows.set(n.id, {
          pair: pairKey(n.midi, n.hand === 'L' ? 'b' : 't'), hand: n.hand, bar: n.bar, chord,
          rhythm: e.tie || e.tiedFrom ? null : e.length + (e.dotted ? '.' : '') + (e.triplet ? '3' : ''),
          interval: !chord && before && !before.chord ? Math.min(8, Math.abs(staffStep(n.name) - staffStep(before.name)) + 1) : null
        });
        prev[n.hand] = { name: n.name, chord };
      }
      const both = new Set();
      for (const n of p.notes) if (n.hand === 'L' && p.notes.some(m => m.hand === 'R' && m.bar === n.bar)) both.add(n.bar);
      const pairs = hand => [...new Set(p.notes.filter(n => !hand || n.hand === hand).map(n => rows.get(n.id).pair))];
      const barsOf = hands => new Set(p.notes.filter(n => hands.includes(n.hand)).map(n => n.bar)).size;
      const order = s.versionOrder ?? Object.keys(s.versions);
      v = {
        songId: s.id, versionId, hands: p.hands, bars: p.bars, pickup: p.pickup, played: { RL: barsOf('RL'), R: barsOf('R'), L: barsOf('L') }, rows, both, pairs: { RL: pairs(), R: pairs('R'), L: pairs('L') },
        chords: [...rows.values()].some(r => r.chord), level: (s.level ?? 1) + Math.max(0, order.indexOf(versionId)), length: p.length, tempo: p.tempo
      };
    } catch { /* an unreadable song is left out of the plan */ }
    cache.set(key, v);
    return v;
  }
  const versionsOf = s => (s.versionOrder ?? Object.keys(s.versions)).map(id => version(s, id)).filter(Boolean);

  const lessonPairs = new Map();
  for (const l of lessons) {
    const out = new Set(), clefs = new Map();
    for (const st of l.steps ?? []) if (st.type === 'read') for (const m of st.notes ?? []) { out.add(pairKey(m, st.clef)); clefs.set(m, true); }
    for (const m of l.newNotes ?? []) if (!clefs.has(m)) out.add(pairKey(m, m < 60 ? 'bass' : 'treble'));
    lessonPairs.set(l.id, [...out]);
  }
  // Learning order: as the lessons teach them, then outwards along both staves.
  const later = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81].map(m => 't' + m);
  const lower = [60, 59, 57, 55, 53, 52, 50, 48, 47, 45, 43, 41, 40].map(m => 'b' + m);
  const order = [...new Set([...lessons.flatMap(l => lessonPairs.get(l.id)), ...later.flatMap((k, i) => [k, lower[i]])])];
  return { songs, lessons, units, warmups, ears, song, lesson, warmup, ear, version, versionsOf, lessonPairs, order };
}

/** Boils a judged performance down to what the coach remembers. 'unsure' is left out everywhere. */
export function digestOf(v, result, source) {
  const d = { n: {}, iv: {}, rh: {}, sk: {}, bars: [] };
  const add = (group, key, right) => { const t = d[group][key] ??= [0, 0]; t[right ? 0 : 1]++; };
  const sure = new Set(), seen = new Set();
  for (const p of result.perNote ?? []) {
    if (p.verdict === 'extra' || p.noteId == null) continue;
    seen.add(p.bar);
    if (p.verdict === 'unsure') continue;
    sure.add(p.bar);
    const r = v?.rows.get(p.noteId), ok = p.verdict === 'correct' || p.verdict === 'early' || p.verdict === 'late', missed = p.verdict === 'missed';
    const hand = p.hand ?? r?.hand;
    if (hand === 'R' || hand === 'L') add('sk', hand, ok);
    if (r?.chord) add('sk', 'chord', ok);
    if (v?.both.has(p.bar) && result.handsTogether) add('sk', 'together', ok);
    // The microphone can mistake an octave. That says nothing about reading, so it is not held against the learner.
    const octave = p.verdict === 'wrong' && source !== 'cable' && Number.isFinite(p.playedMidi) && p.playedMidi !== p.midi && (p.playedMidi - p.midi) % 12 === 0;
    if (!missed && !octave) {
      add('sk', 'pitch', ok);
      // Notes far outside a staff are played, but not drilled as reading.
      const home = r?.pair[0] === 'b' ? p.midi <= 64 : p.midi >= 55;
      if (r) { if (home) add('n', r.pair, ok); if (r.interval) add('iv', String(r.interval), ok); }
    }
    if (ok && result.timing != null) {
      add('sk', 'timing', p.verdict === 'correct');
      if (r?.rhythm) add('rh', r.rhythm, p.verdict === 'correct');
      if (p.verdict !== 'correct') add('sk', p.verdict, true);
    }
  }
  for (const b of result.perBar ?? []) if (Number.isFinite(b.score) && (!seen.has(b.bar) || sure.has(b.bar))) d.bars.push([b.bar, Math.round(b.score)]);
  return d;
}
