import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, X } from 'lucide-react';
import useModalLayer, { hasOpenModalLayer } from '../../hooks/useModalLayer';

const InstallPWA = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const isDismissed = localStorage.getItem('pwaPromptDismissed');
    if (isDismissed) return;

    let timerId = null;

    const tryShow = () => {
      if (hasOpenModalLayer()) {
        timerId = setTimeout(tryShow, 2000);
        return;
      }
      setShowPopup(true);
    };

    const activatePrompt = (promptEvent) => {
      if (!promptEvent) return;
      setDeferredPrompt(promptEvent);
      if (timerId) clearTimeout(timerId);
      timerId = setTimeout(tryShow, 1500);
    };

    if (window.deferredPwaPrompt) activatePrompt(window.deferredPwaPrompt);

    const handleCustomEvent = () => {
      if (window.deferredPwaPrompt) activatePrompt(window.deferredPwaPrompt);
    };

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      window.deferredPwaPrompt = e;
      activatePrompt(e);
    };

    window.addEventListener('pwa-install-available', handleCustomEvent);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('pwa-install-available', handleCustomEvent);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || window.deferredPwaPrompt;
    if (!promptEvent) return;

    try {
      promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // Browser may block or invalidate a previously consumed install prompt
    } finally {
      localStorage.setItem('pwaPromptDismissed', 'true');
      window.deferredPwaPrompt = null;
      setDeferredPrompt(null);
      setShowPopup(false);
    }
  };

  const handleCancel = () => {
    localStorage.setItem('pwaPromptDismissed', 'true');
    setShowPopup(false);
  };

  useModalLayer({
    isOpen: showPopup,
    onEscape: handleCancel,
    containerRef: dialogRef,
  });

  if (!showPopup) return null;

  return createPortal(
    <div
      onClick={handleCancel}
      className="fixed inset-0 z-[9970] flex items-end pb-20 md:pb-0 md:items-center justify-center bg-[#081b29]/80 backdrop-blur-md p-4 px-5"
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[380px] bg-[#004558]/95 border border-[#007577]/65 rounded-2xl p-6 shadow-[0_24px_64px_rgba(8,27,41,0.9)] animate-modal-pop"
      >
        <button
          onClick={handleCancel}
          aria-label="Close install prompt"
          className="absolute top-4 right-4 p-1.5 rounded-full text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-4 mb-5 pr-6">
          <div className="h-14 w-14 rounded-2xl flex items-center justify-center sw-brand-gradient text-[#081b29] shadow-lg flex-shrink-0">
            <Download className="w-7 h-7" />
          </div>

          <div className="min-w-0">
            <h3 className="text-white font-bold text-xl leading-tight">
              Install SonicWave
            </h3>
            <p className="text-[#8bd377] text-xs sm:text-sm mt-0.5 truncate font-medium">
              Native Audio Streaming App
            </p>
          </div>
        </div>

        <p className="text-white/80 text-sm mb-6 leading-relaxed">
          Install SonicWave on your home screen for quick access, full-screen
          controls, and a faster native app experience.
        </p>

        <div className="flex gap-3.5">
          <button
            onClick={handleCancel}
            className="flex-1 py-3 rounded-xl bg-[#081b29] hover:bg-[#007577]/55 border border-[#007577] text-white text-sm font-semibold transition active:scale-95"
          >
            Cancel
          </button>

          <button
            onClick={handleInstallClick}
            className="flex-1 py-3 rounded-xl sw-btn-primary text-sm"
          >
            Install
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default InstallPWA;