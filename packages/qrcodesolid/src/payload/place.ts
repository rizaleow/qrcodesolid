import { escapeText } from './escape.ts';

export function geo(o: { lat: number; lng: number; altitude?: number; query?: string }): string {
  if (!Number.isFinite(o.lat) || o.lat < -90 || o.lat > 90) throw new TypeError('geo: bad lat');
  if (!Number.isFinite(o.lng) || o.lng < -180 || o.lng > 180) throw new TypeError('geo: bad lng');
  if (o.altitude !== undefined && !Number.isFinite(o.altitude))
    throw new TypeError('geo: bad altitude');
  const alt = o.altitude === undefined ? '' : `,${o.altitude}`;
  const query = o.query ? `?q=${encodeURIComponent(o.query)}` : '';
  return `geo:${o.lat},${o.lng}${alt}${query}`;
}

function checked(d: Date, name: string): Date {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) throw new TypeError(`event: bad ${name}`);
  return d;
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const pad = (n: number, width = 2) => String(n).padStart(width, '0');
// A date-only value is a calendar day, so it uses local fields, not the UTC day.
const day = (d: Date) => `${pad(d.getFullYear(), 4)}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

export function event(o: {
  title: string;
  start: Date;
  end?: Date;
  location?: string;
  description?: string;
  allDay?: boolean;
}): string {
  const start = checked(o.start, 'start');
  const end = o.end && checked(o.end, 'end');
  const time = (key: string, d: Date) =>
    o.allDay ? `${key};VALUE=DATE:${day(d)}` : `${key}:${stamp(d)}`;
  const lines = ['BEGIN:VEVENT', `SUMMARY:${escapeText(o.title)}`, time('DTSTART', start)];
  if (o.allDay) {
    // iCal all-day DTEND is exclusive: use the day after the last day.
    const last = end ?? start;
    lines.push(time('DTEND', new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1)));
  } else if (end) lines.push(time('DTEND', end));
  if (o.location) lines.push(`LOCATION:${escapeText(o.location)}`);
  if (o.description) lines.push(`DESCRIPTION:${escapeText(o.description)}`);
  lines.push('END:VEVENT');
  return lines.join('\r\n');
}
