import React, { useState } from 'react';
import { Shield, Crown, UserCheck, UserX, Trash2 } from 'lucide-react';

function UserAvatar({ name, avatarUrl }) {
  const [broken, setBroken] = useState(false);
  if (avatarUrl && !broken) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setBroken(true)}
        className="w-10 h-10 rounded-full object-cover ring-1 ring-[#8bd377]/60 flex-shrink-0"
      />
    );
  }
  return (
    <div className="w-10 h-10 rounded-full sw-avatar-gradient text-[#081b29] font-extrabold text-xs flex items-center justify-center flex-shrink-0">
      {name?.charAt(0).toUpperCase()}
    </div>
  );
}

export default function UsersTable({
  users = [],
  isSuperAdmin = false,
  onRequestRoleChange,
  onRequestStatusToggle,
  onRequestDeleteUser,
}) {
  if (users.length === 0) {
    return (
      <div className="p-10 text-center rounded-2xl bg-[#004558]/45 border border-[#007577]/45 text-sm text-white/70">
        No matching users found.
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#004558]/45 border border-[#007577]/45 overflow-hidden backdrop-blur-md">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#007577]/50 text-[11px] font-semibold uppercase tracking-wider text-white/75 bg-[#004558]/80">
              <th className="py-3.5 px-4">User</th>
              <th className="py-3.5 px-4 hidden sm:table-cell">Role</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 hidden md:table-cell">Joined</th>
              {isSuperAdmin && (
                <th className="py-3.5 px-4 text-right">Manage Access</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#007577]/30 text-xs sm:text-sm">
            {users.map((u) => {
              const isTargetSuperAdmin = u.role === 'superadmin';
              return (
                <tr key={u._id} className="hover:bg-[#007577]/25 transition">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <UserAvatar name={u.name} avatarUrl={u.avatarUrl} />
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate max-w-[150px] sm:max-w-[220px]">
                          {u.name}
                        </p>
                        <p className="text-[11px] text-white/65 truncate max-w-[150px] sm:max-w-[220px]">
                          {u.email}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4 hidden sm:table-cell">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold capitalize border ${
                        isTargetSuperAdmin
                          ? 'bg-[#f9f871]/15 text-[#f9f871] border-[#f9f871]/50'
                          : u.role === 'admin'
                          ? 'bg-[#24a67f]/20 text-[#8bd377] border-[#8bd377]/45'
                          : 'bg-[#007577]/35 text-white/90 border-[#007577]/60'
                      }`}
                    >
                      {isTargetSuperAdmin ? (
                        <Crown className="w-3 h-3" />
                      ) : (
                        <Shield className="w-3 h-3" />
                      )}
                      {u.role}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        u.isActive
                          ? 'bg-[#24a67f]/20 text-[#8bd377] border-[#24a67f]/45'
                          : 'bg-[#081b29]/80 text-[#f9f871] border-[#f9f871]/50'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          u.isActive ? 'bg-[#8bd377]' : 'bg-[#f9f871]'
                        }`}
                      />
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-xs text-[#8bd377] hidden md:table-cell tabular-nums font-medium">
                    {u.createdAt
                      ? new Date(u.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>

                  {isSuperAdmin && (
                    <td className="py-3 px-4 text-right">
                      {isTargetSuperAdmin ? (
                        <span className="text-[11px] text-[#f9f871]/80 font-medium">
                          Protected
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onRequestRoleChange?.(u)}
                            className="px-3 py-1.5 rounded-lg bg-[#007577]/50 hover:bg-[#24a67f] border border-[#007577] hover:border-[#8bd377] text-xs text-white hover:text-[#081b29] font-semibold transition"
                          >
                            Make {u.role === 'admin' ? 'User' : 'Admin'}
                          </button>

                          <button
                            onClick={() => onRequestStatusToggle?.(u)}
                            className={`p-1.5 rounded-lg transition ${
                              u.isActive
                                ? 'bg-[#081b29]/80 hover:bg-[#f9f871] border border-[#007577] hover:border-[#f9f871] text-[#f9f871] hover:text-[#081b29]'
                                : 'bg-[#24a67f]/25 hover:bg-[#24a67f] border border-[#8bd377]/50 text-[#8bd377] hover:text-[#081b29]'
                            }`}
                            title={u.isActive ? 'Suspend User' : 'Activate User'}
                          >
                            {u.isActive ? (
                              <UserX className="w-4 h-4" />
                            ) : (
                              <UserCheck className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            onClick={() => onRequestDeleteUser?.(u)}
                            className="p-1.5 rounded-lg bg-[#081b29]/80 hover:bg-[#f9f871] border border-[#f9f871]/45 hover:border-[#f9f871] text-[#f9f871] hover:text-[#081b29] transition"
                            title="Delete User & Data"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}