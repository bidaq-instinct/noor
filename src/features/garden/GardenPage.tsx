import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { todayKey, useSettings } from '../../app/store';
import {
  DECORATIONS,
  SEEDS_PER_GOLDEN_DAY,
  canBuyDecor,
  canBuildNext,
  decorCount,
  goldenDaysCount,
  mosqueStage,
  mosqueStageName,
  nextStructure,
  placedDecor,
  seedsSpent,
  treeStage,
  treeStageName,
  type DecorKind,
} from '../../lib/garden';
import { PLANT_COLORS, oasisPlants } from '../../lib/oasis';
import { arabicWords, goldenDaysCount as goldenDaysPhrase, seedsCount, seedsWords } from '../../lib/arabicCount';
import { seedsBalanceNow, seedsEarnedNow } from '../../lib/taskSeeds';

const WIDTH = 360;
const HEIGHT = 300;
/** the line the garden stands on */
const GROUND_Y = 206;

/** The tree, drawn from primitives and grown by the golden days alone. */
function Tree({ stage }: { stage: number }) {
  const x = 118;
  const y = GROUND_Y + 4;
  if (stage === 0) {
    return (
      <g>
        <ellipse cx={x} cy={y} rx={7} ry={2.4} fill="#2f5c3d" opacity={0.5} />
        <path d={`M${x} ${y} q1 -5 -2 -7`} stroke="#3f7f4f" strokeWidth={1.6} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const trunkH = 18 + stage * 13;
  const crown = 12 + stage * 5.5;
  const topY = y - trunkH;
  return (
    <g>
      <ellipse cx={x} cy={y} rx={14 + stage * 2} ry={3.4} fill="#2f5c3d" opacity={0.35} />
      <path
        d={`M${x - 2.6} ${y} Q${x - 1} ${y - trunkH * 0.6} ${x} ${topY}`}
        stroke="#6b4a2f"
        strokeWidth={2.6 + stage * 0.5}
        fill="none"
        strokeLinecap="round"
      />
      <path d={`M${x} ${y - trunkH * 0.55} q-9 -6 -14 -2`} stroke="#6b4a2f" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <path d={`M${x} ${y - trunkH * 0.68} q9 -7 15 -3`} stroke="#6b4a2f" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <circle cx={x} cy={topY} r={crown} fill="#2f7d5c" />
      <circle cx={x - crown * 0.62} cy={topY + crown * 0.34} r={crown * 0.66} fill="#3b8f66" />
      <circle cx={x + crown * 0.62} cy={topY + crown * 0.3} r={crown * 0.6} fill="#35855e" />
      <circle cx={x} cy={topY - crown * 0.5} r={crown * 0.55} fill="#43a074" />
      {stage >= 5 && (
        <g>
          <circle cx={x - crown * 0.4} cy={topY - crown * 0.15} r={2.4} fill="#e9c46a" />
          <circle cx={x + crown * 0.3} cy={topY + crown * 0.25} r={2.2} fill="#e9c46a" />
          <circle cx={x + crown * 0.1} cy={topY - crown * 0.5} r={2} fill="#f2cc8f" />
          <circle cx={x - crown * 0.15} cy={topY + crown * 0.45} r={2} fill="#f2cc8f" />
        </g>
      )}
    </g>
  );
}

/** The mosque, growing in place: a prayer room, then palms, then clay and a dome. */
function Mosque({ stage }: { stage: number }) {
  if (stage === 0) {
    return (
      <g>
        <ellipse cx={228} cy={GROUND_Y + 4} rx={26} ry={5} fill="#2f5c3d" opacity={0.22} />
        <text x={228} y={GROUND_Y - 4} textAnchor="middle" fontSize="9" fill="#4b6b58">
          مكان المسجد
        </text>
      </g>
    );
  }
  const clay = stage >= 3;
  const wall = clay ? '#b0714f' : '#e8e2d2';
  const wallDark = clay ? '#94573c' : '#d3cab4';
  const roof = clay ? '#8c4f36' : '#2f7d5c';
  const baseY = GROUND_Y + 2;
  const width = 52 + stage * 6;
  const height = 26 + stage * 7;
  const left = 228 - width / 2;
  const domeR = 11 + stage * 2;
  return (
    <g>
      <ellipse cx={228} cy={baseY + 2} rx={width * 0.62} ry={5} fill="#2f5c3d" opacity={0.28} />
      <rect x={left} y={baseY - height} width={width} height={height} rx={2} fill={wall} />
      <rect x={left} y={baseY - height} width={width} height={3} fill={wallDark} />
      {/* the door, then two windows once it is more than a prayer room */}
      <path
        d={`M228 ${baseY} v-${Math.min(16, height - 8)} a6 6 0 0 1 12 0 v${Math.min(16, height - 8)} z`}
        fill={clay ? '#5d3524' : '#2f7d5c'}
        opacity={0.85}
      />
      {stage >= 2 && (
        <>
          <rect x={left + 8} y={baseY - height + 9} width={6} height={7} rx={1} fill="#f2cc8f" opacity={0.9} />
          <rect x={left + width - 14} y={baseY - height + 9} width={6} height={7} rx={1} fill="#f2cc8f" opacity={0.9} />
        </>
      )}
      {stage >= 2 && (
        <path d={`M${left - 3} ${baseY - height} h${width + 6} l-4 -6 h-${width - 2} z`} fill={roof} />
      )}
      {clay ? (
        <>
          <path
            d={`M${228 - domeR} ${baseY - height - (stage >= 2 ? 6 : 0)} a${domeR} ${domeR} 0 0 1 ${domeR * 2} 0 z`}
            fill="#2f7d5c"
          />
          <circle cx={228} cy={baseY - height - (stage >= 2 ? 6 : 0) - domeR} r={1.8} fill="#e9c46a" />
          <rect x={left + width - 6} y={baseY - height - 22} width={5} height={22} fill={wallDark} />
          <path d={`M${left + width - 8} ${baseY - height - 22} h9 l-4.5 -7 z`} fill={roof} />
        </>
      ) : (
        <path
          d={`M${228 - domeR} ${baseY - height} a${domeR} ${domeR * 0.8} 0 0 1 ${domeR * 2} 0 z`}
          fill={roof}
        />
      )}
      {stage >= 2 && (
        <g fill="#2f7d5c">
          <rect x={left - 12} y={baseY - 16} width={2} height={16} />
          <path d={`M${left - 17} ${baseY - 16} q6 -9 12 0 z`} />
          <rect x={left + width + 10} y={baseY - 14} width={2} height={14} />
          <path d={`M${left + width + 5} ${baseY - 14} q6 -8 12 0 z`} />
        </g>
      )}
    </g>
  );
}

/** One decoration, from primitives. */
function DecorMark({ kind, x, y, scale }: { kind: DecorKind; x: number; y: number; scale: number }) {
  const s = scale;
  switch (kind) {
    case 'palm':
      return (
        <g>
          <path d={`M${x} ${y} q-3 -16 1 -24`} stroke="#7a5334" strokeWidth={2.4 * s} fill="none" strokeLinecap="round" />
          {[-1, 0, 1].map((dir) => (
            <path
              key={dir}
              d={`M${x + 1 * s} ${y - 24 * s} q${dir * 12} -6 ${dir * 17} 2`}
              stroke="#2f7d5c"
              strokeWidth={2.2 * s}
              fill="none"
              strokeLinecap="round"
            />
          ))}
        </g>
      );
    case 'tree':
      return (
        <g>
          <rect x={x - 1.4} y={y - 12 * s} width={2.8 * s} height={12 * s} fill="#6b4a2f" />
          <circle cx={x} cy={y - 15 * s} r={7 * s} fill="#3b8f66" />
          <circle cx={x + 4 * s} cy={y - 12 * s} r={2} fill="#e9c46a" />
        </g>
      );
    case 'bush':
      return (
        <g>
          <ellipse cx={x} cy={y - 4 * s} rx={7 * s} ry={5 * s} fill="#3b8f66" />
          <circle cx={x - 3 * s} cy={y - 6 * s} r={1.3} fill="#fff8e1" />
          <circle cx={x + 3 * s} cy={y - 4 * s} r={1.3} fill="#fff8e1" />
        </g>
      );
    case 'flower':
      return (
        <g>
          <path d={`M${x} ${y} v-6`} stroke="#2f7d5c" strokeWidth={1.2} />
          {[0, 90, 180, 270].map((a) => (
            <circle
              key={a}
              cx={x + Math.cos((a * Math.PI) / 180) * 2.2}
              cy={y - 6 + Math.sin((a * Math.PI) / 180) * 2.2}
              r={1.5}
              fill="#e76f51"
            />
          ))}
          <circle cx={x} cy={y - 6} r={1.2} fill="#e9c46a" />
        </g>
      );
    case 'lamp':
      return (
        <g>
          <rect x={x - 0.8} y={y - 16 * s} width={1.6} height={16 * s} fill="#4b5563" />
          <path d={`M${x - 3} ${y - 16 * s} h6 l-3 -4 z`} fill="#4b5563" />
          <rect x={x - 3} y={y - 13 * s} width={6} height={7} rx={1.4} fill="#e9c46a" opacity={0.95} />
        </g>
      );
    case 'stone':
    default:
      return (
        <g>
          <ellipse cx={x} cy={y - 2} rx={8 * s} ry={4 * s} fill="#b9b2a3" />
          <ellipse cx={x} cy={y - 3.4} rx={7 * s} ry={3.2 * s} fill="#cfc8b8" />
        </g>
      );
  }
}

/** The small plant a golden day grows, in the strip along the front. */
function GoldenPlant({ index, colorIndex }: { index: number; colorIndex: number }) {
  const x = 26 + index * 26;
  const y = HEIGHT - 16;
  const colours = PLANT_COLORS[colorIndex % PLANT_COLORS.length];
  return (
    <g>
      <path d={`M${x} ${y} q1 -8 -1 -12`} stroke={colours.stem} strokeWidth={1.5} fill="none" strokeLinecap="round" />
      <circle cx={x - 1} cy={y - 13} r={2.4} fill={colours.bloom} />
      <circle cx={x - 4} cy={y - 9} r={1.7} fill={colours.stem} opacity={0.85} />
    </g>
  );
}

/**
 * الحديقة: a green garden the golden days grow. The tree and the mosque come
 * from the days themselves, the seeds buy the rest, and everything is drawn
 * here as SVG: offline, on the device, with no image asset and no network.
 */
export function GardenPage() {
  const habits = useSettings((s) => s.habits);
  const habitLog = useSettings((s) => s.habitLog);
  const prayerLog = useSettings((s) => s.prayerLog);
  const garden = useSettings((s) => s.garden);
  const buildNext = useSettings((s) => s.buildNext);
  const buyDecor = useSettings((s) => s.buyDecor);
  const today = todayKey();

  const taskSeeds = useSettings((s) => s.taskSeeds);
  const goldenDays = useMemo(
    () => goldenDaysCount(habits, habitLog, prayerLog, today),
    [habits, habitLog, prayerLog, today],
  );
  const balance = seedsBalanceNow(taskSeeds, garden);
  const spent = seedsSpent(garden);
  const earned = seedsEarnedNow(taskSeeds);
  const tree = treeStage(goldenDays);
  const mosque = mosqueStage(goldenDays);
  const next = nextStructure(garden);
  const canBuild = canBuildNext(garden, balance);
  const decor = placedDecor(garden);
  const plants = useMemo(
    () => oasisPlants(habits, habitLog, prayerLog, today, 12),
    [habits, habitLog, prayerLog, today],
  );

  const [confirmBuild, setConfirmBuild] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [justBought, setJustBought] = useState<string | null>(null);

  // the quiet celebration: a short pop on the thing that was just placed, and
  // nothing at all for anyone who asked for reduced motion (see .garden-pop)
  useEffect(() => {
    if (!justBought) return;
    const timer = setTimeout(() => setJustBought(null), 900);
    return () => clearTimeout(timer);
  }, [justBought]);

  const previewDecor = preview ? DECORATIONS.find((d) => d.id === preview) : undefined;

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="الحديقة" subtitle="شجرة ومسجد بيكبروا مع كل يوم ذهبي" />

      <Card className="p-0">
        <div className="flex items-start justify-between gap-2 px-4 pb-1 pt-3.5">
          <div className="min-w-0">
            <p className="text-[var(--text-sm)] font-semibold">
              <span data-testid="seeds-balance">{seedsWords(balance)}</span>
            </p>
            {/* Three deliberate lines, one idea each, never a word on a line of
                its own. The digits are Latin now, so they are safe to read; the
                word still agrees with the number (٣ بذور، ١٥ بذرة). */}
            <p className="mt-0.5 text-[var(--text-2xs)] leading-relaxed text-muted">
              <span className="block">{goldenDays === 0 ? 'مفيش أيام ذهبية لسه' : goldenDaysPhrase(goldenDays)}</span>
              <span className="block">كسبت {seedsCount(earned)}</span>
              {spent > 0 && <span className="block">صرفت {seedsCount(spent)}</span>}
            </p>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full"
          role="img"
          aria-label={`حديقة فيها ${toArabicDigits(goldenDays)} يوم ذهبي و${toArabicDigits(mosque)} مسجد`}
          data-testid="garden-scene"
        >
          <defs>
            <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--garden-sky-1, #dff1e4)" />
              <stop offset="70%" stopColor="var(--garden-sky-2, #eef7ec)" />
              <stop offset="100%" stopColor="var(--garden-sky-3, #f6fbf3)" />
            </linearGradient>
            <linearGradient id="garden-ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--garden-grass-1, #7cc08b)" />
              <stop offset="100%" stopColor="var(--garden-grass-2, #4f9a67)" />
            </linearGradient>
            <linearGradient id="garden-water" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--garden-water-1, #8fd3e8)" />
              <stop offset="100%" stopColor="var(--garden-water-2, #5fb4d6)" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="url(#garden-sky)" />
          <circle cx={WIDTH * 0.82} cy={54} r={20} fill="#f2cc8f" opacity={0.9} />
          <circle cx={WIDTH * 0.82} cy={54} r={34} fill="#f2cc8f" opacity={0.18} />

          <path
            d={`M0 ${GROUND_Y} Q ${WIDTH * 0.35} ${GROUND_Y - 12} ${WIDTH * 0.62} ${GROUND_Y - 2} T ${WIDTH} ${GROUND_Y + 6} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z`}
            fill="url(#garden-ground)"
          />
          {/* a path from the gate to the mosque, once it is built */}
          {garden.built.includes('path') && (
            <path
              d={`M232 ${GROUND_Y + 4} L246 ${HEIGHT} L150 ${HEIGHT} L222 ${GROUND_Y + 4} Z`}
              fill="#e8dcc0"
              opacity={0.85}
            />
          )}
          {/* the stream along one side */}
          {garden.built.includes('stream') && (
            <path
              d={`M0 ${GROUND_Y + 34} Q 60 ${GROUND_Y + 22} 96 ${GROUND_Y + 44} Q 120 ${GROUND_Y + 58} 96 ${HEIGHT} L 0 ${HEIGHT} Z`}
              fill="url(#garden-water)"
              opacity={0.75}
            />
          )}
          {/* the wall around the garden, and the gate on its front */}
          {garden.built.includes('wall') && (
            <g>
              <rect x={4} y={GROUND_Y - 8} width={WIDTH - 8} height={9} rx={2} fill="#d3ab86" />
              {Array.from({ length: 15 }, (_, i) => (
                <rect key={i} x={8 + i * 24} y={GROUND_Y - 13} width={13} height={6} rx={1.5} fill="#bd9068" />
              ))}
            </g>
          )}
          {garden.built.includes('gate') && (
            <g>
              <rect x={150} y={HEIGHT - 34} width={5} height={30} rx={1.6} fill="#2f7d5c" />
              <rect x={242} y={HEIGHT - 34} width={5} height={30} rx={1.6} fill="#2f7d5c" />
              <path d={`M148 ${HEIGHT - 34} q48 -16 96 0`} stroke="#2f7d5c" strokeWidth={3.4} fill="none" />
              <circle cx={198} cy={HEIGHT - 46} r={2.4} fill="#e9c46a" />
            </g>
          )}

          <Mosque stage={mosque} />
          <Tree stage={tree} />

          {/* the bench under the tree */}
          {garden.built.includes('bench') && (
            <g>
              <rect x={92} y={GROUND_Y - 4} width={30} height={3.4} rx={1.4} fill="#8a6a45" />
              <rect x={95} y={GROUND_Y - 1} width={3} height={6} fill="#6b4a2f" />
              <rect x={116} y={GROUND_Y - 1} width={3} height={6} fill="#6b4a2f" />
            </g>
          )}

          {decor.map(({ purchase, spot }) => {
            const item = DECORATIONS.find((d) => d.id === purchase.id);
            if (!item) return null;
            const pop = justBought === purchase.id + purchase.day ? ' garden-pop' : '';
            return (
              <g key={purchase.id + purchase.day} className={pop}>
                <DecorMark kind={item.kind} x={spot.x} y={spot.y} scale={spot.scale} />
              </g>
            );
          })}

          {/* the preview: what the decoration would look like, in place, before paying */}
          {previewDecor && decor.length < 10 && (
            <g opacity={0.45} data-testid="decor-preview">
              <DecorMark
                kind={previewDecor.kind}
                x={[292, 62, 250, 104, 312, 46, 274, 78, 220, 138][decor.length]}
                y={[214, 210, 236, 238, 246, 244, 190, 188, 252, 252][decor.length]}
                scale={[1, 1, 0.92, 0.92, 0.86, 0.86, 0.9, 0.9, 0.8, 0.8][decor.length]}
              />
            </g>
          )}

          {plants.map((plant, index) => (
            <GoldenPlant key={plant.day} index={index} colorIndex={plant.type} />
          ))}
        </svg>

        <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-1">
          <p className="min-w-0 text-[var(--text-2xs)] leading-relaxed text-muted">
            {treeStageName(tree)} · {mosqueStageName(mosque)}
          </p>
          <Link
            to="/golden"
            className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[10.5px] font-semibold text-accent"
          >
            اليوم الذهبي
          </Link>
        </div>
      </Card>

      <Card>
        <p className="text-[var(--text-sm)] font-semibold">ابنِ</p>
        {next ? (
          <>
            <p className="mt-1 text-[var(--text-2xs)] leading-relaxed text-muted">
              اللي جاي: {next.name} — {next.note}
            </p>
            <p className="mt-1 text-[var(--text-2xs)] text-muted">
              سعره {seedsCount(next.price)} · معاك {seedsWords(balance)}
            </p>
            {confirmBuild ? (
              <div className="mt-2 space-y-2">
                <p className="text-[var(--text-xs)] font-semibold">
                  هتبني {next.name} بـ{seedsCount(next.price)}؟
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="confirm-build"
                    onClick={() => {
                      buildNext();
                      setConfirmBuild(false);
                      setJustBought('built' + next.id);
                    }}
                    className="min-h-[44px] flex-1 rounded-[var(--radius-md)] bg-accent text-[var(--text-sm)] font-semibold text-white"
                  >
                    أكّد
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBuild(false)}
                    className="min-h-[44px] flex-1 rounded-[var(--radius-md)] border border-line text-[var(--text-sm)]"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                data-testid="build-button"
                disabled={!canBuild}
                onClick={() => setConfirmBuild(true)}
                className={
                  'mt-2 min-h-[44px] w-full rounded-[var(--radius-md)] border text-[var(--text-sm)] font-semibold ' +
                  (canBuild ? 'border-accent text-accent' : 'border-line text-muted opacity-60')
                }
              >
                {canBuild ? `ابنِ ${next.name}` : `محتاج ${seedsCount(next.price - balance)} كمان`}
              </button>
            )}
          </>
        ) : (
          <p className="mt-1 text-[var(--text-2xs)] text-muted">الحديقة كاملة — كل حاجة اتبنت</p>
        )}
      </Card>

      <Card>
        <p className="text-[var(--text-sm)] font-semibold">زوّق الحديقة</p>
        <p className="mt-1 text-[var(--text-2xs)] text-muted">كل قطعة بتتشال على طول، والسعر بالبذور.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {DECORATIONS.map((item) => {
            const owned = decorCount(garden, item.id);
            const affordable = canBuyDecor(garden, balance, item.id);
            const full = owned >= item.max;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`decor-${item.id}`}
                disabled={!affordable}
                onClick={() => setPreview(preview === item.id ? null : item.id)}
                className={
                  'flex min-h-[44px] flex-col items-start justify-center rounded-[var(--radius-md)] border px-3 py-2 text-start ' +
                  (preview === item.id
                    ? 'border-accent bg-accent-soft'
                    : affordable
                      ? 'border-line'
                      : 'border-line opacity-55')
                }
              >
                <span className="text-[var(--text-xs)] font-semibold">{item.name}</span>
                <span className="text-[var(--text-2xs)] whitespace-nowrap text-muted">
                  {full ? 'خلصت' : seedsCount(item.price)}
                  {owned > 0 && !full ? ` · عندك ${arabicWords(owned)}` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {previewDecor && (
          <div className="mt-2 space-y-2 rounded-[var(--radius-md)] border border-accent/40 bg-accent-soft/40 p-2">
            <p className="text-[var(--text-xs)] font-semibold">
              تحط {previewDecor.name} بـ{seedsCount(previewDecor.price)}؟
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="confirm-decor"
                disabled={!canBuyDecor(garden, balance, previewDecor.id)}
                onClick={() => {
                  buyDecor(previewDecor.id);
                  setJustBought(previewDecor.id + today);
                  setPreview(null);
                }}
                className="min-h-[44px] flex-1 rounded-[var(--radius-md)] bg-accent text-[var(--text-sm)] font-semibold text-white disabled:opacity-50"
              >
                أكّد
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="min-h-[44px] flex-1 rounded-[var(--radius-md)] border border-line text-[var(--text-sm)]"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          الشجرة والمسجد بيكبروا من أيامك الذهبية، مش من البذور. كل يوم ذهبي بيكسبك{' '}
          {seedsCount(SEEDS_PER_GOLDEN_DAY)}، والبذور بتتبني بيها الحديقة بس. مفيش حاجة بتتشرى بفلوس، وكل ده
          على جهازك.
        </p>
      </Card>
    </div>
  );
}
