import { Component, type ReactNode } from 'react';
import { logError } from '../lib/errorLog';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches a render error so a broken screen shows a way out instead of a white
 * page. The stored data is untouched: the user can reload and carry on.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    logError(error.message, 'render');
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[70vh] place-items-center p-6 text-center">
        <div className="w-full max-w-sm space-y-3">
          <p className="text-[var(--text-md)] font-bold">حصل خطأ في الشاشة دي</p>
          <p className="text-[var(--text-sm)] leading-relaxed text-muted">
            بياناتك كلها سليمة. جرّب تحديث الصفحة، ولو اتكرر ابعت صورة من الشاشة دي.
          </p>
          <pre
            dir="ltr"
            className="max-h-32 overflow-auto rounded-[var(--radius-md)] bg-card p-2 text-start text-[var(--text-2xs)] text-muted"
          >
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full rounded-[var(--radius-md)] bg-accent py-3 text-[var(--text-base)] text-white"
          >
            حدّث الصفحة
          </button>
        </div>
      </div>
    );
  }
}
