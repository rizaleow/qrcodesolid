import { toList } from './escape.ts';

const encode = (s: string) => encodeURIComponent(s).replace(/%40/g, '@');

export function mailto(o: {
  to: string | string[];
  subject?: string;
  body?: string;
  cc?: string | string[];
  bcc?: string | string[];
}): string {
  const addresses = (v: string | string[]) => toList(v).map(encode).join(',');
  const params = (
    [
      ['subject', o.subject && encode(o.subject)],
      ['body', o.body && encode(o.body)],
      ['cc', o.cc && addresses(o.cc)],
      ['bcc', o.bcc && addresses(o.bcc)],
    ] as const
  ).flatMap(([k, v]) => (v ? [`${k}=${v}`] : []));
  return `mailto:${addresses(o.to)}${params.length ? `?${params.join('&')}` : ''}`;
}

export const sms = (o: { to: string; body?: string }): string =>
  `SMSTO:${o.to}${o.body ? `:${o.body}` : ''}`;

export function tel(number: string): string {
  const cleaned = number.replace(/[\s\-.()]/g, '');
  if (!/^\+?\d+$/.test(cleaned)) throw new TypeError('tel: expected digits and a leading +');
  return `tel:${cleaned}`;
}
