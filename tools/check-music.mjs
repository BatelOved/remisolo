// Checks every song, warm-up, lesson and ear exercise. Run: node tools/check-music.mjs [--list] [--song id]
import { readFileSync } from 'node:fs';
import { parseVersion, parseHand, midiOf } from '../js/core/notation.js';
import { chooseFingers, reach, chordBars, chordTones, LEFT_CHORDS } from '../js/music/source/build.js';
import { make } from '../js/music/source/make.mjs';

const PICTURES = new Set(['posture', 'hand-right', 'hand-left', 'keyboard', 'staff', 'fingers', 'grand-staff', 'rhythm']);
const LOW = 36, HIGH = 96;
const NAME = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = m => NAME[m % 12] + (Math.floor(m / 12) - 1);

const letterStep = n => 'CDEFGAB'.indexOf(n[0]) + 7 * Number(n.at(-1));
const reachesOn = (strikes, i, f, dir) => {              // can the hand stay where finger f puts it until the next rest?
  for (let k = i; k < strikes.length; k++) {
    if (k > i && strikes[k].start - strikes[k - 1].start - strikes[k - 1].dur >= 0.45) break;
    if (strikes[k].names.some(n => { const g = f + dir * (letterStep(n) - letterStep(strikes[i].names[0])); return g < 1 || g > 5; })) return false;
  }
  return true;
};
/** Finger changes nobody needs: on a repeated chord, on a repeated note without a rest or a move, or a left-hand chord that keeps changing shape. */
export function fingerFaults(events, hand, { chosen = chooseFingers(events, hand), level = 1 } = {}) {
  const faults = [], strikes = events.filter(e => !e.rest && !e.tiedFrom), dir = hand === 'R' ? 1 : -1, shapes = new Map();
  strikes.forEach((e, i) => {
    const p = strikes[i - 1], fs = String(chosen.get(e.id)), names = e.names.join(' ');
    if (p && p.names.join(' ') === names && e.start - p.start - p.dur < 0.45) {
      const before = String(chosen.get(p.id));
      if (before !== fs && (e.names.length > 1 || level <= 2 || reachesOn(strikes, i, Number(before), dir))) faults.push(`${hand} bar ${e.bar + 1}: ${names} is repeated but changes from finger ${before} to ${fs}`);
    }
    if (hand === 'L' && e.names.length > 1) {
      const want = String(LEFT_CHORDS[names] ?? shapes.get(names) ?? fs);
      if (want !== fs) faults.push(`L bar ${e.bar + 1}: chord ${names} has fingers ${fs}, elsewhere ${want}`);
      shapes.set(names, want);
    }
  });
  return faults;
}

/** The rhythm symbol of an event, as lessons teach it: q, h., e3, Rq ... */
export const rhythmOf = e => (e.rest ? 'R' : '') + e.length + (e.dotted ? '.' : '') + (e.triplet ? '3' : '');

function checkVersion(song, id, kind) {
  const errors = [], notes = [];
  let v;
  try { v = parseVersion(song, id); } catch (err) { return { errors: [err.message], notes }; }
  const src = song.versions[id], level = src.level ?? song.level, at = `bar`;
  for (const n of v.notes) if (n.midi < LOW || n.midi > HIGH) errors.push(`${at} ${n.bar + 1}: ${n.name} is outside the keyboard`);
  // hands: what each hand holds at each moment
  const R = v.notes.filter(n => n.hand === 'R'), L = v.notes.filter(n => n.hand === 'L');
  for (const r of R) for (const l of L) if (l.start < r.start + r.dur - 1e-6 && r.start < l.start + l.dur - 1e-6) {
    if (l.midi === r.midi) errors.push(`${at} ${r.bar + 1}: both hands on ${r.name}`);
    else if (l.midi > r.midi) errors.push(`${at} ${r.bar + 1}: hands cross (${l.name} above ${r.name})`);
  }
  for (const h of v.hands) {
    const ev = v.events.filter(e => e.hand === h), dir = h === 'R' ? 1 : -1;
    const strikes = ev.filter(e => !e.rest && !e.tiedFrom), chosen = chooseFingers(ev, h);
    if (!strikes.length) errors.push(`${h}: nothing to play`);
    errors.push(...fingerFaults(ev, h, { chosen, level }));
    let clef = h === 'R' ? 'treble' : 'bass';               // a clef change must change something and suit the notes after it
    for (const e of ev) {
      const next = e.clef ?? clef;
      if (e.clef && (next !== clef) && !e.rest && e.midis.some(m => next === 'treble' ? m < 55 : m > 64)) errors.push(`${h} bar ${e.bar + 1}: ${e.names} is far outside the new ${next} clef`);
      clef = next;
    }
    if (ev.length && src[h].match(/<(treble|bass)>/g)?.some((t, i, a) => t === (a[i - 1] ?? (h === 'R' ? '<treble>' : '<bass>')))) errors.push(`${h}: a clef is written twice in a row`);
    if (h === 'L') for (const e of strikes) if (Math.min(...e.midis) >= 74 && e.clef !== 'treble') errors.push(`L bar ${e.bar + 1}: ${e.names} needs the treble clef`);
    let prev = null;
    for (const e of strikes) {
      const span = Math.max(...e.midis) - Math.min(...e.midis);
      if (span > 12) errors.push(`${h} bar ${e.bar + 1}: spans ${span} semitones`);
      if (new Set(e.midis).size !== e.midis.length || e.midis.some((m, i) => i && m < e.midis[i - 1])) errors.push(`${h} bar ${e.bar + 1}: chord is not written low to high`);
      if (e.fingers.length && e.fingers.length !== e.midis.length) errors.push(`${h} bar ${e.bar + 1}: ${e.midis.length} notes, ${e.fingers.length} fingers`);
      if (level <= 2 && !e.fingers.length) errors.push(`${h} bar ${e.bar + 1}: no finger on ${e.names}`);
      const fs = chosen.get(e.id);
      for (let i = 1; i < fs.length; i++) {
        if ((fs[i] - fs[i - 1]) * dir <= 0) errors.push(`${h} bar ${e.bar + 1}: finger order ${fs} on ${e.names}`);
        else if (e.midis[i] - e.midis[i - 1] > reach(fs[i], fs[i - 1])[2]) errors.push(`${h} bar ${e.bar + 1}: fingers ${fs} cannot reach ${e.names}`);
      }
      if (prev && fs.length === 1 && prev.fs.length === 1) {
        const d = (e.midis[0] - prev.e.midis[0]) * dir, f = fs[0], g = prev.fs[0], secs = (e.start - prev.e.start) * 60 / v.tempo;
        const held = e.start - prev.e.start - prev.e.dur < 0.2;
        if (held && d && f === g && secs < 0.3) errors.push(`${h} bar ${e.bar + 1}: finger ${f} jumps from ${prev.e.names} to ${e.names} in ${secs.toFixed(2)} s`);
        else if (held && d && f !== g && secs < 0.36) {
          const natural = (f > g) === (d > 0), a = Math.abs(d);
          if (natural ? a > (Math.min(f, g) === 1 && Math.max(f, g) === 2 && a === 12 && secs > 0.2 ? 12 : Math.max(f, g) === 5 && Math.min(f, g) <= 2 ? 12 : reach(f, g)[2]) : !(Math.min(f, g) === 1 && a <= 5 && (f === 1 ? d > 0 : d < 0))) errors.push(`${h} bar ${e.bar + 1}: awkward ${g}-${f} from ${prev.e.names} to ${e.names} in ${secs.toFixed(2)} s`);
        }
      }
      prev = { e, fs };
    }
  }
  if (kind === 'song' || v.chords) {
    if (!v.chords) errors.push('no chords for the backing band');
    else {
      const bars = chordBars(v.chords, v.barLen, v.pickup);
      if (bars.length !== v.bars) errors.push(`chords have ${bars.length} bars, music has ${v.bars}`);
      else try {
        const all = bars.flat();
        let fit = 0, total = 0; const bad = [];
        for (const n of v.notes) {
          const c = all.findLast(x => x.at <= n.start + 1e-6), tones = chordTones(c.name);
          if (!tones.length) continue;
          const w = Math.min(n.dur, c.at + c.dur - n.start); total += w;
          if (tones.includes(n.midi % 12)) fit += w;
          else if (n.dur >= 2 || (n.hand === 'L' && n.start === c.at)) bad.push(`${n.bar + 1}:${n.name}/${c.name}`);
        }
        const share = Math.round(100 * fit / total);
        notes.push(`${share}% of the notes belong to their chord`);
        if (share < 62) errors.push(`only ${share}% of the notes fit the chords`);
        if (bad.length) notes.push(`long or bass notes outside the chord: ${bad.join(' ')}`);
      } catch (err) { errors.push(err.message); }
    }
  }
  const lo = Math.min(...v.notes.map(n => n.midi)), hi = Math.max(...v.notes.map(n => n.midi));
  const secs = Math.round(v.length * 60 / v.tempo);
  return { v, errors, notes, summary: `${v.hands.join('+')} ${v.bars} bars, ${v.notes.length} notes, ${noteName(lo)}-${noteName(hi)}, ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` };
}

function checkPiece(p, kind) {
  const errors = [];
  for (const k of ['id', 'title', 'level', 'key', 'time', 'tempo']) if (p[k] == null) errors.push(`missing ${k}`);
  if (!(p.level >= 1 && p.level <= 6)) errors.push('level must be 1-6');
  if (kind === 'song') for (const k of ['composer', 'origin', 'blurb', 'tags', 'chords']) if (!p[k]?.length) errors.push(`missing ${k}`);
  if (kind === 'warmup' && !p.why) errors.push('missing why');
  if (String(p.versionOrder) !== String(Object.keys(p.versions))) errors.push('versionOrder does not match versions');
  let last = 0;
  for (const id of p.versionOrder) { const l = p.versions[id].level ?? p.level; if (l < last) errors.push(`${id} is easier than the version before it`); last = l; }
  return errors;
}

const BRITISH = /\b(\w*colour\w*|\w*favourit\w*|neighbour\w*|practis\w*|licence|grey|centre\w*|cosy|metre|humour|honour\w*|harbour|travell\w*|theatre|(?:real|recogn|organ|emphas|memor|harmon|symbol)is(?:e[sd]?|ing)|learnt|programme|towards|afterwards|cor anglais|crotchets?|quavers?|semibreves?|minims?)\b/i;
const texts = o => typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(texts) : o && typeof o === 'object' ? Object.values(o).flatMap(texts) : [];
function checkText(t) {
  const errors = [];
  for (const m of t.matchAll(/\{([^}]*)\}/g)) if (!/^[A-G][#b]?\d?$/.test(m[1])) errors.push(`bad placeholder {${m[1]}}`);
  if (/[{}]/.test(t.replace(/\{[^}]*\}/g, ''))) errors.push(`stray brace in "${t}"`);
  const bare = t.replace(/\{[^}]*\}/g, '');
  if (/(?<!\p{L})(Do|Re|Mi|Fa|Sol|Si|[B-H])(?!\p{L})/u.test(bare)) errors.push(`note name should be a placeholder: "${t}"`);
  if (/\u2014|--/.test(t)) errors.push(`dash in "${t}"`);
  if (BRITISH.test(t)) errors.push(`British spelling "${BRITISH.exec(t)[0]}" in "${t}"`);
  return errors;
}

export function checkLessons({ lessons, units, songs }) {
  const errors = [], lines = [], known = new Set(), rhythms = new Set(), byId = new Map(songs.map(s => [s.id, s]));
  const listed = units.flatMap(u => u.lessonIds);
  if (String(listed) !== String(lessons.map(l => l.id))) errors.push('units and lessons are not in the same order');
  const played = new Map(), usedIn = [];     // songs already met; keys used by each lesson's songs
  for (const [li, l] of lessons.entries()) {
    const err = m => errors.push(`${l.id}: ${m}`);
    if (!units.some(u => u.id === l.unit && u.lessonIds.includes(l.id))) err('unit is wrong');
    if (l.steps.length < 2 || l.steps.length > 6) err(`${l.steps.length} steps`);
    for (const m of l.newNotes) { if (known.has(m)) err(`${noteName(m)} was already taught`); known.add(m); }
    for (const r of l.newRhythms ?? []) { if (rhythms.has(r)) err(`${r} was already taught`); rhythms.add(r); }
    for (const t of [l.title, l.goal, l.done, ...l.steps.flatMap(s => [s.title, s.text]).filter(Boolean)]) checkText(t).forEach(err);
    if (!/^You \w+.*\.$/.test(l.done ?? '')) err('needs a done line such as "You played ..."');
    if (li && !l.steps.some(s => s.type === 'song') && !lessons[li - 1].steps.some(s => s.type === 'song')) err('no song here nor in the lesson before');
    usedIn[li] = new Set();
    let seconds = 0, phraseTempo = null;
    const need = (events, where) => {
      const n = new Set(), r = new Set();
      for (const e of events) { e.midis.forEach(m => known.has(m) || n.add(noteName(m))); rhythms.has(rhythmOf(e)) || r.add(rhythmOf(e)); if (e.tie && !rhythms.has('tie')) r.add('tie'); if (e.midis.length > 1 && !rhythms.has('chord')) r.add('chord'); }
      if (n.size) err(`${where} uses notes not taught yet: ${[...n].join(' ')}`);
      if (r.size) err(`${where} uses rhythms not taught yet: ${[...r].join(' ')}`);
    };
    const meter = (time, where) => { const k = time.join('/'); if (!rhythms.has(k)) err(`${where} uses ${k} before it is taught`); };
    for (const [i, s] of l.steps.entries()) {
      const where = `step ${i + 1} (${s.type})`;
      if (s.type === 'explain') { seconds += 25 + s.text.length / 14; if (!s.title || !s.text) err(`${where} needs title and text`); if (s.picture && !PICTURES.has(s.picture)) err(`${where}: unknown picture ${s.picture}`); if (s.text.length > 420) err(`${where}: text is long (${s.text.length})`); for (const m of s.highlight ?? []) if (m < LOW || m > HIGH) err(`${where}: highlight outside keyboard`); }
      else if (s.type === 'tip') { seconds += 15; if (!s.text) err(`${where} needs text`); }
      else if (s.type === 'find' || s.type === 'read') { seconds += s.count * 5; for (const m of s.notes) if (!known.has(m)) err(`${where}: ${noteName(m)} not taught yet`); if (!s.count || !s.notes.length) err(`${where} is empty`); if (s.type === 'read') { if (!['treble', 'bass'].includes(s.clef)) err(`${where}: clef`); for (const m of s.notes) if (s.clef === 'treble' ? m < 55 : m > 64) err(`${where}: ${noteName(m)} is far outside the ${s.clef} clef`); } }
      else if (s.type === 'rhythm') {
        const time = s.time ?? [4, 4];
        try { const p = parseHand(s.pattern.split(/\s+/).map(t => /^[whqes]/.test(t) ? 'C4' + t : t).join(' '), 'R', time); need(p.events.map(e => ({ ...e, midis: [] })), where); seconds += 3 * p.bars * time[0] * 4 / time[1] * 60 / s.tempo; meter(time, where); } catch (x) { err(`${where}: ${x.message}`); }
      } else if (s.type === 'play') {
        try {
          const p = parseVersion({ id: l.id, title: s.title, key: 'C', time: s.time, tempo: s.tempo, versions: { x: s.phrase } }, 'x');
          phraseTempo = Math.min(phraseTempo ?? Infinity, s.tempo);
          need(p.events, where); meter(s.time, where); seconds += 25 + 3 * p.length * 60 / s.tempo;
          const c = checkVersion({ id: l.id, title: s.title, key: 'C', level: 1, time: s.time, tempo: s.tempo, versions: { x: s.phrase } }, 'x', 'phrase'); c.errors.forEach(e => err(`${where}: ${e}`));
        } catch (x) { err(`${where}: ${x.message}`); }
      } else if (s.type === 'song') {
        const song = byId.get(s.songId);
        if (!song?.versions[s.versionId]) { err(`${where}: no song ${s.songId}/${s.versionId}`); continue; }
        const key = `${s.songId}/${s.versionId}`, pct = s.tempoPct ?? 100, tempo = parseVersion(song, s.versionId).tempo;
        if (s.tempoPct != null && !(pct >= 40 && pct <= 100 && pct % 5 === 0)) err(`${where}: tempoPct ${s.tempoPct}`);
        if (s.review && !(played.get(key) < li)) err(`${where}: ${key} is marked as an old song but was not played in an earlier lesson`);
        if (!played.has(key) && phraseTempo && phraseTempo < 0.75 * tempo && pct > 80) err(`${where}: ${key} is new at ${tempo} but its phrases were at ${phraseTempo}; add tempoPct`);
        if (!played.has(key)) played.set(key, li);
        parseVersion(song, s.versionId).notes.forEach(n => usedIn[li].add(n.midi));
        const p = parseVersion(song, s.versionId); need(p.events, `${where} ${s.songId}/${s.versionId}`); meter(p.time, where);
        if (p.pickup && !rhythms.has('pickup')) err(`${where}: starts before the first bar, not taught yet`);
        seconds += Math.min(150, 20 + 2 * p.length * 60 / p.tempo);
      } else err(`${where}: unknown type`);
    }
    const min = seconds / 60;
    if (min < 2.4 || min > 8.5) err(`takes about ${min.toFixed(1)} minutes`);
    lines.push(`  ${l.id.padEnd(5)} ${l.title.padEnd(34)} ${min.toFixed(1)} min  ${l.steps.map(s => s.type + (s.songId ? `:${s.songId}/${s.versionId}` : '')).join(', ')}`);
  }
  // A promised key must soon be needed in a real song, and every unit brings back an old one.
  lessons.forEach((l, i) => { for (const m of l.newNotes) if (![i, i + 1, i + 2, i + 3].some(k => usedIn[k]?.has(m))) errors.push(`${l.id}: ${noteName(m)} is taught but no song uses it by three lessons later`); });
  for (const u of units) if (!lessons.some(l => l.unit === u.id && l.steps.some(s => s.review))) errors.push(`unit ${u.id} never plays an old song`);
  return { errors, lines, known, rhythms };
}

function checkEar(list) {
  const errors = [];
  for (const x of list) {
    const err = m => errors.push(`${x.id}: ${m}`);
    if (!['same-note', 'higher-lower', 'melody'].includes(x.kind)) err(`kind ${x.kind}`);
    if (!x.prompt) err('no prompt'); else checkText(x.prompt).forEach(err);
    if (!(x.level >= 1 && x.level <= 6)) err('level');
    try {
      const ev = parseHand(x.notes, 'R', [400, 4]).events.filter(Boolean);
      if (ev.some(e => e.midis.some(m => m < 48 || m > 84))) err('outside the comfortable range');
      if (x.kind === 'higher-lower' && ev.length !== 2) err('needs two notes');
      if (x.kind === 'melody' && ev.length < 2) err('too short');
    } catch (e) { if (!/quarter notes, expected/.test(e.message)) err(e.message); }
  }
  return errors;
}

/** Runs every check. Returns { errors, report }. */
export async function check({ only } = {}) {
  const { songs, lessons, units, warmups, earExercises } = await import('../js/music/index.js');
  const errors = [], report = [], stats = {};
  for (const [file, text] of Object.entries(make())) if (readFileSync(new URL(`../js/music/${file}`, import.meta.url), 'utf8') !== text) errors.push(`js/music/${file} is out of date: run node js/music/source/make.mjs`);
  const ids = new Set(); for (const x of [...songs, ...warmups, ...earExercises, ...lessons, ...units]) { if (ids.has(x.id)) errors.push(`id ${x.id} is used twice`); ids.add(x.id); }
  for (const [kind, list] of [['song', songs], ['warmup', warmups]]) {
    report.push(`\n${kind.toUpperCase()}S (${list.length})`);
    for (const p of list) {
      if (only && p.id !== only) continue;
      checkPiece(p, kind).forEach(e => errors.push(`${p.id}: ${e}`));
      report.push(`  ${p.id} [level ${p.level}, ${p.key}, ${p.time.join('/')}, ${p.tempo}]`);
      for (const id of p.versionOrder) {
        const r = checkVersion(p, id, kind);
        report.push(`     ${id.padEnd(7)} L${p.versions[id].level ?? p.level}  ${r.summary ?? ''}${r.notes.length ? '; ' + r.notes.join('; ') : ''}`);
        r.errors.forEach(e => errors.push(`${p.id}/${id} ${e}`));
      }
    }
  }
  const l = checkLessons({ lessons, units, songs });
  errors.push(...l.errors); report.push(`\nLESSONS (${lessons.length} in ${units.length} units)`, ...l.lines);
  errors.push(...checkEar(earExercises)); report.push(`\nEAR EXERCISES (${earExercises.length})`);
  for (const u of units) [u.title, u.summary].forEach(t => checkText(t).forEach(e => errors.push(`${u.id}: ${e}`)));
  for (const t of [...songs, ...warmups].flatMap(s => [s.origin, ...(s.tags ?? []), s.blurb, s.why, ...Object.values(s.versions).map(v => v.about)]).filter(Boolean)) checkText(t).forEach(e => errors.push(e));
  return { errors, report };
}

if (process.argv[1]?.endsWith('check-music.mjs')) {
  const i = process.argv.indexOf('--song');
  const { errors, report } = await check({ only: i > 0 ? process.argv[i + 1] : null });
  console.log(report.join('\n'));
  console.log(errors.length ? `\n${errors.length} PROBLEMS\n${errors.map(e => '  - ' + e).join('\n')}` : '\nAll music checks passed.');
  process.exit(errors.length ? 1 : 0);
}
