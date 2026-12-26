import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EGYPT_BOUNDS,
  byDistance,
  distanceKm,
  formatDistance,
  geoUrl,
  mapsUrl,
  normaliseMosques,
} from './mosques';

const file = JSON.parse(readFileSync(new URL('../../public/data/mosques.json', import.meta.url), 'utf-8')) as {
  source: string;
  mosques: { id: string; name: string; city: string; lat: number; lng: number; address?: string }[];
};
const mosques = normaliseMosques(file);

describe('the shipped mosque list', () => {
  it('survives normalisation without losing anything', () => {
    expect(mosques).toHaveLength(file.mosques.length);
    expect(mosques.every((m) => m.name.trim().length > 0)).toBe(true);
  });

  it('keeps every mosque inside Egypt and every id unique', () => {
    for (const m of mosques) {
      expect(m.lat).toBeGreaterThanOrEqual(EGYPT_BOUNDS.minLat);
      expect(m.lat).toBeLessThanOrEqual(EGYPT_BOUNDS.maxLat);
      expect(m.lng).toBeGreaterThanOrEqual(EGYPT_BOUNDS.minLng);
      expect(m.lng).toBeLessThanOrEqual(EGYPT_BOUNDS.maxLng);
    }
    expect(new Set(mosques.map((m) => m.id)).size).toBe(mosques.length);
  });

  it('names where the coordinates came from', () => {
    expect(file.source).toContain('OpenStreetMap');
  });

  it('puts the Cairo mosques within the city and its new districts', () => {
    const cairo = { lat: 30.0444, lng: 31.2357 };
    for (const m of mosques.filter((x) => x.city === 'القاهرة')) {
      expect(distanceKm(cairo, m)).toBeLessThan(20);
    }
  });
});

describe('mosque helpers', () => {
  it('measures a known distance', () => {
    // Cairo tower to the Pyramids, about 15 km
    const km = distanceKm({ lat: 30.0459, lng: 31.2243 }, { lat: 29.9792, lng: 31.1342 });
    expect(km).toBeGreaterThan(11);
    expect(km).toBeLessThan(16);
  });

  it('sorts nearest first', () => {
    const sorted = byDistance(mosques, { lat: 30.0459, lng: 31.2627 });
    expect(sorted[0].id).toBe('azhar');
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].km).toBeGreaterThanOrEqual(sorted[i - 1].km);
  });

  it('writes distances the way a person reads them', () => {
    expect(formatDistance(0.45)).toBe('٤٥٠ م');
    expect(formatDistance(3.2)).toBe('٣٫٢ كم');
    expect(formatDistance(12.4)).toBe('١٢ كم');
    expect(formatDistance(Number.NaN)).toBe('');
  });

  it('builds a map link from the coordinates, not from a guess', () => {
    const url = mapsUrl({ lat: 30.0457539, lng: 31.2626775, name: 'الجامع الأزهر' });
    expect(url).toContain('30.0457539%2C31.2626775');
    expect(geoUrl({ lat: 30.0457539, lng: 31.2626775, name: 'الجامع الأزهر' })).toContain('geo:30.0457539,31.2626775');
  });

  it('drops junk and anything outside Egypt', () => {
    const out = normaliseMosques({
      mosques: [
        { id: 'a', name: 'مسجد', lat: 30, lng: 31 },
        { id: 'a', name: 'مكرر', lat: 30, lng: 31 },
        { id: 'b', name: '', lat: 30, lng: 31 },
        { id: 'c', name: 'خارج مصر', lat: 33.7, lng: 35.9 },
        { id: 'd', name: 'بلا إحداثيات' },
      ],
    });
    expect(out.map((m) => m.id)).toEqual(['a']);
  });
});
