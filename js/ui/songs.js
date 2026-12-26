// The song library and the page of one song.
import { h, fill, svg, plural } from './dom.js';
import { icon } from './icons.js';
import { btn, ib, level } from './widgets.js';
import { stars } from './art.js';
import { engrave, barNumber } from './engrave.js';
import { parseVersion } from '../core/notation.js';

const VERSION = { easy: ['Easy', 'The tune'], medium: ['Medium', 'A little more'], full: ['Full', 'The whole piece'] };
export const versionName = id => VERSION[id]?.[0] ?? id;
const keyName = (ctx, k) => { const minor = k.endsWith('m'), root = minor ? k.slice(0, -1) : k; return `${ctx.tx(`{${root}}`)} ${minor ? 'minor' : 'major'}`; };
const view = { filter: 'all', sort: 'level', q: '', top: 0 };

/** The first bars of a song as a small picture. */
export function incipit(song, versionId, { bars = 4, sp = 6.4, width } = {}) {
  const v = parseVersion(song, versionId), hand = v.hands.includes('R') ? 'R' : 'L';
  const n = Math.min(bars, v.bars), cut = { ...v, bars: n, hands: [hand], events: v.events.filter(e => e.hand === hand && e.bar < n), notes: v.notes.filter(x => x.hand === hand && x.bar < n) };
  return svg(engrave(cut, { sp, single: !width, width: width ?? 0, stretch: 1, fingers: false, numbers: false, margin: 0.6, open: v.bars > n, label: `First bars of ${song.title}` }).svg);
}

export function screen(ctx, el, scope) {
  const p = ctx.coach.progress(), fav = new Set(ctx.settings.favourites ?? []), top = p.level ?? 1;
  const list = h('div', { role: 'list' }), count = h('p.mute');
  const filters = [['all', 'All'], ['now', 'Right for you'], ['new', 'Not played yet'], ['fav', 'Favourites'], ['both', 'Both hands'], ['known', 'Learned']];
  const chips = filters.map(([id, t]) => h('button.chip', { type: 'button', 'aria-pressed': String(view.filter === id), onclick: () => { view.filter = id; chips.forEach((c, i) => c.setAttribute('aria-pressed', String(filters[i][0] === id))); view.top = 0; draw(); } }, id === 'fav' ? icon('heart', 18) : null, t));
  const plain = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = h('input.search', { type: 'search', placeholder: 'Find a song', 'aria-label': 'Find a song', value: view.q, oninput: () => { view.q = search.value; draw(); } });
  const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); try { e.target.append(incipit(ctx.songById.get(e.target.dataset.id), e.target.dataset.v)); } catch (x) { console.error(x); } } }, { root: el, rootMargin: '300px' });
  scope.defer(() => { seen.disconnect(); view.top = el.scrollTop; });
  const best = id => Math.max(0, ...(p.scores[id] ?? []).map(s => s.score));
  const starsOf = id => Math.max(0, ...(p.scores[id] ?? []).map(s => s.stars));
  function draw() {
    const q = plain(view.q.trim());
    const rows = ctx.music.songs.filter(s => (!q || plain(`${s.title} ${s.composer} ${(s.tags ?? []).join(' ')}`).includes(q)) && ({
      all: true, now: s.level <= top + 1 && s.level >= top - 1, new: !p.scores[s.id], fav: fav.has(s.id), both: s.versionOrder.some(v => s.versions[v].R && s.versions[v].L), known: starsOf(s.id) >= 2
    })[view.filter]).sort((a, b) => a.level - b.level || a.title.localeCompare(b.title));
    count.textContent = plural(rows.length, 'song');
    seen.disconnect();
    fill(list, rows.length ? rows.map(s => {
      const inc = h('div.inc', { 'aria-hidden': 'true', 'data-id': s.id, 'data-v': s.versionOrder[0] }); seen.observe(inc);
      const b = best(s.id);
      return h('button.songrow', { type: 'button', role: 'listitem', onclick: () => ctx.go('song', { songId: s.id }) },
        h('span', h('span.t.row.g8', s.title, fav.has(s.id) ? icon('heart', 17) : null), h('span.c', { style: { display: 'block' } }, s.composer, s.versionOrder.length > 1 ? `, ${s.versionOrder.length} versions` : '')),
        inc, h('span', level(s.level), h('small.mute', { style: { display: 'block', 'font-size': '13.5px', 'margin-top': '3px' } }, `Level ${s.level}`)), h('span.best', p.scores[s.id] ? [h('b', String(b)), h('br'), stars(starsOf(s.id), 20)] : h('span.mute', { style: { 'font-size': '15px' } }, 'New')));
    }) : h('p.empty', view.filter === 'fav' ? 'No favourites yet. Open a song and tap the heart; it will come back in your daily plan.' : view.filter === 'known' ? 'Songs appear here once you have two stars.' : 'Nothing matches. Try another word or filter.'));
  }
  add(el, ctx, search, chips, count, list);
  draw(); el.scrollTop = view.top;
}
const add = (el, ctx, search, chips, count, list) => el.append(h('div.page', h('div.page-head', h('h1.d1', 'Songs'), search), h('div.filters', chips), h('div', { style: { 'margin-bottom': '6px' } }, count), list));

export function song(ctx, el, scope, { songId, versionId, resume }) {
  const s = ctx.songById.get(songId), p = ctx.coach.progress(), mine = p.scores[songId] ?? [];
  let v = versionId ?? resume?.versionId ?? mine.at(-1)?.versionId ?? s.versionOrder[0];
  if (!s.versions[v]) v = s.versionOrder[0];
  let fav = (ctx.settings.favourites ?? []).includes(songId);
  const heart = ib('heart', 'Favourite', () => { fav = ctx.coach.toggleFavourite ? ctx.coach.toggleFavourite(songId) : !fav; heart.setAttribute('aria-pressed', String(fav)); heart.classList.toggle('soft', !fav); }, { pressed: fav, kind: '' });
  heart.style.background = '#16161A'; const paintHeart = () => { heart.style.color = fav ? 'var(--gold)' : '#fff'; }; paintHeart(); heart.addEventListener('click', paintHeart);
  const paper = h('div.paper'), facts = h('p', { style: { 'font-weight': 600 } }), history = h('div');
  const vers = h('div.vers', { role: 'group', 'aria-label': 'Version' }, s.versionOrder.map(id => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { v = id; draw(); } }, h('b', versionName(id)), h('small', ctx.tx(s.versions[id].about) || (s.versions[id].R && s.versions[id].L ? 'Both hands' : s.versions[id].R ? 'Right hand' : 'Left hand')))));
  function draw() {
    const x = parseVersion(s, v);
    [...vers.children].forEach((b, i) => b.setAttribute('aria-pressed', String(s.versionOrder[i] === v)));
    fill(facts, `${keyName(ctx, x.key)}, ${x.time.join('/')} time, ${plural(x.bars - (x.pickup ? 1 : 0), 'bar')}`);
    requestAnimationFrame(() => { if (!scope.closed) fill(paper, incipit(s, v, { bars: 4, sp: 8.5, width: Math.max(280, paper.clientWidth - 28) })); });
    const runs = mine.filter(r => r.versionId === v);
    fill(history, runs.length ? h('div.row.between', h('div.row', stars(Math.max(...runs.map(r => r.stars)), 28), h('span', { style: { 'font-weight': 600 } }, `Best ${Math.max(...runs.map(r => r.score))}`)), h('span.mute', `Played ${plural(runs.length, 'time')}, last ${runs.at(-1).score}`)) : h('p.mute', 'You haven’t played this version yet. Listen to it first if the tune is new to you.'));
  }
  const back = ib('back', 'Back to songs', () => ctx.back('songs'), { kind: '' });
  fill(el, h('div.songpage',
    h('section.cover.gold-field', h('div.row.between', { style: { margin: '0 0 0 -12px' } }, back, heart),
      h('h1.d0', { style: { 'font-size': s.title.length > 22 ? '46px' : '60px', 'overflow-wrap': 'break-word' } }, s.title),
      h('div', h('p.big', { style: { 'font-weight': 700 } }, s.composer), s.origin && s.origin !== s.composer ? h('p', ctx.tx(s.origin)) : null), h('p.big', { style: { 'max-width': '36ch' } }, ctx.tx(s.blurb)), h('div.row', level(s.level), facts), paper),
    h('section.opts',
      resume ? h('div.note-msg', h('div.grow', h('b', 'You were in the middle of this song'), h('div', `The page was reloaded at ${resume.bar != null ? `bar ${resume.bar}` : 'the start'}.`)), btn('Continue', () => ctx.go(resume.kind === 'sheet' ? 'sheet' : 'live', { ...resume.params, songId, versionId: resume.versionId }), { kind: 'gold sm' })) : null,
      s.versionOrder.length > 1 ? h('div', h('h2.d3', { style: { 'margin-bottom': '12px' } }, 'Version'), vers) : null,
      history,
      h('button.mode.live', { type: 'button', onclick: () => ctx.go('live', { songId, versionId: v }) }, h('h2.d2', 'Play live'), h('span.go', icon('play', 30)), h('p', 'Remisolo listens, shows every note as you play it and gives you a score. A mistake never stops the song.')),
      h('button.mode.sheetm', { type: 'button', onclick: () => ctx.go('sheet', { songId, versionId: v }) }, h('h2.d2', 'Practise alone'), h('span.go', icon('book', 28)), h('p', 'Just the sheet music. The microphone is off, nothing is judged and there is no score.')),
      h('div.row.wrap', btn('Listen to it', () => ctx.go('live', { songId, versionId: v, demo: true }), { icon: 'ear', kind: 'soft' }), mine.some(r => r.hasTake) ? btn('Last replay', () => { const r = mine.filter(x => x.hasTake).at(-1); ctx.go('replay', { songId, versionId: r.versionId, takeId: r.id, hands: r.hands }); }, { icon: 'restart', kind: 'soft' }) : null))));
  draw();
}
