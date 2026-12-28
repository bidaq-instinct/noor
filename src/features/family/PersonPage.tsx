/**
 * The person: their streak, the cheer, the switch on mine, and the way out.
 *
 * Everything the design promised is on this one screen: the number, the flame,
 * one tap a day, my own sharing switch, and a break that needs nobody's
 * permission.
 */
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { Flame } from '../../components/ui/Flame';
import { Toggle } from '../../components/ui/Toggle';
import { dateKey } from '../../lib/dayKey';
import { useFamily } from '../../lib/family/store';
import { cheer, cheeredToday, revokeLink, setShareStreak } from '../../lib/family/ops';
import { relationLabel } from '../../lib/family/types';
import { streakText } from '../../lib/family/streak';
import { refusalText } from './FamilyPage';
import { Avatar } from './bits';

const dayLabel = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' });
};

export function PersonPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const link = useFamily((s) => s.links.find((l) => l.id === id));
  const sending = useFamily((s) => s.sending);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const today = dateKey();

  if (!link) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="الشخص" to="/family" />
        <Card>
          <p className="text-[var(--text-sm)] text-muted">الرابط ده مش موجود — يمكن اتفصل من موبايل تاني.</p>
        </Card>
      </div>
    );
  }

  const cheered = cheeredToday(link, today);
  const busy = Boolean(sending[`cheer.send:${link.id}:${today}`]);
  const theirDays = link.theyShareStreak ? link.theirDays ?? 0 : null;

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title={link.otherName || link.otherCode}
        subtitle={`${relationLabel(link.relation)} · متربطين من ${dayLabel(link.createdAt)}`}
        to="/family"
        action={<Avatar name={link.otherName || link.otherCode} size={40} />}
      />

      <Card>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-sm)] font-semibold">سلسلته</span>
          <span className="text-[var(--text-2xs)] text-muted">
            {link.theyShareStreak ? 'مشتركة معاك' : 'مش بيشاركها'}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <span
            className="grid h-11 w-11 place-items-center rounded-full"
            style={{ background: 'var(--color-surface-2)' }}
          >
            <Flame color={theirDays === null ? 'var(--color-muted)' : streakText(theirDays).color} size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[var(--text-lg)] font-bold">
              {theirDays === null ? '—' : streakText(theirDays).headline}
            </p>
            <p className="text-[var(--text-xs)] text-muted">
              {theirDays === null
                ? 'هو قافل مشاركة سلسلته'
                : [streakText(theirDays).tier, link.theirAt ? `آخر تحديث ${dayLabel(link.theirAt)}` : null]
                    .filter(Boolean)
                    .join(' · ') || 'على التوالي'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void cheer(link, today)}
          disabled={cheered || busy}
          className={
            'mt-3 flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] py-3 text-[var(--text-base)] font-semibold ' +
            (cheered
              ? 'border border-line bg-card text-muted'
              : 'bg-gold text-white active:opacity-90')
          }
        >
          <Flame color={cheered ? 'var(--color-muted)' : '#fff'} size={16} />
          {cheered ? 'شجّعته النهاردة' : busy ? 'بيبعت…' : 'شجّعه'}
        </button>
        <p className="mt-1.5 text-center text-[var(--text-2xs)] text-muted">تشجيع واحد في اليوم، من غير كلام</p>
      </Card>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[var(--text-base)] font-semibold">شارك سلسلتي معاه</p>
            <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
              لو قفلتها، هو مش هيشوف أيامك. الربط بيفضل زي ما هو.
            </p>
          </div>
          <Toggle
            on={link.iShareStreak}
            onChange={(next) => void setShareStreak(link, next)}
            label="شارك سلسلتي معاه"
          />
        </div>
      </Card>

      <Card className="flex items-start gap-2">
        <Icon name="lock" size={15} />
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          مش بيشوف صلواتك ولا أذكارك ولا قرايتك. اللي في التطبيق بيفضل على موبايلك، والسلسلة بس هي اللي
          بتتشارك.
        </p>
      </Card>

      {error ? <p className="px-1 text-[var(--text-xs)] text-danger">{error}</p> : null}

      {confirming ? (
        <Card className="border-danger/40 bg-danger-soft">
          <p className="text-[var(--text-sm)] font-semibold">تفصل الربط خلاص؟</p>
          <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
            الفصل فوري ومش محتاج موافقته، وبيشيل السلسلة والتشجيع من بينكم. تقدر ترجعوا تتربطوا تاني بعدين.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="flex-1 rounded-[var(--radius-md)] border border-line bg-card py-2.5 text-[var(--text-sm)] font-semibold active:bg-surface-2"
            >
              خليني أفكر
            </button>
            <button
              type="button"
              onClick={() => {
                void revokeLink(link).then(() => navigate('/family'));
              }}
              className="flex-1 rounded-[var(--radius-md)] bg-danger py-2.5 text-[var(--text-sm)] font-semibold text-white active:opacity-90"
            >
              افصل
            </button>
          </div>
        </Card>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError('');
            setConfirming(true);
          }}
          className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-sm)] font-semibold text-danger active:bg-surface-2"
        >
          <Icon name="close" size={15} />
          افصل الربط
        </button>
      )}

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        {refusalText('') === '' ? '' : null}
        الفصل بيحصل على طول على موبايلك، وبيوصل موبايله في أول مرة يفتح فيها نور.
      </p>
    </div>
  );
}
