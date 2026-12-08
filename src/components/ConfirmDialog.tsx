import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="max-w-md w-full bg-[#141414] border border-[#303030] rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-3 text-[#EF4444]">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <h3 id="confirm-dialog-title" className="text-lg font-semibold text-white">
            {title}
          </h3>
        </div>
        <p className="text-sm text-[#A3A3A3] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-[#303030] bg-[#1E1E1E] text-sm font-medium text-white hover:border-[#A3A3A3] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-[#EF4444] text-sm font-semibold text-white hover:bg-[#DC2626] transition-colors"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
