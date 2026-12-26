// Calendar days as 'YYYY-MM-DD' strings. A day is decided once, when practice starts, and stored,
// so later time zone or daylight-saving changes never move past practice to another day.
export const MIN = 60000, DAY = 86400000;

/** Minutes east of UTC for a Date. */
export const offsetOf = date => -date.getTimezoneOffset();
export const dayAt = (ms, offset) => new Date(ms + offset * MIN).toISOString().slice(0, 10);
const known = new Map();
const utc = day => { let t = known.get(day); if (t === undefined) { t = Date.parse(day + 'T00:00:00Z'); if (known.size < 20000) known.set(day, t); } return t; };
export const isDay = s => typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s;
export const addDays = (day, n) => new Date(utc(day) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (from, to) => Math.round((utc(to) - utc(from)) / DAY);
/** Monday of the week that contains the day. */
export const mondayOf = day => addDays(day, -((new Date(utc(day)).getUTCDay() + 6) % 7));

/** Small repeatable random generator, seeded by a string, so a plan is the same however often it is asked for. */
export function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = h + 0x6D2B79F5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function newId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return [...c.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
}
