import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import useModalLayer from '../../hooks/useModalLayer';

export default function Modal({ isOpen, onClose, title, children }) {
  const dialogRef = useRef(null);

  useModalLayer({
    isOpen,
    onEscape: onClose,
    containerRef: dialogRef,
  });

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9990] flex items-center justify-center p-4 bg-[#081b29]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl sw-modal-card overflow-hidden animate-modal-pop"
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#007577]/60 flex-shrink-0">
          <h3 className="text-base sm:text-lg font-bold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}