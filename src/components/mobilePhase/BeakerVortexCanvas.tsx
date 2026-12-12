import React, { useEffect, useRef } from 'react';
import {
  MOBILE_PHASE_TARGETS,
  MobilePhaseState,
  ReagentKind,
  computeSolutionColorStops,
  getTotalVolumeMl,
} from '../../engine/mobilePhaseEngine';

interface BeakerVortexCanvasProps {
  state: MobilePhaseState;
  activePour: ReagentKind | null;
  dropHighlight: 'stirbar' | 'phprobe' | null;
  /** Monotonic counter incremented when the stir bar is freshly dropped to trigger fall-in bounce */
  stirBarDropTrigger: number;
}

interface SwirlParticle {
  angle: number;
  radiusNorm: number; // 0.08..0.92
  heightNorm: number; // 0.06..0.94
  size: number;
  speedMult: number;
  hueType: 'methanol' | 'water' | 'acid' | 'base';
}

interface AirBubble {
  xNorm: number;
  yNorm: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface SplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const REAGENT_STREAM_RGB: Record<ReagentKind, [number, number, number]> = {
  methanol: [200, 234, 254],
  water: [118, 206, 252],
  acidBuffer: [245, 174, 62],
  baseBuffer: [165, 132, 248],
};

// Horizontal X ratio (0..1 across canvas) where each overhead nozzle aligns over the beaker mouth
const REAGENT_STREAM_X_RATIO: Record<ReagentKind, number> = {
  methanol: 0.34,
  water: 0.45,
  acidBuffer: 0.56,
  baseBuffer: 0.66,
};

/**
 * High-DPI 60 FPS Single-Hero Studio Canvas rendering a stylized Borosilicate Glass Beaker,
 * continuous hold-to-pour reagent streams, PaintSwirl-style fluid vortex & color-swirling plumes,
 * spinning white PTFE magnetic stir bar, cavitation bubbles (>1000 RPM), and submerged pH electrode.
 */
export function BeakerVortexCanvas({
  state,
  activePour,
  dropHighlight,
  stirBarDropTrigger,
}: BeakerVortexCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const pourRef = useRef(activePour);
  const highlightRef = useRef(dropHighlight);

  stateRef.current = state;
  pourRef.current = activePour;
  highlightRef.current = dropHighlight;

  // Persistent animation state across renders
  const animRef = useRef({
    barAngle: 0,
    barDropY: 0, // 0 = resting on bottom, 1 = just dropped from rim
    barDropVel: 0,
    swirlPhase: 0,
    ripplePhase: 0,
    particles: [] as SwirlParticle[],
    bubbles: [] as AirBubble[],
    splashes: [] as SplashDrop[],
    lastDropTrigger: stirBarDropTrigger,
  });

  const scheduleDrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (stirBarDropTrigger !== animRef.current.lastDropTrigger) {
      animRef.current.lastDropTrigger = stirBarDropTrigger;
      animRef.current.barDropY = 1.0;
      animRef.current.barDropVel = 0;
    }
    scheduleDrawRef.current?.();
  }, [stirBarDropTrigger, state, activePour, dropHighlight]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Seed swirl ribbon particles once
    if (animRef.current.particles.length === 0) {
      const types: Array<SwirlParticle['hueType']> = [
        'methanol',
        'water',
        'acid',
        'base',
      ];
      for (let i = 0; i < 42; i++) {
        animRef.current.particles.push({
          angle: (i / 42) * Math.PI * 2 + (i % 5) * 0.4,
          radiusNorm: 0.14 + ((i * 37) % 76) / 100,
          heightNorm: 0.08 + ((i * 53) % 84) / 100,
          size: 8 + (i % 6) * 3.5,
          speedMult: 0.72 + (i % 5) * 0.16,
          hueType: types[i % 4],
        });
      }
    }

    let rafId = 0;
    let lastTime = performance.now();
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const scheduleDraw = () => {
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };
    scheduleDrawRef.current = scheduleDraw;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      scheduleDraw();
    };
    resize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    ro?.observe(canvas);

    function draw(now: number) {
      rafId = 0;
      if (!ctx || !canvas) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      if (w <= 0 || h <= 0) {
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const s = stateRef.current;
      const pour = pourRef.current;
      const highlight = highlightRef.current;
      const anim = animRef.current;

      const totalMl = getTotalVolumeMl(s);
      const fillFraction = Math.min(
        0.96,
        totalMl / MOBILE_PHASE_TARGETS.maxBeakerCapacityMl
      );

      // Beaker geometric frame centered in canvas with commanding hero scale
      const beakerW = Math.min(w * 0.72, 290);
      const beakerH = Math.min(h * 0.85, 326);
      const bx = (w - beakerW) / 2;
      const by = h - beakerH - 10;
      const bottomY = by + beakerH;
      const innerPad = 7;
      const innerX = bx + innerPad;
      const innerW = beakerW - innerPad * 2;
      const innerBottom = bottomY - 10;
      const usableLiquidH = beakerH - 28;
      const liquidH = fillFraction * usableLiquidH;
      const surfaceY = innerBottom - liquidH;

      // Advance physics animations
      const spinActive = s.stirBarInBeaker && s.rpm > 0;
      const rpmNorm = Math.min(1, s.rpm / MOBILE_PHASE_TARGETS.maxDialRpm);
      const angularVel = spinActive ? (s.rpm / 60) * Math.PI * 0.85 : 0;
      anim.barAngle = (anim.barAngle + angularVel * dt) % (Math.PI * 2);
      anim.swirlPhase += (0.5 + rpmNorm * 6.5) * dt;
      if (pour) {
        anim.ripplePhase += 9 * dt;
      }

      // Animate stir bar fall-in bounce
      if (anim.barDropY > 0) {
        anim.barDropVel += 6.2 * dt;
        anim.barDropY = Math.max(0, anim.barDropY - anim.barDropVel * dt);
        if (anim.barDropY === 0 && anim.barDropVel > 0.6) {
          anim.barDropVel = -anim.barDropVel * 0.28;
          anim.barDropY = 0.01;
        }
      }

      // Compute vortex depression depth (parabolic funnel pulling downward at center)
      const canFormVortex = spinActive && totalMl >= 8;
      const vortexDepth = canFormVortex
        ? Math.min(
            liquidH * 0.72,
            Math.pow(rpmNorm, 1.45) * (s.rpm > 1000 ? 78 : 54)
          )
        : 0;

      // 1) Soft studio contact shadow directly under beaker base on the ceramic plate
      const shadowGrad = ctx.createRadialGradient(
        w / 2,
        bottomY + 3,
        beakerW * 0.14,
        w / 2,
        bottomY + 3,
        beakerW * 0.62
      );
      shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
      shadowGrad.addColorStop(0.65, 'rgba(15, 23, 42, 0.08)');
      shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(w / 2, bottomY + 3, beakerW * 0.56, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2) Beaker interior frosted studio glass back wall
      const backGrad = ctx.createLinearGradient(bx, by, bx + beakerW, by);
      backGrad.addColorStop(0, 'rgba(226, 232, 240, 0.42)');
      backGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.28)');
      backGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.22)');
      backGrad.addColorStop(1, 'rgba(203, 213, 225, 0.42)');
      ctx.fillStyle = backGrad;
      roundBottomBeakerPath(ctx, bx, by, beakerW, beakerH, 18);
      ctx.fill();

      // 3) Clip inside inner glass cylinder for liquid body, swirl plumes, vortex, stir bar & bubbles
      ctx.save();
      roundBottomBeakerPath(
        ctx,
        innerX,
        by + 8,
        innerW,
        beakerH - 15,
        14
      );
      ctx.clip();

      if (liquidH > 1.5) {
        const colors = computeSolutionColorStops(s);
        const [br, bg, bb] = colors.blendedRgb;
        const mix = s.mixHomogeneity;

        // Build top meniscus contour with central parabolic vortex funnel
        const buildLiquidPath = () => {
          ctx.beginPath();
          const steps = 44;
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = innerX + t * innerW;
            const distFromCenter = Math.abs(t - 0.5) * 2; // 0 at center, 1 at wall
            // Parabolic vortex dip + gentle edge rise + high-RPM surface wave
            const funnel =
              vortexDepth * Math.exp(-Math.pow(distFromCenter * 2.35, 2));
            const edgeRise =
              vortexDepth * 0.18 * Math.pow(distFromCenter, 2);
            const pourWave = pour
              ? Math.sin(distFromCenter * 11 - anim.ripplePhase) * 2.4
              : 0;
            const churnWave =
              s.rpm > 1000
                ? Math.sin(t * 20 + anim.swirlPhase * 3.1) * 3.6
                : spinActive
                  ? Math.sin(t * 10 + anim.swirlPhase * 1.6) * 0.9 * rpmNorm
                  : 0;
            const py = surfaceY + funnel - edgeRise + pourWave + churnWave;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.lineTo(innerX + innerW, innerBottom + 12);
          ctx.lineTo(innerX, innerBottom + 12);
          ctx.closePath();
        };

        // 3A) Base translucent liquid fill (layered when unmixed, smooth uniform when blended)
        buildLiquidPath();
        ctx.save();
        ctx.clip();

        const bodyGrad = ctx.createLinearGradient(0, surfaceY, 0, innerBottom);
        if (mix < 0.85) {
          // Visible stratified soft layers before blending!
          const unmix = 1 - mix;
          const topR = Math.round(
            br * mix +
              (s.baseBufferMl > s.acidBufferMl
                ? 172
                : s.acidBufferMl > s.baseBufferMl
                  ? 244
                  : 210) *
                unmix
          );
          const topG = Math.round(
            bg * mix +
              (s.baseBufferMl > s.acidBufferMl
                ? 148
                : s.acidBufferMl > s.baseBufferMl
                  ? 192
                  : 238) *
                unmix
          );
          const topB = Math.round(
            bb * mix +
              (s.baseBufferMl > s.acidBufferMl
                ? 250
                : s.acidBufferMl > s.baseBufferMl
                  ? 96
                  : 254) *
                unmix
          );
          const botR = Math.round(br * mix + 142 * unmix);
          const botG = Math.round(bg * mix + 214 * unmix);
          const botB = Math.round(bb * mix + 252 * unmix);

          bodyGrad.addColorStop(0, `rgba(${topR}, ${topG}, ${topB}, 0.72)`);
          bodyGrad.addColorStop(0.48, `rgba(${br}, ${bg}, ${bb}, 0.76)`);
          bodyGrad.addColorStop(1, `rgba(${botR}, ${botG}, ${botB}, 0.84)`);
        } else {
          bodyGrad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0.68)`);
          bodyGrad.addColorStop(0.55, `rgba(${br}, ${bg}, ${bb}, 0.78)`);
          bodyGrad.addColorStop(
            1,
            `rgba(${Math.max(0, br - 18)}, ${Math.max(0, bg - 14)}, ${Math.max(0, bb - 6)}, 0.86)`
          );
        }
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(innerX, surfaceY - 14, innerW, liquidH + 28);

        // 3B) PaintSwirl-style hypnotic swirling color ribbons orbiting the vortex core!
        const ribbonVisibility =
          mix < 0.98
            ? 0.55 * (1 - mix * 0.68)
            : spinActive
              ? 0.24 * rpmNorm
              : 0.08;

        for (const p of anim.particles) {
          // Only render reagent swirl hues that actually exist in the beaker
          if (p.hueType === 'acid' && s.acidBufferMl < 0.05) continue;
          if (p.hueType === 'base' && s.baseBufferMl < 0.05) continue;
          if (p.hueType === 'methanol' && s.methanolMl < 0.5) continue;
          if (p.hueType === 'water' && s.waterMl < 0.5) continue;

          if (spinActive) {
            p.angle += (0.8 + rpmNorm * 6.8) * p.speedMult * dt;
          } else {
            p.angle += 0.14 * p.speedMult * dt;
          }

          const orbitX =
            innerX +
            innerW * 0.5 +
            Math.cos(p.angle) * (innerW * 0.44 * p.radiusNorm);
          const orbitY =
            surfaceY +
            liquidH * p.heightNorm +
            Math.sin(p.angle * 2) * (spinActive ? 4.5 * rpmNorm : 1.2);

          const [pr, pg, pb] =
            p.hueType === 'acid'
              ? [245, 174, 58]
              : p.hueType === 'base'
                ? [164, 130, 248]
                : p.hueType === 'water'
                  ? [116, 205, 252]
                  : [232, 246, 255];

          // Blend ribbon tint gradually toward bulk color as homogeneity approaches 1
          const rr = Math.round(pr * (1 - mix * 0.72) + br * (mix * 0.72));
          const rg = Math.round(pg * (1 - mix * 0.72) + bg * (mix * 0.72));
          const rb = Math.round(pb * (1 - mix * 0.72) + bb * (mix * 0.72));

          const stretchX = spinActive ? p.size * (1.4 + rpmNorm * 2.2) : p.size * 1.1;
          const stretchY = Math.max(3, p.size * (0.42 - rpmNorm * 0.12));

          // Soft outer halo + brighter core (avoids 42 per-frame createRadialGradient allocations)
          ctx.fillStyle = `rgba(${rr}, ${rg}, ${rb}, ${(ribbonVisibility * 0.42).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(orbitX, orbitY, stretchX, stretchY, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(${rr}, ${rg}, ${rb}, ${(ribbonVisibility * 0.65).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(orbitX, orbitY, stretchX * 0.55, stretchY * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3C) Central translucent vortex funnel cone (signature hypnotic optical swirl!)
        if (vortexDepth > 4) {
          const funnelTopW = innerW * (0.14 + rpmNorm * 0.18);
          const funnelBotY = Math.min(innerBottom - 16, surfaceY + vortexDepth + 14);
          const funnelGrad = ctx.createLinearGradient(
            w / 2 - funnelTopW,
            surfaceY,
            w / 2 + funnelTopW,
            funnelBotY
          );
          funnelGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
          funnelGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.58)');
          funnelGrad.addColorStop(1, 'rgba(224, 242, 254, 0.15)');

          ctx.fillStyle = funnelGrad;
          ctx.beginPath();
          ctx.moveTo(w / 2 - funnelTopW, surfaceY);
          ctx.quadraticCurveTo(
            w / 2 - funnelTopW * 0.24,
            surfaceY + vortexDepth * 0.55,
            w / 2 - 2.5,
            funnelBotY
          );
          ctx.lineTo(w / 2 + 2.5, funnelBotY);
          ctx.quadraticCurveTo(
            w / 2 + funnelTopW * 0.24,
            surfaceY + vortexDepth * 0.55,
            w / 2 + funnelTopW,
            surfaceY
          );
          ctx.closePath();
          ctx.fill();

          // Helical vortex shimmer bands inside the funnel
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 1.4;
          for (let ring = 0; ring < 5; ring++) {
            const frac = ((ring / 5) + (anim.swirlPhase * 0.25) % 1) % 1;
            const ry = surfaceY + 6 + frac * (funnelBotY - surfaceY - 10);
            const rx = Math.max(3, funnelTopW * (1 - frac) * 0.78);
            ctx.beginPath();
            ctx.ellipse(w / 2, ry, rx, Math.max(1.5, rx * 0.24), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // 3D) Cavitation / entrained air bubbles (>1000 RPM mistake or vigorous pouring)
        const shouldSpawnBubbles =
          (s.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm && spinActive && totalMl >= 8) ||
          s.bubbleIntensity > 0.12 ||
          Boolean(pour);
        if (shouldSpawnBubbles && anim.bubbles.length < 44) {
          const spawnCount =
            s.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm ? 3 : pour ? 1 : 1;
          for (let k = 0; k < spawnCount; k++) {
            const fromPour = Boolean(pour) && s.rpm <= MOBILE_PHASE_TARGETS.maxSafeRpm;
            anim.bubbles.push({
              xNorm: fromPour
                ? REAGENT_STREAM_X_RATIO[pour!] + (Math.random() - 0.5) * 0.16
                : 0.22 + Math.random() * 0.56,
              yNorm: fromPour ? 0.15 + Math.random() * 0.25 : 0.72 + Math.random() * 0.25,
              vy: 0.35 + Math.random() * (s.rpm > 1000 ? 0.9 : 0.45),
              radius: 1.6 + Math.random() * (s.rpm > 1000 ? 3.2 : 1.8),
              alpha: 0.55 + Math.random() * 0.35,
            });
          }
        }

        for (let i = anim.bubbles.length - 1; i >= 0; i--) {
          const b = anim.bubbles[i];
          b.yNorm -= b.vy * dt;
          if (spinActive) {
            b.xNorm += Math.sin(anim.swirlPhase * 2 + i) * 0.16 * dt;
          }
          if (b.yNorm <= 0.02) {
            anim.bubbles.splice(i, 1);
            continue;
          }
          const bxPos = innerX + b.xNorm * innerW;
          const byPos = surfaceY + b.yNorm * liquidH;
          ctx.beginPath();
          ctx.arc(bxPos, byPos, b.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.55})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha})`;
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }

        ctx.restore(); // end liquid clip

        // 3E) Crisp specular meniscus highlight rim on top of the liquid
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const steps = 44;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = innerX + t * innerW;
          const distFromCenter = Math.abs(t - 0.5) * 2;
          const funnel =
            vortexDepth * Math.exp(-Math.pow(distFromCenter * 2.35, 2));
          const edgeRise =
            vortexDepth * 0.18 * Math.pow(distFromCenter, 2);
          const pourWave = pour
            ? Math.sin(distFromCenter * 11 - anim.ripplePhase) * 2.4
            : 0;
          const churnWave =
            s.rpm > 1000
              ? Math.sin(t * 20 + anim.swirlPhase * 3.1) * 3.6
              : spinActive
                ? Math.sin(t * 10 + anim.swirlPhase * 1.6) * 0.9 * rpmNorm
                : 0;
          const py = surfaceY + funnel - edgeRise + pourWave + churnWave;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 4) White PTFE Magnetic Stir Bar resting / spinning smoothly at beaker bottom
      if (s.stirBarInBeaker) {
        const barCenterY =
          innerBottom - 10 - anim.barDropY * (beakerH - 42);
        const barFullLen = 54;
        const barHeight = 13;
        const cosA = Math.cos(anim.barAngle);
        const sinA = Math.sin(anim.barAngle);
        const visibleLen = Math.max(barHeight, Math.abs(cosA) * barFullLen);

        // Motion blur halo when spinning fast
        if (s.rpm >= 200 && anim.barDropY === 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rpmNorm * 0.22})`;
          ctx.beginPath();
          ctx.ellipse(w / 2, barCenterY, barFullLen * 0.56, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle contact shadow under PTFE bar
        ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.beginPath();
        ctx.ellipse(
          w / 2,
          barCenterY + 6,
          visibleLen * 0.5,
          3.2,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // White glossy PTFE capsule body
        const barGrad = ctx.createLinearGradient(
          w / 2,
          barCenterY - barHeight / 2,
          w / 2,
          barCenterY + barHeight / 2
        );
        barGrad.addColorStop(0, '#FFFFFF');
        barGrad.addColorStop(0.55, '#F1F5F9');
        barGrad.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = barGrad;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(
          w / 2 - visibleLen / 2,
          barCenterY - barHeight / 2,
          visibleLen,
          barHeight,
          barHeight / 2
        );
        ctx.fill();
        ctx.stroke();

        // Central PTFE pivot ring accent
        ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.fillRect(w / 2 - 2 + sinA * 2, barCenterY - barHeight / 2 + 1, 4, barHeight - 2);
      }

      // 5) Submerged Glass pH Electrode inside the left interior (clear of right volumetric scale & central vortex)
      if (s.phProbeDipped) {
        const probeX = innerX + innerW * 0.25;
        const probeTopY = by - 8;
        const probeTipY = Math.min(innerBottom - 36, Math.max(by + 74, surfaceY + 52));

        // Frosted borosilicate electrode barrel
        const probeGrad = ctx.createLinearGradient(probeX - 7, 0, probeX + 7, 0);
        probeGrad.addColorStop(0, 'rgba(226, 232, 240, 0.9)');
        probeGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.96)');
        probeGrad.addColorStop(1, 'rgba(148, 163, 184, 0.85)');
        ctx.fillStyle = probeGrad;
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(probeX - 6.5, probeTopY, 13, probeTipY - probeTopY, 6);
        ctx.fill();
        ctx.stroke();

        // Inner Ag/AgCl reference core filament
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(probeX, probeTopY + 14);
        ctx.lineTo(probeX, probeTipY - 12);
        ctx.stroke();

        // Glass pH sensing bulb at tip
        ctx.fillStyle = 'rgba(16, 185, 129, 0.34)';
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.8)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(probeX, probeTipY, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Blue upper electrode cap collar
        ctx.fillStyle = '#0284C7';
        ctx.beginPath();
        ctx.roundRect(probeX - 8, probeTopY, 16, 22, 4);
        ctx.fill();
      }

      // 6) Active continuous reagent pouring stream & splash ripples
      if (pour) {
        const streamX = w * REAGENT_STREAM_X_RATIO[pour];
        const [sr, sg, sb] = REAGENT_STREAM_RGB[pour];
        const impactY = liquidH > 2 ? surfaceY + 4 : innerBottom - 2;

        // Glossy pouring stream
        const streamW = pour === 'methanol' || pour === 'water' ? 6.5 : 4.2;
        const streamGrad = ctx.createLinearGradient(
          streamX - streamW,
          0,
          streamX + streamW,
          0
        );
        streamGrad.addColorStop(0, `rgba(${sr}, ${sg}, ${sb}, 0.35)`);
        streamGrad.addColorStop(0.5, `rgba(255, 255, 255, 0.92)`);
        streamGrad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0.75)`);
        ctx.fillStyle = streamGrad;
        ctx.beginPath();
        ctx.moveTo(streamX - streamW * 0.55, 0);
        ctx.lineTo(streamX + streamW * 0.55, 0);
        ctx.lineTo(streamX + streamW * 0.38, impactY);
        ctx.lineTo(streamX - streamW * 0.38, impactY);
        ctx.closePath();
        ctx.fill();

        // Splash ripple ellipse at liquid surface
        const rippleR = 8 + ((anim.ripplePhase * 3.5) % 18);
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.15, 0.85 - rippleR / 28)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(streamX, impactY, rippleR, rippleR * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Spawn tiny splash droplets
        if (Math.random() < 0.55 && anim.splashes.length < 18) {
          anim.splashes.push({
            x: streamX + (Math.random() - 0.5) * 8,
            y: impactY,
            vx: (Math.random() - 0.5) * 65,
            vy: -38 - Math.random() * 48,
            life: 0.35,
            color: `rgba(${sr}, ${sg}, ${sb}, 0.9)`,
          });
        }
      }

      // High-RPM surface splashing droplets (>1000 RPM)
      if (s.rpm > MOBILE_PHASE_TARGETS.maxSafeRpm && spinActive && liquidH > 20) {
        if (Math.random() < 0.45 && anim.splashes.length < 22) {
          anim.splashes.push({
            x: innerX + innerW * (0.2 + Math.random() * 0.6),
            y: surfaceY,
            vx: (Math.random() - 0.5) * 75,
            vy: -42 - Math.random() * 55,
            life: 0.38,
            color: 'rgba(186, 230, 253, 0.9)',
          });
        }
      }

      for (let i = anim.splashes.length - 1; i >= 0; i--) {
        const d = anim.splashes[i];
        d.life -= dt;
        d.vy += 260 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.life <= 0) {
          anim.splashes.splice(i, 1);
          continue;
        }
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // end inner beaker clip

      // 7) Borosilicate Glass Foreground Highlights, Volumetric Graduations & Spout Rim
      // Crisp volumetric markings (20, 40, 60, 80, 100, 120 mL)
      ctx.save();
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const marks = [20, 40, 60, 80, 100, 120];
      for (const ml of marks) {
        const frac = ml / MOBILE_PHASE_TARGETS.maxBeakerCapacityMl;
        const my = innerBottom - frac * usableLiquidH;
        const isTarget100 = ml === 100;
        const isTarget60 = ml === 60;
        const tickLen = isTarget100 ? 22 : isTarget60 ? 18 : 12;

        ctx.strokeStyle = isTarget100
          ? 'rgba(14, 165, 233, 0.92)'
          : 'rgba(71, 85, 105, 0.55)';
        ctx.lineWidth = isTarget100 ? 2 : 1.25;
        ctx.beginPath();
        ctx.moveTo(bx + beakerW - 14 - tickLen, my);
        ctx.lineTo(bx + beakerW - 14, my);
        ctx.stroke();

        ctx.fillStyle = isTarget100
          ? 'rgba(2, 132, 199, 0.95)'
          : 'rgba(71, 85, 105, 0.72)';
        ctx.fillText(`${ml}`, bx + beakerW - 18 - tickLen, my);
      }

      // Subtle "BORO 3.3 · 150mL" laboratory glass print on left wall
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.fillText('BORO 3.3', bx + 16, by + 44);
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.fillText('150 mL', bx + 16, by + 56);

      // Vertical glossy borosilicate left & right specular glass reflections
      const leftGloss = ctx.createLinearGradient(bx + 10, 0, bx + 28, 0);
      leftGloss.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
      leftGloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = leftGloss;
      ctx.fillRect(bx + 10, by + 16, 18, beakerH - 32);

      const rightGloss = ctx.createLinearGradient(
        bx + beakerW - 22,
        0,
        bx + beakerW - 8,
        0
      );
      rightGloss.addColorStop(0, 'rgba(255, 255, 255, 0)');
      rightGloss.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
      ctx.fillStyle = rightGloss;
      ctx.fillRect(bx + beakerW - 22, by + 16, 14, beakerH - 32);

      // Outer borosilicate glass wall stroke + top flared lip & left pouring spout
      ctx.strokeStyle =
        highlight !== null
          ? 'rgba(14, 165, 233, 0.95)'
          : 'rgba(148, 163, 184, 0.85)';
      ctx.lineWidth = highlight !== null ? 3 : 2.2;
      roundBottomBeakerPath(ctx, bx, by, beakerW, beakerH, 18);
      ctx.stroke();

      // Flared top glass rim ellipse + subtle spout notch
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.strokeStyle =
        highlight !== null
          ? 'rgba(14, 165, 233, 0.95)'
          : 'rgba(148, 163, 184, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(w / 2, by + 2, beakerW / 2 + 4, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Drop-zone animated cyan halo ring when dragging PTFE bar or pH probe over beaker
      if (highlight !== null) {
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.72)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.ellipse(w / 2, by + 2, beakerW / 2 + 12, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
      ctx.restore();

      const shouldKeepAnimating =
        pour !== null ||
        (s.stirBarInBeaker && s.rpm > 0) ||
        s.bubbleIntensity > 0.01 ||
        anim.barDropY > 0.001 ||
        anim.splashes.length > 0 ||
        anim.bubbles.length > 0;

      if (shouldKeepAnimating) {
        rafId = requestAnimationFrame(draw);
      }
    }

    scheduleDraw();
    return () => {
      scheduleDrawRef.current = null;
      if (rafId !== 0) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="mobile-phase-beaker-canvas"
      className="w-full h-full block pointer-events-none"
    />
  );
}

function roundBottomBeakerPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}
