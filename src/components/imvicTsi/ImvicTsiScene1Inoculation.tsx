import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  ImvicToolId,
  ImvicTsiState,
  WIRE_AMBIENT_TEMP_C,
  WIRE_SAFE_TEMP_C,
  areAllFiveTubesInoculated,
  countInoculatedTubes,
  getImvicOrganismProfile,
  isToolReadyForColony,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  Rect2D,
  clientToSvgPoint,
  distance2D,
  isPointInRect,
} from '../../utils/kineticPointer';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import { ImvicTubeVisual } from './ImvicTubeVisual';

export interface ImvicTsiScene1InoculationProps {
  state: ImvicTsiState;
  onToggleBurner: () => void;
  onHeatTool: (
    toolId: ImvicToolId,
    deltaProgress: number
  ) => 'heating' | 'sterilized' | 'burner-off';
  onCoolTool: (toolId: ImvicToolId, deltaTempC: number) => void;
  onPickColony: (
    toolId: ImvicToolId
  ) => 'picked' | 'hot-killed' | 'unsterile' | 'already-loaded';
  onSwirlBroth: (
    tube: 'tryptone' | 'mr' | 'vp',
    toolId: ImvicToolId,
    deltaProgress: number
  ) => 'swirling' | 'inoculated' | 'need-loop' | 'no-colony' | 'hot-wire' | 'already-done';
  onStreakCitrate: (
    toolId: ImvicToolId,
    deltaProgress: number,
    isInButtZone: boolean
  ) => 'streaking' | 'inoculated' | 'stab-mistake' | 'need-needle' | 'no-colony' | 'already-done';
  onInoculateTsi: (
    toolId: ImvicToolId,
    action: { kind: 'stab'; depthPct: number } | { kind: 'streak'; deltaProgress: number }
  ) =>
    | 'stabbing'
    | 'stabbed'
    | 'streaking'
    | 'complete'
    | 'stab-first'
    | 'need-needle'
    | 'no-colony'
    | 'already-done';
  onIncubateRack: () => 'incubated' | 'incomplete-tubes' | 'already-incubated';
  onProceedToReagents: () => void;
  onWarn: (msg: string) => void;
}

type DragTarget = 'loop' | 'needle' | 'rack';

interface ActiveDrag {
  kind: DragTarget;
  pos: Point2D;
}

const DESKTOP_VB = { width: 840, height: 420 };

/**
 * Scene 1 — Aseptic Inoculation (IMViC 5-Tube Rack, TSI Stab-and-Streak & 35–37 °C Incubator).
 * 100% Zero-Button Tactile Lab Policy:
 * - Physical Bunsen burner gas switch (allowed HARDWARE_SWITCH).
 * - Flame loop/needle in blue inner cone until red-hot (100%), cool briefly in air.
 * - Pick colony from Unknown Isolate plate -> swirl Loop in Tryptone, MR, VP broths.
 * - Pick colony with Straight Needle -> fishtail streak Simmons Citrate slant (no butt stab).
 * - Pick colony with Straight Needle -> deep stab TSI butt (~5 mm from bottom) + fishtail slant streak.
 * - Drag entire 5-Tube Rack into 35–37 °C Incubator.
 */
export function ImvicTsiScene1Inoculation({
  state,
  onToggleBurner,
  onHeatTool,
  onCoolTool,
  onPickColony,
  onSwirlBroth,
  onStreakCitrate,
  onInoculateTsi,
  onIncubateRack,
  onProceedToReagents,
  onWarn,
}: ImvicTsiScene1InoculationProps) {
  const { lang, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;
  const isPortrait = useIsPortraitBench();

  const profile = getImvicOrganismProfile(state.targetOrganism);
  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_VB.width;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_VB.height;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  dragRef.current = drag;

  const lastPtRef = useRef<Point2D | null>(null);
  const warnThrottleRef = useRef(0);

  const allInoculated = areAllFiveTubesInoculated(state);
  const inoculatedCount = countInoculatedTubes(state);

  const layout = useMemo(() => {
    if (isPortrait) {
      // Top Zone (~58%): 5-Tube Rack (y: 16..230) + Incubator Bay right below/beside (y: 238..318)
      // Bottom Zone (~42%): 2x2 Thumb-friendly Tools Tray (y: 326..548)
      return {
        rackRect: { x: 14, y: 16, width: 392, height: 210 } as Rect2D,
        tubeTopY: 66,
        tubeW: 36,
        tubeH: 112,
        tubes: {
          tryptone: { x: 56, y: 122 },
          mr: { x: 133, y: 122 },
          vp: { x: 210, y: 122 },
          citrate: { x: 287, y: 122 },
          tsi: { x: 364, y: 122 },
        },
        incubatorRect: { x: 14, y: 234, width: 392, height: 82 } as Rect2D,
        trayRect: { x: 14, y: 324, width: 392, height: 224 } as Rect2D,
        burnerCard: { x: 24, y: 334, width: 180, height: 96 } as Rect2D,
        flameZone: { x: 46, y: 336, width: 78, height: 62 } as Rect2D,
        burnerSwitch: { x: 128, y: 364, width: 66, height: 32 } as Rect2D,
        plateCard: { x: 216, y: 334, width: 180, height: 96 } as Rect2D,
        plateCenter: { x: 274, y: 382 },
        loopCard: { x: 24, y: 440, width: 180, height: 98 } as Rect2D,
        loopHome: { x: 114, y: 478 },
        needleCard: { x: 216, y: 440, width: 180, height: 98 } as Rect2D,
        needleHome: { x: 306, y: 478 },
      };
    }

    // Desktop Landscape (840 x 420)
    return {
      rackRect: { x: 18, y: 18, width: 576, height: 236 } as Rect2D,
      tubeTopY: 72,
      tubeW: 40,
      tubeH: 126,
      tubes: {
        tryptone: { x: 86, y: 135 },
        mr: { x: 196, y: 135 },
        vp: { x: 306, y: 135 },
        citrate: { x: 416, y: 135 },
        tsi: { x: 526, y: 135 },
      },
      incubatorRect: { x: 610, y: 18, width: 212, height: 236 } as Rect2D,
      trayRect: { x: 18, y: 270, width: 804, height: 134 } as Rect2D,
      burnerCard: { x: 30, y: 282, width: 186, height: 110 } as Rect2D,
      flameZone: { x: 52, y: 282, width: 84, height: 74 } as Rect2D,
      burnerSwitch: { x: 142, y: 324, width: 64, height: 34 } as Rect2D,
      plateCard: { x: 228, y: 282, width: 186, height: 110 } as Rect2D,
      plateCenter: { x: 284, y: 336 },
      loopCard: { x: 426, y: 282, width: 186, height: 110 } as Rect2D,
      loopHome: { x: 519, y: 326 },
      needleCard: { x: 624, y: 282, width: 186, height: 110 } as Rect2D,
      needleHome: { x: 717, y: 326 },
    };
  }, [isPortrait]);

  const safeWarn = useCallback(
    (msg: string) => {
      const now = Date.now();
      if (now - warnThrottleRef.current > 1100) {
        warnThrottleRef.current = now;
        labAudio.playFailureTone();
        onWarn(msg);
      }
    },
    [onWarn]
  );

  const safeCapture = (pointerId: number) => {
    try {
      svgRef.current?.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic capture rejections
    }
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  // Continuous heating in flame & natural air cooling loop (120ms tick)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cur = dragRef.current;
      const inFlameLoop =
        cur?.kind === 'loop' && state.burnerOn && isPointInRect(cur.pos, layout.flameZone);
      const inFlameNeedle =
        cur?.kind === 'needle' && state.burnerOn && isPointInRect(cur.pos, layout.flameZone);

      if (inFlameLoop) {
        const res = onHeatTool('loop', 24);
        if (res === 'sterilized') labAudio.playPipetteSnap();
      } else if (state.tools.loop.tempC > WIRE_AMBIENT_TEMP_C) {
        onCoolTool('loop', 140);
      }

      if (inFlameNeedle) {
        const res = onHeatTool('needle', 24);
        if (res === 'sterilized') labAudio.playPipetteSnap();
      } else if (state.tools.needle.tempC > WIRE_AMBIENT_TEMP_C) {
        onCoolTool('needle', 140);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [
    state.burnerOn,
    state.tools.loop.tempC,
    state.tools.needle.tempC,
    layout.flameZone,
    onHeatTool,
    onCoolTool,
  ]);

  const handleStartDrag = (kind: DragTarget) => (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (state.incubationComplete) return;
    if (kind === 'rack' && !allInoculated) return;
    safeCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvgPt(e);
    lastPtRef.current = pt;
    setDrag({ kind, pos: pt });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);
    const prev = lastPtRef.current ?? pt;
    const moveDist = distance2D(pt, prev);
    lastPtRef.current = pt;

    if (cur.kind === 'loop' || cur.kind === 'needle') {
      const toolId: ImvicToolId = cur.kind;

      // 1. Flame warning if dragged over burner while off
      if (!state.burnerOn && isPointInRect(pt, layout.flameZone)) {
        safeWarn(
          isAr
            ? 'أشعل موقد بنزن أولاً عبر مفتاح الغاز لتعقيم العروة والإبرة باللهب الأزرق.'
            : 'Turn on the Bunsen burner gas switch first to flame-sterilize the wire.'
        );
      }

      // 2. Pick colony from Unknown Isolate Plate
      if (distance2D(pt, layout.plateCenter) <= (isPortrait ? 38 : 44)) {
        const res = onPickColony(toolId);
        if (res === 'picked') {
          labAudio.playPipetteSnap();
        } else if (res === 'hot-killed') {
          safeWarn(
            isAr
              ? 'السلك لا يزال متوهجاً وحاراً! ارفعه في الهواء ليبرد ثانيةً قبل لمس المستعمرة حتى لا تموت البكتيريا.'
              : 'Wire is still red-hot! Let it cool in air for a moment before touching the colony or heat kills the cells.'
          );
        } else if (res === 'unsterile') {
          safeWarn(
            isAr
              ? 'مخالفة تعقيم! التقطت المستعمرة دون تعقيم السلك باللهب الأزرق أولاً — عقّم السلك باللهب.'
              : 'Aseptic warning! Always flame-sterilize the wire in the blue Bunsen cone before picking a colony.'
          );
        }
      }

      // 3. Broth Tubes (Tryptone, MR, VP) — swirl side-to-side with Inoculating Loop
      const brothKeys: readonly ('tryptone' | 'mr' | 'vp')[] = ['tryptone', 'mr', 'vp'];
      for (const bKey of brothKeys) {
        const tPos = layout.tubes[bKey];
        const inTube =
          Math.abs(pt.x - tPos.x) <= layout.tubeW * 0.72 &&
          pt.y >= layout.tubeTopY - 8 &&
          pt.y <= layout.tubeTopY + layout.tubeH + 10;
        if (inTube && moveDist >= 3) {
          const res = onSwirlBroth(bKey, toolId, Math.max(14, moveDist * 1.9));
          if (res === 'inoculated') {
            labAudio.playLiquidPour();
          } else if (res === 'need-loop') {
            safeWarn(
              isAr
                ? 'استخدم عروة التلقيح (Loop) لتلقيح المرق السائل (Tryptone / MR / VP)، واحتفظ بالإبرة للآغار المائل.'
                : 'Use the Inoculating Loop for liquid broths (Tryptone, MR, VP) — reserve the Straight Needle for slants.'
            );
          } else if (res === 'no-colony') {
            safeWarn(
              isAr
                ? 'التقط مستعمرة من طبق العزلة المجهولة بالعروة المعقّمة أولاً.'
                : 'Pick a fresh colony from the Unknown Isolate plate with your sterilized loop first.'
            );
          } else if (res === 'hot-wire') {
            safeWarn(
              isAr
                ? 'انتظر لحظة حتى يبرد السلك قبل غمسه في المرق.'
                : 'Allow the wire to cool before dipping into the broth.'
            );
          }
        }
      }

      // 4. Simmons Citrate Slant — Aerobic Fishtail Streak ONLY (No Butt Stab!)
      const citPos = layout.tubes.citrate;
      const inCitrate =
        Math.abs(pt.x - citPos.x) <= layout.tubeW * 0.75 &&
        pt.y >= layout.tubeTopY - 6 &&
        pt.y <= layout.tubeTopY + layout.tubeH + 8;
      if (inCitrate && moveDist >= 3) {
        const buttThresholdY = layout.tubeTopY + layout.tubeH * 0.68;
        const movingDownward = prev ? pt.y - prev.y > 1.5 : false;
        const inButtZone = pt.y > buttThresholdY && movingDownward;
        if (pt.y <= buttThresholdY || inButtZone) {
          const res = onStreakCitrate(toolId, Math.max(14, moveDist * 1.8), inButtZone);
          if (res === 'inoculated') {
            labAudio.playPipetteSnap();
          } else if (res === 'stab-mistake') {
          safeWarn(
            isAr
              ? 'لا تطعن قعر سترات سيمونز! استهلاك السترات هوائي — خطّط السطح المائل فقط بحركة متعرّجة (Fishtail).'
              : 'Do NOT stab the Simmons Citrate butt! Citrate utilization is aerobic — fishtail-streak the upper slant only.'
          );
        } else if (res === 'need-needle') {
          safeWarn(
            isAr
              ? 'استخدم الإبرة المستقيمة المعقّمة (Needle) لتخطيط سطح سترات سيمونز المائل.'
              : 'Use the sterilized Straight Needle to fishtail-streak the Simmons Citrate slant.'
          );
        } else if (res === 'no-colony') {
            safeWarn(
              isAr
                ? 'التقط مستعمرة بالإبرة المستقيمة من طبق العزلة أولاً.'
                : 'Pick a colony with the Straight Needle from the Unknown Isolate plate first.'
            );
          }
        }
      }

      // 5. TSI Agar Slant — Deep Butt Stab (~5 mm from bottom), THEN Aerobic Fishtail Slant Streak
      const tsiPos = layout.tubes.tsi;
      const inTsi =
        Math.abs(pt.x - tsiPos.x) <= layout.tubeW * 0.78 &&
        pt.y >= layout.tubeTopY - 6 &&
        pt.y <= layout.tubeTopY + layout.tubeH + 10;
      if (inTsi && moveDist >= 2.5) {
        const slantBottomY = layout.tubeTopY + layout.tubeH * 0.56;
        const buttBottomY = layout.tubeTopY + layout.tubeH * 0.92;
        if (!state.tsiStabbed) {
          // Track downward vertical stab into butt
          const depthPct = Math.max(
            0,
            Math.min(100, ((pt.y - slantBottomY) / (buttBottomY - slantBottomY)) * 100)
          );
          if (pt.y > slantBottomY - 8) {
            const res = onInoculateTsi(toolId, { kind: 'stab', depthPct });
            if (res === 'stabbed') {
              labAudio.playPipetteSnap();
            } else if (res === 'need-needle') {
              safeWarn(
                isAr
                  ? 'استخدم الإبرة المستقيمة (Needle) لطعن قعر وسط TSI ثم تخطيط السطح المائل.'
                  : 'Use the Straight Needle to stab the TSI butt and fishtail-streak the slant.'
              );
            } else if (res === 'no-colony') {
              safeWarn(
                isAr
                  ? 'التقط مستعمرة بالإبرة المستقيمة المعقّمة قبل طعن وسط TSI.'
                  : 'Pick a colony with the sterilized Straight Needle before stabbing TSI.'
              );
            }
          }
        } else if (!state.tsiStreaked) {
          // Fishtail zigzag across the upper slanted surface
          if (pt.y <= slantBottomY + 14) {
            const res = onInoculateTsi(toolId, {
              kind: 'streak',
              deltaProgress: Math.max(15, moveDist * 1.9),
            });
            if (res === 'complete') {
              labAudio.playPipetteSnap();
            }
          }
        }
      }
    }

    setDrag({ kind: cur.kind, pos: pt });
  };

  const handleFinishDrag = (e?: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    if (e && svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    if (cur.kind === 'rack' && isPointInRect(cur.pos, layout.incubatorRect)) {
      const res = onIncubateRack();
      if (res === 'incubated') {
        labAudio.playPipetteSnap();
      }
    }
    lastPtRef.current = null;
    setDrag(null);
  };

  // Visual wire color based on temperature
  const wireColor = (tempC: number, sterile: boolean) => {
    if (tempC >= 520) return '#F97316';
    if (tempC >= 200) return '#EF4444';
    return sterile ? '#38BDF8' : '#64748B';
  };

  const loopPos = drag?.kind === 'loop' ? drag.pos : layout.loopHome;
  const needlePos = drag?.kind === 'needle' ? drag.pos : layout.needleHome;
  const draggingRack = drag?.kind === 'rack';

  const tubeMeta: Array<{
    id: 'tryptone' | 'mr' | 'vp' | 'citrate' | 'tsi';
    label: string;
    subAr: string;
    subEn: string;
    done: boolean;
    pct: number;
  }> = [
    {
      id: 'tryptone',
      label: 'Indole',
      subAr: state.tryptoneInoculated ? 'ملقّح ✓' : 'مرق',
      subEn: state.tryptoneInoculated ? 'Done ✓' : 'Broth',
      done: state.tryptoneInoculated,
      pct: state.tryptoneSwirlPct,
    },
    {
      id: 'mr',
      label: 'MR',
      subAr: state.mrInoculated ? 'ملقّح ✓' : 'مرق',
      subEn: state.mrInoculated ? 'Done ✓' : 'Broth',
      done: state.mrInoculated,
      pct: state.mrSwirlPct,
    },
    {
      id: 'vp',
      label: 'VP',
      subAr: state.vpInoculated ? 'ملقّح ✓' : 'مرق',
      subEn: state.vpInoculated ? 'Done ✓' : 'Broth',
      done: state.vpInoculated,
      pct: state.vpSwirlPct,
    },
    {
      id: 'citrate',
      label: 'Citrate',
      subAr: state.citrateInoculated ? 'مخطّط ✓' : 'مائل',
      subEn: state.citrateInoculated ? 'Done ✓' : 'Slant',
      done: state.citrateInoculated,
      pct: state.citrateStreakPct,
    },
    {
      id: 'tsi',
      label: 'TSI',
      subAr:
        state.tsiStabbed && state.tsiStreaked
          ? 'مكتمل ✓'
          : state.tsiStabbed
            ? 'خطّط المائل'
            : 'طعن+تخطيط',
      subEn:
        state.tsiStabbed && state.tsiStreaked
          ? 'Done ✓'
          : state.tsiStabbed
            ? 'Streak Slant'
            : 'Stab+Streak',
      done: state.tsiStabbed && state.tsiStreaked,
      pct: state.tsiStabbed ? 50 + state.tsiStreakPct * 0.5 : state.tsiStabDepthPct * 0.5,
    },
  ];

  const loopReady = isToolReadyForColony(state.tools.loop);
  const needleReady = isToolReadyForColony(state.tools.needle);

  return (
    <div
      data-testid="imvic-scene-1"
      className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col items-center justify-between gap-2 select-none"
    >
      <div className="flex-1 min-h-0 w-full flex items-center justify-center rounded-2xl bg-white/90 border border-slate-200/90 shadow-xs overflow-hidden p-1.5 sm:p-2">
        <svg
          ref={svgRef}
          direction="ltr"
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full touch-none select-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleFinishDrag}
          onPointerCancel={handleFinishDrag}
        >
          {/* ==================== TOP ZONE: 5-TUBE RACK ==================== */}
          <g
            data-testid="imvic-rack-draggable"
            data-tour="imvic-tube-rack"
            onPointerDown={allInoculated && !state.incubationComplete ? handleStartDrag('rack') : undefined}
            opacity={state.rackInIncubator ? 0.35 : 1}
            style={{
              cursor:
                allInoculated && !state.incubationComplete
                  ? draggingRack
                    ? 'grabbing'
                    : 'grab'
                  : 'default',
            }}
          >
            <rect
              x={layout.rackRect.x}
              y={layout.rackRect.y}
              width={layout.rackRect.width}
              height={layout.rackRect.height}
              rx="18"
              fill="#F8FAFC"
              stroke={allInoculated && !state.incubationComplete ? '#10B981' : '#CBD5E1'}
              strokeWidth={allInoculated && !state.incubationComplete ? '2.4' : '1.6'}
              strokeDasharray={allInoculated && !state.incubationComplete ? '7 4' : undefined}
            />

            {/* Rack Header */}
            <text
              x={layout.rackRect.x + layout.rackRect.width / 2}
              y={layout.rackRect.y + 24}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize={isPortrait ? '14' : '15'}
              fontWeight="800"
            >
              {allInoculated && !state.incubationComplete
                ? isAr
                  ? 'اكتمل التلقيح (5/5) — اسحب الحامل إلى الحاضنة 35–37 °C'
                  : 'All 5 Inoculated (5/5) — Drag Rack into 35–37 °C Incubator'
                : isAr
                  ? `حامل أنابيب IMViC و TSI (${inoculatedCount}/5)`
                  : `IMViC & TSI 5-Tube Rack (${inoculatedCount}/5)`}
            </text>

            {/* Horizontal Wooden/Polymer Rack Crossbars */}
            <rect
              x={layout.rackRect.x + 14}
              y={layout.tubeTopY + layout.tubeH - 18}
              width={layout.rackRect.width - 28}
              height="12"
              rx="4"
              fill="#E2E8F0"
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            <rect
              x={layout.rackRect.x + 14}
              y={layout.tubeTopY + 18}
              width={layout.rackRect.width - 28}
              height="8"
              rx="3"
              fill="#E2E8F0"
              stroke="#94A3B8"
              strokeWidth="1"
            />

            {/* 5 Interactive Tubes */}
            {tubeMeta.map((tm) => {
              const tPos = layout.tubes[tm.id];
              return (
                <g key={tm.id} data-testid={`imvic-s1-tube-${tm.id}`}>
                  <ImvicTubeVisual
                    tubeId={tm.id}
                    state={state}
                    profile={profile}
                    cx={tPos.x}
                    topY={layout.tubeTopY}
                    width={layout.tubeW}
                    height={layout.tubeH}
                    incubated={false}
                    idPrefix="s1"
                  />
                  {/* Primary Tube Label (>= 14px equivalent) */}
                  <text
                    x={tPos.x}
                    y={layout.tubeTopY + layout.tubeH + 17}
                    textAnchor="middle"
                    direction="ltr"
                    unicodeBidi="isolate"
                    fill="#0F172A"
                    fontSize={isPortrait ? '13.5' : '14.5'}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="800"
                  >
                    {tm.label}
                  </text>
                  {/* Sub-status Label */}
                  <text
                    x={tPos.x}
                    y={layout.tubeTopY + layout.tubeH + 33}
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    unicodeBidi="isolate"
                    fill={tm.done ? '#047857' : '#475569'}
                    fontSize={isPortrait ? '11.5' : '12'}
                    fontWeight="700"
                  >
                    {isAr ? tm.subAr : tm.subEn}
                  </text>
                </g>
              );
            })}
          </g>

          {/* ==================== 35–37 °C INCUBATOR BAY ==================== */}
          <g data-testid="imvic-incubator-bay">
            <rect
              x={layout.incubatorRect.x}
              y={layout.incubatorRect.y}
              width={layout.incubatorRect.width}
              height={layout.incubatorRect.height}
              rx="18"
              fill={state.incubationComplete ? '#ECFDF5' : '#0F172A'}
              stroke={
                state.incubationComplete
                  ? '#10B981'
                  : allInoculated
                    ? '#38BDF8'
                    : '#334155'
              }
              strokeWidth={allInoculated && !state.incubationComplete ? '2.6' : '1.8'}
              strokeDasharray={allInoculated && !state.incubationComplete ? '6 4' : undefined}
            />
            {isPortrait ? (
              <g>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 30}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#047857' : '#38BDF8'}
                  fontSize="14.5"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  35–37 °C · 18–48 h
                </text>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 56}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#065F46' : '#E2E8F0'}
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {state.incubationComplete
                    ? isAr
                      ? 'اكتمل الحضن الدستوري ✓'
                      : 'Incubation Complete ✓'
                    : isAr
                      ? 'الحاضنة — اسحب الحامل هنا بعد التلقيح'
                      : 'Incubator — Drop inoculated rack here'}
                </text>
              </g>
            ) : (
              <g>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 34}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#065F46' : '#F8FAFC'}
                  fontSize="15"
                  fontWeight="800"
                >
                  {isAr ? 'حاضنة الأمعائيات' : 'Incubator Chamber'}
                </text>
                {/* Digital Temperature Readout */}
                <rect
                  x={layout.incubatorRect.x + 28}
                  y={layout.incubatorRect.y + 48}
                  width={layout.incubatorRect.width - 56}
                  height="40"
                  rx="10"
                  fill={state.incubationComplete ? '#D1FAE5' : '#1E293B'}
                  stroke={state.incubationComplete ? '#10B981' : '#38BDF8'}
                  strokeWidth="1.4"
                />
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 74}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#047857' : '#38BDF8'}
                  fontSize="17"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="800"
                >
                  35–37 °C
                </text>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 114}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#047857' : '#94A3B8'}
                  fontSize="12"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  TSI/Ind: 18–24 h
                </text>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 132}
                  textAnchor="middle"
                  direction="ltr"
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#047857' : '#94A3B8'}
                  fontSize="12"
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight="700"
                >
                  MR/VP/Cit: 24–48 h
                </text>
                <text
                  x={layout.incubatorRect.x + layout.incubatorRect.width / 2}
                  y={layout.incubatorRect.y + 186}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="isolate"
                  fill={state.incubationComplete ? '#047857' : '#E2E8F0'}
                  fontSize="13.5"
                  fontWeight="800"
                >
                  {state.incubationComplete
                    ? isAr
                      ? 'اكتمل الحضن ✓'
                      : 'Incubation Done ✓'
                    : allInoculated
                      ? isAr
                        ? 'اسحب الحامل هنا ⬇'
                        : 'Drop Rack Here ⬇'
                      : isAr
                        ? 'بانتظار 5 أنابيب'
                        : 'Awaiting 5 Tubes'}
                </text>
              </g>
            )}
          </g>

          {/* ==================== BOTTOM TRAY: BURNER, PLATE, LOOP, NEEDLE ==================== */}
          <rect
            x={layout.trayRect.x}
            y={layout.trayRect.y}
            width={layout.trayRect.width}
            height={layout.trayRect.height}
            rx="18"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* 1. BUNSEN BURNER WITH PHYSICAL GAS SWITCH */}
          <g data-testid="imvic-bunsen-burner" data-tour="imvic-burner">
            <rect
              x={layout.burnerCard.x}
              y={layout.burnerCard.y}
              width={layout.burnerCard.width}
              height={layout.burnerCard.height}
              rx="14"
              fill="#FFFFFF"
              stroke={state.burnerOn ? '#0284C7' : '#CBD5E1'}
              strokeWidth={state.burnerOn ? '2.2' : '1.5'}
            />
            {/* Burner Base & Barrel */}
            <rect
              x={layout.burnerCard.x + 28}
              y={layout.burnerCard.y + (isPortrait ? 72 : 82)}
              width="58"
              height="10"
              rx="4"
              fill="#475569"
            />
            <rect
              x={layout.burnerCard.x + 51}
              y={layout.burnerCard.y + (isPortrait ? 44 : 50)}
              width="12"
              height="32"
              rx="2"
              fill="#64748B"
              stroke="#334155"
              strokeWidth="1.2"
            />
            {/* Animated Blue Inner Flame Cone when Burner is Lit */}
            {state.burnerOn && (
              <g pointerEvents="none">
                <path
                  d={`M ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 8 : 10)}
                     C ${layout.burnerCard.x + 71} ${layout.burnerCard.y + (isPortrait ? 24 : 30)}
                       ${layout.burnerCard.x + 67} ${layout.burnerCard.y + (isPortrait ? 42 : 48)}
                       ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 44 : 50)}
                     C ${layout.burnerCard.x + 47} ${layout.burnerCard.y + (isPortrait ? 42 : 48)}
                       ${layout.burnerCard.x + 43} ${layout.burnerCard.y + (isPortrait ? 24 : 30)}
                       ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 8 : 10)} Z`}
                  fill="#0EA5E9"
                  fillOpacity="0.45"
                />
                <path
                  d={`M ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 20 : 24)}
                     C ${layout.burnerCard.x + 64} ${layout.burnerCard.y + (isPortrait ? 32 : 36)}
                       ${layout.burnerCard.x + 62} ${layout.burnerCard.y + (isPortrait ? 42 : 48)}
                       ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 44 : 50)}
                     C ${layout.burnerCard.x + 52} ${layout.burnerCard.y + (isPortrait ? 42 : 48)}
                       ${layout.burnerCard.x + 50} ${layout.burnerCard.y + (isPortrait ? 32 : 36)}
                       ${layout.burnerCard.x + 57} ${layout.burnerCard.y + (isPortrait ? 20 : 24)} Z`}
                  fill="#38BDF8"
                  fillOpacity="0.92"
                />
              </g>
            )}
            <text
              x={layout.burnerSwitch.x + layout.burnerSwitch.width / 2}
              y={layout.burnerCard.y + 22}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'موقد بنزن' : 'Bunsen'}
            </text>
            {/* Physical Hardware Gas Toggle Switch */}
            <g
              data-testid="imvic-burner-toggle"
              role="button"
              tabIndex={0}
              aria-label={isAr ? 'مفتاح غاز موقد بنزن' : 'Bunsen burner gas valve switch'}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                labAudio.playClick();
                onToggleBurner();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleBurner();
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={layout.burnerSwitch.x}
                y={layout.burnerSwitch.y}
                width={layout.burnerSwitch.width}
                height={layout.burnerSwitch.height}
                rx="8"
                fill={state.burnerOn ? '#0284C7' : '#334155'}
                stroke={state.burnerOn ? '#38BDF8' : '#64748B'}
                strokeWidth="1.6"
              />
              <text
                x={layout.burnerSwitch.x + layout.burnerSwitch.width / 2}
                y={layout.burnerSwitch.y + layout.burnerSwitch.height / 2 + 5}
                textAnchor="middle"
                direction="ltr"
                unicodeBidi="isolate"
                fill="#FFFFFF"
                fontSize="12"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {state.burnerOn ? 'ON' : 'OFF'}
              </text>
            </g>
          </g>

          {/* 2. UNKNOWN ISOLATE PETRI PLATE */}
          <g data-testid="imvic-isolate-plate" data-tour="imvic-isolate-plate">
            <rect
              x={layout.plateCard.x}
              y={layout.plateCard.y}
              width={layout.plateCard.width}
              height={layout.plateCard.height}
              rx="14"
              fill="#FFFFFF"
              stroke={
                (loopReady && !state.tools.loop.loadedWithColony) ||
                (needleReady && !state.tools.needle.loadedWithColony)
                  ? '#0284C7'
                  : '#CBD5E1'
              }
              strokeWidth="1.8"
            />
            <circle
              cx={layout.plateCenter.x}
              cy={layout.plateCenter.y}
              r={isPortrait ? 26 : 34}
              fill="#FEF3C7"
              stroke="#94A3B8"
              strokeWidth="2.2"
            />
            {/* Cream Gram-negative Isolate Colonies */}
            {[
              [-10, -8],
              [6, -10],
              [-4, 4],
              [10, 5],
              [-10, 10],
              [2, -2],
            ].map(([dx, dy], idx) => (
              <circle
                key={idx}
                cx={layout.plateCenter.x + dx}
                cy={layout.plateCenter.y + dy}
                r="3"
                fill="#FFFBEB"
                stroke="#D97706"
                strokeWidth="0.9"
              />
            ))}
            <text
              x={layout.plateCard.x + (isPortrait ? 132 : 138)}
              y={layout.plateCard.y + 32}
              textAnchor="middle"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="isolate"
              fill="#0F172A"
              fontSize="13.5"
              fontWeight="800"
            >
              {isAr ? 'عزلة مجهولة' : 'Unknown'}
            </text>
            <text
              x={layout.plateCard.x + (isPortrait ? 132 : 138)}
              y={layout.plateCard.y + 53}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#0369A1"
              fontSize="11.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              Gram (−) Rod
            </text>
            <text
              x={layout.plateCard.x + (isPortrait ? 132 : 138)}
              y={layout.plateCard.y + 72}
              textAnchor="middle"
              direction="ltr"
              unicodeBidi="isolate"
              fill="#64748B"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {profile.sampleCode}
            </text>
          </g>

          {/* 3. INOCULATING LOOP CARD */}
          <rect
            x={layout.loopCard.x}
            y={layout.loopCard.y}
            width={layout.loopCard.width}
            height={layout.loopCard.height}
            rx="14"
            fill="#FFFFFF"
            stroke={state.tools.loop.loadedWithColony ? '#10B981' : '#CBD5E1'}
            strokeWidth={state.tools.loop.loadedWithColony ? '2.2' : '1.5'}
          />
          <text
            x={layout.loopCard.x + layout.loopCard.width / 2}
            y={layout.loopCard.y + layout.loopCard.height - 26}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="13.5"
            fontWeight="800"
          >
            {isAr ? 'عروة التلقيح (Loop)' : 'Inoculating Loop'}
          </text>
          <text
            x={layout.loopCard.x + layout.loopCard.width / 2}
            y={layout.loopCard.y + layout.loopCard.height - 10}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={
              state.tools.loop.tempC > WIRE_SAFE_TEMP_C
                ? '#EA580C'
                : state.tools.loop.loadedWithColony
                  ? '#047857'
                  : state.tools.loop.sterile
                    ? '#0284C7'
                    : '#64748B'
            }
            fontSize="11.5"
            fontWeight="700"
          >
            {state.tools.loop.tempC > WIRE_SAFE_TEMP_C
              ? isAr
                ? 'ساخن — يبرد...'
                : 'Hot — Cooling...'
              : state.tools.loop.loadedWithColony
                ? isAr
                  ? 'محمّلة · حرّك بالمرق'
                  : 'Loaded · Swirl Broth'
                : state.tools.loop.sterile
                  ? isAr
                    ? 'معقّمة ✓ التقط مستعمرة'
                    : 'Sterile ✓ Pick Colony'
                  : isAr
                    ? 'عقّم باللهب · للمرق'
                    : 'Flame First · Broths'}
          </text>

          {/* 4. STRAIGHT INOCULATING NEEDLE CARD */}
          <rect
            x={layout.needleCard.x}
            y={layout.needleCard.y}
            width={layout.needleCard.width}
            height={layout.needleCard.height}
            rx="14"
            fill="#FFFFFF"
            stroke={state.tools.needle.loadedWithColony ? '#10B981' : '#CBD5E1'}
            strokeWidth={state.tools.needle.loadedWithColony ? '2.2' : '1.5'}
          />
          <text
            x={layout.needleCard.x + layout.needleCard.width / 2}
            y={layout.needleCard.y + layout.needleCard.height - 26}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill="#0F172A"
            fontSize="13.5"
            fontWeight="800"
          >
            {isAr ? 'إبرة مستقيمة (Needle)' : 'Straight Needle'}
          </text>
          <text
            x={layout.needleCard.x + layout.needleCard.width / 2}
            y={layout.needleCard.y + layout.needleCard.height - 10}
            textAnchor="middle"
            direction={isAr ? 'rtl' : 'ltr'}
            unicodeBidi="isolate"
            fill={
              state.tools.needle.tempC > WIRE_SAFE_TEMP_C
                ? '#EA580C'
                : state.tools.needle.loadedWithColony
                  ? '#047857'
                  : state.tools.needle.sterile
                    ? '#0284C7'
                    : '#64748B'
            }
            fontSize="11.5"
            fontWeight="700"
          >
            {state.tools.needle.tempC > WIRE_SAFE_TEMP_C
              ? isAr
                ? 'ساخن — يبرد...'
                : 'Hot — Cooling...'
              : state.tools.needle.loadedWithColony
                ? isAr
                  ? 'محمّلة · Citrate / TSI'
                  : 'Loaded · Citrate / TSI'
                : state.tools.needle.sterile
                  ? isAr
                    ? 'معقّمة ✓ التقط مستعمرة'
                    : 'Sterile ✓ Pick Colony'
                  : isAr
                    ? 'عقّم باللهب · للآغار'
                    : 'Flame First · Slants'}
          </text>

          {/* ==================== DRAGGABLE INOCULATING LOOP ==================== */}
          <g
            data-testid="imvic-tool-loop"
            transform={`translate(${loopPos.x}, ${loopPos.y})`}
            onPointerDown={handleStartDrag('loop')}
            opacity={state.incubationComplete ? 0.5 : 1}
            style={{
              cursor: state.incubationComplete
                ? 'default'
                : drag?.kind === 'loop'
                  ? 'grabbing'
                  : 'grab',
            }}
          >
            <rect x="-56" y="-26" width="112" height="44" fill="transparent" />
            <g transform={drag?.kind === 'loop' ? 'rotate(-75)' : 'rotate(0)'}>
              {/* Handle */}
              <rect x="6" y="-4" width="52" height="8" rx="4" fill="#0284C7" stroke="#0F172A" strokeWidth="1.2" />
              {/* Wire Shaft */}
              <line
                x1="-34"
                y1="0"
                x2="6"
                y2="0"
                stroke={wireColor(state.tools.loop.tempC, state.tools.loop.sterile)}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              {/* Loop Ring Tip */}
              <circle
                cx="-40"
                cy="0"
                r="6"
                fill={state.tools.loop.loadedWithColony ? '#FEF08A' : 'none'}
                stroke={wireColor(state.tools.loop.tempC, state.tools.loop.sterile)}
                strokeWidth="2.4"
              />
            </g>
          </g>

          {/* ==================== DRAGGABLE STRAIGHT NEEDLE ==================== */}
          <g
            data-testid="imvic-tool-needle"
            transform={`translate(${needlePos.x}, ${needlePos.y})`}
            onPointerDown={handleStartDrag('needle')}
            opacity={state.incubationComplete ? 0.5 : 1}
            style={{
              cursor: state.incubationComplete
                ? 'default'
                : drag?.kind === 'needle'
                  ? 'grabbing'
                  : 'grab',
            }}
          >
            <rect x="-56" y="-26" width="112" height="44" fill="transparent" />
            <g transform={drag?.kind === 'needle' ? 'rotate(-85)' : 'rotate(0)'}>
              {/* Handle */}
              <rect x="6" y="-4" width="52" height="8" rx="4" fill="#0F766E" stroke="#0F172A" strokeWidth="1.2" />
              {/* Straight Wire Tip (no loop ring!) */}
              <line
                x1="-44"
                y1="0"
                x2="6"
                y2="0"
                stroke={wireColor(state.tools.needle.tempC, state.tools.needle.sterile)}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {state.tools.needle.loadedWithColony && (
                <circle cx="-44" cy="0" r="3.4" fill="#FEF08A" stroke="#D97706" strokeWidth="1" />
              )}
            </g>
          </g>

          {/* ==================== FLOATING MINI RACK GHOST WHEN DRAGGING TO INCUBATOR ==================== */}
          {draggingRack && drag && (
            <g transform={`translate(${drag.pos.x}, ${drag.pos.y})`} pointerEvents="none">
              <rect
                x="-64"
                y="-34"
                width="128"
                height="68"
                rx="12"
                fill="#FFFFFF"
                fillOpacity="0.94"
                stroke="#0284C7"
                strokeWidth="2.4"
              />
              {[-40, -20, 0, 20, 40].map((dx, i) => (
                <rect
                  key={i}
                  x={dx - 5}
                  y="-20"
                  width="10"
                  height="38"
                  rx="5"
                  fill={i === 3 ? '#16A34A' : i === 4 ? '#E11D48' : '#FDE68A'}
                  stroke="#334155"
                  strokeWidth="1.3"
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* PROCEED TO SCENE 2 (CHEMICAL REAGENTS) */}
      {state.incubationComplete && (
        <div className="shrink-0 w-full max-w-md px-3 pb-1">
          <button
            type="button"
            data-testid="imvic-proceed-reagents-btn"
            onClick={() => {
              labAudio.playClick();
              onProceedToReagents();
            }}
            className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition-transform active:scale-[0.99]"
          >
            <span>
              {isAr
                ? 'المتابعة إلى إضافة الكواشف الكيميائية'
                : 'Proceed to Add Chemical Reagents'}
            </span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
