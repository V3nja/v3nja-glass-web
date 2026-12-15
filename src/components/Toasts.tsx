import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import type { ToastItem } from '../hooks/useToasts';

interface ToastsProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast glass-card toast-${t.kind}`}>
          <span className="toast-icon" aria-hidden="true">
            {t.kind === 'success' ? (
              <CheckCircle2 size={18} />
            ) : t.kind === 'error' ? (
              <TriangleAlert size={18} />
            ) : (
              <Info size={18} />
            )}
          </span>
          <div className="toast-body">
            <strong>{t.title}</strong>
            {t.message && <span>{t.message}</span>}
          </div>
          <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => onDismiss(t.id)}>
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
