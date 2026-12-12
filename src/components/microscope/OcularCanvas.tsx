import React, { useEffect, useRef } from 'react';
import { CompendialOrganismId } from '../../data/compendialOrganisms';
import {
  MicroscopeState,
  computeIlluminationStatus,
  computeOpticalBlurPx,
} from '../../engine/microscopeEngine';
import { StainingOutcome } from '../../engine/stainingEngine';

interface OcularCanvasProps {
  state: MicroscopeState;
  onPanStage?: (dx: number, dy: number) => void;
  className?: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawCapsuleRod(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  fill: string,
  stroke: string,
  withEndospore = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const r = width / 2;
  const half = Math.max(0.5, length / 2 - r);

  ctx.beginPath();
  ctx.arc(-half, 0, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.arc(half, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = Math.max(0.7, width * 0.14);
  ctx.strokeStyle = stroke;
  ctx.stroke();

  if (withEndospore) {
    // Unstained bright refractile oval central endospore characteristic of Bacillus subtilis
    ctx.beginPath();
    ctx.ellipse(0, 0, length * 0.24, width * 0.34, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = Math.max(0.6, width * 0.12);
    ctx.strokeStyle = '#3B0764';
    ctx.stroke();
  }
  ctx.restore();
}

function drawOrganismField(
  ctx: CanvasRenderingContext2D,
  size: number,
  organismId: CompendialOrganismId,
  stainApplied: MicroscopeState['stainApplied'],
  zoomFactor: number,
  panX: number,
  panY: number,
  stainingOutcome?: StainingOutcome
) {
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.translate(cx + panX * size * 0.28, cy + panY * size * 0.28);
  ctx.scale(zoomFactor, zoomFactor);

  // Unstained microbes appear very faint translucent gray in brightfield
  const isStained = stainApplied !== 'none';
  const overDecolorized = Boolean(stainingOutcome?.overDecolorized);
  const underDecolorized = Boolean(stainingOutcome?.underDecolorized);
  const washedOff = Boolean(stainingOutcome?.washedOff);
  const heatScorched = Boolean(stainingOutcome?.heatScorched);
  const hasAirBubbles = Boolean(stainingOutcome?.airBubbles);

  // If heat fixation was skipped, >85% of bacteria washed away during rinsing
  const densityScale = washedOff ? 0.14 : 1;
  ctx.globalAlpha = isStained ? (washedOff ? 0.62 : 0.94) : 0.22;

  const seedMap: Record<CompendialOrganismId, number> = {
    'staph-aureus': 1011,
    ecoli: 2027,
    'pseudomonas-aeruginosa': 3037,
    'salmonella-enterica': 4049,
    'bacillus-subtilis': 5059,
    'candida-albicans': 6073,
    'aspergillus-brasiliensis': 7079,
  };
  const rng = mulberry32(seedMap[organismId]);

  const spread = size * 0.44;

  // Color helpers reflecting real Gram staining physics
  const gramPositiveFill = !isStained
    ? '#94A3B8'
    : heatScorched
      ? '#451A03'
      : overDecolorized
        ? '#EC4899' // REAL MISTAKE: over-decolorizing turns Gram+ pink/red!
        : '#5B21B6';
  const gramPositiveStroke = !isStained
    ? '#64748B'
    : heatScorched
      ? '#1C1917'
      : overDecolorized
        ? '#9D174D'
        : '#3B0764';
  const gramPositiveHighlight = !isStained
    ? '#E2E8F0'
    : heatScorched
      ? '#A8A29E'
      : overDecolorized
        ? '#FBCFE8'
        : '#C4B5FD';

  const gramNegativeFill = (normalFill: string) =>
    !isStained
      ? '#94A3B8'
      : heatScorched
        ? '#451A03'
        : underDecolorized
          ? '#6D28D9' // REAL MISTAKE: under-decolorized Gram- retains purple!
          : normalFill;
  const gramNegativeStroke = (normalStroke: string) =>
    !isStained
      ? '#64748B'
      : heatScorched
        ? '#1C1917'
        : underDecolorized
          ? '#3B0764'
          : normalStroke;

  if (organismId === 'staph-aureus') {
    // Purple Gram+ spherical cocci arranged in iconic grape-like clusters
    const fill = gramPositiveFill;
    const stroke = gramPositiveStroke;
    const highlight = gramPositiveHighlight;

    const clusterCount = Math.max(2, Math.round(14 * densityScale));
    for (let c = 0; c < clusterCount; c++) {
      const gx = (rng() - 0.5) * 2 * spread;
      const gy = (rng() - 0.5) * 2 * spread;
      const cocciCount = Math.max(2, Math.round((8 + Math.floor(rng() * 11)) * (washedOff ? 0.35 : 1)));
      for (let i = 0; i < cocciCount; i++) {
        const angle = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * 16;
        const x = gx + Math.cos(angle) * dist;
        const y = gy + Math.sin(angle) * dist;
        const r = (2.6 + rng() * 0.85) * (heatScorched ? 0.72 : 1);

        ctx.beginPath();
        if (heatScorched) {
          ctx.ellipse(x, y, r * 1.25, r * 0.62, rng() * Math.PI, 0, Math.PI * 2);
        } else {
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 0.65;
        ctx.strokeStyle = stroke;
        ctx.stroke();

        // Subtle optical specular dot
        if (!heatScorched) {
          ctx.beginPath();
          ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = highlight;
          ctx.fill();
        }
      }
    }
  } else if (organismId === 'ecoli') {
    // Pink/red Gram- short plump rods singly or in pairs
    const fill = gramNegativeFill('#EC4899');
    const stroke = gramNegativeStroke('#9D174D');
    const rodCount = Math.max(6, Math.round(88 * densityScale));
    for (let i = 0; i < rodCount; i++) {
      const x = (rng() - 0.5) * 2 * spread;
      const y = (rng() - 0.5) * 2 * spread;
      const ang = rng() * Math.PI * 2;
      const len = (8.5 + rng() * 3.2) * (heatScorched ? 0.72 : 1);
      const wid = (3.2 + rng() * 0.6) * (heatScorched ? 0.7 : 1);
      drawCapsuleRod(ctx, x, y, len, wid, ang, fill, stroke, false);
      if (rng() < 0.25) {
        drawCapsuleRod(
          ctx,
          x + Math.cos(ang) * (len * 0.95),
          y + Math.sin(ang) * (len * 0.95),
          len * 0.92,
          wid,
          ang + (rng() - 0.5) * 0.22,
          fill,
          stroke,
          false
        );
      }
    }
  } else if (organismId === 'pseudomonas-aeruginosa') {
    // Pink/red Gram- slender, slightly longer/curved rods
    const fill = gramNegativeFill('#F43F5E');
    const stroke = gramNegativeStroke('#9F1239');
    const rodCount = Math.max(5, Math.round(78 * densityScale));
    for (let i = 0; i < rodCount; i++) {
      const x = (rng() - 0.5) * 2 * spread;
      const y = (rng() - 0.5) * 2 * spread;
      const ang = rng() * Math.PI * 2;
      const len = (13.5 + rng() * 4.5) * (heatScorched ? 0.72 : 1);
      const wid = (2.1 + rng() * 0.45) * (heatScorched ? 0.72 : 1);
      drawCapsuleRod(ctx, x, y, len, wid, ang, fill, stroke, false);
    }
  } else if (organismId === 'salmonella-enterica') {
    // Pink/red Gram- medium rods dispersed uniformly
    const fill = gramNegativeFill('#E11D48');
    const stroke = gramNegativeStroke('#881337');
    const rodCount = Math.max(5, Math.round(84 * densityScale));
    for (let i = 0; i < rodCount; i++) {
      const x = (rng() - 0.5) * 2 * spread;
      const y = (rng() - 0.5) * 2 * spread;
      const ang = rng() * Math.PI * 2;
      const len = (10.5 + rng() * 3.5) * (heatScorched ? 0.72 : 1);
      const wid = (2.6 + rng() * 0.5) * (heatScorched ? 0.7 : 1);
      drawCapsuleRod(ctx, x, y, len, wid, ang, fill, stroke, false);
    }
  } else if (organismId === 'bacillus-subtilis') {
    // Purple Gram+ large thick rods in chains with visible clear oval endospores
    const fill = gramPositiveFill;
    const stroke = gramPositiveStroke;
    const chainCount = Math.max(3, Math.round(24 * densityScale));
    for (let c = 0; c < chainCount; c++) {
      let x = (rng() - 0.5) * 2 * spread;
      let y = (rng() - 0.5) * 2 * spread;
      let ang = rng() * Math.PI * 2;
      const segments = 2 + Math.floor(rng() * 4);
      for (let s = 0; s < segments; s++) {
        const len = (13.5 + rng() * 3.5) * (heatScorched ? 0.75 : 1);
        const wid = (4.2 + rng() * 0.7) * (heatScorched ? 0.72 : 1);
        const hasSpore = !heatScorched && rng() < 0.72;
        drawCapsuleRod(ctx, x, y, len, wid, ang, fill, stroke, hasSpore);
        x += Math.cos(ang) * (len * 0.98);
        y += Math.sin(ang) * (len * 0.98);
        ang += (rng() - 0.5) * 0.28;
      }
    }
  } else if (organismId === 'candida-albicans') {
    // Large oval budding yeast cells (blastoconidia) + pseudohyphae
    const isLpcb = stainApplied === 'lpcb';
    const fill = !isStained ? '#CBD5E1' : isLpcb ? '#2563EB' : gramPositiveFill;
    const stroke = !isStained ? '#64748B' : isLpcb ? '#1E3A8A' : gramPositiveStroke;
    const inner = !isStained ? '#F1F5F9' : isLpcb ? '#93C5FD' : '#DDD6FE';

    // Draw elongated pseudohyphae chains
    const chainCount = Math.max(2, Math.round(7 * densityScale));
    for (let p = 0; p < chainCount; p++) {
      let px = (rng() - 0.5) * 1.5 * spread;
      let py = (rng() - 0.5) * 1.5 * spread;
      let ang = rng() * Math.PI * 2;
      const segs = 3 + Math.floor(rng() * 3);
      for (let s = 0; s < segs; s++) {
        const len = 18 + rng() * 6;
        const wid = 5.4 + rng() * 1.2;
        drawCapsuleRod(ctx, px, py, len, wid, ang, fill, stroke, false);
        if (rng() < 0.65) {
          const side = rng() < 0.5 ? 1 : -1;
          const bx = px + Math.cos(ang + side * 1.2) * 6.5;
          const by = py + Math.sin(ang + side * 1.2) * 6.5;
          ctx.beginPath();
          ctx.ellipse(bx, by, 5.2, 3.9, ang, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = stroke;
          ctx.stroke();
        }
        px += Math.cos(ang) * (len * 0.92);
        py += Math.sin(ang) * (len * 0.92);
        ang += (rng() - 0.5) * 0.35;
      }
    }

    // Draw individual oval budding yeast cells
    const yeastCount = Math.max(4, Math.round(28 * densityScale));
    for (let yIdx = 0; yIdx < yeastCount; yIdx++) {
      const x = (rng() - 0.5) * 1.9 * spread;
      const y = (rng() - 0.5) * 1.9 * spread;
      const rx = 6.2 + rng() * 2.2;
      const ry = 4.6 + rng() * 1.6;
      const ang = rng() * Math.PI * 2;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 1.05;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(-rx * 0.2, -ry * 0.15, rx * 0.42, ry * 0.34, 0, 0, Math.PI * 2);
      ctx.fillStyle = inner;
      ctx.globalAlpha *= 0.65;
      ctx.fill();
      ctx.restore();

      if (rng() < 0.72) {
        const bx = x + Math.cos(ang) * (rx + 2.6);
        const by = y + Math.sin(ang) * (rx + 2.6);
        ctx.beginPath();
        ctx.ellipse(bx, by, rx * 0.52, ry * 0.5, ang + 0.2, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }
    }
  } else {
    // Aspergillus brasiliensis: Septate hyphae + spherical vesicles + radiating dark conidial heads
    const hyphaStroke = isStained ? '#1D4ED8' : '#64748B';
    const hyphaFill = isStained ? 'rgba(96, 165, 250, 0.32)' : 'rgba(148, 163, 184, 0.2)';
    const vesicleFill = isStained ? '#1E40AF' : '#64748B';
    const sporeDark = isStained ? '#0F172A' : '#475569';
    const sporeRim = isStained ? '#312E81' : '#94A3B8';

    for (let h = 0; h < 9; h++) {
      const x0 = (rng() - 0.5) * 1.9 * spread;
      const y0 = (rng() - 0.5) * 1.9 * spread;
      const ang = rng() * Math.PI * 2;
      const len = 55 + rng() * 75;
      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineWidth = 4.6;
      ctx.strokeStyle = hyphaFill;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = hyphaStroke;
      ctx.stroke();

      const septaCount = 5;
      const perpX = -Math.sin(ang) * 2.5;
      const perpY = Math.cos(ang) * 2.5;
      for (let sp = 1; sp < septaCount; sp++) {
        const f = sp / septaCount;
        const sx = x0 + (x1 - x0) * f;
        const sy = y0 + (y1 - y0) * f;
        ctx.beginPath();
        ctx.moveTo(sx - perpX, sy - perpY);
        ctx.lineTo(sx + perpX, sy + perpY);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = hyphaStroke;
        ctx.stroke();
      }
      ctx.restore();
    }

    const headPositions = [
      { x: -38, y: -22, ang: -2.2 },
      { x: 42, y: -28, ang: -0.7 },
      { x: 10, y: 36, ang: 1.3 },
      { x: -58, y: 46, ang: 2.4 },
      { x: 64, y: 38, ang: 0.55 },
    ];

    for (const head of headPositions) {
      const stalkLen = 44;
      const baseX = head.x - Math.cos(head.ang) * stalkLen;
      const baseY = head.y - Math.sin(head.ang) * stalkLen;

      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(head.x, head.y);
      ctx.lineWidth = 5.4;
      ctx.strokeStyle = hyphaFill;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = hyphaStroke;
      ctx.stroke();

      const rays = 24;
      const vesicleR = 11;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const diff = Math.abs(
          Math.atan2(Math.sin(a - (head.ang + Math.PI)), Math.cos(a - (head.ang + Math.PI)))
        );
        if (diff < 0.34) continue;

        const phialideX = head.x + Math.cos(a) * (vesicleR + 4);
        const phialideY = head.y + Math.sin(a) * (vesicleR + 4);
        ctx.beginPath();
        ctx.moveTo(head.x + Math.cos(a) * (vesicleR - 1), head.y + Math.sin(a) * (vesicleR - 1));
        ctx.lineTo(phialideX, phialideY);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = hyphaStroke;
        ctx.stroke();

        const chainLen = 3 + (i % 2);
        for (let k = 0; k < chainLen; k++) {
          const dist = vesicleR + 6.5 + k * 4.4;
          const sx = head.x + Math.cos(a) * dist;
          const sy = head.y + Math.sin(a) * dist;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.25, 0, Math.PI * 2);
          ctx.fillStyle = sporeDark;
          ctx.fill();
          ctx.lineWidth = 0.5;
          ctx.strokeStyle = sporeRim;
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.arc(head.x, head.y, vesicleR, 0, Math.PI * 2);
      ctx.fillStyle = vesicleFill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#1E3A8A';
      ctx.stroke();
    }

    for (let s = 0; s < 35; s++) {
      const sx = (rng() - 0.5) * 2 * spread;
      const sy = (rng() - 0.5) * 2 * spread;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = sporeDark;
      ctx.fill();
    }
  }

  // REAL MISTAKE: Charred heat-fixation debris specks
  if (heatScorched) {
    ctx.save();
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = '#292524';
    for (let k = 0; k < 26; k++) {
      const sx = (rng() - 0.5) * 2 * spread;
      const sy = (rng() - 0.5) * 2 * spread;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.5 + rng() * 4, 1 + rng() * 1.8, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // REAL MISTAKE: Dark double-ringed refractive air bubbles from flat LPCB coverslip drop
  if (hasAirBubbles) {
    const bubbleRng = mulberry32(9911);
    const bubbles = [
      { x: -34, y: -18, r: 22 },
      { x: 28, y: 24, r: 28 },
      { x: 46, y: -32, r: 15 },
      { x: -52, y: 40, r: 18 },
      { x: 4, y: -44, r: 12 },
    ];
    for (const b of bubbles) {
      const bx = b.x + (bubbleRng() - 0.5) * 10;
      const by = b.y + (bubbleRng() - 0.5) * 10;
      ctx.save();
      ctx.globalAlpha = 0.92;
      // Bright refractive core
      const grad = ctx.createRadialGradient(bx - b.r * 0.25, by - b.r * 0.25, 2, bx, by, b.r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.68, 'rgba(224, 242, 254, 0.45)');
      grad.addColorStop(0.84, 'rgba(15, 23, 42, 0.92)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.98)');
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = Math.max(2.2, b.r * 0.16);
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Scientifically accurate HTML5 Canvas circular ocular field renderer.
 * Supports live focus blur, 100x immersion oil refraction blur, condenser light
 * brightness/overexposure, lens dust specks, zoom scaling (4x -> 100x), and stage X/Y panning.
 */
export function OcularCanvas({
  state,
  onPanStage,
  className = '',
}: OcularCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef<{ x: number; y: number } | null>(null);

  const blurPx = computeOpticalBlurPx(state);
  const lightStatus = computeIlluminationStatus(
    state.illuminationPct,
    state.powerOn
  );

  // Zoom multiplier scales smoothly from 4x scanning (0.34) to 100x Oil (1.35)
  const zoomFactor =
    state.objective === 4
      ? 0.34
      : state.objective === 10
        ? 0.58
        : state.objective === 40
          ? 0.94
          : 1.38;

  useEffect(() => {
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

    // Circular ocular clip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    if (!state.powerOn) {
      // Pitch-black unlit optical field
      const darkGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, radius);
      darkGrad.addColorStop(0, '#0F172A');
      darkGrad.addColorStop(1, '#020617');
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();
      return;
    }

    // Brightfield condenser illumination gradient
    const normLight = Math.max(0.08, Math.min(1, state.illuminationPct / 100));
    const isLpcb = state.stainApplied === 'lpcb';

    const centerColor =
      lightStatus === 'overexposed'
        ? '#FFFFFF'
        : isLpcb
          ? '#F0F9FF'
          : '#FFFDF7';
    const edgeColor =
      lightStatus === 'overexposed'
        ? '#F8FAFC'
        : isLpcb
          ? '#BAE6FD'
          : '#E2E8F0';

    const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, radius);
    bgGrad.addColorStop(0, centerColor);
    bgGrad.addColorStop(0.82, edgeColor);
    bgGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    // Draw microscopic organisms if slide is mounted on the stage
    if (state.slideMounted) {
      drawOrganismField(
        ctx,
        size,
        state.organismId,
        state.stainApplied,
        zoomFactor,
        state.stageX,
        state.stageY,
        state.stainingOutcome
      );
    }

    // Dimness overlay when illumination is low, or white washout when overexposed
    if (normLight < 0.45) {
      const darkAlpha = Math.min(0.88, (0.45 - normLight) * 2.1);
      ctx.fillStyle = `rgba(2, 6, 23, ${darkAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, size, size);
    } else if (normLight > 0.84) {
      const washAlpha = Math.min(0.76, (normLight - 0.84) * 4.4);
      ctx.fillStyle = `rgba(255, 255, 255, ${washAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, size, size);
    }

    // Subtle dust specks & smear marks if pre-use lens cleaning was NOT completed
    if (!state.preCleanedOcular || !state.preCleanedObjective) {
      const dustRng = mulberry32(8842);
      ctx.save();
      ctx.fillStyle = 'rgba(30, 41, 59, 0.36)';
      for (let d = 0; d < 18; d++) {
        const dx = 40 + dustRng() * (size - 80);
        const dy = 40 + dustRng() * (size - 80);
        const dr = 1.4 + dustRng() * 2.8;
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 1.4, dr * 0.7, dustRng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Fine ocular micrometer reticle & pointer needle
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 0.85;
    // Pointer line from 9 o'clock toward center
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(cx - 26, cy);
    ctx.stroke();

    // Subtle scale ticks near bottom
    const tickY = size - 34;
    ctx.beginPath();
    ctx.moveTo(cx - 32, tickY);
    ctx.lineTo(cx + 32, tickY);
    for (let t = -32; t <= 32; t += 16) {
      ctx.moveTo(cx + t, tickY - 3);
      ctx.lineTo(cx + t, tickY + 3);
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
    vignette.addColorStop(1, 'rgba(2, 6, 23, 0.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, size, size);

    ctx.restore();
  }, [state, zoomFactor, lightStatus]);

  return (
    <div
      data-testid="microscope-ocular-viewport"
      onPointerDown={(e) => {
        if (!onPanStage) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        draggingRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current || !onPanStage) return;
        const dx = (e.clientX - draggingRef.current.x) / 140;
        const dy = (e.clientY - draggingRef.current.y) / 140;
        draggingRef.current = { x: e.clientX, y: e.clientY };
        onPanStage(dx, dy);
      }}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
      className={`relative rounded-full p-2.5 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 shadow-[0_24px_55px_-18px_rgba(15,23,42,0.45)] ring-4 ring-slate-200/90 touch-none select-none cursor-grab active:cursor-grabbing ${className}`}
    >
      <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950">
        <canvas
          ref={canvasRef}
          data-testid="microscope-ocular-canvas"
          className="w-full h-full block transition-[filter] duration-150"
          style={{
            filter: state.powerOn && state.slideMounted ? `blur(${blurPx}px)` : 'none',
          }}
        />
      </div>
    </div>
  );
}
