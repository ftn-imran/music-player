import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, Check, Loader2, Crop } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import useModalLayer from '../../hooks/useModalLayer';

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // Strict 2MB post-crop limit
export const MAX_RAW_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // Allow up to 10MB source photo before cropping
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const PREVIEW_SIZE = 260;

const clampOffsetForImage = (offset, img, zoomVal) => {
  if (!img) return { x: 0, y: 0 };
  const scale = Math.max(PREVIEW_SIZE / img.width, PREVIEW_SIZE / img.height) * zoomVal;
  const maxX = Math.max(0, (img.width * scale - PREVIEW_SIZE) / 2);
  const maxY = Math.max(0, (img.height * scale - PREVIEW_SIZE) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
};

export default function ImageCropperModal({
  isOpen,
  imageFile,
  onCancel,
  onCropComplete,
  title = 'Crop Image (1:1)',
  shape = 'square',
  outputSize = 512,
}) {
  const canvasRef = useRef(null);
  const dialogRef = useRef(null);
  const { showToast } = useToast();

  const [imgObj, setImgObj] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [processing, setProcessing] = useState(false);

  useModalLayer({
    isOpen: Boolean(isOpen && imageFile),
    onEscape: onCancel,
    canEscape: () => !processing,
    containerRef: dialogRef,
  });

  useEffect(() => {
    if (!isOpen || !imageFile) {
      setImgObj(null);
      return;
    }

    let cancelled = false;
    const reader = new FileReader();

    reader.onerror = () => {
      if (!cancelled) {
        showToast('Unable to read the selected image file.', 'error');
        onCancel?.();
      }
    };

    reader.onload = (e) => {
      if (cancelled) return;
      const image = new Image();
      image.onerror = () => {
        if (!cancelled) {
          showToast('Selected file is not a valid image.', 'error');
          onCancel?.();
        }
      };
      image.onload = () => {
        if (cancelled) return;
        setImgObj(image);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      image.src = e.target.result;
    };

    reader.readAsDataURL(imageFile);

    return () => {
      cancelled = true;
      if (reader.readyState === 1) reader.abort();
    };
  }, [isOpen, imageFile, showToast, onCancel]);

  const handleZoomChange = useCallback(
    (nextZoom) => {
      setZoom(nextZoom);
      setOffset((prev) => clampOffsetForImage(prev, imgObj, nextZoom));
    },
    [imgObj]
  );

  useEffect(() => {
    if (!imgObj || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    canvas.width = PREVIEW_SIZE;
    canvas.height = PREVIEW_SIZE;
    ctx.clearRect(0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

    const scale =
      Math.max(PREVIEW_SIZE / imgObj.width, PREVIEW_SIZE / imgObj.height) * zoom;
    const drawW = imgObj.width * scale;
    const drawH = imgObj.height * scale;
    const drawX = (PREVIEW_SIZE - drawW) / 2 + offset.x;
    const drawY = (PREVIEW_SIZE - drawH) / 2 + offset.y;

    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);
  }, [imgObj, zoom, offset]);

  if (!isOpen || !imageFile) return null;

  const startDrag = (x, y) => {
    setDragging(true);
    setDragStart({ x: x - offset.x, y: y - offset.y });
  };

  const moveDrag = (x, y) => {
    if (!dragging || !imgObj) return;
    setOffset(
      clampOffsetForImage({ x: x - dragStart.x, y: y - dragStart.y }, imgObj, zoom)
    );
  };

  const exportWithQuality = (exportCanvas, quality) => {
    exportCanvas.toBlob(
      (blob) => {
        if (!blob) {
          setProcessing(false);
          showToast('Failed to process cropped image.', 'error');
          return;
        }
        if (blob.size > MAX_IMAGE_SIZE_BYTES && quality > 0.55) {
          exportWithQuality(exportCanvas, Number((quality - 0.15).toFixed(2)));
          return;
        }
        setProcessing(false);
        if (blob.size > MAX_IMAGE_SIZE_BYTES) {
          showToast(
            'Cropped image exceeds 2MB. Please choose a smaller file.',
            'error'
          );
          return;
        }

        const croppedFile = new File([blob], `cropped-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        const previewUrl = URL.createObjectURL(blob);
        onCropComplete(croppedFile, previewUrl);
      },
      'image/jpeg',
      quality
    );
  };

  const handleApplyCrop = () => {
    if (!imgObj) return;
    setProcessing(true);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = outputSize;
    exportCanvas.height = outputSize;
    const ctx = exportCanvas.getContext('2d');

    const ratio = outputSize / PREVIEW_SIZE;
    const scale =
      Math.max(outputSize / imgObj.width, outputSize / imgObj.height) * zoom;
    const drawW = imgObj.width * scale;
    const drawH = imgObj.height * scale;
    const drawX = (outputSize - drawW) / 2 + offset.x * ratio;
    const drawY = (outputSize - drawH) / 2 + offset.y * ratio;

    ctx.drawImage(imgObj, drawX, drawY, drawW, drawH);
    exportWithQuality(exportCanvas, 0.9);
  };

  return createPortal(
    <div
      onClick={() => !processing && onCancel?.()}
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-[#081b29]/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={dialogRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl sw-modal-card overflow-hidden animate-modal-pop"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#007577]/55">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <Crop className="w-4 h-4 text-[#8bd377]" />
            <span>{title}</span>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            aria-label="Close cropper"
            className="p-1.5 rounded-lg text-white/70 hover:text-[#f9f871] hover:bg-[#081b29]/60 transition disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-center text-white/75">
            Drag image to reposition and adjust zoom (1:1 aspect ratio)
          </p>

          <div
            className={`relative w-[260px] h-[260px] mx-auto overflow-hidden border-2 border-[#8bd377] shadow-[0_0_24px_rgba(36,166,127,0.28)] cursor-move touch-none bg-[#081b29] ${
              shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
            }`}
          >
            <canvas
              ref={canvasRef}
              onMouseDown={(e) => startDrag(e.clientX, e.clientY)}
              onMouseMove={(e) => moveDrag(e.clientX, e.clientY)}
              onMouseUp={() => setDragging(false)}
              onMouseLeave={() => setDragging(false)}
              onTouchStart={(e) =>
                startDrag(e.touches[0].clientX, e.touches[0].clientY)
              }
              onTouchMove={(e) =>
                moveDrag(e.touches[0].clientX, e.touches[0].clientY)
              }
              onTouchEnd={() => setDragging(false)}
              className="w-full h-full block"
            />
          </div>

          <div className="flex items-center gap-3 px-2">
            <ZoomIn className="w-4 h-4 text-[#8bd377] flex-shrink-0" />
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="flex-1 h-1.5 sw-range"
            />
            <span className="text-[11px] text-[#f9f871] font-semibold w-9 text-right tabular-nums">
              {zoom.toFixed(1)}x
            </span>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={processing}
              onClick={onCancel}
              className="flex-1 py-2.5 rounded-xl bg-[#081b29] hover:bg-[#007577]/55 border border-[#007577] text-white text-xs font-semibold transition disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={processing || !imgObj}
              onClick={handleApplyCrop}
              className="flex-1 py-2.5 rounded-xl sw-btn-primary text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>{processing ? 'Cropping...' : 'Apply Crop'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}