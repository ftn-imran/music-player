import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { LayoutDashboard, Users, Music2, Disc, Mic2 } from 'lucide-react';
import adminApi, {
  bumpAdminAuthEpoch,
  clearAdminTokens,
  extractApiError,
} from './services/adminApi';
import { ToastProvider, useToast } from './context/ToastContext';
import AdminSidebar from './components/layout/AdminSidebar';
import AdminHeader from './components/layout/AdminHeader';
import AdminLogin from './pages/AdminLogin';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const ManageUsers = lazy(() => import('./pages/ManageUsers'));
const ManageSongs = lazy(() => import('./pages/ManageSongs'));
const ManageAlbums = lazy(() => import('./pages/ManageAlbums'));
const ManageArtists = lazy(() => import('./pages/ManageArtists'));

function RouteSkeletonFallback() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-64 rounded-xl bg-[#004558]/70" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#004558]/65" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-[#004558]/60" />
    </div>
  );
}

function AdminAppShell() {
  const { showToast } = useToast();
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isMountedRef = useRef(true);
  const initVerifiedRef = useRef(false);
  const inFlightVerifyRef = useRef(null);

  const verifyAdminSession = useCallback(async () => {
    if (inFlightVerifyRef.current) {
      return inFlightVerifyRef.current;
    }

    const token = localStorage.getItem('adminAccessToken');
    const refreshToken = localStorage.getItem('adminRefreshToken');
    if (!token && !refreshToken) {
      if (isMountedRef.current) {
        setSessionError('');
        setCheckingAuth(false);
      }
      return null;
    }

    if (isMountedRef.current) {
      setCheckingAuth(true);
      setSessionError('');
    }

    const promise = (async () => {
      try {
        const res = await adminApi.get('/auth/me');
        const user = res.data.data;
        if (user && ['admin', 'superadmin'].includes(user.role)) {
          if (isMountedRef.current) {
            setAdminUser(user);
            setSessionError('');
          }
          return user;
        }
        clearAdminTokens();
        return null;
      } catch (err) {
        if (
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'CanceledError' ||
          err?.code === 'ERR_AUTH_STALE'
        ) {
          return null;
        }
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          clearAdminTokens();
        } else {
          // Keep existing admin tokens intact on 429, 5xx, or transient network errors
          const msg =
            status === 429
              ? 'Too many requests right now. Your admin session is preserved — please retry shortly.'
              : extractApiError(
                  err,
                  'Could not reach the server to verify your session. Your tokens are preserved.'
                );
          if (isMountedRef.current) {
            setSessionError(msg);
            showToast(msg, 'error');
          }
        }
        return null;
      } finally {
        inFlightVerifyRef.current = null;
        if (isMountedRef.current) setCheckingAuth(false);
      }
    })();

    inFlightVerifyRef.current = promise;
    return promise;
  }, [showToast]);

  useEffect(() => {
    isMountedRef.current = true;
    // StrictMode-safe single startup check
    if (!initVerifiedRef.current) {
      initVerifiedRef.current = true;
      verifyAdminSession();
    }
    return () => {
      isMountedRef.current = false;
    };
  }, [verifyAdminSession]);

  useEffect(() => {
    const handleExpired = () => {
      setAdminUser(null);
      setSessionError('');
    };
    window.addEventListener('sonicwave-admin-auth-expired', handleExpired);
    return () =>
      window.removeEventListener('sonicwave-admin-auth-expired', handleExpired);
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    bumpAdminAuthEpoch();
    const refreshToken = localStorage.getItem('adminRefreshToken');
    try {
      await adminApi.post('/auth/logout', { refreshToken, portal: 'admin' });
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('adminAccessToken');
      localStorage.removeItem('adminRefreshToken');
      setAdminUser(null);
      setSessionError('');
      setLoggingOut(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="h-[100dvh] w-screen sw-canvas flex items-center justify-center text-sm text-[#8bd377]">
        Verifying Admin Session...
      </div>
    );
  }

  if (!adminUser && sessionError) {
    return (
      <div className="h-[100dvh] w-screen sw-canvas flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl sw-modal-card p-6 text-center space-y-4">
          <p className="text-sm font-semibold text-[#f9f871]">{sessionError}</p>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => verifyAdminSession()}
              className="px-5 py-2.5 rounded-xl sw-btn-primary text-xs"
            >
              Retry
            </button>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="px-5 py-2.5 rounded-xl sw-btn-secondary text-xs disabled:opacity-50"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLogin onLoginSuccess={(user) => setAdminUser(user)} />;
  }

  const isSuperAdmin = adminUser.role === 'superadmin';

  const mobileNavClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition ${
      isActive ? 'text-[#f9f871]' : 'text-white/70 hover:text-[#8bd377]'
    }`;

  return (
    <BrowserRouter>
      <div className="h-[100dvh] w-screen max-w-full flex flex-col sw-canvas text-white overflow-hidden">
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <AdminSidebar
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            isSuperAdmin={isSuperAdmin}
          />

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <AdminHeader
              adminUser={adminUser}
              isSuperAdmin={isSuperAdmin}
              onOpenSidebar={() => setSidebarOpen(true)}
              onLogout={handleLogout}
              loggingOut={loggingOut}
            />

            <main className="flex-1 overflow-y-auto overflow-x-hidden p-3.5 sm:p-6">
              <Suspense fallback={<RouteSkeletonFallback />}>
                <Routes>
                  <Route
                    path="/"
                    element={<Dashboard isSuperAdmin={isSuperAdmin} />}
                  />
                  <Route
                    path="/users"
                    element={<ManageUsers isSuperAdmin={isSuperAdmin} />}
                  />
                  <Route
                    path="/songs"
                    element={<ManageSongs isSuperAdmin={isSuperAdmin} />}
                  />
                  <Route
                    path="/albums"
                    element={<ManageAlbums isSuperAdmin={isSuperAdmin} />}
                  />
                  <Route
                    path="/artists"
                    element={<ManageArtists isSuperAdmin={isSuperAdmin} />}
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </main>
          </div>
        </div>

        <nav className="lg:hidden grid grid-cols-5 bg-[#081b29] border-t border-[#007577]/50 px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] z-30 flex-shrink-0">
          <NavLink to="/" end className={mobileNavClass}>
            <LayoutDashboard className="w-4 h-4" />
            <span>Stats</span>
          </NavLink>
          <NavLink to="/users" className={mobileNavClass}>
            <Users className="w-4 h-4" />
            <span>Users</span>
          </NavLink>
          <NavLink to="/songs" className={mobileNavClass}>
            <Music2 className="w-4 h-4" />
            <span>Songs</span>
          </NavLink>
          <NavLink to="/albums" className={mobileNavClass}>
            <Disc className="w-4 h-4" />
            <span>Albums</span>
          </NavLink>
          <NavLink to="/artists" className={mobileNavClass}>
            <Mic2 className="w-4 h-4" />
            <span>Artists</span>
          </NavLink>
        </nav>
      </div>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AdminAppShell />
    </ToastProvider>
  );
}