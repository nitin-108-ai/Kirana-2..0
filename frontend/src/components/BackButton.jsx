import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function BackButton({
  fallbackTo = '/',
  label = 'Back',
  forceFallback = false,
  onBeforeBack = null,
  className = '',
}) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (typeof onBeforeBack === 'function') {
      const proceed = onBeforeBack();
      if (proceed === false) return;
    }

    const historyIdx = window.history?.state?.idx;
    if (!forceFallback && typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-kirana-50 hover:text-kirana-800 hover:border-kirana-300 text-xs font-bold shadow-sm transition ${className}`}
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}
