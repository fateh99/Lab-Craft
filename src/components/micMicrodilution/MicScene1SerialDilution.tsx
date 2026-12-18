import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  MIC_TRACKS,
  MIC_TWO_X_CONCENTRATIONS,
  MIC_WELL_IDS,
  MicMicrodilutionState,
  isScene1Complete,
} from '../../engine/micMicrodilutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';
import {
  Mic96WellMiniMap,
  MicMagnifiedWell,
  MicPipetteGraphic,
  getMagnifiedWellPositions,
} from './MicPlateVisuals';

export interface MicScene1SerialDilutionProps {
  state: MicMicrodilutionState;
  onAttachTip: () => void;
  onEjectToWaste: () => void;
  onAspirateCamhb: () => void;
  onDispenseCamhb: (wellIndex: number) => void;
  onAspirateStock: () => void;
  onDispenseStockA1: () => void;
  onAspirateSerial: (wellIndex: number) => void;
  onDispenseSerial: (wellIndex: number) => void;
  onPumpMixWell: (wellIndex: number) => void;
  onAdvanceToScene2: () => void;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/**
 * Scene 1 — 100% Zero-Button Tactile CAMHB Loading & 1:2 Two-Fold Serial Dilution (A1 -> A10 -> Waste).
 * Features:
 * - Compact 96-Well Mini-Map + Two Spacious 6-Well Magnified Banks (A1–A6 above A7–A12)
 * - Smooth glide-and-dispense for CAMHB (50 µL A2–A11, 100 µL A12)
 * - Fresh tip enforcement for 2× Antibiotic Stock (64 µg/mL -> A1)
 * - Authentic 1:2 serial dilution with 3-pump vertical mixing inside each well
 * - Critical final 50 µL discard from A10 -> Biohazard Waste Bin (flagging A10 -> GC mistake!)
 */
export function MicScene1SerialDilution({
  state,
  onAttachTip,
  onEjectToWaste,
  onAspirateCamhb,
  onDispenseCamhb,
  onAspirateStock,
  onDispenseStockA1,
  onAspirateSerial,
  onDispenseSerial,
  onPumpMixWell,
  onAdvanceToScene2,
}: MicScene1SerialDilutionProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const track = MIC_TRACKS[state.trackId];

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;
  const wellPositions = getMagnifiedWellPositions(isMobile);

  // Bottom Zone Station Coordinates
  const tipBoxPos = isMobile ? { x: 66, y: 396 } : { x: 112, y: 416 };
  const camhbPos = isMobile ? { x: 162, y: 396 } : { x: 274, y: 416 };
  const stockPos = isMobile ? { x: 258, y: 396 } : { x: 444, y: 416 };
  const wastePos = isMobile ? { x: 354, y: 396 } : { x: 618, y: 416 };
  const pipetteHome = isMobile ? { x: 210, y: 496 } : { x: 778, y: 404 };

  const [draggingPipette, setDraggingPipette] = useState(false);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);

  // Refs for clean cooldowns & vertical pump direction tracking
  const lastActionMsRef = useRef(0);
  const lastGcAlertMsRef = useRef(0);
  const lastPumpYRef = useRef<number | null>(null);
  const lastPumpDirRef = useRef<number>(0);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  const scene1Done = isScene1Complete(state);

  // Determine the single highlighted target well or station for subtle visual guidance
  const getActiveTargetWellIndex = (): number | null => {
    if (!state.camhbLoadedAll) {
      const nextUnfilled = state.wells.slice(1).find((w) => !w.hasCamhb);
      return nextUnfilled ? nextUnfilled.index : null;
    }
    if (!state.stockLoadedA1) return 0; // A1
    if (state.pendingMixWell !== null) return state.pendingMixWell;
    if (state.pipette.liquid === 'serial-50' && state.pipette.sourceWellIndex !== null) {
      return state.pipette.sourceWellIndex < 9 ? state.pipette.sourceWellIndex + 1 : null;
    }
    if (!state.final50DiscardedToWaste && state.serialCursor <= 9) {
      return state.serialCursor;
    }
    return null;
  };

  const activeTargetWell = getActiveTargetWellIndex();

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingPipette) return;
    const pt = toSvg(e);
    setDragPos(pt);

    // Pipette tip apex sits at (pt.x, pt.y + 4) while dragging (graphic shifted -54 in Y)
    const tip = { x: pt.x, y: pt.y + 4 };
    const now = Date.now();

    // 1. Check Bottom Stations (Tip Box, CAMHB Reservoir, 2× Stock Vial, Waste Bin)
    const hitRadius = isMobile ? 42 : 52;

    if (!state.pipette.hasTip && Math.hypot(tip.x - tipBoxPos.x, tip.y - tipBoxPos.y) < hitRadius) {
      if (now - lastActionMsRef.current > 320) {
        lastActionMsRef.current = now;
        onAttachTip();
      }
      return;
    }

    if (Math.hypot(tip.x - wastePos.x, tip.y - wastePos.y) < hitRadius) {
      // Allow ejecting tip when switching from CAMHB -> Stock OR discarding final 50 µL from A10!
      const isFinalA10Discard =
        state.pipette.liquid === 'serial-50' && state.pipette.sourceWellIndex === 9;
      const shouldEjectCamhbTip =
        state.camhbLoadedAll && !state.stockLoadedA1 && state.pipette.tipKind === 'camhb';
      if ((isFinalA10Discard || shouldEjectCamhbTip) && now - lastActionMsRef.current > 350) {
        lastActionMsRef.current = now;
        onEjectToWaste();
      }
      return;
    }

    if (
      state.pipette.hasTip &&
      !state.camhbLoadedAll &&
      state.pipette.liquid === 'empty' &&
      Math.hypot(tip.x - camhbPos.x, tip.y - camhbPos.y) < hitRadius
    ) {
      if (now - lastActionMsRef.current > 300) {
        lastActionMsRef.current = now;
        onAspirateCamhb();
      }
      return;
    }

    if (
      state.pipette.hasTip &&
      state.camhbLoadedAll &&
      !state.stockLoadedA1 &&
      state.pipette.liquid === 'empty' &&
      Math.hypot(tip.x - stockPos.x, tip.y - stockPos.y) < hitRadius
    ) {
      if (now - lastActionMsRef.current > 400) {
        lastActionMsRef.current = now;
        onAspirateStock();
      }
      return;
    }

    // 2. Check Magnified Active Row Wells (A1–A12)
    let hitWellIdx: number | null = null;
    for (let i = 0; i < wellPositions.length; i++) {
      const wp = wellPositions[i];
      if (Math.hypot(tip.x - wp.x, tip.y - wp.y) <= wp.r + 12) {
        hitWellIdx = i;
        break;
      }
    }

    if (hitWellIdx === null) {
      lastPumpYRef.current = null;
      lastPumpDirRef.current = 0;
      return;
    }

    // Phase 1A: Glide & dispense CAMHB into A2..A12
    if (state.pipette.liquid === 'camhb' && hitWellIdx >= 1 && hitWellIdx <= 11) {
      if (!state.wells[hitWellIdx].hasCamhb) {
        onDispenseCamhb(hitWellIdx);
      }
      return;
    }

    // Phase 1B: Dispense 100 µL of 2× Stock into A1
    if (state.pipette.liquid === 'stock' && hitWellIdx === 0 && !state.stockLoadedA1) {
      if (now - lastActionMsRef.current > 300) {
        lastActionMsRef.current = now;
        onDispenseStockA1();
      }
      return;
    }

    // Phase 1C: 1:2 Serial Dilution & Vertical 3-Pump Mixing
    if (state.camhbLoadedAll && state.stockLoadedA1 && !state.final50DiscardedToWaste) {
      // Mixing inside pendingMixWell via vertical up/down pumping (3 strokes)
      if (state.pendingMixWell !== null && hitWellIdx === state.pendingMixWell) {
        if (lastPumpYRef.current === null) {
          lastPumpYRef.current = pt.y;
          return;
        }
        const dy = pt.y - lastPumpYRef.current;
        if (Math.abs(dy) >= 9) {
          const dir = dy > 0 ? 1 : -1;
          if (lastPumpDirRef.current === 0 || dir !== lastPumpDirRef.current) {
            lastPumpDirRef.current = dir;
            lastPumpYRef.current = pt.y;
            onPumpMixWell(hitWellIdx);
          } else {
            lastPumpYRef.current = pt.y;
          }
        }
        return;
      }

      // Aspirate 50 µL from current serialCursor well (A1..A10)
      if (
        state.pendingMixWell === null &&
        state.pipette.liquid === 'empty' &&
        hitWellIdx === state.serialCursor &&
        now - lastActionMsRef.current > 320
      ) {
        lastActionMsRef.current = now;
        onAspirateSerial(hitWellIdx);
        return;
      }

      // Dispense 50 µL into next well (or trigger ANTIBIOTIC_INTO_GC warning if A10 -> A11!)
      if (state.pipette.liquid === 'serial-50' && state.pipette.sourceWellIndex !== null) {
        if (state.pipette.sourceWellIndex === 9 && hitWellIdx === 10) {
          if (now - lastGcAlertMsRef.current > 1100) {
            lastGcAlertMsRef.current = now;
            onDispenseSerial(10);
          }
          return;
        }
        if (hitWellIdx === state.pipette.sourceWellIndex + 1 && hitWellIdx <= 9) {
          if (now - lastActionMsRef.current > 260) {
            lastActionMsRef.current = now;
            lastPumpYRef.current = pt.y;
            lastPumpDirRef.current = 0;
            onDispenseSerial(hitWellIdx);
          }
        }
      }
    }
  };

  const handlePointerUp = () => {
    setDraggingPipette(false);
    setDragPos(null);
    lastPumpYRef.current = null;
    lastPumpDirRef.current = 0;
  };

  const getInstruction = (): string => {
    if (scene1Done) {
      return isAr
        ? 'اكتمل التخفيف المتسلسل 1:2 والتخلص من آخر 50 µL في النفايات ✓ — انتقل إلى التلقيح والحضن'
        : '1:2 Serial Dilution & A10 final 50 µL discard complete ✓ — advance to Standardized Inoculation';
    }
    if (!state.pipette.hasTip) {
      return isAr
        ? '١. اسحب الماصّة الدقيقة إلى علبة الأطراف المعقّمة لتثبيت طرف معقّم جديد'
        : '1. Drag the micropipette over the Sterile Tip Box to attach a fresh tip';
    }
    if (!state.camhbLoadedAll) {
      if (state.pipette.liquid !== 'camhb') {
        return isAr
          ? '٢. اسحب الماصّة إلى حوض وسط CAMHB لسحب المرق، ثم مرّرها على الآبار A2–A11 (50 µL) و A12 (100 µL)'
          : '2. Aspirate CAMHB broth from the reservoir, then glide across A2–A11 (50 µL) and A12 SC (100 µL)';
      }
      const remaining = state.wells.slice(1).filter((w) => !w.hasCamhb).length;
      return isAr
        ? `مرّر الماصّة بسلاسة لملء CAMHB في A2–A11 (50 µL) و A12 (100 µL) — المتبقي ${remaining} آبار`
        : `Glide smoothly across A2–A11 (50 µL) and A12 SC (100 µL) — ${remaining} wells remaining`;
    }
    if (!state.stockLoadedA1) {
      if (state.pipette.tipKind === 'camhb') {
        return isAr
          ? '٣. تخلّص من طرف CAMHB في سلة النفايات الحيوية ثم ثبّت طرفاً معقّماً جديداً لمحلول المضاد الحيوي 2×'
          : '3. Drag pipette to Biohazard Waste Bin to eject CAMHB tip, then attach a fresh tip for 2× Antibiotic Stock';
      }
      if (state.pipette.liquid !== 'stock') {
        return isAr
          ? '٤. اسحب 100 µL من قارورة المضاد الحيوي 2× (64 µg/mL) وفرّغها في البئر A1'
          : '4. Aspirate 100 µL of 2× Antibiotic Stock (64 µg/mL) and dispense into well A1';
      }
      return isAr
        ? 'فرّغ 100 µL من محلول المضاد الحيوي 2× (64 µg/mL) داخل البئر A1'
        : 'Dispense 100 µL of 2× Antibiotic Stock (64 µg/mL) into well A1';
    }
    if (state.pendingMixWell !== null) {
      const wId = MIC_WELL_IDS[state.pendingMixWell];
      const pumps = state.wells[state.pendingMixWell].mixPumps;
      return isAr
        ? `حرّك الماصّة صعوداً وهبوطاً 3 مرات داخل البئر ${wId} لمزج التخفيف 1:2 جيداً (${pumps}/3)`
        : `Pump/wiggle the pipette vertically 3 times inside ${wId} to mix thoroughly (${pumps}/3)`;
    }
    if (state.pipette.liquid === 'serial-50' && state.pipette.sourceWellIndex !== null) {
      if (state.pipette.sourceWellIndex === 9) {
        return isAr
          ? 'خطوة حرجة: اسحب آخر 50 µL من A10 مباشرةً إلى سلة النفايات الحيوية (تجنّب A11 GC!)'
          : 'Critical Discard: Drag the final 50 µL from A10 directly into the Biohazard Waste Bin (NOT A11 GC!)';
      }
      const srcId = MIC_WELL_IDS[state.pipette.sourceWellIndex];
      const dstId = MIC_WELL_IDS[state.pipette.sourceWellIndex + 1];
      return isAr
        ? `انقل 50 µL من ${srcId} إلى ${dstId} ثم امزج صعوداً وهبوطاً 3 مرات`
        : `Transfer 50 µL from ${srcId} to ${dstId}, then pump vertically 3 times to mix`;
    }
    const curId = MIC_WELL_IDS[state.serialCursor];
    if (state.serialCursor === 9) {
      return isAr
        ? 'اسحب آخر 50 µL من البئر A10 للتخلص منها في سلة النفايات الحيوية وتوحيد حجم الآبار عند 50 µL'
        : 'Aspirate the final 50 µL from well A10 to discard in Waste Bin (equalizing all wells to 50 µL)';
    }
    return isAr
      ? `التخفيف المتسلسل 1:2: اسحب 50 µL من البئر ${curId} (${MIC_TWO_X_CONCENTRATIONS[state.serialCursor]} µg/mL 2×) إلى ${MIC_WELL_IDS[state.serialCursor + 1]}`
      : `1:2 Serial Dilution: Aspirate 50 µL from ${curId} (${MIC_TWO_X_CONCENTRATIONS[state.serialCursor]} µg/mL 2×) into ${MIC_WELL_IDS[state.serialCursor + 1]}`;
  };

  const renderPipettePos = draggingPipette && dragPos ? dragPos : pipetteHome;
  const volDisplay =
    !state.camhbLoadedAll || (!state.stockLoadedA1 && state.pipette.liquid === 'stock')
      ? '100'
      : '50';

  const wasteHighlighted =
    (state.camhbLoadedAll && !state.stockLoadedA1 && state.pipette.tipKind === 'camhb') ||
    (state.pipette.liquid === 'serial-50' && state.pipette.sourceWellIndex === 9);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ١ · التخفيف 1:2' : 'Scene 1 · 1:2 Dilution'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>
        <span
          className="shrink-0 hidden md:inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-mono font-bold"
          dir="ltr"
        >
          {track.shortBadge[lang]}
        </span>
      </div>

      {/* Main Tactile SVG Workspace */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="mic-scene1-svg"
          className="w-full h-full max-w-[980px] select-none touch-none"
        >
          <defs>
            <filter id="micShadow1" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.14" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): 96-WELL MINI-MAP + 2-BANK MAGNIFIED ROW A ================= */}
          <g data-tour="mic-plate-stage">
            <rect
              x={isMobile ? 10 : 22}
              y={isMobile ? 10 : 14}
              width={isMobile ? 400 : 836}
              height={isMobile ? 314 : 300}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 514}
              y={isMobile ? 32 : 38}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13.5 : 15}
              fontWeight="900"
            >
              {isAr
                ? 'صف التخفيف المكبّر A1–A12 (بنكان: A1–A6 فوق A7–A12 · µg/mL)'
                : 'Magnified Row A1–A12 Bench (Two 6-Well Banks · µg/mL)'}
            </text>

            {/* 96-Well Mini-Map */}
            <Mic96WellMiniMap
              x={isMobile ? 22 : 42}
              y={isMobile ? 44 : 88}
              width={isMobile ? 102 : 158}
              height={isMobile ? 64 : 112}
              wells={state.wells}
              activeWellIndex={activeTargetWell}
              isAr={isAr}
            />

            {/* Live Serial Dilution Status Pill on Mobile next to Mini-Map (or under Mini-Map on Desktop) */}
            {isMobile ? (
              <g transform="translate(136, 46)">
                <rect x="0" y="0" width="260" height="62" rx="10" fill="#0f172a" />
                <text x="130" y="21" textAnchor="middle" fill="#2dd4bf" fontSize="11.5" fontWeight="900" direction="ltr">
                  CLSI M07 · 2× Stock 64 → 0.125 µg/mL
                </text>
                <text x="130" y="40" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="700">
                  {state.pendingMixWell !== null
                    ? isAr
                      ? `امزج ${MIC_WELL_IDS[state.pendingMixWell]} صعوداً وهبوطاً (${state.wells[state.pendingMixWell].mixPumps}/3)`
                      : `Pump ${MIC_WELL_IDS[state.pendingMixWell]} vertically (${state.wells[state.pendingMixWell].mixPumps}/3)`
                    : state.final50DiscardedToWaste
                    ? isAr
                      ? 'تخفيف 1:2 مكتمل · حجم الآبار 50 µL ✓'
                      : '1:2 Dilution Ready · 50 µL/well ✓'
                    : isAr
                    ? `التقدم: CAMHB ${state.wells.slice(1).filter((w) => w.hasCamhb).length}/11 · تخفيف ${Math.min(10, state.serialCursor)}/10`
                    : `CAMHB ${state.wells.slice(1).filter((w) => w.hasCamhb).length}/11 · Serial ${Math.min(10, state.serialCursor)}/10`}
                </text>
                <text x="130" y="55" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontWeight="700" direction="ltr">
                  A11 = GC (50µL) · A12 = SC (100µL)
                </text>
              </g>
            ) : (
              <g transform="translate(42, 224)">
                <rect x="0" y="0" width="158" height="72" rx="10" fill="#0f172a" />
                <text x="79" y="20" textAnchor="middle" fill="#2dd4bf" fontSize="11" fontWeight="900" direction="ltr">
                  CLSI M07 (100 µL)
                </text>
                <text x="79" y="39" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction="ltr">
                  CAMHB: {state.wells.slice(1).filter((w) => w.hasCamhb).length}/11
                </text>
                <text x="79" y="58" textAnchor="middle" fill="#fde047" fontSize="11" fontWeight="800" direction={isAr ? 'rtl' : 'ltr'}>
                  {isAr
                    ? `تخفيف 1:2: ${state.final50DiscardedToWaste ? '10/10 ✓' : `${state.serialCursor}/10`}`
                    : `1:2 Serial: ${state.final50DiscardedToWaste ? '10/10 ✓' : `${state.serialCursor}/10`}`}
                </text>
              </g>
            )}

            {/* Two Spacious 6-Well Magnified Banks: A1–A6 & A7–A12 */}
            {state.wells.map((well, idx) => {
              const pos = wellPositions[idx];
              return (
                <MicMagnifiedWell
                  key={well.id}
                  well={well}
                  cx={pos.x}
                  cy={pos.y}
                  r={pos.r}
                  isTarget={activeTargetWell === idx}
                  isMixing={state.pendingMixWell === idx}
                  showFinalConc={false}
                  isMobile={isMobile}
                />
              );
            })}
          </g>

          {/* ================= BOTTOM ZONE (~42%): PIPETTE, TIPS, REAGENTS & WASTE TRAY ================= */}
          <g data-tour="mic-reagent-tray">
            <rect
              x={isMobile ? 10 : 22}
              y={isMobile ? 334 : 328}
              width={isMobile ? 400 : 836}
              height={isMobile ? 216 : 158}
              rx="16"
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth="1.6"
            />
            <text
              x={isMobile ? 210 : 440}
              y={isMobile ? 352 : 350}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 11.5 : 14.5}
              fontWeight="800"
            >
              {isMobile
                ? isAr
                  ? 'أطراف معقّمة · CAMHB · مضاد 2× · نفايات · الماصّة'
                  : 'Tips · CAMHB · 2× Stock · Waste · Pipette'
                : isAr
                ? 'محطة السحب: أطراف معقّمة · وسط CAMHB · مضاد حيوي 2× · سلة النفايات · الماصّة الدقيقة'
                : 'Pipetting Bench: Sterile Tips · CAMHB Reservoir · 2× Stock · Biohazard Waste · Micropipette'}
            </text>

            {/* 1. Sterile Tip Box */}
            <g transform={`translate(${tipBoxPos.x}, ${tipBoxPos.y})`} data-testid="mic-tip-box" filter="url(#micShadow1)">
              <rect
                x={isMobile ? -40 : -56}
                y="-34"
                width={isMobile ? 80 : 112}
                height="62"
                rx="10"
                fill="#fefce8"
                stroke={!state.pipette.hasTip ? '#0d9488' : '#ca8a04'}
                strokeWidth={!state.pipette.hasTip ? '2.5' : '1.6'}
              />
              {/* Yellow Tip Matrix Dots */}
              {[-22, -7, 8, 23].map((tx) =>
                [-18, -4, 10].map((ty) => (
                  <circle key={`${tx}-${ty}`} cx={tx} cy={ty} r="4.2" fill="#facc15" stroke="#a16207" strokeWidth="1" />
                ))
              )}
              <text x="0" y="42" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 11 : 12.5} fontWeight="900">
                {isAr ? 'أطراف معقّمة' : 'Sterile Tips'}
              </text>
            </g>

            {/* 2. CAMHB Broth Reservoir */}
            <g transform={`translate(${camhbPos.x}, ${camhbPos.y})`} data-testid="mic-camhb-reservoir" filter="url(#micShadow1)">
              <path
                d={isMobile ? 'M -40 -28 L 40 -28 L 32 26 L -32 26 Z' : 'M -58 -28 L 58 -28 L 48 26 L -48 26 Z'}
                fill="#f8fafc"
                stroke={state.pipette.hasTip && !state.camhbLoadedAll ? '#0d9488' : '#64748b'}
                strokeWidth={state.pipette.hasTip && !state.camhbLoadedAll ? '2.5' : '1.6'}
              />
              <path
                d={isMobile ? 'M -34 -10 L 34 -10 L 29 22 L -29 22 Z' : 'M -52 -10 L 52 -10 L 44 22 L -44 22 Z'}
                fill="#fde047"
                fillOpacity="0.72"
              />
              <text x="0" y="10" textAnchor="middle" fill="#713f12" fontSize={isMobile ? 11 : 13} fontWeight="900" direction="ltr">
                CAMHB
              </text>
              <text x="0" y="42" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 11 : 12.5} fontWeight="900">
                {isAr ? 'مرق CAMHB' : 'CAMHB Broth'}
              </text>
            </g>

            {/* 3. 2× Antibiotic Working Stock Vial (64 µg/mL) */}
            <g transform={`translate(${stockPos.x}, ${stockPos.y})`} data-testid="mic-stock-vial" filter="url(#micShadow1)">
              <rect
                x="-22"
                y="-34"
                width="44"
                height="12"
                rx="3"
                fill="#0284c7"
                stroke="#075985"
                strokeWidth="1.5"
              />
              <rect
                x="-28"
                y="-22"
                width="56"
                height="48"
                rx="8"
                fill="#f0f9ff"
                stroke={state.camhbLoadedAll && !state.stockLoadedA1 ? '#0284c7' : '#64748b'}
                strokeWidth={state.camhbLoadedAll && !state.stockLoadedA1 ? '2.5' : '1.6'}
              />
              <rect x="-25" y="-4" width="50" height="27" rx="5" fill="#7dd3fc" fillOpacity="0.72" />
              <text x="0" y="14" textAnchor="middle" fill="#0c4a6e" fontSize="11.5" fontWeight="900" direction="ltr">
                64 µg/mL
              </text>
              <text x="0" y="42" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 11 : 12.5} fontWeight="900">
                {isAr ? 'مضاد 2× (64)' : '2× Stock (64)'}
              </text>
            </g>

            {/* 4. Biohazard Tip & Liquid Waste Bin */}
            <g transform={`translate(${wastePos.x}, ${wastePos.y})`} data-testid="mic-waste-bin" filter="url(#micShadow1)">
              <path
                d="M -30 -26 L 30 -26 L 24 26 L -24 26 Z"
                fill={wasteHighlighted ? '#ffe4e6' : '#fef2f2'}
                stroke={wasteHighlighted ? '#e11d48' : '#b91c1c'}
                strokeWidth={wasteHighlighted ? '2.8' : '1.8'}
                strokeDasharray={wasteHighlighted ? '5 3' : 'none'}
              />
              <rect x="-33" y="-33" width="66" height="9" rx="3" fill="#be123c" />
              <text x="0" y="5" textAnchor="middle" fill="#9f1239" fontSize="8.8" fontWeight="900" direction={isAr ? 'rtl' : 'ltr'}>
                {isAr ? 'نفايات حيوية' : 'BIOHAZARD'}
              </text>
              <text x="0" y="42" textAnchor="middle" fill={wasteHighlighted ? '#be123c' : '#0f172a'} fontSize={isMobile ? 11 : 12.5} fontWeight="900">
                {isAr ? 'سلة النفايات' : 'Waste Bin'}
              </text>
            </g>

            {/* Mobile Horizontal Pipette Dock Background */}
            {isMobile && (
              <g>
                <rect
                  x="76"
                  y="464"
                  width="268"
                  height="76"
                  rx="14"
                  fill="#f8fafc"
                  stroke="#cbd5e1"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <text
                  x="210"
                  y="531"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="900"
                >
                  {state.pipette.liquid !== 'empty'
                    ? isAr
                      ? `اسحب الماصّة (${state.pipette.volumeUl} µL)`
                      : `Drag Pipette (${state.pipette.volumeUl} µL)`
                    : state.pipette.hasTip
                    ? isAr
                      ? 'اسحب الماصّة · طرف معقّم ✓'
                      : 'Drag Pipette · Sterile Tip ✓'
                    : isAr
                    ? 'اسحب الماصّة الدقيقة (50 / 100 µL)'
                    : 'Drag Micropipette (50 / 100 µL)'}
                </text>
              </g>
            )}

            {/* 5. Draggable Micropipette */}
            <g
              transform={
                draggingPipette
                  ? `translate(${renderPipettePos.x}, ${renderPipettePos.y - 54})`
                  : isMobile
                  ? `translate(${renderPipettePos.x}, ${renderPipettePos.y - 2}) rotate(-90) scale(0.86)`
                  : `translate(${renderPipettePos.x}, ${renderPipettePos.y})`
              }
              onPointerDown={(e) => {
                if (scene1Done) return;
                e.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                setDraggingPipette(true);
                setDragPos(toSvg(e));
              }}
              data-testid="mic-pipette"
              className={scene1Done ? 'opacity-80' : 'cursor-grab active:cursor-grabbing'}
              filter="url(#micShadow1)"
            >
              <MicPipetteGraphic
                pipette={state.pipette}
                volumeLabel={volDisplay}
                isDragging={draggingPipette}
                hideParkedLabel={isMobile}
                isAr={isAr}
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Bar when Scene 1 is Complete */}
      {scene1Done && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? 'تم تحميل CAMHB وإتمام التخفيف المتسلسل 1:2 والتخلص من آخر 50 µL ✓'
                : 'CAMHB loaded, 1:2 serial dilution mixed & final 50 µL discarded ✓'}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="mic-advance-scene2-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            <span>{isAr ? 'التلقيح والحضن' : 'Inoculate & Incubate'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
}
