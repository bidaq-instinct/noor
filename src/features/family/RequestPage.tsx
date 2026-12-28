/**
 * طلب ربط: the answer screen. The person is named, the one thing that will be
 * shared is spelled out, and the answer is a decision the server records.
 */
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { Flame } from '../../components/ui/Flame';
import { Toggle } from '../../components/ui/Toggle';
import { useFamily } from '../../lib/family/store';
import { decideLink } from '../../lib/family/ops';
import { relationLabel } from '../../lib/family/types';
import { streakText } from '../../lib/family/streak';
import { useMyStreak, refusalText } from './FamilyPage';
import { Avatar } from './bits';

export function RequestPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const link = useFamily((s) => s.links.find((l) => l.id === id));
  const [shareStreak, setShareStreak] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const days = useMyStreak();

  if (!link) {
    return (
      <div className="space-y-3 pb-6">
        <PageHeader title="طلب ربط" to="/family" />
        <Card>
          <p className="text-[var(--text-sm)] text-muted">الطلب ده مش موجود — يمكن اتقرر من موبايل تاني.</p>
        </Card>
      </div>
    );
  }

  const answer = async (accept: boolean) => {
    setError('');
    setBusy(true);
    const res = await decideLink(link, accept, shareStreak);
    setBusy(false);
    if (!res.ok) {
      setError(res.code === 'offline' ? 'الموافقة محتاجة نت. جرّب لما النت يرجع.' : refusalText(res.code));
      return;
    }
    navigate('/family');
  };

  return (
    <div className="space-y-3 pb-6">
      <PageHeader title="طلب ربط" subtitle="محتاج موافقتك قبل أي حاجة" to="/family" />

      <Card>
        <div className="flex items-center gap-3">
          <Avatar name={link.otherName || link.otherCode} size={46} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[var(--text-base)] font-semibold">{link.otherName || 'حد'}</p>
            <p className="text-[var(--text-xs)] text-muted">
              {relationLabel(link.relation)} · الكود{' '}
              <span dir="ltr" className="font-semibold">
                {link.otherCode}
              </span>
            </p>
          </div>
        </div>
      </Card>

      <SectionTitle>هيتشارك بينكم</SectionTitle>
      <Card className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <Flame color={streakText(days).color} size={16} />
          <span className="text-[var(--text-sm)]">سلسلتك: {streakText(days).headline}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Flame color="var(--color-gold)" size={16} />
          <span className="text-[var(--text-sm)]">زرار تشجيع — من غير كلام، مرة في اليوم</span>
        </div>
        <div className="flex items-center gap-2.5">
          <Icon name="lock" size={16} />
          <span className="text-[var(--text-sm)]">أي حاجة تختارها بعدين</span>
        </div>
      </Card>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[var(--text-base)] font-semibold">شارك سلسلتي معاه</p>
            <p className="mt-1 text-[var(--text-xs)] leading-relaxed text-muted">
              تقدر تقفلها في أي وقت. لو قفلتها، هو مش هيشوف أيامك.
            </p>
          </div>
          <Toggle on={shareStreak} onChange={setShareStreak} label="شارك سلسلتي معاه" />
        </div>
      </Card>

      <Card className="flex items-start gap-2">
        <Icon name="lock" size={15} />
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          مش هيشوف صلواتك ولا أذكارك ولا قرايتك. اللي في التطبيق بيفضل على موبايلك، والسلسلة بس هي اللي
          بتتشارك.
        </p>
      </Card>

      {error ? <p className="px-1 text-[var(--text-xs)] text-danger">{error}</p> : null}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void answer(false)}
          disabled={busy}
          className="flex-1 rounded-[var(--radius-md)] border border-line bg-card py-3 text-[var(--text-base)] font-semibold active:bg-surface-2 disabled:opacity-60"
        >
          لأ
        </button>
        <button
          type="button"
          onClick={() => void answer(true)}
          disabled={busy}
          className="flex-[1.4] rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90 disabled:opacity-60"
        >
          {busy ? 'بيتحفظ…' : 'موافق'}
        </button>
      </div>

      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        الموافقة بتربط الاتنين مع بعض. وأي واحد فيكم يقدر يفصل لوحده في أي وقت.
      </p>
    </div>
  );
}
