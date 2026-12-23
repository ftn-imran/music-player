import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import api from '../services/api';

const PlayerContext = createContext();
const CLIENT_LOG_COOLDOWN_MS = 90 * 1000;

export const PlayerProvider = ({ children }) => {
  const audioRef = useRef(null);
  const lastLoggedRef = useRef({ songId: null, timestamp: 0 });

  const [currentSong, setCurrentSong] = useState(null);
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);

  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'

  const [rightDrawerOpen, setRightDrawerOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [rightDrawerTab, setRightDrawerTab] = useState('queue');
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Guarded history logger preventing duplicate rapid POST /api/history calls
  const logTrackStream = useCallback((songId) => {
    if (!songId) return;
    const now = Date.now();
    const { songId: lastId, timestamp: lastTs } = lastLoggedRef.current;

    if (lastId === songId && now - lastTs < CLIENT_LOG_COOLDOWN_MS) {
      return;
    }

    lastLoggedRef.current = { songId, timestamp: now };
    api.post('/history', { songId }).catch(() => {});
  }, []);

  const playSong = useCallback(
    (song, songQueue = null) => {
      if (!song?._id) return;

      const isSameSong = currentSong?._id === song._id;

      if (songQueue && Array.isArray(songQueue) && songQueue.length > 0) {
        const cleanQueue = songQueue.filter(Boolean);
        if (cleanQueue.length > 0) {
          setQueue(cleanQueue);
          const idx = cleanQueue.findIndex((s) => s._id === song._id);
          setCurrentIndex(idx !== -1 ? idx : 0);
        }
      } else {
        const existingIdx = queue.findIndex((s) => s?._id === song._id);
        if (existingIdx !== -1) {
          setCurrentIndex(existingIdx);
        } else {
          setQueue([song, ...queue]);
          setCurrentIndex(0);
        }
      }

      if (!isSameSong) {
        setCurrentTime(0);
        setDuration(song.duration || 0);
      }

      setCurrentSong(song);
      setIsPlaying(true);
      logTrackStream(song._id);
    },
    [currentSong?._id, queue, logTrackStream]
  );

  const togglePlay = useCallback(() => {
    if (!currentSong) return;
    setIsPlaying((prev) => !prev);
  }, [currentSong]);

  const playNext = useCallback(() => {
    if (queue.length === 0) return;

    if (isShuffle && queue.length > 1) {
      let randomIdx = Math.floor(Math.random() * queue.length);
      if (randomIdx === currentIndex) {
        randomIdx = (randomIdx + 1) % queue.length;
      }
      setCurrentIndex(randomIdx);
      setCurrentSong(queue[randomIdx]);
      setCurrentTime(0);
      setDuration(queue[randomIdx]?.duration || 0);
      setIsPlaying(true);
      logTrackStream(queue[randomIdx]._id);
      return;
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex < queue.length) {
      setCurrentIndex(nextIndex);
      setCurrentSong(queue[nextIndex]);
      setCurrentTime(0);
      setDuration(queue[nextIndex]?.duration || 0);
      setIsPlaying(true);
      logTrackStream(queue[nextIndex]._id);
    } else if (repeatMode === 'all') {
      setCurrentIndex(0);
      setCurrentSong(queue[0]);
      setCurrentTime(0);
      setDuration(queue[0]?.duration || 0);
      setIsPlaying(true);
      logTrackStream(queue[0]._id);
    } else {
      setIsPlaying(false);
    }
  }, [queue, currentIndex, isShuffle, repeatMode, logTrackStream]);

  const playPrev = useCallback(() => {
    if (!audioRef.current) return;
    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    if (queue.length === 0) return;
    if (queue.length === 1) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      setIsPlaying(true);
      audioRef.current.play().catch(() => {});
      return;
    }

    const prevIndex = currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    setCurrentIndex(prevIndex);
    setCurrentSong(queue[prevIndex]);
    setCurrentTime(0);
    setDuration(queue[prevIndex]?.duration || 0);
    setIsPlaying(true);
    logTrackStream(queue[prevIndex]._id);
  }, [queue, currentIndex, logTrackStream]);

  const seekTo = useCallback(
    (timeInSeconds) => {
      if (!audioRef.current) return;
      const maxDuration = duration || currentSong?.duration || 0;
      const clamped = Math.max(0, Math.min(timeInSeconds, maxDuration));
      audioRef.current.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration, currentSong?.duration]
  );

  const changeVolume = useCallback((newVol) => {
    const clamped = Math.max(0, Math.min(1, newVol));
    setVolume(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (audioRef.current) {
        audioRef.current.muted = nextMuted;
      }
      return nextMuted;
    });
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const addToQueue = useCallback(
    (song) => {
      if (!song?._id) return false;
      if (queue.some((s) => s?._id === song._id)) return false;
      setQueue((prev) =>
        prev.some((s) => s?._id === song._id) ? prev : [...prev, song]
      );
      return true;
    },
    [queue]
  );

  const removeFromQueue = useCallback(
    (songId) => {
      const removeIdx = queue.findIndex((s) => s?._id === songId);
      if (removeIdx === -1) return;

      const updated = queue.filter((s) => s?._id !== songId);
      setQueue(updated);

      if (updated.length === 0) {
        setCurrentIndex(-1);
        return;
      }

      if (removeIdx < currentIndex) {
        setCurrentIndex(currentIndex - 1);
      } else if (removeIdx === currentIndex) {
        // Removed the currently playing track; clamp index within remaining queue
        setCurrentIndex(Math.min(currentIndex, updated.length - 1));
      }
    },
    [queue, currentIndex]
  );

  return (
    <PlayerContext.Provider
      value={{
        audioRef,
        currentSong,
        queue,
        currentIndex,
        isPlaying,
        setIsPlaying,
        isBuffering,
        setIsBuffering,
        currentTime,
        setCurrentTime,
        duration,
        setDuration,
        volume,
        isMuted,
        isShuffle,
        setIsShuffle,
        repeatMode,
        cycleRepeatMode,
        rightDrawerOpen,
        setRightDrawerOpen,
        rightDrawerTab,
        setRightDrawerTab,
        isFullScreen,
        setIsFullScreen,
        playSong,
        togglePlay,
        playNext,
        playPrev,
        seekTo,
        changeVolume,
        toggleMute,
        addToQueue,
        removeFromQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => useContext(PlayerContext);