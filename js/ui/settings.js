// Settings, sound check, cable, backup, privacy and help.
import { h, fill } from './dom.js';
import { icon } from './icons.js';
import { btn, dialog, segmented, setrow, stepper, toggle, link } from './widgets.js';
import { soundCheck } from './soundcheck.js';
import { PROBLEM, problemOf } from './listen.js';
import { restored } from './words.js';

/** A day in words, or nothing when the stored value is no day that has been. */
const dated = at => { const d = new Date(at ?? NaN); return Number.isFinite(at) && at > 1.5e12 && at < Date.now() + 864e5 && !isNaN(d) ? d.toLocaleDateString('en', { day: 'numeric', month: 'long' }) : ''; };

export function screen(ctx, el, scope, params) {
  const s = () => ctx.settings, body = h('div');
  const tabs = [['general', 'General'], ['listening', 'Listening'], ['backup', 'Backup'], ['privacy', 'Privacy'], ['help', 'Help'], ['credits', 'Credits']];
  let tab = params.tab ?? 'general';
  const nav = h('nav', { 'aria-label': 'Settings sections' }, tabs.map(([id, t]) => h('button', { type: 'button', onclick: () => { tab = id; draw(); } }, t)));
  function draw() { [...nav.children].forEach((b, i) => { if (tabs[i][0] === tab) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); fill(body, SECTIONS[tab]()); }

  const SECTIONS = {
    general: () => [
      setrow('Note names', 'Used everywhere in the app', segmented([['solfege', 'Do Re Mi'], ['letters', 'C D E']], s().noteNames, v => ctx.set({ noteNames: v }), { label: 'Note names' })),
      setrow('Look', 'Automatic follows the iPad', segmented([['auto', 'Automatic'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']], s().theme, v => ctx.set({ theme: v }), { label: 'Look' })),
      setrow('Daily goal', 'The streak needs 15 minutes, whatever your goal is', stepper(s().dailyGoalMin, { min: 15, max: 60, step: 5, format: v => `${v} min`, label: 'daily goal', onchange: v => ctx.set({ dailyGoalMin: v }) })),
      setrow('Sound of the app', 'Songs, backing band and the keys on the screen', toggle(s().sound !== false, v => ctx.set({ sound: v }), 'Sound of the app')),
      setrow('Volume', null, stepper(s().volume ?? 80, { min: 10, max: 100, step: 10, format: v => `${v}%`, label: 'volume', onchange: v => { ctx.set({ volume: v }); ctx.audio.unlock(); ctx.audio.playNote(72, { velocity: 80, dur: 0.6 }); } })),
      setrow('Less movement', 'Calmer screens without animations', toggle(!!s().lessMotion, v => ctx.set({ lessMotion: v }), 'Less movement'))
    ],
    listening: () => {
      const st = ctx.input.status ?? {}, cable = st.source === 'cable';
      return [
        h('h2.d2', { style: { 'margin-bottom': '10px' } }, 'How Remisolo hears you'),
        setrow('Cable', cable ? `Connected${st.device ? `: ${st.device}` : ''}. The microphone stays off.` : 'Not connected. The cable is the most exact way to listen and always goes first.', cable ? h('span.pill.cable', icon('cable', 20), 'Connected') : btn('Connect', async () => { await ctx.connectCable(); if (!scope.closed) draw(); }, { icon: 'cable', kind: 'soft sm' })),
        setrow('Without a cable', 'Who listens when no cable is connected', segmented([['auto', 'Microphone', 'mic'], ['screen', 'Screen keys only', 'practice']], s().listenWith === 'screen' ? 'screen' : 'auto', v => { ctx.set({ listenWith: v }); draw(); }, { label: 'Without a cable' })),
        s().listenWith === 'screen' || cable ? null : setrow('Sound check', dated(s().checkedAt) ? `Last done ${dated(s().checkedAt)}. Repeat it when the iPad stands somewhere else.` : 'Teaches Remisolo how your piano sounds in this room. Takes half a minute.', btn('Start', () => soundCheck(ctx).then(() => { if (!scope.closed) draw(); }), { icon: 'mic', kind: 'soft sm' })),
        setrow('Check my piano', 'One minute: nine things to play, and a plain answer about what arrives', btn('Start', () => ctx.go('check'), { icon: 'practice', kind: 'soft sm' })),
        st.problem ? h('div.note-msg.bad', icon('info'), h('div.grow', h('b', PROBLEM[st.problem]?.title ?? 'Something is wrong'), h('p', problemOf(st.problem).text)), btn('Try again', () => st.problem === 'no-answer' ? ctx.connectCable().then(() => { if (!scope.closed) draw(); }) : soundCheck(ctx), { kind: 'gold sm' })) : null,
        setrow('Timing correction', 'If right notes are always marked early or late with the microphone', stepper(Math.round((s().micOffsetMs ?? 35) / 10) * 10, { min: -100, max: 300, step: 10, format: v => `${v} ms`, label: 'timing correction', onchange: v => ctx.set({ micOffsetMs: v }) }))
      ];
    },
    backup: () => backup(),
    privacy: () => h('div.prose', { style: { 'font-size': '18px' } }, h('h2.d2', { style: { 'margin-bottom': '16px' } }, 'Your playing stays on this iPad'), h('ul', [
      'The microphone is on only while you do something that needs listening. In menus, in Practice alone, on results, when paused and when you leave the page it is off.',
      'While a cable is connected the microphone is not used at all.',
      'Sound is examined in the iPad’s memory, moment by moment. It is never recorded, saved or sent.',
      'Recordings and replays keep only which key was pressed, when and how firmly.',
      'Your progress is saved only in this browser on this iPad. There is no account, no tracking and no advertising.',
      'Remisolo never contacts another service. Everything it needs comes from its own address when it opens.',
      'Whenever the microphone is on you see a gold label that says so, with a button to turn it off.'
    ].map(t => h('li', t))), h('p', { style: { 'margin-top': '20px' } }, 'The browser app you open Remisolo in has its own permissions. You can withdraw them at any time in the iPad’s Settings, under the name of that app.')),
    help: () => h('div.prose', { style: { 'font-size': '18px' } }, h('h2.d2', 'If something doesn’t work'), [
      ['I hear no sound', 'Turn the volume up and switch silent mode off: swipe down from the top right corner of the iPad and check the bell. Some browsers go quiet in silent mode. Then tap any button once, because sound may only start after a tap.'],
      ['The piano is not heard', 'Put the iPad on the music stand and do the sound check under Listening. Headphones in the piano switch its speakers off, so the microphone hears nothing. Keep other music and voices down.'],
      ['The wrong note is shown', 'With the microphone, very low notes, loud chords and noisy rooms are difficult. Notes that were not clear are marked as such and never lower your score. A cable solves this completely.'],
      ['The cable is not found', 'The cable must carry data, and Remisolo must be opened in MIDIWeb Browser. Switch the piano on first, then connect the cable, then tap Connect under Listening.'],
      ['The screen goes dark', 'Remisolo keeps the screen awake while you play. If it still turns dark, raise the time under Display & Brightness, Auto-Lock.'],
      ['I want to move to another iPad or browser', 'Progress belongs to one browser. Save a backup there and open it here, under Backup.']
    ].map(([q, a]) => [h('h3.d', q), h('p', a)])),
    credits: () => h('div.prose', h('h2.d2', { style: { 'margin-bottom': '14px' } }, 'Credits'),
      h('p', 'All songs are in the public domain. The arrangements were written for Remisolo.'),
      h('h3.d', 'Typefaces'), h('p', 'Special Gothic and Special Gothic Expanded One, © 2023 The Special Gothic Project Authors, SIL Open Font License 1.1.'), h('h3.d', 'Music symbols'), h('p', 'Derived from Bravura, © 2019 Steinberg Media Technologies GmbH, SIL Open Font License 1.1.'),
      h('div.row.wrap', { style: { 'margin-top': '10px' } }, link('Typeface license', () => license('assets/fonts/OFL-special-gothic.txt')), link('Music symbols license', () => license('vendor/bravura/OFL.txt'))),
      soundCredits(ctx))
  };
  async function license(path) {
    let text = 'The license text could not be loaded.'; try { const r = await fetch(path); if (r.ok) text = await r.text(); } catch { /* shown above */ }
    dialog(close => [h('h2.d2', 'License'), h('div', { style: { 'white-space': 'pre-wrap', font: '14px/1.5 var(--body)', 'max-height': '50vh', overflow: 'auto', background: 'var(--soft)', padding: '16px' } }, text), h('div.acts', btn('Close', () => close()))], { wide: true, label: 'License' });
  }
  const soundCredits = c => c.audio.credits ? [h('h3.d', 'Sounds'), h('p', c.audio.credits)] : null;

  function backup() {
    const make = () => { const o = ctx.coach.exportBackup(), json = JSON.stringify(o), name = `remisolo-backup-${o.day ?? new Date().toISOString().slice(0, 10)}.json`; return { json, name, file: new File([json], name, { type: 'application/json' }) }; };
    const done = t => { ctx.set({ backupAt: Date.now() }); ctx.toast(t); draw(); };
    const share = async () => { const { file } = make(); try { await navigator.share({ files: [file] }); done('Backup shared.'); } catch (e) { if (e.name !== 'AbortError') ctx.toast('Sharing didn’t work here. Try “Copy as text”.'); } };
    const download = () => { const { file, name } = make(), url = URL.createObjectURL(file), a = h('a', { href: url, download: name, style: { display: 'none' } }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); done('Look for the file under Downloads. If nothing arrived, use “Copy as text”.'); };
    const copy = async () => { const { json } = make(); try { await navigator.clipboard.writeText(json); done('Copied. Paste it into a note and keep it there.'); } catch { showText(json); } };
    const bring = async text => { try { const r = await ctx.coach.importBackup(text); ctx.toast(restored(r), 5000); draw(); } catch (e) { ctx.toast(e.message || 'This backup could not be read.', 6000); } };
    const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', class: 'sr', 'aria-label': 'Choose a backup file', tabindex: '-1', onchange: async () => { const f = file.files[0]; if (f) await bring(await f.text()); file.value = ''; } });
    const probe = new File(['{}'], 'x.json', { type: 'application/json' }); let canShare = false; try { canShare = !!navigator.canShare?.({ files: [probe] }); } catch { /* no */ }
    const problem = ctx.coach.storageProblem;
    return [
      problem ? h('div.note-msg.bad', { style: { 'margin-bottom': '20px' } }, icon('info'), h('p', problem.text)) : null,
      h('h2.d2', 'Keep a copy'), h('p', { style: { margin: '10px 0 18px', 'max-width': '56ch' } }, 'Your progress lives only in this browser. If the browser app is deleted, it is gone. A backup every few weeks keeps it safe.', dated(s().backupAt) ? h('b', ` Last backup: ${dated(s().backupAt)}.`) : ''),
      h('div.row.wrap', canShare ? btn('Save or share', share, { icon: 'share', kind: 'gold' }) : null, btn('Download file', download, { icon: 'download', kind: canShare ? 'soft' : 'gold' }), btn('Copy as text', copy, { icon: 'copy', kind: 'soft' })),
      h('h2.d2', { style: { 'margin-top': '44px' } }, 'Bring it back'), h('p', { style: { margin: '10px 0 18px', 'max-width': '56ch' } }, 'Adds what is missing here. Nothing is deleted and nothing is counted twice.'),
      h('div.row.wrap', btn('Choose a file', () => file.click(), { icon: 'upload', kind: 'soft' }), btn('Paste text', paste, { icon: 'edit', kind: 'soft' }), file)
    ];
    async function paste() {
      const text = await dialog(close => { const t = h('textarea.search', { rows: '7', 'aria-label': 'Backup text', placeholder: 'Paste the backup text here', style: { width: '100%', padding: '14px', resize: 'none' } }); return [h('h2.d2', 'Paste your backup'), t, h('div.acts', btn('Restore', () => close(t.value.trim()), { kind: 'gold' }), btn('Cancel', () => close(null), { kind: 'soft' }))]; }, { label: 'Paste your backup' });
      if (text) bring(text);
    }
  }
  const showText = json => dialog(close => { const t = h('textarea.search', { rows: '8', readonly: true, 'aria-label': 'Backup text', style: { width: '100%', padding: '14px', resize: 'none' } }); t.value = json; setTimeout(() => { t.focus(); t.select(); }, 50); return [h('h2.d2', 'Copy this text'), h('p', 'Select all of it, copy it and paste it into a note.'), t, h('div.acts', btn('Done', () => { close(); ctx.set({ backupAt: Date.now() }); }))]; }, { label: 'Backup text' });

  scope.listen(ctx.input, 'status', () => { if (tab === 'listening') draw(); });
  fill(el, h('div.page', h('h1.d1', { style: { 'margin-bottom': '30px' } }, 'Settings'), h('div.settings', nav, body))); draw();
}
