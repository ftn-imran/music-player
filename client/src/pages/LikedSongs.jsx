import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Play } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import SongRow from '../components/cards/SongRow';
import EmptyState from '../components/ui/EmptyState';

export default function LikedSongs() {
  const { user, likedSongs } = useAuth();
  const { playSong } = usePlayer();
  const navigate = useNavigate();

  if (!user) {
    return (
      <EmptyState
        title="Sign in to view your Liked Songs"
        subtitle="Log in to your account to save and stream your favorite tracks anytime."
        actionLabel="Sign In"
        onAction={() => navigate('/auth')}
      />
    );
  }

  const validLikedSongs = (likedSongs || []).filter(Boolean);

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 animate-page-enter">
      <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-r from-[#004558]/90 via-[#007577]/50 to-[#081b29] border border-[#007577]/65 flex flex-col sm:flex-row items-center gap-5 sm:gap-6 shadow-xl">
        <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl sw-brand-gradient flex items-center justify-center shadow-2xl flex-shrink-0">
          <Heart className="w-12 h-12 sm:w-16 sm:h-16 text-[#081b29] fill-[#081b29]" />
        </div>
        <div className="space-y-2 text-center sm:text-left">
          <span className="text-xs uppercase tracking-widest text-[#f9f871] font-bold">
            Collection
          </span>
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-white">
            Liked Songs
          </h1>
          <p className="text-xs sm:text-sm text-white/80">
            {validLikedSongs.length} favorite{' '}
            {validLikedSongs.length === 1 ? 'track' : 'tracks'}
          </p>
          {validLikedSongs.length > 0 && (
            <button
              onClick={() => playSong(validLikedSongs[0], validLikedSongs)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full sw-btn-primary text-xs sm:text-sm"
            >
              <Play className="w-4 h-4 fill-current" /> Play Liked Songs
            </button>
          )}
        </div>
      </div>

      {validLikedSongs.length === 0 ? (
        <EmptyState
          title="No liked songs yet"
          subtitle="Tap the heart icon next to any track and it will appear right here."
          actionLabel="Browse Music"
          onAction={() => navigate('/explore')}
        />
      ) : (
        <div className="space-y-1">
          {validLikedSongs.map((song, idx) => (
            <SongRow
              key={song._id}
              song={song}
              index={idx}
              songList={validLikedSongs}
            />
          ))}
        </div>
      )}
    </div>
  );
}