import React, { useRef, useState } from 'react';
import { UploadCloud, FileAudio, X, CheckCircle2 } from 'lucide-react';

const formatDuration = (seconds = 0) => {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

export default function AudioDropzone({
  audioFile,
  onFileSelect,
  onDurationDetected,
  uploadProgress = 0,
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [detectedDuration, setDetectedDuration] = useState(0);
  const [error, setError] = useState('');

  const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

  const processAudioFile = (file) => {
    setError('');
    if (!file) return;

    const validTypes = [
      'audio/mpeg',
      'audio/mp3',
      'audio/wav',
      'audio/x-wav',
      'audio/wave',
      'audio/ogg',
      'audio/mp4',
      'audio/x-m4a',
      'audio/aac',
      'audio/x-aac',
      'audio/flac',
      'audio/x-flac',
    ];
    const isAudioExt = /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name);

    if (!validTypes.includes(file.type) || !isAudioExt) {
      setError('Please select a valid audio file (MP3, WAV, OGG, M4A, AAC, FLAC).');
      return;
    }

    if (file.size > MAX_AUDIO_BYTES) {
      setError('Audio file exceeds the 50MB maximum limit.');
      return;
    }

    setDetectedDuration(0);
    onFileSelect(file);

    const objectUrl = URL.createObjectURL(file);
    const tempAudio = new Audio();
    const cleanup = () => {
      tempAudio.removeEventListener('loadedmetadata', onMeta);
      tempAudio.removeEventListener('error', onErr);
      tempAudio.src = '';
      URL.revokeObjectURL(objectUrl);
    };
    const onMeta = () => {
      const roundedSeconds = Math.round(
        Number.isFinite(tempAudio.duration) && tempAudio.duration > 0
          ? tempAudio.duration
          : 180
      );
      setDetectedDuration(roundedSeconds);
      onDurationDetected?.(roundedSeconds);
      cleanup();
    };
    const onErr = () => {
      cleanup();
    };
    tempAudio.addEventListener('loadedmetadata', onMeta);
    tempAudio.addEventListener('error', onErr);
    tempAudio.src = objectUrl;
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processAudioFile(file);
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-white/85">
        Audio Track File (MP3 / WAV / M4A) <span className="text-[#f9f871]">*</span>
      </label>

      {!audioFile ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition ${
            isDragging
              ? 'border-[#8bd377] bg-[#007577]/45'
              : 'border-[#007577]/60 hover:border-[#8bd377] bg-[#081b29]/65'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,audio/*"
            onChange={(e) => {
              processAudioFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
          <div className="w-11 h-11 rounded-2xl bg-[#004558] border border-[#007577] flex items-center justify-center mx-auto mb-2.5 text-[#8bd377]">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-xs sm:text-sm font-semibold text-white">
            Drag & drop your audio file here, or{' '}
            <span className="text-[#f9f871] underline">browse</span>
          </p>
          <p className="text-[11px] text-white/65 mt-1">
            Supports MP3, WAV, OGG, M4A up to 50MB (saved to local disk)
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-[#081b29]/75 border border-[#24a67f] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#007577]/60 text-[#f9f871] flex items-center justify-center flex-shrink-0">
                <FileAudio className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {audioFile.name}
                </p>
                <p className="text-[11px] text-white/70">
                  {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                  {detectedDuration > 0 &&
                    ` • Duration: ${formatDuration(detectedDuration)}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onFileSelect(null);
                setDetectedDuration(0);
              }}
              className="p-1.5 rounded-lg text-white/65 hover:text-[#f9f871] hover:bg-[#004558]"
              title="Remove Audio File"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {uploadProgress > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#8bd377] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {uploadProgress < 100
                    ? 'Uploading to local disk...'
                    : 'Upload complete!'}
                </span>
                <span className="text-[#f9f871] font-bold">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#007577]/50 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${uploadProgress}%`,
                    background: 'linear-gradient(90deg, #24a67f, #8bd377, #f9f871)',
                  }}
                  className="h-full transition-[width] duration-200"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-[#f9f871] font-medium">{error}</p>}
    </div>
  );
}