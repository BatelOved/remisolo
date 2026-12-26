// Progress: what is strong, what comes next, calendar, note map, trends, then and now, badges.
import { h, fill, svg, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, segmented } from './widgets.js';
import { createPiano } from './piano.js';
import { stars } from './art.js';
import { hoursText } from './words.js';
import { versionName } from './songs.js';

let tab = 'overview';
const day = (d, o = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00`).toLocaleDateString('en', o);
const hours = m => [hoursText(m), 'at the keys'];

const badgeIcon = b => { const t = `${b.id} ${b.title}`.toLowerCase(); return /streak|row|week|month|days|year/.test(t) ? 'flame' : /hour|min|session/.test(t) ? 'metronome' : /read/.test(t) ? 'book' : /note/.test(t) ? 'staff' : /lesson|path|unit/.test(t) ? 'path' : /hand/.test(t) ? 'hands' : /star/.test(t) ? 'star' : /song|repertoire/.test(t) ? 'songs' : 'star'; };
/** A line for one measure from 0 to 100. Tap a point to read it. */
export function lineChart(points, { width = 560, height = 220, name = 'Score' } = {}) {
  const l = 40, r = 46, t = 18, b = 30, n = points.length, X = i => n === 1 ? (l + width - r) / 2 : l + i * (width - l - r) / (n - 1), Y = v => t + (100 - v) * (height - t - b) / 100;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('');
  const el = svg(`<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${name}: ${points.map(p => `${day(p.date)} ${p.v}`).join(', ')}">
    ${[0, 50, 100].map(v => `<path class="gr" d="M${l} ${Y(v)}H${width - r}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${n > 1 ? `<path class="ar" d="${d}L${X(n - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z"/><path class="ln" d="${d}"/>` : ''}
    ${points.map((p, i) => `<circle class="pt" data-i="${i}" cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${n > 24 ? 3 : 5.5}"/>`).join('')}
    <text x="${X(0)}" y="${height - 6}" text-anchor="${n > 1 ? 'start' : 'middle'}">${day(points[0].date)}</text>${n > 1 ? `<text x="${X(n - 1)}" y="${height - 6}" text-anchor="end">${day(points.at(-1).date)}</text>` : ''}
    <g class="tip"></g></svg>`);
  const tip = el.querySelector('.tip'), show = i => { const p = points[i], x = Math.max(l + 30, Math.min(width - r - 10, X(i))); el.querySelectorAll('.pt').forEach((c, j) => c.setAttribute('r', j === i ? 8 : n > 24 ? 3 : 5.5)); tip.innerHTML = `<text class="lb" text-anchor="middle" x="${x}" y="${Math.max(14, Y(p.v) - 13)}">${p.v}</text>${i && i < n - 1 ? `<text text-anchor="middle" x="${x}" y="${height - 6}">${day(p.date)}</text>` : ''}`; };
  show(n - 1);
  const at = e => { const q = el.getBoundingClientRect(), x = (e.clientX - q.left) * width / q.width; show(n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((x - l) / (width - l - r) * (n - 1))))); };
  // The text keeps its size when the chart is drawn smaller than its own units.
  new ResizeObserver(() => { if (el.clientWidth) el.style.setProperty('--k', Math.max(0.8, width / el.clientWidth).toFixed(3)); }).observe(el);
  el.addEventListener('pointerdown', at); el.addEventListener('pointermove', at);
  return el;
}

export function screen(ctx, el, scope, params) {
  if (params.tab) tab = params.tab;
  const p = ctx.coach.progress(), ins = ctx.coach.insights(), body = h('div');
  const tabs = [['overview', 'Overview'], ['notes', 'Notes'], ['songs', 'Songs'], ['badges', 'Badges']];
  const bar = h('div.tabs', { role: 'tablist' }, tabs.map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: () => { tab = id; draw(); } }, t)));
  function draw() { [...bar.children].forEach((b, i) => b.setAttribute('aria-selected', String(tabs[i][0] === tab))); fill(body, ({ overview, notes, songs, badges })[tab]()); }

  function overview() {
    const [n, u] = hours(p.totals.minutes ?? 0), t = p.totals, fact = (a, b) => h('div', h('b', String(a)), h('span', b));
    const list = [p.thenNow, ...(p.thenNowAll ?? [])].filter(Boolean)[0];
    return [
      h('div.facts', fact(n, u), fact(t.daysPractised ?? 0, t.daysPractised === 1 ? 'day at the piano' : 'days at the piano'), fact(t.songsPlayed ?? 0, t.songsPlayed === 1 ? 'song played' : 'songs played'), fact(t.bestStreak ?? 0, 'longest streak, in days')),
      h('div.two',
        h('div', h('section.sect', h('h2', 'What you do well'), ins.strengths.length ? h('ul.prose', ins.strengths.map(s => h('li', ctx.tx(s.text)))) : h('p.mute', ctx.tx(ins.text ?? 'Play a few more sessions and your strengths will show here.'))),
          h('section.sect', h('h2', 'What we work on next'), ins.working.length ? ins.working.map(w => h('div.lrow', h('p.grow', ctx.tx(w.text)), w.action ? btn(w.action.label ?? 'Practice', () => ctx.open(w.action), { kind: 'soft sm' }) : null)) : h('p.mute', 'Nothing stands out right now. The daily plan keeps everything moving.')),
          ins.refreshers?.length ? h('section.sect', h('h2', 'Keep it fresh'), ins.refreshers.slice(0, 4).map(r => h('div.lrow', h('div.grow', h('div', { style: { 'font-weight': 700 } }, ctx.tx(r.title)), h('div.mute', ctx.tx(r.reason))), btn('Play', () => ctx.open(r), { kind: 'soft sm', icon: 'play' })))) : null),
        h('div', h('section.sect', calendar(p)),
          list ? h('section.sect', h('h2', 'Then and now'), h('p', { style: { 'font-weight': 700, 'margin-bottom': '14px' } }, `${ctx.tx(list.title)}, ${plural(list.days, 'day')} apart`), h('div.row', { style: { gap: '4px', 'align-items': 'stretch' } }, [['Then', list.then, 'h-soft'], ['Now', list.now, 'h-gold']].map(([w, x, c]) => h('div.grow', { class: c, style: { padding: '18px 20px 20px', 'border-radius': '4px 4px 14px 14px' } }, h('div', { style: { 'font-weight': 700 } }, `${w}, ${day(x.date)}`), h('div.d', { style: { 'font-size': '64px', 'line-height': 1.05 } }, String(x.score)), h('div.row.between', { class: 'gold-stars' }, stars(x.stars, 20), x.take?.notes?.length ? h('button.link', { type: 'button', style: { color: 'inherit' }, onclick: () => ctx.go('replay', { songId: list.songId, versionId: list.versionId, hands: list.hands, take: x.take.notes, tempoPct: x.take.tempoPct }) }, icon('play', 18), 'Hear it') : null))))) : null))
    ];
  }
  function calendar() {
    const byDate = new Map(p.days.map(d => [d.date, d])), box = h('div'), now = new Date(), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let m = new Date(now.getFullYear(), now.getMonth(), 1);
    const draw = () => {
      const lead = (m.getDay() + 6) % 7, len = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), cells = [];
      for (let i = 0; i < lead; i++) cells.push(h('div.cd.x'));
      for (let i = 1; i <= len; i++) { const key = iso(new Date(m.getFullYear(), m.getMonth(), i)), x = byDate.get(key), full = x && x.minutes >= 15; cells.push(h('div.cd', { class: `${x?.covered ? 'c' : full ? 'f' : x?.minutes ? 'p' : ''}${key === iso(now) ? ' t' : ''}`, style: { '--f': x ? Math.min(1, x.minutes / 15).toFixed(2) : 0 }, role: 'img', 'aria-label': `${i} ${m.toLocaleDateString('en', { month: 'long' })}: ${x?.covered ? 'covered with points' : `${x?.minutes ?? 0} minutes`}` }, String(i), x?.minutes ? h('small', `${x.minutes} min`) : null)); }
      fill(box, h('div.row.between', { style: { 'margin-bottom': '12px' } }, h('h2.d3', m.toLocaleDateString('en', { month: 'long', year: 'numeric' })), h('div.row.g8', ib('back', 'Previous month', () => { m = new Date(m.getFullYear(), m.getMonth() - 1, 1); draw(); }), ib('next', 'Next month', () => { m = new Date(m.getFullYear(), m.getMonth() + 1, 1); draw(); }))),
        h('div.cal', ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => h('div.wd', d)), cells), h('p.mute', { style: { 'margin-top': '10px', 'font-size': '15px' } }, 'A full gold day has 15 minutes or more. An outlined day was covered with points.'));
    };
    draw(); return box;
  }
  function notes() {
    let clef = 'treble';
    const box = h('div.skill'), say = h('p.big', { role: 'status', style: { 'margin-top': '14px', 'min-height': '56px' } });
    const paint = () => {
      const wide = innerWidth > 900, piano = createPiano({ from: wide ? 36 : clef === 'treble' ? 57 : 36, to: wide ? 96 : clef === 'treble' ? 84 : 64, names: ctx.names, show: 'c' }), met = [];
      for (const [m, k] of piano.keys) {
        const v = ins.noteMastery[m]?.[clef];
        if (v != null) { met.push(m); k.append(h('div.lv', { style: { transform: `scaleY(${Math.max(0.06, v)})` } })); }
        k.addEventListener('click', () => { say.textContent = v == null ? `${ctx.note(m, false)}: you haven’t met this note in the ${clef} clef yet.` : `${ctx.note(m)} in the ${clef} clef: ${v >= 0.85 ? 'you know this one' : v >= 0.6 ? 'nearly there' : v >= 0.3 ? 'getting to know it' : 'just met'}.`; });
      }
      fill(box, piano.el); say.textContent = met.length ? `${plural(met.length, 'note')} met. The higher the gold, the better you know the note. Tap a key to read more.` : `No notes in the ${clef} clef yet. They fill with gold as you learn them.`;
    };
    paint();
    return [h('section.sect', h('div.row.between', { style: { 'margin-bottom': '16px' } }, h('h2.d3', 'The notes you can read'), segmented([['treble', 'Treble clef'], ['bass', 'Bass clef']], clef, v => { clef = v; paint(); }, { label: 'Clef' })), box, say),
      h('section.sect', h('h2', 'Reading level'), p.reading.length ? h('div', { style: { 'max-width': '760px' } }, lineChart(p.reading.map(r => ({ date: r.date, v: r.level })), { width: 760, name: 'Reading level' })) : h('p.empty', 'One number that shows how your reading grows. Take the two-minute test to get your starting point.'), h('div', { style: { 'margin-top': '14px' } }, btn(p.reading.length ? 'Take the test again' : 'Take the reading test', () => ctx.go('reading'), { kind: 'soft', after: 'next' })))];
  }
  function songs() {
    const ids = Object.keys(p.scores).filter(id => ctx.songById.has(id) && p.scores[id].some(s => s.score != null)).sort((a, b) => p.scores[b].at(-1).date < p.scores[a].at(-1).date ? -1 : 1);
    if (!ids.length) return [h('p.empty', 'Every song you play live gets a line here, so you can see it grow.'), btn('Choose a song', () => ctx.go('songs'), { kind: 'gold' })];
    let pick = ids[0]; const box = h('div'), rows = h('div');
    const show = () => {
      const list = p.scores[pick], versions = [...new Set(list.map(s => s.versionId))], v = versions.includes(list.at(-1).versionId) ? list.at(-1).versionId : versions[0], runs = list.filter(s => s.versionId === v && s.score != null);
      [...rows.children].forEach((r, i) => { r.style.background = ids[i] === pick ? 'var(--soft)' : ''; r.setAttribute('aria-pressed', String(ids[i] === pick)); });
      fill(box, h('h2.d2', ctx.songById.get(pick).title), h('p.mute', { style: { margin: '6px 0 16px' } }, `${versionName(v)} version, score from 0 to 100`), lineChart(runs.map(s => ({ date: s.date, v: s.score }))), h('div.row.wrap', { style: { 'margin-top': '16px' } }, btn('Play it', () => ctx.go('live', { songId: pick, versionId: v }), { kind: 'gold', icon: 'play' }), btn('Song page', () => ctx.go('song', { songId: pick }), { kind: 'soft' })));
    };
    rows.append(...ids.map(id => h('button.lrow', { type: 'button', style: { padding: '10px 12px' }, onclick: () => { pick = id; show(); if (innerWidth <= 900) box.scrollIntoView({ block: 'start' }); } }, h('div.grow', h('div', { style: { 'font-weight': 700 } }, ctx.songById.get(id).title), h('div.mute', { style: { 'font-size': '15px' } }, plural(p.scores[id].length, 'time'))), stars(Math.max(...p.scores[id].map(s => s.stars)), 20), h('b.d.d4', String(Math.max(...p.scores[id].map(s => s.score)))))));
    show(); return h('div.two', rows, box);
  }
  function badges() {
    const got = p.badges.filter(b => b.earned).length;
    return [h('p.big', { style: { 'margin-bottom': '26px' } }, got ? `${got} of ${p.badges.length} earned.` : 'Your first badge is close.'), h('div.badges', [...p.badges].sort((a, b) => b.earned - a.earned).map(b => h('div.bdg', { class: b.earned ? '' : 'no' }, h('div.m', icon(badgeIcon(b), 34)), ctx.tx(b.title), h('small', b.earned ? day(b.date) : ctx.tx(b.text ?? '')), !b.earned && b.target > 1 ? h('small.num', b.id.startsWith('hours') ? `${Math.floor(b.progress / 60)} of ${b.target / 60}` : `${b.progress} of ${b.target}`) : null)))];
  }
  fill(el, h('div.page', h('h1.d1', { style: { 'margin-bottom': '18px' } }, 'Progress'), bar, body)); draw();
}
