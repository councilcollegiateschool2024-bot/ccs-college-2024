import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Upload,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Trash2,
  Check,
  AlertTriangle,
  RefreshCw,
  User,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';

export interface ProfilePhotoEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  userName?: string;
  userRoleLabel?: string;
  targetType?: 'student' | 'teacher' | 'staff' | string;
  targetId?: string;
  targetName?: string;
  subtitle?: string;
  currentPhotoUrl?: string;
  onSave: (photoBase64: string) => Promise<{ success: boolean; message?: string }>;
  onDelete?: () => Promise<{ success: boolean; message?: string }>;
}

export const ProfilePhotoEditorModal: React.FC<ProfilePhotoEditorModalProps> = ({
  isOpen,
  onClose,
  title,
  userName,
  userRoleLabel,
  targetName,
  subtitle,
  currentPhotoUrl,
  onSave,
  onDelete,
}) => {
  const { t, formatNumLoc } = useSchool();
  const resolvedTitle = title || t('photoModalDefaultTitle');
  const displayName = userName || targetName || t('photoModalUserFallback');
  const displaySubtitle = userRoleLabel || subtitle;
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedFile(null);
      setImageSrc(currentPhotoUrl || null);
      setZoom(1);
      setRotation(0);
      setFeedback(null);
      setShowDeleteConfirm(false);
      setIsCameraActive(false);
    } else {
      stopCamera();
    }
  }, [isOpen, currentPhotoUrl]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startCamera = async () => {
    try {
      setCameraError(null);
      setFeedback(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err) {
      console.warn('Camera access failed, falling back to camera input:', err);
      setCameraError(t('photoModalCamFallbackErr'));
      if (cameraInputRef.current) {
        cameraInputRef.current.click();
      }
    }
  };

  const captureCameraFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const size = Math.min(video.videoWidth || 400, video.videoHeight || 400);
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sx = ((video.videoWidth || 400) - size) / 2;
    const sy = ((video.videoHeight || 400) - size) / 2;

    ctx.drawImage(video, sx, sy, size, size, 0, 0, 400, 400);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setImageSrc(dataUrl);
    setZoom(1);
    setRotation(0);
    stopCamera();
    setFeedback({ text: t('photoModalCamSuccess'), isError: false });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ text: t('photoModalInvalidFile'), isError: true });
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      setImageSrc(event.target?.result as string);
      setZoom(1);
      setRotation(0);
      setFeedback(null);
    };
    reader.readAsDataURL(file);
    stopCamera();
  };

  const generateCroppedImage = async (): Promise<string | null> => {
    if (!imageSrc) return null;

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement('canvas');
        const targetSize = 400;
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(imageSrc);
          return;
        }

        ctx.clearRect(0, 0, targetSize, targetSize);
        ctx.save();

        ctx.translate(targetSize / 2, targetSize / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.scale(zoom, zoom);

        const imgAspect = img.width / img.height;
        let drawWidth = targetSize;
        let drawHeight = targetSize;

        if (imgAspect > 1) {
          drawWidth = targetSize * imgAspect;
          drawHeight = targetSize;
        } else {
          drawWidth = targetSize;
          drawHeight = targetSize / imgAspect;
        }

        ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
        ctx.restore();

        const croppedBase64 = canvas.toDataURL('image/jpeg', 0.88);
        resolve(croppedBase64);
      };
      img.onerror = () => resolve(imageSrc);
      img.src = imageSrc;
    });
  };

  const handleSave = async () => {
    if (!imageSrc) {
      setFeedback({ text: t('photoModalNoImgErr'), isError: true });
      return;
    }

    setIsSaving(true);
    setFeedback(null);
    try {
      const croppedPhoto = await generateCroppedImage();
      if (!croppedPhoto) {
        throw new Error(t('photoModalProcessErr'));
      }

      const res = await onSave(croppedPhoto);
      if (res.success) {
        setFeedback({ text: res.message || t('photoModalSavedMsg'), isError: false });
        setTimeout(() => {
          onClose();
        }, 600);
      } else {
        setFeedback({ text: res.message || t('photoModalSaveFail'), isError: true });
      }
    } catch (err: any) {
      setFeedback({ text: err.message || t('photoModalSaveFail'), isError: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDelete) return;
    setIsDeleting(true);
    setFeedback(null);
    try {
      const res = await onDelete();
      if (res.success) {
        setImageSrc(null);
        setSelectedFile(null);
        setShowDeleteConfirm(false);
        setFeedback({ text: t('photoModalDeletedMsg'), isError: false });
        setTimeout(() => {
          onClose();
        }, 600);
      } else {
        setFeedback({ text: res.message || t('photoModalDeleteFail'), isError: true });
      }
    } catch (err: any) {
      setFeedback({ text: err.message || t('photoModalDeleteFail'), isError: true });
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5 my-4">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded uppercase">
                {t('shortName')}
              </span>
              {displaySubtitle && (
                <span className="text-xs text-slate-500 font-medium">
                  {displaySubtitle}
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1">
              {resolvedTitle}
            </h3>
            <p className="text-xs text-slate-500 font-medium">{displayName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              feedback.isError
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {feedback.isError ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {isCameraActive ? (
          <div className="space-y-3">
            <div className="relative w-64 h-64 mx-auto rounded-2xl overflow-hidden bg-black border-2 border-emerald-500 shadow-md">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover mirror"
              />
              <div className="absolute inset-0 border-2 border-dashed border-white/50 rounded-full m-4 pointer-events-none"></div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={captureCameraFrame}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
              >
                <Camera className="w-4 h-4" />
                <span>{t('photoModalCaptureConfirm')}</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
              <div className="text-center space-y-1.5">
                <div className="w-32 h-32 mx-auto rounded-full overflow-hidden border-4 border-emerald-500 shadow-lg bg-slate-100 flex items-center justify-center relative">
                  {imageSrc ? (
                    <img
                      src={imageSrc}
                      alt={displayName}
                      style={{
                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                        transition: 'transform 0.1s ease-out',
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-600 to-teal-800 text-white font-bold text-4xl font-serif">
                      {displayName.trim().charAt(0) || <User className="w-12 h-12" />}
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-bold text-slate-600 block">
                  {t('photoModalCircularPreview')}
                </span>
              </div>

              <div className="text-center space-y-1.5">
                <div className="w-28 h-32 mx-auto rounded-xl overflow-hidden border-2 border-slate-300 shadow-md bg-slate-100 flex items-center justify-center relative">
                  {imageSrc ? (
                    <img
                      src={imageSrc}
                      alt={displayName}
                      style={{
                        transform: `scale(${zoom}) rotate(${rotation}deg)`,
                        transition: 'transform 0.1s ease-out',
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-400">
                      <User className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <span className="text-[11px] font-bold text-slate-600 block">
                  {t('photoModalIdPreview')}
                </span>
              </div>
            </div>

            {imageSrc && (
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-bold">{t('photoModalZoomPos')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setZoom((prev) => Math.max(0.7, prev - 0.1))}
                      className="p-1 hover:bg-slate-200 rounded"
                      title={t('photoModalZoomOut')}
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono font-bold text-[11px]">
                      {formatNumLoc(Math.round(zoom * 100))}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((prev) => Math.min(2.5, prev + 0.1))}
                      className="p-1 hover:bg-slate-200 rounded"
                      title={t('photoModalZoomIn')}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRotation((prev) => (prev + 90) % 360)}
                      className="p-1 hover:bg-slate-200 rounded ml-2"
                      title={t('photoModalRotate90')}
                    >
                      <RotateCw className="w-3.5 h-3.5 text-teal-700" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setRotation(0);
                      }}
                      className="text-[10px] text-slate-500 hover:text-slate-800 ml-1 underline"
                    >
                      {t('reset')}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="2.5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-full accent-emerald-700 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
                />
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-3 bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center gap-1.5"
          >
            <Upload className="w-5 h-5 text-emerald-700" />
            <span>{t('photoModalFromGallery')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/jpg"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => {
              if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
                startCamera();
              } else {
                cameraInputRef.current?.click();
              }
            }}
            className="p-3 bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center gap-1.5"
          >
            <Camera className="w-5 h-5 text-indigo-700" />
            <span>{t('photoModalFromCamera')}</span>
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {showDeleteConfirm && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
            <p className="text-xs font-bold text-rose-900">
              {t('photoModalDeleteConfirmQ')}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDelete}
                className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition"
              >
                {isDeleting ? t('deleting') : t('photoModalYesDelete')}
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                {t('photoModalNoKeep')}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div>
            {currentPhotoUrl && !showDeleteConfirm && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="text-xs font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-rose-50 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t('photoModalRemovePhoto')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition"
            >
              {t('cancel')}
            </button>
            <button
              type="button"
              disabled={isSaving || !imageSrc}
              onClick={handleSave}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-200" />
              ) : (
                <Check className="w-4 h-4 text-emerald-200" />
              )}
              <span>{t('photoModalSavePermanent')}</span>
            </button>
          </div>
        </div>

        <canvas ref={canvasRef} className="hidden" />
      </div>
    </div>
  );
};
