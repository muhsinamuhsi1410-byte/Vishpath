import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  ImagePlus,
  Loader2,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../data/appConfig';
import {
  analyzeSnakeImage,
  fetchAiHealthStatus,
  SnakeIdentificationApiError,
} from '../services/snakeIdentificationService';
import type {
  SnakeAiHealthStatus,
  SnakeIdentificationResult,
  SnakeIdentificationStatus,
} from '../types';
import { formatTimestamp } from '../utils/formatters';
import { validateSnakePhotoFile } from '../utils/validation';

interface StatusPresentation {
  label: string;
  description: string;
  accentText: string;
  containerStyle: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const STATUS_PRESENTATION: Record<SnakeIdentificationStatus, StatusPresentation> = {
  POSSIBLE_MATCH: {
    label: 'Possible Visual Match (Unverified)',
    description:
      'Visual features resemble the species listed below, but photographs can be misleading and lookalike species are common across India.',
    accentText: 'text-amber-900',
    containerStyle: 'border-amber-200 bg-amber-50/70',
    Icon: HelpCircle,
  },
  UNCERTAIN: {
    label: 'Uncertain Identification',
    description:
      'Some snake traits may be present, but image clarity, angle, lighting, or lookalike species prevent a reliable visual match.',
    accentText: 'text-amber-900',
    containerStyle: 'border-amber-200 bg-amber-50/70',
    Icon: AlertCircle,
  },
  UNKNOWN: {
    label: 'Unable to Identify',
    description:
      'Not enough clear diagnostic features are visible to suggest a species from this photograph.',
    accentText: 'text-slate-800',
    containerStyle: 'border-slate-200 bg-slate-100/80',
    Icon: HelpCircle,
  },
  NOT_A_SNAKE: {
    label: 'No Snake Clearly Visible',
    description:
      'A snake could not be clearly detected in this image. If a bite occurred, seek emergency care immediately rather than taking more photos.',
    accentText: 'text-slate-800',
    containerStyle: 'border-slate-200 bg-slate-100/80',
    Icon: AlertCircle,
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Real AI-Powered Snake Image Identification Page:
 * - Captures rear camera photo or accepts JPEG/PNG/WebP upload (up to 8 MB)
 * - Sends the real image to POST /api/identify-snake (server-side Gemini Vision)
 * - Prioritises emergency care when a snakebite has occurred
 * - Never fabricates results, confidence percentages, or medical diagnoses
 */
export const SnakeIdentificationPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [biteOccurred, setBiteOccurred] = useState(false);
  const [aiHealth, setAiHealth] = useState<SnakeAiHealthStatus | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [fileError, setFileError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState<{ code: string; message: string } | null>(null);
  const [result, setResult] = useState<SnakeIdentificationResult | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
    setIsCameraStarting(false);
  }, []);

  useEffect(() => {
    let active = true;
    fetchAiHealthStatus().then((status) => {
      if (active) setAiHealth(status);
    });
    return () => {
      active = false;
    };
  }, []);

  // Revoke previous object URL whenever previewUrl changes or on unmount
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Stop active camera stream and abort any in-flight AI request only on component unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  // Attach active MediaStream to <video> element once mounted
  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {
        // Autoplay handled by muted + playsInline; ignore benign interruption
      });
    }
  }, [isCameraOpen]);

  const applySelectedFile = useCallback(
    (file: File | null) => {
      setFileError(null);
      setApiError(null);
      setResult(null);

      if (!file) return;

      const validationErr = validateSnakePhotoFile(file);
      if (validationErr) {
        setFileError(validationErr);
        return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const nextUrl = URL.createObjectURL(file);
      setSelectedFile(file);
      setPreviewUrl(nextUrl);
    },
    [previewUrl]
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    applySelectedFile(file);
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0] ?? null;
    applySelectedFile(file);
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    setFileError(null);
    setApiError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Fallback to native mobile camera file picker if MediaDevices API is unavailable
      if (mobileCameraInputRef.current) {
        mobileCameraInputRef.current.click();
      } else {
        setCameraError(
          'Live camera access is not supported in this browser. Please upload an existing JPEG, PNG, or WebP photograph instead.'
        );
      }
      return;
    }

    setIsCameraStarting(true);
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
      } catch {
        // Retry without rear-camera constraint on laptops/desktops
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setIsCameraOpen(true);
    } catch (err) {
      const errorName = err instanceof DOMException ? err.name : '';
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Allow camera access in your browser settings, or upload an existing photograph below.'
        );
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        setCameraError(
          'No camera device was detected on this device. You can upload an existing snake photograph instead.'
        );
      } else {
        setCameraError(
          'Unable to start the camera right now. You can upload an existing photograph from your device instead.'
        );
      }
    } finally {
      setIsCameraStarting(false);
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('Camera frame is not ready yet. Wait a moment and tap Capture again.');
      return;
    }

    // Resize very large camera frames while keeping sharp detail and safe upload size
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Could not capture image frame. Please try uploading a photo instead.');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        stopCameraStream();
        if (!blob) {
          setCameraError('Failed to save captured image. Please try again.');
          return;
        }
        const capturedFile = new File([blob], `snake-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        applySelectedFile(capturedFile);
      },
      'image/jpeg',
      0.9
    );
  };

  const handleRemoveImage = () => {
    abortControllerRef.current?.abort();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
    setApiError(null);
    setResult(null);
    setIsAnalyzing(false);
  };

  const handleAnalyzeImage = async () => {
    if (!selectedFile || isAnalyzing) return;

    const validationErr = validateSnakePhotoFile(selectedFile);
    if (validationErr) {
      setFileError(validationErr);
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setApiError(null);
    setResult(null);

    try {
      const analysis = await analyzeSnakeImage(selectedFile, controller.signal);
      setResult(analysis);
    } catch (err) {
      if (err instanceof SnakeIdentificationApiError) {
        if (err.code !== 'ABORTED') {
          setApiError({ code: err.code, message: err.message });
        }
      } else {
        setApiError({
          code: 'UNKNOWN_ERROR',
          message:
            'Could not complete image analysis. Never wait for AI results in an emergency—seek medical care immediately.',
        });
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCancelAnalysis = () => {
    abortControllerRef.current?.abort();
    setIsAnalyzing(false);
  };

  const statusMeta = result ? STATUS_PRESENTATION[result.result_status] : null;
  const StatusIcon = statusMeta?.Icon ?? HelpCircle;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-6">
      {/* Page Title */}
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
          Identify a Snake
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Capture or upload a safe, distant photograph for AI-assisted visual awareness of Indian
          snake species. Never approach, corner, or handle a snake to take a photo.
        </p>
      </header>

      {/* Mandatory Prominent Medical Safety Warning */}
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 flex items-start gap-3 text-red-950"
      >
        <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm font-semibold leading-relaxed">{APP_CONFIG.aiSnakeWarning}</p>
      </div>

      {/* Emergency-First Bite Triage */}
      <section
        aria-label="Snakebite emergency check"
        className={`rounded-2xl border p-5 transition-colors ${
          biteOccurred ? 'border-red-300 bg-red-50/70' : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className={`w-5 h-5 shrink-0 mt-0.5 ${biteOccurred ? 'text-red-600' : 'text-navy-700'}`}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-bold text-navy-900">Has someone been bitten by a snake?</p>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                If a bite has occurred, skip photo analysis and get emergency medical care now.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBiteOccurred((prev) => !prev)}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              biteOccurred
                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            {biteOccurred ? 'Return to Photo Tool' : 'Yes — Get Emergency Help'}
          </button>
        </div>

        {biteOccurred && (
          <div className="mt-4 pt-4 border-t border-red-200 space-y-4">
            <p className="text-sm font-semibold text-red-950 leading-relaxed">
              Do not wait for snake identification. Keep the person calm and still, remove tight
              jewellery near the bite, and move immediately to the nearest emergency hospital.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 transition-colors"
              >
                <PhoneCall className="w-4 h-4" aria-hidden="true" />
                <span>Call 108 Ambulance</span>
              </a>
              <Link
                to="/hospitals"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors"
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Find Nearby Hospitals</span>
              </Link>
              <Link
                to="/emergency"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl border border-red-300 bg-white text-red-900 text-sm font-semibold hover:bg-red-50 transition-colors"
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>Emergency First-Aid Steps</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Honest Server Configuration Notice (only shown if API key is missing) */}
      {aiHealth && !aiHealth.aiConfigured && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950 space-y-1.5"
        >
          <p className="font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>AI Image Analysis Not Yet Configured</span>
          </p>
          <p className="leading-relaxed">
            The server does not currently have a valid <code className="font-mono">GEMINI_API_KEY</code>{' '}
            configured. Add <code className="font-mono">GEMINI_API_KEY</code> in your server
            environment or AI Studio Secrets panel and restart the server. VishPath will never show
            simulated or fake snake identifications.
          </p>
        </div>
      )}

      {/* Camera & Image Upload Workspace */}
      {!biteOccurred && (
        <section
          aria-labelledby="upload-snake-photo-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 id="upload-snake-photo-heading" className="text-lg font-bold text-navy-900">
                1. Take or Upload a Photograph
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Supports JPEG, PNG, or WebP images up to 8 MB. Processed in memory only—not stored
                permanently.
              </p>
            </div>
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={mobileCameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Live Rear Camera Viewfinder */}
          {isCameraOpen ? (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-950 aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-navy-900 text-white text-sm font-bold hover:bg-navy-800 transition-colors cursor-pointer"
                >
                  <Camera className="w-5 h-5" aria-hidden="true" />
                  <span>Capture Photograph</span>
                </button>
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Cancel Camera</span>
                </button>
              </div>
            </div>
          ) : !previewUrl ? (
            /* Empty Upload / Camera Selection State */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                isDragging
                  ? 'border-navy-700 bg-navy-50/50'
                  : 'border-slate-300 bg-slate-50/70'
              }`}
            >
              <ImagePlus className="w-10 h-10 text-navy-700 mx-auto" aria-hidden="true" />
              <p className="mt-3 text-base font-bold text-navy-900">
                Choose how to add a snake photograph
              </p>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                Keep a safe distance. Use zoom if needed and only photograph if the snake is already
                safely visible.
              </p>

              <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenCamera}
                  disabled={isCameraStarting}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isCameraStarting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isCameraStarting ? 'Opening Camera...' : 'Open Rear Camera'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-xl border border-navy-200 bg-white text-navy-900 text-sm font-semibold hover:bg-navy-50 transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload Image</span>
                </button>
              </div>
            </div>
          ) : (
            /* Selected Image Preview + Retake / Remove + One Primary Analyse Action */
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img
                  src={previewUrl}
                  alt="Selected snake photograph preview"
                  className="w-full max-h-[380px] object-contain mx-auto bg-slate-950/5"
                />
              </div>

              {selectedFile && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span className="font-medium text-slate-800 truncate max-w-xs sm:max-w-md">
                    {selectedFile.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    {selectedFile.type.replace('image/', '').toUpperCase()} ·{' '}
                    {formatFileSize(selectedFile.size)}
                  </span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleAnalyzeImage}
                  disabled={isAnalyzing}
                  className="flex-1 inline-flex items-center justify-center gap-2 min-h-[50px] px-6 py-3 rounded-xl bg-navy-900 text-white text-base font-bold hover:bg-navy-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>Analysing Photograph...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" aria-hidden="true" />
                      <span>Analyse Image</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenCamera}
                    disabled={isAnalyzing}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Retake</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isAnalyzing}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-navy-900 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Change</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    aria-label="Remove selected image"
                    className="inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Active Loading Progress Indicator */}
              {isAnalyzing && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl border border-navy-200 bg-navy-50/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 text-sm text-navy-900">
                    <Loader2 className="w-4 h-4 animate-spin text-navy-700 shrink-0" aria-hidden="true" />
                    <span>
                      Sending photograph to VishPath AI vision service and evaluating visible traits...
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelAnalysis}
                    className="text-xs font-semibold text-navy-800 hover:underline self-start sm:self-auto cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Validation / Camera Errors */}
          {(cameraError || fileError) && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{cameraError || fileError}</p>
            </div>
          )}

          {/* Genuine API / Network Error Display */}
          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-950 space-y-2"
            >
              <p className="font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                <span>Could Not Complete AI Analysis</span>
              </p>
              <p className="leading-relaxed">{apiError.message}</p>
            </div>
          )}
        </section>
      )}

      {/* Separate Structured Result Card: Possible Snake Identification */}
      {!biteOccurred && result && statusMeta && (
        <section
          aria-labelledby="possible-snake-id-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2
                id="possible-snake-id-heading"
                className="text-xl font-extrabold text-navy-900 tracking-tight"
              >
                Possible Snake Identification
              </h2>
              <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                Analysed {formatTimestamp(result.analyzed_at)} · Visual aid only (not a diagnosis)
              </p>
            </div>
          </div>

          {/* Result Status Summary */}
          <div className={`rounded-xl border p-4 space-y-1.5 ${statusMeta.containerStyle}`}>
            <p className={`text-sm font-bold flex items-center gap-2 ${statusMeta.accentText}`}>
              <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{statusMeta.label}</span>
            </p>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {statusMeta.description}
            </p>
          </div>

          {/* Species Name & Scientific Name */}
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {result.is_snake_visible ? 'Possible Species' : 'Detection Summary'}
            </p>
            <p className="text-xl sm:text-2xl font-extrabold text-navy-900">
              {result.possible_species}
            </p>
            {result.scientific_name && (
              <p className="text-sm sm:text-base italic text-slate-600">
                {result.scientific_name}
              </p>
            )}
          </div>

          {/* Visible Identifying Features */}
          {result.visible_identifying_features.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-navy-900">Visible Identifying Features</h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {result.visible_identifying_features.map((feature, index) => (
                  <li key={`${feature}-${index}`} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="w-4 h-4 text-navy-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Why Identification May Be Uncertain */}
          {result.identification_limitations.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <h3 className="text-sm font-bold text-navy-900">
                Why Identification May Be Uncertain
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                {result.identification_limitations.map((limitation, index) => (
                  <li key={`${limitation}-${index}`}>{limitation}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Collapsible Alternative Possible Species */}
          {result.alternative_possible_species.length > 0 && (
            <details className="group rounded-xl border border-slate-200 bg-white">
              <summary className="list-none cursor-pointer px-4 py-3 flex items-center justify-between gap-2 text-sm font-bold text-navy-900">
                <span>
                  Alternative Possible Species ({result.alternative_possible_species.length})
                </span>
                <ChevronDown
                  className="w-4 h-4 text-slate-500 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 pb-4 pt-1 border-t border-slate-100">
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  {result.alternative_possible_species.map((alt, index) => (
                    <li key={`${alt}-${index}`}>{alt}</li>
                  ))}
                </ul>
              </div>
            </details>
          )}

          {/* Immediate Care Reminder Footer inside Result Card */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-red-900 font-semibold">
              Never rely on a photo result to decide if a bite is safe. Treat every bite as a
              medical emergency.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/emergency"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>Emergency Help</span>
              </Link>
              <Link
                to="/hospitals"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border border-navy-200 bg-navy-50 text-navy-900 text-sm font-semibold hover:bg-navy-100 transition-colors"
              >
                <Building2 className="w-4 h-4" aria-hidden="true" />
                <span>Find Hospitals</span>
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
