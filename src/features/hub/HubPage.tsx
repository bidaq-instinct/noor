import { Link, useParams } from 'react-router-dom';
import { Icon } from '../../components/ui/Icon';
import { HOME_ALL, HUBS, type NavItem } from '../../lib/navigation';
import { NotFoundPage } from '../notfound/NotFoundPage';

/** One section of the app: a large card for the main destination, tiles for the rest. */
export function HubPage() {
  const { hub = '' } = useParams();
  const groups = HUBS[hub];
  if (!groups) return <NotFoundPage />;
  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const items = group.to
          .map((to) => HOME_ALL.find((item) => item.to === to))
          .filter((item): item is NavItem => Boolean(item));
        return (
          <section key={group.title}>
            <h2 className="mb-2 px-1 text-[var(--text-lg)] font-bold">{group.title}</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {items.map((item, i) => (
                <Link
                  key={item.to}
                  to={item.to}
                  style={{ animationDelay: `${i * 40}ms` }}
                  className={
                    'rise press flex rounded-[var(--radius-lg)] border p-4 ' +
                    (i === 0
                      ? 'col-span-2 items-center gap-3 border-transparent bg-gradient-to-br from-hero-from to-hero-to text-white'
                      : 'flex-col items-start gap-2 border-line bg-card')
                  }
                >
                  <span
                    className={
                      'grid h-11 w-11 shrink-0 place-items-center rounded-[var(--radius-md)] ' +
                      (i === 0 ? 'bg-white/15' : 'bg-accent-soft text-accent')
                    }
                  >
                    <Icon name={item.icon} size={21} />
                  </span>
                  <span>
                    <span className="block text-[var(--text-base)] font-semibold">{item.label}</span>
                    <span className={'block text-[var(--text-xs)] ' + (i === 0 ? 'text-white/85' : 'text-muted')}>
                      {item.hint}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
