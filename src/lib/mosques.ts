/**
 * المساجد — a small curated list of well-known mosques that ships with the app.
 *
 * Why a curated list and not "everything nearby": Noor works with no network at
 * runtime, so it cannot ask a map service what is around the reader. What it can
 * do is carry a short list of real mosques with real coordinates, sort it by how
 * far each one is from where the reader is standing, and hand off to the phone's
 * own map app when they want the full picture.
 *
 * Provenance: every coordinate in public/data/mosques.json was looked up in
 * OpenStreetMap (Nominatim, amenity=place_of_worship, Egypt) and is kept with
 * the address OpenStreetMap gave it. Nothing here is invented or approximated.
 */
import { toArabicDigits } from './format';

export interface Mosque {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  /** the address OpenStreetMap holds for it, as it came back */
  address?: string;
}

export interface MosqueData {
  source?: string;
  checkedAt?: string;
  mosques: Mosque[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Egypt's rough bounding box: anything outside it is a wrong lookup, not a mosque. */
export const EGYPT_BOUNDS = { minLat: 22, maxLat: 32, minLng: 24, maxLng: 37 };

/** Accepts anything a stored or fetched payload may hold, and drops what is not a mosque. */
export function normaliseMosques(value: unknown): Mosque[] {
  const list = isObject(value) && Array.isArray(value.mosques) ? value.mosques : Array.isArray(value) ? value : [];
  const out: Mosque[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    if (!isObject(raw)) continue;
    if (typeof raw.id !== 'string' || !raw.id || seen.has(raw.id)) continue;
    if (typeof raw.name !== 'string' || !raw.name.trim()) continue;
    if (typeof raw.lat !== 'number' || typeof raw.lng !== 'number') continue;
    if (!Number.isFinite(raw.lat) || !Number.isFinite(raw.lng)) continue;
    if (raw.lat < EGYPT_BOUNDS.minLat || raw.lat > EGYPT_BOUNDS.maxLat) continue;
    if (raw.lng < EGYPT_BOUNDS.minLng || raw.lng > EGYPT_BOUNDS.maxLng) continue;
    seen.add(raw.id);
    out.push({
      id: raw.id,
      name: raw.name.trim(),
      city: typeof raw.city === 'string' ? raw.city.trim() : '',
      lat: raw.lat,
      lng: raw.lng,
      ...(typeof raw.address === 'string' && raw.address.trim() ? { address: raw.address.trim() } : {}),
    });
  }
  return out;
}

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface MosqueWithDistance extends Mosque {
  km: number;
}

/** The list sorted by distance from one point, nearest first. */
export function byDistance(
  mosques: Mosque[],
  from: { lat: number; lng: number },
): MosqueWithDistance[] {
  return mosques
    .map((m) => ({ ...m, km: distanceKm(from, m) }))
    .sort((a, b) => a.km - b.km || a.name.localeCompare(b.name, 'ar'));
}

/** "٤٥٠ م" under a kilometre, "٣٫٢ كم" above it. */
export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '';
  if (km < 1) return `${toArabicDigits(Math.max(10, Math.round((km * 1000) / 10) * 10))} م`;
  const rounded = km < 10 ? Math.round(km * 10) / 10 : Math.round(km);
  return `${toArabicDigits(String(rounded).replace('.', '٫'))} كم`;
}

/**
 * A link that opens the phone's own map app on this mosque. Tapping it leaves
 * Noor; the app itself never fetches anything.
 */
export function mapsUrl(mosque: { lat: number; lng: number; name: string }): string {
  const query = encodeURIComponent(`${mosque.lat},${mosque.lng}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/** The same place in the geo: scheme, which Android's map apps understand. */
export function geoUrl(mosque: { lat: number; lng: number; name: string }): string {
  return `geo:${mosque.lat},${mosque.lng}?q=${mosque.lat},${mosque.lng}(${encodeURIComponent(mosque.name)})`;
}
