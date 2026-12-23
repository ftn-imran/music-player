import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc, Mic2 } from 'lucide-react';
import api, { extractClientError } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import MediaCard from '../components/cards/MediaCard';
import ArtistCircleCard from '../components/cards/ArtistCircleCard';
import SkeletonCard from '../components/ui/SkeletonCard';
import EmptyState from '../components/ui/EmptyState';

export default function CatalogView({ type = 'albums' }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { playSong } = usePlayer();
  const navigate = useNavigate();

  const fetchCatalog = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const endpoint = type === 'artists' ? '/albums/artists' : '/albums';
        const res = await api.get(endpoint, { signal });
        setItems(res.data.data || []);
      } catch (err) {
        if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
        setItems([]);
        setError(extractClientError(err, `Failed to load ${type}.`));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [type]
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalog(controller.signal);
    return () => controller.abort();
  }, [fetchCatalog]);

  if (loading) {
    return (
      <div className="space-y-6 pb-10">
        <div className="w-48 h-7 rounded-lg bg-[#007577]/55 animate-pulse" />
        <SkeletonCard count={type === 'artists' ? 12 : 10} type={type === 'artists' ? 'artist' : 'card'} />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 animate-page-enter">
      <div className="flex items-center gap-2.5">
        {type === 'artists' ? (
          <Mic2 className="w-6 h-6 text-[#8bd377]" />
        ) : (
          <Disc className="w-6 h-6 text-[#8bd377]" />
        )}
        <h1 className="text-xl sm:text-2xl font-bold text-white">
          {type === 'artists' ? 'Top Verified Artists' : 'Top Albums'}
        </h1>
      </div>

      {error ? (
        <EmptyState
          title={`Could not load ${type}`}
          subtitle={error}
          actionLabel="Retry"
          onAction={() => fetchCatalog()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={`No ${type} available yet`}
          subtitle="Upload new albums and artists via the Admin Panel."
        />
      ) : type === 'artists' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((artist) => (
            <ArtistCircleCard
              key={artist._id}
              artist={artist}
              onClick={() =>
                navigate(`/explore?artist=${encodeURIComponent(artist.name)}`)
              }
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {items.map((album) => (
            <MediaCard
              key={album._id}
              title={album.title}
              subtitle={album.artist?.name || album.releaseYear}
              coverUrl={album.coverUrl}
              onClick={() => navigate(`/albums/${album._id}`)}
              onPlay={() =>
                album.songs?.length > 0 && playSong(album.songs[0], album.songs)
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}