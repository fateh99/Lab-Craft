import React, { useEffect, useMemo, useRef } from 'react';
import {
  MITOSIS_PHASES,
  MitosisPhaseId,
  getMitosisPhaseInfo,
  getMitosisSpecimen,
} from '../../data/mitosisSpecimens';
import {
  MitosisAirBubble,
  MitosisCellItem,
  MitosisSlidePrepState,
  computeMitosisFocusSharpness,
} from '../../engine/mitosisEngine';
import { MicroscopeState } from '../../engine/microscopeEngine';

export interface MitosisOcularCanvasProps {
  prep: MitosisSlidePrepState;
  microscopeState: MicroscopeState;
  cells: readonly MitosisCellItem[];
  bubbles: readonly MitosisAirBubble[];
  taggedCells: Readonly<Record<string, MitosisPhaseId>>;
  selectedCellId: string | null;
  interactive?: boolean;
  sizePx?: number;
  onSelectCell?: (cellId: string | null) => void;
}

/**
 * Procedural Brightfield Optical Ocular Canvas for Mitosis Microscopy.
 * Renders authentic plant rectangular cells (Cell Wall + Cell Plate in Telophase)
 * vs. animal round Whitefish Blastula cells (Centrioles, Spindle Asters + Cleavage Furrow),
 * faithfully reflecting Scene 1 prep quality, optical blur, objective zoom, and stage pan.
 */
export function MitosisOcularCanvas({
  prep,
  microscopeState,
  cells,
  bubbles,
  taggedCells,
  selectedCellId,
  interactive = false,
  sizePx = 320,
  onSelectCell,
}: MitosisOcularCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spec = getMitosisSpecimen(prep.specimenId);
  const sharpness = computeMitosisFocusSharpness(microscopeState);

  const zoomFactor = useMemo(() => {
    if (microscopeState.objective === 4) return 0.62;
    if (microscopeState.objective === 10) return 1.05;
    return 1.68; // 40x High-Dry
  }, [microscopeState.objective]);

  // Convert normalized field coordinates to canvas pixel coordinates
  const fieldToCanvas = (
    fx: number,
    fy: number,
    width: number,
    height: number
  ) => {
    const cx = width / 2;
    const cy = height / 2;
    const panX = microscopeState.stageX * 0.58;
    const panY = microscopeState.stageY * 0.58;
    const radius = Math.min(width, height) * 0.48;
    return {
      px: cx + (fx - panX) * radius * zoomFactor,
      py: cy + (fy - panY) * radius * zoomFactor,
      unit: radius * 0.145 * zoomFactor,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(sizePx * dpr);
    canvas.height = Math.round(sizePx * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = sizePx;
    const h = sizePx;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) / 2 - 2;

    ctx.clearRect(0, 0, w, h);

    // Circular ocular aperture clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    if (!microscopeState.powerOn) {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }

    // Brightfield Köhler illumination background scaled by illuminationPct
    const lum = Math.max(0.18, Math.min(1.0, microscopeState.illuminationPct / 100));
    const bgGrad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    const lCenter = Math.round(245 * lum + 10);
    const lEdge = Math.round(215 * lum);
    bgGrad.addColorStop(0, `rgb(${lCenter}, ${Math.min(255, lCenter + 3)}, ${Math.max(0, lCenter - 6)})`);
    bgGrad.addColorStop(0.84, `rgb(${lEdge}, ${lEdge}, ${Math.max(0, lEdge - 8)})`);
    bgGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    if (!microscopeState.slideMounted) {
      // Empty brightfield stage with subtle ocular pointer
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r * 0.72, cy);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Apply real optical blur based on focus distance
    const blurPx = Math.max(0, ((100 - sharpness) / 100) * 6.5);
    if (blurPx > 0.2) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }

    const stained = prep.stainApplied;
    const isPlant = spec.kind === 'plant';
    const isVicia = prep.specimenId === 'vicia-faba';
    const chromAlpha = stained ? 0.94 : 0.26;
    const chromColor = stained ? spec.chromosomeColorHex : '#64748b';
    const wallColor = stained ? spec.cellWallColorHex : '#94a3b8';
    const cytoColor = stained ? spec.cytoplasmColorHex : '#f1f5f9';

    // Draw every biological cell in the field
    for (const cell of cells) {
      const fx = cell.x + cell.clumpShiftX;
      const fy = cell.y + cell.clumpShiftY;
      const { px, py, unit } = fieldToCanvas(fx, fy, w, h);

      // Cull off-viewport cells
      if (px < -unit * 2.5 || px > w + unit * 2.5 || py < -unit * 2.5 || py > h + unit * 2.5) {
        continue;
      }

      const cellW = (isPlant ? 1.85 : 1.55) * unit * cell.scale;
      const cellH = (isPlant ? 1.28 : 1.55) * unit * cell.scale;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(cell.rotation);

      // Cell envelope (Rigid rectangular wall for Plants vs soft round/pinched membrane for Animal)
      ctx.fillStyle = cytoColor;
      ctx.globalAlpha = prep.hclApplied || !isPlant ? 0.88 : 0.62;
      ctx.strokeStyle = wallColor;
      ctx.lineWidth = Math.max(1.2, unit * (isPlant ? 0.1 : 0.065));

      if (cell.ruptured) {
        ctx.setLineDash([4, 4]);
      }

      if (isPlant) {
        const rx = -cellW / 2;
        const ry = -cellH / 2;
        const corner = unit * 0.16;
        ctx.beginPath();
        ctx.roundRect(rx, ry, cellW, cellH, corner);
        ctx.fill();
        ctx.stroke();
      } else if (cell.truePhase === 'telophase' && !cell.ruptured) {
        // Animal Telophase: Pinched Cleavage Furrow peanut silhouette
        const rx = cellW * 0.56;
        const ry = cellH * 0.44;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.08, -ry * 0.34);
        ctx.bezierCurveTo(-rx * 0.45, -ry * 1.08, -rx * 1.05, -ry * 0.72, -rx * 1.02, 0);
        ctx.bezierCurveTo(-rx * 1.05, ry * 0.72, -rx * 0.45, ry * 1.08, -rx * 0.08, ry * 0.34);
        ctx.bezierCurveTo(0, ry * 0.22, 0, ry * 0.22, rx * 0.08, ry * 0.34);
        ctx.bezierCurveTo(rx * 0.45, ry * 1.08, rx * 1.05, ry * 0.72, rx * 1.02, 0);
        ctx.bezierCurveTo(rx * 1.05, -ry * 0.72, rx * 0.45, -ry * 1.08, rx * 0.08, -ry * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, cellW * 0.5, cellH * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Draw Centrioles & Spindle Asters for Animal cells in dividing phases
      if (!isPlant && cell.truePhase !== 'interphase' && !cell.ruptured) {
        const poleDist = cellW * 0.33;
        ctx.strokeStyle = stained ? '#7e22ce' : '#94a3b8';
        ctx.globalAlpha = stained ? 0.55 : 0.2;
        ctx.lineWidth = Math.max(0.8, unit * 0.035);
        for (const sign of [-1, 1]) {
          const poleX = sign * poleDist;
          // Centriole dot
          ctx.fillStyle = stained ? '#4c1d95' : '#64748b';
          ctx.beginPath();
          ctx.arc(poleX, 0, Math.max(1.8, unit * 0.07), 0, Math.PI * 2);
          ctx.fill();
          // Radiating aster rays
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(poleX, 0);
            ctx.lineTo(
              poleX + Math.cos(ang) * unit * 0.24,
              Math.sin(ang) * unit * 0.24
            );
            ctx.stroke();
          }
        }
        // Fine spindle fibers connecting poles
        ctx.beginPath();
        ctx.moveTo(-poleDist, 0);
        ctx.quadraticCurveTo(0, -cellH * 0.25, poleDist, 0);
        ctx.moveTo(-poleDist, 0);
        ctx.quadraticCurveTo(0, cellH * 0.25, poleDist, 0);
        ctx.stroke();
      }

      // Draw Chromatin / Chromosomes per true phase
      ctx.globalAlpha = chromAlpha;
      ctx.fillStyle = chromColor;
      ctx.strokeStyle = chromColor;
      const chromThick = Math.max(1.4, unit * (isVicia ? 0.115 : 0.085));
      ctx.lineWidth = chromThick;
      ctx.lineCap = 'round';

      if (cell.ruptured) {
        // Crushed chromatin debris
        for (let k = 0; k < 6; k++) {
          const a = k * 1.1;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * unit * 0.32, Math.sin(a) * unit * 0.24, chromThick * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (cell.truePhase === 'interphase') {
        const nucR = unit * 0.33 * cell.scale;
        ctx.globalAlpha = stained ? 0.42 : 0.16;
        ctx.beginPath();
        ctx.arc(0, 0, nucR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = chromAlpha;
        ctx.lineWidth = Math.max(1.1, unit * 0.05);
        ctx.stroke();
        // Prominent nucleolus
        ctx.beginPath();
        ctx.arc(nucR * 0.24, -nucR * 0.14, nucR * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (cell.truePhase === 'prophase') {
        // Dissolving nuclear rim + condensed tangled chromosomes
        const nucR = unit * 0.36 * cell.scale;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = Math.max(1, unit * 0.04);
        ctx.globalAlpha = chromAlpha * 0.45;
        ctx.beginPath();
        ctx.arc(0, 0, nucR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Coiled condensed threads
        ctx.lineWidth = chromThick;
        const coils = isVicia ? 5 : 6;
        for (let k = 0; k < coils; k++) {
          const ang = (k / coils) * Math.PI * 2;
          const x1 = Math.cos(ang) * nucR * 0.65;
          const y1 = Math.sin(ang) * nucR * 0.55;
          const x2 = Math.cos(ang + 1.4) * nucR * 0.62;
          const y2 = Math.sin(ang + 1.4) * nucR * 0.58;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(0, (k % 2 === 0 ? -1 : 1) * nucR * 0.35, x2, y2);
          ctx.stroke();
        }
      } else if (cell.truePhase === 'metaphase') {
        // Crisp equatorial chromosome alignment along vertical metaphase plate
        const count = isVicia ? 5 : 6;
        const spanY = cellH * 0.54;
        for (let k = 0; k < count; k++) {
          const cyOff = -spanY / 2 + (k / (count - 1)) * spanY;
          const arm = unit * (isVicia ? 0.22 : 0.16);
          ctx.beginPath();
          ctx.moveTo(-arm, cyOff - arm * 0.32);
          ctx.lineTo(arm, cyOff + arm * 0.32);
          ctx.moveTo(-arm, cyOff + arm * 0.32);
          ctx.lineTo(arm, cyOff - arm * 0.32);
          ctx.stroke();
        }
      } else if (cell.truePhase === 'anaphase') {
        // Two V-shaped chromatid clusters migrating toward left & right poles
        const poleShift = cellW * 0.24;
        const count = isVicia ? 4 : 5;
        const spanY = cellH * 0.46;
        for (const dir of [-1, 1]) {
          for (let k = 0; k < count; k++) {
            const cyOff = -spanY / 2 + (k / (count - 1)) * spanY;
            const tipX = dir * (poleShift + unit * 0.1);
            const tailX = dir * (poleShift - unit * (isVicia ? 0.18 : 0.13));
            ctx.beginPath();
            ctx.moveTo(tailX, cyOff - unit * 0.08);
            ctx.lineTo(tipX, cyOff);
            ctx.lineTo(tailX, cyOff + unit * 0.08);
            ctx.stroke();
          }
        }
      } else if (cell.truePhase === 'telophase') {
        // Two daughter nuclei at opposite poles
        const poleShift = cellW * 0.27;
        const nucR = unit * 0.23 * cell.scale;
        for (const dir of [-1, 1]) {
          ctx.globalAlpha = stained ? 0.55 : 0.2;
          ctx.beginPath();
          ctx.arc(dir * poleShift, 0, nucR, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = chromAlpha;
          ctx.lineWidth = Math.max(1.1, unit * 0.055);
          ctx.stroke();
        }
        // Plant Cell Plate forming cleanly across center equator!
        if (isPlant) {
          ctx.strokeStyle = wallColor;
          ctx.lineWidth = Math.max(1.6, unit * 0.09);
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(0, -cellH * 0.44);
          ctx.lineTo(0, cellH * 0.44);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      ctx.restore();
    }

    // Draw refractive air bubbles if coverslip was dropped flat
    for (const b of bubbles) {
      const { px, py, unit } = fieldToCanvas(b.x, b.y, w, h);
      const br = b.radius * unit * 4.5;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, br, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fill();
      ctx.lineWidth = Math.max(2.5, br * 0.18);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.stroke();
      ctx.restore();
    }

    // Clear filter before drawing crisp interactive selection rings & phase tags
    ctx.filter = 'none';

    for (const cell of cells) {
      const taggedPhase = taggedCells[cell.id];
      const isSelected = selectedCellId === cell.id;
      if (!taggedPhase && !isSelected) continue;

      const fx = cell.x + cell.clumpShiftX;
      const fy = cell.y + cell.clumpShiftY;
      const { px, py, unit } = fieldToCanvas(fx, fy, w, h);
      const ringR = unit * 0.95 * cell.scale;

      ctx.save();
      if (isSelected) {
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.arc(px, py, ringR + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (taggedPhase) {
        const pInfo = getMitosisPhaseInfo(taggedPhase);
        ctx.strokeStyle = pInfo.badgeHex;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px, py, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Compact phase badge (I / P / M / A / T)
        const bx = px + ringR * 0.68;
        const by = py - ringR * 0.68;
        ctx.fillStyle = pInfo.badgeHex;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pInfo.code, bx, by + 0.5);
      }
      ctx.restore();
    }

    // Subtle ocular reticle crosshair
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx, cy + 12);
    ctx.stroke();

    ctx.restore();

    // Outer optical eyepiece bezel ring
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }, [
    bubbles,
    cells,
    microscopeState.illuminationPct,
    microscopeState.objective,
    microscopeState.powerOn,
    microscopeState.slideMounted,
    microscopeState.stageX,
    microscopeState.stageY,
    prep.hclApplied,
    prep.specimenId,
    prep.stainApplied,
    selectedCellId,
    sharpness,
    sizePx,
    spec,
    taggedCells,
    zoomFactor,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !onSelectCell) return;
    if (!microscopeState.powerOn || !microscopeState.slideMounted) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * sizePx;
    const y = ((e.clientY - rect.top) / rect.height) * sizePx;

    let nearestId: string | null = null;
    let nearestDist = Infinity;

    for (const cell of cells) {
      const { px, py, unit } = fieldToCanvas(
        cell.x + cell.clumpShiftX,
        cell.y + cell.clumpShiftY,
        sizePx,
        sizePx
      );
      const dist = Math.hypot(x - px, y - py);
      const hitRadius = Math.max(26, unit * 1.15 * cell.scale);
      if (dist <= hitRadius && dist < nearestDist) {
        nearestDist = dist;
        nearestId = cell.id;
      }
    }
    onSelectCell(nearestId);
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid={interactive ? 'mitosis-ocular-interactive-canvas' : 'mitosis-ocular-pip-canvas'}
      onPointerDown={handleCanvasPointerDown}
      style={{ width: sizePx, height: sizePx }}
      className={`rounded-full block touch-none ${
        interactive && microscopeState.powerOn && microscopeState.slideMounted
          ? 'cursor-crosshair'
          : ''
      }`}
    />
  );
}

export { MITOSIS_PHASES };
