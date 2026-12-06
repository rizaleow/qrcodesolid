export const escapeWifi = (s: string) => s.replace(/[\\;,:"]/g, '\\$&');

export const escapeText = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

export const toList = (v: string | string[] | undefined) => (v === undefined ? [] : [v].flat());
