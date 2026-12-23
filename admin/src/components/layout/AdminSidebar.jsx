import React, { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Music2,
  Disc,
  Mic2,
  Users,
  Radio,
  X,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { CLIENT_APP_URL } from '../../services/adminApi';
import useModalLayer from '../../hooks/useModalLayer';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/users', label: 'Registered Users', icon: Users },
  { to: '/songs', label: 'Manage Songs', icon: Music2 },
  { to: '/albums', label: 'Manage Albums', icon: Disc },
  { to: '/artists', label: 'Manage Artists', icon: Mic2 },
];

export default function AdminSidebar({ isOpen, onClose, isSuperAdmin }) {
  const mobileDrawerRef = useRef(null);

  useModalLayer({
    isOpen: Boolean(isOpen),
    onEscape: onClose,
    containerRef: mobileDrawerRef,
  });

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 select-none bg-[#081b29] overflow-y-auto">
      <div>
        <div className="flex items-center justify-between px-2 mb-8">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl sw-brand-gradient flex items-center justify-center text-[#081b29] shadow-lg">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
                Sonic<span className="sw-text-gradient">Studio</span>
              </h1>
              <span className="text-[10px] uppercase tracking-widest text-[#8bd377] font-bold">
                {isSuperAdmin ? 'Super Admin' : 'Content Admin'}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-[#8bd377] hover:bg-[#004558]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-2">
            Navigation
          </p>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-[color,background-color,border-color,box-shadow] duration-200 border-l-[3px] ${
                  isActive
                    ? 'bg-[#007577]/55 text-white font-semibold border-[#8bd377] shadow-md'
                    : 'text-white/70 border-transparent hover:text-[#8bd377] hover:bg-[#004558]/65'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-[#f9f871]' : ''
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>

        {!isSuperAdmin && (
          <div className="mt-6 p-3.5 rounded-2xl bg-[#004558]/80 border border-[#f9f871]/45 text-[11px] text-white/80 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#f9f871]">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Standard Admin Scope</span>
            </div>
            <p className="leading-relaxed">
              Upload tracks and create/edit albums & artists. Role changes and
              deletions are reserved for Super Admin.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-[#007577]/40">
        <a
          href={CLIENT_APP_URL}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl sw-btn-secondary text-xs font-semibold"
        >
          <span>Open User Music App</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#f9f871]" />
        </a>
        <div className="px-2 flex items-center justify-between text-[11px] text-white/55">
          <span>Storage</span>
          <span className="text-[#8bd377] font-semibold">Local Disk + Redis</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 border-r border-[#007577]/40 flex-shrink-0">
        {sidebarContent}
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-[#081b29]/80 backdrop-blur-sm"
          />
          <aside
            ref={mobileDrawerRef}
            className="relative w-64 max-w-[80vw] border-r border-[#007577] h-full z-10 shadow-2xl"
          >
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}