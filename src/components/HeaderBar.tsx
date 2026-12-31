import { sprout } from './PixelArt';
import { CircleCheck, CircleAlert, RotateCcw } from 'lucide-react';
import type { InferenceBackend } from '../lib/detector';

export type InputMode = 'camera' | 'video' | 'image';
export type ModelStatus = 'loading' | 'ready' | 'error';

interface HeaderBarProps {
  modelStatus: ModelStatus;
  loadProgress: number;
  backend: InferenceBackend | null;
  modelError: string | null;
  inferenceMs: number | null;
  fps: number;
  onResetSession: () => void;
}

export function HeaderBar({
  modelStatus,
  loadProgress,
  backend,
  modelError,
  inferenceMs,
  fps,
  onResetSession,
}: HeaderBarProps) {
  const overBudget = inferenceMs !== null && inferenceMs > 33.3;

  return (
    <header>
      <div className="topbar">
        <h1>{sprout}<span>Green<em>Sort</em></span></h1>
        <span className="descriptor">AI Waste Segregation</span>
        <div className="system">
          <span role="status" data-state={modelStatus}>
            {modelStatus === 'loading' && <>Loading model {loadProgress}%</>}
            {modelStatus === 'ready' && <><CircleCheck /> Model ready</>}
            {modelStatus === 'error' && <><CircleAlert /> Model unavailable</>}
          </span>
          <span>YOLO26s{backend && ' · ' + backend}</span>
          {inferenceMs !== null && (
            <span className={overBudget ? 'slow' : ''} title="Inference time · 33.3 ms frame budget">
              {inferenceMs.toFixed(1)} ms{fps > 0 && ' · ' + fps + ' FPS'}
            </span>
          )}
        </div>
        <button onClick={onResetSession}><RotateCcw />Reset Session</button>
      </div>
      {modelError && <p className="error" role="alert">{modelError}</p>}
    </header>
  );
}
