// Starts the app: loads everything up front, builds the shared context, shows the first screen.
const splash = document.getElementById('splash'), splashText = document.getElementById('splash-text');
const progress = p => document.querySelectorAll('.sk i').forEach((k, i) => k.style.setProperty('--p', Math.max(0, Math.min(1, p * 8 - i))));
const theme = t => { document.documentElement.dataset.theme = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; };
theme('auto');

// An early test version left a page cache behind; nothing uses it any more.
navigator.serviceWorker?.getRegistrations?.().then(l => l.forEach(r => r.unregister())).catch(() => {});

function failed(e) {
  console.error(e);
  splashText.replaceChildren('Part of the app did not arrive. Check the internet connection, then ', Object.assign(document.createElement('button'), { textContent: 'try again', className: 'link', onclick: () => location.reload() }), '.');
}

try {
  progress(0.05);
  const [engine, sound, music, coachMod, shell] = await Promise.all([
    import('./engine/index.js'), import('./audio/index.js'), import('./music/index.js'), import('./coach/index.js'), import('./ui/shell.js'),
    document.fonts.load('20px Display'), document.fonts.load('17px Text')
  ]);
  progress(0.3);
  const coach = await coachMod.createCoach({ music, now: () => new Date(), store: await coachMod.openStore() });
  progress(0.4);
  const audio = sound.createAudio();
  let soundProblem = false;
  try { await audio.load(p => progress(0.4 + 0.6 * p)); } catch (e) { console.warn('Sounds did not load', e); soundProblem = true; }
  const input = engine.createInput({ getSettings: () => { const s = coach.settings; return { ...s, micOffsetMs: s.micOffsetMs ?? undefined }; },   // not measured yet: the engine uses its own estimate
     getPlaying: () => audio.sounding?.() ?? [], getSound: () => audio.context });
  progress(1);
  shell.start({ music, coach, audio, input, theme, soundProblem });
  splash.style.opacity = '0';
  setTimeout(() => splash.remove(), 320);
} catch (e) { failed(e); }
