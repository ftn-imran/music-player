import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Flame,
  Disc,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import api, { DEFAULT_COVER, extractClientError } from '../services/api';
import { usePlayer } from '../context/PlayerContext';
import SongRow from '../components/cards/SongRow';
import MediaCard from '../components/cards/MediaCard';
import ArtistCircleCard from '../components/cards/ArtistCircleCard';
import SkeletonCard from '../components/ui/SkeletonCard';
import EmptyState from '../components/ui/EmptyState';
import ScrollReveal from '../components/ui/ScrollReveal';

const INITIAL_TRENDING_LIMIT = 10;

export default function Home() {
  const [trending, setTrending] = useState([]);
  const [showAllTrending, setShowAllTrending] = useState(false);
  const [albums, setAlbums] = useState([]);
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { playSong } = usePlayer();
  const navigate = useNavigate();

  const fetchHomeData = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const [trendingRes, albumsRes, artistsRes] = await Promise.all([
        api.get('/songs/trending', { signal }),
        api.get('/albums', { signal }),
        api.get('/albums/artists', { signal }),
      ]);
      setTrending(trendingRes.data.data || []);
      setAlbums(albumsRes.data.data || []);
      setArtists(artistsRes.data.data || []);
    } catch (err) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      setError(extractClientError(err, 'Failed to load music catalog.'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHomeData(controller.signal);
    return () => controller.abort();
  }, [fetchHomeData]);

  if (loading) {
    return (
      <div className="space-y-8 sm:space-y-10 pb-10">
        <SkeletonCard type="hero" />
        <div className="space-y-3">
          <div className="w-40 h-6 rounded-lg bg-[#007577]/55 animate-pulse" />
          <SkeletonCard count={6} type="row" />
        </div>
        <div className="space-y-3">
          <div className="w-36 h-6 rounded-lg bg-[#007577]/55 animate-pulse" />
          <SkeletonCard count={5} type="card" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Unable to load SonicWave"
        subtitle={error}
        actionLabel="Try Again"
        onAction={() => fetchHomeData()}
      />
    );
  }

  const featuredSong = trending[0];
  const visibleTrending = showAllTrending
    ? trending
    : trending.slice(0, INITIAL_TRENDING_LIMIT);

  return (
    <div className="space-y-8 sm:space-y-10 pb-10 animate-page-enter">
      {/* Hero Banner */}
      {featuredSong && (
        <ScrollReveal>
          <div className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-b sm:bg-gradient-to-r from-[#004558]/90 via-[#004558]/70 to-[#081b29]/95 border border-[#007577]/65 p-5 sm:p-8 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 shadow-2xl">
            <img
              src={featuredSong.coverUrl || featuredSong.album?.coverUrl || DEFAULT_COVER}
              alt={featuredSong.title}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = DEFAULT_COVER;
              }}
              className="w-36 h-36 sm:w-40 sm:h-40 md:w-44 md:h-44 rounded-2xl object-cover shadow-2xl flex-shrink-0 border border-[#8bd377]/45 transition duration-500 hover:scale-[1.03]"
            />
            <div className="w-full min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#007577]/65 border border-[#f9f871]/50 text-[#f9f871] text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" /> Featured Track
              </span>
              <h1 className="text-lg sm:text-2xl md:text-4xl font-extrabold text-white line-clamp-2 break-words leading-snug px-1 sm:px-0">
                {featuredSong.title}
              </h1>
              <p className="text-xs sm:text-sm text-white/75 truncate">
                {featuredSong.artist?.name} • {featuredSong.genre}
              </p>
              <div className="pt-1">
                <button
                  onClick={() => playSong(featuredSong, trending)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 sm:py-3 rounded-full sw-btn-primary text-xs sm:text-sm"
                >
                  <Play className="w-4 h-4 fill-current" /> Play Now
                </button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      )}

      {/* Trending Tracks */}
      <ScrollReveal delay={60}>
        <section>
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-[#f9f871] flex-shrink-0" />
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Trending Tracks
              </h2>
            </div>

            {trending.length > INITIAL_TRENDING_LIMIT && (
              <button
                onClick={() => setShowAllTrending((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#8bd377] hover:text-[#f9f871] transition"
              >
                <span>{showAllTrending ? 'Show Less' : 'Show More'}</span>
                {showAllTrending ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {trending.length === 0 ? (
            <EmptyState
              title="No tracks uploaded yet"
              subtitle="Sign in to the Admin Panel to upload your first MP3 audio track."
            />
          ) : (
            <>
              <div className="space-y-1">
                {visibleTrending.map((song, idx) => (
                  <div
                    key={song._id}
                    className={idx >= INITIAL_TRENDING_LIMIT ? 'animate-page-enter' : ''}
                  >
                    <SongRow song={song} index={idx} songList={trending} />
                  </div>
                ))}
              </div>

              {trending.length > INITIAL_TRENDING_LIMIT && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={() => setShowAllTrending((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full sw-btn-secondary text-xs font-semibold"
                  >
                    <span>{showAllTrending ? 'Show Less' : 'Show More'}</span>
                    {showAllTrending ? (
                      <ChevronUp className="w-4 h-4 text-[#8bd377]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#8bd377]" />
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </ScrollReveal>

      {/* Popular Albums */}
      {albums.length > 0 && (
        <ScrollReveal delay={100}>
          <section>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <div className="flex items-center gap-2">
                <Disc className="w-5 h-5 text-[#8bd377]" />
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  Popular Albums
                </h2>
              </div>
              <button
                onClick={() => navigate('/top-albums')}
                className="text-xs font-semibold text-[#8bd377] hover:text-[#f9f871] transition"
              >
                View All
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
              {albums.slice(0, 5).map((album) => (
                <MediaCard
                  key={album._id}
                  title={album.title}
                  subtitle={album.artist?.name || album.releaseYear}
                  coverUrl={album.coverUrl}
                  onClick={() => navigate(`/albums/${album._id}`)}
                  onPlay={() =>
                    album.songs?.length > 0 &&
                    playSong(album.songs[0], album.songs)
                  }
                />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* Top Artists */}
      {artists.length > 0 && (
        <ScrollReveal delay={140}>
          <section>
            <div className="flex items-center justify-between mb-3 sm:mb-4">
              <h2 className="text-lg sm:text-xl font-bold text-white">
                Top Artists
              </h2>
              <button
                onClick={() => navigate('/top-artists')}
                className="text-xs font-semibold text-[#8bd377] hover:text-[#f9f871] transition"
              >
                View All
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
              {artists.slice(0, 6).map((artist) => (
                <ArtistCircleCard
                  key={artist._id}
                  artist={artist}
                  onClick={() =>
                    navigate(`/explore?artist=${encodeURIComponent(artist.name)}`)
                  }
                />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}
    </div>
  );
}