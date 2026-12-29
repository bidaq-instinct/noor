/**
 * بيتنا: the list of the people this phone is linked to, the requests waiting
 * for an answer, and the one thing that is shared — the golden-day streak, with
 * a flame to cheer with.
 *
 * The screen never waits for the network to draw itself: it shows what the
 * phone already knows, and a single quiet line says what is still on its way.
 */
import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Icon } from '../../components/ui/Icon';
import { Flame } from '../../components/ui/Flame';
import { todayKey, useSettings } from '../../app/store';
import { goldenStreak } from '../../lib/habits';
import { dateKey } from '../../lib/dayKey';
import { useFamily } from '../../lib/family/store';
import { canAuthenticate, cheer, cheeredToday, flush, startSession, syncNow } from '../../lib/family/ops';
import { relationLabel, type Link as FamilyLink } from '../../lib/family/types';
import { streakText } from '../../lib/family/streak';
import { Avatar, StreakBadge } from './bits';

export function useMyStreak(): number {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const sabrDays = useSettings((s) => s.sabrDays);
  return goldenStreak(habits, habitLog, prayerLog, todayKey(), sabrDays);
}

export function FamilyPage() {
  const navigate = useNavigate();
  const account = useFamily((s) => s.account);
  const links = useFamily((s) => s.links);
  const status = useFamily((s) => s.status);
  const authLost = useFamily((s) => s.authLost);
  const outbox = useFamily((s) => s.outbox);
  const refusal = useFamily((s) => s.refusal);
  const sending = useFamily((s) => s.sending);
  const days = useMyStreak();
  const pushed = useRef<number | null>(null);

  // open the session once per streak value, and again whenever the number moves
  useEffect(() => {
    if (!account) return;
    if (pushed.current === days) return;
    pushed.current = days;
    void startSession(days);
  }, [account, days]);

  // coming back to the app, or back onto a network, is the moment to try again
  useEffect(() => {
    if (!account) return;
    const onOnline = () => {
      void flush().then(() => syncNow());
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') onOnline();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [account]);

  const live = links.filter((l) => l.status === 'accepted');
  const incoming = links.filter((l) => l.status === 'pending' && l.incoming);
  const outgoing = links.filter((l) => l.status === 'pending' && !l.incoming);
  /**
   * The account on this phone cannot talk to the server: either the server said
   * 401, or there is no credential here at all. Both are a sign-in problem, and
   * neither may be drawn as «مستني النت».
   */
  const signedOut = Boolean(account) && (authLost || !canAuthenticate(account));
  // and with no account there is nothing waiting: no queue, no sync, no line
  const waiting = Boolean(account) && !signedOut && (status === 'offline' || outbox.length > 0);
  const today = dateKey();
  const cheers = useFamily((s) => s.cheers);
  const received = cheers.filter((c) => !c.mine && c.day === today);

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title="بيتنا"
        subtitle={
          account
            ? live.length
              ? `${live.length} ${live.length === 1 ? 'فرد' : 'أفراد'} · متربطين بيك`
              : 'لسه مفيش حد متربط'
            : 'حساب واحد بيفتح حاجة واحدة: إنك تربط أهلك'
        }
        to="/hub/more"
        action={
          account ? (
            <Link
              to="/family/code"
              aria-label="كودي"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] border border-line bg-card text-ink active:bg-surface-2"
            >
              <Icon name="qr" size={18} />
            </Link>
          ) : null
        }
      />

      {!account ? (
        <>
          <Card>
            <p className="text-[var(--text-base)] font-semibold">حساب واحد، لحاجة واحدة</p>
            <p className="mt-1.5 text-[var(--text-sm)] leading-relaxed text-muted">
              الحساب بيفتح حاجة واحدة بس: إنك تربط أهلك. المواقيت والأذكار والمصحف والختمة شغالين على
              الموبايل من غير حساب ومن غير نت.
            </p>
            <button
              type="button"
              onClick={() => navigate('/family/signup')}
              className="mt-3 w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90"
            >
              اعمل حساب
            </button>
            <Link
              to="/family/signin"
              className="mt-1 flex min-h-[44px] items-center justify-center text-[var(--text-sm)] text-accent underline"
            >
              عندي حساب على موبايل تاني — سجّل دخول
            </Link>
          </Card>
          <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
            مفيش إيميل ولا باسورد ولا رقم. حسابك على الموبايل ده، ومحتاج نت أول مرة بس.
          </p>
        </>
      ) : (
        <>
          {signedOut ? (
            <Card className="border-danger/40 bg-danger/5">
              <p className="text-[var(--text-base)] font-semibold text-danger">الحساب مش متأكد</p>
              <p className="mt-1 text-[var(--text-sm)] leading-relaxed text-muted">
                السيرفر مش عارف الحساب اللي على الموبايل ده. مش مشكلة نت — محتاج تدخل تاني، والأفراد
                اللي متربطين بيك هيرجعوا زي ما هما.
              </p>
              <button
                type="button"
                onClick={() => navigate('/family/signin')}
                className="mt-3 w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] font-semibold text-white active:opacity-90"
              >
                سجّل دخول
              </button>
              <Link
                to="/family/account?mode=restore"
                className="mt-1 flex min-h-[44px] items-center justify-center text-[var(--text-sm)] text-accent underline"
              >
                معايا الكود ورمز الاستعادة
              </Link>
              <Link
                to="/family/signup"
                className="flex min-h-[44px] items-center justify-center text-[var(--text-sm)] text-muted underline"
              >
                أو ابدأ حساب جديد من الأول
              </Link>
            </Card>
          ) : null}

          {waiting ? (
            <p className="flex items-center gap-1.5 px-1 text-[var(--text-xs)] text-muted">
              <Icon name="refresh" size={13} />
              {outbox.length
                ? `مستني النت… ${outbox.length === 1 ? 'حاجة واحدة' : `${outbox.length} حاجات`} في الطابور`
                : 'مستني النت… آخر تحديث مش وصل'}
            </p>
          ) : null}

          {refusal && refusal.code !== 'unauthorized' ? (
            <p className="px-1 text-[var(--text-xs)] text-danger">{refusalText(refusal.code)}</p>
          ) : null}

          {received.length ? (
            <Card className="flex items-center gap-2.5 border-gold/40 bg-gold/10">
              <Flame color="var(--color-gold)" size={16} />
              <p className="text-[var(--text-sm)]">
                {received.map((c) => links.find((l) => l.id === c.linkId)?.otherName || 'حد').join(' و ')} شجّعك النهاردة
              </p>
            </Card>
          ) : null}

          {incoming.length ? (
            <>
              <SectionTitle>طلبات مستنية ردك</SectionTitle>
              {incoming.map((link) => (
                <Card key={link.id} className="border-accent/40 bg-accent-soft">
                  <div className="flex items-center gap-3">
                    <Avatar name={link.otherName || link.otherCode} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[var(--text-base)] font-semibold">
                        {link.otherName || 'حد عايز يتربط بيك'}
                      </p>
                      <p className="text-[var(--text-xs)] text-muted">
                        {relationLabel(link.relation)} · طلب ربط
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/family/request/${link.id}`)}
                      className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-[var(--text-xs)] font-semibold text-white active:opacity-90"
                    >
                      راجع
                    </button>
                  </div>
                </Card>
              ))}
            </>
          ) : null}

          <SectionTitle>{live.length ? 'مجموعة العيلة' : 'لسه مفيش حد'}</SectionTitle>

          {live.length === 0 && outgoing.length === 0 ? (
            <Card>
              <p className="text-[var(--text-sm)] leading-relaxed text-muted">
                ابدأ بأبوك أو أمك. اللي بيتبعت هو طلب، ومفيش حاجة بتتشارك قبل ما هو يوافق.
              </p>
            </Card>
          ) : null}

          {live.length ? (
            <Card className="divide-y divide-line px-4 py-1">
              {live.map((link) => (
                <MemberRow
                  key={link.id}
                  link={link}
                  cheered={cheeredToday(link, today)}
                  sending={Boolean(sending[`cheer.send:${link.id}:${today}`])}
                  onOpen={() => navigate(`/family/person/${link.id}`)}
                  onCheer={() => void cheer(link, today)}
                />
              ))}
            </Card>
          ) : null}

          {outgoing.length ? (
            <>
              <SectionTitle>مستنيين موافقة</SectionTitle>
              <Card className="divide-y divide-line px-4 py-1">
                {outgoing.map((link) => (
                  <div key={link.id} className="flex items-center gap-3 py-2.5">
                    <Avatar name={link.otherName || link.otherCode} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[var(--text-sm)] font-semibold">
                        {link.otherName || link.otherCode}
                      </p>
                      <p className="text-[var(--text-2xs)] text-muted">
                        {link.local ? 'الطلب في الطابور — هيتبعت لما يبقى فيه نت' : 'مستني موافقته'}
                      </p>
                    </div>
                  </div>
                ))}
              </Card>
            </>
          ) : null}

          <Link to="/family/add" className="block">
            <Card className="flex items-center justify-center gap-2 py-3 text-[var(--text-sm)] font-semibold active:opacity-95">
              <Icon name="plus" size={16} />
              أضف فرد من العيلة
            </Card>
          </Link>

          <Card className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[var(--text-sm)] font-semibold">سلسلتك</span>
              <span className="block text-[var(--text-2xs)] text-muted">
                {streakText(days).headline} — دي الحاجة الوحيدة اللي بتتشارك
              </span>
            </span>
            <Flame color={streakText(days).color} size={18} />
          </Card>

          <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
            المجموعة اختيارية: كل واحد متربط بيك لوحده، وتقدر تجمع اللي إنت عايزه في شاشة واحدة. مش
            بيشوفوا صلواتك ولا أذكارك ولا قرايتك — السلسلة بس.
          </p>
        </>
      )}
    </div>
  );
}

function MemberRow({
  link,
  cheered,
  sending,
  onOpen,
  onCheer,
}: {
  link: FamilyLink;
  cheered: boolean;
  sending: boolean;
  onOpen: () => void;
  onCheer: () => void;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-start">
        <Avatar name={link.otherName || link.otherCode} />
        <span className="min-w-0">
          <span className="block truncate text-[var(--text-base)] font-semibold">
            {link.otherName || link.otherCode}
          </span>
          <span className="block text-[var(--text-xs)] text-muted">{relationLabel(link.relation)}</span>
        </span>
      </button>
      <StreakBadge days={link.theyShareStreak ? link.theirDays ?? 0 : null} />
      <button
        type="button"
        onClick={onCheer}
        disabled={cheered || sending}
        aria-label={cheered ? 'شجّعته النهاردة' : 'شجّعه'}
        className={
          'grid h-9 w-9 shrink-0 place-items-center rounded-full ' +
          (cheered ? 'bg-surface-2 text-muted' : 'bg-gold/15 text-gold-ink active:scale-95')
        }
      >
        <Flame color={cheered ? 'var(--color-muted)' : 'var(--color-gold)'} size={16} />
      </button>
    </div>
  );
}

/** The server's refusal, said the way a person would say it. */
export function refusalText(code: string): string {
  switch (code) {
    case 'bad_code':
      return 'الكود ده مش موجود. اتأكد منه تاني.';
    case 'self_link':
      return 'ده كودك إنت.';
    case 'already_linked':
      return 'إنتوا متربطين بالفعل.';
    case 'cooldown':
      return 'مقدرش أبعت تاني قبل 7 أيام.';
    case 'not_pending':
      return 'الطلب ده اتقرر خلاص.';
    case 'forbidden':
      return 'مش من حقك تعمل ده.';
    case 'not_found':
      return 'الربط ده مش موجود.';
    case 'already_today':
      return 'شجّعته النهاردة خلاص. بكرة كمان.';
    case 'invalid_day':
      return 'ساعة الموبايل مش مظبوطة. ظبّطها وجرّب.';
    case 'rate_limited':
      return 'جرّب بعد شوية.';
    case 'unauthorized':
      return 'الحساب مش متأكد. تقدر ترجّعه برمز الاستعادة.';    case 'offline':
      return 'محتاج نت عشان ده يكمل.';
    default:
      return 'حصلت مشكلة. جرّب تاني.';
  }
}
