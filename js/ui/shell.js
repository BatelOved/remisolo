// The frame around all screens: navigation, theme, shared context, celebrations.
import { h, fill, createScope } from './dom.js';
import { icon } from './icons.js';
import { appMark } from './art.js';
import { toast, dialog, btn, closeDialogs } from './widgets.js';
import { createListening, PROBLEM } from './listen.js';
import { cheer, endCheer } from './cheer.js';
import { label, midiOf } from '../core/notation.js';
import { tellApart } from './words.js';
import * as home from './home.js';
import * as path from './path.js';
import * as songs from './songs.js';
import * as live from './live.js';
import * as sheet from './sheet.js';
import * as results from './results.js';
import * as practice from './practice.js';
import * as free from './free.js';
import * as progressScreen from './progress.js';
import * as settings from './settings.js';
import * as welcome from './welcome.js';
import * as check from './pianocheck.js';

const SCREENS = {
  today: home.screen, path: path.screen, lesson: path.lesson, songs: songs.screen, song: songs.song, live: live.screen, sheet: sheet.screen, results: results.screen, replay: results.replay,
  practice: practice.screen, notes: practice.notes, reading: practice.reading, ear: practice.ear, warmups: practice.warmups, free: free.screen, progress: progressScreen.screen, settings: settings.screen, welcome: welcome.screen, check: check.screen
};
const NAV = [['today', 'Today', 'today', 1], ['path', 'Path', 'path', 1], ['songs', 'Songs', 'songs', 0], ['practice', 'Practice', 'practice', 1], ['progress', 'Progress', 'progress', 1], ['settings', 'Settings', 'settings', 0]];
const PARENT = { song: 'songs' };
const FULL = new Set(['lesson', 'live', 'sheet', 'results', 'replay', 'notes', 'reading', 'ear', 'free', 'welcome', 'check']);
const PLACE = 'remisolo.place';

export function start({ music, coach, audio, input, theme, soundProblem }) {
  const app = document.getElementById('app'), stageEl = h('main.stage');
  const navButtons = new Map();
  const rail = h('nav.rail', { 'aria-label': 'Main' }, h('div.mark', appMark(42)),
    h('div.nav', NAV.map(([id, text, ic, b]) => { const el = h('button', { type: 'button', class: b ? 'b' : '', onclick: () => ctx.go(id) }, icon(ic, 26), text); navButtons.set(id, el); return el; })));
  app.append(rail, stageEl);
  const songById = new Map(music.songs.map(s => [s.id, s])), warmupById = new Map(music.warmups.map(s => [s.id, s])), lessonById = new Map(music.lessons.map(l => [l.id, l]));

  let current = null, stack = [];
  const ctx = {
    music, coach, audio, input, songById, warmupById, lessonById, soundProblem,
    get settings() { return coach.settings; },
    get names() { return coach.settings.noteNames; },
    set: patch => coach.setSettings(patch),
    /** Text from lessons, songs and the coach: {C4} becomes Do or C. */
    tx: s => String(s ?? '').replace(/\{[A-G][#b]?\d\}(?:(?:, | and | or |, and )\{[A-G][#b]?\d\})+/g, list => {
      const notes = [...list.matchAll(/\{([^}]+)\}/g)].map(m => m[1]), midis = notes.map(midiOf), said = tellApart(midis, m => label(notes[midis.indexOf(m)], ctx.names)); let i = 0;
      return list.replace(/\{[^}]+\}/g, () => said[i++]);
    }).replace(/\{([A-G](?:#|b|n)?\d?)\}/g, (_, n) => label(n, ctx.names)),
    note: (m, octave) => label(m, ctx.names, octave),
    toast, dialog,
    go(name, params = {}, { replace = false } = {}) {
      closeDialogs();
      if (current && !replace && !NAV.some(n => n[0] === name)) stack.push({ name: current.name, params: current.params });
      if (NAV.some(n => n[0] === name)) stack = [];
      show(name, params);
    },
    back(fallback = 'today') { closeDialogs(); const p = stack.pop(); if (p) show(p.name, p.params); else show(fallback, {}); },
    /** Remembers where the learner was, for an accidental reload. */
    remember(data) { try { if (data) sessionStorage.setItem(PLACE, JSON.stringify({ ...data, at: Date.now() })); else sessionStorage.removeItem(PLACE); } catch { /* storage may be off */ } },
    async connectCable() {
      let r; const slow = setTimeout(() => toast('Looking for the piano. If the browser asks, choose Allow.', 7000), 900);
      try { r = await input.connectCable(); } catch { r = 'refused'; }
      clearTimeout(slow);
      if (r === 'connected') { ctx.set({ cableUsed: true }); toast('Cable connected. The microphone stays off.'); }
      else if (r === 'none') return await cableHelp('No piano found on the cable yet') ?? r;
      else if (r === 'refused') return await cableHelp('The browser did not allow the cable') ?? r;
      else if (r === 'no-answer') return await cableHelp(PROBLEM['no-answer'].title, PROBLEM['no-answer'].text) ?? r;
      else return await cableHelp('This browser cannot use a cable') ?? r;
      return r;
    },
    /** Keeps the screen awake until the scope closes. */
    wake(scope) {
      let lock = null, done = false;
      const get = () => navigator.wakeLock?.request('screen').then(l => { if (done) l.release().catch(() => {}); else lock = l; }).catch(() => {});
      get(); scope.on(document, 'visibilitychange', () => { if (!document.hidden && !done) get(); });
      scope.defer(() => { done = true; lock?.release().catch(() => {}); });
    },
    /** Opens what a plan item, insight or refresher points at. */
    open(item) {
      const t = item.target ?? {}, meta = { planId: item.id };
      if (item.kind === 'song') return ctx.go(t.mode === 'practice' ? 'sheet' : 'live', { songId: t.songId, versionId: t.versionId, hands: t.hands, tempoPct: t.tempoPct, loop: t.loop, wait: t.wait, click: t.click, ...meta });
      if (item.kind === 'warmup') return t.warmupId ? ctx.go('live', { warmupId: t.warmupId, versionId: t.versionId, tempoPct: t.tempoPct, ...meta }) : ctx.go('warmups', {});
      if (item.kind === 'lesson') return ctx.go('lesson', { lessonId: t.lessonId, ...meta });
      if (item.kind === 'notes') return ctx.go('notes', { ...t, ...meta });
      if (item.kind === 'ear') return ctx.go('ear', { ...t, ...meta });
      if (item.kind === 'reading-test') return ctx.go('reading', meta);
      return ctx.go('free', meta);
    },
    cheerSoon: [],
    /** A screen says when its activity is over and its result is showing, so a celebration may come. */
    resting(yes) { if (!current) return; current.rest = yes; if (yes) celebrate(); }
  };
  ctx.listening = createListening(ctx);
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') globalThis.remisolo = ctx;   // for the automatic tests only

  async function cableHelp(title, first) {
    const pick = await dialog(close => [
      h('h2.d2', title), first ? h('p', first) : null,
      h('ol.prose', [
        'Switch the piano on.',
        'Connect its small USB port (micro USB, on the back) to the iPad. The cable must carry data; charging-only cables and some adapters do not.',
        'Open Remisolo in MIDIWeb Browser. Safari on iPad cannot use a piano cable.',
        'If it asks for permission, choose Allow.'
      ].map(t => h('li', t))),
      h('p.mute', 'Without a cable the microphone does the listening. Nothing else changes.'),
      h('div.acts', btn('Try again', () => close('again'), { icon: 'cable', kind: 'gold' }), btn('Close', () => close(null), { kind: 'soft' }))
    ], { label: title });
    return pick === 'again' ? ctx.connectCable() : null;
  }

  function show(name, params) {
    if (!SCREENS[name]) name = 'today';
    const old = current;
    endCheer(); old?.scope.close(); audio.stopAll?.();
    ctx.listening.reset();
    const scope = createScope(), el = h('div.screen.in', { 'data-screen': name, tabindex: '-1' });
    current = { name, params, scope, rest: !FULL.has(name) || name === 'results' };
    app.classList.toggle('full', FULL.has(name));
    navButtons.forEach((b, id) => { if (id === (PARENT[name] ?? (name === 'warmups' ? 'practice' : name))) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    stageEl.replaceChildren(el);
    ctx.remember(null);
    try { SCREENS[name](ctx, el, scope, params); } catch (e) { console.error(e); fill(el, h('div.page', h('h1.d1', 'Something went wrong here'), h('p.big', { style: { margin: '16px 0 24px' } }, 'Your progress is safe. Go back and try again.'), btn('Back to today', () => ctx.go('today')))); }
    el.focus({ preventScroll: true });
    if (current.rest) celebrate();
  }

  // Celebrations wait until the learner is not playing.
  coach.on('celebrate', c => { ctx.cheerSoon.push(c); if (current?.rest) celebrate(); });
  let cheering = false;
  async function celebrate() {
    if (cheering) return; cheering = true;
    await new Promise(r => setTimeout(r, FULL.has(current.name) ? 900 : 250));   // the result is seen first
    if (!current.rest) { cheering = false; return; }
    const list = ctx.cheerSoon.splice(0), day = list.find(c => c.kind === 'day'), badges = list.filter(c => c.kind === 'badge');
    if (day) await cheer(ctx, day);
    if (badges.length === 1) await cheer(ctx, badges[0]);
    if (badges.length > 1) await cheer(ctx, { kind: 'badge', title: `${badges.length} new badges`, text: badges.map(b => ctx.tx(b.title)).join(', ') });
    for (const c of list.filter(x => x.kind === 'goal')) { toast(`Weekly goal reached: ${ctx.tx(c.text)}. ${c.bonus} bonus points.`, 4200, { top: true }); await new Promise(r => setTimeout(r, 1800)); }
    cheering = false;
    if (ctx.cheerSoon.length && current.rest) celebrate();
  }
  ctx.celebrate = celebrate;

  coach.on('storage', p => { if (p) toast(p.text, 9000); });
  coach.on('change', e => { if (e.what === 'settings' || e.what === 'other-tab' || e.what === 'import') look(); });
  const look = () => { const s = coach.settings; theme(s.theme); document.documentElement.dataset.motion = s.lessMotion ? 'less' : ''; audio.setVolume?.(s.sound === false ? 0 : (s.volume ?? 80) / 100); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look);
  look();
  const flush = () => { if (document.hidden) coach.flush?.(); };
  document.addEventListener('visibilitychange', flush); addEventListener('pagehide', () => coach.flush?.());
  document.addEventListener('gesturestart', e => e.preventDefault());
  // A cable that was used before is looked for again at the first tap, silently.
  document.addEventListener('pointerup', () => audio.unlock(), { once: true });
  if (coach.settings.cableUsed) document.addEventListener('pointerup', () => { input.connectCable().catch(() => {}); }, { once: true });

  let place = null; try { place = JSON.parse(sessionStorage.getItem(PLACE)); } catch { /* none */ }
  if (!coach.settings.onboarded) show('welcome', {});
  else if (place && Date.now() - place.at < 45 * 60000 && place.songId && songById.has(place.songId)) show('song', { songId: place.songId, resume: place });
  else show('today', {});
  if (coach.storageProblem) toast(coach.storageProblem.text, 9000);
  if (soundProblem) dialog(close => [h('h2.d2', 'Some sounds did not arrive'), h('p', 'You can still play and read, but parts of the app will be silent. Check the internet connection and load them again.'),
    h('div.acts', btn('Load again', () => location.reload(), { kind: 'gold' }), btn('Go on without', () => close(), { kind: 'soft' }))], { label: 'Some sounds did not arrive' });
}
