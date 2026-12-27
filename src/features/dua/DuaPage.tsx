import { useEffect, useMemo, useState } from 'react';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';
import { PageHeader } from '../../components/ui/PageHeader';
import { toArabicDigits } from '../../lib/format';
import { useSettings } from '../../app/store';
import { DUA_GROUPS, duaSource } from '../../lib/dua';
import { formatSource } from '../../lib/adhkarSources';
import type { AdhkarSection } from '../../types';

/**
 * الأدعية: a themed way into the duʿā the app already carries.
 *
 * Every card shows the app's own wording, the repeat count and the printed
 * source (book, page, chapter). Nothing is written here and nothing is fetched:
 * the file ships with the app.
 */
export function DuaPage() {
  const favorites = useSettings((s) => s.favorites);
  const toggleFavorite = useSettings((s) => s.toggleFavorite);
  const [sections, setSections] = useState<AdhkarSection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/adhkar.json`)
      .then((res) => res.json())
      .then((data: AdhkarSection[]) => setSections(data))
      .catch(() => setFailed(true));
  }, []);

  const rows = useMemo(() => {
    if (!sections) return [];
    return DUA_GROUPS.map((group) => ({
      group,
      items: group.keys
        .map((key) => {
          const [sectionIndex, itemIndex] = key.split(':').map(Number);
          const item = sections[sectionIndex]?.items[itemIndex];
          if (!item) return null;
          const source = duaSource(key);
          return {
            key,
            text: item.x,
            count: item.r,
            source: source ? `${formatSource(source)} · ${source.bab}` : null,
          };
        })
        .filter((item): item is { key: string; text: string; count: number; source: string | null } => item !== null),
    }));
  }, [sections]);

  return (
    <div className="fade-up space-y-3">
      <PageHeader to="/" title="الأدعية" subtitle="النووي والنسائي — بالصفحة والباب" />

      <div className="flex items-center justify-between gap-2">
        <p className="text-[var(--text-xs)] leading-relaxed text-muted">
          دوس على <span className="font-semibold text-accent">+</span> جنب الدعاء تحفظه في المفضلة
        </p>
        <button
          type="button"
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites((on) => !on)}
          className={
            'rounded-full border px-2.5 py-1 text-[var(--text-xs)] ' +
            (onlyFavorites ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')
          }
        >
          المفضلة{favorites.length > 0 ? ` (${toArabicDigits(favorites.length)})` : ''}
        </button>
      </div>

      {/* topic shortcuts: the list is long, so the reader jumps to a group instead of scrolling */}
      <div className="flex flex-wrap gap-1.5">
        {rows.map(({ group }) => (
          <button
            key={group.id}
            type="button"
            onClick={() => {
              setOnlyFavorites(false);
              document.getElementById(`dua-${group.id}`)?.scrollIntoView?.({ block: 'start' });
            }}
            className="inline-flex min-h-[44px] items-center rounded-full border border-line px-3 text-[var(--text-xs)] text-muted active:bg-surface-2"
          >
            {group.title}
          </button>
        ))}
      </div>

      {failed && (
        <Card>
          <p className="text-[var(--text-sm)] text-muted">مش قادر أحمّل الأدعية. جرّب تفتح الشاشة تاني.</p>
        </Card>
      )}

      {!sections && !failed && (
        <Card>
          <p className="text-[var(--text-sm)] text-muted">بتحمّل…</p>
        </Card>
      )}

      {onlyFavorites && favorites.length === 0 && (
        <Card>
          <p className="text-[var(--text-sm)] font-semibold">لسه مفيش أدعية في المفضلة</p>
          <p className="mt-1 text-[var(--text-sm)] leading-relaxed text-muted">
            دوس على + جنب أي دعاء، وهتلاقيه هنا في أي وقت — من غير إنترنت.
          </p>
          <button
            type="button"
            onClick={() => setOnlyFavorites(false)}
            className="mt-2.5 inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border border-line px-3 text-[var(--text-sm)] text-accent"
          >
            رجّع كل الأدعية
          </button>
        </Card>
      )}

      {onlyFavorites && favorites.length > 0 && !favorites.some((key) => rows.some(({ items }) => items.some((item) => item.key === key))) && (
        <Card>
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            الأدعية اللي في المفضلة مش موجودة في القايمة دي. جرّب تفتح الشاشة تاني.
          </p>
        </Card>
      )}

      {rows.map(({ group, items }) => {
        const shown = onlyFavorites ? items.filter((item) => favorites.includes(item.key)) : items;
        if (!shown.length) return null;
        return (
          <div key={group.id} id={`dua-${group.id}`}>
            <SectionTitle>{group.title}</SectionTitle>
            <div className="space-y-2">
              {shown.map((item) => {
                const isFav = favorites.includes(item.key);
                return (
                  <Card key={item.key} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 text-[var(--text-base)] leading-[2.05]">{item.text}</p>
                      <button
                        type="button"
                        aria-label={isFav ? 'شيل من المفضلة' : 'ضيف للمفضلة'}
                        aria-pressed={isFav}
                        onClick={() => toggleFavorite(item.key)}
                        className={'grid h-11 w-11 shrink-0 place-items-center rounded-full ' + (isFav ? 'text-gold-ink' : 'text-muted')}
                      >
                        <Icon name={isFav ? 'bookmark' : 'plus'} size={14} />
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {item.count > 1 && (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[var(--text-2xs)] text-accent">
                          {toArabicDigits(item.count)} مرة
                        </span>
                      )}
                      {item.source && <span className="text-[var(--text-2xs)] leading-relaxed text-muted">{item.source}</span>}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
