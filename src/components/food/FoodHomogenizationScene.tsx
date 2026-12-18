import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Hand,
  Lock,
  Play,
  Scale,
  Unlock,
} from 'lucide-react';
import {
  BLENDER_DURATION_SEC,
  FoodPlateCountState,
  TARGET_BPW_VOLUME_ML,
  TARGET_SAMPLE_MASS_G,
  getBalanceReadoutG,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import {
  Point2D,
  clientToSvgPoint,
  isPointInRect,
} from '../../utils/kineticPointer';
import {
  PORTRAIT_BENCH_VB,
  ZoneTransform,
  formatSvgTransform,
  mapLocalRectToRoot,
} from '../../utils/responsiveSvgLayout';

export interface FoodHomogenizationSceneProps {
  state: FoodPlateCountState;
  onPlaceBag: () => void;
  onTareBalance: () => void;
  onAddSample: () => void;
  onPourBpw: () => void;
  onLoadBlender: () => void;
  onToggleDoor: () => void;
  onStartBlender: () => void;
  onProceedScene2: () => void;
}

const DESKTOP_W = 820;
const DESKTOP_H = 340;

const BALANCE_DROP_LOCAL = { x: 236, y: 34, width: 190, height: 178 };
const BLENDER_DROP_LOCAL = { x: 530, y: 112, width: 208, height: 156 };

const IDENTITY_XF: ZoneTransform = { tx: 0, ty: 0, scale: 1 };
// Top-Left Balance in 420x560 portrait (local x=220..438 -> root x=12..197, y=42..274 -> root y=40..237)
const BALANCE_XF_PORTRAIT: ZoneTransform = { tx: -175, ty: 4, scale: 0.85 };
// Top-Right Paddle Blender in 420x560 portrait (local x=520..750 -> root x=214..403, y=70..274 -> root y=14..237)
const BLENDER_XF_PORTRAIT: ZoneTransform = { tx: -212, ty: 14 - 70 * 0.82, scale: 0.82 };

type ActiveDrag = 'bag-to-balance' | 'sample-scoop' | 'bpw-bottle' | 'bag-to-blender' | null;

/**
 * Scene 1 — Aseptic Weighing & Paddle Homogenization (10^-1 Primary Suspension).
 * 100% Brand-Neutral, Zero Procedural Action Buttons.
 */
export function FoodHomogenizationScene({
  state,
  onPlaceBag,
  onTareBalance,
  onAddSample,
  onPourBpw,
  onLoadBlender,
  onToggleDoor,
  onStartBlender,
  onProceedScene2,
}: FoodHomogenizationSceneProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const balanceXf = isPortrait ? BALANCE_XF_PORTRAIT : IDENTITY_XF;
  const blenderXf = isPortrait ? BLENDER_XF_PORTRAIT : IDENTITY_XF;

  const balanceDropRect = mapLocalRectToRoot(BALANCE_DROP_LOCAL, balanceXf);
  const blenderDropRect = mapLocalRectToRoot(BLENDER_DROP_LOCAL, blenderXf);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDrag>(null);
  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [hoverZone, setHoverZone] = useState<'balance' | 'blender' | null>(null);

  const balanceReadout = getBalanceReadoutG(state);
  const canTare = state.bagOnBalance && !state.balanceTared && state.sampleMassG === 0;
  const canAddSample = state.bagOnBalance && state.sampleMassG < TARGET_SAMPLE_MASS_G;
  const canPourBpw =
    state.bagOnBalance &&
    state.sampleMassG >= TARGET_SAMPLE_MASS_G &&
    state.bpwVolumeMl < TARGET_BPW_VOLUME_ML;
  const canLoadBlender =
    state.bagOnBalance &&
    state.sampleMassG >= TARGET_SAMPLE_MASS_G &&
    state.bpwVolumeMl >= TARGET_BPW_VOLUME_ML &&
    !state.bagInBlender;

  const toSvg = (e: React.PointerEvent) =>
    clientToSvgPoint(
      svgRef.current,
      e.clientX,
      e.clientY,
      e.pointerType,
      vbW,
      vbH
    );

  const startDrag = (kind: Exclude<ActiveDrag, null>, e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    labAudio.playClick();
    const pt = toSvg(e);
    setActiveDrag(kind);
    setDragPos(pt);
    setHoverZone(
      kind === 'bag-to-blender'
        ? isPointInRect(pt, blenderDropRect)
          ? 'blender'
          : null
        : isPointInRect(pt, balanceDropRect)
          ? 'balance'
          : null
    );
  };

  const moveDrag = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeDrag) return;
    const pt = toSvg(e);
    setDragPos(pt);
    if (activeDrag === 'bag-to-blender') {
      setHoverZone(isPointInRect(pt, blenderDropRect) ? 'blender' : null);
    } else {
      setHoverZone(isPointInRect(pt, balanceDropRect) ? 'balance' : null);
    }
  };

  const endDrag = (e: React.PointerEvent<SVGGElement>) => {
    if (!activeDrag) return;
    const pt = toSvg(e);
    const kind = activeDrag;
    setActiveDrag(null);
    setDragPos(null);
    setHoverZone(null);

    if (kind === 'bag-to-balance' && isPointInRect(pt, balanceDropRect)) {
      onPlaceBag();
    } else if (kind === 'sample-scoop' && isPointInRect(pt, balanceDropRect)) {
      onAddSample();
    } else if (kind === 'bpw-bottle' && isPointInRect(pt, balanceDropRect)) {
      onPourBpw();
    } else if (kind === 'bag-to-blender' && isPointInRect(pt, blenderDropRect)) {
      onLoadBlender();
    }
  };

  const instructionText = !state.bagOnBalance && !state.bagInBlender
    ? isAr
      ? '1. اسحب كيس التجانس المفلتر العقيم وضعه على كفّة الميزان التحليلي.'
      : '1. Drag the sterile filter bag onto the analytical balance pan.'
    : !state.balanceTared && state.sampleMassG === 0
      ? isAr
        ? '2. اضغط مفتاح TARE لتصفير وزن الكيس الفارغ (0.0 g) قبل التوزين.'
        : '2. Press the physical TARE key to zero the empty bag (0.0 g) before weighing.'
      : state.sampleMassG < TARGET_SAMPLE_MASS_G
        ? isAr
          ? '3. اسحب ملعقة العينة الغذائية (25.0 g) وأفرغها داخل الكيس المعقّم.'
          : '3. Drag the 25.0 g food sample scoop and drop it into the sterile bag.'
        : state.bpwVolumeMl < TARGET_BPW_VOLUME_ML
          ? isAr
            ? '4. اسحب قارورة BPW (225 mL) فوق الكيس لتشكيل المعلّق الابتدائي 10⁻¹.'
            : '4. Drag the 225 mL BPW bottle over the bag to pour a 1:10 (10⁻¹) suspension.'
          : !state.bagInBlender
            ? isAr
              ? '5. اسحب الكيس المحضّر من الميزان إلى داخل حجرة المجانس المجدافي.'
              : '5. Drag the prepared 10⁻¹ bag from the balance into the Paddle Blender chamber.'
            : !state.blenderDoorClosed
              ? isAr
                ? '6. أغلق قفل باب المجانس المجدافي قبل بدء التشغيل.'
                : '6. Close and latch the Paddle Blender door before starting.'
              : state.blenderRunning
                ? isAr
                  ? 'جارٍ التجانس المجدافي الإيقاعي لتحضير المعلّق الابتدائي 10⁻¹...'
                  : 'Homogenizing sample with rhythmic paddle strokes (10⁻¹ suspension)...'
                : !state.homogenizationDone
                  ? isAr
                    ? '7. شغّل دورة التجانس المجدافي لمدة 60 ثانية.'
                    : '7. Start the 60-second paddle homogenization cycle.'
                  : isAr
                    ? 'اكتمل المعلّق الابتدائي 10⁻¹ بنجاح — انتقل إلى المرحلة 2: التخفيفات العشرية.'
                    : 'Primary 10⁻¹ homogenate ready — proceed to Scene 2: Serial Dilutions.';

  const blendPct = Math.round((state.blenderElapsedSec / BLENDER_DURATION_SEC) * 100);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Compact Instruction Header */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
        <span className="font-bold text-slate-800 truncate">{instructionText}</span>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold text-sky-700 shrink-0 tabular-nums"
        >
          {state.bagInBlender
            ? `${Math.round(state.blenderElapsedSec)}s / 60s`
            : `${balanceReadout.toFixed(1)} g`}
        </span>
      </div>

      {/* Safety Interlock Banner */}
      {state.doorOpenInterlockTriggered && (
        <div
          data-testid="food-door-interlock-warning"
          className="shrink-0 rounded-xl bg-amber-50 border border-amber-300 px-3 py-1.5 text-[11px] font-extrabold text-amber-950 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'قفل الأمان نشط! لا يمكن تشغيل المجانس المجدافي والباب مفتوح — أغلق القفل أولاً.'
              : 'Safety interlock active! Paddle Blender cannot start with the door open — close the latch first.'}
          </span>
        </div>
      )}

      {/* Hero Interactive Bench SVG */}
      <div
        data-tour="food-stage"
        className="relative flex-1 min-h-0 rounded-2xl bg-gradient-to-b from-slate-50 via-white to-sky-50/40 border border-slate-200/80 overflow-hidden flex items-center justify-center p-1 sm:p-2"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          direction="ltr"
          className="w-full h-full max-h-full select-none touch-none"
          role="img"
          aria-label={
            isAr
              ? 'منضدة التوزين التحليلي وجهاز التجانس المجدافي التفاعلية'
              : 'Interactive Analytical Balance and Paddle Blender Bench'
          }
        >
          <defs>
            <linearGradient id="foodBenchSurface" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
            <linearGradient id="steelBody" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="55%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient id="bpwFluid" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.95" />
            </linearGradient>
          </defs>

          {/* Bench Surface / Portrait 2-Zone Backdrop */}
          {isPortrait ? (
            <>
              <rect x="10" y="234" width="400" height="12" rx="6" fill="url(#foodBenchSurface)" />
              <text
                x="104"
                y="270"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="14.5"
                fontWeight="800"
                fill="#0F172A"
              >
                {isAr ? 'الميزان التحليلي' : 'Analytical Balance'}
              </text>
              <text
                x="308"
                y="270"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="14.5"
                fontWeight="800"
                fill="#0F172A"
              >
                {isAr ? 'المجانس المجدافي' : 'Paddle Blender'}
              </text>
              {/* Bottom Tools & Reagents Tray */}
              <rect
                x="12"
                y="296"
                width="396"
                height="252"
                rx="22"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.6"
              />
              <text
                x="210"
                y="324"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize="14.5"
                fontWeight="800"
                fill="#0F172A"
              >
                {isAr ? 'صينية العينة والأدوات المعقّمة (اسحب)' : 'Sample, Bag & Diluent Tray (Drag)'}
              </text>
            </>
          ) : (
            <rect x="36" y="274" width="748" height="24" rx="12" fill="url(#foodBenchSurface)" />
          )}

          {/* ==================== DIGITAL ANALYTICAL BALANCE ==================== */}
          <g data-testid="food-balance-unit" transform={formatSvgTransform(balanceXf)}>
            {(activeDrag === 'bag-to-balance' ||
              activeDrag === 'sample-scoop' ||
              activeDrag === 'bpw-bottle') && (
              <rect
                x="244"
                y="34"
                width="172"
                height="164"
                rx="14"
                fill={hoverZone === 'balance' ? 'rgba(14, 165, 233, 0.14)' : 'rgba(14, 165, 233, 0.04)'}
                stroke="#0284C7"
                strokeWidth={hoverZone === 'balance' ? '3' : '2'}
                strokeDasharray="6 4"
                className="animate-pulse"
              />
            )}

            <rect x="246" y="186" width="166" height="12" rx="6" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
            <rect x="312" y="198" width="34" height="12" fill="#94A3B8" />

            <path
              d="M236 210 H422 L438 274 H220 Z"
              fill="url(#steelBody)"
              stroke="#64748B"
              strokeWidth="2.2"
            />
            <rect x="250" y="222" width="114" height="38" rx="7" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
            <text
              data-testid="food-balance-lcd"
              x="356"
              y="248"
              textAnchor="end"
              fontSize={isPortrait ? '18' : '16'}
              fontWeight="800"
              fill="#34D399"
              fontFamily="JetBrains Mono, monospace"
            >
              {balanceReadout.toFixed(1)} g
            </text>
            {state.balanceTared && (
              <text
                x="258"
                y="236"
                fontSize={isPortrait ? '10.5' : '8'}
                fontWeight="800"
                fill="#38BDF8"
              >
                {isAr ? 'تصفير' : 'TARE'}
              </text>
            )}

            <g
              data-testid="food-balance-tare-svg"
              onClick={canTare ? onTareBalance : undefined}
              className={canTare ? 'cursor-pointer' : ''}
            >
              <rect
                x="370"
                y="222"
                width="48"
                height="38"
                rx="7"
                fill={canTare ? '#0284C7' : '#CBD5E1'}
                stroke={canTare ? '#0369A1' : '#94A3B8'}
                strokeWidth="1.8"
              />
              <text
                x="394"
                y="246"
                textAnchor="middle"
                fontSize={isPortrait ? '13' : '10'}
                fontWeight="800"
                fill={canTare ? '#FFFFFF' : '#475569'}
              >
                {isAr ? 'تصفير' : 'TARE'}
              </text>
            </g>

            {!isPortrait && (
              <text
                x="329"
                y="302"
                textAnchor="middle"
                className="fill-slate-700 text-[12px] font-extrabold"
              >
                {isAr ? 'ميزان تحليلي رقمي' : 'Digital Analytical Balance'}
              </text>
            )}
          </g>

          {/* ==================== PADDLE BLENDER (BRAND-NEUTRAL) ==================== */}
          <g data-testid="food-paddle-blender" transform={formatSvgTransform(blenderXf)}>
            <rect
              x="520"
              y="70"
              width="230"
              height="204"
              rx="18"
              fill="url(#steelBody)"
              stroke="#475569"
              strokeWidth="2.5"
            />
            <rect x="538" y="82" width="194" height="38" rx="8" fill="#0F172A" />
            <text
              data-testid="food-blender-timer"
              x="552"
              y="108"
              fontSize={isPortrait ? '17.5' : '15'}
              fontWeight="800"
              fill="#38BDF8"
              fontFamily="JetBrains Mono, monospace"
            >
              {Math.round(state.blenderElapsedSec).toString().padStart(2, '0')}s / 60s
            </text>
            <text
              x="722"
              y="107"
              textAnchor="end"
              fontSize={isPortrait ? '13.5' : '10'}
              fontWeight="800"
              fill={
                state.homogenizationDone
                  ? '#34D399'
                  : state.blenderRunning
                    ? '#FCD34D'
                    : state.blenderDoorClosed
                      ? '#6EE7B7'
                      : '#FB7185'
              }
            >
              {state.homogenizationDone
                ? isAr ? 'مكتمل 10⁻¹' : 'DONE'
                : state.blenderRunning
                  ? isAr ? 'تجانس...' : 'RUN'
                  : state.blenderDoorClosed
                    ? isAr ? 'مُغلق' : 'LOCKED'
                    : isAr ? 'مفتوح' : 'OPEN'}
            </text>

            {/* Chamber window */}
            <g
              data-testid="food-blender-chamber"
              onClick={state.bagInBlender && !state.blenderRunning ? onToggleDoor : undefined}
              className={state.bagInBlender && !state.blenderRunning ? 'cursor-pointer' : ''}
            >
              <rect
                x="546"
                y="132"
                width="178"
                height="122"
                rx="12"
                fill={state.blenderDoorClosed ? '#E0F2FE' : '#F8FAFC'}
                stroke={
                  state.doorOpenInterlockTriggered
                    ? '#F59E0B'
                    : activeDrag === 'bag-to-blender'
                      ? '#10B981'
                      : '#64748B'
                }
                strokeWidth={activeDrag === 'bag-to-blender' && hoverZone === 'blender' ? '3.5' : '2.5'}
                strokeDasharray={activeDrag === 'bag-to-blender' ? '6 4' : undefined}
              />

              {state.bagInBlender ? (
                <g>
                  <rect
                    x="582"
                    y="142"
                    width="106"
                    height="104"
                    rx="7"
                    fill="#FFFFFF"
                    fillOpacity="0.92"
                    stroke="#64748B"
                    strokeWidth="1.8"
                  />
                  <rect
                    x="586"
                    y="164"
                    width="98"
                    height="78"
                    rx="5"
                    fill={blendPct > 55 ? '#FDE68A' : '#FEF3C7'}
                    fillOpacity={blendPct > 55 ? 0.96 : 0.85}
                  />
                  <rect
                    x="592"
                    y="174"
                    width="36"
                    height="56"
                    rx="6"
                    fill="#94A3B8"
                    fillOpacity="0.55"
                    stroke="#475569"
                    strokeWidth="1.5"
                    className={state.blenderRunning ? 'lc-paddle-left' : ''}
                  />
                  <rect
                    x="642"
                    y="174"
                    width="36"
                    height="56"
                    rx="6"
                    fill="#94A3B8"
                    fillOpacity="0.55"
                    stroke="#475569"
                    strokeWidth="1.5"
                    className={state.blenderRunning ? 'lc-paddle-right' : ''}
                  />
                  <text
                    x="635"
                    y="159"
                    textAnchor="middle"
                    fontSize={isPortrait ? '13.5' : '10'}
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    {state.homogenizationDone
                      ? isAr ? 'متجانس 10⁻¹' : '10⁻¹ Ready'
                      : isAr ? 'كيس 1:10' : '1:10 Bag'}
                  </text>
                </g>
              ) : (
                <text
                  x="635"
                  y="198"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '15.5' : '11'}
                  fontWeight="800"
                  fill="#64748B"
                >
                  {isAr ? 'اسحب الكيس هنا' : 'Drop 10⁻¹ Bag'}
                </text>
              )}

              <rect
                x="560"
                y={state.blenderDoorClosed ? 242 : 128}
                width="150"
                height="10"
                rx="5"
                fill={state.blenderDoorClosed ? '#059669' : '#E11D48'}
              />
            </g>

            <rect x="546" y="259" width="178" height="7" rx="3.5" fill="#CBD5E1" />
            <rect
              x="546"
              y="259"
              width={(178 * blendPct) / 100}
              height="7"
              rx="3.5"
              fill={state.homogenizationDone ? '#10B981' : '#0EA5E9'}
            />

            {!isPortrait && (
              <text
                x="635"
                y="302"
                textAnchor="middle"
                className="fill-slate-700 text-[12px] font-extrabold"
              >
                {isAr ? 'جهاز التجانس المجدافي' : 'Paddle Blender'}
              </text>
            )}
          </g>

          {/* ==================== BAG ON BALANCE PAN (DRAGGABLE TO BLENDER ONCE READY) ==================== */}
          {state.bagOnBalance && (
            <g
              data-testid="food-bag-on-pan"
              onPointerDown={(e) => {
                if (canLoadBlender) startDrag('bag-to-blender', e);
              }}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoverZone(null);
              }}
              transform={
                activeDrag === 'bag-to-blender' && dragPos
                  ? `translate(${dragPos.x - 329 * balanceXf.scale}, ${dragPos.y - 114 * balanceXf.scale}) scale(${balanceXf.scale})`
                  : formatSvgTransform(balanceXf)
              }
              className={
                canLoadBlender
                  ? 'cursor-grab active:cursor-grabbing touch-none'
                  : 'cursor-default'
              }
            >
              <rect
                x="278"
                y="42"
                width="102"
                height="144"
                rx="8"
                fill="#FFFFFF"
                fillOpacity="0.92"
                stroke={canLoadBlender ? '#10B981' : '#64748B'}
                strokeWidth={canLoadBlender ? 2.8 : 2}
              />
              <rect x="284" y="48" width="90" height="10" rx="3" fill="#0EA5E9" fillOpacity="0.45" />
              <line x1="329" y1="60" x2="329" y2="182" stroke="#CBD5E1" strokeWidth="1.5" strokeDasharray="3 3" />

              {state.bpwVolumeMl > 0 && (
                <rect x="282" y="100" width="94" height="82" rx="5" fill="url(#bpwFluid)" />
              )}

              {state.sampleMassG > 0 && (
                <g>
                  <ellipse cx="318" cy="166" rx="26" ry="13" fill="#D97706" fillOpacity="0.72" />
                  <ellipse cx="344" cy="168" rx="18" ry="10" fill="#B45309" fillOpacity="0.65" />
                  <circle cx="308" cy="162" r="5" fill="#F59E0B" />
                  <circle cx="332" cy="160" r="4.5" fill="#FBBF24" />
                </g>
              )}

              <text
                x="329"
                y="86"
                textAnchor="middle"
                fontSize={isPortrait ? '13.5' : '10'}
                fontWeight="800"
                fill="#0F172A"
              >
                {state.bpwVolumeMl >= TARGET_BPW_VOLUME_ML
                  ? isAr ? 'اسحب ←' : 'Drag →'
                  : state.sampleMassG > 0
                    ? '25.0 g'
                    : isAr ? 'كيس فارغ' : 'Empty'}
              </text>
            </g>
          )}

          {/* ==================== DRAGGABLE BENCH ITEMS ==================== */}
          {/* 1. Sterile Filter Bag (before placed on balance) */}
          {!state.bagOnBalance && !state.bagInBlender && (
            <g
              data-testid="food-bag-source"
              onPointerDown={(e) => startDrag('bag-to-balance', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoverZone(null);
              }}
              transform={
                activeDrag === 'bag-to-balance' && dragPos
                  ? `translate(${dragPos.x - 107}, ${dragPos.y - 186})`
                  : isPortrait
                    ? 'translate(103, 250)'
                    : undefined
              }
              className="cursor-grab active:cursor-grabbing touch-none"
            >
              <rect x="46" y="102" width="122" height="172" fill="transparent" />
              <rect
                x="56"
                y="110"
                width="102"
                height="152"
                rx="10"
                fill="#FFFFFF"
                fillOpacity="0.96"
                stroke="#0EA5E9"
                strokeWidth="2.6"
              />
              <line x1="107" y1="126" x2="107" y2="254" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 3" />
              <rect x="64" y="118" width="86" height="12" rx="4" fill="#38BDF8" fillOpacity="0.32" />
              <text
                x="107"
                y="192"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '14.5' : '11'}
                fontWeight="800"
                fill="#0369A1"
              >
                {isAr ? 'كيس مفلتر' : 'Filter Bag'}
              </text>
              <text
                x="107"
                y={isPortrait ? '216' : '210'}
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '13' : '10'}
                fontWeight="700"
                fill="#475569"
              >
                {isAr ? 'اسحب للميزان ↑' : 'Drag to Pan ↑'}
              </text>
            </g>
          )}

          {/* 2. Draggable 25.0 g Food Sample Scoop (once bag is on balance) */}
          {state.bagOnBalance && state.sampleMassG < TARGET_SAMPLE_MASS_G && (
            <g
              data-testid="food-sample-scoop"
              onPointerDown={(e) => startDrag('sample-scoop', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoverZone(null);
              }}
              transform={
                activeDrag === 'sample-scoop' && dragPos
                  ? `translate(${dragPos.x - 107}, ${dragPos.y - 68}) rotate(18 107 68)`
                  : isPortrait
                    ? 'translate(-4, 358) scale(1.12)'
                    : undefined
              }
              className="cursor-grab active:cursor-grabbing touch-none"
            >
              <rect x="34" y="20" width="150" height="90" rx="16" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="2.2" />
              <rect x="48" y="54" width="54" height="9" rx="4.5" fill="#94A3B8" />
              <ellipse cx="132" cy="56" rx="28" ry="16" fill="#D97706" stroke="#92400E" strokeWidth="1.6" />
              <circle cx="126" cy="51" r="5" fill="#FBBF24" />
              <circle cx="138" cy="53" r="4" fill="#F59E0B" />
              <text
                x="109"
                y="96"
                textAnchor="middle"
                direction={isAr ? 'rtl' : 'ltr'}
                fontSize={isPortrait ? '13' : '10'}
                fontWeight="800"
                fill="#78350F"
              >
                {isAr ? 'عينة 25.0 g (اسحب)' : '25.0 g Sample'}
              </text>
            </g>
          )}

          {/* 3. Draggable 225 mL BPW Diluent Bottle */}
          {(state.bagOnBalance || state.bagInBlender) && (
            <g
              data-testid="food-bpw-bottle-svg"
              onPointerDown={(e) => {
                if (canPourBpw) startDrag('bpw-bottle', e);
              }}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={() => {
                setActiveDrag(null);
                setDragPos(null);
                setHoverZone(null);
              }}
              transform={
                activeDrag === 'bpw-bottle' && dragPos
                  ? `translate(${dragPos.x - 107}, ${dragPos.y - 190}) rotate(48 107 190)`
                  : isPortrait
                    ? 'translate(198, 246)'
                    : undefined
              }
              className={
                canPourBpw
                  ? 'cursor-grab active:cursor-grabbing touch-none'
                  : 'opacity-75 cursor-default'
              }
            >
              <rect x="64" y="106" width="88" height="176" fill="transparent" />
              <rect x="74" y="138" width="66" height="134" rx="12" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2.2" />
              <rect x="88" y="112" width="38" height="22" rx="5" fill="#0284C7" />
              <rect x="92" y="134" width="30" height="8" fill="#E2E8F0" />
              <rect
                x="78"
                y={state.bpwVolumeMl >= TARGET_BPW_VOLUME_ML ? 242 : 168}
                width="58"
                height={state.bpwVolumeMl >= TARGET_BPW_VOLUME_ML ? 26 : 100}
                rx="8"
                fill="url(#bpwFluid)"
              />
              <rect x="80" y="178" width="54" height="44" rx="6" fill="#FFFFFF" fillOpacity="0.95" stroke="#CBD5E1" />
              <text
                x="107"
                y="197"
                textAnchor="middle"
                fontSize={isPortrait ? '13.5' : '10'}
                fontWeight="800"
                fill="#0F172A"
              >
                BPW
              </text>
              <text
                x="107"
                y="214"
                textAnchor="middle"
                fontSize={isPortrait ? '12.5' : '9'}
                fontWeight="800"
                fill="#0369A1"
              >
                225 mL
              </text>
              {activeDrag !== 'bpw-bottle' && (
                <text
                  x="107"
                  y={isPortrait ? '294' : '302'}
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize={isPortrait ? '14' : '11'}
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {canPourBpw
                    ? isAr ? 'اسحب BPW للكيس' : 'Drag BPW Over Bag'
                    : isAr ? 'محلول BPW' : 'BPW Diluent'}
                </text>
              )}
            </g>
          )}
        </svg>
      </div>

      {/* Bottom Instrument Strip */}
      <div
        data-tour="food-tools"
        className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 bg-slate-50/90 border border-slate-200 rounded-2xl p-2"
      >
        <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold text-slate-600 min-w-0 flex-1">
          <Hand className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isAr
              ? 'اسحب الكيس ← صفّر TARE ← اسحب العينة 25g ← اسحب BPW ← اسحب الكيس للمجانس'
              : 'Drag Bag → Press TARE → Drag 25g Sample → Drag BPW → Drag Bag to Blender'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {state.bagOnBalance && (
            <button
              type="button"
              data-testid="food-tare-btn"
              disabled={!canTare}
              onClick={onTareBalance}
              className={`tactile-btn h-10 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                canTare
                  ? 'bg-sky-600 hover:bg-sky-700 border-sky-800 text-white cursor-pointer'
                  : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'تصفير TARE' : 'TARE (0.0 g)'}</span>
            </button>
          )}

          {state.bagInBlender && !state.homogenizationDone && (
            <>
              <button
                type="button"
                data-testid="food-latch-door-btn"
                disabled={state.blenderRunning}
                onClick={onToggleDoor}
                className={`tactile-btn h-10 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  state.blenderDoorClosed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-amber-500 hover:bg-amber-600 border-amber-700 text-white'
                }`}
              >
                {state.blenderDoorClosed ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {state.blenderDoorClosed
                    ? isAr ? 'القفل مُغلق' : 'Door Latched'
                    : isAr ? 'إغلاق القفل' : 'Close Latch'}
                </span>
              </button>

              <button
                type="button"
                data-testid="food-start-blender-btn"
                disabled={state.blenderRunning}
                onClick={onStartBlender}
                className={`tactile-btn h-10 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  state.blenderRunning
                    ? 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                    : 'bg-sky-600 hover:bg-sky-700 border-sky-800 text-white cursor-pointer'
                }`}
              >
                <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {state.blenderRunning
                    ? isAr ? 'جارٍ التجانس...' : 'Blending...'
                    : isAr ? 'تشغيل التجانس (60 s)' : 'Start 60s Homogenize'}
                </span>
              </button>
            </>
          )}

          {state.homogenizationDone && (
            <button
              type="button"
              data-testid="food-goto-scene2-btn"
              onClick={onProceedScene2}
              className="tactile-btn h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'المرحلة 2: التخفيفات والصب' : 'Next: Serial Dilutions'}</span>
              <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isAr ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
