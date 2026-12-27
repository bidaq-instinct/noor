import { Link } from 'react-router-dom';
import { Card, SectionTitle } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { todayKey, useSettings } from '../../app/store';
import { DAILY_TASKS } from '../../lib/taskSeeds';
import { pathState, type PathState } from '../../lib/rewardsPath';
import { goldenDaysList } from '../../lib/garden';
import { hijriDate, weekdayName } from '../../lib/hijri';
import { hijriMonthOf } from '../../lib/hijriMonth';
import { arabicCount, goldenDaysCount as goldenDaysPhrase } from '../../lib/arabicCount';
import { toArabicDigits } from '../../lib/format';
import { DailyTasksCard } from './DailyTasksCard';
import { PathMilestones } from './PathMilestones';

/** Everything the tasks screen and the path screen both need to know about the month. */
export function useMonthPath(): { today: string; month: ReturnType<typeof hijriMonthOf>; path: PathState; hijri: string } {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const offset = useSettings((s) => s.hijriOffset);
  const today = todayKey();
  const month = hijriMonthOf(new Date(), offset);
  const path = pathState(goldenDaysList(habits, habitLog, prayerLog, today), month.days, today);
  const hijri = hijriDate(new Date(), offset).text;
  return { today, month, path, hijri };
}

/** مهام اليوم: the three tasks, and the way to the month's path. */
export function TasksPage() {
  const { path } = useMonthPath();
  const doneToday = useSettings((s) => (s.taskLog[todayKey()] ?? []).length);
  const allDone = doneToday === DAILY_TASKS.length;

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title="مهام اليوم"
        subtitle={`${weekdayName(new Date())} · ${hijriDate(new Date(), useSettings.getState().hijriOffset).text}`}
        to="/golden"
      />
      <DailyTasksCard />
      <Link to="/path" className="block">
        <Card className="flex items-center justify-between gap-2 active:opacity-95">
          <span className="min-w-0">
            <span className="block text-[var(--text-base)] font-semibold">مسار الشهر</span>
            <span className="block text-[var(--text-xs)] text-muted">
              {allDone ? 'النهارده اتقفل — شوف مكانك على الطريق' : 'شوف مكانك على طريق الشهر'}
            </span>
          </span>
          <span className="num shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[var(--text-2xs)] font-semibold text-accent">
            {goldenDaysPhrase(path.golden)}
          </span>
        </Card>
      </Link>
      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        المهام من اللي انت بتعمله أصلاً: الصلوات، الأذكار، والورد. البذرة بتتحسب أول مرة بس، ولو شلت
        العلامة مش بترجع تاخدها.
      </p>
    </div>
  );
}

/** مسار المكافآت: one hijri month, four milestones. */
export function RewardsPathPage() {
  const { month, path } = useMonthPath();
  const monthName = `${hijriDate(new Date(), useSettings.getState().hijriOffset).month} ${toArabicDigits(month.year)}`;

  return (
    <div className="space-y-3 pb-6">
      <PageHeader
        title="مسار الشهر"
        subtitle={`${monthName} · ${goldenDaysPhrase(path.golden)} من ${toArabicDigits(month.days.length)}`}
        to="/tasks"
      />
      <Card>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[var(--text-base)] font-semibold">طريق الشهر</h2>
          <span className="num text-[var(--text-xs)] text-muted">
            فاضل {arabicCount(path.left, { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' })}
          </span>
        </div>
        <div className="mt-3">
          <PathMilestones path={path} total={month.days.length} />
        </div>
      </Card>
      <SectionTitle>محطات الطريق</SectionTitle>
      <div className="space-y-2">
        {path.milestones.map((milestone) => (
          <Card key={milestone.days} className="flex items-center gap-3 py-3">
            <span
              className={
                'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--text-2xs)] font-semibold ' +
                (milestone.reached ? 'bg-accent text-white' : 'bg-surface-2 text-muted')
              }
            >
              {milestone.reached ? '✓' : toArabicDigits(milestone.days)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[var(--text-base)] font-semibold">{milestone.name}</span>
              <span className="block text-[var(--text-2xs)] text-muted">{milestone.reward}</span>
            </span>
            <span className="num shrink-0 text-[var(--text-2xs)] text-muted">
              {milestone.reached ? 'خلصت' : `فاضل ${toArabicDigits(milestone.missing)}`}
            </span>
          </Card>
        ))}
      </div>
      <p className="px-1 text-[var(--text-2xs)] leading-relaxed text-muted">
        المسار بيمشي مع الشهر الهجري، وبيبدأ من أول يوم سجّلت فيه. البذور بتيجي من مهام اليوم، والمسار
        بيوريك فين انت من الشهر. اليوم اللي بيفوت مش بيشيل حاجة كسبتها.
      </p>
    </div>
  );
}
