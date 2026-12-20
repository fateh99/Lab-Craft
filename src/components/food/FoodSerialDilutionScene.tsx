import React, { useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Flame,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DilutionLevelId,
  FoodPlateCountState,
  INCUBATION_DURATION_HOURS,
  INCUBATION_TEMP_C,
  areAllDilutionsComplete,
  areAllPlatesInoculated,
  areAllPlatesPoured,
  areAllPlatesSwirled,
  getNextRequiredDilutionTransfer,
  getTubeAwaitingVortex,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { PORTRAIT_BENCH_VB } from '../../utils/responsiveSvgLayout';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

export interface FoodSerialDilutionSceneProps {
  state: FoodPlateCountState;
  onMountTip: () => void;
  onEjectTip: () => void;
  onTransferTube: (target: DilutionLevelId) => void;
  onVortexTube: (tube: DilutionLevelId) => void;
  onInoculatePlate: (dilution: DilutionLevelId) => void;
  onPourPca: () => void;
  onSwirlStep: (delta: number) => void;
  onStartIncubation: () => void;
  onProceedScene3: () => void;
}

const DILUTION_ORDER: readonly DilutionLevelId[] = ['10-2', '10-3', '10-4'];
const DILUTION_LABELS: Record<DilutionLevelId, string> = {
  '10-2': '10⁻²',
  '10-3': '10⁻³',
  '10-4': '10⁻⁴',
};

const DESKTOP_W = 860;
const DESKTOP_H = 340;

/**
 * Scene 2 — 10-Fold Serial Dilutions (10^-1 -> 10^-4) & Pour-Plate (PCA 45 °C) + 30 °C / 72h Incubation.
 */
export function FoodSerialDilutionScene({
  state,
  onMountTip,
  onEjectTip,
  onTransferTube,
  onVortexTube,
  onInoculatePlate,
  onPourPca,
  onSwirlStep,
  onStartIncubation,
  onProceedScene3,
}: FoodSerialDilutionSceneProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const vbW = isPortrait ? PORTRAIT_BENCH_VB.width : DESKTOP_W;
  const vbH = isPortrait ? PORTRAIT_BENCH_VB.height : DESKTOP_H;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const swirlDraggingRef = useRef(false);
  const lastSwirlPtRef = useRef<{ x: number; y: number } | null>(null);

  const nextTransfer = getNextRequiredDilutionTransfer(state);
  const awaitingVortex = getTubeAwaitingVortex(state);
  const allDilutionsDone = areAllDilutionsComplete(state);
  const allInoculated = areAllPlatesInoculated(state);
  const allPoured = areAllPlatesPoured(state);
  const allSwirled = areAllPlatesSwirled(state);

  const instructionText = !allDilutionsDone
    ? !state.tipMounted
      ? isAr
        ? '1. ركّب طرف ماصة عقيم جديد لبدء التخفيفات العشرية (1 mL).'
        : '1. Mount a fresh sterile 1 mL tip to begin serial dilutions.'
      : awaitingVortex
        ? isAr
          ? `امزج أنبوب ${DILUTION_LABELS[awaitingVortex]} على الـ Vortex ثم اطرد الطرف قبل الخطوة التالية.`
          : `Vortex tube ${DILUTION_LABELS[awaitingVortex]}, then eject tip before the next transfer.`
        : state.tipContaminated
          ? isAr
            ? 'اطرد الطرف المستعمل وركّب طرفاً عقيماً جديداً لمنع التلوث المرحّل (Carryover)!'
            : 'Eject the used tip and mount a fresh sterile tip to avoid carryover!'
          : nextTransfer
            ? isAr
              ? `انقل 1 mL من ${nextTransfer.from === '10-1' ? '10⁻¹' : DILUTION_LABELS[nextTransfer.from]} ← ${DILUTION_LABELS[nextTransfer.to]} (اضغط الأنبوب المستهدف).`
              : `Transfer 1 mL from ${nextTransfer.from === '10-1' ? '10⁻¹' : DILUTION_LABELS[nextTransfer.from]} → ${DILUTION_LABELS[nextTransfer.to]} (tap target tube).`
            : ''
    : !allInoculated
      ? !state.tipMounted
        ? isAr
          ? 'ركّب طرفاً عقيماً لتلقيح 1 mL في كل طبق بتري (10⁻²، 10⁻³، 10⁻⁴).'
          : 'Mount a sterile tip to dispense 1 mL into each Petri dish (10⁻², 10⁻³, 10⁻⁴).'
        : isAr
          ? 'اضغط على الأطباق الثلاثة (10⁻² و 10⁻³ و 10⁻⁴) لتلقيح 1 mL في كل طبق.'
          : 'Tap each labeled Petri dish (10⁻², 10⁻³, 10⁻⁴) to inoculate 1 mL.'
      : !allPoured
        ? isAr
          ? 'اسكب وسط PCA المصهور (45 °C) فوق المعلّق البكتيري في الأطباق الثلاثة.'
          : 'Pour molten 45 °C Plate Count Agar (PCA) into all three inoculated dishes.'
        : !allSwirled
          ? isAr
            ? 'حرّك إصبعك برقم 8 فوق الأطباق (أو اضغط تدوير 8) لخلط الوسط قبل التصلّب.'
            : 'Swirl in a figure-8 over the dishes (or tap Figure-8 Swirl) to mix before gelling.'
          : !state.incubationDone
            ? state.incubating
              ? isAr
                ? `جارٍ الحضن المقلوب عند ${INCUBATION_TEMP_C} °C (${state.incubationHours} / ${INCUBATION_DURATION_HOURS} ساعة)...`
                : `Incubating inverted plates at ${INCUBATION_TEMP_C} °C (${state.incubationHours} / ${INCUBATION_DURATION_HOURS} h)...`
              : isAr
                ? 'اقلب الأطباق المتصلّبة داخل حاضنة 30 °C وابدأ حضن 72 ساعة.'
                : 'Invert solidified plates into the 30 °C Incubator for 72 hours.'
            : isAr
              ? 'اكتمل حضن 72 ساعة — انتقل إلى المرحلة 3 لاختيار الطبق الصالح وعدّ المستعمرات.'
              : '72-hour incubation complete — open Scene 3 to select the valid plate and count CFU.';

  const toSvgPt = (clientX: number, clientY: number) =>
    getSvgPoint(svgRef.current, clientX, clientY, {
      viewBox: { x: 0, y: 0, width: vbW, height: vbH },
    });

  const handleSwirlPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (!allPoured || allSwirled) return;
    swirlDraggingRef.current = true;
    lastSwirlPtRef.current = toSvgPt(e.clientX, e.clientY);
    safeSetPointerCapture(e.currentTarget, e.pointerId);
  };

  const handleSwirlPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!swirlDraggingRef.current || !lastSwirlPtRef.current || allSwirled) return;
    const pt = toSvgPt(e.clientX, e.clientY);
    const dx = pt.x - lastSwirlPtRef.current.x;
    const dy = pt.y - lastSwirlPtRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= 16) {
      lastSwirlPtRef.current = pt;
      onSwirlStep(14);
    }
  };

  const handleSwirlPointerUp = (e?: React.PointerEvent<SVGGElement>) => {
    swirlDraggingRef.current = false;
    lastSwirlPtRef.current = null;
    if (e) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
    }
  };

  const nextUninoculatedPlate = DILUTION_ORDER.find(
    (d) => !state.plates[d].inoculated
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2">
      {/* Compact Instruction Bar */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
        <span className="font-bold text-slate-800 truncate">{instructionText}</span>
        <span
          dir="ltr"
          className="font-lab-mono text-[11px] font-extrabold text-sky-700 shrink-0 tabular-nums"
        >
          {state.incubating || state.incubationDone
            ? `${state.incubationHours}h / 72h`
            : allPoured && !allSwirled
              ? `8-Swirl ${state.swirlProgress}%`
              : `${
                  DILUTION_ORDER.filter(
                    (d) => state.dilutions[d].transferred && state.dilutions[d].vortexed
                  ).length
                }/3 Tubes`}
        </span>
      </div>

      {/* Carryover Tip-Reuse Warning Banner */}
      {state.lastTipReuseWarning && (
        <div
          data-testid="food-tip-carryover-warning"
          className="shrink-0 rounded-xl bg-amber-50 border border-amber-300 px-3 py-1.5 text-[11px] font-extrabold text-amber-950 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'تنبيه SOP: إعادة استخدام طرف ماصة ملوّث يسبب تلوثاً مرحّلاً (Carryover) وخصماً من الدقة — اطرد الطرف وركّب طرفاً جديداً!'
              : 'SOP Warning: Reusing a contaminated tip causes bacterial carryover (−15% SOP) — eject and mount a fresh sterile tip!'}
          </span>
        </div>
      )}

      {/* Interactive Hero Dilution & Pour-Plate SVG Bench */}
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
              ? 'حامل التخفيفات العشرية وأطباق صب وسط PCA والحاضنة'
              : 'Serial Dilution Rack, PCA Pour Plates, and 30°C Incubator'
          }
        >
          {!isPortrait && (
            <rect x="24" y="290" width="812" height="20" rx="10" fill="#E2E8F0" />
          )}

          {/* ==================== 10^-1 HOMOGENATE BAG + 3 DILUTION TUBES ==================== */}
          {isPortrait ? (
            <>
              {/* 10^-1 Bag (Top-Left) */}
              <g>
                <rect x="14" y="34" width="82" height="132" rx="10" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2.4" />
                <rect x="19" y="68" width="72" height="92" rx="6" fill="#FDE68A" fillOpacity="0.92" />
                <rect x="21" y="41" width="68" height="12" rx="4" fill="#38BDF8" fillOpacity="0.4" />
                <text
                  x="55"
                  y="118"
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  fill="#0F172A"
                  fontFamily="JetBrains Mono, monospace"
                >
                  10⁻¹
                </text>
                <text
                  x="55"
                  y="192"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize="13.5"
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {isAr ? 'المعلّق' : '1:10 Bag'}
                </text>
              </g>

              {/* Serial Dilution Rack (10^-2, 10^-3, 10^-4) Top-Right */}
              <g>
                <rect x="108" y="138" width="298" height="32" rx="9" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.8" />
                {DILUTION_ORDER.map((id, idx) => {
                  const cx = 158 + idx * 98;
                  const tube = state.dilutions[id];
                  const isNextTarget = nextTransfer?.to === id;
                  const needsVortex = awaitingVortex === id;
                  const liquidFill =
                    id === '10-2'
                      ? tube.transferred ? '#FEF08A' : '#E0F2FE'
                      : id === '10-3'
                        ? tube.transferred ? '#FEF9C3' : '#E0F2FE'
                        : tube.transferred ? '#ECFEFF' : '#E0F2FE';

                  return (
                    <g
                      key={id}
                      data-testid={`food-tube-${id}`}
                      onClick={() => {
                        if (needsVortex) {
                          onVortexTube(id);
                        } else if (isNextTarget) {
                          onTransferTube(id);
                        }
                      }}
                      className={isNextTarget || needsVortex ? 'cursor-pointer' : ''}
                    >
                      <rect x={cx - 42} y="16" width="84" height="184" fill="transparent" />
                      {(isNextTarget || needsVortex) && (
                        <rect
                          x={cx - 32}
                          y="22"
                          width="64"
                          height="152"
                          rx="16"
                          fill="none"
                          stroke={needsVortex ? '#8B5CF6' : '#0284C7'}
                          strokeWidth="2.8"
                          strokeDasharray="6 4"
                          pointerEvents="none"
                        />
                      )}
                      <rect
                        x={cx - 22}
                        y="34"
                        width="44"
                        height="132"
                        rx="18"
                        fill="#FFFFFF"
                        fillOpacity="0.94"
                        stroke={tube.vortexed ? '#10B981' : '#64748B'}
                        strokeWidth="2.4"
                      />
                      <rect
                        x={cx - 18}
                        y={tube.transferred ? 78 : 90}
                        width="36"
                        height={tube.transferred ? 84 : 72}
                        rx="13"
                        fill={liquidFill}
                      />
                      <rect x={cx - 24} y="28" width="48" height="12" rx="5" fill="#0284C7" />
                      <text
                        x={cx}
                        y="122"
                        textAnchor="middle"
                        fontSize="16"
                        fontWeight="800"
                        fill="#0F172A"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {DILUTION_LABELS[id]}
                      </text>
                      <text
                        x={cx}
                        y="192"
                        textAnchor="middle"
                        direction={isAr ? 'rtl' : 'ltr'}
                        fontSize="13"
                        fontWeight="800"
                        fill={
                          tube.vortexed
                            ? '#047857'
                            : needsVortex
                              ? '#6D28D9'
                              : '#475569'
                        }
                      >
                        {tube.vortexed
                          ? '✓ 10 mL'
                          : needsVortex
                            ? isAr ? 'Vortex!' : 'Tap Vortex'
                            : '9 mL BPW'}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Micropipette + Tip Status Strip (Middle) */}
              <g
                data-testid="food-pipette-status"
                onClick={
                  state.tipMounted && state.tipContaminated
                    ? onEjectTip
                    : !state.tipMounted
                      ? onMountTip
                      : undefined
                }
                className={!state.tipMounted || state.tipContaminated ? 'cursor-pointer' : ''}
              >
                <rect
                  x="14"
                  y="212"
                  width="392"
                  height="62"
                  rx="16"
                  fill="#FFFFFF"
                  stroke={
                    state.tipContaminated
                      ? '#F59E0B'
                      : state.tipMounted
                        ? '#10B981'
                        : '#0EA5E9'
                  }
                  strokeWidth="2.4"
                />
                {/* Horizontal Micropipette Vector */}
                <rect x="30" y="233" width="54" height="20" rx="6" fill="#1E293B" />
                <rect x="84" y="238" width="22" height="10" fill="#64748B" />
                {state.tipMounted && (
                  <polygon
                    points="106,237 106,249 138,245 138,241"
                    fill={state.tipContaminated ? '#F59E0B' : '#38BDF8'}
                  />
                )}
                <text
                  x="270"
                  y="248"
                  textAnchor="middle"
                  direction={isAr ? 'rtl' : 'ltr'}
                  fontSize="14.5"
                  fontWeight="800"
                  fill={
                    state.tipContaminated
                      ? '#B45309'
                      : state.tipMounted
                        ? '#047857'
                        : '#0369A1'
                  }
                >
                  {!state.tipMounted
                    ? isAr ? 'بلا طرف — انقر لتركيب طرف عقيم' : 'No Tip — Tap to Mount 1 mL'
                    : state.tipContaminated
                      ? isAr ? 'طرف مستعمل — انقر لطرده!' : 'Used Tip — Tap to Eject!'
                      : isAr ? 'طرف عقيم جاهز (1 mL)' : 'Sterile 1 mL Tip Ready ✓'}
                </text>
              </g>

              {/* 3 Pour-Plate Petri Dishes (Lower-Middle) */}
              <g
                data-testid="food-pour-plates-zone"
                onPointerDown={handleSwirlPointerDown}
                onPointerMove={handleSwirlPointerMove}
                onPointerUp={handleSwirlPointerUp}
                onPointerCancel={handleSwirlPointerUp}
                onLostPointerCapture={() => handleSwirlPointerUp()}
                className={allPoured && !allSwirled ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <rect
                  x="14"
                  y="286"
                  width="392"
                  height="118"
                  rx="18"
                  fill={allPoured && !allSwirled ? '#EFF6FF' : '#FFFFFF'}
                  fillOpacity="0.92"
                  stroke={allPoured && !allSwirled ? '#0284C7' : '#CBD5E1'}
                  strokeWidth={allPoured && !allSwirled ? 2.6 : 1.8}
                  strokeDasharray={allPoured && !allSwirled ? '6 4' : undefined}
                />
                {DILUTION_ORDER.map((id, idx) => {
                  const cx = 82 + idx * 128;
                  const plate = state.plates[id];
                  const canInoculateThis = allDilutionsDone && !plate.inoculated;
                  return (
                    <g
                      key={id}
                      data-testid={`food-plate-${id}`}
                      onClick={() => {
                        if (canInoculateThis) onInoculatePlate(id);
                      }}
                      className={canInoculateThis ? 'cursor-pointer' : ''}
                    >
                      <circle cx={cx} cy="336" r="46" fill="transparent" />
                      <ellipse
                        cx={cx}
                        cy="336"
                        rx="54"
                        ry="30"
                        fill={
                          plate.pcaPoured
                            ? '#FEF3C7'
                            : plate.inoculated
                              ? '#E0F2FE'
                              : '#F8FAFC'
                        }
                        stroke={
                          plate.swirled
                            ? '#10B981'
                            : canInoculateThis
                              ? '#0284C7'
                              : '#94A3B8'
                        }
                        strokeWidth={canInoculateThis || plate.swirled ? 2.8 : 2}
                      />
                      {plate.pcaPoured && (
                        <path
                          d={`M ${cx - 20} 336 C ${cx - 20} 322, ${cx} 322, ${cx} 336 C ${cx} 350, ${cx + 20} 350, ${cx + 20} 336 C ${cx + 20} 322, ${cx} 322, ${cx} 336 C ${cx} 350, ${cx - 20} 350, ${cx - 20} 336`}
                          fill="none"
                          stroke={plate.swirled ? '#059669' : '#0284C7'}
                          strokeWidth="1.8"
                          strokeOpacity={plate.swirled ? 0.65 : 0.45}
                        />
                      )}
                      <text
                        x={cx}
                        y="341"
                        textAnchor="middle"
                        fontSize="14.5"
                        fontWeight="800"
                        fill="#0F172A"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        PCA {DILUTION_LABELS[id]}
                      </text>
                      <text
                        x={cx}
                        y="388"
                        textAnchor="middle"
                        direction={isAr ? 'rtl' : 'ltr'}
                        fontSize="13"
                        fontWeight="800"
                        fill="#334155"
                      >
                        {plate.swirled
                          ? isAr ? 'متجانس ✓' : 'Mixed ✓'
                          : plate.pcaPoured
                            ? isAr ? 'دوّر 8' : 'Swirl 8'
                            : plate.inoculated
                              ? '1 mL ✓'
                              : isAr ? 'فارغ' : 'Empty'}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* 30 °C Digital Incubator (Bottom Wide Card) */}
              <g
                data-testid="food-incubator-unit"
                onClick={
                  allSwirled && !state.incubating && !state.incubationDone
                    ? onStartIncubation
                    : undefined
                }
                className={
                  allSwirled && !state.incubating && !state.incubationDone
                    ? 'cursor-pointer'
                    : ''
                }
              >
                <rect
                  x="14"
                  y="416"
                  width="392"
                  height="132"
                  rx="18"
                  fill="#F8FAFC"
                  stroke={
                    state.incubationDone
                      ? '#10B981'
                      : allSwirled
                        ? '#0284C7'
                        : '#64748B'
                  }
                  strokeWidth="2.5"
                />
                {/* Left Digital Panel */}
                <rect x="28" y="430" width="166" height="72" rx="12" fill="#0F172A" />
                <text
                  x="111"
                  y="460"
                  textAnchor="middle"
                  fontSize="18"
                  fontWeight="800"
                  fill="#34D399"
                  fontFamily="JetBrains Mono, monospace"
                >
                  30.0 °C
                </text>
                <text
                  x="111"
                  y="486"
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="800"
                  fill="#7DD3FC"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {state.incubationHours}h / 72h
                </text>
                {/* Right Chamber Window */}
                <rect
                  x="208"
                  y="430"
                  width="184"
                  height="84"
                  rx="12"
                  fill={state.incubating || state.incubationDone ? '#FEF9C3' : '#E2E8F0'}
                  fillOpacity={state.incubating || state.incubationDone ? 0.65 : 0.45}
                  stroke="#94A3B8"
                  strokeWidth="1.6"
                />
                {state.platesInverted ? (
                  <g>
                    {[0, 1, 2].map((i) => (
                      <g key={i} transform={`translate(0, ${i * 19})`}>
                        <ellipse cx="300" cy="452" rx="48" ry="8" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.6" />
                        <ellipse cx="300" cy="449" rx="46" ry="6" fill="#FFFFFF" fillOpacity="0.65" stroke="#94A3B8" />
                      </g>
                    ))}
                    <text
                      x="300"
                      y="507"
                      textAnchor="middle"
                      direction={isAr ? 'rtl' : 'ltr'}
                      fontSize="13"
                      fontWeight="800"
                      fill="#065F46"
                    >
                      {state.incubationDone
                        ? isAr ? 'مكتمل 72 ساعة ✓' : '72h Done ✓'
                        : isAr ? 'أطباق مقلوبة' : 'Inverted Plates'}
                    </text>
                  </g>
                ) : (
                  <text
                    x="300"
                    y="478"
                    textAnchor="middle"
                    direction={isAr ? 'rtl' : 'ltr'}
                    fontSize="14.5"
                    fontWeight="800"
                    fill="#475569"
                  >
                    {isAr ? 'حاضنة 30 °C (72h)' : '30 °C Incubator'}
                  </text>
                )}
                {/* Incubation Progress Bar */}
                <rect x="28" y="524" width="364" height="10" rx="5" fill="#CBD5E1" />
                <rect
                  x="28"
                  y="524"
                  width={(364 * state.incubationHours) / INCUBATION_DURATION_HOURS}
                  height="10"
                  rx="5"
                  fill={state.incubationDone ? '#10B981' : '#F59E0B'}
                />
              </g>
            </>
          ) : (
            <>
              {/* ==================== DESKTOP HORIZONTAL LAYOUT (UNCHANGED) ==================== */}
              <g>
                <rect x="44" y="54" width="76" height="114" rx="8" fill="#FFFFFF" stroke="#0EA5E9" strokeWidth="2.2" />
                <rect x="48" y="84" width="68" height="80" rx="5" fill="#FDE68A" fillOpacity="0.9" />
                <rect x="50" y="60" width="64" height="10" rx="3" fill="#38BDF8" fillOpacity="0.4" />
                <text x="82" y="128" textAnchor="middle" className="fill-slate-900 font-lab-mono text-[12px] font-extrabold">
                  10⁻¹
                </text>
                <text x="82" y="184" textAnchor="middle" className="fill-slate-600 text-[10px] font-extrabold">
                  {isAr ? 'معلّق ابتدائي' : 'Homogenate'}
                </text>
              </g>

              <g>
                <rect x="144" y="138" width="276" height="32" rx="8" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.8" />
                {DILUTION_ORDER.map((id, idx) => {
                  const cx = 190 + idx * 92;
                  const tube = state.dilutions[id];
                  const isNextTarget = nextTransfer?.to === id;
                  const needsVortex = awaitingVortex === id;
                  const liquidFill =
                    id === '10-2'
                      ? tube.transferred ? '#FEF08A' : '#E0F2FE'
                      : id === '10-3'
                        ? tube.transferred ? '#FEF9C3' : '#E0F2FE'
                        : tube.transferred ? '#ECFEFF' : '#E0F2FE';

                  return (
                    <g
                      key={id}
                      data-testid={`food-tube-${id}`}
                      onClick={() => {
                        if (needsVortex) {
                          onVortexTube(id);
                        } else if (isNextTarget) {
                          onTransferTube(id);
                        }
                      }}
                      className={isNextTarget || needsVortex ? 'cursor-pointer' : ''}
                    >
                      <rect x={cx - 34} y="34" width="68" height="156" fill="transparent" />
                      {(isNextTarget || needsVortex) && (
                        <rect
                          x={cx - 26}
                          y="38"
                          width="52"
                          height="136"
                          rx="14"
                          fill="none"
                          stroke={needsVortex ? '#8B5CF6' : '#0284C7'}
                          strokeWidth="2.4"
                          strokeDasharray="5 4"
                          pointerEvents="none"
                        />
                      )}
                      <rect
                        x={cx - 17}
                        y="46"
                        width="34"
                        height="120"
                        rx="15"
                        fill="#FFFFFF"
                        fillOpacity="0.92"
                        stroke={tube.vortexed ? '#10B981' : '#64748B'}
                        strokeWidth="2.2"
                      />
                      <rect
                        x={cx - 14}
                        y={tube.transferred ? 88 : 98}
                        width="28"
                        height={tube.transferred ? 74 : 64}
                        rx="11"
                        fill={liquidFill}
                      />
                      <rect x={cx - 19} y="42" width="38" height="10" rx="4" fill="#0284C7" />
                      <text
                        x={cx}
                        y="126"
                        textAnchor="middle"
                        className="fill-slate-900 font-lab-mono text-[12px] font-extrabold"
                      >
                        {DILUTION_LABELS[id]}
                      </text>
                      <text
                        x={cx}
                        y="185"
                        textAnchor="middle"
                        className={`text-[10px] font-extrabold ${
                          tube.vortexed
                            ? 'fill-emerald-700'
                            : needsVortex
                              ? 'fill-violet-700'
                              : 'fill-slate-500'
                        }`}
                      >
                        {tube.vortexed
                          ? '✓ 9+1 mL'
                          : needsVortex
                            ? isAr ? 'اضغط Vortex' : 'Tap Vortex'
                            : '9 mL BPW'}
                      </text>
                    </g>
                  );
                })}
              </g>

              <g
                data-testid="food-pipette-status"
                onClick={state.tipMounted && state.tipContaminated ? onEjectTip : !state.tipMounted ? onMountTip : undefined}
                className={!state.tipMounted || state.tipContaminated ? 'cursor-pointer' : ''}
              >
                <rect
                  x="448"
                  y="44"
                  width="160"
                  height="126"
                  rx="14"
                  fill="#FFFFFF"
                  stroke={
                    state.tipContaminated
                      ? '#F59E0B'
                      : state.tipMounted
                        ? '#10B981'
                        : '#0EA5E9'
                  }
                  strokeWidth="2.2"
                />
                <rect x="520" y="56" width="16" height="44" rx="5" fill="#1E293B" />
                <rect x="524" y="100" width="8" height="18" fill="#64748B" />
                {state.tipMounted && (
                  <polygon
                    points="523,118 533,118 529,144 527,144"
                    fill={state.tipContaminated ? '#F59E0B' : '#38BDF8'}
                  />
                )}
                <text
                  x="528"
                  y="158"
                  textAnchor="middle"
                  className={`text-[10px] font-extrabold ${
                    state.tipContaminated
                      ? 'fill-amber-700'
                      : state.tipMounted
                        ? 'fill-emerald-700'
                        : 'fill-sky-700'
                  }`}
                >
                  {!state.tipMounted
                    ? isAr ? 'بلا طرف — ركّب طرفاً' : 'No Tip — Tap to Mount'
                    : state.tipContaminated
                      ? isAr ? 'طرف مستعمل — اطرده!' : 'Used Tip — Eject!'
                      : isAr ? 'طرف عقيم جاهز (1 mL)' : 'Sterile 1 mL Tip Ready'}
                </text>
              </g>

              <g
                data-testid="food-incubator-unit"
                onClick={allSwirled && !state.incubating && !state.incubationDone ? onStartIncubation : undefined}
                className={allSwirled && !state.incubating && !state.incubationDone ? 'cursor-pointer' : ''}
              >
                <rect
                  x="634"
                  y="44"
                  width="196"
                  height="238"
                  rx="16"
                  fill="#F8FAFC"
                  stroke={
                    state.incubationDone
                      ? '#10B981'
                      : allSwirled
                        ? '#0284C7'
                        : '#64748B'
                  }
                  strokeWidth="2.5"
                />
                <rect x="652" y="58" width="160" height="36" rx="8" fill="#0F172A" />
                <text x="668" y="81" className="fill-emerald-400 font-lab-mono text-[13px] font-extrabold">
                  30.0 °C
                </text>
                <text x="798" y="81" textAnchor="end" className="fill-sky-300 font-lab-mono text-[13px] font-extrabold">
                  {state.incubationHours}h / 72h
                </text>

                <rect
                  x="654"
                  y="106"
                  width="156"
                  height="136"
                  rx="10"
                  fill={state.incubating || state.incubationDone ? '#FEF9C3' : '#E2E8F0'}
                  fillOpacity={state.incubating || state.incubationDone ? 0.55 : 0.45}
                  stroke="#94A3B8"
                  strokeWidth="1.6"
                />

                {state.platesInverted ? (
                  <g>
                    {[0, 1, 2].map((i) => (
                      <g key={i} transform={`translate(0, ${i * 32})`}>
                        <ellipse cx="732" cy="144" rx="46" ry="11" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
                        <ellipse cx="732" cy="140" rx="44" ry="8" fill="#FFFFFF" fillOpacity="0.65" stroke="#94A3B8" />
                      </g>
                    ))}
                    <text x="732" y="232" textAnchor="middle" className="fill-emerald-800 text-[10px] font-extrabold">
                      {state.incubationDone
                        ? isAr ? 'مكتمل 72 ساعة ✓' : '72h Complete ✓'
                        : isAr ? 'أطباق مقلوبة (الآغار للأعلى)' : 'Inverted Plates'}
                    </text>
                  </g>
                ) : (
                  <text x="732" y="178" textAnchor="middle" className="fill-slate-500 text-[11px] font-bold">
                    {isAr ? 'حاضنة 30 °C (72 h)' : '30 °C Incubator'}
                  </text>
                )}

                <rect x="654" y="254" width="156" height="8" rx="4" fill="#CBD5E1" />
                <rect
                  x="654"
                  y="254"
                  width={(156 * state.incubationHours) / INCUBATION_DURATION_HOURS}
                  height="8"
                  rx="4"
                  fill={state.incubationDone ? '#10B981' : '#F59E0B'}
                />
              </g>

              <g
                data-testid="food-pour-plates-zone"
                onPointerDown={handleSwirlPointerDown}
                onPointerMove={handleSwirlPointerMove}
                onPointerUp={handleSwirlPointerUp}
                onPointerCancel={handleSwirlPointerUp}
                onLostPointerCapture={() => handleSwirlPointerUp()}
                className={allPoured && !allSwirled ? 'cursor-grab active:cursor-grabbing' : ''}
              >
                <rect
                  x="44"
                  y="204"
                  width="564"
                  height="84"
                  rx="14"
                  fill={allPoured && !allSwirled ? '#EFF6FF' : '#FFFFFF'}
                  fillOpacity="0.85"
                  stroke={allPoured && !allSwirled ? '#0284C7' : '#CBD5E1'}
                  strokeWidth={allPoured && !allSwirled ? 2.4 : 1.5}
                  strokeDasharray={allPoured && !allSwirled ? '6 4' : undefined}
                />

                {DILUTION_ORDER.map((id, idx) => {
                  const cx = 148 + idx * 176;
                  const plate = state.plates[id];
                  const canInoculateThis = allDilutionsDone && !plate.inoculated;
                  return (
                    <g
                      key={id}
                      data-testid={`food-plate-${id}`}
                      onClick={() => {
                        if (canInoculateThis) onInoculatePlate(id);
                      }}
                      className={canInoculateThis ? 'cursor-pointer' : ''}
                    >
                      <circle cx={cx} cy="244" r="36" fill="transparent" />
                      <ellipse
                        cx={cx}
                        cy="246"
                        rx="54"
                        ry="24"
                        fill={
                          plate.pcaPoured
                            ? '#FEF3C7'
                            : plate.inoculated
                              ? '#E0F2FE'
                              : '#F8FAFC'
                        }
                        stroke={
                          plate.swirled
                            ? '#10B981'
                            : canInoculateThis
                              ? '#0284C7'
                              : '#94A3B8'
                        }
                        strokeWidth={canInoculateThis || plate.swirled ? 2.4 : 1.8}
                      />
                      {plate.pcaPoured && (
                        <path
                          d={`M ${cx - 18} 246 C ${cx - 18} 234, ${cx} 234, ${cx} 246 C ${cx} 258, ${cx + 18} 258, ${cx + 18} 246 C ${cx + 18} 234, ${cx} 234, ${cx} 246 C ${cx} 258, ${cx - 18} 258, ${cx - 18} 246`}
                          fill="none"
                          stroke={plate.swirled ? '#059669' : '#0284C7'}
                          strokeWidth="1.6"
                          strokeOpacity={plate.swirled ? 0.65 : 0.4}
                        />
                      )}
                      <text
                        x={cx}
                        y="249"
                        textAnchor="middle"
                        className="fill-slate-900 font-lab-mono text-[11px] font-extrabold"
                      >
                        PCA {DILUTION_LABELS[id]}
                      </text>
                      <text
                        x={cx}
                        y="281"
                        textAnchor="middle"
                        className="fill-slate-600 text-[9.5px] font-extrabold"
                      >
                        {plate.swirled
                          ? isAr ? 'متجانس ✓' : 'Mixed ✓'
                          : plate.pcaPoured
                            ? isAr ? 'دوّر بشكل 8' : 'Swirl Fig-8'
                            : plate.inoculated
                              ? isAr ? '1 mL مُلقّح' : '1 mL Added'
                              : isAr ? 'طبق فارغ' : 'Empty Dish'}
                      </text>
                    </g>
                  );
                })}
              </g>
            </>
          )}
        </svg>
      </div>

      {/* Tactile Tool Dock */}
      <div
        data-tour="food-tools"
        className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 bg-slate-50/90 border border-slate-200 rounded-2xl p-2"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {!allInoculated && (
            <>
              <button
                type="button"
                data-testid="food-mount-tip-btn"
                disabled={state.tipMounted}
                onClick={onMountTip}
                className={`tactile-btn h-10 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  !state.tipMounted
                    ? 'bg-sky-600 hover:bg-sky-700 border-sky-800 text-white cursor-pointer'
                    : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span>{isAr ? 'طرف عقيم جديد' : 'Mount Fresh Tip'}</span>
              </button>

              <button
                type="button"
                data-testid="food-eject-tip-btn"
                disabled={!state.tipMounted}
                onClick={onEjectTip}
                className={`tactile-btn h-10 px-3 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  state.tipContaminated
                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-700 text-white cursor-pointer'
                    : state.tipMounted
                      ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-700 cursor-pointer'
                      : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'طرد الطرف' : 'Eject Tip'}</span>
              </button>
            </>
          )}

          {!allDilutionsDone && awaitingVortex && (
            <button
              type="button"
              data-testid="food-vortex-btn"
              onClick={() => onVortexTube(awaitingVortex)}
              className="tactile-btn h-10 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 border-violet-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `مزج Vortex (${DILUTION_LABELS[awaitingVortex]})`
                  : `Vortex ${DILUTION_LABELS[awaitingVortex]}`}
              </span>
            </button>
          )}

          {!allDilutionsDone && !awaitingVortex && nextTransfer && (
            <button
              type="button"
              data-testid="food-transfer-next-btn"
              onClick={() => onTransferTube(nextTransfer.to)}
              className="tactile-btn h-10 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `نقل 1 mL ← ${DILUTION_LABELS[nextTransfer.to]}`
                  : `Transfer 1 mL → ${DILUTION_LABELS[nextTransfer.to]}`}
              </span>
            </button>
          )}

          {allDilutionsDone && !allInoculated && nextUninoculatedPlate && (
            <button
              type="button"
              data-testid="food-inoculate-next-btn"
              onClick={() => onInoculatePlate(nextUninoculatedPlate)}
              className="tactile-btn h-10 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 border-sky-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `تلقيح طبق ${DILUTION_LABELS[nextUninoculatedPlate]} (1 mL)`
                  : `Inoculate ${DILUTION_LABELS[nextUninoculatedPlate]} Dish`}
              </span>
            </button>
          )}

          {allInoculated && !allPoured && (
            <button
              type="button"
              data-testid="food-pour-pca-btn"
              onClick={onPourPca}
              className="tactile-btn h-10 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 border-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'صب آغار PCA (45 °C)' : 'Pour Molten PCA (45 °C)'}</span>
            </button>
          )}

          {allPoured && !allSwirled && (
            <button
              type="button"
              data-testid="food-swirl-btn"
              onClick={() => onSwirlStep(34)}
              className="tactile-btn h-10 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 border-sky-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? `تدوير بشكل 8 (${state.swirlProgress}%)`
                  : `Figure-8 Swirl (${state.swirlProgress}%)`}
              </span>
            </button>
          )}

          {allSwirled && !state.incubationDone && (
            <button
              type="button"
              data-testid="food-incubate-btn"
              disabled={state.incubating}
              onClick={onStartIncubation}
              className={`tactile-btn h-10 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${
                state.incubating
                  ? 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white cursor-pointer'
              }`}
            >
              <span>
                {state.incubating
                  ? isAr ? `حضن 30 °C (${state.incubationHours}h)...` : `Incubating (${state.incubationHours}h)...`
                  : isAr ? 'قلب وحضن 72 ساعة (30 °C)' : 'Invert & Incubate 72h (30 °C)'}
              </span>
            </button>
          )}
        </div>

        {state.incubationDone && (
          <button
            type="button"
            data-testid="food-goto-scene3-btn"
            onClick={onProceedScene3}
            className="tactile-btn h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ms-auto"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'المرحلة 3: عدّ المستعمرات و CFU/g' : 'Next: Count & Verdict'}</span>
            <ArrowRight className={`w-3.5 h-3.5 shrink-0 ${isAr ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
