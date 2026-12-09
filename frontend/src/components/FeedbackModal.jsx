import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, X, Loader2 } from 'lucide-react';

export default function FeedbackModal({
  open,
  type = 'success', // 'success' | 'error' | 'warning' | 'confirm'
  title,
  message,
  confirmText = 'OK',
  cancelText = 'Cancel',
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;

  const isConfirm = type === 'confirm';
  const iconMap = {
    success: {
      Icon: CheckCircle2,
      ring: 'bg-kirana-100 text-kirana-700 border-kirana-200',
      btn: 'bg-kirana-700 hover:bg-kirana-800 text-white',
      header: 'from-kirana-800 to-kirana-600',
    },
    error: {
      Icon: XCircle,
      ring: 'bg-red-100 text-red-600 border-red-200',
      btn: 'bg-red-600 hover:bg-red-700 text-white',
      header: 'from-red-700 to-red-600',
    },
    warning: {
      Icon: AlertTriangle,
      ring: 'bg-saffron-100 text-saffron-600 border-saffron-200',
      btn: 'bg-saffron-600 hover:bg-saffron-700 text-white',
      header: 'from-saffron-600 to-saffron-500',
    },
    confirm: {
      Icon: AlertTriangle,
      ring: 'bg-saffron-100 text-saffron-600 border-saffron-200',
      btn: 'bg-red-600 hover:bg-red-700 text-white',
      header: 'from-kirana-800 via-kirana-700 to-saffron-600',
    },
  };

  const cfg = iconMap[type] || iconMap.success;
  const Icon = cfg.Icon;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
        <div className={`bg-gradient-to-r ${cfg.header} px-5 py-3.5 text-white flex items-center justify-between`}>
          <span className="font-bold text-sm tracking-wide">
            {title || (type === 'success' ? 'Success' : type === 'error' ? 'Error' : 'Confirm Action')}
          </span>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/15 transition"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 text-center space-y-4">
          <div className={`w-14 h-14 mx-auto rounded-full border-2 flex items-center justify-center ${cfg.ring}`}>
            <Icon className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            {title && <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>}
            <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            {isConfirm && (
              <button
                type="button"
                disabled={loading}
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold transition disabled:opacity-50"
              >
                {cancelText}
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={isConfirm ? onConfirm : onClose}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold shadow-sm transition inline-flex items-center gap-1.5 disabled:opacity-60 ${cfg.btn}`}
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{confirmText}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
