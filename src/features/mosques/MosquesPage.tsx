import { useEffect, useMemo, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import { byDistance, formatDistance, geoUrl, mapsUrl, normaliseMosques, type Mosque } from '../../lib/mosques';

type Place = { lat: number; lng: number; label: string; source: 'city' | 'gps' };
type GpsState = 'idle' | 'asking' | 'denied' | 'unsupported';

/**
 * المساجد: the well-known mosques that ship with the app, nearest first.
 *
 * The list is local and works with no network. The map button hands the
 * coordinates to the phone's own map app, which is the part that needs a
 * connection; Noor itself never asks for one.
 */
export function MosquesPage() {
  const city = useSettings((s) => s.city);
  const [mosques, setMosques] = useState<Mosque[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState<Place>({ lat: city.lat, lng: city.lng, label: city.name, source: 'city' });
  const [gps, setGps] = useState<GpsState>('idle');

  useEffect(() => {
    let alive = true;
    fetch(`${import.meta.env.BASE_URL}data/mosques.json`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => alive && setMosques(normaliseMosques(data)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  // the city in the settings can change while the page is open
  useEffect(() => {
    setPlace((current) =>
      current.source === 'city' ? { lat: city.lat, lng: city.lng, label: city.name, source: 'city' } : current,
    );
  }, [city.lat, city.lng, city.name]);

  const sorted = useMemo(() => (mosques ? byDistance(mosques, place) : []), [mosques, place]);

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGps('unsupported');
      return;
    }
    setGps('asking');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPlace({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعك', source: 'gps' });
        setGps('idle');
      },
      () => setGps('denied'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="المساجد" subtitle="أشهر المساجد — وخريطة الموبايل للباقي" />

      <Card>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[var(--text-sm)] font-semibold">
              بترتّب من {place.source === 'gps' ? 'موقعك' : place.label}
            </p>
            <p className="mt-0.5 text-[var(--text-2xs)] text-muted">
              {place.source === 'gps'
                ? 'المسافة محسوبة من مكانك دلوقتي'
                : 'المسافة محسوبة من مدينتك في الإعدادات'}
            </p>
          </div>
          <button
            type="button"
            onClick={useMyLocation}
            disabled={gps === 'asking'}
            className="shrink-0 rounded-[var(--radius-md)] border border-line px-3 py-2 text-[var(--text-xs)] text-accent disabled:opacity-60"
          >
            {gps === 'asking' ? 'بندوّر…' : 'استخدم موقعي'}
          </button>
        </div>
        {place.source === 'gps' && (
          <button
            type="button"
            onClick={() => setPlace({ lat: city.lat, lng: city.lng, label: city.name, source: 'city' })}
            className="mt-2 text-[var(--text-xs)] text-muted underline"
          >
            ارجع لمدينتي ({city.name})
          </button>
        )}
        {gps === 'denied' && (
          <p className="mt-2 text-[var(--text-xs)] text-muted">
            الموقع ما اتفتحش. الترتيب شغال من مدينتك عادي، وممكن تفتحه من إعدادات الموبايل لو حبيت.
          </p>
        )}
        {gps === 'unsupported' && (
          <p className="mt-2 text-[var(--text-xs)] text-muted">الجهاز ده مش بيدّي الموقع للمتصفح. الترتيب من مدينتك.</p>
        )}
      </Card>

      {failed && <Card><p className="text-[var(--text-sm)] text-danger">مش قادر أحمّل قايمة المساجد.</p></Card>}
      {!failed && !mosques && <Card><p className="text-[var(--text-sm)] text-muted">بنحمّل…</p></Card>}

      <div className="space-y-2">
        {sorted.map((mosque) => (
          <Card key={mosque.id}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[var(--text-base)] font-semibold">{mosque.name}</p>
                <p className="mt-0.5 text-[var(--text-xs)] text-muted">{mosque.city}</p>
              </div>
              <span className="num shrink-0 rounded-full border border-line px-2 py-1 text-[var(--text-xs)] text-muted">
                {formatDistance(mosque.km)}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <a
                href={mapsUrl(mosque)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3 text-[var(--text-sm)] font-semibold text-white"
              >
                <Icon name="pin" size={13} />
                الخريطة
              </a>
              <a
                href={geoUrl(mosque)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-sm)] text-muted"
              >
                <Icon name="compass" size={13} />
                تطبيق الخرايط
              </a>
            </div>
          </Card>
        ))}
      </div>

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        القايمة دي {toArabicDigits(sorted.length || 0)} مسجد مشهور، بإحداثيات من OpenStreetMap. التطبيق مش
        بيسأل أي خدمة عن مساجد حواليك وقت الاستخدام؛ لو عايز كل المساجد القريبة منك، زرار الخريطة بيفتح
        تطبيق الخرايط اللي على موبايلك.
      </p>
    </div>
  );
}
