import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Hand, Sparkles } from 'lucide-react';
import {
  CLEANROOM_ZONES,
  CleanroomZoneId,
  EmSamplingPointId,
  EmScene2State,
  FINGER_ORDER,
  FingerId,
  SAMPLING_POINT_ORDER,
} from '../../engine/cleanroomEmEngine';
import { useI18n } from '../../i18n/I18nContext';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  CleanroomSvgDefs,
  DualIncubatorSvg,
  RodacContactPlateSvg,
  SterileIpaWipeSvg,
  TsaPetriPlateSvg,
} from './CleanroomLabVisuals';

interface CleanroomScene2Props {
  zoneId: CleanroomZoneId;
  state: EmScene2State;
  onUncapRodac: () => void;
  onPlaceRodac: () => void;
  onPressRodac: (deltaPct: number, lateralDriftSvg: number) => void;
  onRecapRodac: () => void;
  onScrubIpa: (deltaPct: number) => void;
  onUncapGlovePlate: () => void;
  onPrintFinger: (finger: FingerId) => void;
  onRecapGlovePlate: () => void;
  onLoadIncubator: (plate: EmSamplingPointId) => void;
  onAdvanceIncubation: (deltaPct: number) => void;
  onAdvanceToScene3: () => void;
}

type DragMode =
  | 'none'
  | 'rodac-lid'
  | 'rodac-body'
  | 'rodac-press'
  | 'rodac-lid-return'
  | 'ipa-wipe'
  | 'glove-lid'
  | 'glove-lid-return'
  | 'inc-activeAir'
  | 'inc-settle'
  | 'inc-rodac'
  | 'inc-glove';

const FINGER_LABELS: Record<FingerId, { ar: string; en: string; short: string }> = {
  thumb: { ar: 'إبهام', en: 'Thumb', short: 'T' },
  index: { ar: 'سبابة', en: 'Index', short: 'I' },
  middle: { ar: 'وسطى', en: 'Middle', short: 'M' },
  ring: { ar: 'بنصر', en: 'Ring', short: 'R' },
  little: { ar: 'خنصر', en: 'Little', short: 'L' },
};

export function CleanroomScene2Surface({
  zoneId,
  state,
  onUncapRodac,
  onPlaceRodac,
  onPressRodac,
  onRecapRodac,
  onScrubIpa,
  onUncapGlovePlate,
  onPrintFinger,
  onRecapGlovePlate,
  onLoadIncubator,
  onAdvanceIncubation,
  onAdvanceToScene3,
}: CleanroomScene2Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const zone = CLEANROOM_ZONES[zoneId];

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [dragMode, setDragMode] = useState<DragMode>('none');
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastScrubPtRef = useRef<{ x: number; y: number } | null>(null);

  // Straight-down steady RODAC contact press timer (5-10 s accelerated to ~1.4 s)
  useEffect(() => {
    if (dragMode !== 'rodac-press' || state.rodacSampled) return;
    const id = window.setInterval(() => {
      onPressRodac(8, 0);
    }, 100);
    return () => window.clearInterval(id);
  }, [dragMode, state.rodacSampled, onPressRodac]);

  // Sequential Dual-Temperature Incubation timer (30-35 °C bacteria -> 20-25 °C fungi)
  useEffect(() => {
    if (state.incubationPhase === 'idle' || state.incubationPhase === 'done') return;
    const id = window.setInterval(() => {
      onAdvanceIncubation(6);
    }, 115);
    return () => window.clearInterval(id);
  }, [state.incubationPhase, onAdvanceIncubation]);

  const vbW = isMobile ? 420 : 880;
  const vbH = isMobile ? 660 : 500;

  // Top Hero Zone (~58%) Stations
  const rodacSpotPos = isMobile ? { x: 108, y: 122 } : { x: 168, y: 162 };
  const gloveStationPos = isMobile ? { x: 301, y: 118 } : { x: 452, y: 162 };
  const incubatorPos = isMobile ? { x: 210, y: 288 } : { x: 726, y: 162 };

  // Bottom Tray (~40%) Tools & Ready Plates
  const rodacTrayPos = isMobile ? { x: 86, y: 486 } : { x: 148, y: 404 };
  const ipaTrayPos = isMobile ? { x: 210, y: 486 } : { x: 312, y: 404 };
  const activeTrayPos = isMobile ? { x: 334, y: 486 } : { x: 486, y: 404 };
  const settleTrayPos = isMobile ? { x: 132, y: 584 } : { x: 642, y: 404 };
  const gloveTrayPos = isMobile ? { x: 288, y: 584 } : { x: 778, y: 404 };

  const toSvgPt = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const fingersDoneCount = FINGER_ORDER.filter((f) => state.fingersPrinted[f]).length;
  const allFiveFingers = fingersDoneCount === 5;
  const incCount = SAMPLING_POINT_ORDER.filter((p) => state.incubatedPlates[p]).length;

  const getInstruction = (): string => {
    if (state.completed) {
      return isAr
        ? 'اكتمل الحضن ثنائي الحرارة (30–35 °C ثم 20–25 °C) ✓ — انتقل لعدّ المستعمرات وقرار CAPA.'
        : 'Dual-temperature incubation complete (30–35 °C → 20–25 °C) ✓ — proceed to Colony Counting & CAPA.';
    }
    if (!state.rodacRecapped) {
      if (!state.rodacUncapped) {
        return isAr
          ? '١. اسحب غطاء طبق التلامس المحدّب RODAC (55 mm TSA + Lecithin/Tween 80) لفتحه.'
          : '1. Swipe the lid off the 55 mm convex RODAC plate (TSA + Lecithin/Tween 80).';
      }
      if (!state.rodacPlaced) {
        return isAr
          ? '٢. اسحب طبق RODAC مقلوباً فوق علامة السطح الفولاذي المعقّم.'
          : '2. Drag the open RODAC plate inverted onto the stainless-steel contact mark.';
      }
      if (!state.rodacSampled) {
        return isAr
          ? '٣. اضغط بثبات وعمودياً على طبق RODAC لمدة 5–10 ثوانٍ دون تحريكه جانبياً لتفادي تشويه الآغار!'
          : '3. Press and hold straight down on the RODAC plate steadily (5–10 s) — do NOT twist or slide sideways!';
      }
      return isAr
        ? '٤. اكتمل التلامس ✓ — اسحب غطاء RODAC لإعادة إغلاقه.'
        : '4. Contact press complete ✓ — drag the lid back onto the RODAC plate.';
    }
    if (!state.ipaWipeDone) {
      return isAr
        ? `٥. خطوة GMP إلزامية: اسحب ممسحة 70% IPA وافرك موضع RODAC ذهاباً وإياباً (${state.ipaWipePct}%) لإزالة بقايا الآغار!`
        : `5. Mandatory GMP step: Drag the sterile 70% IPA wipe and scrub the RODAC spot back-and-forth (${state.ipaWipePct}%) to remove nutrient residue!`;
    }
    if (!state.glovePlateRecapped) {
      if (!state.glovePlateUncapped) {
        return isAr
          ? '٦. اسحب غطاء طبق بصمة القفازات (Glove Print TSA) — يُنفّذ قبل معقّم اليدين!'
          : '6. Swipe open the 90 mm Glove Print TSA plate — performed BEFORE hand sanitizer!';
      }
      if (!allFiveFingers) {
        return isAr
          ? `٧. اضغط ودحرج أطراف الأصابع الخمسة المقفّزة على الدوائر المحددة (${fingersDoneCount}/5).`
          : `7. Press and roll each of the 5 gloved fingertips onto the marked agar zones (${fingersDoneCount}/5).`;
      }
      return isAr
        ? '٨. اكتملت بصمة الأصابع الخمسة (5/5) ✓ — اسحب الغطاء لإغلاق طبق القفازات.'
        : '8. All 5 fingertips printed (5/5) ✓ — drag the lid back to close the Glove Print plate.';
    }
    if (incCount < 4) {
      return isAr
        ? `٩. اسحب الأطباق الأربعة (Active Air و Settle و RODAC و Glove) إلى الحاضنة ثنائية الحرارة (${incCount}/4).`
        : `9. Drag all 4 sampled plates (Active Air, Settle, RODAC, Glove) into the Dual Incubator (${incCount}/4).`;
    }
    return isAr
      ? `جارٍ الحضن المتسلسل: ${state.incubationPhase === 'fungi-20-25' ? '20–25 °C للفطريات (72 h)' : '30–35 °C للبكتيريا (48–72 h)'} (${state.incubationPct}%)...`
      : `Sequential Dual Incubation: ${state.incubationPhase === 'fungi-20-25' ? '20–25 °C Fungi (72 h)' : '30–35 °C Bacteria (48–72 h)'} (${state.incubationPct}%)...`;
  };

  const beginDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    dragStartRef.current = pt;
    lastScrubPtRef.current = pt;
    setDragPos(pt);
    setDragMode(mode);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragMode === 'none') return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    if (dragMode === 'rodac-press' && dragStartRef.current) {
      const drift = Math.hypot(pt.x - dragStartRef.current.x, pt.y - dragStartRef.current.y);
      if (drift > 15) {
        onPressRodac(0, drift);
        setDragMode('none');
        dragStartRef.current = null;
      }
      return;
    }

    if (dragMode === 'ipa-wipe') {
      const nearSpot = Math.hypot(pt.x - rodacSpotPos.x, pt.y - rodacSpotPos.y) < 58;
      if (nearSpot && lastScrubPtRef.current) {
        const step = Math.hypot(pt.x - lastScrubPtRef.current.x, pt.y - lastScrubPtRef.current.y);
        if (step > 4) {
          onScrubIpa(Math.min(18, Math.round(step * 0.72)));
          lastScrubPtRef.current = pt;
        }
      } else {
        lastScrubPtRef.current = pt;
      }
      return;
    }

    if (dragStartRef.current) {
      const dist = Math.hypot(pt.x - dragStartRef.current.x, pt.y - dragStartRef.current.y);
      if (dragMode === 'rodac-lid' && dist > 15) {
        onUncapRodac();
        setDragMode('none');
        dragStartRef.current = null;
        return;
      }
      if (dragMode === 'glove-lid' && dist > 15) {
        onUncapGlovePlate();
        setDragMode('none');
        dragStartRef.current = null;
        return;
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (dragMode === 'none') return;
    const pt = dragPos;

    if (dragMode === 'rodac-body') {
      if (Math.hypot(pt.x - rodacSpotPos.x, pt.y - rodacSpotPos.y) < 62) {
        onPlaceRodac();
      }
    } else if (dragMode === 'rodac-lid-return') {
      if (Math.hypot(pt.x - rodacSpotPos.x, pt.y - rodacSpotPos.y) < 62) {
        onRecapRodac();
      }
    } else if (dragMode === 'glove-lid-return') {
      if (Math.hypot(pt.x - gloveStationPos.x, pt.y - gloveStationPos.y) < 66) {
        onRecapGlovePlate();
      }
    } else if (
      dragMode === 'inc-activeAir' ||
      dragMode === 'inc-settle' ||
      dragMode === 'inc-rodac' ||
      dragMode === 'inc-glove'
    ) {
      const plateId = dragMode.replace('inc-', '') as EmSamplingPointId;
      if (Math.hypot(pt.x - incubatorPos.x, pt.y - incubatorPos.y) < 84) {
        onLoadIncubator(plateId);
      }
    }

    setDragMode('none');
    dragStartRef.current = null;
    lastScrubPtRef.current = null;
  };

  // Interactive 5 fingertip coordinates arranged anatomically on the Glove Print plate
  const fingerZoneRadius = isMobile ? 34 : 42;
  const fingerCoords: Record<FingerId, { dx: number; dy: number }> = {
    thumb: { dx: -fingerZoneRadius * 0.6, dy: fingerZoneRadius * 0.24 },
    index: { dx: -fingerZoneRadius * 0.36, dy: -fingerZoneRadius * 0.38 },
    middle: { dx: 0, dy: -fingerZoneRadius * 0.5 },
    ring: { dx: fingerZoneRadius * 0.36, dy: -fingerZoneRadius * 0.34 },
    little: { dx: fingerZoneRadius * 0.58, dy: 0.04 * fingerZoneRadius },
  };

  const showRodacResidue = state.rodacSampled && !state.ipaWipeDone;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Live SOP Instruction Banner */}
      <div className="shrink-0 bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <Hand className="w-4 h-4 text-teal-600 shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs sm:text-sm font-extrabold text-slate-800 leading-snug line-clamp-2 sm:truncate">
            {getInstruction()}
          </p>
        </div>

        {state.completed ? (
          <button
            type="button"
            onClick={onAdvanceToScene3}
            data-testid="cleanroom-scene2-next-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'العدّ وقرار CAPA' : 'Count & CAPA'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        ) : (
          <span
            className="shrink-0 text-[11px] font-mono font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg"
            dir="ltr"
          >
            {zone.shortCode} · Inc {incCount}/4
          </span>
        )}
      </div>

      {/* Main Tactile Zero-Button SVG Bench */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-1 sm:p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          direction="ltr"
          data-testid="cleanroom-scene2-svg"
          data-tour="cleanroom-scene2-bench"
          className="w-full h-full max-h-full touch-none select-none rounded-2xl border border-slate-200 bg-white shadow-inner"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
        >
          <CleanroomSvgDefs />

          {/* ================= TOP ZONE (~58%): SURFACE, GLOVE & DUAL INCUBATOR ================= */}
          <rect
            x="10"
            y="10"
            width={vbW - 20}
            height={isMobile ? 378 : 298}
            rx="16"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Brushed Stainless Steel Critical Surface Bench */}
          <rect
            x="22"
            y="24"
            width={isMobile ? 172 : 290}
            height={isMobile ? 182 : 254}
            rx="12"
            fill="url(#cr-steel-bench)"
            stroke="#94A3B8"
            strokeWidth="1.5"
          />
          <text
            x={rodacSpotPos.x}
            y="44"
            textAnchor="middle"
            fontSize={isMobile ? '10.2' : '12'}
            fontWeight="900"
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'سطح الفولاذ العقيم (RODAC)' : 'Stainless Filling Bench'}
          </text>

          {/* RODAC Sampling Spot + Visible Agar Nutrient Residue Film */}
          <g transform={`translate(${rodacSpotPos.x}, ${rodacSpotPos.y})`} data-testid="cleanroom-rodac-spot">
            <circle
              cx="0"
              cy="0"
              r="34"
              fill={
                state.ipaWipeDone
                  ? '#ECFDF5'
                  : showRodacResidue
                    ? '#FEF3C7'
                    : '#FFFFFF'
              }
              fillOpacity={showRodacResidue ? 0.78 : 0.65}
              stroke={
                state.ipaWipeDone
                  ? '#059669'
                  : showRodacResidue
                    ? '#D97706'
                    : '#0284C7'
              }
              strokeWidth="2"
              strokeDasharray={state.ipaWipeDone ? undefined : '5 4'}
            />
            {showRodacResidue && (
              <>
                <circle cx="0" cy="0" r="24" fill="#F59E0B" fillOpacity="0.32" />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fontSize="8.8"
                  fontWeight="900"
                  fill="#92400E"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? `بقايا آغار (${state.ipaWipePct}%)` : `Agar Residue (${state.ipaWipePct}%)`}
                </text>
              </>
            )}
            {state.ipaWipeDone && (
              <text x="0" y="4" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#065F46" direction="ltr">
                70% IPA ✓
              </text>
            )}
            {!state.rodacPlaced && !state.rodacSampled && (
              <text x="0" y="4" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#0369A1" direction="ltr">
                RODAC 55 mm
              </text>
            )}
          </g>

          {/* Inverted RODAC Plate Seated on Stainless Surface (Press & Hold Straight Down) */}
          {state.rodacPlaced && !state.rodacRecapped && (
            <RodacContactPlateSvg
              x={rodacSpotPos.x}
              y={rodacSpotPos.y}
              lidOn={false}
              inverted={true}
              pressPct={state.rodacPressPct}
              label={
                state.rodacSampled
                  ? isAr
                    ? 'اكتمل التلامس ✓'
                    : 'Contact Done ✓'
                  : isAr
                    ? `اضغط عمودياً ${state.rodacPressPct}%`
                    : `Hold Straight ${state.rodacPressPct}%`
              }
              testId="cleanroom-rodac-active"
              onPointerDown={(e) => {
                if (!state.rodacSampled) {
                  beginDrag('rodac-press', e);
                }
              }}
            />
          )}

          {/* RODAC Lid Waiting to Recap */}
          {state.rodacSampled && !state.rodacRecapped && dragMode !== 'rodac-lid-return' && (
            <g
              transform={`translate(${rodacSpotPos.x + (isMobile ? 54 : 84)}, ${rodacSpotPos.y + 10})`}
              onPointerDown={(e) => beginDrag('rodac-lid-return', e)}
              data-testid="cleanroom-rodac-lid-return"
              style={{ cursor: 'grab' }}
            >
              <circle cx="0" cy="0" r="20" fill="url(#cr-lid-glass)" stroke="#0D9488" strokeWidth="1.8" />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="8"
                fontWeight="900"
                fill="#0F766E"
                direction={isAr ? 'rtl' : 'ltr'}
              >
                {isAr ? 'أغلق RODAC' : 'Cap RODAC'}
              </text>
            </g>
          )}

          {/* ================= 5-FINGER GLOVE PRINT STATION ================= */}
          <rect
            x={isMobile ? 204 : 324}
            y="24"
            width={isMobile ? 194 : 258}
            height={isMobile ? 182 : 254}
            rx="12"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x={gloveStationPos.x}
            y="43"
            textAnchor="middle"
            fontSize={isMobile ? '10.2' : '12'}
            fontWeight="900"
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'بصمة القفازات (5 أصابع)' : '5-Finger Glove Print'}
          </text>
          <text
            x={gloveStationPos.x}
            y="57"
            textAnchor="middle"
            fontSize="8.6"
            fontWeight="800"
            fill="#0369A1"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr ? 'قبل معقّم اليدين (TSA 90 mm)' : 'Before Hand Sanitizer (90 mm TSA)'}
          </text>

          {/* Interactive 90 mm Glove Print Plate */}
          {!state.glovePlateRecapped && (
            <g transform={`translate(${gloveStationPos.x}, ${gloveStationPos.y + (isMobile ? 10 : 6)})`}>
              <TsaPetriPlateSvg
                x={0}
                y={0}
                radius={fingerZoneRadius}
                lidOn={!state.glovePlateUncapped}
                label=""
                testId="cleanroom-glove-plate-station"
                onPointerDown={(e) => {
                  if (!state.glovePlateUncapped) {
                    beginDrag('glove-lid', e);
                  }
                }}
              />
              {/* 5 Interactive Gloved Fingertip Press Zones */}
              {state.glovePlateUncapped &&
                FINGER_ORDER.map((finger) => {
                  const pos = fingerCoords[finger];
                  const printed = state.fingersPrinted[finger];
                  return (
                    <g
                      key={finger}
                      transform={`translate(${pos.dx}, ${pos.dy})`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onPrintFinger(finger);
                      }}
                      data-testid={`cleanroom-finger-${finger}`}
                      style={{ cursor: printed ? 'default' : 'pointer' }}
                    >
                      <ellipse
                        cx="0"
                        cy="0"
                        rx={isMobile ? 8.5 : 10.5}
                        ry={isMobile ? 11 : 13.5}
                        fill={printed ? '#FFFFFF' : '#E0F2FE'}
                        fillOpacity={printed ? 0.85 : 0.78}
                        stroke={printed ? '#059669' : '#0284C7'}
                        strokeWidth={printed ? 2 : 1.6}
                      />
                      <text
                        x="0"
                        y="3.5"
                        textAnchor="middle"
                        fontSize="8.5"
                        fontWeight="900"
                        fill={printed ? '#065F46' : '#0369A1'}
                        direction="ltr"
                      >
                        {printed ? '✓' : FINGER_LABELS[finger].short}
                      </text>
                    </g>
                  );
                })}
              <text
                x="0"
                y={fingerZoneRadius + 18}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="900"
                fill={allFiveFingers ? '#059669' : '#334155'}
                direction={isAr ? 'rtl' : 'ltr'}
              >
                {!state.glovePlateUncapped
                  ? isAr
                    ? 'اسحب الغطاء للفتح'
                    : 'Swipe Lid Open'
                  : `${fingersDoneCount}/5 ${isAr ? 'أصابع' : 'Fingers'}`}
              </text>
            </g>
          )}

          {/* Glove Print Lid Waiting to Recap Once All 5 Fingers Printed */}
          {allFiveFingers && !state.glovePlateRecapped && dragMode !== 'glove-lid-return' && (
            <g
              transform={`translate(${gloveStationPos.x + (isMobile ? 64 : 88)}, ${gloveStationPos.y + 14})`}
              onPointerDown={(e) => beginDrag('glove-lid-return', e)}
              data-testid="cleanroom-glove-lid-return"
              style={{ cursor: 'grab' }}
            >
              <circle cx="0" cy="0" r="20" fill="url(#cr-lid-glass)" stroke="#0D9488" strokeWidth="1.8" />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="8"
                fontWeight="900"
                fill="#0F766E"
                direction={isAr ? 'rtl' : 'ltr'}
              >
                {isAr ? 'أغلق الطبق' : 'Cap Plate'}
              </text>
            </g>
          )}

          {/* ================= DUAL-TEMPERATURE INCUBATOR ================= */}
          <DualIncubatorSvg
            x={incubatorPos.x}
            y={incubatorPos.y}
            loadedPlates={state.incubatedPlates}
            phase={state.incubationPhase}
            pct={state.incubationPct}
            title={isAr ? 'حاضنة ثنائية الحرارة' : 'Dual Incubator'}
            isAr={isAr}
          />

          {/* ================= BOTTOM ZONE (~40%): TOOLS & SAMPLED PLATES TRAY ================= */}
          <rect
            x="10"
            y={isMobile ? 400 : 318}
            width={vbW - 20}
            height={isMobile ? 250 : 172}
            rx="16"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x={vbW / 2}
            y={isMobile ? 426 : 340}
            textAnchor="middle"
            fontSize={isMobile ? '11.5' : '13'}
            fontWeight="900"
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr
              ? 'صينية الأدوات والأطباق المأخوذة — اسحب للحاضنة بعد إتمام المسح'
              : 'Sterile Tools & Sampled Plates Tray — Drag All 4 Plates to Incubator'}
          </text>

          {/* RODAC Plate in Tray (Before placement OR after recapping ready for incubator) */}
          {((!state.rodacPlaced && dragMode !== 'rodac-body') ||
            (state.rodacRecapped && !state.incubatedPlates.rodac && dragMode !== 'inc-rodac')) && (
            <RodacContactPlateSvg
              x={rodacTrayPos.x}
              y={rodacTrayPos.y}
              lidOn={!state.rodacUncapped || state.rodacRecapped}
              label="RODAC"
              subLabel={
                state.rodacRecapped
                  ? isAr
                    ? 'اسحب للحاضنة'
                    : 'Drag to Incubator'
                  : state.rodacUncapped
                    ? isAr
                      ? 'اسحب للسطح'
                      : 'Drag to Steel'
                    : isAr
                      ? 'اسحب الغطاء'
                      : 'Swipe Lid Off'
              }
              testId="cleanroom-rodac-tray"
              onPointerDown={(e) => {
                if (state.rodacRecapped) {
                  beginDrag('inc-rodac', e);
                } else if (!state.rodacUncapped) {
                  beginDrag('rodac-lid', e);
                } else {
                  beginDrag('rodac-body', e);
                }
              }}
            />
          )}

          {/* Sterile 70% IPA Cleanroom Wipe */}
          {dragMode !== 'ipa-wipe' && (
            <SterileIpaWipeSvg
              x={ipaTrayPos.x}
              y={ipaTrayPos.y}
              done={state.ipaWipeDone}
              label={
                state.ipaWipeDone
                  ? isAr
                    ? 'تم التعقيم ✓'
                    : 'Wiped ✓'
                  : isAr
                    ? 'ممسحة 70% IPA'
                    : 'Sterile Wipe'
              }
              onPointerDown={(e) => beginDrag('ipa-wipe', e)}
            />
          )}

          {/* Active Air Sampled Plate (From Scene 1) Ready for Dual Incubator */}
          {!state.incubatedPlates.activeAir && dragMode !== 'inc-activeAir' && (
            <TsaPetriPlateSvg
              x={activeTrayPos.x}
              y={activeTrayPos.y}
              radius={24}
              lidOn={true}
              label={isAr ? 'الهواء النشط' : 'Active Air'}
              subLabel={isAr ? 'اسحب للحاضنة' : 'To Incubator'}
              badgeColor="#0284C7"
              testId="cleanroom-inc-plate-activeAir"
              onPointerDown={(e) => beginDrag('inc-activeAir', e)}
            />
          )}

          {/* Settle Sampled Plate (From Scene 1) Ready for Dual Incubator */}
          {!state.incubatedPlates.settle && dragMode !== 'inc-settle' && (
            <TsaPetriPlateSvg
              x={settleTrayPos.x}
              y={settleTrayPos.y}
              radius={24}
              lidOn={true}
              label={isAr ? 'الترسيبي 4h' : 'Settle 4 h'}
              subLabel={isAr ? 'اسحب للحاضنة' : 'To Incubator'}
              badgeColor="#0D9488"
              testId="cleanroom-inc-plate-settle"
              onPointerDown={(e) => beginDrag('inc-settle', e)}
            />
          )}

          {/* Glove Print Plate Ready for Dual Incubator Once Recapped */}
          {state.glovePlateRecapped && !state.incubatedPlates.glove && dragMode !== 'inc-glove' && (
            <TsaPetriPlateSvg
              x={gloveTrayPos.x}
              y={gloveTrayPos.y}
              radius={24}
              lidOn={true}
              fingersPrinted={state.fingersPrinted}
              label={isAr ? 'بصمة القفازات' : 'Glove Print'}
              subLabel={isAr ? 'اسحب للحاضنة' : 'To Incubator'}
              badgeColor="#059669"
              testId="cleanroom-inc-plate-glove"
              onPointerDown={(e) => beginDrag('inc-glove', e)}
            />
          )}

          {/* ================= FLOATING DRAGGED OVERLAYS ================= */}
          {dragMode === 'rodac-body' && (
            <g pointerEvents="none">
              <RodacContactPlateSvg x={dragPos.x} y={dragPos.y} lidOn={false} inverted={true} />
            </g>
          )}
          {dragMode === 'ipa-wipe' && (
            <g pointerEvents="none">
              <SterileIpaWipeSvg x={dragPos.x} y={dragPos.y} active={true} />
            </g>
          )}
          {(dragMode === 'rodac-lid-return' || dragMode === 'glove-lid-return') && (
            <g pointerEvents="none" transform={`translate(${dragPos.x}, ${dragPos.y})`}>
              <circle cx="0" cy="0" r="24" fill="url(#cr-lid-glass)" stroke="#0D9488" strokeWidth="2" />
            </g>
          )}
          {(dragMode === 'inc-activeAir' ||
            dragMode === 'inc-settle' ||
            dragMode === 'inc-rodac' ||
            dragMode === 'inc-glove') && (
            <g pointerEvents="none">
              <TsaPetriPlateSvg
                x={dragPos.x}
                y={dragPos.y}
                radius={22}
                lidOn={true}
                label={dragMode.replace('inc-', '')}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
