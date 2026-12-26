// Strengths and next steps in plain words. Nothing is said without enough played notes behind it.
import { diffDays } from './time.js';
import { pairOf, say, clefName, handsList } from './catalog.js';
import { barText } from './plan.js';

const MIN_N = 6;
const RHYTHM = { w: 'whole notes', h: 'half notes', q: 'quarter notes', e: 'eighth notes', s: 'sixteenth notes', 'h.': 'dotted half notes', 'q.': 'dotted quarter notes', 'e.': 'dotted eighth notes', e3: 'triplets', q3: 'quarter-note triplets' };
const INTERVAL = { 1: 'repeated notes', 2: 'steps to the next note', 3: 'skips of a third', 4: 'jumps of a fourth', 5: 'jumps of a fifth', 6: 'jumps of a sixth', 7: 'jumps of a seventh', 8: 'jumps of an octave or more' };
const list = a => a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;

export function insightsOf({ skills, now, day, refreshers }) {
  const cat = skills.catalog, strengths = [], working = [];
  const noteMastery = {}, enough = k => (skills.get(k)?.n ?? 0) >= MIN_N;
  for (const k of skills.played()) { const p = pairOf(k); (noteMastery[p.midi] ??= {})[p.clef] = Math.round(100 * skills.mastery('n:' + k, now)) / 100; }
  const good = (rank, text) => strengths.push({ rank, text }), work = (rank, text, action) => working.push({ rank, text, action });

  for (const clef of ['treble', 'bass']) {
    const seen = skills.played().filter(k => pairOf(k).clef === clef && enough('n:' + k)).sort((a, b) => pairOf(a).midi - pairOf(b).midi);
    const solid = seen.filter(k => skills.steady('n:' + k) && skills.get('n:' + k).acc >= 0.88), weak = seen.filter(k => skills.get('n:' + k).acc < 0.75).sort((a, b) => skills.get('n:' + a).acc - skills.get('n:' + b).acc).slice(0, 3);
    if (solid.length >= 3) good(80 + solid.length, solid.length === seen.length ? `You read every note you have met in the ${clefName(clef)} reliably, from ${say(pairOf(solid[0]).midi)} to ${say(pairOf(solid.at(-1)).midi)}.` : solid.length > 5 ? `${solid.length} of your ${seen.length} notes in the ${clefName(clef)} are reliable now.` : `In the ${clefName(clef)} you read ${list(solid.map(k => say(pairOf(k).midi)))} reliably.`);
    if (weak.length) work(100 - 60 * skills.get('n:' + weak[0]).acc, `${list(weak.map(k => say(pairOf(k).midi)))} in the ${clefName(clef)} ${weak.length > 1 ? 'are' : 'is'} not settled yet. A few short rounds will help.`, { kind: 'notes', label: 'Practice these notes', target: { count: 16, clef, focus: weak.map(pairOf) } });
    const slow = seen.filter(k => skills.get('n:' + k).acc >= 0.85 && skills.get('n:' + k).ms > 5000);
    if (!weak.length && slow.length >= 2) work(35, `You read ${list(slow.slice(0, 3).map(k => say(pairOf(k).midi)))} in the ${clefName(clef)} correctly but slowly. Speed comes with seeing them often.`, { kind: 'notes', label: 'Get quicker', target: { count: 20, clef, focus: slow.slice(0, 5).map(pairOf) } });
  }

  const acc = k => skills.get(k)?.acc, many = (k, n = 25) => (skills.get(k)?.n ?? 0) * 2.5 >= n;     // songs count each note as 0.4
  const songForHand = hand => [...skills.songs.values()].sort((a, b) => b.last - a.last).map(s => cat.version(cat.song.get(s.songId), s.versionId)).find(v => v && (hand === 'RL' ? v.hands.length === 2 : v.hands.includes(hand)));
  const songAction = (v, hand, label, extra = {}) => v && { kind: 'song', label, target: { songId: v.songId, versionId: v.versionId, mode: 'live', hands: handsList(hand), tempoPct: 70, ...extra } };
  if (many('sk:R') && many('sk:L')) {
    const r = acc('sk:R'), l = acc('sk:L');
    if (Math.abs(r - l) > 0.12) {
      const low = r < l ? 'R' : 'L', v = songForHand(low);
      if (v) work(75, `Your ${low === 'R' ? 'right' : 'left'} hand is a step behind the other. A little time alone will even them out.`, songAction(v, low, `${low === 'R' ? 'Right' : 'Left'} hand alone`));
    } else if (r > 0.88 && l > 0.88) good(70, 'Both hands are equally sure of their notes.');
  }
  if (many('sk:together')) {
    const t = acc('sk:together'), v = songForHand('RL');
    if (t > 0.88) good(85, 'Your hands work well together.');
    else if (t < 0.72 && v) work(70, 'Playing with both hands at once still costs notes. Slower is the quickest way through.', songAction(v, 'RL', 'Both hands, slowly', { tempoPct: 60 }));
  }
  if (many('sk:chord', 15)) {
    const v = [...skills.songs.values()].sort((a, b) => b.last - a.last).map(s => cat.version(cat.song.get(s.songId), s.versionId)).find(x => x?.chords);
    if (acc('sk:chord') > 0.88) good(65, 'Your chords sound clean.');
    else if (acc('sk:chord') < 0.7 && v) work(60, 'Chords often miss a note. Press all the keys together, slowly, before moving on.', songAction(v, v.hands.length > 1 ? 'RL' : v.hands[0], 'Chords, slowly', { mode: 'live', wait: true }));
  }
  if (many('sk:pitch', 40) && many('sk:timing', 40)) {
    const p = acc('sk:pitch'), t = acc('sk:timing'), early = skills.get('early')?.n ?? 0, late = skills.get('late')?.n ?? 0;
    const v = songForHand('R');
    if (p > 0.85 && t < 0.7) work(65, `You find the right notes. The rhythm ${early > late * 1.5 ? 'tends to run ahead' : late > early * 1.5 ? 'tends to lag behind' : 'still wanders a little'}. Count along with the click.`, songAction(v, v?.hands.length > 1 ? 'RL' : v?.hands[0] ?? 'R', 'Play with the click', { click: true }) ?? { kind: 'warmup', label: 'A steady warm-up', target: {} });
    else if (t > 0.85 && p > 0.85) good(75, 'Right notes at the right time: your playing is steady.');
    else if (t > 0.85) good(60, 'Your sense of time is good.');
  }
  const rate = (prefix, names, lo, make) => { for (const [k, name] of Object.entries(names)) if (many(prefix + k, 20) && acc(prefix + k) < lo) make(k, name, acc(prefix + k)); };
  const withVersion = test => [...skills.songs.values()].sort((a, b) => b.last - a.last).map(s => cat.version(cat.song.get(s.songId), s.versionId)).find(v => v && [...v.rows.values()].some(test));
  rate('rh:', RHYTHM, 0.65, (k, name, a) => { const v = withVersion(r => r.rhythm === k); if (v) work(60 - 40 * a, `${name[0].toUpperCase() + name.slice(1)} are often a little early or late.`, songAction(v, v.hands.length > 1 ? 'R' : v.hands[0], 'Slow it down', { tempoPct: 60, click: true })); });
  rate('iv:', INTERVAL, 0.72, (k, name, a) => { const v = withVersion(r => String(r.interval) === k); if (v) work(60 - 40 * a, `On the page, ${name} catch you out now and then.`, songAction(v, v.hands.length > 1 ? 'R' : v.hands[0], 'Practice with wait-for-me', { wait: true })); });

  const recent = [...skills.songs.values()].filter(s => cat.song.has(s.songId) && diffDays(s.lastDay, day) <= 21).sort((a, b) => b.last - a.last);
  for (const s of recent.slice(0, 4)) {
    const weak = skills.weakBars(s.songId, s.versionId), v = cat.version(cat.song.get(s.songId), s.versionId);
    if (!weak.length || !v || (skills.songs.get(`${s.songId}/${s.versionId}`).bars.size < 3)) continue;
    const at = weak[0].bar, near = weak.filter(b => Math.abs(b.bar - at) <= 1).map(b => b.bar);
    work(72, `In ${cat.song.get(s.songId).title}, ${barText(near, v)} ${near.length > 1 ? 'need' : 'needs'} the most care.`, songAction(v, v.hands.length > 1 ? 'RL' : v.hands[0], 'Loop it', { loop: { from: Math.min(...near), to: Math.max(...near) }, tempoPct: 60 }));
    break;
  }
  const up = then(skills).find(x => x.change >= 10);
  if (up) good(90, `${cat.song.get(up.songId).title} went from ${up.then.score} to ${up.now.score}.`);
  if (skills.reading.length >= 2) { const a = skills.reading[0].level, b = skills.reading.at(-1).level; if (b - a >= 8) good(88, `Your reading level rose from ${a} to ${b}.`); }

  const top = (a, n) => a.sort((x, y) => y.rank - x.rank).slice(0, n).map(({ rank: _, ...x }) => x);
  const out = { strengths: top(strengths, 4), working: top(working, 4), noteMastery, refreshers };
  out.text = out.strengths.length || out.working.length ? null : 'After a few more sessions there will be enough to tell you what stands out.';
  return out;
}

/** First against latest play of the same version with the same hands, at least 3 days apart. Biggest gain first. */
export function then(skills) {
  const out = [];
  for (const s of skills.songs.values()) {
    if (!skills.catalog.song.has(s.songId)) continue;
    const by = {};
    for (const x of s.scores) (by[x.hands] ??= []).push(x);
    const both = skills.catalog.version(skills.catalog.song.get(s.songId), s.versionId)?.hands.length > 1;
    for (const [hands, l] of Object.entries(by)) {
      if (both && hands === 'L') continue;                                                  // an accompaniment alone is no fair comparison
      const a = l[0], b = l.at(-1);
      if (l.length > 1 && diffDays(a.date, b.date) >= 3 && b.score >= a.score) out.push({ songId: s.songId, versionId: s.versionId, hands: handsList(a.hands), title: skills.catalog.song.get(s.songId).title, then: a, now: b, change: b.score - a.score });
    }
  }
  return out.sort((x, y) => y.change - x.change || y.now.t - x.now.t);
}
