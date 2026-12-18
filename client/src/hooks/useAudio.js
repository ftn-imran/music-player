import { useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { getStreamUrl } from '../services/api';

export default function useAudio() {
  const {
    audioRef,
    currentSong,
    isPlaying,
    setIsPlaying,
    setIsBuffering,
    setCurrentTime,
    setDuration,
    volume,
    isMuted,
    repeatMode,
    playNext,
    togglePlay,
    toggleMute,
    seekTo,
    currentTime,
  } = usePlayer();

  // Set stream URL when a new song is selected
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    const streamSrc = getStreamUrl(currentSong._id);
    if (audio.src !== streamSrc) {
      audio.src = streamSrc;
      audio.load();
    }

    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [currentSong]);

  // Synchronize Play / Pause state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, currentSong]);

  // Synchronize volume and mute state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  // Global keyboard shortcuts (Space = Play/Pause, M = Mute, Left/Right Arrow = Seek 5s)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTime - 5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, toggleMute, seekTo, currentTime]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || currentSong?.duration || 180);
    }
  };

  const handleEnded = () => {
    if (repeatMode === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      playNext();
    }
  };

  return {
    audioRef,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleEnded,
    onWaiting: () => setIsBuffering(true),
    onCanPlay: () => setIsBuffering(false),
  };
}