// Tells the tablet what kind of sound the app makes. One place decides, because the wrong kind silences an open microphone.
const listening = new WeakSet();
const set = (nav, kind) => { try { if (nav?.audioSession && nav.audioSession.type !== kind) nav.audioSession.type = kind; } catch { /* older browsers */ } };

/** The app only plays: sound also with the mute switch on. Does nothing while the microphone is open or opening. */
export function playSession(nav) { if (nav && !listening.has(nav)) set(nav, 'playback'); }
/** The microphone is about to open. kind: 'auto' leaves the choice to the browser. */
export function micSession(nav, kind = 'auto') { if (nav) { listening.add(nav); set(nav, kind); } }
/** The microphone is closed. */
export function endMicSession(nav) { if (nav) { listening.delete(nav); set(nav, 'playback'); } }
