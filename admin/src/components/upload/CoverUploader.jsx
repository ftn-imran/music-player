import React, { useRef, useState, useEffect } from 'react';
import { ImagePlus, RotateCcw, Crop } from 'lucide-react';
import ImageCropperModal, {
  ALLOWED_IMAGE_TYPES,
  MAX_RAW_IMAGE_SIZE_BYTES,
} from '../ui/ImageCropperModal';
import { useToast } from '../../context/ToastContext';

export default function CoverUploader({
  coverFile,
  existingCoverUrl = '',
  onCoverSelect,
  label = 'Cover Artwork (1:1 Crop • Max 2MB)',
  shape = 'square',
}) {
  const inputRef = useRef(null);
  const { showToast } = useToast();

  const [previewUrl, setPreviewUrl] = useState(existingCoverUrl);
  const [pendingRawFile, setPendingRawFile] = useState(null);
  const [cropperOpen, setCropperOpen] = useState(false);
  const previewUrlRef = useRef(existingCoverUrl || '');

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const updatePreviewUrl = (nextUrl) => {
    setPreviewUrl((prev) => {
      if (prev && prev !== nextUrl && prev.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }
      return nextUrl;
    });
  };

  useEffect(() => {
    if (!coverFile) {
      updatePreviewUrl(existingCoverUrl || '');
    }
  }, [coverFile, existingCoverUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast('Please select a valid image file (JPG, PNG, WEBP).', 'error');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_RAW_IMAGE_SIZE_BYTES) {
      showToast(
        `Image size (${(file.size / (1024 * 1024)).toFixed(
          2
        )}MB) exceeds the 10MB source limit.`,
        'error'
      );
      e.target.value = '';
      return;
    }

    setPendingRawFile(file);
    setCropperOpen(true);
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-white/85">{label}</label>
        {previewUrl && (
          <button
            type="button"
            onClick={() => {
              onCoverSelect(null);
              updatePreviewUrl('');
            }}
            className="p-1 rounded bg-[#081b29] hover:bg-[#007577] text-white/70 hover:text-[#f9f871] transition"
            title="Reset Image"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div
        onClick={() => inputRef.current?.click()}
        className={`relative aspect-square w-36 sm:w-40 mx-auto border-2 border-dashed border-[#007577]/70 hover:border-[#8bd377] bg-[#081b29]/65 overflow-hidden flex flex-col items-center justify-center cursor-pointer transition group ${
          shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt="Artwork Preview"
              onError={(e) => {
                e.currentTarget.onerror = null;
                updatePreviewUrl('');
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#081b29]/75 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-xs font-semibold text-[#f9f871] transition gap-1">
              <Crop className="w-4 h-4 text-[#8bd377]" />
              <span>Change & Crop</span>
            </div>
          </>
        ) : (
          <div className="text-center p-3">
            <ImagePlus className="w-7 h-7 text-[#8bd377] mx-auto mb-1.5" />
            <p className="text-xs font-medium text-white">Upload Photo</p>
            <p className="text-[10px] text-white/60 mt-0.5">1:1 Crop • Max 2MB</p>
          </div>
        )}
      </div>

      <ImageCropperModal
        isOpen={cropperOpen}
        imageFile={pendingRawFile}
        title={`Crop ${shape === 'circle' ? 'Artist Avatar' : 'Cover Photo'} (1:1)`}
        shape={shape}
        onCancel={() => {
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
        onCropComplete={(croppedFile, croppedPreview) => {
          onCoverSelect(croppedFile);
          updatePreviewUrl(croppedPreview);
          setCropperOpen(false);
          setPendingRawFile(null);
        }}
      />
    </div>
  );
}