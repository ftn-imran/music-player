import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, Edit3, Trash2 } from 'lucide-react';
import { getStreamUrl, DEFAULT_COVER } from '../../services/adminApi';
import { useToast } from '../../context/ToastContext';

const formatDuration = (sec = 0) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function SongsTable({
  songs = [],
  onEdit,
  onDelete,
  canDelete = false,
}) {
  const { showToast } = useToast();
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(null);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

  // Stop preview if the currently playing track is removed from the list
  useEffect(() => {
    if (playingId && !songs.some((s) => s._id === playingId)) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      setPlayingId(null);
    }
  }, [songs, playingId]);

  const togglePreview = (song) => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setPlayingId(null);
      audioRef.current.onerror = () => {
        setPlayingId(null);
        showToast('Could not play audio preview for this track.', 'error');
      };
    }

    const audio = audioRef.current;
    if (playingId === song._id) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    audio.src = getStreamUrl(song._id);
    setPlayingId(song._id);
    audio.play().catch((err) => {
      if (err?.name === 'AbortError') return;
      setPlayingId(null);
      showToast('Audio preview failed to start.', 'error');
    });
  };

  if (songs.length === 0) {
    return (
      <div className="p-10 text-center rounded-2xl bg-[#004558]/50 border border-[#007577]/40 text-sm text-white/70">
        No tracks found.
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#004558]/50 border border-[#007577]/40 overflow-hidden backdrop-blur-md">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#007577]/50 text-[11px] font-semibold uppercase tracking-wider text-white/75 bg-[#004558]/80">
              <th className="py-3.5 px-4">Track</th>
              <th className="py-3.5 px-4 hidden sm:table-cell">Artist</th>
              <th className="py-3.5 px-4 hidden md:table-cell">Genre</th>
              <th className="py-3.5 px-4 hidden lg:table-cell">Plays</th>
              <th className="py-3.5 px-4 hidden sm:table-cell">Duration</th>
              {(onEdit || (canDelete && onDelete)) && (
                <th className="py-3.5 px-4 text-right">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#007577]/30 text-xs sm:text-sm">
            {songs.map((song) => {
              const isPlaying = playingId === song._id;
              return (
                <tr key={song._id} className="hover:bg-[#007577]/25 transition">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => togglePreview(song)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition ${
                          isPlaying
                            ? 'bg-[#24a67f] text-[#081b29] shadow-md'
                            : 'bg-[#081b29]/80 hover:bg-[#24a67f] text-white hover:text-[#081b29]'
                        }`}
                        title={isPlaying ? 'Pause Preview' : 'Play Preview'}
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>

                      <img
                        src={
                          song.coverUrl || song.album?.coverUrl || DEFAULT_COVER
                        }
                        alt={song.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_COVER;
                        }}
                        className="w-10 h-10 rounded-lg object-cover flex-shrink-0 bg-[#081b29] border border-[#007577]/50"
                      />

                      <div className="min-w-0">
                        <p
                          className={`font-semibold truncate max-w-[140px] sm:max-w-[220px] ${
                            isPlaying ? 'text-[#8bd377]' : 'text-white'
                          }`}
                        >
                          {song.title}
                        </p>
                        <p className="text-[11px] text-white/65 sm:hidden truncate">
                          {song.artist?.name} • {song.genre}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4 text-white/85 hidden sm:table-cell">
                    {song.artist?.name || 'Unknown'}
                  </td>

                  <td className="py-3 px-4 hidden md:table-cell">
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#007577]/45 text-[#8bd377] border border-[#8bd377]/35">
                      {song.genre}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-[#f9f871] font-semibold hidden lg:table-cell tabular-nums">
                    {song.playsCount || 0}
                  </td>

                  <td className="py-3 px-4 text-white/75 hidden sm:table-cell tabular-nums">
                    {formatDuration(song.duration)}
                  </td>

                  {(onEdit || (canDelete && onDelete)) && (
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {onEdit && (
                          <button
                            onClick={() => onEdit(song)}
                            className="p-2 rounded-lg bg-[#007577]/40 hover:bg-[#007577]/75 border border-[#007577] hover:border-[#8bd377] text-white hover:text-[#8bd377] transition"
                            title="Edit Track"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canDelete && onDelete && (
                          <button
                            onClick={() => onDelete(song)}
                            className="p-2 rounded-lg bg-[#081b29]/80 hover:bg-[#f9f871] border border-[#f9f871]/45 hover:border-[#f9f871] text-[#f9f871] hover:text-[#081b29] transition"
                            title="Delete Track & Local Files"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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