// Today's fifteen minutes, and what to do after them.
import { diffDays, seeded } from './time.js';
import { pairOf, say, clefName, handsList } from './catalog.js';

const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
const TEST_EVERY = 14;
/** Bars count from 0 in the data. With an upbeat, bar 0 is the upbeat and the next one is bar 1, as printed music does. */
export function barText(bars, v) {
  const up = v?.pickup > 0, list = [...bars].sort((x, y) => x - y), upbeat = up && list[0] === 0, b = list.slice(upbeat ? 1 : 0).map(x => up ? x : x + 1);
  const rest = !b.length ? '' : b.length === 1 ? `bar ${b[0]}` : `bars ${b.slice(0, -1).join(', ')} and ${b.at(-1)}`;
  return upbeat ? rest ? `the upbeat and ${rest}` : 'the upbeat' : rest;
}
const capital = t => t[0].toUpperCase() + t.slice(1);

/** c: { skills, now, day, favourites, todays: [events], lastPractised: day|null } */
export function planner(c) {
  const { skills, now, day } = c, cat = skills.catalog, rnd = seeded('plan' + day);
  const level = skills.level(), n = k => 'n:' + k;
  const away = c.lastPractised ? diffDays(c.lastPractised, day) : 0;
  const when = d => d === day ? 'earlier today' : diffDays(d, day) === 1 ? 'yesterday' : `${diffDays(d, day)} days ago`;

  // ---- notes ----
  const slipped = () => skills.pairs().map(k => ({ k, s: skills.get(n(k)) })).filter(({ s }) => s && s.lastQ < 0.8 && s.slips.length && diffDays(s.slips.at(-1)[0], day) <= 10)
    .sort((a, b) => b.s.slips.at(-1)[1] - a.s.slips.at(-1)[1] || a.s.acc - b.s.acc);
  const dueNotes = () => skills.pairs().filter(k => skills.get(n(k)) && skills.due(n(k), now)).sort((a, b) => skills.overdue(n(b), now) - skills.overdue(n(a), now));
  function notes(minutes, slot) {
    const slips = slipped(), due = dueNotes(), weak = skills.pairs().filter(k => skills.weak(n(k)));
    const first = slips[0], focus = [...new Set([...slips.map(x => x.k), ...weak, ...due])].slice(0, 5);
    const clefs = new Set(focus.map(k => pairOf(k).clef)), clef = focus.length >= 2 && clefs.size === 1 ? [...clefs][0] : undefined;
    let reason;
    if (away >= 5 && due.length) reason = `Welcome back. An easy round first, so the notes feel familiar again.`;
    else if (first) { const [d, times_] = first.s.slips.at(-1), p = pairOf(first.k); reason = `${say(p.midi)} in the ${clefName(p.clef)} ${times_ > 3 ? 'was slippery' : `slipped ${times(times_)}`} ${when(d)}, ${d === day ? 'so one more short round will help' : 'so it comes back today'}.`; }
    else if (weak.length) { const p = pairOf(weak[0]); reason = `${say(p.midi)} in the ${clefName(p.clef)} still needs a little attention.`; }
    else if (due.length) { const p = due.slice(0, 2).map(k => say(pairOf(k).midi)); reason = `${p.join(' and ')} ${p.length > 1 ? 'are' : 'is'} due for a refresher, so ${p.length > 1 ? 'they stay' : 'it stays'} in your memory.`; }
    else if (!skills.pairs().length) reason = 'Meet your first notes on the staff.';
    else if (skills.shaky().length) reason = 'Your newest notes get easier each time you see them.';
    else reason = 'Your notes are steady, so a new one may join today.';
    return { kind: 'notes', slot, title: clef ? `Read notes in the ${clefName(clef)}` : 'Read notes', reason, minutes, target: { count: Math.round(minutes * 8), ...clef && { clef }, ...focus.length && { focus: focus.map(pairOf) } } };
  }

  // ---- lessons ----
  function lesson(minutes, skip = []) {
    const l = cat.lessons.find(x => !skills.lessonDone(x.id) && !skip.includes(x.id));
    if (!l) return null;
    const started = skills.lessons.get(l.id);
    return { kind: 'lesson', slot: 'notes', title: l.title, reason: started ? 'You have already begun this one. Pick it up again.' : !skills.lessons.size ? 'The very first step. No experience needed.' : l.goal ? `The next step on your path: ${l.goal}` : 'The next step on your path.', minutes, target: { lessonId: l.id } };
  }
  const daysSinceLesson = () => { const last = [...skills.lessons.values()].map(l => l.last).sort().at(-1); return last ? diffDays(last, day) : 99; };
  function readyForLesson() {
    const l = skills.openLesson();
    if (!l) return false;
    if (away >= 7 && dueNotes().length) return false;                                          // first day back: only what is known
    if (daysSinceLesson() >= 3 && away < 5) return true;                                    // never held back for long
    const weak = skills.pairs().filter(k => skills.weak(n(k))).length, overdue = dueNotes().filter(k => skills.overdue(n(k), now) > 2).length;
    return weak < 3 && overdue < 5 && (skills.shaky().length <= 4 || !(l.newNotes ?? []).length);
  }

  // ---- songs ----
  const songState = v => skills.songs.get(`${v.songId}/${v.versionId}`);
  function songTarget(v) {
    const st = songState(v), best = h => st?.hands[h]?.best ?? 0, both = v.hands.length > 1;
    let hands = v.hands.length > 1 ? 'RL' : v.hands[0];
    if (both && best('RL') < 60) hands = best('R') < 75 ? 'R' : best('L') < 75 ? 'L' : 'RL';
    const last = st?.hands[hands], tempoPct = !last ? (hands === 'RL' ? 60 : 70) : last.last >= 85 ? 100 : last.last >= 70 ? Math.min(100, Math.max(80, last.tempoPct)) : 60;
    return { songId: v.songId, versionId: v.versionId, mode: 'live', hands: handsList(hands), tempoPct };
  }
  function songItem(v, reason, minutes, slot, loop = true) {
    const s = cat.song.get(v.songId), target = songTarget(v), weak = loop && v.bars > 2 ? skills.weakBars(v.songId, v.versionId) : [];
    if (weak.length && weak.length <= Math.max(2, v.bars / 2)) {
      const at = weak[0].bar, near = weak.filter(b => Math.abs(b.bar - at) <= 1).map(b => b.bar);
      target.loop = { from: Math.min(...near), to: Math.max(...near) };
      reason ??= `${capital(barText(near, v))} ${near.length > 1 ? 'are' : 'is'} the tricky part. Loop ${near.length > 1 ? 'them' : 'it'} slowly, then play the whole song.`;
    }
    const other = target.hands.length === 1 && v.hands.length > 1;
    reason ??= other ? `Start with the ${target.hands[0] === 'R' ? 'right' : 'left'} hand alone. The other one can wait.` : target.tempoPct < 100 ? `A slower tempo (${target.tempoPct}%) makes it settle.` : 'Nearly there. Try it at full tempo.';
    return { kind: 'song', slot, title: s.title, reason, minutes, target };
  }
  const daysOn = st => [...st.days].filter(d => diffDays(d, day) <= 14).length;                 // after four days on one song, something else first
  const versionsAll = () => cat.songs.flatMap(s => cat.versionsOf(s));
  const mastered = v => skills.known(v.songId, v.versionId) && (skills.bestScore(v.songId, v.versionId) >= 90 || skills.weakBars(v.songId, v.versionId).length <= Math.max(1, v.bars * 0.15));
  const taught = new Set(cat.lessons.filter(l => skills.lessonDone(l.id)).flatMap(l => (l.steps ?? []).filter(x => x.type === 'song').map(x => `${x.songId}/${x.versionId}`)));
  function current(skip) {
    return versionsAll().map(v => ({ v, st: songState(v) }))
      .filter(({ v, st }) => st && !skip.includes(v.songId) && !mastered(v) && diffDays(st.lastDay, day) <= 14 && daysOn(st) < 4 && st.days.size % 4)
      .sort((a, b) => b.st.last - a.st.last)[0]?.v ?? null;
  }
  function fresh(skip, extraKnown = []) {
    const known = new Set([...skills.pairs(), ...skills.played().filter(k => !skills.weak(n(k))), ...extraKnown]), aim = skills.songLevel(), weak = new Set(slipped().map(x => x.k));
    const playsBoth = (skills.get('sk:L')?.n ?? 0) > 0;
    const rows = [];
    for (const s of cat.songs) {
      if (skip.includes(s.id)) continue;
      cat.versionsOf(s).forEach((v, i, list) => {
        if (mastered(v) || list.slice(i + 1).some(mastered) || (i && !mastered(list[i - 1]) && v.level > aim)) return;
        const st = songState(v), hands = v.hands.length > 1 && !playsBoth && level < 2 ? 'R' : 'RL', need = v.pairs[hands].length ? v.pairs[hands] : v.pairs.RL;
        const unknown = need.filter(k => !known.has(k)).length;
        rows.push({ v, unknown, cost: unknown * 3 + Math.max(0, v.level - aim) * 4 + Math.max(0, aim - v.level) * 1.5 + (hands === 'R' && v.hands.length > 1 ? 2 : 0)
          + (st ? 3 + Math.min(9, st.days.size * 1.5) : 0) - (c.favourites.includes(s.id) ? 2 : 0) - (taught.has(`${s.id}/${v.versionId}`) ? 2 : 0) - Math.min(2, need.filter(k => weak.has(k)).length) + rnd() * 0.8 });
      });
    }
    return rows.sort((a, b) => a.cost - b.cost)[0] ?? null;
  }
  function song(minutes, skip = [], extraKnown) {
    const now_ = current(skip);
    if (now_) return songItem(now_, undefined, minutes, 'song');
    const f = fresh(skip, extraKnown);
    if (!f) { const r = refresher(skip, minutes, true); return r && { ...r, slot: 'song' }; }
    const weak = slipped().map(x => x.k).find(k => f.v.pairs.RL.includes(k)), st = songState(f.v), simpler = cat.versionsOf(cat.song.get(f.v.songId)).some(v => v.versionId !== f.v.versionId && skills.known(v.songId, v.versionId));
    const reason = st ? diffDays(st.lastDay, day) >= 7 ? 'You left this one a while ago. It will feel easier now.' : 'Almost settled. One more visit does it good.' : simpler ? 'You know this tune already. Here is a fuller version of it.' : weak ? `A new song that uses ${say(pairOf(weak).midi)}, the note you are working on.` : f.unknown ? 'A new song, with a little to discover. Listen to it first.' : 'A new song made of notes you already know.';
    return songItem(f.v, reason, minutes, 'song', false);
  }

  // ---- favorites and refreshers ----
  function refreshers(skip = []) {
    const seen = new Set();
    return versionsAll().reverse().filter(v => skills.known(v.songId, v.versionId) && !skip.includes(v.songId) && !seen.has(v.songId) && seen.add(v.songId))
      .map(v => ({ v, over: skills.overdue('song:' + v.songId, now), h: skills.get('song:' + v.songId)?.h ?? 1, last: songState(v).lastDay })).sort((a, b) => b.over / Math.max(2, b.h) - a.over / Math.max(2, a.h));
  }
  function refresher(skip, minutes, any = false) {
    const r = refreshers(skip).find(x => any || x.over >= 0 && diffDays(x.last, day) >= 2);
    if (!r) return null;
    const item = songItem(r.v, `You last played it ${when(r.last)}. A quick visit keeps it in your fingers.`, minutes, 'favourite', false);
    item.target.tempoPct = diffDays(r.last, day) >= 14 ? 80 : 100; item.target.hands = r.v.hands;
    return { ...item, refresher: true };
  }
  const rested = item => item && diffDays(songState(item.target).lastDay, day) >= 3 ? item : null;
  function favorite(skip, minutes) {
    const own = c.favourites.filter(id => !skip.includes(id) && cat.song.has(id)).map(id => ({ id, last: Math.max(0, ...cat.versionsOf(cat.song.get(id)).map(v => songState(v)?.last ?? 0)) })).filter(x => x.last).sort((a, b) => a.last - b.last)[0];
    if (!own) return null;
    const list = cat.versionsOf(cat.song.get(own.id)), v = list.filter(x => songState(x)).at(-1) ?? list[0];
    return songItem(v, 'One of your favorites, just for pleasure.', minutes, 'favourite', false);
  }
  function ear(minutes) {
    const st = id => skills.ears.get(id), ok = [...skills.ears.values()].filter(x => x.total && x.right / x.total >= 0.7).length;
    const list = cat.ears.filter(e => (e.level ?? 1) <= 1 + Math.floor(ok / 3)).sort((a, b) => (st(a.id)?.last ?? 0) - (st(b.id)?.last ?? 0) || (a.level ?? 1) - (b.level ?? 1));
    const e = list[0];
    return e ? { kind: 'ear', slot: 'favourite', title: 'Listen and find', reason: st(e.id) ? 'Your ear learns best in short visits.' : 'No reading here, just listening.', minutes, target: { exerciseId: e.id } } : null;
  }
  const free = (minutes, slot = 'favourite') => ({ kind: 'free', slot, title: 'Free play', reason: 'Play anything you like. There is nothing to get right.', minutes, target: {} });
  function warmup(minutes) {
    const left = skills.weak('sk:L') || (skills.get('sk:L')?.acc ?? 1) < (skills.get('sk:R')?.acc ?? 1) - 0.1;
    const bass = skills.pairs().some(k => k[0] === 'b'), bothReady = level >= 2 && !!skills.get('sk:L');
    const fits = v => !v.hands.includes('L') || (v.hands.length > 1 ? bothReady : bass);
    const best = cat.warmups.filter(w => (w.level ?? 1) <= level).map(w => ({ w, list: cat.versionsOf(w).filter(fits), x: skills.warmups.get(w.id), r: rnd() })).filter(o => o.list.length)
      .map(o => ({ ...o, cost: (o.x ? 1 + 4 / (1 + (now - o.x.last) / 86400000) : 0) + Math.abs((o.w.level ?? 1) - level) - (left && o.list.some(v => v.hands.includes('L')) ? 2 : 0) + o.r }))
      .sort((a, b) => a.cost - b.cost)[0];
    if (!best) return null;
    // The hands take turns from visit to visit; a weaker left hand gets its own turn first.
    const own = left ? best.list.filter(v => v.hands.includes('L')) : [], from = own.length ? own : best.list, v = from[(best.x?.times ?? 0) % from.length];
    return { kind: 'warmup', slot: 'warmup', title: best.w.title, reason: own.length ? 'Your left hand gets a little extra care today.' : best.w.why ?? 'Loose fingers first.', minutes, target: { warmupId: best.w.id, versionId: v.versionId, hands: v.hands, tempoPct: 100 } };
  }
  const testDue = () => skills.pairs().length >= 5 && skills.lessons.size + skills.songs.size >= 3 && (!skills.reading.length || diffDays(skills.reading.at(-1).date, day) >= TEST_EVERY);
  const test = minutes => ({ kind: 'reading-test', slot: 'favourite', title: 'Reading test', reason: skills.reading.length ? 'Two weeks since the last one. See how your reading has grown.' : 'Two minutes to see where your reading stands. It is only a snapshot.', minutes, target: {} });

  const ids = items => { const seen = {}; return items.filter(Boolean).map(({ refresher: _, ...i }) => { const k = i.slot; seen[k] = (seen[k] ?? 0) + 1; return { id: `${day}:${k}${seen[k] > 1 ? seen[k] : ''}`, ...i }; }); };

  return {
    level,
    build() {
      const first = !skills.lessons.size && !skills.songs.size && !skills.pairs().length;
      const l = first || readyForLesson() ? lesson(5) : null, taught = l ? cat.lessonPairs.get(l.target.lessonId) : [];
      if (first && l) {
        const pairs = taught.length ? taught : cat.order.slice(0, 3), s = song(6, [], pairs);
        if (s) s.reason = 'Your first song, already today. Take all the time you like.';
        return ids([l, { ...notes(2, 'warmup'), reason: 'A first look at the notes from the lesson.', target: { count: 12, focus: pairs.map(pairOf) } }, s, ear(2) ?? free(2)]);
      }
      const main = l ?? notes(5, 'notes');
      // On a lesson day the notes that need it get the warm-up, so nothing is forgotten while moving on.
      const warm = l && (slipped().length || dueNotes().length >= 3) ? notes(2, 'warmup') : warmup(2) ?? (l ? notes(2, 'warmup') : null);
      const s = song(6, [], taught), skip = s ? [s.target.songId] : [];
      const last = (testDue() && away < 5 ? test(2) : null) ?? refresher(skip, 2) ?? (diffDays('2024-01-01', day) % 2 ? ear(2) ?? favorite(skip, 2) : favorite(skip, 2) ?? rested(refresher(skip, 2, true)) ?? ear(2)) ?? refresher(skip, 2, true) ?? free(2);
      return ids([warm, main, s, last]);
    },
    /** Something good to do next; never empty, and not what was just done. */
    next() {
      const did = c.todays.filter(e => ['song', 'lesson', 'notes', 'ear', 'warmup', 'reading-test', 'free'].includes(e.type)), recent = did.slice(-3);
      const songsToday = did.filter(e => e.type === 'song').map(e => e.songId), lastSong = songsToday.at(-1), lately = songsToday.slice(-2);
      const last = did.at(-1)?.type, count = t => recent.filter(e => e.type === t).length;
      const options = [];
      const again = lastSong && last === 'song' ? current(cat.songs.map(s => s.id).filter(id => id !== lastSong)) : null;
      if (again && songsToday.filter(id => id === lastSong).length < 4) {
        const it = songItem(again, undefined, 5, 'extra');
        if (it.target.loop) options.push(it);
      }
      if (last !== 'notes' && (slipped().length || dueNotes().length >= 2) && !count('notes')) options.push(notes(4, 'extra'));
      if (last !== 'lesson' && did.filter(e => e.type === 'lesson').length < 2 && readyForLesson()) options.push(lesson(5));
      if (last !== 'song' || !options.length) options.push(song(6, lately));
      if (!count('ear')) options.push(ear(3));
      options.push(favorite(lately, 4), refresher(lately, 4, true));
      if (!count('notes')) options.push(notes(4, 'extra'));
      options.push(song(6, lately));
      const pick = options.find(o => o && !(o.kind === last && o.kind !== 'song')) ?? free(5, 'extra');
      const { refresher: _, ...item } = pick;
      return { ...item, id: `${day}:extra${did.length}`, slot: 'extra', done: false };
    },
    /** What the next practice day will most likely bring. Call it on a planner made for that day. */
    preview() {
      const items = this.build(), i = items.find(x => x.kind === 'lesson') ?? items.find(x => x.kind === 'song') ?? items[0];
      if (!i) return null;
      // Said a day early: words like "yesterday" would be wrong.
      const dated = /yesterday|today|days ago|already begun/i.test(i.reason);
      const reason = !dated ? i.reason : i.kind === 'lesson' ? 'The next step on your path.' : i.kind === 'song' ? 'A little further with the song you are working on.' : 'A short round for the notes that need it most.';
      return { title: i.title, reason, kind: i.kind };
    },
    /** Three ways to go on after the plan: something known and liked, something new, and free play. */
    choices() {
      const today = c.todays.filter(e => e.type === 'song').map(e => e.songId), lately = today.slice(-2), all = versionsAll();
      const lastPlayed = skip => { const v = all.filter(v => songState(v) && !skip.includes(v.songId)).sort((a, b) => songState(b).last - songState(a).last)[0]; return v && songItem(v, 'You know this one already. Play it again, just because.', 4, 'extra', false); };
      const known = favorite(lately, 4) ?? refresher(lately, 4, true) ?? lastPlayed(lately) ?? favorite([], 4) ?? lastPlayed([]) ?? song(5);
      const skip = [known?.target.songId, ...today].filter(Boolean), next = c.todays.filter(e => e.type === 'lesson').length < 2 && readyForLesson() ? lesson(5) : null;
      const f = next ? null : fresh(skip) ?? fresh([known?.target.songId]);
      const discover = next ?? (f ? songItem(f.v, songState(f.v) ? 'Not finished yet. There is more to discover in it.' : f.unknown ? 'A new song, with a little to discover. Listen to it first.' : 'A new song made of notes you already know.', 6, 'extra', false) : null) ?? ear(3) ?? notes(4, 'extra');
      return [known ?? notes(4, 'extra'), discover, free(5, 'extra')].map(({ refresher: _, ...i }, n) => ({ ...i, id: `${day}:more${c.todays.length}-${n + 1}`, slot: 'extra', done: false }));
    },
    refreshers: () => [
      ...refreshers().filter(r => r.over >= 0).slice(0, 4).map(r => ({ kind: 'song', title: cat.song.get(r.v.songId).title, reason: `Last played ${when(r.last)}`, target: { ...songTarget(r.v), hands: r.v.hands, tempoPct: 100 } })),
      ...(due => due.length ? [{ kind: 'notes', title: due.length === 1 ? 'One note to refresh' : `${due.length} notes to refresh`, reason: due.slice(0, 5).map(k => say(pairOf(k).midi)).join(', '), target: { count: Math.min(24, due.length * 3), focus: due.slice(0, 8).map(pairOf) } }] : [])(dueNotes())
    ]
  };
}
