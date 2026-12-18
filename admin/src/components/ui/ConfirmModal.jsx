import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, X, Loader2 } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm Delete',
  cancelLabel = 'Cancel',
  variant = 'warning', // 'warning' | 'primary'
  targetItem = null, // Optional: { label, sublabel, image, shape: 'circle' | 'square' }
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const isWarning = variant === 'warning';

  const modalNode = (
    <div
      onClick={() => !loading && onCancel?.()}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#081b29]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-2xl bg-[#004558]/95 backdrop-blur-xl p-6 shadow-[0_24px_64px_rgba(8,27,41,0.92)] border animate-modal-pop ${
          isWarning ? 'border-[#f9f871]/45' : 'border-[#007577]/60'
        }`}
      >
        {/* Top-Right Close Button */}
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          aria-label="Close confirmation dialog"
          className="absolute top-4 right-4 p-1.5 rounded-full text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition disabled:opacity-40"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center space-y-4">
          {/* Glowing Icon Badge */}
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center border shadow-lg ${
              isWarning
                ? 'bg-[#081b29]/80 border-[#f9f871]/35 text-[#f9f871] shadow-[0_0_24px_rgba(249,248,113,0.18)]'
                : 'bg-[#081b29]/80 border-[#8bd377]/40 text-[#8bd377] shadow-[0_0_24px_rgba(139,211,119,0.18)]'
            }`}
          >
            {isWarning ? (
              <AlertTriangle className="w-7 h-7" />
            ) : (
              <HelpCircle className="w-7 h-7" />
            )}
          </div>

          {/* Title & Description */}
          <div className="space-y-1.5 px-1">
            <h3
              id="confirm-modal-title"
              className="text-lg font-bold text-white leading-snug"
            >
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              {message}
            </p>
          </div>

          {/* Optional Target Item Preview Pill */}
          {targetItem?.label && (
            <div className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#081b29]/75 border border-[#007577]/60 text-left">
              {targetItem.image ? (
                <img
                  src={targetItem.image}
                  alt={targetItem.label}
                  className={`w-10 h-10 object-cover flex-shrink-0 border border-[#007577] ${
                    targetItem.shape === 'circle' ? 'rounded-full' : 'rounded-lg'
                  }`}
                />
              ) : (
                <div
                  className={`w-10 h-10 sw-avatar-gradient text-[#081b29] font-extrabold text-sm flex items-center justify-center flex-shrink-0 ${
                    targetItem.shape === 'circle' ? 'rounded-full' : 'rounded-lg'
                  }`}
                >
                  {targetItem.label.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {targetItem.label}
                </p>
                {targetItem.sublabel && (
                  <p className="text-[11px] text-[#8bd377] truncate">
                    {targetItem.sublabel}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3 w-full pt-2">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl bg-[#081b29] hover:bg-[#007577]/55 border border-[#007577] text-white text-xs sm:text-sm font-semibold transition disabled:opacity-40"
            >
              {cancelLabel}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${
                isWarning ? 'sw-btn-warning' : 'sw-btn-primary'
              }`}
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{loading ? 'Processing...' : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}