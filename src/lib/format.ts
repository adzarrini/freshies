// TODO: a settings toggle for metric units (cm, °C, km/h). Everything is formatted here so that's one change.

export function snow(inches: number): string {
  if (inches < 0.05) return '0″';
  if (inches < 10) return `${inches.toFixed(1).replace(/\.0$/, '')}″`;
  return `${Math.round(inches)}″`;
}

export const temp = (f: number) => `${Math.round(f)}°`;
export const wind = (mph: number) => `${Math.round(mph)} mph`;
export const feet = (ft: number) => `${ft.toLocaleString('en-US')} ft`;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** `time` is a local-midnight unix timestamp; adding the offset gives the resort's local calendar day. */
export function dayLabel(time: number, utcOffsetSeconds: number, index: number): string {
  if (index === 0) return 'Today';
  return DAYS[new Date((time + utcOffsetSeconds) * 1000).getUTCDay()];
}

export function ago(ms: number | null, now = Date.now()): string {
  if (!ms) return 'never';
  const min = Math.round((now - ms) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  return `${h} hr${h === 1 ? '' : 's'} ago`;
}


/** A unix time as the resort's local clock time, e.g. "5 PM" or "Tue 7 AM" when not today. */
export function clock(unix: number, utcOffsetSeconds: number, nowMs = Date.now()): string {
  const local = new Date((unix + utcOffsetSeconds) * 1000);
  const today = new Date(nowMs + utcOffsetSeconds * 1000);
  const h = local.getUTCHours();
  const time = `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
  return local.getUTCDate() === today.getUTCDate() ? time : `${DAYS[local.getUTCDay()]} ${time}`;
}
