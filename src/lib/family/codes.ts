/**
 * The user code: eight characters in two groups of four, Crockford base32.
 *
 * The alphabet leaves out I, L, O and U, and reading maps them back to the
 * digits they look like, so a code copied off a screen by eye still resolves.
 * The dash is presentation only: it is dropped before the code is compared.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LEN = 8;

/** Reading a code: uppercase, look-alikes folded, everything else dropped. */
export function normaliseCode(raw: string): string {
  const folded = raw
    .toUpperCase()
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, CODE_LEN);
  return folded.length > 4 ? `${folded.slice(0, 4)}-${folded.slice(4)}` : folded;
}

/** The ten characters, without the dash. */
export const codeBody = (code: string): string => normaliseCode(code).replace('-', '');

export function codeIsValid(code: string): boolean {
  const body = codeBody(code);
  if (body.length !== CODE_LEN) return false;
  for (const ch of body) if (!ALPHABET.includes(ch)) return false;
  return true;
}

/** What the code field shows while it is being typed. */
export function formatCodeInput(raw: string): string {
  const body = raw
    .toUpperCase()
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, CODE_LEN);
  return body.length > 4 ? `${body.slice(0, 4)}-${body.slice(4)}` : body;
}
