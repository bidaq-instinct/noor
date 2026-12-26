import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import {
  OASIS_ROW,
  PLANT_COLORS,
  oasisNote,
  oasisPlants,
  oasisSummary,
  plantLabel,
  type Plant,
} from '../../lib/oasis';

const WIDTH = 360;
const HEIGHT = 420;
const GROUND_Y = 288;
/** where the first (farthest) row stands */
const FIRST_ROW_Y = 302;

/**
 * How far apart the rows are: the rows spread over the whole ground so a full
 * garden fills it and a young one sits in the front rather than leaving a void.
 */
function rowStep(rows: number): number {
  if (rows <= 1) return 0;
  return (HEIGHT - 34 - FIRST_ROW_Y) / (rows - 1);
}

/** Where one plant stands on the drawing, and how big it is at that distance. */
function spot(plant: Plant, step: number, offset: number): { x: number; y: number; scale: number } {
  const colWidth = (WIDTH - 24) / OASIS_ROW;
  const x = 12 + (plant.col + offset) * colWidth + colWidth / 2 + (plant.jitter - 0.5) * (colWidth * 0.35);
  const y = FIRST_ROW_Y + plant.row * step;
  return { x, y, scale: 0.95 + plant.row * 0.07 };
}

/** One plant, drawn from primitives: a stem, two leaves, and a bloom once it flowers. */
function PlantMark({ plant, step, offset }: { plant: Plant; step: number; offset: number }) {
  const { x, y, scale } = spot(plant, step, offset);
  const colours = PLANT_COLORS[plant.type % PLANT_COLORS.length];
  // a little height variation, so the garden does not look printed
  const height = (15 + plant.stage * 6) * scale * (0.9 + plant.jitter * 0.25);
  const lean = (plant.jitter - 0.5) * 5 * scale;
  const topX = x + lean;
  const topY = y - height;
  const leaf = (dy: number, side: -1 | 1, size: number) => {
    const cx = x + lean / 2 + side * size * 0.9;
    const cy = y - height * dy;
    return (
      <ellipse
        key={`${dy}-${side}`}
        cx={cx}
        cy={cy}
        rx={size}
        ry={size * 0.52}
        fill={colours.stem}
        opacity={0.85}
        transform={`rotate(${side * 26} ${cx} ${cy})`}
      />
    );
  };
  return (
    <g>
      <title>{plantLabel(plant.day)}</title>
      <path
        d={`M${x} ${y} Q${x + lean / 2} ${y - height / 2} ${topX} ${topY}`}
        stroke={colours.stem}
        strokeWidth={1.6 * scale}
        fill="none"
        strokeLinecap="round"
      />
      {leaf(0.42, -1, 4.6 * scale)}
      {leaf(0.62, 1, 4.6 * scale)}
      {plant.stage >= 1 && leaf(0.78, -1, 3.8 * scale)}
      {plant.stage >= 2 && leaf(0.9, 1, 3.2 * scale)}
      {plant.stage >= 2 && <circle cx={topX} cy={topY} r={2.4 * scale} fill={colours.bloom} />}
      {plant.stage >= 3 && (
        <>
          <circle cx={topX - 3.4 * scale} cy={topY + 1.4 * scale} r={2.1 * scale} fill={colours.bloom} />
          <circle cx={topX + 3.4 * scale} cy={topY + 1.4 * scale} r={2.1 * scale} fill={colours.bloom} />
          <circle cx={topX} cy={topY - 3.8 * scale} r={2.1 * scale} fill={colours.bloom} />
          <circle cx={topX} cy={topY + 0.6 * scale} r={1.5 * scale} fill="#fff8e1" />
        </>
      )}
    </g>
  );
}

/**
 * الواحة: one plant per golden day, drawn offline as SVG from the habit log and
 * the prayer tracker. No image asset, no network, nothing stored twice.
 */
export function OasisPage() {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const today = todayKey();

  const plants = useMemo(() => oasisPlants(habits, habitLog, prayerLog, today), [habits, habitLog, prayerLog, today]);
  const summary = useMemo(
    () => oasisSummary(habits, habitLog, prayerLog, today),
    [habits, habitLog, prayerLog, today],
  );
  // back rows first, so a nearer plant overlaps the one behind it
  const ordered = useMemo(() => [...plants].sort((a, b) => b.row - a.row || a.col - b.col), [plants]);
  const rows = useMemo(() => Math.max(1, ...plants.map((plant) => plant.row + 1)), [plants]);
  const step = rowStep(rows);
  // a young garden with a single row sits in the middle instead of hugging one side
  const offset = rows === 1 ? Math.floor((OASIS_ROW - plants.length) / 2) : 0;

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="الواحة" subtitle="كل يوم ذهبي بيطلع نبته — بتكبر مع الأيام" />

      <Card className="p-0">
        <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
          <div>
            <p className="text-[var(--text-sm)] font-semibold">
              {toArabicDigits(summary.goldenDays)} يوم ذهبي · {toArabicDigits(summary.drawn)} نبته
            </p>
            <p className="mt-0.5 text-[var(--text-2xs)] text-muted">{oasisNote(summary)}</p>
          </div>
          <Link
            to="/habits"
            className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[var(--text-xs)] font-semibold text-accent"
          >
            العادات
          </Link>
        </div>

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full"
          role="img"
          aria-label={`واحة فيها ${toArabicDigits(summary.drawn)} نبته`}
        >
          <defs>
            <linearGradient id="oasis-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#12283a" />
              <stop offset="60%" stopColor="#1d3b46" />
              <stop offset="100%" stopColor="#2c4f47" />
            </linearGradient>
            <linearGradient id="oasis-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2f5c46" />
              <stop offset="100%" stopColor="#1d3b2f" />
            </linearGradient>
            <radialGradient id="oasis-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e9c46a" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#e9c46a" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="url(#oasis-sky)" />
          <circle cx={WIDTH * 0.76} cy={76} r={26} fill="#e9c46a" opacity={0.85} />
          <circle cx={WIDTH * 0.76} cy={76} r={54} fill="url(#oasis-glow)" />
          <circle cx={70} cy={52} r={1.6} fill="#ffffff" opacity={0.7} />
          <circle cx={126} cy={36} r={1.2} fill="#ffffff" opacity={0.55} />
          <circle cx={196} cy={58} r={1.4} fill="#ffffff" opacity={0.6} />

          <path
            d={`M0 ${GROUND_Y} Q ${WIDTH * 0.3} ${GROUND_Y - 26} ${WIDTH * 0.58} ${GROUND_Y - 4} T ${WIDTH} ${GROUND_Y + 10} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z`}
            fill="url(#oasis-ground)"
          />
          <ellipse cx={WIDTH * 0.24} cy={GROUND_Y + 46} rx={54} ry={13} fill="#2a6f7a" opacity={0.5} />
          <ellipse cx={WIDTH * 0.24} cy={GROUND_Y + 44} rx={38} ry={8} fill="#3f93a0" opacity={0.45} />

          {ordered.map((plant) => (
            <PlantMark key={plant.day} plant={plant} step={step} offset={offset} />
          ))}

          {plants.length === 0 && (
            <text x={WIDTH / 2} y={GROUND_Y + 70} textAnchor="middle" fontSize="13" fill="#cfe6dc" opacity={0.8}>
              أول يوم ذهبي بيطلع أول نبته
            </text>
          )}
        </svg>
      </Card>

      <Card>
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          النبته بتكبر مع الوقت: نبتة صغيرة أول يوم، وبعدها أوراق، وبعد ٣ أسابيع بتزهّر. الواحة كلها من بيانات
          العادات والصلوات اللي على جهازك، ومفيش حاجة بتتحمّل من النت.
        </p>
      </Card>
    </div>
  );
}
