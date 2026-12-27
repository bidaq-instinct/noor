import { NavLink, useLocation } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { BOTTOM_NAV, HUBS } from '../../lib/navigation';

const ITEMS = BOTTOM_NAV;

export function BottomNav() {
  const { pathname } = useLocation();
  // a tab stays lit while the reader is on any screen inside its section
  const inSection = (to: string) =>
    (HUBS[to.replace('/hub/', '')] ?? []).some((group) =>
      group.to.some((path) => pathname === path || pathname.startsWith(path.replace(/\/1$/, '') + '/')),
    );
  return (
    <nav className="safe-b fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/92 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[600px] items-stretch justify-between px-1.5 pt-1">
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => navigator.vibrate?.(8)}
            className={({ isActive: exact }) => {
              const isActive = exact || inSection(item.to);
              return (
              'tap flex flex-1 flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] px-1 py-1.5 text-[var(--text-xs)] ' +
              (isActive ? 'font-semibold text-accent' : 'text-muted')
              );
            }}
          >
            {({ isActive: exact }) => {
              const isActive = exact || inSection(item.to);
              return (
              <>
                <span
                  className={
                    'grid h-7 w-12 place-items-center rounded-full transition-colors ' +
                    (isActive ? 'bg-accent-soft' : 'bg-transparent')
                  }
                >
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="whitespace-nowrap text-[11px] min-[360px]:text-[var(--text-xs)]">{item.label}</span>
              </>
              );
            }}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
