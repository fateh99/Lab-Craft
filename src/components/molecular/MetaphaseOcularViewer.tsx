import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Crosshair, Droplet, Eye, Sun } from 'lucide-react';
import { CHROMOSOME_SPECS, type ChromosomeKind } from '../../data/molecularCases';
import type { MetaphaseQualityReport } from '../../engine/clinicalKaryotypingEngine';
import {
  OBJECTIVE_FOCAL_PLANES,
  computeFocusSharpnessPct,
  computeIlluminationStatus,
  computeOpticalBlurPx,
  createInitialMicroscopeState,
  type MicroscopeState,
  type ObjectivePower,
} from '../../engine/microscopeEngine';
import type { LabMode } from '../../types/labDiagnostics';
import { labAudio } from '../../utils/audio';

const LazyMicroscope3DCanvas = lazy(() =>
  import('../microscope/Microscope3DCanvas').then((m) => ({
    default: m.Microscope3DCanvas,
  }))
);

export interface MetaphaseOcularViewerProps {
  quality: MetaphaseQualityReport;
  caseId: string;
  /** Patient accession / specimen ID shown on the frosted 3D slide (e.g. LC-20892) */
  specimenId: string;
  mode: LabMode;
  isAr: boolean;
  oilApplied: boolean;
  focusPct: number;
  onOilChange: (applied: boolean) => void;
  onFocusPctChange: (pct: number) => void;
}

const KARYO_OBJECTIVES: readonly ObjectivePower[] = [10, 40, 100];

const SPREAD_COORDS: ReadonlyArray<{
  cx: number;
  cy: number;
  rot: number;
  kindFor: (caseId: string) => ChromosomeKind;
  isHighlight?: (caseId: string) => 'der9' | 'der22' | 'extra21' | null;
}> = [
  { cx: -50, cy: -42, rot: 22, kindFor: () => '1' },
  { cx: 28, cy: -52, rot: -48, kindFor: () => '2' },
  { cx: -74, cy: 18, rot: 74, kindFor: () => '3' },
  { cx: 64, cy: -6, rot: 128, kindFor: () => '4' },
  {
    cx: -16,
    cy: 8,
    rot: -15,
    kindFor: (id) => (id === 'cml-hbsag' ? 'der9' : '9'),
    isHighlight: (id) => (id === 'cml-hbsag' ? 'der9' : null),
  },
  { cx: 34, cy: 52, rot: 55, kindFor: () => '11' },
  { cx: -52, cy: 60, rot: -72, kindFor: () => '13' },
  { cx: 6, cy: -74, rot: 110, kindFor: () => '16' },
  { cx: -12, cy: 76, rot: 18, kindFor: () => '21' },
  {
    cx: 68,
    cy: 36,
    rot: -32,
    kindFor: (id) => (id === 'cml-hbsag' ? 'der22' : '22'),
    isHighlight: (id) => (id === 'cml-hbsag' ? 'der22' : null),
  },
  { cx: -76, cy: -28, rot: 145, kindFor: () => 'X' },
  {
    cx: 14,
    cy: -14,
    rot: -115,
    kindFor: (id) => (id === 'down-tsh' ? '21' : 'Y'),
    isHighlight: (id) => (id === 'down-tsh' ? 'extra21' : null),
  },
];

// Nearby satellite spreads visible when scanning at 10× / 40×
const LOW_POWER_SPREADS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: -165, y: -95, r: 22 },
  { x: 158, y: -118, r: 20 },
  { x: -142, y: 122, r: 21 },
  { x: 170, y: 92, r: 23 },
];

const INTERPHASE_NUCLEI: ReadonlyArray<{ x: number; y: number; r: number }> = [
  { x: -118, y: -56, r: 10 },
  { x: -182, y: 24, r: 11 },
  { x: 115, y: -74, r: 9.5 },
  { x: 132, y: 48, r: 10.5 },
  { x: -84, y: 118, r: 10 },
  { x: 54, y: -124, r: 9.5 },
  { x: -24, y: -138, r: 11 },
  { x: 86, y: 130, r: 9 },
  { x: -206, y: -14, r: 9.5 },
  { x: 205, y: -22, r: 10 },
];

function drawRoundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSisterChromatid(
  ctx: CanvasRenderingContext2D,
  topY: number,
  cenY: number,
  botY: number,
  halfSpan: number,
  armW: number,
  side: -1 | 1
) {
  const s = side;
  ctx.moveTo(s * halfSpan, topY);
  ctx.bezierCurveTo(
    s * (halfSpan + armW * 0.54),
    topY + 2,
    s * (halfSpan + armW * 0.54),
    cenY - 3,
    s * 1.1,
    cenY
  );
  ctx.bezierCurveTo(
    s * (halfSpan + armW * 0.54),
    cenY + 3,
    s * (halfSpan + armW * 0.54),
    botY - 2,
    s * halfSpan,
    botY
  );
  ctx.bezierCurveTo(
    s * (halfSpan - armW * 0.42),
    botY - 2,
    s * 0.5,
    cenY + 2,
    s * 0.4,
    cenY
  );
  ctx.bezierCurveTo(
    s * 0.5,
    cenY - 2,
    s * (halfSpan - armW * 0.42),
    topY + 2,
    s * halfSpan,
    topY
  );
  ctx.closePath();
}

function drawCanvasChromosome(
  ctx: CanvasRenderingContext2D,
  kind: ChromosomeKind,
  scale: number,
  ghosted: boolean,
  highlight: 'der9' | 'der22' | 'extra21' | null,
  showTrainingCallout: boolean
) {
  const spec = CHROMOSOME_SPECS[kind];
  const h = spec.heightPx;
  const halfH = h / 2;
  const cenY = -halfH + h * spec.centromereRatio;
  const armW = h >= 50 ? 6.4 : h >= 36 ? 5.8 : 5.3;
  const halfSpan = armW * 0.62;
  const topY = -halfH;
  const botY = halfH;

  ctx.save();
  ctx.scale(scale, scale);

  // Acrocentric satellites on 13, 14, 15, 21, 22, der22 (NOT Y)
  if (spec.satellites && !ghosted) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-halfSpan * 0.85, topY);
    ctx.lineTo(-halfSpan * 0.95, topY - 3.6);
    ctx.moveTo(halfSpan * 0.85, topY);
    ctx.lineTo(halfSpan * 0.95, topY - 3.6);
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-halfSpan * 0.95, topY - 4.8, 1.5, 0, Math.PI * 2);
    ctx.arc(halfSpan * 0.95, topY - 4.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sister chromatid silhouette
  ctx.beginPath();
  drawSisterChromatid(ctx, topY, cenY, botY, halfSpan, armW, -1);
  drawSisterChromatid(ctx, topY, cenY, botY, halfSpan, armW, 1);

  ctx.fillStyle = ghosted ? '#E2E8F0' : '#F4F1EA';
  ctx.fill();
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = ghosted ? '#CBD5E1' : '#334155';
  ctx.stroke();

  // Clipped G-bands & optional der(9) distal 22q graft
  if (!ghosted) {
    ctx.save();
    ctx.beginPath();
    drawSisterChromatid(ctx, topY, cenY, botY, halfSpan, armW, -1);
    drawSisterChromatid(ctx, topY, cenY, botY, halfSpan, armW, 1);
    ctx.clip();

    for (const b of spec.bands) {
      const bandTop = topY + b.start * h;
      const bandH = Math.max(1.8, (b.end - b.start) * h);
      const shade =
        b.density >= 0.88 ? '#1E293B' : b.density >= 0.72 ? '#334155' : '#64748B';
      ctx.globalAlpha = Math.min(0.95, b.density);
      ctx.fillStyle = shade;
      ctx.fillRect(-16, bandTop, 32, bandH);
    }

    if (spec.distalGraft) {
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = spec.distalGraft.color;
      ctx.fillRect(
        -16,
        topY + spec.distalGraft.start * h,
        32,
        (spec.distalGraft.end - spec.distalGraft.start) * h
      );
    }
    ctx.restore();
  }

  // Centromere constriction line & dot
  ctx.strokeStyle = ghosted ? '#94A3B8' : 'rgba(15, 23, 42, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-armW * 0.9, cenY);
  ctx.lineTo(armW * 0.9, cenY);
  ctx.stroke();

  ctx.fillStyle = ghosted ? '#CBD5E1' : '#0F172A';
  ctx.beginPath();
  ctx.arc(0, cenY, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // STRICT Training-ONLY diagnostic callout overlays (NEVER shown in Exam Mode!)
  if (showTrainingCallout && !ghosted && highlight === 'der9') {
    drawRoundedPath(
      ctx,
      -armW * 1.25,
      topY + 0.81 * h,
      armW * 2.5,
      Math.max(4.5, 0.17 * h),
      2.2
    );
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (showTrainingCallout && !ghosted && highlight === 'der22') {
    ctx.save();
    ctx.setLineDash([3, 2.5]);
    ctx.strokeStyle = '#E11D48';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, halfH + 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (showTrainingCallout && !ghosted && highlight === 'extra21') {
    ctx.save();
    ctx.setLineDash([3, 2.5]);
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, halfH + 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Interactive Cytogenetics Optical Microscope Viewer matching the Microbiology
 * OcularCanvas & lazy Three.js Microscope3DCanvas experience.
 *
 * Features:
 * - Instant 60fps circular HTML5 Canvas eyepiece (bezel, brightfield illumination,
 *   reticle, vignette, real optical blur + diffraction halo, oil refraction)
 * - Lazy-loaded real Three.js 3D Compound Microscope toggle (with frosted slide ID)
 * - Objective turret: 10× (wide slide scan), 40× (intermediate), 100× OIL (1000× OIL)
 * - Coarse & Fine focus dials, Condenser illumination slider, touch-drag X/Y pan
 * - Strict Exam integrity: zero diagnostic highlights/callouts when mode === 'exam'
 */
export const MetaphaseOcularViewer: React.FC<MetaphaseOcularViewerProps> = ({
  quality,
  caseId,
  specimenId,
  mode,
  isAr,
  oilApplied,
  focusPct,
  onOilChange,
  onFocusPctChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const [viewMode, setViewMode] = useState<'eyepiece' | '3d'>('eyepiece');
  const [objective, setObjective] = useState<ObjectivePower>(100);
  const [coarseFocus, setCoarseFocus] = useState<number>(() =>
    focusPct >= 80 ? OBJECTIVE_FOCAL_PLANES[100].coarseTarget : 46
  );
  const [fineFocus, setFineFocus] = useState<number>(() =>
    focusPct >= 80 ? OBJECTIVE_FOCAL_PLANES[100].fineTarget : 44
  );
  const [illuminationPct, setIlluminationPct] = useState<number>(66);
  const [stageX, setStageX] = useState<number>(0);
  const [stageY, setStageY] = useState<number>(0);

  // Build synthetic MicroscopeState so we reuse exact optical physics from microscopeEngine.ts
  const microscopeState: MicroscopeState = useMemo(() => {
    const base = createInitialMicroscopeState('ecoli', false);
    return {
      ...base,
      preCleanedOcular: true,
      preCleanedObjective: true,
      colonyPicked: true,
      stainApplied: 'gram',
      slideMounted: true,
      powerOn: true,
      illuminationPct,
      objective,
      visitedObjectives: [4, 10, 40, 100],
      coarseFocus,
      fineFocus,
      oilApplied,
      viewedSharpAt100x: oilApplied && focusPct >= 80,
      stageX,
      stageY,
    };
  }, [coarseFocus, fineFocus, focusPct, illuminationPct, objective, oilApplied, stageX, stageY]);

  const blurPx = computeOpticalBlurPx(microscopeState);
  const sharpnessPct = computeFocusSharpnessPct(microscopeState);
  const lightStatus = computeIlluminationStatus(illuminationPct, true);

  // Sync upward so Scene 2 cues / GhostDragCue know when view is focused
  useEffect(() => {
    if (objective === 100 && sharpnessPct !== focusPct) {
      onFocusPctChange(sharpnessPct);
    }
  }, [focusPct, objective, onFocusPctChange, sharpnessPct]);

  // If external bench oil drop was applied, gently nudge coarse/fine focus closer if untouched? No—keep learner control!
  const zoomFactor = objective === 10 ? 0.34 : objective === 40 ? 0.64 : 1.04;
  const totalMagLabel =
    objective === 10 ? '100×' : objective === 40 ? '400×' : '1000× OIL';
  const needsOilBlur = objective === 100 && !oilApplied;

  // Render circular optical field onto HTML5 Canvas
  useEffect(() => {
    if (viewMode !== 'eyepiece') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 340;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 4;

    // Circular ocular aperture clip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Brightfield radial condenser gradient matching OcularCanvas.tsx
    const normLight = Math.max(0.08, Math.min(1, illuminationPct / 100));
    const centerColor =
      lightStatus === 'overexposed'
        ? '#FFFFFF'
        : quality.status === 'faint-no-giemsa'
        ? '#F8FAFC'
        : '#FFFDF8';
    const edgeColor =
      lightStatus === 'overexposed'
        ? '#F8FAFC'
        : quality.status === 'clean'
        ? '#E2E8F0'
        : '#CBD5E1';

    const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, radius);
    bgGrad.addColorStop(0, centerColor);
    bgGrad.addColorStop(0.82, edgeColor);
    bgGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle glass slide grain / transmitted light field texture
    ctx.save();
    ctx.translate(cx + stageX * size * 0.42, cy + stageY * size * 0.42);
    ctx.scale(zoomFactor, zoomFactor);

    // Draw surrounding interphase nuclei & neighbor metaphase spreads on wider views (10× / 40×)
    if (objective !== 100) {
      ctx.save();
      for (const n of INTERPHASE_NUCLEI) {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.32)';
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sp of LOW_POWER_SPREADS) {
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + sp.x * 0.05;
          ctx.fillStyle = 'rgba(51, 65, 85, 0.42)';
          ctx.beginPath();
          ctx.ellipse(
            sp.x + Math.cos(ang) * (sp.r * 0.46),
            sp.y + Math.sin(ang) * (sp.r * 0.46),
            2.2,
            5.2,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Center target metaphase spread — scaled cleanly per quality status
    const showTrainingCallout = mode === 'training' && objective === 100;

    if (quality.status === 'no-metaphases-wrong-tube') {
      const pts: Array<[number, number]> = [
        [-52, -36],
        [36, -42],
        [-20, 26],
        [54, 30],
        [0, -6],
        [-58, 46],
      ];
      for (const [nx, ny] of pts) {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.8)';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(nx, ny, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (quality.status === 'tangled-no-colcemid-kcl') {
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
      ctx.lineWidth = 9.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34, -22);
      ctx.bezierCurveTo(-60, 12, 32, 52, 42, -16);
      ctx.bezierCurveTo(54, -56, -44, -48, -12, 18);
      ctx.bezierCurveTo(18, 62, -56, 32, 28, 6);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(51, 65, 85, 0.78)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-24, 18);
      ctx.bezierCurveTo(28, -32, 48, 36, -10, 36);
      ctx.stroke();
    } else {
      const isLowDrop = quality.status === 'overlapping-low-drop';
      const isGhost = quality.status === 'faint-no-giemsa';
      const coordMult = isLowDrop ? 0.36 : 1;
      const chrScale = isLowDrop ? 0.72 : 0.82;
      ctx.globalAlpha = isLowDrop ? 0.84 : isGhost ? 0.56 : 1;

      for (const item of SPREAD_COORDS) {
        const kind = item.kindFor(caseId);
        const hl = item.isHighlight ? item.isHighlight(caseId) : null;
        ctx.save();
        ctx.translate(item.cx * coordMult, item.cy * coordMult);
        ctx.rotate((item.rot * Math.PI) / 180);
        drawCanvasChromosome(
          ctx,
          kind,
          chrScale,
          isGhost,
          hl,
          showTrainingCallout && !isLowDrop
        );
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // Subtle crosshair focus beacon at 10× / 40× when spread is centered
    if (objective !== 100 && quality.validSpread) {
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.48)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    // Subtle optical diffraction halo when out of focus
    if (blurPx > 2.2) {
      const haloAlpha = Math.min(0.28, (blurPx - 2.2) * 0.025);
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 0.9);
      halo.addColorStop(0, `rgba(255, 255, 255, ${haloAlpha.toFixed(2)})`);
      halo.addColorStop(0.55, `rgba(148, 163, 184, ${(haloAlpha * 0.6).toFixed(2)})`);
      halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);
    }

    // Illumination dimness or white washout overlay matching OcularCanvas.tsx
    if (normLight < 0.45) {
      const darkAlpha = Math.min(0.86, (0.45 - normLight) * 2.1);
      ctx.fillStyle = `rgba(2, 6, 23, ${darkAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, size, size);
    } else if (normLight > 0.84) {
      const washAlpha = Math.min(0.72, (normLight - 0.84) * 4.2);
      ctx.fillStyle = `rgba(255, 255, 255, ${washAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, size, size);
    }

    // Delicate hairline crosshair reticle & bottom micrometer ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(18, cy);
    ctx.lineTo(size - 18, cy);
    ctx.moveTo(cx, 18);
    ctx.lineTo(cx, size - 18);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small center target ring
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.stroke();

    // Bottom micrometer scale bar
    const tickY = size - 32;
    ctx.beginPath();
    ctx.moveTo(cx - 32, tickY);
    ctx.lineTo(cx + 32, tickY);
    for (let t = -32; t <= 32; t += 16) {
      ctx.moveTo(cx + t, tickY - 3.5);
      ctx.lineTo(cx + t, tickY + 3.5);
    }
    ctx.stroke();
    ctx.restore();

    // Optical barrel inner vignette shadow
    const vignette = ctx.createRadialGradient(
      cx,
      cy,
      radius * 0.78,
      cx,
      cy,
      radius
    );
    vignette.addColorStop(0, 'rgba(2, 6, 23, 0)');
    vignette.addColorStop(1, 'rgba(2, 6, 23, 0.56)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();
  }, [
    blurPx,
    caseId,
    illuminationPct,
    lightStatus,
    mode,
    objective,
    quality.status,
    quality.validSpread,
    stageX,
    stageY,
    viewMode,
    zoomFactor,
  ]);

  const handleSelectObjective = (power: ObjectivePower) => {
    labAudio.playClick();
    setObjective(power);
  };

  const handleApplyOil = () => {
    if (oilApplied) return;
    labAudio.playSuccess();
    onOilChange(true);
    // Bring fine/coarse focus gently into a crisp range if learner was close
    const plane = OBJECTIVE_FOCAL_PLANES[100];
    if (Math.abs(coarseFocus - plane.coarseTarget) > 22) {
      setCoarseFocus(plane.coarseTarget);
    }
    if (Math.abs(fineFocus - plane.fineTarget) > 22) {
      setFineFocus(plane.fineTarget);
    }
  };

  return (
    <div
      data-testid="metaphase-microscope"
      className="flex-1 min-h-0 w-full flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-md overflow-hidden"
    >
      {/* Top Bar: Magnification Pill (outside bezel rim!) + 3D/Eyepiece Toggle + Objective Turret */}
      <div className="shrink-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-slate-950/90 border-b border-slate-800">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            dir="ltr"
            className="inline-block [unicode-bidi:isolate] px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-300 text-[12.5px] font-extrabold leading-tight whitespace-nowrap"
          >
            {totalMagLabel}
          </span>
          <span className="text-[12px] font-semibold text-slate-300 truncate">
            <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-mono">
              {specimenId}
            </span>
          </span>
        </div>

        {/* 3D Bench <-> Eyepiece Toggle matching Microbiology */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="karyo-scope-3d-toggle"
            onClick={() => {
              labAudio.playClick();
              setViewMode((v) => (v === 'eyepiece' ? '3d' : 'eyepiece'));
            }}
            className="h-7 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {viewMode === 'eyepiece' ? (
              <>
                <Box className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">3D</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{isAr ? 'العدسة' : 'FOV'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Primary Viewport: Circular Eyepiece OR Lazy Three.js 3D Compound Microscope */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center bg-[radial-gradient(circle_at_center,#1e293b_0%,#0f172a_72%,#020617_100%)] p-2 overflow-hidden">
        {viewMode === '3d' ? (
          <Suspense
            fallback={
              <div className="text-slate-300 text-[13px] font-semibold">
                {isAr ? 'جاري تحميل المجهر ثلاثي الأبعاد…' : 'Loading 3D Microscope…'}
              </div>
            }
          >
            <div className="w-full h-full rounded-xl overflow-hidden bg-slate-100">
              <LazyMicroscope3DCanvas
                state={microscopeState}
                selectedPart={null}
                highlightedParts={
                  objective === 100 && !oilApplied ? ['nosepiece', 'stage'] : []
                }
                externalHoverPart={null}
                slideLabel={specimenId}
                specimenMode="cytogenetics"
                onSelectPart={(part) => {
                  if (part === 'ocular') {
                    labAudio.playClick();
                    setViewMode('eyepiece');
                  } else if (part === 'nosepiece') {
                    const nextIdx = (KARYO_OBJECTIVES.indexOf(objective) + 1) % KARYO_OBJECTIVES.length;
                    handleSelectObjective(KARYO_OBJECTIVES[nextIdx]);
                  }
                }}
              />
            </div>
          </Suspense>
        ) : (
          <div className="relative flex items-center justify-center h-full max-h-full aspect-square">
            {/* Circular Ocular Bezel matching Microbiology OcularCanvas */}
            <div
              data-testid="karyo-ocular-viewport"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const dx = (e.clientX - dragRef.current.x) / 145;
                const dy = (e.clientY - dragRef.current.y) / 145;
                dragRef.current = { x: e.clientX, y: e.clientY };
                setStageX((p) => Math.max(-0.85, Math.min(0.85, p + dx)));
                setStageY((p) => Math.max(-0.85, Math.min(0.85, p + dy)));
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
              className="w-full h-full max-w-[270px] max-h-[270px] aspect-square rounded-full p-2.5 bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 shadow-[0_24px_55px_-18px_rgba(2,6,23,0.9)] ring-2 ring-slate-600/80 touch-none select-none cursor-grab active:cursor-grabbing"
            >
              <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950">
                <canvas
                  ref={canvasRef}
                  data-testid="karyo-ocular-canvas"
                  className="w-full h-full block transition-[filter] duration-150"
                  style={{
                    filter: blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                  }}
                />
              </div>
            </div>

            {/* Center re-pan button only when learner panned off-center */}
            {(Math.abs(stageX) > 0.14 || Math.abs(stageY) > 0.14) && (
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setStageX(0);
                  setStageY(0);
                }}
                className="absolute top-1 end-1 h-7 px-2 rounded-full bg-slate-900/90 border border-slate-600 text-slate-100 text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-sky-300" />
                <span>{isAr ? 'وسط' : 'Center'}</span>
              </button>
            )}

            {/* Oil immersion inline action pill when viewing 100× without oil */}
            {needsOilBlur && (
              <button
                type="button"
                data-testid="karyo-apply-oil-btn"
                onClick={handleApplyOil}
                className="absolute bottom-2 inset-x-auto h-8 px-3 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-[12px] font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer whitespace-nowrap"
              >
                <Droplet className="w-3.5 h-3.5 fill-slate-950/20" />
                <span>
                  {isAr ? 'أضف زيت الغمر (100× OIL)' : 'Add Immersion Oil (100× OIL)'}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Representative Spread Caption (clean corner inside viewer) */}
        <span className="pointer-events-none absolute bottom-1.5 start-2 text-[12px] font-medium text-slate-300/90 bg-slate-950/65 px-2 py-0.5 rounded-md">
          {isAr ? 'انتشار تمثيلي مبسّط' : 'Representative spread'}
        </span>

        {/* Sharpness indicator badge in corner */}
        <span
          dir="ltr"
          className={`pointer-events-none absolute bottom-1.5 end-2 text-[12px] font-bold px-2 py-0.5 rounded-md bg-slate-950/75 border ${
            sharpnessPct >= 82
              ? 'text-emerald-300 border-emerald-500/40'
              : 'text-amber-300 border-amber-500/40'
          }`}
        >
          {sharpnessPct}%
        </span>
      </div>

      {/* Compact Optical Controls Strip: Objective Turret + Oil + Coarse/Fine Focus + Illumination */}
      <div className="shrink-0 bg-slate-950/95 border-t border-slate-800 px-2.5 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-1.5">
          {/* Rotating Objective Turret */}
          <div className="flex items-center gap-1" role="group" aria-label={isAr ? 'العدسات الشيئية' : 'Objectives'}>
            {KARYO_OBJECTIVES.map((pwr) => {
              const active = objective === pwr;
              const lbl = pwr === 100 ? '100× OIL' : `${pwr}×`;
              return (
                <button
                  key={pwr}
                  type="button"
                  data-testid={`karyo-obj-${pwr}`}
                  onClick={() => handleSelectObjective(pwr)}
                  className={`h-7 px-2.5 rounded-lg text-[12px] font-extrabold border cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                    {lbl}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Oil Immersion Quick Indicator / Trigger */}
          <button
            type="button"
            onClick={handleApplyOil}
            disabled={oilApplied}
            className={`h-7 px-2.5 rounded-lg text-[12px] font-bold border inline-flex items-center gap-1 whitespace-nowrap ${
              oilApplied
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600/50 cursor-default'
                : 'bg-amber-500/20 text-amber-200 border-amber-400/50 cursor-pointer hover:bg-amber-500/30'
            }`}
          >
            <Droplet className="w-3.5 h-3.5 shrink-0" />
            <span>{oilApplied ? (isAr ? 'زيت ✓' : 'Oil ✓') : isAr ? 'زيت' : 'Oil'}</span>
          </button>
        </div>

        {/* Sliders Row: Coarse Focus | Fine Focus | Condenser Light */}
        <div className="grid grid-cols-3 gap-2">
          <label className="flex flex-col gap-0.5 text-[12px] font-semibold text-slate-300">
            <span className="truncate">{isAr ? 'خشن' : 'Coarse'}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={coarseFocus}
              onChange={(e) => setCoarseFocus(Number(e.target.value))}
              aria-label={isAr ? 'التركيز الخشن' : 'Coarse Focus'}
              className="w-full h-1.5 accent-sky-400 cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[12px] font-semibold text-slate-300">
            <span className="truncate">{isAr ? 'دقيق' : 'Fine'}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={fineFocus}
              onChange={(e) => setFineFocus(Number(e.target.value))}
              aria-label={isAr ? 'التركيز الدقيق' : 'Fine Focus'}
              className="w-full h-1.5 accent-emerald-400 cursor-pointer"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[12px] font-semibold text-slate-300">
            <span className="inline-flex items-center gap-1 truncate">
              <Sun className="w-3 h-3 text-amber-300 shrink-0" />
              {isAr ? 'إضاءة' : 'Light'}
            </span>
            <input
              type="range"
              min={15}
              max={100}
              value={illuminationPct}
              onChange={(e) => setIlluminationPct(Number(e.target.value))}
              aria-label={isAr ? 'شدة الإضاءة' : 'Condenser Illumination'}
              className="w-full h-1.5 accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
