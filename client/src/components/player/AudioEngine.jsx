import React from 'react';
import useAudio from '../../hooks/useAudio';

export default function AudioEngine() {
  const {
    audioRef,
    handleTimeUpdate,
    handleLoadedMetadata,
    handleEnded,
    onWaiting,
    onCanPlay,
  } = useAudio();

  return (
    <audio
      ref={audioRef}
      onTimeUpdate={handleTimeUpdate}
      onLoadedMetadata={handleLoadedMetadata}
      onEnded={handleEnded}
      onWaiting={onWaiting}
      onCanPlay={onCanPlay}
      preload="metadata"
      className="hidden"
    />
  );
}