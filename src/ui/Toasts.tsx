import type { ReactNode } from 'react';

export type Toast = { id: number; icon: ReactNode; title: string; body?: string };

export function Toasts({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <button key={t.id} className="toast" onClick={() => onDismiss(t.id)}>
          <span className="toast-icon" aria-hidden="true">
            {t.icon}
          </span>
          <span>
            <strong>{t.title}</strong>
            {t.body && <span className="toast-body">{t.body}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
