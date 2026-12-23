import React, { useEffect, useState } from 'react';
import { Users, Search, Sparkles, Calendar } from 'lucide-react';
import adminApi, { extractApiError } from '../services/adminApi';
import { useToast } from '../context/ToastContext';
import UsersTable from '../components/tables/UsersTable';
import ConfirmModal from '../components/ui/ConfirmModal';

function NewUserAvatar({ name, avatarUrl }) {
  const [broken, setBroken] = useState(false);
  if (avatarUrl && !broken) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setBroken(true)}
        className="w-11 h-11 rounded-full object-cover ring-2 ring-[#8bd377]/60 flex-shrink-0"
      />
    );
  }
  return (
    <div className="w-11 h-11 rounded-full sw-avatar-gradient text-[#081b29] font-extrabold text-sm flex items-center justify-center flex-shrink-0">
      {name?.charAt(0).toUpperCase()}
    </div>
  );
}

export default function ManageUsers({ isSuperAdmin }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [topNewUsers, setTopNewUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [confirmState, setConfirmState] = useState({
    open: false,
    type: null, // 'role' | 'status' | 'delete'
    user: null,
  });
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = async (query = '', signal) => {
    try {
      const res = await adminApi.get(
        `/admin/users${query ? `?search=${encodeURIComponent(query)}` : ''}`,
        { signal }
      );
      const data = res.data.data || {};
      setUsers(data.users || []);
      setTopNewUsers(data.topNewUsers || []);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      showToast(extractApiError(err, 'Failed to load users.'), 'error');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchUsers(search.trim(), controller.signal);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  const closeConfirm = () => {
    if (!actionLoading) {
      setConfirmState({ open: false, type: null, user: null });
    }
  };

  const executeConfirmedAction = async () => {
    const { type, user: target } = confirmState;
    if (!isSuperAdmin || !target) return;

    setActionLoading(true);
    try {
      if (type === 'role') {
        const nextRole = target.role === 'admin' ? 'user' : 'admin';
        const res = await adminApi.patch(`/admin/users/${target._id}`, {
          role: nextRole,
        });
        const updated = res.data.data;
        setUsers((prev) =>
          prev.map((u) => (u._id === target._id ? { ...u, ...updated } : u))
        );
        setTopNewUsers((prev) =>
          prev.map((u) => (u._id === target._id ? { ...u, ...updated } : u))
        );
        showToast(`${target.name} is now a ${nextRole}.`, 'success');
      } else if (type === 'status') {
        const nextActive = !target.isActive;
        const res = await adminApi.patch(`/admin/users/${target._id}`, {
          isActive: nextActive,
        });
        const updated = res.data.data;
        setUsers((prev) =>
          prev.map((u) => (u._id === target._id ? { ...u, ...updated } : u))
        );
        setTopNewUsers((prev) =>
          prev.map((u) => (u._id === target._id ? { ...u, ...updated } : u))
        );
        showToast(
          `${target.name}'s account has been ${
            nextActive ? 'activated' : 'suspended'
          }.`,
          'info'
        );
      } else if (type === 'delete') {
        await adminApi.delete(`/admin/users/${target._id}`);
        setUsers((prev) => prev.filter((u) => u._id !== target._id));
        setTopNewUsers((prev) => prev.filter((u) => u._id !== target._id));
        showToast('User and all associated data deleted.', 'info');
      }

      setConfirmState({ open: false, type: null, user: null });
    } catch (err) {
      showToast(extractApiError(err, 'Action failed.'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const getConfirmCopy = () => {
    const target = confirmState.user;
    if (!target) return {};
    if (confirmState.type === 'role') {
      const nextRole = target.role === 'admin' ? 'User' : 'Admin';
      return {
        title: `Change Role to ${nextRole}?`,
        message: `Are you sure you want to change ${target.name}'s role from ${target.role} to ${nextRole}?`,
        confirmLabel: `Make ${nextRole}`,
        variant: 'primary',
      };
    }
    if (confirmState.type === 'status') {
      return {
        title: target.isActive
          ? `Suspend ${target.name}?`
          : `Activate ${target.name}?`,
        message: target.isActive
          ? 'This user will immediately lose access to SonicWave until reactivated.'
          : 'This user will regain full sign-in and streaming access.',
        confirmLabel: target.isActive ? 'Suspend Account' : 'Activate Account',
        variant: target.isActive ? 'warning' : 'primary',
      };
    }
    return {
      title: 'Delete User & Data?',
      message:
        'This permanently removes the user account, custom playlists, listening history, and uploaded avatar/cover files from the database and local storage.',
      confirmLabel: 'Confirm Delete',
      variant: 'warning',
    };
  };

  const confirmCopy = getConfirmCopy();

  return (
    <div className="space-y-8 pb-10 animate-page-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
          <Users className="w-6 h-6 text-[#8bd377]" />
          Registered Users & Role Management
        </h1>
        <p className="text-xs text-white/70 mt-0.5">
          {isSuperAdmin
            ? 'View newly joined members, search all accounts, and promote or demote Admin roles.'
            : 'Read-only directory view. Role changes and deletions require Super Admin access.'}
        </p>
      </div>

      {/* Top 10 New Registered Users */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#f9f871]" />
          Top 10 New Registered Users
        </h2>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#004558]/65" />
            ))}
          </div>
        ) : topNewUsers.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#004558]/65 border border-[#007577]/45 text-xs text-white/70">
            No registered users yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {topNewUsers.map((u) => (
              <div
                key={u._id}
                className="p-3.5 rounded-2xl bg-[#004558]/65 border border-[#007577]/45 hover:border-[#8bd377]/60 hover:shadow-[0_10px_28px_rgba(36,166,127,0.16)] transition flex items-center gap-3"
              >
                <NewUserAvatar name={u.name} avatarUrl={u.avatarUrl} />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">
                    {u.name}
                  </p>
                  <p className="text-[11px] text-white/65 truncate">
                    {u.email}
                  </p>
                  <p className="text-[10px] text-[#8bd377] flex items-center gap-1 mt-1 font-medium">
                    <Calendar className="w-3 h-3 text-[#8bd377]" />
                    {new Date(u.createdAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Registered Users & Search */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-white">
            All Registered Users ({users.length})
          </h2>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#8bd377] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#081b29]/80 border border-[#007577]/50 focus:border-[#24a67f] focus:ring-2 focus:ring-[#24a67f]/35 text-xs sm:text-sm text-white placeholder-white/45 focus:outline-none transition"
            />
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-[#004558]/45 border border-[#007577]/45 p-4 space-y-3 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-10 h-10 rounded-full bg-[#007577]/55" />
                  <div className="space-y-2 flex-1 max-w-xs">
                    <div className="h-3.5 w-2/3 rounded bg-[#007577]/65" />
                    <div className="h-3 w-1/2 rounded bg-[#007577]/45" />
                  </div>
                </div>
                <div className="h-6 w-20 rounded-full bg-[#007577]/45" />
                <div className="h-6 w-16 rounded-full bg-[#007577]/45 hidden sm:block" />
              </div>
            ))}
          </div>
        ) : (
          <UsersTable
            users={users}
            isSuperAdmin={isSuperAdmin}
            onRequestRoleChange={(user) =>
              setConfirmState({ open: true, type: 'role', user })
            }
            onRequestStatusToggle={(user) =>
              setConfirmState({ open: true, type: 'status', user })
            }
            onRequestDeleteUser={(user) =>
              setConfirmState({ open: true, type: 'delete', user })
            }
          />
        )}
      </section>

      <ConfirmModal
        isOpen={confirmState.open}
        title={confirmCopy.title}
        message={confirmCopy.message}
        confirmLabel={confirmCopy.confirmLabel}
        variant={confirmCopy.variant}
        targetItem={
          confirmState.user
            ? {
                label: confirmState.user.name,
                sublabel: confirmState.user.email,
                image: confirmState.user.avatarUrl,
                shape: 'circle',
              }
            : null
        }
        loading={actionLoading}
        onCancel={closeConfirm}
        onConfirm={executeConfirmedAction}
      />
    </div>
  );
}