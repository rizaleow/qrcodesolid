import { describe, expect, it } from 'vitest';
import { toSVGString } from '../src/export';
import { event, geo, mailto, mecard, sms, tel, vcard, wifi } from '../src/payload';
import { decodeSVG, decodeSVGZxing } from './scan';

const start = new Date(Date.UTC(2026, 11, 6, 10, 0, 0));
const end = new Date(Date.UTC(2026, 11, 6, 11, 30, 0));

describe('payload builders', () => {
  it('wifi escapes and defaults auth', () => {
    expect(wifi({ ssid: 'My;Net', password: 'p"a:ss\\' })).toBe(
      'WIFI:T:WPA;S:My\\;Net;P:p\\"a\\:ss\\\\;;',
    );
    expect(wifi({ ssid: 'x' })).toContain('T:nopass');
    expect(wifi({ ssid: 'x', password: 'y', hidden: true })).toBe('WIFI:T:WPA;S:x;P:y;H:true;;');
    expect(wifi({ ssid: 'x', password: 'y', auth: 'nopass' })).toBe('WIFI:T:nopass;S:x;;');
  });

  it('vcard escapes values and joins with CRLF', () => {
    const v = vcard({
      name: { first: 'Ann', last: 'Lee, Jr' },
      org: 'A;B',
      phone: ['1', '2'],
      note: 'l1\nl2',
    });
    expect(v.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
    expect(v.endsWith('END:VCARD')).toBe(true);
    expect(v).toContain('N:Lee\\, Jr;Ann;;;');
    expect(v).toContain('FN:Ann Lee\\, Jr');
    expect(v).toContain('ORG:A\\;B');
    expect(v).toContain('TEL:1\r\nTEL:2');
    expect(v).toContain('NOTE:l1\\nl2');
  });

  it('mecard escapes', () => {
    expect(mecard({ name: 'Lee,Ann', phone: '1;2', email: 'a@b.c' })).toBe(
      'MECARD:N:Lee\\,Ann;TEL:1\\;2;EMAIL:a@b.c;;',
    );
  });

  it('mailto percent-encodes', () => {
    expect(mailto({ to: ['a@b.c', 'd@e.f'], subject: 'hi there', body: 'x&y', cc: 'c@d.e' })).toBe(
      'mailto:a@b.c,d@e.f?subject=hi%20there&body=x%26y&cc=c@d.e',
    );
    expect(mailto({ to: 'a@b.c' })).toBe('mailto:a@b.c');
  });

  it('sms, tel, geo', () => {
    expect(sms({ to: '+1', body: 'yo' })).toBe('SMSTO:+1:yo');
    expect(tel('+123')).toBe('tel:+123');
    expect(geo({ lat: 1.5, lng: -2 })).toBe('geo:1.5,-2');
    expect(geo({ lat: 1, lng: 2, altitude: 3, query: 'a b' })).toBe('geo:1,2,3?q=a%20b');
  });

  it('event formats UTC and all-day', () => {
    const e = event({ title: 'A, B', start, end, location: 'x;y', description: 'l1\nl2' });
    expect(e).toBe(
      [
        'BEGIN:VEVENT',
        'SUMMARY:A\\, B',
        'DTSTART:20261206T100000Z',
        'DTEND:20261206T113000Z',
        'LOCATION:x\\;y',
        'DESCRIPTION:l1\\nl2',
        'END:VEVENT',
      ].join('\r\n'),
    );
    const day = new Date(2026, 11, 6, 10);
    expect(event({ title: 't', start: day, allDay: true })).toContain(
      'DTSTART;VALUE=DATE:20261206',
    );
  });

  it('vcard ADR keeps structural semicolons', () => {
    const v = vcard({ name: { first: 'A' }, address: '1 Main St, Apt 2; Rear' });
    expect(v).toContain('\r\nADR:;;1 Main St\\, Apt 2\\; Rear;;;;\r\n');
  });

  it('tel strips separators and validates', () => {
    expect(tel('+1 (555) 123-4567')).toBe('tel:+15551234567');
    expect(tel('555.123.4567')).toBe('tel:5551234567');
    expect(() => tel('')).toThrow(TypeError);
    expect(() => tel('+')).toThrow(TypeError);
    expect(() => tel('55a')).toThrow(TypeError);
  });

  it('geo rejects non-finite altitude', () => {
    expect(() => geo({ lat: 0, lng: 0, altitude: Infinity })).toThrow(TypeError);
  });

  it('all-day DTEND is the exclusive next day', () => {
    const day = new Date(2026, 11, 6, 10);
    expect(event({ title: 't', start: day, allDay: true })).toContain('DTEND;VALUE=DATE:20261207');
    const e = event({ title: 't', start: day, end: new Date(2026, 11, 6, 11), allDay: true });
    expect(e).toContain('DTEND;VALUE=DATE:20261207');
    const multi = new Date(2026, 11, 31, 1);
    expect(event({ title: 't', start: day, end: multi, allDay: true })).toContain(
      'DTEND;VALUE=DATE:20270101',
    );
  });

  it('rejects bad input', () => {
    expect(() => wifi({ ssid: '' })).toThrow(TypeError);
    expect(() => geo({ lat: NaN, lng: 0 })).toThrow(TypeError);
    expect(() => geo({ lat: 91, lng: 0 })).toThrow(TypeError);
    expect(() => geo({ lat: 0, lng: -181 })).toThrow(TypeError);
    expect(() => event({ title: 't', start: new Date('x') })).toThrow(TypeError);
    expect(() => event({ title: 't', start, end: new Date('x') })).toThrow(TypeError);
  });

  const all: Record<string, string> = {
    wifi: wifi({ ssid: 'My;Net', password: 'p"a:ss' }),
    vcard: vcard({ name: { first: 'Ann', last: 'Lee' }, phone: '123', email: 'a@b.c' }),
    mecard: mecard({ name: 'Ann', phone: '123' }),
    mailto: mailto({ to: 'a@b.c', subject: 'hi there' }),
    sms: sms({ to: '+1', body: 'yo' }),
    tel: tel('+123'),
    geo: geo({ lat: 1.5, lng: -2 }),
    event: event({ title: 'Party', start, end }),
  };

  for (const [name, value] of Object.entries(all)) {
    it(`${name} round-trips through jsQR and ZXing`, async () => {
      const svg = toSVGString({ value, resolveColors: true });
      expect(decodeSVG(svg)).toBe(value);
      expect(await decodeSVGZxing(svg)).toBe(value);
    });
  }
});
