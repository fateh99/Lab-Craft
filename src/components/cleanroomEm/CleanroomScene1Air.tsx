import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Wind } from 'lucide-react';
import {
  CLEANROOM_ZONES,
  CleanroomZoneId,
  EmScene1State,
} from '../../engine/cleanroomEmEngine';
import { useI18n } from '../../i18n/I18nContext';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  CleanroomSvgDefs,
  DetachedSamplerHeadSvg,
  DiffPressureGaugeSvg,
  ImpactionAirSamplerSvg,
  SterileVialsZoneSvg,
  TsaPetriPlateSvg,
} from './CleanroomLabVisuals';

interface CleanroomScene1Props {
  zoneId: CleanroomZoneId;
  state: EmScene1State;
  onToggleSamplerHead: (open: boolean) => void;
  onUncapActivePlate: () => void;
  onSeatActivePlate: () => void;
  onAdvanceAirSample: (deltaLiters: number) => void;
  onRemoveActivePlate: () => void;
  onRecapActivePlate: () => void;
  onFirstAirViolation: () => void;
  onPlaceSettlePlate: () => void;
  onOpenSettleLid: () => void;
  onAdvanceSettleExposure: (deltaHours: number) => void;
  onRecapSettlePlate: () => void;
  onAdvanceToScene2: () => void;
}

type DragItem =
  | 'none'
  | 'sampler-head-attached'
  | 'sampler-head-detached'
  | 'active-plate-lid'
  | 'active-plate-body'
  | 'active-plate-seated'
  | 'active-lid-return'
  | 'settle-plate-body'
  | 'settle-lid-open'
  | 'settle-lid-return';

export function CleanroomScene1Air({
  zoneId,
  state,
  onToggleSamplerHead,
  onUncapActivePlate,
  onSeatActivePlate,
  onAdvanceAirSample,
  onRemoveActivePlate,
  onRecapActivePlate,
  onFirstAirViolation,
  onPlaceSettlePlate,
  onOpenSettleLid,
  onAdvanceSettleExposure,
  onRecapSettlePlate,
  onAdvanceToScene2,
}: CleanroomScene1Props) {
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

  const [dragItem, setDragItem] = useState<DragItem>('none');
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [sensorHeld, setSensorHeld] = useState(false);
  const [firstAirFlash, setFirstAirFlash] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastFirstAirAlertRef = useRef<number>(0);

  // Press-and-hold tactile Active Air Sampler pump loop (1000 L / 1 m³)
  useEffect(() => {
    if (!sensorHeld || state.airSampleDone) return;
    const id = window.setInterval(() => {
      onAdvanceAirSample(75);
    }, 100);
    return () => window.clearInterval(id);
  }, [sensorHeld, state.airSampleDone, onAdvanceAirSample]);

  // Accelerated 4-hour passive Settle Plate exposure timer once open beside vials
  useEffect(() => {
    if (!state.settleLidOpened || state.settleExposureHours >= 4) return;
    const id = window.setInterval(() => {
      onAdvanceSettleExposure(0.25);
    }, 140);
    return () => window.clearInterval(id);
  }, [state.settleLidOpened, state.settleExposureHours, onAdvanceSettleExposure]);

  // Coordinates: Mobile Portrait (0 0 420 660) fills 90%+ viewport height; Desktop (0 0 880 500)
  const vbW = isMobile ? 420 : 880;
  const vbH = isMobile ? 660 : 500;

  const gaugePos = isMobile ? { x: 58, y: 74 } : { x: 82, y: 82 };
  const samplerPos = isMobile ? { x: 100, y: 248 } : { x: 215, y: 196 };
  const detachedHeadPos = isMobile ? { x: 202, y: 316 } : { x: 356, y: 244 };
  const vialsPos = isMobile ? { x: 242, y: 196 } : { x: 515, y: 186 };
  const settleMarkPos = isMobile ? { x: 350, y: 246 } : { x: 720, y: 204 };

  const activeTrayPos = isMobile ? { x: 118, y: 528 } : { x: 270, y: 404 };
  const settleTrayPos = isMobile ? { x: 302, y: 528 } : { x: 590, y: 404 };

  const toSvgPt = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
  };

  const getInstruction = (): string => {
    if (state.completed) {
      return isAr
        ? 'اكتملت مراقبة الهواء النشط (1000 L) والترسيبي (4 h) ✓ — انتقل الآن لمراقبة الأسطح (RODAC) والقفازات.'
        : 'Active Air (1000 L) & Settle Plate (4 h) complete ✓ — advance to Surface (RODAC) & Glove Print.';
    }
    if (!state.activePlateRecapped) {
      if (!state.samplerHeadOpen && !state.activePlateSeated && !state.airSampleDone) {
        return isAr
          ? '١. اسحب الرأس الفولاذي المثقّب للأعلى لفتح ساحبة الهواء النشط.'
          : '1. Drag the perforated stainless head upward to open the Active Air Sampler.';
      }
      if (!state.activePlateUncapped) {
        return isAr
          ? '٢. اسحب غطاء طبق الهواء النشط (Active Air TSA) لكشف الآغار.'
          : '2. Swipe the lid off the Active Air TSA plate in the tray below.';
      }
      if (!state.activePlateSeated && !state.airSampleDone) {
        return isAr
          ? '٣. اسحب طبق Active Air المكشوف وضعه داخل مقعد ساحبة الهواء النشط.'
          : '3. Drag the open Active Air plate firmly into the sampler seat.';
      }
      if (!state.samplerHeadLocked && !state.airSampleDone) {
        return isAr
          ? '٤. أعد سحب الرأس المثقّب فوق الساحبة حتى يُقفل بإحكام.'
          : '4. Drag the perforated stainless head back onto the sampler until locked.';
      }
      if (!state.airSampleDone) {
        return isAr
          ? '٥. اضغط مطولاً على مستشعر التشغيل (HOLD) في الساحبة لسحب 1000 L (1 m³).'
          : '5. Press and hold the tactile START sensor on the sampler to draw 1000 L (1 m³).';
      }
      if (!state.samplerHeadOpen && !state.activePlateRemoved) {
        return isAr
          ? '٦. اكتمل سحب 1000 L ✓ — اسحب الرأس المثقّب لفتحه وإخراج الطبق.'
          : '6. 1000 L sampled ✓ — drag the perforated head off to retrieve the plate.';
      }
      if (!state.activePlateRemoved) {
        return isAr
          ? '٧. اسحب طبق Active Air من مقعد الساحبة إلى الصينية.'
          : '7. Drag the sampled Active Air plate from the sampler seat back to the tray.';
      }
      return isAr
        ? '٨. اسحب الغطاء وأعد إغلاق طبق Active Air بإحكام.'
        : '8. Drag the lid back onto the sampled Active Air plate.';
    }
    if (!state.settlePlatePlaced) {
      return isAr
        ? '٩. اسحب الطبق الترسيبي (Settle Plate) إلى علامة الفحص الجانبية — تجنّب المرور فوق القوارير المفتوحة (First Air)!'
        : '9. Drag the Settle Plate to the side sampling mark — never pass over open sterile vials (First Air)!';
    }
    if (!state.settleLidOpened) {
      return isAr
        ? '١٠. اسحب غطاء الطبق الترسيبي جانباً لكشف الآغار وبدء التعريض (4 ساعات).'
        : '10. Swipe the Settle Plate lid off (face-down beside it) to start the 4-hour exposure.';
    }
    if (state.settleExposureHours < 4) {
      return isAr
        ? `جارٍ تعريض الطبق الترسيبي لتدفق الهواء الصفحي (${state.settleExposureHours.toFixed(1)} / 4.0 h)...`
        : `Exposing Settle Plate to laminar airflow (${state.settleExposureHours.toFixed(1)} / 4.0 h)...`;
    }
    return isAr
      ? '١١. اكتمل التعريض (4 ساعات) ✓ — اسحب الغطاء وأغلق الطبق الترسيبي.'
      : '11. 4-hour exposure complete ✓ — drag the lid back to close the Settle Plate.';
  };

  const triggerFirstAirCheck = (pt: { x: number; y: number }) => {
    const insideVialsDanger =
      Math.abs(pt.x - vialsPos.x) < 54 &&
      pt.y > vialsPos.y - 78 &&
      pt.y < vialsPos.y + 32;
    if (insideVialsDanger) {
      const now = performance.now();
      if (now - lastFirstAirAlertRef.current > 1800) {
        lastFirstAirAlertRef.current = now;
        setFirstAirFlash(true);
        window.setTimeout(() => setFirstAirFlash(false), 1200);
        onFirstAirViolation();
      }
    }
  };

  const beginDrag = (item: DragItem, e: React.PointerEvent) => {
    e.stopPropagation();
    safeSetPointerCapture(svgRef.current, e.pointerId);
    const pt = toSvgPt(e);
    dragStartRef.current = pt;
    setDragPos(pt);
    setDragItem(item);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragItem === 'none') return;
    const pt = toSvgPt(e);
    setDragPos(pt);

    if (dragItem === 'settle-plate-body' || dragItem === 'active-plate-body') {
      triggerFirstAirCheck(pt);
    }

    if (dragStartRef.current) {
      const dist = Math.hypot(pt.x - dragStartRef.current.x, pt.y - dragStartRef.current.y);
      if (dragItem === 'sampler-head-attached' && dist > 20) {
        onToggleSamplerHead(true);
        setDragItem('none');
        dragStartRef.current = null;
        return;
      }
      if (dragItem === 'active-plate-lid' && dist > 16) {
        onUncapActivePlate();
        setDragItem('none');
        dragStartRef.current = null;
        return;
      }
      if (dragItem === 'settle-lid-open' && dist > 16) {
        onOpenSettleLid();
        setDragItem('none');
        dragStartRef.current = null;
        return;
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    if (sensorHeld) {
      setSensorHeld(false);
    }
    if (dragItem === 'none') return;
    const pt = dragPos;

    if (dragItem === 'active-plate-body') {
      if (Math.hypot(pt.x - samplerPos.x, pt.y - (samplerPos.y - 12)) < 68) {
        onSeatActivePlate();
      }
    } else if (dragItem === 'sampler-head-detached') {
      if (Math.hypot(pt.x - samplerPos.x, pt.y - (samplerPos.y - 18)) < 68) {
        onToggleSamplerHead(false);
      }
    } else if (dragItem === 'active-plate-seated') {
      if (pt.y > (isMobile ? 310 : 280) || Math.hypot(pt.x - activeTrayPos.x, pt.y - activeTrayPos.y) < 95) {
        onRemoveActivePlate();
      }
    } else if (dragItem === 'active-lid-return') {
      if (Math.hypot(pt.x - activeTrayPos.x, pt.y - activeTrayPos.y) < 62) {
        onRecapActivePlate();
      }
    } else if (dragItem === 'settle-plate-body') {
      if (Math.hypot(pt.x - settleMarkPos.x, pt.y - settleMarkPos.y) < 68) {
        onPlaceSettlePlate();
      }
    } else if (dragItem === 'settle-lid-return') {
      if (Math.hypot(pt.x - settleMarkPos.x, pt.y - settleMarkPos.y) < 64) {
        onRecapSettlePlate();
      }
    }

    setDragItem('none');
    dragStartRef.current = null;
  };

  const activePlateInTray = !state.activePlateSeated;
  const activePlateLidWaitingReturn = state.activePlateRemoved && !state.activePlateRecapped;
  const settleLidPos = { x: settleMarkPos.x - (isMobile ? 0 : 72), y: settleMarkPos.y + (isMobile ? 64 : 20) };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Live SOP Instruction Banner */}
      <div className="shrink-0 bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex items-center justify-between gap-2">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <Wind className="w-4 h-4 text-sky-600 shrink-0 mt-0.5 sm:mt-0" />
          <p className="text-xs sm:text-sm font-extrabold text-slate-800 leading-snug line-clamp-2 sm:truncate">
            {getInstruction()}
          </p>
        </div>

        {state.completed ? (
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="cleanroom-scene1-next-btn"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'الأسطح والقفازات' : 'Surface & Gloves'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        ) : (
          <span
            className="shrink-0 text-[11px] font-mono font-bold text-sky-800 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg"
            dir="ltr"
          >
            {zone.shortCode} · +{zone.differentialPressurePa} Pa
          </span>
        )}
      </div>

      {/* Main Tactile Zero-Button SVG Cleanroom Bench */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-1 sm:p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          direction="ltr"
          data-testid="cleanroom-scene1-svg"
          data-tour="cleanroom-scene1-bench"
          className="w-full h-full max-h-full touch-none select-none rounded-2xl border border-slate-200 bg-white shadow-inner"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={() => handlePointerUp()}
        >
          <CleanroomSvgDefs />

          {/* ================= TOP ZONE (~58%): LAF FILLING ZONE ================= */}
          <rect
            x="10"
            y="10"
            width={vbW - 20}
            height={isMobile ? 378 : 302}
            rx="16"
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* HEPA Ceiling Diffuser Bar */}
          <rect x="20" y="16" width={vbW - 40} height="22" rx="6" fill="#0F172A" />
          <text
            x={vbW / 2}
            y="30.5"
            textAnchor="middle"
            fontSize={isMobile ? '10.5' : '12'}
            fontWeight="900"
            fill="#38BDF8"
            direction="ltr"
          >
            HEPA LAF · {zone.shortCode} · {zone.airflowVelocityMs} m/s
          </text>

          {/* Animated Downward Unidirectional Laminar Airflow Lines */}
          {(isMobile ? [92, 152, 212, 272, 332] : [150, 260, 370, 480, 590, 700, 790]).map(
            (ax, idx) => (
              <g key={idx} pointerEvents="none">
                <line
                  x1={ax}
                  y1="40"
                  x2={ax}
                  y2={isMobile ? 344 : 272}
                  stroke="url(#cr-hepa-flow)"
                  strokeWidth="2.4"
                  strokeDasharray="8 6"
                />
                <polygon
                  points={`${ax - 4},${isMobile ? 128 : 112} ${ax + 4},${isMobile ? 128 : 112} ${ax},${isMobile ? 136 : 120}`}
                  fill="#0284C7"
                  fillOpacity="0.45"
                />
              </g>
            )
          )}

          {/* Brushed Stainless Steel Filling Bench Deck */}
          <rect
            x="22"
            y={isMobile ? 242 : 196}
            width={vbW - 44}
            height={isMobile ? 128 : 104}
            rx="10"
            fill="url(#cr-steel-bench)"
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <line
            x1="34"
            y1={isMobile ? 298 : 246}
            x2={vbW - 34}
            y2={isMobile ? 298 : 246}
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeOpacity="0.7"
          />

          {/* Live Differential Pressure Gauge (+15 Pa) */}
          <DiffPressureGaugeSvg
            x={gaugePos.x}
            y={gaugePos.y}
            pressurePa={zone.differentialPressurePa}
            scale={isMobile ? 0.92 : 1.05}
          />

          {/* Open Sterile Filling Vials — First Air Protection Zone */}
          <SterileVialsZoneSvg
            x={vialsPos.x}
            y={vialsPos.y}
            firstAirAlert={firstAirFlash}
            label={isAr ? 'الهواء الأولي (First Air)' : 'FIRST AIR · Open Vials'}
          />

          {/* Designated Settle Plate Mark (Beside — NOT Over — Open Vials) */}
          <g transform={`translate(${settleMarkPos.x}, ${settleMarkPos.y})`} data-testid="cleanroom-settle-zone">
            <circle
              cx="0"
              cy="0"
              r={isMobile ? 33 : 36}
              fill={state.settlePlatePlaced ? '#ECFDF5' : '#FFFFFF'}
              fillOpacity="0.82"
              stroke={state.settlePlatePlaced ? '#059669' : '#0284C7'}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            {!state.settlePlatePlaced && (
              <>
                <text
                  x="0"
                  y="-3"
                  textAnchor="middle"
                  fontSize={isMobile ? '9.5' : '10'}
                  fontWeight="900"
                  fill="#0369A1"
                  direction={isAr ? 'rtl' : 'ltr'}
                >
                  {isAr ? 'موضع الترسيب' : 'Settle Spot'}
                </text>
                <text x="0" y="10" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#64748B" direction="ltr">
                  4 h TSA
                </text>
              </>
            )}
          </g>

          {/* Impaction Active Air Sampler */}
          <ImpactionAirSamplerSvg
            x={samplerPos.x}
            y={samplerPos.y}
            headOpen={state.samplerHeadOpen}
            plateSeated={state.activePlateSeated}
            headLocked={state.samplerHeadLocked}
            volumeL={state.airSampleVolumeL}
            samplingActive={sensorHeld}
            scale={isMobile ? 0.92 : 1.05}
            sensorLabel={isAr ? 'اضغط 1000L' : 'HOLD 1000L'}
            onHeadPointerDown={(e) => beginDrag('sampler-head-attached', e)}
            onSeatedPlatePointerDown={(e) => {
              if (state.airSampleDone && state.samplerHeadOpen) {
                beginDrag('active-plate-seated', e);
              }
            }}
            onSensorDown={(e) => {
              e.stopPropagation();
              safeSetPointerCapture(svgRef.current, e.pointerId);
              if (state.activePlateSeated && state.samplerHeadLocked && !state.airSampleDone) {
                setSensorHeld(true);
              } else if (!state.airSampleDone) {
                onAdvanceAirSample(0);
              }
            }}
          />

          {/* Detached Perforated Stainless Head */}
          {state.samplerHeadOpen && dragItem !== 'sampler-head-detached' && (
            <DetachedSamplerHeadSvg
              x={detachedHeadPos.x}
              y={detachedHeadPos.y}
              label={isAr ? 'الرأس المثقّب (300 ثقب)' : '300-Hole Head'}
              onPointerDown={(e) => beginDrag('sampler-head-detached', e)}
            />
          )}

          {/* Placed Settle Plate */}
          {state.settlePlatePlaced && (
            <TsaPetriPlateSvg
              x={settleMarkPos.x}
              y={settleMarkPos.y}
              radius={isMobile ? 27 : 31}
              lidOn={!state.settleLidOpened || state.settleRecapped}
              label={isAr ? 'الطبق الترسيبي' : 'Settle Plate'}
              subLabel={
                state.settleRecapped
                  ? '4.0 h ✓'
                  : state.settleLidOpened
                    ? `${state.settleExposureHours.toFixed(1)} / 4.0 h`
                    : isAr
                      ? 'اسحب الغطاء'
                      : 'Swipe Lid Off'
              }
              badgeColor={state.settleRecapped ? '#059669' : '#0284C7'}
              exposurePct={
                state.settleLidOpened && !state.settleRecapped
                  ? (state.settleExposureHours / 4) * 100
                  : 0
              }
              testId="cleanroom-settle-plate-placed"
              onPointerDown={(e) => {
                if (!state.settleLidOpened) {
                  beginDrag('settle-lid-open', e);
                }
              }}
            />
          )}

          {/* Settle Plate Lid Resting Face-Down Beside It */}
          {state.settleLidOpened && !state.settleRecapped && dragItem !== 'settle-lid-return' && (
            <g
              transform={`translate(${settleLidPos.x}, ${settleLidPos.y})`}
              onPointerDown={(e) => {
                if (state.settleExposureHours >= 4) {
                  beginDrag('settle-lid-return', e);
                }
              }}
              data-testid="cleanroom-settle-lid-waiting"
              style={{ cursor: state.settleExposureHours >= 4 ? 'grab' : 'default' }}
            >
              <circle cx="0" cy="0" r="22" fill="url(#cr-lid-glass)" stroke="#0284C7" strokeWidth="1.6" strokeDasharray="3 2" />
              <text x="0" y="3" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0369A1">
                {state.settleExposureHours >= 4
                  ? isAr
                    ? 'أعد الغطاء'
                    : 'Drag Lid'
                  : isAr
                    ? 'غطاء مقلوب'
                    : 'Lid Down'}
              </text>
            </g>
          )}

          {/* ================= BOTTOM ZONE (~40%): SAMPLING MEDIA TRAY ================= */}
          <rect
            x="10"
            y={isMobile ? 402 : 322}
            width={vbW - 20}
            height={isMobile ? 246 : 168}
            rx="16"
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x={vbW / 2}
            y={isMobile ? 430 : 344}
            textAnchor="middle"
            fontSize={isMobile ? '12' : '13'}
            fontWeight="900"
            fill="#0F172A"
            direction={isAr ? 'rtl' : 'ltr'}
          >
            {isAr
              ? 'صينية أطباق TSA المعقّمة (90 mm) — اسحب باللمس لتنفيذ الفحص'
              : 'Sterile 90 mm TSA Media Tray — Drag Directly to Operate'}
          </text>

          {/* Active Air 90 mm TSA Plate in Tray */}
          {activePlateInTray && dragItem !== 'active-plate-body' && (
            <TsaPetriPlateSvg
              x={activeTrayPos.x}
              y={activeTrayPos.y}
              radius={isMobile ? 31 : 34}
              lidOn={!state.activePlateUncapped || state.activePlateRecapped}
              label={isAr ? 'طبق الهواء النشط' : 'Active Air Plate'}
              subLabel={
                state.activePlateRecapped
                  ? '1000 L ✓'
                  : state.activePlateRemoved
                    ? isAr
                      ? 'أعد الغطاء'
                      : 'Replace Lid'
                    : state.activePlateUncapped
                      ? isAr
                        ? 'اسحب للساحبة'
                        : 'Drag to Sampler'
                      : isAr
                        ? 'اسحب الغطاء أولاً'
                        : 'Swipe Lid Off'
              }
              badgeColor={state.activePlateRecapped ? '#059669' : '#0284C7'}
              testId="cleanroom-active-plate-tray"
              onPointerDown={(e) => {
                if (state.activePlateRecapped) return;
                if (!state.activePlateUncapped) {
                  beginDrag('active-plate-lid', e);
                } else if (!state.airSampleDone) {
                  beginDrag('active-plate-body', e);
                }
              }}
            />
          )}

          {/* Active Air Lid Resting Beside Tray When Ready to Recap */}
          {activePlateLidWaitingReturn && dragItem !== 'active-lid-return' && (
            <g
              transform={`translate(${activeTrayPos.x + 68}, ${activeTrayPos.y})`}
              onPointerDown={(e) => beginDrag('active-lid-return', e)}
              data-testid="cleanroom-active-lid-waiting"
              style={{ cursor: 'grab' }}
            >
              <circle cx="0" cy="0" r="22" fill="url(#cr-lid-glass)" stroke="#0D9488" strokeWidth="1.8" />
              <text x="0" y="3" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0F766E">
                {isAr ? 'أغلق الطبق' : 'Drag Lid'}
              </text>
            </g>
          )}

          {/* Settle Plate in Tray (Before Placement) */}
          {!state.settlePlatePlaced && dragItem !== 'settle-plate-body' && (
            <TsaPetriPlateSvg
              x={settleTrayPos.x}
              y={settleTrayPos.y}
              radius={isMobile ? 31 : 34}
              lidOn={true}
              label={isAr ? 'الطبق الترسيبي' : 'Settle Plate'}
              subLabel={isAr ? 'اسحب بجانب القوارير' : 'Drag Beside Vials'}
              badgeColor="#0D9488"
              testId="cleanroom-settle-plate-tray"
              onPointerDown={(e) => beginDrag('settle-plate-body', e)}
            />
          )}

          {/* ================= FLOATING DRAGGED TOOL OVERLAYS ================= */}
          {dragItem === 'active-plate-body' && (
            <g pointerEvents="none">
              <TsaPetriPlateSvg
                x={dragPos.x}
                y={dragPos.y}
                radius={28}
                lidOn={false}
                label="Active Air"
              />
            </g>
          )}
          {dragItem === 'active-plate-seated' && (
            <g pointerEvents="none">
              <TsaPetriPlateSvg
                x={dragPos.x}
                y={dragPos.y}
                radius={28}
                lidOn={false}
                label="1000 L ✓"
              />
            </g>
          )}
          {dragItem === 'sampler-head-detached' && (
            <g pointerEvents="none">
              <DetachedSamplerHeadSvg x={dragPos.x} y={dragPos.y} label="300-Hole" />
            </g>
          )}
          {dragItem === 'settle-plate-body' && (
            <g pointerEvents="none">
              <TsaPetriPlateSvg
                x={dragPos.x}
                y={dragPos.y}
                radius={28}
                lidOn={true}
                label="Settle 4 h"
              />
            </g>
          )}
          {(dragItem === 'active-lid-return' || dragItem === 'settle-lid-return') && (
            <g pointerEvents="none" transform={`translate(${dragPos.x}, ${dragPos.y})`}>
              <circle cx="0" cy="0" r="24" fill="url(#cr-lid-glass)" stroke="#0284C7" strokeWidth="2" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
