import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Icon } from '../../components/ui/Icon';

/**
 * A route that does not exist used to render nothing: an empty page with a
 * bottom bar and no way to tell whether the app had broken. This says what
 * happened and gives one way back.
 */
export function NotFoundPage() {
  return (
    <div className="fade-up space-y-3">
      <Card className="space-y-2 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent">
          <Icon name="search" size={20} />
        </div>
        <h1 className="text-[var(--text-md)] font-bold">الصفحة دي مش موجودة</h1>
        <p className="text-[var(--text-sm)] leading-relaxed text-muted">
          يمكن اللينك قديم أو مكتوب غلط. مفيش حاجة اتغيرت في بياناتك.
        </p>
        <Link
          to="/"
          className="mx-auto mt-1 flex min-h-[44px] w-fit items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-4 text-[var(--text-sm)] font-semibold text-white"
        >
          <Icon name="home" size={16} />
          الرئيسية
        </Link>
      </Card>
    </div>
  );
}
