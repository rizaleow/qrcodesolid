import { escapeText, escapeWifi, toList } from './escape.ts';

export function wifi(o: {
  ssid: string;
  password?: string;
  auth?: 'WPA' | 'WEP' | 'nopass';
  hidden?: boolean;
}): string {
  if (!o.ssid) throw new TypeError('wifi: ssid is required');
  const auth = o.auth ?? (o.password ? 'WPA' : 'nopass');
  const password = o.password && auth !== 'nopass' ? `P:${escapeWifi(o.password)};` : '';
  return `WIFI:T:${auth};S:${escapeWifi(o.ssid)};${password}${o.hidden ? 'H:true;' : ''};`;
}

export function vcard(o: {
  name: { first?: string; last?: string };
  org?: string;
  title?: string;
  phone?: string | string[];
  email?: string | string[];
  url?: string;
  address?: string;
  note?: string;
}): string {
  const { first = '', last = '' } = o.name;
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeText(last)};${escapeText(first)};;;`,
    `FN:${escapeText([first, last].filter(Boolean).join(' '))}`,
  ];
  const add = (key: string, value?: string) => value && lines.push(`${key}:${escapeText(value)}`);
  add('ORG', o.org);
  add('TITLE', o.title);
  for (const p of toList(o.phone)) add('TEL', p);
  for (const e of toList(o.email)) add('EMAIL', e);
  add('URL', o.url);
  if (o.address) lines.push(`ADR:;;${escapeText(o.address)};;;;`);
  add('NOTE', o.note);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

export function mecard(o: {
  name: string;
  phone?: string;
  email?: string;
  url?: string;
  address?: string;
  note?: string;
}): string {
  const fields: [string, string | undefined][] = [
    ['N', o.name],
    ['TEL', o.phone],
    ['EMAIL', o.email],
    ['URL', o.url],
    ['ADR', o.address],
    ['NOTE', o.note],
  ];
  const body = fields.flatMap(([k, v]) => (v ? [`${k}:${escapeWifi(v)};`] : []));
  return `MECARD:${body.join('')};`;
}
