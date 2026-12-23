// client/src/pages/AlbumDetails.jsx
import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play } from 'lucide-react';
import api, { DEFAULT_COVER, extractClientError } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import SongRow from '../components/cards/SongRow';
import SkeletonCard from '../components/ui/SkeletonCard';
import EmptyState from '../components/ui/EmptyState';

export default function AlbumDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { playSong } = usePlayer();

  const fetchAlbum = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      setAlbum(null);
      try {
        const res = await api.get(`/albums/${id}`, { signal });
        setAlbum(res.data.data);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setError(extractClientError(err, 'Failed to load album.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchAlbum(controller.signal);
    return () => controller.abort();
  }, [fetchAlbum]);

  if (loading) return <SkeletonCard count={6} type="detail" />;
  if (error || !album) {
    return (
      <EmptyState
        title="Album unavailable"
        subtitle={error || 'This album could not be found.'}
        actionLabel="Browse Albums"
        onAction={() => navigate('/top-albums')}
      />
    );
  }

  const validSongs = (album.songs || []).filter(Boolean);
  const count = validSongs.length;

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 animate-page-enter">
      <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-[#004558]/90 via-[#007577]/45 to-[#081b29] border border-[#007577]/65 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 shadow-xl">
        <img
          src={album.coverUrl || DEFAULT_COVER}
          alt={album.title}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_COVER;
          }}
          className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl object-cover shadow-2xl flex-shrink-0 border border-[#007577]"
        />
        <div className="space-y-2 text-center sm:text-left">
          <span className="text-xs uppercase tracking-widest text-[#8bd377] font-bold">
            Album • {album.releaseYear}
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white">
            {album.title}
          </h1>
          <p className="text-xs sm:text-sm text-white/80">
            {album.artist?.name} • {count} {count === 1 ? 'track' : 'tracks'}
          </p>
          {count > 0 && (
            <div className="pt-2">
              <button
                onClick={() => playSong(validSongs[0], validSongs)}
                className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full sw-btn-primary text-xs sm:text-sm"
              >
                <Play className="w-4 h-4 fill-current" /> Play Album
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1">
        {validSongs.map((song, idx) => (
          <SongRow
            key={song._id}
            song={song}
            index={idx}
            songList={validSongs}
          />
        ))}
      </div>
    </div>
  );
}