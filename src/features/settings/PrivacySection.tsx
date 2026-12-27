import { useState } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { clearErrors, readErrors } from '../../lib/errorLog';

/**
 * What leaves the device, and what never does. Deliberately short and in plain
 * Egyptian Arabic: the user reads this to answer "where does my data go?".
 */
export function PrivacySection({ bare = false }: { bare?: boolean } = {}) {
  const [errors, setErrors] = useState(() => readErrors());

  return (
    <div>
      {!bare && <SectionTitle>الخصوصية والاتصال</SectionTitle>}
      <Card className="space-y-1.5 text-[var(--text-sm)] text-muted">
        <p>مفيش حساب ولا تسجيل، ومفيش تحليلات ولا إعلانات، ومفيش أي حاجة عن استخدامك بتتبعت لحد.</p>
        <p>
          كل حاجة بتتخزن على جهازك: الإعدادات، الختمة، العلامات، المفضلة، وتقدم الأذكار. لو مسحت بيانات
          المتصفح بتروح، و«صدّر نسخة» بيحفظها في ملف.
        </p>
        <p>
          أول ما تفتح التطبيق بيتحمّل من الإنترنت: بيانات القرآن من Quran.com، والتلاوات والأذان من
          everyayah.com. بعد كده بيشتغل أوفلاين.
        </p>
        <p>
          لما تختار مدينتك، النص اللي بتكتبه في البحث (أو إحداثياتك لو اخترت «موقعي») بيتبعت لخدمة
          OpenStreetMap على nominatim.openstreetmap.org عشان ترجع اسم المكان. المواقيت نفسها بتتحسب على
          جهازك.
        </p>
        <details className="mt-1 rounded-[var(--radius-sm)] border border-line bg-bg p-2">
          <summary className="cursor-pointer text-[var(--text-sm)]">آخر الأخطاء</summary>
          {errors.length === 0 ? (
            <p className="mt-1.5">مفيش أخطاء مسجلة.</p>
          ) : (
            <>
              <ul className="mt-1.5 space-y-1 text-[var(--text-xs)]">
                {errors.map((e, i) => (
                  <li key={`${e.at}-${i}`} className="break-words">
                    <span dir="ltr" className="text-[var(--text-2xs)] text-muted">
                      {e.at.slice(0, 16).replace('T', ' ')}
                    </span>{' '}
                    {e.message}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  clearErrors();
                  setErrors([]);
                }}
                className="mt-2 rounded-[var(--radius-sm)] border border-line px-3 py-1.5 text-[var(--text-sm)]"
              >
                امسح السجل
              </button>
            </>
          )}
        </details>
      </Card>
    </div>
  );
}
