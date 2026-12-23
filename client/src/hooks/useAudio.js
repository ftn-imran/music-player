import { useEffect, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../context/ToastContext';
import { getStreamUrl } from '../services/api';

const resolveAbsoluteUrl = (url) => {
  try {
    return new URL(url, window.location.origin).href;
  } catch {
    return url;
  }
};

export default function useAudio() {
  const { showToast } = useToast();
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
  } = usePlayer();

  const safePlay = useCallback(
    (audio) => {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err) => {
          // Ignore AbortError triggered by rapid track switches or pause calls
          if (err?.name === 'AbortError') return;
          setIsBuffering(false);
          setIsPlaying(false);
          if (err?.name === 'NotSupportedError') {
            showToast('Unable to play this audio format.', 'error');
          }
        });
      }
    },
    [setIsBuffering, setIsPlaying, showToast]
  );

  // Unified stream source & play/pause synchronization (prevents double play() calls)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong?._id) return;

    const streamSrc = resolveAbsoluteUrl(getStreamUrl(currentSong._id));
    if (audio.src !== streamSrc) {
      audio.src = streamSrc;
      audio.load();
    }

    if (isPlaying) {
      safePlay(audio);
    } else {
      audio.pause();
    }
  }, [audioRef, currentSong?._id, isPlaying, safePlay]);

  // Synchronize volume and mute state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [audioRef, volume, isMuted]);

  // Global keyboard shortcuts without re-binding on every timeupdate tick
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const activeEl = document.activeElement;
      const tag = activeEl?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      if (
        e.code === 'Space' &&
        (tag === 'button' || tag === 'a' || activeEl?.getAttribute?.('role') === 'button')
      ) {
        return;
      }

      const audio = audioRef.current;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        if (audio) seekTo((audio.currentTime || 0) + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        if (audio) seekTo((audio.currentTime || 0) - 5);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [audioRef, togglePlay, toggleMute, seekTo]);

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

  const handleDurationChange = () => {
    const audio = audioRef.current;
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
  };

  const handleEnded = () => {
    if (repeatMode === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      safePlay(audioRef.current);
    } else {
      playNext();
    }
  };

  const handleAudioError = () => {
    setIsBuffering(false);
    setIsPlaying(false);
    if (currentSong) {
      showToast('Failed to load audio stream. Please try another track.', 'error');
    }
  };

  const handleNativePlay = () => {
    setIsPlaying(true);
  };

  const handleNativePause = () => {
    // Avoid flipping state during natural track end transition
    if (audioRef.current && !audioRef.current.ended) {
      setIsPlaying(false);
    }
  };

  return {
    audioRef,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleDurationChange,
    handleEnded,
    handleAudioError,
    handleNativePlay,
    handleNativePause,
    onWaiting: () => setIsBuffering(true),
    onStalled: () => setIsBuffering(true),
    onCanPlay: () => setIsBuffering(false),
    onPlaying: () => setIsBuffering(false),
  };
}