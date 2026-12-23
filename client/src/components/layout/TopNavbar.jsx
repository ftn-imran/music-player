import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LogOut,
  User as UserIcon,
  Play,
  Menu,
  ListMusic,
  Settings,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import api, { DEFAULT_COVER } from '../../services/api';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ProfileModal from '../ui/ProfileModal';
import ConfirmModal from '../ui/ConfirmModal';

export default function TopNavbar({ onOpenSidebar }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);
  const blurTimerRef = useRef(null);

  const debouncedQuery = useDebounce(query, 300);
  const { playSong, rightDrawerOpen, setRightDrawerOpen } = usePlayer();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setAvatarBroken(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    const trimmed = debouncedQuery.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const searchSongs = async () => {
      setSearching(true);
      try {
        const res = await api.get(
          `/songs?search=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        setResults(res.data.data || []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    };
    searchSongs();

    return () => controller.abort();
  }, [debouncedQuery]);

  const executeLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutConfirmOpen(false);
      setMenuOpen(false);
      showToast('You have been logged out safely.', 'info');
      navigate('/');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <header className="h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 border-b border-[#007577]/40 bg-[#081b29]/90 backdrop-blur-md sticky top-0 z-20">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-xl bg-[#004558] border border-[#007577]/50 text-white hover:text-[#8bd377] flex-shrink-0 transition"
          title="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="relative flex-1 min-w-0 max-w-md">
          <Search className="w-4 h-4 text-[#8bd377] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onFocus={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              setShowDropdown(true);
            }}
            onBlur={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              blurTimerRef.current = setTimeout(() => setShowDropdown(false), 200);
            }}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, or genres..."
            className="w-full pl-10 pr-3.5 py-1.5 sm:py-2 rounded-full bg-[#004558] border border-[#007577]/60 text-xs sm:text-sm text-white placeholder-white/55 focus:outline-none focus:border-[#24a67f] focus:ring-2 focus:ring-[#8bd377]/35 transition"
          />

          {showDropdown && query.trim() && (
            <div className="absolute left-0 right-0 top-11 sm:top-12 rounded-2xl bg-[#004558] border border-[#007577] shadow-2xl overflow-hidden max-h-80 overflow-y-auto z-40">
              {searching || query.trim() !== debouncedQuery.trim() ? (
                <div className="p-4 flex items-center justify-center gap-2 text-xs text-[#8bd377]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Searching tracks...</span>
                </div>
              ) : results.length === 0 ? (
                <p className="p-4 text-xs text-white/70 text-center">
                  No matching tracks found
                </p>
              ) : (
                results.map((song) => (
                  <div
                    key={song._id}
                    onMouseDown={() => playSong(song, results)}
                    className="flex items-center justify-between px-4 py-2.5 hover:bg-[#007577]/70 cursor-pointer transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
                        alt={song.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_COVER;
                        }}
                        className="w-9 h-9 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {song.title}
                        </p>
                        <p className="text-[11px] text-white/70 truncate">
                          {song.artist?.name}
                        </p>
                      </div>
                    </div>
                    <Play className="w-3.5 h-3.5 text-[#f9f871] flex-shrink-0" />
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => setRightDrawerOpen(!rightDrawerOpen)}
            className={`xl:hidden p-2 rounded-full border transition ${
              rightDrawerOpen
                ? 'bg-[#007577] border-[#8bd377] text-[#f9f871]'
                : 'bg-[#004558] border-[#007577]/50 text-white/80 hover:text-[#8bd377]'
            }`}
            title="Toggle Queue & Lyrics"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 p-1 sm:pl-1.5 sm:pr-2.5 sm:py-1 rounded-full bg-[#004558] hover:bg-[#007577] border border-[#007577] transition"
                title="Account Menu"
              >
                {user.avatarUrl && !avatarBroken ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    onError={() => setAvatarBroken(true)}
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-[#8bd377]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full sw-avatar-gradient text-[#081b29] font-extrabold text-xs flex items-center justify-center">
                    {user.name?.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-medium text-white hidden md:inline max-w-[100px] truncate">
                  {user.name}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#8bd377] transition-transform duration-200 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2.5 w-60 rounded-2xl bg-[#004558] border border-[#007577] shadow-2xl py-2 z-50">
                  <div className="px-4 py-3 border-b border-[#007577]/60 flex items-center gap-3">
                    {user.avatarUrl && !avatarBroken ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        onError={() => setAvatarBroken(true)}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-[#8bd377] flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full sw-avatar-gradient text-[#081b29] font-extrabold text-sm flex items-center justify-center flex-shrink-0">
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-white/70 truncate">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="p-1.5 space-y-1">
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setProfileOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-white hover:bg-[#007577] transition"
                    >
                      <Settings className="w-4 h-4 text-[#8bd377]" />
                      <span>Edit Profile & Settings</span>
                    </button>

                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setLogoutConfirmOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-[#f9f871] hover:bg-[#081b29]/55 transition"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => navigate('/auth')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full sw-btn-primary text-xs"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
      />

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        title="Sign Out of SonicWave?"
        message="You will be signed out of your current session on this browser."
        confirmLabel="Logout"
        cancelLabel="Cancel"
        variant="primary"
        targetItem={
          user
            ? {
                label: user.name,
                sublabel: user.email,
                image: user.avatarUrl,
                shape: 'circle',
              }
            : null
        }
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={executeLogout}
      />
    </>
  );
}