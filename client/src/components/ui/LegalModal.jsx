import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldCheck, FileText } from 'lucide-react';

export default function LegalModal({ isOpen, initialTab = 'terms', onClose }) {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalNode = (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#081b29]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[88vh] rounded-2xl bg-[#004558]/95 backdrop-blur-xl border border-[#007577]/60 shadow-[0_24px_64px_rgba(8,27,41,0.92)] flex flex-col overflow-hidden animate-modal-pop"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#007577]/60 flex-shrink-0">
          <div className="flex items-center gap-2.5 text-white font-bold text-base">
            <div className="w-8 h-8 rounded-xl bg-[#081b29]/75 border border-[#007577] flex items-center justify-center text-[#8bd377]">
              {tab === 'terms' ? (
                <FileText className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
            <span id="legal-modal-title">
              {tab === 'terms' ? 'Terms of Use' : 'Privacy Policy'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal modal"
            className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="px-6 py-3 bg-[#081b29]/45 border-b border-[#007577]/45 flex-shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#081b29]/80 border border-[#007577]/50">
            <button
              type="button"
              onClick={() => setTab('terms')}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                tab === 'terms'
                  ? 'sw-btn-primary shadow-sm'
                  : 'text-white/75 hover:text-[#8bd377]'
              }`}
            >
              Terms of Use
            </button>
            <button
              type="button"
              onClick={() => setTab('privacy')}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                tab === 'privacy'
                  ? 'sw-btn-primary shadow-sm'
                  : 'text-white/75 hover:text-[#8bd377]'
              }`}
            >
              Privacy Policy
            </button>
          </div>
        </div>

        {/* Scrollable Legal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs sm:text-sm text-white/85 leading-relaxed">
          {tab === 'terms' ? (
            <>
              <p className="text-[#8bd377] text-xs font-medium">
                Last Updated: December 2026
              </p>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  1. Acceptance of Terms
                </h4>
                <p>
                  By creating an account or streaming audio on SonicWave, you
                  agree to comply with these Terms of Use and all applicable
                  regulations governing digital media playback.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  2. Account Security & Email Providers
                </h4>
                <p>
                  You are responsible for maintaining the confidentiality of
                  your account credentials and 6-digit verification OTP codes.
                  Registration requires a reliable email provider (Gmail,
                  Outlook, Hotmail, Live, iCloud, or Yahoo).
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  3. User Content & Custom Playlists
                </h4>
                <p>
                  You are responsible for custom playlist titles, descriptions,
                  and uploaded artwork (profile avatars and playlist covers up
                  to 2MB). Abusive, unlawful, or infringing content may result
                  in account suspension.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  4. Fair Usage & Security Protections
                </h4>
                <p>
                  Automated scraping, brute-force login attempts, or
                  unauthorized redistribution of streamed audio files is
                  strictly prohibited and protected by automated IP-based rate
                  limiting.
                </p>
              </section>
            </>
          ) : (
            <>
              <p className="text-[#8bd377] text-xs font-medium">
                Last Updated: December 2026
              </p>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  1. Information We Collect
                </h4>
                <p>
                  We collect your name, verified email address, encrypted
                  password hash, optional 1:1 cropped profile picture, custom
                  playlists, liked songs, and listening history to deliver
                  personalized streaming features.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  2. How We Protect Your Data
                </h4>
                <p>
                  All passwords and 6-digit email OTPs are hashed with bcrypt
                  before storage. Authenticated routes use signed JSON Web
                  Tokens (JWT) and strict input validation.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  3. Listening History & Analytics
                </h4>
                <p>
                  Stream events power your personal Play History page and
                  platform-wide 7-day listening insights. You may delete
                  individual tracks or clear your entire Play History at any
                  time.
                </p>
              </section>
              <section className="space-y-1.5">
                <h4 className="text-[#8bd377] font-bold">
                  4. Account Deletion & Cascading File Cleanup
                </h4>
                <p>
                  You can permanently delete your account inside Profile
                  Settings. Deletion immediately purges your user record,
                  playlists, listening history, and locally uploaded avatar and
                  cover image files.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-[#007577]/60 bg-[#081b29]/45 flex justify-end flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl sw-btn-primary text-xs sm:text-sm"
          >
            I Understand
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}