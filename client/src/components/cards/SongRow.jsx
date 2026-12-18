import React, { useState } from 'react';
import { Play, Pause, Heart, Plus, ListPlus, Trash2 } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { useAuth } from '../../context/AuthContext';
import { DEFAULT_COVER } from '../../services/api';

const formatDuration = (sec = 0) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function SongRow({ song, index, songList, onRemoveFromPlaylist }) {
  const { currentSong, isPlaying, playSong, togglePlay, addToQueue } = usePlayer();
  const { user, isSongLiked, toggleLikeSong, playlists, addSongToPlaylist } = useAuth();
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false);

  const isCurrent = currentSong?._id === song._id;
  const liked = isSongLiked(song._id);

  const handlePlayClick = () => {
    if (isCurrent) togglePlay();
    else playSong(song, songList);
  };

  return (
    <div
      onClick={handlePlayClick}
      className={`group relative flex items-center justify-between px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl transition cursor-pointer ${
        isCurrent
          ? 'bg-[#004558] border border-[#24a67f]'
          : 'hover:bg-[#004558]/60 border border-transparent hover:border-[#007577]/40'
      }`}
    >
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1 pr-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePlayClick();
          }}
          className="w-5 sm:w-7 flex items-center justify-center text-xs sm:text-sm text-white/65 flex-shrink-0"
        >
          {isCurrent && isPlaying ? (
            <div className="flex items-end gap-0.5 h-3.5 sm:h-4">
              <span className="w-0.5 sm:w-1 bg-[#8bd377] animate-equalizer" />
              <span className="w-0.5 sm:w-1 bg-[#f9f871] animate-equalizer [animation-delay:0.2s]" />
              <span className="w-0.5 sm:w-1 bg-[#24a67f] animate-equalizer [animation-delay:0.4s]" />
            </div>
          ) : (
            <>
              <span
                className={`group-hover:hidden ${
                  isCurrent ? 'text-[#f9f871] font-bold' : ''
                }`}
              >
                {index + 1}
              </span>
              <span className="hidden group-hover:inline-flex text-[#8bd377]">
                {isCurrent && isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
              </span>
            </>
          )}
        </button>

        <img
          src={song.coverUrl || song.album?.coverUrl || DEFAULT_COVER}
          alt={song.title}
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg object-cover flex-shrink-0 bg-[#004558]"
        />

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs sm:text-sm font-semibold truncate ${
              isCurrent ? 'text-[#8bd377]' : 'text-white'
            }`}
          >
            {song.title}
          </p>
          <p className="text-[11px] sm:text-xs text-white/65 truncate">
            {song.artist?.name || 'Unknown Artist'}
          </p>
        </div>
      </div>

      <div className="hidden md:block flex-1 px-4 truncate text-xs text-white/65">
        {song.album?.title || song.genre || 'Single'}
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-1 sm:gap-2.5 flex-shrink-0"
      >
        {user && (
          <button
            onClick={() => toggleLikeSong(song)}
            className={`p-1.5 rounded-full transition ${
              liked
                ? 'text-[#f9f871]'
                : 'text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#f9f871]'
            }`}
            title="Like Song"
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-[#f9f871]' : ''}`} />
          </button>
        )}

        <button
          onClick={() => addToQueue(song)}
          className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#8bd377] transition"
          title="Add to Queue"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        {user && playlists.length > 0 && (
          <div className="relative">
            <button
              onClick={() => setShowPlaylistMenu((prev) => !prev)}
              className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#8bd377] transition"
              title="Add to Playlist"
            >
              <Plus className="w-4 h-4" />
            </button>

            {showPlaylistMenu && (
              <div className="absolute right-0 bottom-8 z-30 w-44 sm:w-48 rounded-xl bg-[#004558] border border-[#007577] shadow-xl py-1.5">
                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
                  Add to Playlist
                </p>
                {playlists.map((pl) => (
                  <button
                    key={pl._id}
                    onClick={async () => {
                      await addSongToPlaylist(pl._id, song._id);
                      setShowPlaylistMenu(false);
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs text-white hover:bg-[#007577] hover:text-[#f9f871] truncate"
                  >
                    {pl.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onRemoveFromPlaylist && (
          <button
            onClick={() => onRemoveFromPlaylist(song._id)}
            className="p-1.5 rounded-full text-white/60 md:opacity-0 md:group-hover:opacity-100 hover:text-[#f9f871] transition"
            title="Remove from Playlist"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}

        <span className="text-[11px] sm:text-xs text-white/65 w-8 sm:w-10 text-right tabular-nums">
          {formatDuration(song.duration)}
        </span>
      </div>
    </div>
  );
}