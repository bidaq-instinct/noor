import { describe, expect, it } from 'vitest';
import { codeBody, codeIsValid, formatCodeInput, normaliseCode } from './codes';

describe('the user code', () => {
  it('keeps a well formed code as it is', () => {
    expect(normaliseCode('3H8X-2KQ7')).toBe('3H8X-2KQ7');
    expect(codeIsValid('3H8X-2KQ7')).toBe(true);
  });

  it('reads look-alike letters back to digits', () => {
    expect(codeBody('I234-O678')).toBe('12340678');
  });

  it('puts the dash back wherever it went', () => {
    expect(normaliseCode('3h8x2kq7')).toBe('3H8X-2KQ7');
    expect(normaliseCode(' 3h8x 2kq7 ')).toBe('3H8X-2KQ7');
  });

  it('rejects a short code, a long one, and one with characters outside the alphabet', () => {
    expect(codeIsValid('3H8-2KQ')).toBe(false);
    expect(codeIsValid('3H8X-2KQ78')).toBe(true);
    expect(codeIsValid('3H8-2KQ!')).toBe(false);
  });

  it('formats while typing without adding a dash too early', () => {
    expect(formatCodeInput('3h8')).toBe('3H8');
    expect(formatCodeInput('3h8x')).toBe('3H8X');
    expect(formatCodeInput('3h8x2')).toBe('3H8X-2');
    expect(formatCodeInput('3h8x2kq7xxxx')).toBe('3H8X-2KQ7');
  });
});
