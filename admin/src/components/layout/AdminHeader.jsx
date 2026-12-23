import React, { useState, useEffect } from 'react';
import { Menu, LogOut, ShieldCheck, Crown, Server, Loader2 } from 'lucide-react';

export default function AdminHeader({
  adminUser,
  isSuperAdmin,
  onOpenSidebar,
  onLogout,
  loggingOut = false,
}) {
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [adminUser?.avatarUrl]);

  return (
    <header className="h-14 sm:h-16 px-3.5 sm:px-6 bg-[#081b29]/90 backdrop-blur-md border-b border-[#007577]/40 flex items-center justify-between gap-3 sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl bg-[#004558] border border-[#007577] text-white hover:text-[#8bd377]"
          title="Open Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#004558] border border-[#007577] text-[#8bd377] text-xs font-medium">
          <Server className="w-3.5 h-3.5" />
          <span>Oracle Cloud VM • Local Disk & Redis</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#004558] border border-[#007577]">
          {adminUser?.avatarUrl && !avatarBroken ? (
            <img
              src={adminUser.avatarUrl}
              alt={adminUser.name}
              onError={() => setAvatarBroken(true)}
              className="w-7 h-7 rounded-full object-cover ring-1 ring-[#8bd377]"
            />
          ) : isSuperAdmin ? (
            <Crown className="w-4 h-4 text-[#f9f871] flex-shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-[#8bd377] flex-shrink-0" />
          )}

          <div className="text-left">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-semibold text-white leading-none truncate max-w-[100px] sm:max-w-[150px]">
                {adminUser?.name || 'Administrator'}
              </p>
              <span
                className={`hidden md:inline-block px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                  isSuperAdmin
                    ? 'bg-[#f9f871] text-[#081b29]'
                    : 'bg-[#24a67f] text-[#081b29]'
                }`}
              >
                {isSuperAdmin ? 'Super Admin' : 'Admin'}
              </span>
            </div>
            <p className="text-[10px] text-white/65 hidden sm:block truncate max-w-[160px]">
              {adminUser?.email}
            </p>
          </div>
        </div>

        <button
          disabled={loggingOut}
          onClick={onLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-full bg-[#004558] hover:bg-[#007577] border border-[#f9f871]/50 text-[#f9f871] text-xs font-semibold transition disabled:opacity-50"
          title="Sign Out"
        >
          {loggingOut ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LogOut className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">
            {loggingOut ? 'Signing Out...' : 'Logout'}
          </span>
        </button>
      </div>
    </header>
  );
}