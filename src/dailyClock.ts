const RESET_HOUR_UTC = 12;
const DAY_MS = 24 * 60 * 60 * 1000;

/** PLAYGROUND matchday: noon UTC to noon UTC, independent of visitor timezone. */
export function getPlaygroundDayKey(now = Date.now()): string {
  return new Date(now - RESET_HOUR_UTC * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Epoch milliseconds for the next noon-UTC daily reset. */
export function getNextPlaygroundReset(now = Date.now()): number {
  const date = new Date(now);
  const todayNoon = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), RESET_HOUR_UTC);
  return todayNoon > now ? todayNoon : todayNoon + DAY_MS;
}

/** Matchday labels used by the Locker Room history charts. */
export function getPlaygroundDaysAgo(offset: number, now = Date.now()): string {
  const day = new Date(now - RESET_HOUR_UTC * 60 * 60 * 1000);
  day.setUTCHours(12, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - Math.max(0, Math.floor(offset)));
  return day.toISOString().slice(0, 10);
}
