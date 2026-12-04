import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSchool } from '../../context/SchoolContext';
import {
  X,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  Move,
  Crop,
  RefreshCw,
} from 'lucide-react';

interface ImageCropModalProps {
  isOpen: boolean;
  initialImageSrc?: string | null;
  title?: string;
  aspectRatio?: number; // width / height, default 1
  outputSize?: number; // default 512
  circularPreview?: boolean;
  onClose: () => void;
  onSaveCrop: (dataUrl: string) => Promise<void> | void;
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  initialImageSrc = null,
  title,
  aspectRatio = 1,
  outputSize = 512,
  circularPreview = true,
  onClose,
  onSaveCrop,
}) => {
  const { pickLang } = useSchool();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [imageSrc, setImageSrc] = useState<string | null>(initialImageSrc);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setImageSrc(initialImageSrc || null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setErrorMsg(null);
    }
  }, [isOpen, initialImageSrc]);

  useEffect(() => {
    if (!imageSrc) {
      setLoadedImage(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setLoadedImage(img);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setErrorMsg(null);
    };
    img.onerror = () => {
      setLoadedImage(null);
      setErrorMsg(pickLang('ছবিটি লোড করা যায়নি। অন্য ছবি নির্বাচন করুন।', 'Failed to load image. Please select another image.'));
    };
    img.src = imageSrc;
  }, [imageSrc]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewWidth = 320;
    const previewHeight = Math.round(320 / aspectRatio);
    canvas.width = previewWidth;
    canvas.height = previewHeight;

    ctx.clearRect(0, 0, previewWidth, previewHeight);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, previewWidth, previewHeight);

    if (loadedImage) {
      const baseScale = Math.max(
        previewWidth / loadedImage.width,
        previewHeight / loadedImage.height
      );
      const scale = baseScale * zoom;
      const drawW = loadedImage.width * scale;
      const drawH = loadedImage.height * scale;
      const drawX = (previewWidth - drawW) / 2 + offset.x;
      const drawY = (previewHeight - drawH) / 2 + offset.y;

      ctx.drawImage(loadedImage, drawX, drawY, drawW, drawH);

      // Subtle darkened overlay outside circular/framed region
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.beginPath();
      ctx.rect(0, 0, previewWidth, previewHeight);
      if (circularPreview && Math.abs(aspectRatio - 1) < 0.05) {
        const radius = Math.min(previewWidth, previewHeight) * 0.46;
        ctx.arc(previewWidth / 2, previewHeight / 2, radius, 0, Math.PI * 2, true);
      } else {
        const pad = 12;
        ctx.rect(pad, pad, previewWidth - pad * 2, previewHeight - pad * 2);
      }
      ctx.fill('evenodd');

      // Crisp guide border
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (circularPreview && Math.abs(aspectRatio - 1) < 0.05) {
        const radius = Math.min(previewWidth, previewHeight) * 0.46;
        ctx.arc(previewWidth / 2, previewHeight / 2, radius, 0, Math.PI * 2);
      } else {
        const pad = 12;
        ctx.rect(pad, pad, previewWidth - pad * 2, previewHeight - pad * 2);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [loadedImage, zoom, offset, aspectRatio, circularPreview]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  if (!isOpen) return null;

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg(pickLang('অনুগ্রহ করে JPG, PNG বা WEBP ছবি নির্বাচন করুন।', 'Please select a valid JPG, PNG, or WEBP image.'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(pickLang('ছবির আকার ১০ মেগাবাইটের কম হতে হবে।', 'Image file must be under 10MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setImageSrc(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!loadedImage) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: offset.x,
      startY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.startX + dx,
      y: dragStartRef.current.startY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleSave = async () => {
    if (!loadedImage) {
      setErrorMsg(pickLang('সংরক্ষণ করার আগে একটি ছবি নির্বাচন করুন।', 'Please select an image first.'));
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const previewWidth = 320;
      const previewHeight = Math.round(320 / aspectRatio);
      const outW = outputSize;
      const outH = Math.round(outputSize / aspectRatio);

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = outW;
      exportCanvas.height = outH;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);

      const ratioX = outW / previewWidth;
      const ratioY = outH / previewHeight;

      const baseScale = Math.max(
        previewWidth / loadedImage.width,
        previewHeight / loadedImage.height
      );
      const scale = baseScale * zoom;
      const drawW = loadedImage.width * scale * ratioX;
      const drawH = loadedImage.height * scale * ratioY;
      const drawX = ((previewWidth - loadedImage.width * scale) / 2 + offset.x) * ratioX;
      const drawY = ((previewHeight - loadedImage.height * scale) / 2 + offset.y) * ratioY;

      ctx.drawImage(loadedImage, drawX, drawY, drawW, drawH);
      const croppedDataUrl = exportCanvas.toDataURL('image/jpeg', 0.9);
      await onSaveCrop(croppedDataUrl);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || pickLang('ছবি সংরক্ষণ করতে ত্রুটি হয়েছে।', 'Failed to save cropped photo.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      data-testid="image-crop-modal"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-emerald-900">
            <Crop className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-sm">
              {title || pickLang('ছবি আপলোড ও ক্রপ করুন', 'Upload & Crop Photo')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
            aria-label={pickLang('বন্ধ করুন', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          data-testid="image-crop-file-input"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFilePick}
          className="hidden"
        />

        {errorMsg && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Canvas Preview / Drop area */}
        <div className="flex flex-col items-center justify-center bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5">
          {loadedImage ? (
            <>
              <canvas
                ref={canvasRef}
                data-testid="image-crop-canvas"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="rounded-xl border border-slate-300 shadow-inner cursor-grab active:cursor-grabbing touch-none max-w-full"
                style={{ width: 300, height: Math.round(300 / aspectRatio) }}
              />
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <Move className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {pickLang('ছবিটি টেনে অবস্থান ঠিক করুন এবং স্লাইডার দিয়ে জুম করুন', 'Drag image to reposition and adjust zoom below')}
                </span>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-10 border-2 border-dashed border-emerald-300 rounded-xl bg-emerald-50/40 hover:bg-emerald-50 flex flex-col items-center justify-center gap-2 text-emerald-900 transition cursor-pointer"
            >
              <Upload className="w-8 h-8 text-emerald-700" />
              <span className="font-bold text-xs">
                {pickLang('কম্পিউটার বা মোবাইল থেকে ছবি নির্বাচন করুন', 'Select Photo from Device')}
              </span>
              <span className="text-[10px] text-slate-500">JPG, PNG, WEBP (Max 10MB)</span>
            </button>
          )}
        </div>

        {/* Zoom & Reposition Controls */}
        {loadedImage && (
          <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2.5">
              <ZoomOut className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
                aria-label={pickLang('জুম', 'Zoom')}
              />
              <ZoomIn className="w-4 h-4 text-emerald-700 flex-shrink-0" />
              <span className="font-mono font-bold text-slate-700 w-10 text-right">{zoom.toFixed(1)}x</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-700" />
                <span>{pickLang('অন্য ছবি বাছাই', 'Choose Another')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{pickLang('রিসেট', 'Reset')}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50"
          >
            {pickLang('বাতিল', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={!loadedImage || isSaving}
            data-testid="image-crop-save-btn"
            onClick={handleSave}
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-amber-300" />}
            <span>{isSaving ? pickLang('সংরক্ষণ হচ্ছে...', 'Saving...') : pickLang('ক্রপ ও সংরক্ষণ করুন', 'Crop & Save Photo')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
