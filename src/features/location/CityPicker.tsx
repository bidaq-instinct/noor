import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/ui/Icon';
import { useSettings } from '../../app/store';
import { useDialog } from '../../lib/useDialog';
import type { City } from '../../types';

interface NominatimHit {
  display_name: string;
  lat: string;
  lon: string;
  address?: { city?: string; town?: string; village?: string; state?: string; country?: string };
}

async function searchCities(query: string): Promise<City[]> {
  const url =
    'https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=ar&q=' +
    encodeURIComponent(query);
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('search failed');
  const hits = (await res.json()) as NominatimHit[];
  return hits.map((hit) => ({
    name:
      hit.address?.city ??
      hit.address?.town ??
      hit.address?.village ??
      hit.display_name.split(',')[0].trim(),
    lat: Number(hit.lat),
    lng: Number(hit.lon),
  }));
}

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const url =
    `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=ar&lat=${lat}&lon=${lng}`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return 'موقعي';
    const hit = (await res.json()) as NominatimHit;
    return (
      hit.address?.city ??
      hit.address?.town ??
      hit.address?.village ??
      hit.display_name?.split(',')[0]?.trim() ??
      'موقعي'
    );
  } catch {
    // no internet: the coordinates are what the prayer times need, the name is only a label
    return 'موقعي';
  }
}

export function CityPicker({ onClose }: { onClose: () => void }) {
  // Escape closes it, and the search box takes the focus, so the sheet is usable
  // with a keyboard and not only with a finger
  const city = useSettings((s) => s.city);
  const setCity = useSettings((s) => s.setCity);
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<City[]>([]);
  const [remote, setRemote] = useState<City[]>([]);
  const [status, setStatus] = useState<'idle' | 'searching' | 'locating' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const dialogRef = useDialog(onClose, 'input');

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/cities.json`)
      .then((res) => res.json())
      .then((data: City[]) => setCities(data))
      .catch(() => setCities([]));
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setRemote([]);
      return;
    }
    let alive = true;
    setStatus('searching');
    const id = window.setTimeout(() => {
      searchCities(q)
        .then((hits) => {
          if (!alive) return;
          setRemote(hits);
          setStatus('idle');
        })
        .catch(() => {
          if (!alive) return;
          setRemote([]);
          setStatus('idle');
        });
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [query]);

  const local = useMemo(() => {
    const q = query.trim();
    if (!q) return cities;
    return cities.filter((c) => c.name.includes(q));
  }, [cities, query]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setMessage('المتصفح ده مش بيدعم تحديد الموقع.');
      return;
    }
    setStatus('locating');
    setMessage('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const name = await reverseGeocode(latitude, longitude);
        setCity({ name, lat: latitude, lng: longitude });
        onClose();
      },
      (err) => {
        setStatus('error');
        setMessage(
          err.code === err.PERMISSION_DENIED
            ? 'إذن الموقع مرفوض. فعّله من إعدادات التطبيق أو المتصفح وجرب تاني، أو اختار مدينتك من القايمة.'
            : err.code === err.TIMEOUT
              ? 'تحديد الموقع أخد وقت طويل. جرب تاني أو اختار مدينتك من القايمة.'
              : 'مش قادر أحدد موقعك دلوقتي (تأكد إن الـ GPS شغال). جرّب تدوّر على مدينتك بالاسم.',
        );
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    );
  };

  const choose = (next: City) => {
    setCity(next);
    onClose();
  };

  /**
   * Rendered into document.body, not where it is written: the screen that opens
   * it sits inside an animated wrapper, and an ancestor with a transform turns
   * `fixed` into "fixed inside that box", which put this sheet thousands of
   * pixels below the fold with only its dim backdrop on screen.
   */
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="اختار المدينة"
        className="max-h-[85vh] w-full max-w-[560px] overflow-y-auto rounded-t-[22px] bg-card p-4 pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[var(--text-base)] font-bold">اختار المدينة</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="text-muted">
            <Icon name="close" size={18} />
          </button>
        </div>

        <button
          type="button"
          onClick={useMyLocation}
          className="mb-3 flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-accent px-3 py-2.5 text-[var(--text-base)] font-semibold text-white"
        >
          <Icon name="pin" size={17} />
          {status === 'locating' ? 'بحدد موقعك…' : 'استخدم موقعي الحالي'}
        </button>

        {message && <p className="mb-3 rounded-[var(--radius-md)] bg-danger/10 p-2.5 text-[var(--text-sm)] text-danger">{message}</p>}

        <label className="mb-2 flex items-center gap-2 rounded-[var(--radius-md)] border border-line bg-bg px-3 py-2.5">
          <Icon name="search" size={17} className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="اسم المدينة…"
            aria-label="اسم المدينة"
            autoFocus
            className="w-full bg-transparent text-[var(--text-base)] outline-none placeholder:text-muted"
          />
        </label>

        <p className="mt-1.5 px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
          البحث بيتبعت لخدمة OpenStreetMap (nominatim.openstreetmap.org) عشان يجيب اسم المكان. المواقيت نفسها
          بتتحسب على جهازك.
        </p>

        <p className="mb-1 mt-3 px-1 text-[var(--text-xs)] text-muted">
          {query.trim() ? 'نتايج البحث' : 'مدن مصر'}
          {status === 'searching' && ' · بيدوّر…'}
        </p>

        <ul className="space-y-1.5">
          {[...remote, ...local.filter((c) => !remote.some((r) => r.name === c.name))].map((c, i) => (
            <li key={`${c.name}-${c.lat}-${i}`}>
              <button
                type="button"
                onClick={() => choose(c)}
                className={
                  'flex w-full items-center justify-between rounded-[var(--radius-md)] border px-3 py-2.5 text-start ' +
                  (c.name === city.name ? 'border-accent bg-accent-soft' : 'border-line bg-bg')
                }
              >
                <span className="text-[var(--text-base)]">{c.name}</span>
                {c.name === city.name && <span className="text-[var(--text-2xs)] text-accent">مدينتك الحالية</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
