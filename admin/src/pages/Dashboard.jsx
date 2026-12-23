import React, { useEffect, useState } from 'react';
import {
  Music,
  Disc,
  Mic2,
  Users,
  PlayCircle,
  Database,
  RefreshCw,
  TrendingUp,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import adminApi, { extractApiError } from '../services/adminApi';
import { useToast } from '../context/ToastContext';
import SongsTable from '../components/tables/SongsTable';
import ConfirmModal from '../components/ui/ConfirmModal';

function SmallUserAvatar({ name, avatarUrl }) {
  const [broken, setBroken] = useState(false);
  if (avatarUrl && !broken) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        onError={() => setBroken(true)}
        className="w-9 h-9 rounded-full object-cover ring-1 ring-[#8bd377] flex-shrink-0"
      />
    );
  }
  return (
    <div className="w-9 h-9 rounded-full sw-brand-gradient text-[#081b29] font-extrabold text-xs flex items-center justify-center flex-shrink-0">
      {name?.charAt(0).toUpperCase()}
    </div>
  );
}

export default function Dashboard({ isSuperAdmin }) {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [flushConfirmOpen, setFlushConfirmOpen] = useState(false);
  const [flushing, setFlushing] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      const browserTz =
        Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
      const statsRes = await adminApi.get(
        `/admin/stats?tz=${encodeURIComponent(browserTz)}`
      );
      setStats(statsRes.data.data);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to load dashboard analytics.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleConfirmFlushRedis = async () => {
    if (!isSuperAdmin) return;
    setFlushing(true);
    try {
      await adminApi.post('/admin/cache/flush');
      setFlushConfirmOpen(false);
      showToast('Redis cache cleared successfully!', 'success');
      await fetchDashboardData();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to flush Redis cache.'), 'error');
    } finally {
      setFlushing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-8 pb-10 animate-pulse">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#004558]/65 border border-[#007577]/35" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 h-96 rounded-2xl bg-[#004558]/60 border border-[#007577]/35" />
          <div className="xl:col-span-1 h-96 rounded-2xl bg-[#004558]/60 border border-[#007577]/35" />
        </div>
        <div className="h-20 rounded-2xl bg-[#004558]/60 border border-[#007577]/35" />
        <div className="h-64 rounded-2xl bg-[#004558]/55 border border-[#007577]/35" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="p-8 rounded-2xl sw-card text-center space-y-4">
        <p className="text-sm font-semibold text-[#f9f871]">
          {error || 'Unable to load dashboard analytics.'}
        </p>
        <button
          onClick={fetchDashboardData}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl sw-btn-primary text-xs"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Streams',
      value: stats.totalPlays,
      icon: PlayCircle,
      color: 'text-[#f9f871]',
    },
    {
      label: 'Total Songs',
      value: stats.totalSongs,
      icon: Music,
      color: 'text-[#8bd377]',
    },
    {
      label: 'Total Albums',
      value: stats.totalAlbums,
      icon: Disc,
      color: 'text-[#24a67f]',
    },
    {
      label: 'Total Artists',
      value: stats.totalArtists,
      icon: Mic2,
      color: 'text-[#8bd377]',
    },
    {
      label: 'Registered Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'text-[#f9f871]',
    },
  ];

  const chartData = stats.dailyActivity || [];
  const topActiveUsers = stats.topActiveUsers || [];

  return (
    <div className="space-y-8 pb-10 animate-page-enter">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {statCards.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="p-4 sm:p-5 rounded-2xl sw-card sw-card-hover flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/75 font-medium">{label}</span>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-white mt-3 tabular-nums">
              {value}
            </p>
          </div>
        ))}
      </div>

      {/* 7-Day Activity Smooth Line Chart + Height-Matched Top 10 Active Users */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        <div className="xl:col-span-2 p-5 sm:p-6 rounded-2xl sw-card flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#8bd377]" />
                7-Day Platform Activity
              </h2>
              <p className="text-xs text-white/70">
                Daily Streams, Registered Users, and Unknown/Guest Listeners
              </p>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-full bg-[#081b29]/70 border border-[#007577] text-[#8bd377] font-medium self-start sm:self-auto">
              {stats.timeZone || 'Local Time'}
            </span>
          </div>

          <div className="h-72 sm:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 12, right: 16, left: -12, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(0, 117, 119, 0.35)"
                />
                <XAxis
                  dataKey="label"
                  stroke="#007577"
                  tick={{ fontSize: 12, fill: '#ffffff' }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#007577"
                  tick={{ fontSize: 12, fill: '#ffffff' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#081b29',
                    borderColor: '#24a67f',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: '#ffffff',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

                <Line
                  type="monotone"
                  dataKey="streams"
                  name="Streams"
                  stroke="#24a67f"
                  strokeWidth={3}
                  dot={{
                    r: 5,
                    fill: '#081b29',
                    stroke: '#24a67f',
                    strokeWidth: 2.5,
                  }}
                  activeDot={{ r: 7, fill: '#24a67f' }}
                />
                <Line
                  type="monotone"
                  dataKey="registeredUsers"
                  name="Registered Users"
                  stroke="#8bd377"
                  strokeWidth={2.5}
                  dot={{
                    r: 4.5,
                    fill: '#081b29',
                    stroke: '#8bd377',
                    strokeWidth: 2,
                  }}
                  activeDot={{ r: 6.5, fill: '#8bd377' }}
                />
                <Line
                  type="monotone"
                  dataKey="unknownUsers"
                  name="Unknown Users"
                  stroke="#f9f871"
                  strokeWidth={2.5}
                  dot={{
                    r: 4.5,
                    fill: '#081b29',
                    stroke: '#f9f871',
                    strokeWidth: 2,
                  }}
                  activeDot={{ r: 6.5, fill: '#f9f871' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 10 Active Users Leaderboard */}
        <div className="xl:col-span-1 p-5 sm:p-6 rounded-2xl sw-card flex flex-col h-full">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-[#f9f871]" />
              Top 10 Active Users
            </h2>
            <span className="text-[11px] text-white/65">By Streams</span>
          </div>

          {topActiveUsers.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-white/65 py-10 text-center rounded-xl bg-[#081b29]/45 border border-[#007577]/35 px-4">
              No registered user listening activity recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-80 pr-1 flex-1">
              {topActiveUsers.map((u, idx) => (
                <div
                  key={u._id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#081b29]/75 border border-[#007577]/45 hover:border-[#8bd377] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-[#f9f871] w-5 text-center flex-shrink-0">
                      #{idx + 1}
                    </span>
                    <SmallUserAvatar name={u.name} avatarUrl={u.avatarUrl} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {u.name}
                      </p>
                      <p className="text-[11px] text-white/65 truncate">
                        {u.email}
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs font-bold text-[#8bd377] tabular-nums">
                      {u.streamCount}
                    </p>
                    <p className="text-[10px] text-white/60">
                      {u.streamCount === 1 ? 'stream' : 'streams'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Redis Cache Status Banner */}
      <div className="p-5 rounded-2xl sw-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#007577]/65 border border-[#24a67f] flex items-center justify-center text-[#f9f871] flex-shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Redis In-Memory Cache
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  stats.redisStatus?.connected
                    ? 'bg-[#007577] text-[#8bd377] border border-[#24a67f]'
                    : 'bg-[#081b29] text-[#f9f871] border border-[#f9f871]/60'
                }`}
              >
                {stats.redisStatus?.connected ? 'Connected' : 'Fallback Mode'}
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">
              Active cached keys in RAM:{' '}
              <strong className="text-[#f9f871]">
                {stats.redisStatus?.cachedKeys || 0}
              </strong>
            </p>
          </div>
        </div>

        {isSuperAdmin && (
          <button
            onClick={() => setFlushConfirmOpen(true)}
            disabled={flushing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl sw-btn-primary text-xs disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${flushing ? 'animate-spin' : ''}`}
            />
            <span>Flush Redis Cache</span>
          </button>
        )}
      </div>

      {/* Top 5 Most Streamed Tracks */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-white">
          Top 5 Most Streamed Tracks
        </h2>
        <SongsTable songs={stats.topSongs || []} canDelete={false} />
      </section>

      <ConfirmModal
        isOpen={flushConfirmOpen}
        title="Flush Redis Cache?"
        message="This will clear all cached API responses from Redis RAM. Fresh data will be re-cached automatically from MongoDB on the next requests."
        confirmLabel="Yes, Flush Cache"
        cancelLabel="Cancel"
        variant="primary"
        loading={flushing}
        onCancel={() => setFlushConfirmOpen(false)}
        onConfirm={handleConfirmFlushRedis}
      />
    </div>
  );
}