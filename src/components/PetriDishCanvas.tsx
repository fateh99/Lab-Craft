import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveTool,
  CultureMediumId,
  QuadrantNumber,
  RenderedColony,
  ScorchMark,
  StreakStroke,
  StrokePoint,
} from '../types/lab';
import { getMediumSpec } from '../data/missions';
import { getQuadrantFromPoint, isInsideDish } from '../engine/streakEngine';
import { useI18n } from '../i18n/I18nContext';

interface PetriDishCanvasProps {
  mode: 'streak' | 'inspect';
  mediumId: CultureMediumId;
  strokes: StreakStroke[];
  colonies?: RenderedColony[];
  scorchMarks?: ScorchMark[];
  liveExternalPoints?: StrokePoint[];
  showGuides?: boolean;
  activeTool?: ActiveTool;
  interactiveDisabled?: boolean;
  zoomed?: boolean;
  showSpeciesCallouts?: boolean;
  activeQuadrantHint?: QuadrantNumber;
  onCompleteStroke?: (points: StrokePoint[], primaryQuadrant: QuadrantNumber) => void;
  onHotTouchAttempt?: (clientX: number, clientY: number) => void;
  onBlockedTouchAttempt?: () => void;
  loopIsTooHot?: boolean;
  externalCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  className?: string;
}

export function PetriDishCanvas({
  mode,
  mediumId,
  strokes,
  colonies = [],
  scorchMarks = [],
  liveExternalPoints = [],
  showGuides = true,
  activeTool = 'loop',
  interactiveDisabled = false,
  zoomed = false,
  showSpeciesCallouts = false,
  activeQuadrantHint = 1,
  onCompleteStroke,
  onHotTouchAttempt,
  onBlockedTouchAttempt,
  loopIsTooHot = false,
  externalCanvasRef,
  className = '',
}: PetriDishCanvasProps) {
  const { t } = useI18n();
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = externalCanvasRef ?? internalCanvasRef;
  const currentPointsRef = useRef<StrokePoint[]>([]);
  const isDrawingRef = useRef(false);
  const [livePoints, setLivePoints] = useState<StrokePoint[]>([]);

  const medium = getMediumSpec(mediumId);

  // Draw Petri dish, agar, guides, streaks, and grown colonies
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 460;
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const outerRadius = size * 0.46;
    const agarRadius = size * 0.425;

    // Optional inspection zoom focusing subtly into Q4 / center
    if (mode === 'inspect' && zoomed) {
      ctx.translate(cx * 0.25, -cy * 0.25);
      ctx.scale(1.42, 1.42);
      ctx.translate(-cx * 0.15, -cy * 0.15);
    }

    // 1. Soft bench drop shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy + 8, outerRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.fill();
    ctx.restore();

    // 2. Clear polystyrene Petri rim
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    // Inner plastic lip
    ctx.beginPath();
    ctx.arc(cx, cy, agarRadius + 5, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.stroke();

    // 3. Agar surface fill with realistic translucent radial gradient
    const agarGrad = ctx.createRadialGradient(
      cx - agarRadius * 0.28,
      cy - agarRadius * 0.28,
      agarRadius * 0.08,
      cx,
      cy,
      agarRadius
    );
    agarGrad.addColorStop(0, medium.agarHighlight);
    agarGrad.addColorStop(0.65, medium.agarColor);
    agarGrad.addColorStop(1, medium.agarRimColor);

    ctx.beginPath();
    ctx.arc(cx, cy, agarRadius, 0, Math.PI * 2);
    ctx.fillStyle = agarGrad;
    ctx.fill();

    // Clip interior content to agar surface
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, agarRadius - 1, 0, Math.PI * 2);
    ctx.clip();

    // 4. Quadrant guide overlay (when enabled in streak mode)
    if (mode === 'streak' && showGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);

      // Horizontal & vertical crosshairs
      ctx.beginPath();
      ctx.moveTo(cx - agarRadius, cy);
      ctx.lineTo(cx + agarRadius, cy);
      ctx.moveTo(cx, cy - agarRadius);
      ctx.lineTo(cx, cy + agarRadius);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle highlight on current suggested quadrant
      const highlightCoords: Record<QuadrantNumber, [number, number]> = {
        1: [cx - agarRadius, cy - agarRadius],
        2: [cx, cy - agarRadius],
        3: [cx, cy],
        4: [cx - agarRadius, cy],
      };
      const [hx, hy] = highlightCoords[activeQuadrantHint];
      ctx.fillStyle = 'rgba(14, 165, 233, 0.08)';
      ctx.fillRect(hx, hy, agarRadius, agarRadius);

      // Quadrant labels Q1..Q4
      const qPositions: Array<{ q: QuadrantNumber; x: number; y: number }> = [
        { q: 1, x: cx - agarRadius * 0.56, y: cy - agarRadius * 0.58 },
        { q: 2, x: cx + agarRadius * 0.56, y: cy - agarRadius * 0.58 },
        { q: 3, x: cx + agarRadius * 0.56, y: cy + agarRadius * 0.62 },
        { q: 4, x: cx - agarRadius * 0.56, y: cy + agarRadius * 0.62 },
      ];

      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      qPositions.forEach(({ q, x, y }) => {
        const isCurrent = q === activeQuadrantHint;
        ctx.fillStyle = isCurrent
          ? 'rgba(2, 132, 199, 0.92)'
          : 'rgba(15, 23, 42, 0.42)';
        ctx.fillText(`Q${q}`, x, y);
      });

      // Subtle directional drag hints in current quadrant
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (activeQuadrantHint === 1) {
        ctx.moveTo(cx - 125, cy - 30);
        ctx.lineTo(cx - 25, cy - 120);
        ctx.lineTo(cx - 105, cy - 85);
        ctx.lineTo(cx - 20, cy - 60);
      } else if (activeQuadrantHint === 2) {
        ctx.moveTo(cx - 12, cy - 85);
        ctx.lineTo(cx + 125, cy - 85);
        ctx.lineTo(cx + 20, cy - 45);
        ctx.lineTo(cx + 120, cy - 25);
      } else if (activeQuadrantHint === 3) {
        ctx.moveTo(cx + 85, cy - 12);
        ctx.lineTo(cx + 85, cy + 125);
        ctx.lineTo(cx + 45, cy + 25);
        ctx.lineTo(cx + 25, cy + 120);
      } else {
        ctx.moveTo(cx + 12, cy + 80);
        ctx.lineTo(cx - 118, cy + 80);
        ctx.lineTo(cx - 25, cy + 40);
        ctx.lineTo(cx - 105, cy + 22);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 5. Render biochemical halos FIRST (underneath colonies) in inspect mode
    if (mode === 'inspect' && colonies.length > 0) {
      colonies.forEach((col) => {
        if (!col.appearance.haloColor) return;
        const px = cx + col.x * agarRadius;
        const py = cy + col.y * agarRadius;
        const haloR = col.radius * agarRadius * (col.appearance.haloRadiusFactor ?? 2.4);
        const haloGrad = ctx.createRadialGradient(px, py, haloR * 0.15, px, py, haloR);
        haloGrad.addColorStop(0, col.appearance.haloColor);
        haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(px, py, haloR, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // 6. Render drawn streak tracks (glossy subtle indentations on agar)
    const activeLivePoints =
      liveExternalPoints.length > 1 ? liveExternalPoints : livePoints;
    const allStrokes: Array<{
      points: StrokePoint[];
      gouged: boolean;
      tool: ActiveTool;
    }> = [
      ...strokes.map((s) => ({
        points: s.points,
        gouged: s.gouged,
        tool: s.tool,
      })),
      ...(activeLivePoints.length > 1
        ? [{ points: activeLivePoints, gouged: false, tool: activeTool }]
        : []),
    ];

    allStrokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.points.forEach((pt, idx) => {
        const px = cx + pt.x * agarRadius;
        const py = cy + pt.y * agarRadius;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });

      if (stroke.gouged) {
        ctx.strokeStyle = 'rgba(153, 27, 27, 0.35)';
        ctx.lineWidth = 4.5;
        ctx.stroke();
      } else {
        ctx.strokeStyle =
          mode === 'inspect'
            ? 'rgba(255, 255, 255, 0.14)'
            : stroke.tool === 'swab'
              ? 'rgba(255, 255, 255, 0.48)'
              : 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = stroke.tool === 'swab' ? 9 : 3.2;
        ctx.stroke();
      }
      ctx.restore();
    });

    // 6b. Render melted agar scorch marks caused by Red-Hot loop contact
    if (scorchMarks.length > 0) {
      scorchMarks.forEach((mark) => {
        const px = cx + mark.x * agarRadius;
        const py = cy + mark.y * agarRadius;
        const sr = Math.max(7, mark.radius * agarRadius);
        ctx.save();
        const grad = ctx.createRadialGradient(px, py, sr * 0.15, px, py, sr);
        grad.addColorStop(0, 'rgba(69, 26, 3, 0.58)');
        grad.addColorStop(0.55, 'rgba(146, 64, 14, 0.34)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, sr, 0, Math.PI * 2);
        ctx.fill();

        // Melted rim ring
        ctx.beginPath();
        ctx.arc(px, py, sr * 0.52, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      });
    }

    // 7. Render grown procedural colonies DIRECTLY along the player's strokes
    if (mode === 'inspect' && colonies.length > 0) {
      colonies.forEach((col, colIdx) => {
        const px = cx + col.x * agarRadius;
        const py = cy + col.y * agarRadius;
        const r = Math.max(2.2, col.radius * agarRadius);
        const morph = col.appearance.morphology ?? 'bacterial';

        ctx.save();
        ctx.globalAlpha = col.opacity;

        if (morph === 'mold-fuzzy') {
          // Cottony outer white aerial mycelium halo
          const outerR = r * 1.48;
          const fuzzGrad = ctx.createRadialGradient(
            px,
            py,
            r * 0.35,
            px,
            py,
            outerR
          );
          fuzzGrad.addColorStop(0, 'rgba(248, 250, 252, 0.94)');
          fuzzGrad.addColorStop(0.65, 'rgba(241, 245, 249, 0.72)');
          fuzzGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = fuzzGrad;
          ctx.beginPath();
          ctx.arc(px, py, outerR, 0, Math.PI * 2);
          ctx.fill();

          // Radiating hyphal filaments around the colony margin
          const rayCount = 14;
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
          ctx.lineWidth = Math.max(0.8, r * 0.14);
          ctx.lineCap = 'round';
          for (let ray = 0; ray < rayCount; ray++) {
            const angle =
              (ray / rayCount) * Math.PI * 2 + ((colIdx * 17) % 10) * 0.06;
            const lenFactor = ray % 2 === 0 ? 1.42 : 1.24;
            ctx.beginPath();
            ctx.moveTo(
              px + Math.cos(angle) * r * 0.45,
              py + Math.sin(angle) * r * 0.45
            );
            ctx.lineTo(
              px + Math.cos(angle) * r * lenFactor,
              py + Math.sin(angle) * r * lenFactor
            );
            ctx.stroke();
          }

          // Velvety pigmented spore center (sage/olive green)
          const coreGrad = ctx.createRadialGradient(
            px - r * 0.15,
            py - r * 0.15,
            r * 0.08,
            px,
            py,
            r * 0.85
          );
          coreGrad.addColorStop(0, col.appearance.fillColor);
          coreGrad.addColorStop(0.75, col.appearance.strokeColor);
          coreGrad.addColorStop(1, 'rgba(248, 250, 252, 0.3)');
          ctx.fillStyle = coreGrad;
          ctx.beginPath();
          ctx.arc(px, py, r * 0.82, 0, Math.PI * 2);
          ctx.fill();
        } else if (morph === 'yeast-creamy') {
          // Soft shadow
          ctx.beginPath();
          ctx.arc(px + 0.9, py + 1.2, r * 1.05, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
          ctx.fill();

          // Plump opaque creamy-white yeast dome
          const domeGrad = ctx.createRadialGradient(
            px - r * 0.25,
            py - r * 0.25,
            r * 0.1,
            px,
            py,
            r * 1.05
          );
          domeGrad.addColorStop(0, '#FFFFFF');
          domeGrad.addColorStop(0.6, col.appearance.fillColor);
          domeGrad.addColorStop(1, col.appearance.strokeColor);
          ctx.fillStyle = domeGrad;
          ctx.beginPath();
          ctx.arc(px, py, r * 1.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = col.appearance.strokeColor;
          ctx.stroke();
        } else {
          // Subtle soft shadow under bacterial colony dome
          ctx.beginPath();
          ctx.arc(px + 0.8, py + 1.1, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
          ctx.fill();

          // Colony body
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = col.appearance.fillColor;
          ctx.fill();
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = col.appearance.strokeColor;
          ctx.stroke();

          // Optional jet-black H2S / FeS central precipitate (Salmonella on XLD)
          if (col.appearance.coreColor) {
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.3, r * 0.46), 0, Math.PI * 2);
            ctx.fillStyle = col.appearance.coreColor;
            ctx.fill();
          }

          // Glossy wet dome specular highlight
          ctx.beginPath();
          ctx.arc(
            px - r * 0.28,
            py - r * 0.28,
            Math.max(0.9, r * 0.3),
            0,
            Math.PI * 2
          );
          ctx.fillStyle = col.appearance.highlightColor;
          ctx.globalAlpha = 0.78;
          ctx.fill();
        }

        // Optional isolated-colony marker ring when inspection callouts toggled on
        if (showSpeciesCallouts && col.isolated && col.quadrant >= 3) {
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(
            px,
            py,
            morph === 'mold-fuzzy' ? r * 1.48 + 4 : r + 4.5,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = '#0EA5E9';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([3, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      });
    }

    // 8. Glassy specular arc reflection over Petri lid
    ctx.beginPath();
    ctx.arc(cx, cy, agarRadius - 10, Math.PI * 1.12, Math.PI * 1.42);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore(); // End agar clip
    ctx.restore(); // End DPR & zoom transform
  }, [
    medium,
    strokes,
    livePoints,
    liveExternalPoints,
    scorchMarks,
    colonies,
    mode,
    showGuides,
    activeTool,
    zoomed,
    showSpeciesCallouts,
    activeQuadrantHint,
  ]);

  const activePointerIdRef = useRef<number | null>(null);

  const toNormalizedPoint = (
    clientX: number,
    clientY: number
  ): StrokePoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scaleX = 460 / rect.width;
    const scaleY = 460 / rect.height;
    const xPx = (clientX - rect.left) * scaleX;
    const yPx = (clientY - rect.top) * scaleY;

    const cx = 230;
    const cy = 230;
    const agarRadius = 460 * 0.425;
    const nx = (xPx - cx) / agarRadius;
    const ny = (yPx - cy) / agarRadius;

    if (!isInsideDish(nx, ny, 0.93)) return null;
    return { x: nx, y: ny, t: performance.now() };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'streak') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (interactiveDisabled) {
      onBlockedTouchAttempt?.();
      return;
    }

    if (loopIsTooHot && activeTool === 'loop') {
      e.preventDefault();
      e.stopPropagation();
      onHotTouchAttempt?.(e.clientX, e.clientY);
      return;
    }

    const pt = toNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;

    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
    activePointerIdRef.current = e.pointerId;
    isDrawingRef.current = true;
    currentPointsRef.current = [pt];
    setLivePoints([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      !isDrawingRef.current ||
      mode !== 'streak' ||
      interactiveDisabled ||
      (activePointerIdRef.current !== null &&
        e.pointerId !== activePointerIdRef.current)
    ) {
      return;
    }
    const pt = toNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;

    const prev = currentPointsRef.current[currentPointsRef.current.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.014) {
      return;
    }
    currentPointsRef.current.push(pt);
    setLivePoints([...currentPointsRef.current]);
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if pointer already released
    }
    activePointerIdRef.current = null;

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const pts = currentPointsRef.current;
    currentPointsRef.current = [];
    setLivePoints([]);

    if (pts.length >= 2 && onCompleteStroke) {
      // Determine dominant quadrant of the stroke
      const counts: Record<QuadrantNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
      pts.forEach((p) => {
        counts[getQuadrantFromPoint(p.x, p.y)] += 1;
      });
      let bestQ: QuadrantNumber = 1;
      let bestCount = -1;
      ([1, 2, 3, 4] as QuadrantNumber[]).forEach((q) => {
        if (counts[q] > bestCount) {
          bestCount = counts[q];
          bestQ = q;
        }
      });
      onCompleteStroke(pts, bestQ);
    }
  };

  return (
    <div
      className={`relative shrink-0 w-full h-full aspect-square select-none touch-none ${className}`}
      style={{
        width: '100%',
        height: '100%',
        touchAction: 'none',
        backfaceVisibility: 'visible',
        WebkitBackfaceVisibility: 'visible',
      }}
    >
      <canvas
        ref={canvasRef}
        data-testid={mode === 'streak' ? 'petri-streak-canvas' : 'petri-inspect-canvas'}
        aria-label={
          mode === 'streak'
            ? t('workbench.canvasStreakAria')
            : t('workbench.canvasInspectAria')
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none',
          backfaceVisibility: 'visible',
          WebkitBackfaceVisibility: 'visible',
        }}
        className={`block w-full h-full touch-none select-none rounded-full ${
          mode === 'streak' && !interactiveDisabled
            ? 'cursor-crosshair'
            : 'cursor-default'
        }`}
      />
    </div>
  );
}
