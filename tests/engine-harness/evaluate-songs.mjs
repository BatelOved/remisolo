// Plays whole songs through the detector and the judge, the way a careful beginner would, and counts unfair verdicts.
// node evaluate-songs.mjs <samples dir> [every nth version] [hand | band:<dB against the learner>]
import { loadPiano, makeRandom, render, damage as D, damageRandomly, rms } from './scene.js';
import { createDetector } from '../../js/engine/detector.js';
import { createJudge } from '../../js/engine/judge.js';
import { parseVersion } from '../../js/core/notation.js';
import { writeBand } from '../../js/audio/band.js';
import { makeKit } from '../../js/audio/kit.js';
import { songs } from '../../js/music/index.js';

const dir = process.argv[2], every = Number(process.argv[3] ?? 6), other = process.argv[4] === 'hand', bandDb = process.argv[4]?.startsWith('band') ? Number(process.argv[4].slice(5)) : null, R = 48000, SECONDS = 28, only = process.argv[5];
const held = ['fluid', 'nbro', 'egrand', 'sal15'].map(n => loadPiano(`${dir}/${n}`, R, 3)), app = loadPiano(`${dir}/sal10`, R, 3);
const bass = bandDb !== null && loadPiano(`${dir}/band-bass`, R, 3), strings = bandDb !== null && loadPiano(`${dir}/band-strings`, R, 3), kit = makeKit(R);
const versions = songs.flatMap(s => s.versionOrder.map(v => [s, v])).filter((_, i) => i % every === 0);
const sum = {};
for (const slips of [0, 0.12]) {
  const t = { notes: 0, correct: 0, wrong: 0, missed: 0, unsure: 0, extra: 0, slips: 0, slipsPassed: 0, heard: 0, songs: 0, stars3: 0 };
  for (const [k, [song, id]] of versions.entries()) {
    const rnd = makeRandom(700 + k), v = parseVersion(song, id), bpm = v.tempo * (song.level <= 2 ? 0.8 : 0.7), spq = 60 / bpm, t0 = 1;
    const both = v.hands.length > 1, mine = other && both ? ['R'] : v.hands, end = (SECONDS - 2) / spq;
    const notes = v.notes.filter(n => mine.includes(n.hand) && n.start < end), changed = new Set(), played = [], appNotes = other && both ? v.notes.filter(n => n.hand === 'L' && n.start < end) : [];
    if (other && !both) continue;
    let drift = 0;
    for (const n of notes) {
      drift = drift * 0.7 + rnd.normal() * 0.03; let midi = n.midi;
      if (rnd() < slips) { midi += rnd.pick([-2, -1, 1, 2, -12, 12]); if (midi < 36 || midi > 96 || notes.some(o => o.midi === midi && Math.abs(o.start - n.start) * spq < 0.6)) midi = n.midi; else changed.add(n.id); }
      const at = t0 + n.start * spq + drift + rnd() * 0.02; played.push({ midi, at, off: at + n.dur * spq * rnd.range(0.75, 1.02), gain: 10 ** (rnd.range(-3, 3) / 20) });
    }
    const secs = Math.min(SECONDS, Math.max(...played.map(p => p.at)) + 1.6);
    let x = render(rnd.pick(held), played, secs, R, { chorus: 5, cents: rnd.normal() * 4 });
    if (appNotes.length) { const y = render(app, appNotes.map(n => ({ midi: n.midi, at: t0 + n.start * spq + 0.02, off: t0 + (n.start + n.dur) * spq, gain: 0.5 })), secs, R); x = x.map((a, i) => a + y[i]); }
    let sounds = appNotes.map(n => ({ midi: n.midi, q: n.start, dur: n.dur }));
    if (bandDb !== null) {
      const ev = writeBand(v).filter(e => e.q < end), y = new Float32Array(x.length), one = (list, src) => render(src, list.map(e => ({ midi: e.midi, at: t0 + e.q * spq + 0.02, off: t0 + (e.q + e.dur) * spq, gain: e.g })), secs, R);
      const parts = [one(ev.filter(e => e.part === 'bass').map(e => ({ ...e, g: 0.33 })), bass), one(ev.filter(e => e.part === 'strings').map(e => ({ ...e, g: 0.11 })), strings), one(ev.filter(e => e.part === 'pluck').map(e => ({ ...e, g: 0.12 })), app)];
      for (const q of parts) for (let i = 0; i < y.length; i++) y[i] += q[i];
      for (const e of ev) if (kit[e.part]) { const s = Math.round((t0 + e.q * spq + 0.02) * R), b = kit[e.part]; for (let i = 0; i < b.length && s + i < y.length; i++) y[s + i] += b[i] * 0.1 * e.velocity / 64; }
      const g = rms(x) / (rms(y) + 1e-9) * 10 ** (bandDb / 20); x = x.map((a, i) => a + y[i] * g); sounds = ev.filter(e => e.midi && e.part !== 'strings');
    }
    x = D.smallSpeaker(x, R, rnd, { hp: rnd.range(120, 300) }); x = D.room(x, R, rnd, { rt: rnd.range(0.25, 0.6), wet: rnd.range(0.2, 0.6) }); x = D.noise(x, R, rnd, { snr: rnd.range(18, 32) }); const g = 0.03 / rms(x); x = x.map(a => a * g);
    const d = createDetector({ sampleRate: R }), j = createJudge({ notes, tempo: bpm, source: 'mic' }), q = s => (s - t0) / spq; let last = '';
    for (let i = 0; i < x.length; i += 1024) {
      const now = i / R; if (sounds.length) d.setPlaying([...new Set(sounds.filter(n => q(now) >= n.q - 0.05 && now < t0 + n.q * spq + 0.22).map(n => n.midi))]);
      const due = j.expected(q(now)).map(n => n.midi), key = due.join(); if (key !== last) { last = key; d.setExpected(due); }
      for (const e of d.push(x.subarray(i, i + 1024))) if (e.type === 'on') for (const r of j.noteOn({ midi: e.midi, time: e.time * 1000, confidence: e.confidence, source: 'mic' }, q(e.time))) if (r.verdict === 'extra') t.extra++;
      j.advance(q(now));
    }
    j.advance(1e9); const r = j.result();
    for (const n of r.perNote) { if (changed.has(n.noteId)) { t.slips++; if (['correct', 'early', 'late'].includes(n.verdict)) t.slipsPassed++; } else { t.notes++; t[['early', 'late'].includes(n.verdict) ? 'correct' : n.verdict]++; } }
    t.songs++; t.heard += r.heard; if (r.stars === 3) t.stars3++;
    if (only) console.log(slips, song.id, id, r.score, r.heard, r.stars, r.perNote.filter(n => n.verdict !== 'correct').map(n => `${n.midi}${n.verdict}${n.playedMidi ?? ''}`).join(' ').slice(0, 160));
  }
  const p = a => (100 * a / t.notes).toFixed(1) + '%';
  console.log(`${slips ? 'With slips' : 'Played right'}${other ? ', app plays the left hand' : ''}${bandDb !== null ? `, band at ${bandDb} dB` : ''}: ${t.songs} songs, ${t.notes} right notes: accepted ${p(t.correct)}, called wrong ${p(t.wrong)}, missed ${p(t.missed)}, unsure ${p(t.unsure)}; stray notes ${p(t.extra)}; average heard ${(t.heard / t.songs).toFixed(0)}; three stars ${t.stars3}` + (slips ? `; ${t.slips} slips, accepted as right ${t.slipsPassed} (${(100 * t.slipsPassed / t.slips).toFixed(1)}%)` : ''));
}
