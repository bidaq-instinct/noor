import { useEffect, useRef, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import { qiblaBearing } from '../../lib/qibla';

type CompassState = 'idle' | 'asking' | 'active' | 'denied' | 'unsupported';
type CameraState = 'off' | 'asking' | 'on' | 'denied' | 'unsupported';

type CompassEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };

const CARDINALS = [
  { label: 'ش', className: 'left-1/2 top-3 -translate-x-1/2' },
  { label: 'ج', className: 'bottom-3 left-1/2 -translate-x-1/2' },
  { label: 'غ', className: 'left-3 top-1/2 -translate-y-1/2' },
  { label: 'ق', className: 'right-3 top-1/2 -translate-y-1/2' },
];

export function QiblaPage() {
  const city = useSettings((s) => s.city);
  const bearing = (qiblaBearing(city.lat, city.lng) + 360) % 360;
  const [heading, setHeading] = useState<number | null>(null);
  const [state, setState] = useState<CompassState>('idle');
  const [started, setStarted] = useState(false);
  const [camera, setCamera] = useState<CameraState>('off');
  const listener = useRef<((event: DeviceOrientationEvent) => void) | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!started) return;
    const supported =
      typeof window !== 'undefined' &&
      ('DeviceOrientationEvent' in window || 'ondeviceorientationabsolute' in window);
    if (!supported) {
      setState('unsupported');
      return;
    }

    const onOrientation = (event: DeviceOrientationEvent) => {
      const e = event as CompassEvent;
      let value: number | null = null;
      if (typeof e.webkitCompassHeading === 'number') value = e.webkitCompassHeading;
      else if (typeof e.alpha === 'number') value = 360 - e.alpha;
      if (value === null || Number.isNaN(value)) return;
      setHeading(value);
      setState('active');
    };

    listener.current = onOrientation;
    const absoluteSupported = 'ondeviceorientationabsolute' in window;
    if (absoluteSupported) window.addEventListener('deviceorientationabsolute', onOrientation, true);
    else window.addEventListener('deviceorientation', onOrientation, true);

    return () => {
      if (listener.current) {
        window.removeEventListener('deviceorientationabsolute', listener.current, true);
        window.removeEventListener('deviceorientation', listener.current, true);
        listener.current = null;
      }
    };
  }, [started]);

  // never leave the camera running behind the user's back
  useEffect(
    () => () => {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
    },
    [],
  );

  const stopCamera = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCamera('off');
  };

  /**
   * The camera is only a background for the dial: the phone sees in front of it
   * and the arrow sits on top. It is asked for only when the button is tapped,
   * and the tracks are stopped the moment it is turned off or the page closes.
   */
  const startCamera = async () => {
    const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!media || typeof media.getUserMedia !== 'function') {
      setCamera('unsupported');
      return;
    }
    setCamera('asking');
    try {
      const next = await media.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      stream.current = next;
      if (video.current) {
        video.current.srcObject = next;
        try {
          await video.current.play();
        } catch {
          // a browser that refuses autoplay still shows the frame once it is ready
        }
      }
      setCamera('on');
    } catch {
      setCamera('denied');
    }
  };

  const start = async () => {
    setState('asking');
    const requestPermission = (
      window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
    )?.requestPermission;
    if (typeof requestPermission === 'function') {
      try {
        const result = await requestPermission();
        if (result !== 'granted') {
          setState('denied');
          return;
        }
      } catch {
        setState('denied');
        return;
      }
    }
    setStarted(true);
  };

  const rotation = heading === null ? bearing : bearing - heading;
  const offBy = Math.min(Math.abs(((rotation % 360) + 360) % 360), 360 - Math.abs(((rotation % 360) + 360) % 360));
  const aligned = heading !== null && offBy <= 5;

  // one short haptic the moment it lines up, and not again until it leaves
  const wasAligned = useRef(false);
  useEffect(() => {
    if (aligned && !wasAligned.current) {
      wasAligned.current = true;
      navigator.vibrate?.(25);
    } else if (!aligned) {
      wasAligned.current = false;
    }
  }, [aligned]);

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="اتجاه القبلة" subtitle={`محسوبة من ${city.name}`} />

      <Card className="text-center">
        <div className="relative mx-auto my-2 grid h-[260px] w-[260px] place-items-center">
          <div className="absolute inset-0 overflow-hidden rounded-full border border-line bg-surface-2">
            <video
              ref={video}
              muted
              playsInline
              aria-label="صورة الكاميرا"
              className={'h-full w-full object-cover ' + (camera === 'on' ? 'opacity-90' : 'opacity-0')}
            />
          </div>
          <div className="absolute inset-[10px] rounded-full border border-line/70" />

          <div
            className="absolute inset-0 transition-transform duration-200 ease-[var(--ease)]"
            style={{ transform: `rotate(${heading === null ? 0 : -heading}deg)` }}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                aria-hidden
                className={
                  'absolute left-1/2 top-[10px] w-px -translate-x-1/2 origin-bottom bg-line-strong ' +
                  (i % 6 === 0 ? 'h-3' : 'h-1.5')
                }
                style={{ transform: `rotate(${i * 15}deg) translateY(0)`, transformOrigin: '50% 120px' }}
              />
            ))}
            {CARDINALS.map((item) => (
              <span
                key={item.label}
                className={'absolute text-[var(--text-sm)] font-medium text-muted ' + item.className}
              >
                {item.label}
              </span>
            ))}
          </div>

          <div
            className="absolute inset-0 transition-transform duration-200 ease-[var(--ease)]"
            style={{ transform: `rotate(${rotation}deg)` }}
          >
            <div className="absolute left-1/2 top-1/2 h-[86px] w-[3px] -translate-x-1/2 -translate-y-full rounded-full bg-accent" />
            <div className="absolute left-1/2 top-[calc(50%-92px)] grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full bg-gold text-bg">
              <Icon name="pin" size={14} />
            </div>
          </div>

          <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-ink/60" />
        </div>

        <p className="num mt-1 text-[var(--text-xl)] font-bold leading-none text-accent">
          {toArabicDigits(Math.round(bearing))}°
        </p>
        <p className="mt-1 text-[var(--text-xs)] text-muted">من الشمال، في اتجاه عقارب الساعة</p>

        {state === 'idle' && (
          <button
            type="button"
            onClick={start}
            className="mt-4 inline-flex min-h-[48px] items-center gap-2 rounded-[var(--radius-md)] bg-accent px-5 text-[var(--text-base)] font-semibold text-white active:opacity-90"
          >
            <Icon name="compass" size={17} />
            شغّل البوصلة
          </button>
        )}
        {state === 'asking' && (
          <p className="mt-3 rounded-[var(--radius-md)] border border-line bg-surface-2 p-2.5 text-[var(--text-sm)] leading-relaxed text-muted">
            بنستأذن البوصلة… لو مظهرش حاجة بعد ثانية، خد الإذن من المتصفح. ولو الجهاز مفيهوش بوصلة
            هنقولك.
          </p>
        )}
        {aligned && (
          <p className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-gold/20 px-3 text-[var(--text-sm)] font-semibold text-gold-ink">
            <Icon name="compass" size={14} />
            متوازي مع القبلة (±٥°)
          </p>
        )}
        {state === 'active' && heading !== null && !aligned && (
          <p className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-accent-soft px-3 text-[var(--text-sm)] text-accent">
            <Icon name="compass" size={14} />
            البوصلة شغالة · اتجاهك {toArabicDigits(Math.round(heading))}°
          </p>
        )}
        {state === 'denied' && (
          <p className="mt-3 rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft p-2.5 text-[var(--text-sm)] leading-relaxed text-danger">
            المتصفح رفض إذن البوصلة. افتح الإذن من إعدادات الموقع وجرب تاني.
          </p>
        )}
        {state === 'unsupported' && (
          <p className="mt-3 rounded-[var(--radius-md)] border border-line bg-surface-2 p-2.5 text-[var(--text-sm)] leading-relaxed text-muted">
            الجهاز ده مفيهوش حساس بوصلة، استخدم الزاوية فوق.
          </p>
        )}
        <div className="mt-3 flex flex-col items-center gap-1.5">
          {camera === 'off' || camera === 'denied' || camera === 'unsupported' ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border border-line px-4 text-[var(--text-sm)] text-accent"
            >
              <Icon name="search" size={15} />
              شغّل الكاميرا
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              disabled={camera === 'asking'}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border border-line px-4 text-[var(--text-sm)] text-muted disabled:opacity-60"
            >
              <Icon name="close" size={14} />
              اقفل الكاميرا
            </button>
          )}
          {camera === 'on' && heading === null && (
            <p className="text-[var(--text-xs)] text-muted">شغّل البوصلة كمان عشان السهم يتحرك مع الموبايل.</p>
          )}
          {camera === 'denied' && (
            <p className="text-[var(--text-xs)] text-muted">إذن الكاميرا ما اتفتحش. تقدر تفتحه من إعدادات الموقع.</p>
          )}
          {camera === 'unsupported' && (
            <p className="text-[var(--text-xs)] text-muted">الجهاز ده مش بيدّي كاميرا للمتصفح.</p>
          )}
        </div>
      </Card>

      <Card className="text-[var(--text-xs)] leading-relaxed text-muted">
        الزاوية محسوبة من إحداثيات مدينتك. لو البوصلة مش دقيقة، ابعد الموبايل عن أي حاجة معدنية وحرّكه
        على شكل ٨ مرة واحدة.
      </Card>
    </div>
  );
}
