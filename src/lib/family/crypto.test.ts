import { describe, expect, it } from 'vitest';
import { randomSecret, sha256Hex } from './crypto';

describe('sha256Hex', () => {
  it('matches the published vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('handles the padding edges around one block', () => {
    expect(sha256Hex('a'.repeat(55))).toHaveLength(64);
    expect(sha256Hex('a'.repeat(56))).toHaveLength(64);
    expect(sha256Hex('a'.repeat(55))).not.toBe(sha256Hex('a'.repeat(56)));
  });

  it('is stable across a unicode payload', () => {
    expect(sha256Hex('بيتنا')).toHaveLength(64);
    expect(sha256Hex('بيتنا')).toBe(sha256Hex('بيتنا'));
  });
});

describe('randomSecret', () => {
  it('is 43 base64url characters, different every time', () => {
    const a = randomSecret();
    const b = randomSecret();
    expect(a).toHaveLength(43);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a).not.toBe(b);
  });
});
