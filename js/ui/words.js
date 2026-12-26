// Turns results and distances into plain sentences. No DOM here, so it is tested in node.
const BLACK = new Set([1, 3, 6, 8, 10]), white = m => !BLACK.has(((m % 12) + 12) % 12);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What coach.importBackup() brought back. */
export function restored({ added = 0, updated = 0, recordings = 0, settings = 0 }) {
  const parts = [added && plural(added, 'new entry', 'new entries'), recordings && plural(recordings, 'recording')].filter(Boolean);
  if (parts.length) return `Restored: ${parts.join(' and ')}${settings ? ', and your settings' : ''}. Nothing is doubled.`;
  if (updated) return 'Restored. Some entries here were completed from the backup.';
  return settings ? 'Your settings are back. There was nothing else new in this backup.' : 'Everything in this backup was already here.';
}

/** The headline follows the score and never promises more. */
export function headline(r) {
  if (r.heard < 80) return 'I couldn’t hear enough';
  if (r.score >= 95) return 'Beautiful';
  if (r.score >= 85) return 'That was lovely';
  if (r.score >= 70) return 'Good work';
  if (r.score >= 50) return 'It’s coming together';
  if (r.score >= 25) return 'You’ve made a start';
  return 'Let’s take it slowly';
}
export const barWord = n => n > 0 ? `bar ${n}` : 'the start';
/** from and to as printed; 0 is the upbeat. */
export const barsWord = (from, to) => from === to ? barWord(from) : from > 0 ? `bars ${from} to ${to}` : `the start to bar ${to}`;
export const cap = s => s[0].toUpperCase() + s.slice(1);

/**
 * One fact from judge.result() as a sentence. o: { num: bar index -> printed number, note: midi -> name, both: two hands in play }
 */
export function factText(f, { num, note, both = false, looped = false }) {
  const a = num(f.bars[0]), b = num(f.bars[1] ?? f.bars[0]), n = f.count ?? 1;
  const where = cap(a === b ? barWord(a) : a > 0 ? `bars ${a}–${b}` : `start to bar ${b}`) + (both && (f.hand === 'L' || f.hand === 'R') ? `, ${f.hand === 'L' ? 'left' : 'right'} hand` : '');
  const say = t => `${where}: ${t}`;
  if (f.type === 'wrong') {
    if (f.expected == null) return say(n > 1 ? `${n} wrong keys.` : 'a wrong key.');
    if (f.played == null) return say(`${n > 1 ? `${n} times a` : 'a'} different key, the note was ${note(f.expected)}.`);
    if ((f.played - f.expected) % 12 === 0 && f.played !== f.expected) return say(`the right name, but the ${note(f.expected)} ${f.played > f.expected ? 'further left' : 'further right'}.`);
    return say(`you played ${note(f.played)}${n > 1 ? (n === 2 ? ' twice' : ` ${n} times`) : ''}, the note was ${note(f.expected)}.`);
  }
  if (f.type === 'octave') {
    const high = f.up ?? f.played > f.expected, to = f.expected == null ? 'octave' : note(f.expected);
    return say(`you played it one octave ${high ? 'higher' : 'lower'}. Move your hand ${high ? 'down' : 'up'} to the next ${to}.`);
  }
  if (f.whole && (f.type === 'early' || f.type === 'late')) return `You were a little ${f.type} ${looped ? 'all the way through' : 'through the whole song'}. A slower speed gives you time.`;
  if (f.type === 'missed') return say(n === 1 && f.expected != null ? `${note(f.expected)} was missing.` : `${plural(n, 'note')} ${n === 1 ? 'was' : 'were'} missing.`);
  if (f.type === 'early') return say('a little early.');
  if (f.type === 'late') return say('a little late.');
  return say(n > 1 ? `${n} extra keys.` : 'an extra key.');
}

/** Early or late nearly everywhere, not in one place. total: how many bars were played. */
export const wholeSong = (f, total) => (f.type === 'early' || f.type === 'late') && (!!f.whole || total >= 6 && f.bars[1] - f.bars[0] + 1 >= total * 0.7);
/** The next easier speed to offer, or null when it is slow already. */
export const easier = pct => pct > 80 ? 80 : pct > 60 ? 60 : pct > 45 ? 45 : null;
/** The most serious thing in a bar: one mark says enough. notes: judge.result().perNote of that bar */
export const barMark = notes => ['wrong', 'missed', 'late', 'early'].find(v => notes.some(n => n.verdict === v)) ?? null;
/** Names for a row of keys. When two of them share a name, they become "low La" and "high La". */
export function tellApart(midis, name) {
  const names = midis.map(name);
  return midis.map((m, i) => {
    const same = [...new Set(midis.filter((_, j) => names[j] === names[i]))].sort((a, b) => a - b), at = same.indexOf(m);
    return same.length < 2 ? names[i] : `${at === 0 ? 'low' : at === same.length - 1 ? 'high' : 'middle'} ${names[i]}`;
  });
}

/** A key that was heard as another one: the same name in another octave needs to say so. */
export function heardWrong(asked, heard, note) {
  const d = heard - asked, n = Math.abs(d) / 12;
  return d && d % 12 === 0 ? `I heard ${note(heard)}, but ${n === 1 ? 'one octave' : `${n} octaves`} too ${d > 0 ? 'high' : 'low'}` : `I heard ${note(heard)}`;
}

/** For a bar that needs work when no single fact is certain. perNote: judge.result().perNote; w: { from, to } bar indices */
export function unsureText(perNote, w, num) {
  const n = perNote.filter(x => x.bar >= w.from && x.bar <= w.to && x.verdict === 'missed').length;
  return n ? `${cap(barsWord(num(w.from), num(w.to)))}: ${n === 1 ? 'one note' : `${n} notes`} did not reach me.` : `${cap(barsWord(num(w.from), num(w.to)))}: play this once more, slowly.`;
}

/** Where the wanted key lies, seen from the key that was played: "one key to the left". */
export function direction(played, wanted) {
  if (played === wanted) return '';
  const side = wanted < played ? 'left' : 'right', lo = Math.min(played, wanted), hi = Math.max(played, wanted);
  if (hi - lo === 1) return `the very next key to the ${side}`;
  if (!white(wanted)) return `a black key ${hi - lo > 4 ? 'further ' : ''}to the ${side}`;
  let steps = 0; for (let m = lo; m <= hi; m++) if (white(m)) steps++;
  if (white(played)) steps--;
  return steps === 1 ? `one key to the ${side}` : `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][steps] ?? steps} keys to the ${side}`;
}

export const hoursText = min => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`; };
/** "Recording 4", never a name that is already there. */
export function freshTitle(titles, base = 'Recording') {
  const used = new Set(titles), nums = titles.map(t => new RegExp(`^${base} (\\d+)$`).exec(t)?.[1]).filter(Boolean).map(Number);
  let n = Math.max(0, ...nums) + 1; while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
/** Which round of a loop to show: the fastest one that went well, otherwise the best score. passes: [{score, tempoPct}] */
export function bestRound(passes) {
  const worth = p => p.score >= 85 ? 1000 + p.tempoPct * 10 + p.score / 100 : p.score;
  return passes.reduce((a, b) => !a || worth(b) > worth(a) ? b : a, null);
}
/** The speed a run was really played at. marks: [{from: quarters, pct}] in order; to: where it ended. */
export function playedTempo(marks, to) {
  let sum = 0, len = 0;
  marks.forEach((m, i) => { const l = Math.max(0, (marks[i + 1]?.from ?? to) - m.from); sum += l * m.pct; len += l; });
  return len > 0 ? Math.round(sum / len) : marks.at(-1)?.pct ?? 100;
}

/**
 * When each key of a kept take sounds again, in seconds, and what the cursor shows then.
 * take: [{start, dur, noteId, verdict}] in quarters. written: Map(noteId -> start). quarter: seconds per quarter.
 * waited: the song stood still for the learner, so the take has its own time. Long thinking pauses are shortened.
 */
export function replayTimeline(take, { written, quarter, length, waited }) {
  const list = [...take].sort((a, b) => a.start - b.start), out = [];
  if (!waited) {
    for (const n of list) out.push({ note: n, at: n.start * quarter });
    return { keys: out, points: [{ at: 0, q: 0 }, { at: length * quarter, q: length }], end: Math.max(length * quarter, ...out.map(x => x.at + x.note.dur * quarter)) };
  }
  let t = 0, last = null; const points = [];
  for (const n of list) {
    if (last) t += Math.min((n.start - last.start) * quarter, 2.5);
    out.push({ note: n, at: t }); last = n;
    const q = written.get(n.noteId);
    if (q != null && !['wrong', 'extra'].includes(n.verdict)) points.push({ at: t, q });
  }
  return { keys: out, points: points.length ? points : [{ at: 0, q: 0 }], end: Math.max(0, ...out.map(x => x.at + Math.max(0.6, x.note.dur * quarter))) };
}
/** Older takes do not say how they were played: a right note far from its written place means the song waited. */
export const looksWaited = (take, written, quarter) => take.some(n => n.noteId && written.has(n.noteId) && Math.abs(n.start - written.get(n.noteId)) * quarter > 1.2);
