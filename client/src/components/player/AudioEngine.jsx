import React from 'react';
import useAudio from '../../hooks/useAudio';

export default function AudioEngine() {
  const {
    audioRef,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleDurationChange,
    handleEnded,
    handleAudioError,
    handleNativePlay,
    handleNativePause,
    onWaiting,
    onStalled,
    onCanPlay,
    onPlaying,
  } = useAudio();

  return (
    <audio
      ref={audioRef}
      onTimeUpdate={handleTimeUpdate}
      onLoadedMetadata={handleLoadedMetadata}
      onDurationChange={handleDurationChange}
      onEnded={handleEnded}
      onError={handleAudioError}
      onPlay={handleNativePlay}
      onPause={handleNativePause}
      onWaiting={onWaiting}
      onStalled={onStalled}
      onCanPlay={onCanPlay}
      onPlaying={onPlaying}
      preload="metadata"
      className="hidden"
    />
  );
}