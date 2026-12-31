import { AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'انصراف',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-indigo-950/75 backdrop-blur-sm animate-screen-enter"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-3xl glass-stage p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/20 border-2 border-amber-300/60 text-amber-300">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h3 className="text-xl font-extrabold text-white mb-2">{title}</h3>
        <p className="text-sm text-indigo-100/90 leading-relaxed mb-6">{message}</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="btn-3d btn-3d-purple min-h-[48px] rounded-2xl px-4 text-sm font-bold"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="btn-3d btn-3d-red min-h-[48px] rounded-2xl px-4 text-sm font-bold"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
