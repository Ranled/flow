import { useRef, useState, type PointerEvent } from 'react';
import { Check, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  renderCroppedGoalPhoto,
  type GoalPhotoFitMode,
} from '../../../core/imageUtils';
import styles from './GoalPhotoCropper.module.css';

export interface GoalPhotoCropperProps {
  sourceDataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function GoalPhotoCropper({
  sourceDataUrl,
  naturalWidth,
  naturalHeight,
  onCancel,
  onConfirm,
}: GoalPhotoCropperProps) {
  // Default to 'contain' (Fit full) so A4 / tall / wide uploads show 100% cleanly without unwanted cropping
  const [fitMode, setFitMode] = useState<GoalPhotoFitMode>('contain');
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [dragging, setDragging] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{
    x: number;
    y: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  const baseScale =
    fitMode === 'contain'
      ? Math.min(1 / naturalWidth, 1 / naturalHeight)
      : Math.max(1 / naturalWidth, 1 / naturalHeight);

  const widthFrac = naturalWidth * baseScale * zoom;
  const heightFrac = naturalHeight * baseScale * zoom;

  // Dynamic pan bounds so the image can be freely framed while never losing sight of it
  const maxPanX = Math.max(0.18, (widthFrac - 1) / 2 + 0.08);
  const maxPanY = Math.max(0.18, (heightFrac - 1) / 2 + 0.08);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    const stage = stageRef.current;
    if (!start || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dx = (e.clientX - start.x) / rect.width;
    const dy = (e.clientY - start.y) / rect.height;
    setOffsetX(clamp(start.startOffsetX + dx, -maxPanX, maxPanX));
    setOffsetY(clamp(start.startOffsetY + dy, -maxPanY, maxPanY));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleModeSwitch = (nextMode: GoalPhotoFitMode) => {
    setFitMode(nextMode);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleReset = () => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleApply = async () => {
    setSaving(true);
    try {
      const rendered = await renderCroppedGoalPhoto(sourceDataUrl, {
        fitMode,
        zoom,
        offsetX,
        offsetY,
        outputSize: 800,
      });
      onConfirm(rendered);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.cropperWrap}>
      <div className={styles.cropperHeader}>
        <span className={styles.cropperTitle}>Adjust &amp; frame your photo</span>
        <span className={styles.cropperHint}>Drag to move · exact card preview</span>
      </div>

      <div className={styles.modeRow} role="group" aria-label="Photo fit mode">
        <button
          type="button"
          className={`${styles.modeBtn} ${fitMode === 'contain' ? styles.modeBtnActive : ''}`}
          aria-pressed={fitMode === 'contain'}
          onClick={() => handleModeSwitch('contain')}
        >
          <Minimize2 size={12} strokeWidth={1.8} aria-hidden="true" />
          <span>Fit full image</span>
        </button>
        <button
          type="button"
          className={`${styles.modeBtn} ${fitMode === 'cover' ? styles.modeBtnActive : ''}`}
          aria-pressed={fitMode === 'cover'}
          onClick={() => handleModeSwitch('cover')}
        >
          <Maximize2 size={12} strokeWidth={1.8} aria-hidden="true" />
          <span>Fill &amp; crop</span>
        </button>
      </div>

      <div className={styles.stageOuter}>
        <div className={styles.stageRing}>
          <div
            ref={stageRef}
            className={`${styles.stageBox} ${dragging ? styles.stageBoxDragging : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            role="application"
            aria-label="Drag to reposition your dream item photo"
          >
            <img src={sourceDataUrl} alt="" className={styles.bgBlurImg} draggable={false} />
            <div className={styles.bgVeil} aria-hidden="true" />
            <img
              src={sourceDataUrl}
              alt="Crop preview"
              className={styles.fgImg}
              style={{
                width: `${(widthFrac * 100).toFixed(2)}%`,
                height: `${(heightFrac * 100).toFixed(2)}%`,
                left: `${(50 + offsetX * 100).toFixed(2)}%`,
                top: `${(50 + offsetY * 100).toFixed(2)}%`,
              }}
              draggable={false}
            />
            <div className={styles.gridOverlay} aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className={styles.zoomRow}>
        <ZoomOut size={14} strokeWidth={1.7} className={styles.zoomIcon} aria-hidden="true" />
        <input
          type="range"
          min="1"
          max="2.5"
          step="0.05"
          value={zoom}
          onChange={(e) => setZoom(parseFloat(e.target.value))}
          className={styles.zoomSlider}
          aria-label="Zoom photo"
        />
        <ZoomIn size={14} strokeWidth={1.7} className={styles.zoomIcon} aria-hidden="true" />
        <span className={styles.zoomReadout}>{zoom.toFixed(1)}x</span>
      </div>

      <div className={styles.cropperActions}>
        <button type="button" className={styles.resetBtn} onClick={handleReset}>
          <RotateCcw size={12} strokeWidth={1.7} aria-hidden="true" />
          <span>Reset</span>
        </button>
        <div className={styles.actionRight}>
          <button type="button" className={styles.cancelBtn} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={styles.applyBtn}
            onClick={handleApply}
            disabled={saving}
          >
            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>{saving ? 'Applying…' : 'Use photo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
