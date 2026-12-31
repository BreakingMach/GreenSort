import { Valley } from './Valley';
import { bot } from './PixelArt';
import { useEffect, useRef, useState, type DragEvent, type PointerEvent } from 'react';
import {
  AlertTriangle,
  Video,
  SwitchCamera,
  Film,
  Image as ImageIcon,
  ArrowRight,
  ArrowLeft,
  ScanLine,
  CameraOff,
  Pause,
  Play,
  Upload,
} from 'lucide-react';
import {
  BIN_ORDER,
  CLASS_DISPLAY_NAMES,
  type BinId,
} from '../lib/modelConfig';
import { bins } from '../lib/binLabels';
import type { Detection } from '../lib/detector';
import type { TriggerDirection } from '../lib/tracker';
import type { InputMode, ModelStatus } from './HeaderBar';

interface ViewportStageProps {
  mode: InputMode;
  onModeChange: (mode: InputMode) => void;
  modelStatus: ModelStatus;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  imageRef: React.RefObject<HTMLImageElement | null>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraActive: boolean;
  facingMode: 'environment' | 'user';
  cameraError: string | null;
  videoUrl: string | null;
  videoName: string | null;
  videoPlaying: boolean;
  imageUrl: string | null;
  imageName: string | null;
  imageDetections: Detection[];
  imageBinCounts: Record<BinId, number>;
  triggerXRatio: number;
  triggerDirection: TriggerDirection;
  onStartCamera: () => void;
  onStopCamera: () => void;
  onToggleFacingMode: () => void;
  onSelectVideoFile: (file: File) => void;
  onToggleVideoPlay: () => void;
  onClearVideo: () => void;
  onVideoEndedOrSeeked: () => void;
  onSelectImageFile: (file: File) => void;
  onClearImage: () => void;
  onImageLoaded: () => void;
  onTriggerXChange: (ratio: number) => void;
  onTriggerDirectionChange: (dir: TriggerDirection) => void;
  onRedrawOverlay: () => void;
}

export function ViewportStage({
  mode,
  onModeChange,
  modelStatus,
  videoRef,
  imageRef,
  overlayCanvasRef,
  cameraActive,
  facingMode,
  cameraError,
  videoUrl,
  videoName,
  videoPlaying,
  imageUrl,
  imageName,
  imageDetections,
  imageBinCounts,
  triggerXRatio,
  triggerDirection,
  onStartCamera,
  onStopCamera,
  onToggleFacingMode,
  onSelectVideoFile,
  onToggleVideoPlay,
  onClearVideo,
  onVideoEndedOrSeeked,
  onSelectImageFile,
  onClearImage,
  onImageLoaded,
  onTriggerXChange,
  onTriggerDirectionChange,
  onRedrawOverlay,
}: ViewportStageProps) {
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [draggingGate, setDraggingGate] = useState(false);
  const [nearGate, setNearGate] = useState(false);

  useEffect(() => {
    setMediaError(null);
    setDraggingGate(false);
    setNearGate(false);
  }, [mode, imageUrl, videoUrl]);

  // Resize the shared rectangle before drawing, including when calibration opens.
  function sizeMedia(stage: HTMLDivElement) {
    const media = overlayCanvasRef.current?.parentElement;
    if (!media) return;
    const ratio = Number(media.dataset.ratio) || 16 / 9;
    const width = Math.min(stage.clientWidth, stage.clientHeight * ratio);
    media.style.width = width + 'px';
    media.style.height = width / ratio + 'px';
  }

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      sizeMedia(el);
      onRedrawOverlay();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [onRedrawOverlay]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (mode === 'video') {
      onSelectVideoFile(file);
    } else if (mode === 'image') {
      onSelectImageFile(file);
    }
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (mode === 'image') return;
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;

    const clickRatio = (e.clientX - rect.left) / rect.width;
    const gatePixelDelta = Math.abs(clickRatio - triggerXRatio) * rect.width;
    if (gatePixelDelta <= 18) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraggingGate(true);
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (mode === 'image') return;
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;

    const ratio = (e.clientX - rect.left) / rect.width;
    if (draggingGate) {
      const clamped = Math.max(0.15, Math.min(0.85, ratio));
      onTriggerXChange(Number(clamped.toFixed(2)));
    } else {
      const gatePixelDelta = Math.abs(ratio - triggerXRatio) * rect.width;
      setNearGate(gatePixelDelta <= 14);
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (draggingGate) {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDraggingGate(false);
    }
  };

  const showMediaElement =
    (mode === 'camera' && cameraActive) ||
    (mode === 'video' && Boolean(videoUrl)) ||
    (mode === 'image' && Boolean(imageUrl));

  const [playing, setPlaying] = useState(videoPlaying);
  const camera = mode === 'camera';
  const video = mode === 'video';
  const fileInput = video ? videoInputRef : imageInputRef;
  const Direction = triggerDirection === 'ltr' ? ArrowRight : ArrowLeft;

  // The media and canvas share a single, uncropped rectangle.
  function fitMedia(event: React.SyntheticEvent<HTMLVideoElement | HTMLImageElement>) {
    const el = event.currentTarget;
    const ratio = el instanceof HTMLVideoElement
      ? el.videoWidth / el.videoHeight
      : el.naturalWidth / el.naturalHeight;
    if (ratio > 0 && Number.isFinite(ratio)) {
      if (el.parentElement) el.parentElement.dataset.ratio = String(ratio);
      if (stageBoxRef.current) sizeMedia(stageBoxRef.current);
      onRedrawOverlay();
    }
  }

  return (
    <>
      <div className="viewer-column">
        <section className="panel viewer" aria-label="Waste detection">
          <div className="modes" role="group" aria-label="Input mode">
            <button aria-pressed={camera} onClick={() => onModeChange('camera')}><Video />Live Camera</button>
            <button aria-pressed={video} onClick={() => onModeChange('video')}><Film />Video File</button>
            <button aria-pressed={mode === 'image'} onClick={() => onModeChange('image')}><ImageIcon />Image Test</button>
          </div>
          {camera && cameraError && <p className="error" role="alert"><AlertTriangle />{cameraError}</p>}
          {mediaError && <p className="error" role="alert"><AlertTriangle />{mediaError}</p>}
          {/* Hidden File Inputs */}
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelectVideoFile(file);
              e.target.value = '';
            }}
          />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelectImageFile(file);
              e.target.value = '';
            }}
          />

          {/* Viewport Canvas Area */}
          <div
            ref={stageBoxRef}
            onDragOver={(e) => {
              if (mode !== 'camera') {
                e.preventDefault();
                setIsDragOver(true);
              }
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={isDragOver ? 'stage dragging' : 'stage'}
          >
            <div
              className="media"
              hidden={!showMediaElement}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ cursor: draggingGate || nearGate ? 'ew-resize' : undefined }}
            >
              <video
                ref={videoRef}
                src={mode === 'video' ? (videoUrl ?? undefined) : undefined}
                playsInline
                muted={mode === 'camera'}
                controls={mode === 'video'}
                onError={() => {
                  if (video && videoUrl) setMediaError('Cannot play this video. Try another MP4 or WebM file.');
                }}
                onPlaying={() => setPlaying(true)}
                onEmptied={() => setPlaying(false)}
                onPause={() => setPlaying(false)}
                onEnded={() => {
                  setPlaying(false);
                  onVideoEndedOrSeeked();
                }}
                onLoadedMetadata={fitMedia}
                onResize={fitMedia}
                hidden={mode === 'image'}
                loop={mode === 'video'}
                onSeeked={onVideoEndedOrSeeked}
              />

              <img
                ref={imageRef}
                src={mode === 'image' ? (imageUrl ?? undefined) : undefined}
                alt={imageName ?? 'Uploaded waste test frame'}
                hidden={mode !== 'image'}
                onError={() => {
                  if (mode === 'image' && imageUrl) setMediaError('Cannot read this image. Try another JPG, PNG or WebP file.');
                }}
                onLoad={(event) => {
                  fitMedia(event);
                  onImageLoaded();
                }}
              />

              <canvas ref={overlayCanvasRef} className="overlay pointer-events-none" />
            </div>

            {!showMediaElement && (
              <>
                <Valley />
                <div className="sky" aria-hidden="true" />
                <div className="idle" key={mode}>
                  <div className="mascot" aria-hidden="true">{bot}</div>
                  <h2>{camera ? 'Camera inactive' : video ? 'Select a video' : 'Select an image'}</h2>
                  <p>{camera ? 'Start the camera to detect waste in real time.'
                    : video ? 'Drop an MP4 or WebM file here to detect and count waste.'
                    : 'Drop a JPG, PNG or WebP file here to check individual items.'}</p>
                  {camera ? (
                    <button className="primary" disabled={modelStatus !== 'ready'} onClick={onStartCamera}>
                      <Play fill="currentColor" />Start Camera
                    </button>
                  ) : (
                    <button className="primary" onClick={() => fileInput.current?.click()}>
                      <Upload />{video ? 'Upload Video' : 'Upload Image'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
          <div className="tools">
            {mode !== 'image' ? (
              <button title="Reverse crossing direction"
                aria-label={`Virtual gate ${Math.round(triggerXRatio * 100)}%, ${triggerDirection === 'ltr' ? 'left to right' : 'right to left'}. Reverse direction`}
                onClick={() => onTriggerDirectionChange(triggerDirection === 'ltr' ? 'rtl' : 'ltr')}>
                <ScanLine />Virtual gate <strong>{Math.round(triggerXRatio * 100)}%</strong><Direction />
              </button>
            ) : <span>Bins show this image only. Session totals are unchanged.</span>}
            {camera && (
              <button className="facing" title="Switch front or rear camera" onClick={onToggleFacingMode}>
                <SwitchCamera />{facingMode === 'environment' ? 'Rear' : 'Front'} camera
              </button>
            )}
            {camera && cameraActive && <button className="stop" onClick={onStopCamera}><CameraOff />Stop Camera</button>}
            {!camera && showMediaElement && (
              <>
                <span className="filename">{video ? videoName : imageName}</span>
                {video && <button onClick={onToggleVideoPlay}>{playing ? <><Pause />Pause</> : <><Play />Play</>}</button>}
                <button onClick={() => fileInput.current?.click()}><Upload />Replace</button>
                <button onClick={video ? onClearVideo : onClearImage}>Clear</button>
              </>
            )}
          </div>
        </section>
      </div>
      {/* Image Test Itemized Detection Table & Bin Routing Summary */}
      {mode === 'image' && imageUrl && !mediaError && (
        <section className="panel results">
          <div className="panel-heading">
            <div>
              <h2>
                Image detections
              </h2>
              <p>
                {imageDetections.length}{' '}
                {imageDetections.length === 1 ? 'object detected' : 'objects detected'}
              </p>
            </div>

            <div>
              {BIN_ORDER.map((binId) => {
                const count = imageBinCounts[binId];
                if (count === 0) return null;
                const meta = bins[binId];
                return (
                  <span key={binId} className={meta.tone}>
                    <span>{meta.destination} </span>
                    <span>×{count}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {imageDetections.length === 0 ? (
            <div>
              No items above the current confidence thresholds.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Class</th>
                    <th>Conf<span className="max-[650px]:hidden">idence</span><span className="min-[651px]:hidden">.</span></th>
                    <th>BBox (px)</th>
                    <th>Target Bin</th>
                  </tr>
                </thead>
                <tbody>
                  {imageDetections.map((det, idx) => {
                    const meta = bins[det.bin];
                    return (
                      <tr key={`${det.className}-${idx}`}>
                        <td>{idx + 1}</td>
                        <td>
                          {CLASS_DISPLAY_NAMES[det.className]}
                        </td>
                        <td>{(det.score * 100).toFixed(1)}%</td>
                        <td>
                          [{det.bbox.map((v) => Math.round(v)).join(', ')}]
                        </td>
                        <td>
                          <span>
                            {meta.destination}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
