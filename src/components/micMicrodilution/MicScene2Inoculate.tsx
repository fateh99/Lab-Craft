import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  MIC_TRACKS,
  MicMicrodilutionState,
} from '../../engine/micMicrodilutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';
import {
  Mic96WellMiniMap,
  MicMagnifiedWell,
  MicPipetteGraphic,
  getMagnifiedWellPositions,
} from './MicPlateVisuals';

export interface MicScene2InoculateProps {
  state: MicMicrodilutionState;
  onAttachTip: () => void;
  onAspirateInoculum: () => void;
  onInoculateWell: (wellIndex: number) => void;
  onSealPlate: () => void;
  onCompleteIncubation: () => void;
  onAdvanceToScene3: () => void;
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
 * Scene 2 — 100% Zero-Button Tactile Standardized Inoculation (5 × 10⁵ CFU/mL),
 * Adhesive Microplate Sealing, and 35 °C Ambient-Air Incubation (16–20 h or 24 h Vancomycin).
 */
export function MicScene2Inoculate({
  state,
  onAttachTip,
  onAspirateInoculum,
  onInoculateWell,
  onSealPlate,
  onCompleteIncubation,
  onAdvanceToScene3,
}: MicScene2InoculateProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const track = MIC_TRACKS[state.trackId];

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 560 : 500;
  const wellPositions = getMagnifiedWellPositions(isMobile);

  // Bottom Zone Bench Stations
  const tipBoxPos = isMobile ? { x: 64, y: 396 } : { x: 106, y: 416 };
  const inoculumPos = isMobile ? { x: 160, y: 396 } : { x: 266, y: 416 };
  const sealHomePos = isMobile ? { x: 256, y: 396 } : { x: 444, y: 416 };
  const incubatorPos = isMobile ? { x: 356, y: 414 } : { x: 632, y: 412 };
  const pipetteHome = isMobile ? { x: 158, y: 496 } : { x: 786, y: 404 };

  const [dragItem, setDragItem] = useState<'pipette' | 'seal' | 'plate' | null>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [isIncubating, setIsIncubating] = useState(false);
  const [incubatingPct, setIncubatingPct] = useState(0);

  const lastActionMsRef = useRef(0);
  const lastScAlertMsRef = useRef(0);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  // Clean 2-effect accelerated incubation timer
  useEffect(() => {
    if (!isIncubating) return;
    const timer = window.setInterval(() => {
      setIncubatingPct((prev) => Math.min(100, prev + 10));
    }, 150);
    return () => window.clearInterval(timer);
  }, [isIncubating]);

  useEffect(() => {
    if (isIncubating && incubatingPct >= 100) {
      setIsIncubating(false);
      onCompleteIncubation();
    }
  }, [isIncubating, incubatingPct, onCompleteIncubation]);

  const allInoculated = state.inoculatedCount >= 11;

  // Next suggested well (best practice: A11 GC -> A10 -> ... -> A1 low-to-high)
  const getSuggestedWellIdx = (): number | null => {
    if (allInoculated) return null;
    for (let i = 10; i >= 0; i--) {
      if (!state.wells[i].inoculated) return i;
    }
    return null;
  };
  const suggestedWellIdx = getSuggestedWellIdx();

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragItem) return;
    const pt = toSvg(e);
    setDragPos(pt);
    const now = Date.now();

    if (dragItem === 'seal') {
      // Drop transparent adhesive seal over Top Zone plate area (y < 305)
      if (pt.y < 305 && allInoculated && !state.plateSealed) {
        setDragItem(null);
        setDragPos(null);
        onSealPlate();
      }
      return;
    }

    if (dragItem === 'plate') {
      // Drag sealed 96-well plate into 35 °C Ambient-Air Incubator
      if (
        Math.hypot(pt.x - incubatorPos.x, pt.y - incubatorPos.y) < (isMobile ? 64 : 86) &&
        state.plateSealed &&
        !state.plateIncubated &&
        !isIncubating
      ) {
        setDragItem(null);
        setDragPos(null);
        setIncubatingPct(10);
        setIsIncubating(true);
      }
      return;
    }

    if (dragItem === 'pipette') {
      const tip = { x: pt.x, y: pt.y + 4 };
      const hitRadius = isMobile ? 42 : 52;

      if (!state.pipette.hasTip && Math.hypot(tip.x - tipBoxPos.x, tip.y - tipBoxPos.y) < hitRadius) {
        if (now - lastActionMsRef.current > 320) {
          lastActionMsRef.current = now;
          onAttachTip();
        }
        return;
      }

      if (
        state.pipette.hasTip &&
        state.pipette.liquid !== 'inoculum' &&
        !allInoculated &&
        Math.hypot(tip.x - inoculumPos.x, tip.y - inoculumPos.y) < hitRadius
      ) {
        if (now - lastActionMsRef.current > 320) {
          lastActionMsRef.current = now;
          onAspirateInoculum();
        }
        return;
      }

      if (state.pipette.liquid === 'inoculum') {
        for (let i = 0; i < wellPositions.length; i++) {
          const wp = wellPositions[i];
          if (Math.hypot(tip.x - wp.x, tip.y - wp.y) <= wp.r + 12) {
            if (i === 11) {
              // Attempted inoculation of A12 (SC) -> immediate red SOP alert!
              if (now - lastScAlertMsRef.current > 1100) {
                lastScAlertMsRef.current = now;
                onInoculateWell(11);
              }
            } else if (!state.wells[i].inoculated) {
              onInoculateWell(i);
            }
            break;
          }
        }
      }
    }
  };

  const handlePointerUp = () => {
    setDragItem(null);
    setDragPos(null);
  };

  const getInstruction = (): string => {
    if (state.plateIncubated) {
      return isAr
        ? `اكتمل الحضن (${track.incubationHoursLabel.ar}) ✓ — انتقل إلى مرآة القراءة السفلية وتحديد MIC`
        : `Incubation complete (${track.incubationHoursLabel.en}) ✓ — advance to Reading Mirror & MIC Verdict`;
    }
    if (isIncubating) {
      return isAr
        ? `جارٍ الحضن الهوائي عند 35 °C (${track.incubationHoursLabel.ar})... ${incubatingPct}%`
        : `Incubating in 35 °C ambient air (${track.incubationHoursLabel.en})... ${incubatingPct}%`;
    }
    if (!state.pipette.hasTip && !allInoculated) {
      return isAr
        ? '١. اسحب الماصّة إلى علبة الأطراف لتثبيت طرف معقّم جديد للتلقيح الجرثومي'
        : '1. Drag the micropipette to the Sterile Tip Box to attach a fresh tip for bacterial inoculation';
    }
    if (!allInoculated && state.pipette.liquid !== 'inoculum') {
      return isAr
        ? '٢. اسحب 50 µL من المعلّق الجرثومي المعايَر (1 × 10⁶ CFU/mL من 0.5 McFarland)'
        : '2. Aspirate 50 µL of standardized bacterial inoculum (1 × 10⁶ CFU/mL from 0.5 McFarland)';
    }
    if (!allInoculated) {
      return isAr
        ? `٣. مرّر الماصّة لتلقيح A11 (GC) ثم A10 ← A1 (الأدنى للأعلى) لإيصال الحجم إلى 100 µL (${state.inoculatedCount}/11) — تجنّب A12 SC!`
        : `3. Glide across A11 (GC) & A10 → A1 (low-to-high) to reach 100 µL & 5×10⁵ CFU/mL (${state.inoculatedCount}/11) — keep A12 SC sterile!`;
    }
    if (!state.plateSealed) {
      return isAr
        ? '٤. اسحب الغطاء اللاصق الشفّاف فوق الصفيحة لمنع تبخّر الآبار أثناء الحضن'
        : '4. Drag the transparent adhesive microplate seal onto the plate to prevent evaporation';
    }
    return isAr
      ? `٥. اسحب الصفيحة المختومة (96 بئراً) إلى حاضنة 35 °C الهوائية (${track.incubationHoursLabel.ar})`
      : `5. Drag the sealed 96-well plate into the 35 °C Ambient-Air Incubator (${track.incubationHoursLabel.en})`;
  };

  const renderPipettePos = dragItem === 'pipette' && dragPos ? dragPos : pipetteHome;
  const renderSealPos = dragItem === 'seal' && dragPos ? dragPos : sealHomePos;
  const miniMapOrigin = isMobile ? { x: 22, y: 44 } : { x: 42, y: 88 };
  const miniMapSize = isMobile ? { w: 102, h: 64 } : { w: 158, h: 112 };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Instruction Header */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٢ · التلقيح والحضن' : 'Scene 2 · Inoculate & Incubate'}
          </span>
          <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
            {getInstruction()}
          </p>
        </div>
        <span
          className="shrink-0 hidden md:inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-mono font-bold"
          dir="ltr"
        >
          5 × 10⁵ CFU/mL · 35 °C
        </span>
      </div>

      {/* Main Tactile SVG Stage */}
      <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-[#f1f5f9] p-0.5 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          data-testid="mic-scene2-svg"
          className="w-full h-full max-w-[980px] select-none touch-none"
        >
          <defs>
            <filter id="micShadow2" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.14" />
            </filter>
          </defs>

          <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

          {/* ================= TOP ZONE (~58%): ACTIVE ROW INOCULATION & SEALING STAGE ================= */}
          <g data-tour="mic-inoculation-stage">
            <rect
              x={isMobile ? 10 : 22}
              y={isMobile ? 10 : 14}
              width={isMobile ? 400 : 836}
              height={isMobile ? 314 : 300}
              rx="16"
              fill="#ffffff"
              stroke={state.plateSealed ? '#0284c7' : '#cbd5e1'}
              strokeWidth={state.plateSealed ? '2.2' : '1.6'}
            />
            <text
              x={isMobile ? 210 : 514}
              y={isMobile ? 32 : 38}
              textAnchor="middle"
              fill="#0f172a"
              fontSize={isMobile ? 13 : 15}
              fontWeight="900"
            >
              {isAr
                ? 'إضافة 50 µL لقاح جرثومي (تنصيف 2× → 32 إلى 0.06 µg/mL)'
                : 'Add 50 µL Inoculum (Halves 2× Stock → Final 32 to 0.06 µg/mL)'}
            </text>

            {/* Draggable 96-Well Mini-Map (becomes draggable to Incubator once sealed!) */}
            <g
              transform={
                dragItem === 'plate' && dragPos
                  ? `translate(${dragPos.x - miniMapOrigin.x - miniMapSize.w / 2}, ${
                      dragPos.y - miniMapOrigin.y - miniMapSize.h / 2
                    })`
                  : undefined
              }
              onPointerDown={(e) => {
                if (!state.plateSealed || state.plateIncubated || isIncubating) return;
                e.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                setDragItem('plate');
                setDragPos(toSvg(e));
              }}
              data-testid="mic-sealed-plate-drag"
              className={
                state.plateSealed && !state.plateIncubated && !isIncubating
                  ? 'cursor-grab active:cursor-grabbing'
                  : ''
              }
            >
              <Mic96WellMiniMap
                x={miniMapOrigin.x}
                y={miniMapOrigin.y}
                width={miniMapSize.w}
                height={miniMapSize.h}
                wells={state.wells}
                activeWellIndex={suggestedWellIdx}
                sealed={state.plateSealed}
                isAr={isAr}
              />
              {state.plateSealed && !state.plateIncubated && !isIncubating && (
                <rect
                  x={miniMapOrigin.x - 4}
                  y={miniMapOrigin.y - 4}
                  width={miniMapSize.w + 8}
                  height={miniMapSize.h + 8}
                  rx="9"
                  fill="none"
                  stroke="#0d9488"
                  strokeWidth="2.4"
                  strokeDasharray="6 4"
                />
              )}
            </g>

            {/* Status Readout Box */}
            {isMobile ? (
              <g transform="translate(136, 46)">
                <rect x="0" y="0" width="260" height="62" rx="10" fill="#0f172a" />
                <text
                  x="130"
                  y="21"
                  textAnchor="middle"
                  fill="#2dd4bf"
                  fontSize="11.5"
                  fontWeight="900"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? 'التركيز النهائي: 5×10⁵ CFU/mL (100 µL)' : 'Final Load: 5 × 10⁵ CFU/mL (100 µL)'}
                </text>
                <text x="130" y="40" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="800" direction={isAr ? 'rtl' : 'ltr'} unicodeBidi="embed">
                  {state.plateIncubated
                    ? isAr
                      ? 'اكتمل الحضن الهوائي ✓'
                      : 'Ambient Incubation Complete ✓'
                    : state.plateSealed
                    ? isAr
                      ? 'مختومة ✓ — اسحب الصفيحة للحاضنة'
                      : 'Sealed ✓ — Drag Plate to Incubator'
                    : allInoculated
                    ? isAr
                      ? 'تم التلقيح 11/11 ✓ — اسحب الغطاء اللاصق'
                      : 'Inoculated 11/11 ✓ — Apply Plate Seal'
                    : isAr
                    ? `التلقيح: ${state.inoculatedCount}/11 بئر (A12 SC معقّم)`
                    : `Inoculated: ${state.inoculatedCount}/11 (Keep A12 SC sterile)`}
                </text>
                <text
                  x="130"
                  y="55"
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="9.5"
                  fontWeight="700"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {track.incubationHoursLabel[lang]}
                </text>
              </g>
            ) : (
              <g transform="translate(42, 224)">
                <rect x="0" y="0" width="158" height="72" rx="10" fill="#0f172a" />
                <text x="79" y="20" textAnchor="middle" fill="#2dd4bf" fontSize="11" fontWeight="900" direction="ltr">
                  5 × 10⁵ CFU/mL
                </text>
                <text
                  x="79"
                  y="39"
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="11"
                  fontWeight="800"
                  direction={isAr ? 'rtl' : 'ltr'}
                  unicodeBidi="embed"
                >
                  {isAr ? `الآبار: ${state.inoculatedCount}/11 (A1–A11)` : `Wells: ${state.inoculatedCount}/11 (A1–A11)`}
                </text>
                <text x="79" y="58" textAnchor="middle" fill={state.plateSealed ? '#34d399' : '#fde047'} fontSize="11" fontWeight="800">
                  {state.plateIncubated
                    ? isAr
                      ? 'تم الحضن 35 °C ✓'
                      : 'Incubated 35 °C ✓'
                    : state.plateSealed
                    ? isAr
                      ? 'مختومة ✓ → الحاضنة'
                      : 'Sealed ✓ → Incubator'
                    : isAr
                    ? 'A12 (SC) بدون لقاح'
                    : 'Keep A12 (SC) Sterile'}
                </text>
              </g>
            )}

            {/* Two Spacious 6-Well Banks (A1–A6 & A7–A12) */}
            {state.wells.map((well, idx) => {
              const pos = wellPositions[idx];
              return (
                <MicMagnifiedWell
                  key={well.id}
                  well={well}
                  cx={pos.x}
                  cy={pos.y}
                  r={pos.r}
                  isTarget={suggestedWellIdx === idx && state.pipette.liquid === 'inoculum'}
                  isMixing={false}
                  showFinalConc={true}
                  isMobile={isMobile}
                />
              );
            })}

            {/* Translucent Adhesive Seal Film Overlay when Sealed */}
            {state.plateSealed && (
              <g
                onPointerDown={(e) => {
                  if (state.plateIncubated || isIncubating) return;
                  e.stopPropagation();
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setDragItem('plate');
                  setDragPos(toSvg(e));
                }}
                className={!state.plateIncubated && !isIncubating ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <rect
                  x={isMobile ? 22 : 220}
                  y={isMobile ? 124 : 74}
                  width={isMobile ? 376 : 604}
                  height={isMobile ? 184 : 212}
                  rx="14"
                  fill="#38bdf8"
                  fillOpacity="0.09"
                  stroke="#0284c7"
                  strokeWidth="2"
                  strokeDasharray="7 4"
                />
                <text
                  x={isMobile ? 210 : 522}
                  y={isMobile ? 316 : 302}
                  textAnchor="middle"
                  fill="#0369a1"
                  fontSize="12"
                  fontWeight="900"
                >
                  {state.plateIncubated
                    ? isAr
                      ? 'صفيحة مختومة ومحضونة ✓'
                      : 'Sealed & Incubated ✓'
                    : isAr
                    ? 'الصفيحة مختومة ✓ — اسحب الصفيحة نحو حاضنة 35 °C بالأسفل'
                    : 'Plate Sealed ✓ — Drag Plate into the 35 °C Incubator Below'}
                </text>
              </g>
            )}
          </g>

          {/* ================= BOTTOM ZONE (~42%): TIPS, INOCULUM, SEAL, INCUBATOR & PIPETTE ================= */}
          <g>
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
              fontSize={isMobile ? 11.2 : 14.5}
              fontWeight="800"
            >
              {isAr
                ? 'أطراف معقّمة · لقاح 1×10⁶ (0.5 McF) · غطاء لاصق · حاضنة 35 °C'
                : 'Tips · 1×10⁶ Inoculum (0.5 McF) · Plate Seal · 35 °C Incubator'}
            </text>

            {/* 1. Sterile Tip Box */}
            <g transform={`translate(${tipBoxPos.x}, ${tipBoxPos.y})`} data-testid="mic-s2-tip-box" filter="url(#micShadow2)">
              <rect
                x={isMobile ? -38 : -52}
                y="-32"
                width={isMobile ? 76 : 104}
                height="58"
                rx="10"
                fill="#fefce8"
                stroke={!state.pipette.hasTip && !allInoculated ? '#0d9488' : '#ca8a04'}
                strokeWidth={!state.pipette.hasTip && !allInoculated ? '2.5' : '1.6'}
              />
              {[-20, -6, 8, 22].map((tx) =>
                [-16, -2, 12].map((ty) => (
                  <circle key={`${tx}-${ty}`} cx={tx} cy={ty} r="3.8" fill="#facc15" stroke="#a16207" strokeWidth="1" />
                ))
              )}
              <text x="0" y="40" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 11 : 12.5} fontWeight="900">
                {isAr ? 'أطراف معقّمة' : 'Sterile Tips'}
              </text>
            </g>

            {/* 2. Standardized Bacterial Inoculum Tube (1 × 10⁶ CFU/mL from 0.5 McFarland) */}
            <g transform={`translate(${inoculumPos.x}, ${inoculumPos.y})`} data-testid="mic-inoculum-tube" filter="url(#micShadow2)">
              <rect x="-18" y="-36" width="36" height="10" rx="3" fill="#b45309" />
              <path
                d="M -22 -26 L 22 -26 L 19 18 Q 18 28 0 28 Q -18 28 -19 18 Z"
                fill="#fffbeb"
                stroke={state.pipette.hasTip && !allInoculated ? '#d97706' : '#64748b'}
                strokeWidth={state.pipette.hasTip && !allInoculated ? '2.6' : '1.6'}
              />
              <path
                d="M -19 -6 L 19 -6 L 17 17 Q 16 25 0 25 Q -16 25 -17 17 Z"
                fill="#fcd34d"
                fillOpacity="0.82"
              />
              <text x="0" y="9" textAnchor="middle" fill="#78350f" fontSize="8.5" fontWeight="900" direction="ltr">
                10⁶ CFU
              </text>
              <text x="0" y="42" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 10.5 : 12} fontWeight="900">
                {isAr ? 'لقاح 0.5 McF' : '0.5 McF Broth'}
              </text>
            </g>

            {/* 3. Draggable Adhesive Microplate Seal */}
            {!state.plateSealed && (
              <g
                transform={`translate(${renderSealPos.x}, ${renderSealPos.y})`}
                onPointerDown={(e) => {
                  if (!allInoculated) return;
                  e.stopPropagation();
                  try {
                    svgRef.current?.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  setDragItem('seal');
                  setDragPos(toSvg(e));
                }}
                data-testid="mic-plate-seal"
                className={allInoculated ? 'cursor-grab active:cursor-grabbing' : 'opacity-65'}
                filter="url(#micShadow2)"
              >
                <rect
                  x={isMobile ? -40 : -56}
                  y="-26"
                  width={isMobile ? 80 : 112}
                  height="50"
                  rx="8"
                  fill="#e0f2fe"
                  fillOpacity="0.85"
                  stroke={allInoculated ? '#0284c7' : '#94a3b8'}
                  strokeWidth={allInoculated ? '2.6' : '1.6'}
                  strokeDasharray="5 3"
                />
                <text x="0" y="4" textAnchor="middle" fill="#0369a1" fontSize={isMobile ? 10.5 : 12} fontWeight="900">
                  {isAr ? 'غطاء لاصق' : 'Plate Seal'}
                </text>
                <text x="0" y="40" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 10.5 : 12} fontWeight="900">
                  {isAr ? 'اسحب للصفيحة ↑' : 'Drag to Plate ↑'}
                </text>
              </g>
            )}

            {/* 4. 35 °C Ambient-Air Incubator */}
            <g transform={`translate(${incubatorPos.x}, ${incubatorPos.y})`} data-testid="mic-incubator" filter="url(#micShadow2)">
              <rect
                x={isMobile ? -44 : -78}
                y="-42"
                width={isMobile ? 88 : 156}
                height="86"
                rx="12"
                fill="#e2e8f0"
                stroke={state.plateSealed && !state.plateIncubated ? '#0d9488' : '#64748b'}
                strokeWidth={state.plateSealed && !state.plateIncubated ? '2.8' : '1.7'}
                strokeDasharray={state.plateSealed && !state.plateIncubated ? '6 4' : 'none'}
              />
              <rect x={isMobile ? -36 : -68} y="-34" width={isMobile ? 72 : 136} height="22" rx="5" fill="#0f172a" />
              <text
                x="0"
                y="-19"
                textAnchor="middle"
                fill="#2dd4bf"
                fontSize={isMobile ? 11 : 12.5}
                fontWeight="900"
                fontFamily="monospace"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr ? '35 °C هواء' : '35 °C AIR'}
              </text>
              <rect
                x={isMobile ? -36 : -68}
                y="-7"
                width={isMobile ? 72 : 136}
                height="43"
                rx="6"
                fill={isIncubating ? '#ccfbf1' : state.plateIncubated ? '#d1fae5' : '#cbd5e1'}
                stroke="#475569"
              />
              <text
                x="0"
                y="19"
                textAnchor="middle"
                fill="#0f172a"
                fontSize={isMobile ? 11.5 : 13}
                fontWeight="900"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isIncubating
                  ? `${incubatingPct}%`
                  : state.plateIncubated
                  ? state.trackId === 'saureus-vancomycin'
                    ? isAr
                      ? '24 س ✓'
                      : '24 h ✓'
                    : isAr
                      ? '18 س ✓'
                      : '18 h ✓'
                  : state.trackId === 'saureus-vancomycin'
                  ? isAr
                    ? '24 س'
                    : '24 h'
                  : isAr
                    ? '16–20 س'
                    : '16–20 h'}
              </text>
              <text x="0" y="57" textAnchor="middle" fill="#0f172a" fontSize={isMobile ? 10.5 : 12} fontWeight="900">
                {isAr ? 'حاضنة 35 °C' : '35 °C Incubator'}
              </text>
            </g>

            {/* Mobile Horizontal Pipette Dock Background */}
            {isMobile && (
              <g>
                <rect
                  x="24"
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
                  x="158"
                  y="531"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="900"
                >
                  {state.pipette.liquid === 'inoculum'
                    ? isAr
                      ? 'اسحب الماصّة · لقاح 50 µL ✓'
                      : 'Drag Pipette · 50 µL Inoculum ✓'
                    : state.pipette.hasTip
                    ? isAr
                      ? 'اسحب الماصّة · طرف معقّم ✓'
                      : 'Drag Pipette · Sterile Tip ✓'
                    : isAr
                    ? 'اسحب الماصّة الدقيقة (50 µL)'
                    : 'Drag Micropipette (50 µL)'}
                </text>
              </g>
            )}

            {/* 5. Draggable Micropipette (50 µL) */}
            <g
              transform={
                dragItem === 'pipette'
                  ? `translate(${renderPipettePos.x}, ${renderPipettePos.y - 54})`
                  : isMobile
                  ? `translate(${renderPipettePos.x}, ${renderPipettePos.y - 2}) rotate(-90) scale(0.86)`
                  : `translate(${renderPipettePos.x}, ${renderPipettePos.y})`
              }
              onPointerDown={(e) => {
                if (allInoculated) return;
                e.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                setDragItem('pipette');
                setDragPos(toSvg(e));
              }}
              data-testid="mic-s2-pipette"
              className={allInoculated ? 'opacity-65' : 'cursor-grab active:cursor-grabbing'}
              filter="url(#micShadow2)"
            >
              <MicPipetteGraphic
                pipette={state.pipette}
                volumeLabel="50"
                isDragging={dragItem === 'pipette'}
                hideParkedLabel={isMobile}
                isAr={isAr}
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom Navigation Banner once Incubated */}
      {state.plateIncubated && (
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-emerald-50 border-t border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-emerald-900 text-xs sm:text-sm font-bold min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="truncate">
              {isAr
                ? `اكتمل الحضن الهوائي (${track.incubationHoursLabel.ar}) — افتح مرآة القراءة السفلية`
                : `Ambient-air incubation complete (${track.incubationHoursLabel.en}) — inspect on Dark-Field Mirror`}
            </span>
          </div>
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="mic-advance-scene3-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
          >
            <span>{isAr ? 'مرآة القراءة و MIC' : 'Reading Mirror & MIC'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}
    </div>
  );
}
