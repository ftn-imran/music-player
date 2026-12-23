import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Home, Compass, Heart, History, Library } from 'lucide-react';
import Sidebar from './Sidebar';
import TopNavbar from './TopNavbar';
import RightDrawer from './RightDrawer';
import BottomPlayer from '../player/BottomPlayer';
import FullScreenPlayer from '../player/FullScreenPlayer';
import AudioEngine from '../player/AudioEngine';
import InstallPWA from '../ui/InstallPWA';

export default function AppLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const mobileTabClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition ${
      isActive ? 'text-[#f9f871]' : 'text-white/70 hover:text-[#8bd377]'
    }`;

  return (
    <div className="relative h-[100dvh] w-screen max-w-full flex flex-col sw-canvas text-white overflow-hidden">
      <AudioEngine />
      <FullScreenPlayer />
      <InstallPWA />

      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          isOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <TopNavbar onOpenSidebar={() => setMobileSidebarOpen(true)} />
          <main className="flex-1 overflow-y-auto overflow-x-hidden px-3.5 pt-4 pb-20 sm:px-6 sm:pt-6 lg:pb-6">
            <Outlet />
          </main>
        </div>

        <RightDrawer />
      </div>

      <div className="relative z-20 flex-shrink-0">
        <BottomPlayer />
      </div>

      <nav className="relative z-30 lg:hidden grid grid-cols-5 bg-[#081b29] border-t border-[#007577]/50 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] flex-shrink-0">
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="w-4 h-4" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/explore" className={mobileTabClass}>
          <Compass className="w-4 h-4" />
          <span>Explore</span>
        </NavLink>
        <NavLink to="/liked" className={mobileTabClass}>
          <Heart className="w-4 h-4" />
          <span>Liked</span>
        </NavLink>
        <NavLink to="/history" className={mobileTabClass}>
          <History className="w-4 h-4" />
          <span>History</span>
        </NavLink>
        <button
          onClick={() => setMobileSidebarOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium text-white/70 hover:text-[#8bd377]"
        >
          <Library className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}