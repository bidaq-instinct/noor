import { describe, expect, it } from 'vitest';
import { savedLabel } from './DownloadsPage';

describe('savedLabel', () => {
  it('never renders a bare Arabic-Indic zero', () => {
    expect(savedLabel(0)).toBe('مفيش سور محمّلة');
    expect(savedLabel(0)).not.toContain('0');
  });

  it('uses Arabic dual and plural forms', () => {
    expect(savedLabel(1)).toBe('سورة واحدة');
    expect(savedLabel(2)).toBe('سورتين');
    expect(savedLabel(7)).toBe('7 سور');
    expect(savedLabel(40)).toBe('40 سورة');
  });
});
