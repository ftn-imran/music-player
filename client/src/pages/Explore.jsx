import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import SongRow from '../components/cards/SongRow';
import SkeletonCard from '../components/ui/SkeletonCard';
import EmptyState from '../components/ui/EmptyState';

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const artistFilter = searchParams.get('artist') || '';

  const [genres, setGenres] = useState(['All']);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchGenres = async () => {
      try {
        const res = await api.get('/albums/genres');
        const names = (res.data.data || []).map((g) => g.name);
        setGenres(['All', ...names]);
      } catch {
        setGenres(['All', 'Bollywood', 'Lo-Fi', 'Workout', 'Chill', 'Pop', 'Hip-Hop', 'Indie']);
      }
    };
    fetchGenres();
  }, []);

  useEffect(() => {
    const fetchSongs = async () => {
      setLoading(true);
      try {
        const endpoint = artistFilter
          ? `/songs?search=${encodeURIComponent(artistFilter)}`
          : `/songs?genre=${encodeURIComponent(selectedGenre)}`;
        const res = await api.get(endpoint);
        setSongs(res.data.data || []);
      } catch {
        setSongs([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSongs();
  }, [selectedGenre, artistFilter]);

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 animate-page-enter">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white mb-3 sm:mb-4">
          Browse Genres & Moods
        </h1>
        <div className="flex flex-wrap gap-2.5">
          {genres.map((g) => {
            const active = !artistFilter && selectedGenre === g;
            return (
              <button
                key={g}
                onClick={() => {
                  setSearchParams({});
                  setSelectedGenre(g);
                }}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition border ${
                  active
                    ? 'bg-[#24a67f] text-[#081b29] border-[#8bd377] shadow-lg'
                    : 'bg-[#004558] text-white/85 border-[#007577] hover:border-[#8bd377] hover:text-[#8bd377]'
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base sm:text-lg font-semibold text-white">
            {artistFilter
              ? `Tracks by ${artistFilter} (${songs.length})`
              : `${selectedGenre} Tracks (${songs.length})`}
          </h2>
          {artistFilter && (
            <button
              onClick={() => setSearchParams({})}
              className="text-xs text-[#f9f871] hover:underline font-semibold"
            >
              Clear Artist Filter
            </button>
          )}
        </div>

        {loading ? (
          <SkeletonCard count={6} type="row" />
        ) : songs.length === 0 ? (
          <EmptyState
            title="No tracks found"
            subtitle="Select another genre above or upload new tracks from the Admin Panel."
          />
        ) : (
          <div className="space-y-1">
            {songs.map((song, idx) => (
              <SongRow key={song._id} song={song} index={idx} songList={songs} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}