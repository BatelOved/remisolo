// A small music fixture, a movable clock and pretend learners. Used by the coach tests.
import { createCoach, memoryStore } from '../js/coach/index.js';
import { parseVersion } from '../js/core/notation.js';
import { seeded } from '../js/coach/time.js';

export const MIN = 60000, DAY = 86400000;
const song = (id, level, title, versions) => ({ id, title, composer: 'Traditional', origin: '', level, key: 'C', time: [4, 4], tempo: 90, tags: [], blurb: '', versions, versionOrder: Object.keys(versions), chords: 'C' });
const lesson = (id, unit, title, goal, newNotes, steps) => ({ id, unit, title, goal, newNotes, steps });
const read = (notes, clef) => ({ type: 'read', notes, count: 8, clef });
export const music = {
  songs: [
    song('three', 1, 'Three Little Notes', { easy: { R: 'E4q D4q C4h | E4q D4q C4h | C4q C4q D4q D4q | E4q D4q C4h' } }),
    song('steps', 1, 'Five Steps', { easy: { R: 'C4q D4q E4q F4q | G4h G4h | G4q F4q E4q D4q | C4w' } }),
    song('joy', 2, 'Ode to Joy', { easy: { R: 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h' }, medium: { R: 'E4q E4q F4q G4q | G4q F4q E4q D4q | C4q C4q D4q E4q | E4q. D4e D4h', L: 'C3w | G3w | C3w | G3h G3h' } }),
    song('left', 2, 'Left Hand Walk', { easy: { L: 'C3q D3q E3q F3q | G3h E3h | F3q E3q D3q E3q | C3w' } }),
    song('both', 3, 'Together', { easy: { R: 'C4q E4q G4q E4q | F4h D4h | E4q G4q F4q D4q | C4w', L: 'C3h E3h | F3h G3h | C3h G3h | C3w' } }),
    song('chords', 4, 'Chord Song', { easy: { R: 'G4q A4q B4q C5q | C5h G4h | A4q G4q F4q D4q | C4w', L: '[C3 E3 G3]w | [F3 A3]w | [G3 B3]w | [C3 E3 G3]w' } }),
    song('runs', 5, 'Runs', { easy: { R: 'C4e D4e E4e F4e G4e A4e B4e C5e | D5h B4h | C5e B4e A4e G4e F4e E4e D4e B3e | C4w', L: 'C3h G3h | G3w | F3h G3h | C3w' } })
  ],
  lessons: [
    lesson('l1', 'u1', 'Find middle {C4}', 'find {C4}, {D4} and {E4}', [60, 62, 64], [read([60, 62, 64], 'treble')]),
    lesson('l2', 'u1', 'Five fingers', 'add {F4} and {G4}', [65, 67], [read([64, 65, 67], 'treble')]),
    lesson('l3', 'u1', 'Long and short', 'play quarter and half notes evenly', [], [{ type: 'rhythm', pattern: 'q q h |', tempo: 80 }]),
    lesson('l4', 'u2', 'The left hand', 'meet the bass clef', [48, 50, 52], [read([48, 50, 52], 'bass')]),
    lesson('l5', 'u2', 'The left hand grows', 'add {F3} and {G3}', [53, 55], [read([52, 53, 55], 'bass')]),
    lesson('l6', 'u2', 'Hands take turns', 'move between the hands', [], []),
    lesson('l7', 'u3', 'Higher up', 'read {A4}, {B4} and {C5}', [69, 71, 72], [read([69, 71, 72], 'treble')]),
    lesson('l8', 'u3', 'First chords', 'press three keys together', [57, 59], [read([57, 59], 'bass')]),
    lesson('l9', 'u3', 'Both hands', 'play with both hands', [], []),
    lesson('l10', 'u3', 'Running notes', 'play eighth notes', [74], [read([74], 'treble')])
  ],
  units: [{ id: 'u1', title: 'Start', summary: '', lessonIds: ['l1', 'l2', 'l3'] }, { id: 'u2', title: 'Left', summary: '', lessonIds: ['l4', 'l5', 'l6'] }, { id: 'u3', title: 'Both', summary: '', lessonIds: ['l7', 'l8', 'l9', 'l10'] }],
  warmups: [
    { ...song('w1', 1, 'Five-finger walk', { easy: { R: 'C4q D4q E4q F4q | G4q F4q E4q D4q | C4w' } }), why: 'Wakes up every finger.' },
    { ...song('w2', 1, 'Left-hand walk', { easy: { L: 'C3q D3q E3q F3q | G3q F3q E3q D3q | C3w' } }), why: 'Wakes up the left hand.' },
    { ...song('w3', 3, 'Both together', { easy: { R: 'C4q D4q E4q F4q | G4w', L: 'C3q D3q E3q F3q | G3w' } }), why: 'Hands move as one.' }
  ],
  earExercises: [1, 1, 1, 2, 2, 3].map((level, i) => ({ id: `ear${i + 1}`, level, kind: ['same-note', 'higher-lower', 'melody'][i % 3], prompt: 'Listen', notes: 'C4q D4q' }))
};

export const clockAt = iso => { let t = +new Date(iso); return { now: () => new Date(t), add(ms) { t += ms; }, set(x) { t = +new Date(x); }, get t() { return t; } }; };
export const newCoach = async (clock, store = memoryStore(), m = music) => createCoach({ music: m, now: clock.now, store });
/** Continuous practice with a touch every few seconds. */
export function practise(coach, clock, minutes, kind = 'song', meta = {}, step = 10000) {
  const s = coach.activity.start(kind, meta);
  for (let ms = 0; ms < minutes * MIN; ms += step) { clock.add(step); s.touch(); }
  return s.end();
}

/** A judged performance, as the listening part would report it. chance(note) -> chance that the note is right. */
export function perform(m, songId, versionId, { chance, onTime = 0.9, rnd, hands = 'RL', loop }) {
  const s = [...m.songs, ...m.warmups].find(x => x.id === songId), all = parseVersion(s, versionId).notes;
  const notes = all.filter(n => hands.includes(n.hand) && (!loop || n.bar >= loop.from && n.bar <= loop.to)), bars = new Map();
  const perNote = notes.map(n => {
    const right = rnd() < chance(n), timed = rnd() < onTime, verdict = right ? timed ? 'correct' : rnd() < 0.7 ? 'late' : 'early' : rnd() < 0.5 ? 'wrong' : 'missed';
    const b = bars.get(n.bar) ?? [0, 0]; b[0] += right ? timed ? 1 : 0.8 : 0; b[1]++; bars.set(n.bar, b);
    return { noteId: n.id, midi: n.midi, bar: n.bar, hand: n.hand, verdict, deltaMs: 0, playedMidi: right ? n.midi : verdict === 'wrong' ? n.midi + 2 : null };
  });
  const share = f => 100 * perNote.filter(f).length / Math.max(1, perNote.length), good = p => ['correct', 'early', 'late'].includes(p.verdict);
  const pitch = share(good), timing = 100 * perNote.filter(p => p.verdict === 'correct').length / Math.max(1, perNote.filter(good).length), score = 0.7 * pitch + 0.3 * timing;
  return { score, pitch, timing, heard: 100, stars: score >= 90 ? 3 : score >= 75 ? 2 : score >= 55 ? 1 : 0, perNote, perBar: [...bars].map(([bar, [a, b]]) => ({ bar, score: Math.round(100 * a / b) })), weakBars: [] };
}

/** Does the plan like a learner whose memory of each note grows with practice and fades with time. */
export function learner(m, { base = 0.62, gain = 0.06, bass = 0, perfect = false, forgets = 40, seed = 'x' } = {}) {
  const rnd = seeded(seed), mind = new Map();
  const chance = (midi, clef, t) => {
    if (perfect) return 1;
    const x = mind.get(clef + midi) ?? { k: 0, t };
    return Math.min(0.97, Math.max(0.15, base + (clef === 'bass' ? bass : 0) + gain * x.k * Math.exp(-(t - x.t) / DAY / forgets)));
  };
  const learn = (midi, clef, t) => { const x = mind.get(clef + midi) ?? { k: 0, t }; mind.set(clef + midi, { k: Math.min(8, x.k * Math.exp(-(t - x.t) / DAY / forgets) + 0.25), t }); };
  return {
    chance,
    do(coach, clock, item) {
      const t = clock.t, { target } = item;
      const s = coach.activity.start(item.kind, { ...target, planId: item.id });
      for (let ms = 0; ms < item.minutes * MIN + 20000; ms += 20000) { clock.add(20000); s.touch(); }
      s.end();
      const byNote = n => chance(n.midi, n.hand === 'L' ? 'bass' : 'treble', t);
      const base_ = { planId: item.id };
      if (item.kind === 'notes') {
        const items = coach.pickNotes(target).map(n => { const correct = rnd() < chance(n.midi, n.clef, t); learn(n.midi, n.clef, t); return { ...n, correct, ms: perfect ? 1500 : 5200 - 3000 * chance(n.midi, n.clef, t) }; });
        coach.record({ ...base_, type: 'notes', items });
      } else if (item.kind === 'lesson') coach.record({ ...base_, type: 'lesson', lessonId: target.lessonId, completed: true });
      else if (item.kind === 'song' || item.kind === 'warmup') {
        const id = target.songId ?? target.warmupId, hands = target.hands.join('');
        if (target.loop) coach.record({ ...base_, type: 'song', ...target, result: perform(m, id, target.versionId, { chance: byNote, rnd, hands, loop: target.loop, onTime: perfect ? 1 : 0.85 }) });
        const result = perform(m, id, target.versionId, { chance: byNote, rnd, hands, onTime: perfect ? 1 : 0.85 });
        for (const n of result.perNote) learn(n.midi, n.hand === 'L' ? 'bass' : 'treble', t);
        coach.record({ ...base_, type: item.kind, ...target, loop: undefined, result });
      } else if (item.kind === 'ear') coach.record({ ...base_, type: 'ear', ...target, correct: rnd() < 0.8 });
      else if (item.kind === 'reading-test') {
        const test = coach.readingTest(); let q;
        while ((q = test.next())) { clock.add(4000); test.answer({ correct: rnd() < chance(q.midi, q.clef, t) - (coach.insights().noteMastery[q.midi] ? 0 : 0.6), ms: 3500 }); }
        test.finish();
      } else coach.record({ ...base_, type: 'free' });
    }
  };
}
