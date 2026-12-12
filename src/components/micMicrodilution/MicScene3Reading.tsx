import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  MIC_FINAL_CONCENTRATIONS,
  MIC_TRACKS,
  MIC_WELL_IDS,
  MicMicrodilutionState,
  MicVerdictId,
  formatMicConcentration,
  getIncubatedWellReadings,
} from '../../engine/micMicrodilutionEngine';
import { useI18n } from '../../i18n/I18nContext';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';

export interface MicScene3ReadingProps {
  state: MicMicrodilutionState;
  onInspectWell: (wellIndex: number) => void;
  onSetControlReadings: (gc: 'positive' | 'negative' | null, sc: 'clear' | 'turbid' | null) => void;
  onSelectMicWell: (wellIndex: number | null) => void;
  onSelectVerdict: (verdict: MicVerdictId) => void;
  onSubmitReport: () => void;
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
 * Scene 3 — Angled Dark-Field Reading Mirror (مرآة القراءة السفلية),
 * Control Validation (GC + / SC −), Interactive MIC Well Tap & CLSI M100 S/I/R Verdict.
 */
export function MicScene3Reading({
  state,
  onInspectWell,
  onSetControlReadings,
  onSelectMicWell,
  onSelectVerdict,
  onSubmitReport,
}: MicScene3ReadingProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isMobile = useIsMobileViewport();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const track = MIC_TRACKS[state.trackId];

  const readings = useMemo(
    () => getIncubatedWellReadings(state.trackId, state.scenarioId),
    [state.trackId, state.scenarioId]
  );

  // Clean two-tab switch on mobile/narrow view so neither mirror nor report ever clips!
  const [activeTab, setActiveTab] = useState<'mirror' | 'report'>('mirror');

  const vw = isMobile ? 420 : 880;
  const vh = isMobile ? 540 : 480;

  // Two spacious 6-well banks inside the Angled Dark-Field Reading Mirror
  const mirrorWellPos = useMemo(() => {
    if (isMobile) {
      const r = 23;
      const xs = [52, 115, 178, 241, 304, 367];
      return [
        ...xs.map((x) => ({ x, y: 158, r })),
        ...xs.map((x) => ({ x, y: 274, r })),
      ];
    }
    const r = 34;
    const xs = [132, 254, 376, 498, 620, 742];
    return [
      ...xs.map((x) => ({ x, y: 154, r })),
      ...xs.map((x) => ({ x, y: 286, r })),
    ];
  }, [isMobile]);

  const [loupePos, setLoupePos] = useState<Point2D>(() =>
    isMobile ? { x: 304, y: 274 } : { x: 620, y: 286 }
  );
  const [draggingLoupe, setDraggingLoupe] = useState(false);

  // Find closest well under the Dark-Field Loupe for live magnified reflection readout
  const activeLoupeWellIdx = useMemo(() => {
    let bestIdx: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < mirrorWellPos.length; i++) {
      const d = Math.hypot(loupePos.x - mirrorWellPos[i].x, loupePos.y - mirrorWellPos[i].y);
      if (d < mirrorWellPos[i].r + 24 && d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [loupePos, mirrorWellPos]);

  const toSvg = useCallback(
    (e: React.PointerEvent) =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vw, vh),
    [vw, vh]
  );

  const handleLoupeMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingLoupe) return;
    const pt = toSvg(e);
    const clamped = {
      x: Math.max(36, Math.min(vw - 36, pt.x)),
      y: Math.max(82, Math.min(vh - 110, pt.y)),
    };
    setLoupePos(clamped);

    // Inspect any well the loupe passes over
    for (let i = 0; i < mirrorWellPos.length; i++) {
      const wp = mirrorWellPos[i];
      if (Math.hypot(clamped.x - wp.x, clamped.y - wp.y) <= wp.r + 18) {
        onInspectWell(i);
        break;
      }
    }
  };

  const handleLoupeUp = () => {
    setDraggingLoupe(false);
  };

  const loupeReading = activeLoupeWellIdx !== null ? readings[activeLoupeWellIdx] : null;
  const isInvalidSelected = state.selectedVerdict === 'invalid-qc';
  const canSubmit =
    state.gcControlReport !== null &&
    state.scControlReport !== null &&
    state.selectedVerdict !== null &&
    (isInvalidSelected || state.selectedMicWellIndex !== null);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden">
      {/* Compact Header Strip with View Switcher */}
      <div className="shrink-0 px-3 sm:px-4 py-1.5 sm:py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 text-xs font-extrabold">
            {isAr ? 'المرحلة ٣ · مرآة القراءة و MIC' : 'Scene 3 · Mirror & MIC Verdict'}
          </span>
          <p className="hidden sm:block text-xs sm:text-sm font-bold text-slate-800 truncate">
            {activeTab === 'mirror'
              ? isAr
                ? 'حرّك عدسة مرآة القراءة السفلية فوق A1–A12 لفحص الأزرار الجرثومية، ثم انقر على أقل بئر رائق (MIC)'
                : 'Slide the Dark-Field Reading Mirror Loupe across A1–A12, then tap the lowest clear well (MIC)'
              : isAr
              ? 'تحقق من شواهد الجودة (GC و SC)، وحدّد بئر MIC، وأصدِر تصنيف CLSI M100'
              : 'Validate GC/SC controls, confirm MIC well, and issue your CLSI M100 verdict'}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0 p-0.5 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('mirror')}
            data-testid="mic-tab-mirror-btn"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
              activeTab === 'mirror'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isAr ? 'مرآة القراءة' : 'Mirror'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            data-testid="mic-tab-report-btn"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
              activeTab === 'report'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>{isAr ? 'تقرير CLSI' : 'CLSI Report'}</span>
          </button>
        </div>
      </div>

      {/* ================= VIEW 1: ANGLED DARK-FIELD READING MIRROR BENCH ================= */}
      {activeTab === 'mirror' && (
        <div className="relative flex-1 min-h-0 w-full flex flex-col bg-[#f1f5f9] overflow-hidden">
          <div className="flex-1 min-h-0 w-full flex items-center justify-center p-0.5 sm:p-2 overflow-hidden">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${vw} ${vh}`}
              preserveAspectRatio="xMidYMid meet"
              onPointerMove={handleLoupeMove}
              onPointerUp={handleLoupeUp}
              onPointerCancel={handleLoupeUp}
              data-testid="mic-scene3-svg"
              className="w-full h-full max-w-[980px] select-none touch-none"
            >
              <defs>
                <linearGradient id="darkMirrorBg" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0f172a" />
                  <stop offset="55%" stopColor="#111827" />
                  <stop offset="100%" stopColor="#020617" />
                </linearGradient>
                <radialGradient id="bacterialPelletGrad" cx="42%" cy="38%" r="60%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#fef9c3" />
                  <stop offset="100%" stopColor="#d4d4d8" stopOpacity="0.88" />
                </radialGradient>
                <filter id="loupeGlow" x="-25%" y="-25%" width="150%" height="150%">
                  <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38bdf8" floodOpacity="0.55" />
                </filter>
              </defs>

              <rect x="0" y="0" width={vw} height={vh} rx="14" fill="#f1f5f9" />

              {/* Brushed Stainless Angled Reading Mirror Frame */}
              <g data-tour="mic-reading-mirror">
                <rect
                  x={isMobile ? 10 : 24}
                  y={isMobile ? 10 : 14}
                  width={isMobile ? 400 : 832}
                  height={isMobile ? 352 : 344}
                  rx="18"
                  fill="#cbd5e1"
                  stroke="#64748b"
                  strokeWidth="2"
                />
                {/* Dark-Field Optical Mirror Glass */}
                <rect
                  x={isMobile ? 18 : 34}
                  y={isMobile ? 20 : 24}
                  width={isMobile ? 384 : 812}
                  height={isMobile ? 332 : 324}
                  rx="13"
                  fill="url(#darkMirrorBg)"
                  stroke="#334155"
                  strokeWidth="1.6"
                />
                {/* Subtle Bottom LED Edge Illumination Strip */}
                <rect
                  x={isMobile ? 54 : 140}
                  y={isMobile ? 344 : 340}
                  width={isMobile ? 312 : 600}
                  height="4"
                  rx="2"
                  fill="#38bdf8"
                  fillOpacity="0.65"
                />

                {/* Mirror Title Header */}
                <text
                  x={vw / 2}
                  y={isMobile ? 46 : 52}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize={isMobile ? 13.5 : 15.5}
                  fontWeight="900"
                >
                  {isAr
                    ? 'مرآة القراءة السفلية (Dark-Field) · انقر على بئر MIC أو اسحب العدسة'
                    : 'Angled Dark-Field Reading Mirror · Slide Loupe or Tap Lowest Clear MIC Well'}
                </text>
                <text
                  x={vw / 2}
                  y={isMobile ? 66 : 74}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize={isMobile ? 11 : 12.5}
                  fontWeight="700"
                >
                  {isAr
                    ? 'زر أبيض معتم (≥ 2 مم) = نمو (+) · مرق رائق تماماً = تثبيط (−)'
                    : 'Opaque White Button (≥ 2 mm) = Growth (+) · Crystal Clear = Inhibited (−)'}
                </text>

                {/* Two Spacious 6-Well Banks Viewed from Underneath on Dark-Field Mirror */}
                {readings.map((rd, idx) => {
                  const pos = mirrorWellPos[idx];
                  const isMarkedMic = state.selectedMicWellIndex === idx;
                  const isUnderLoupe = activeLoupeWellIdx === idx;
                  const isInspected = state.inspectedWellIndices.includes(idx);

                  const topLabel =
                    rd.role === 'gc' ? 'A11·GC' : rd.role === 'sc' ? 'A12·SC' : rd.id;
                  const bottomLabel =
                    rd.role === 'gc'
                      ? 'GC'
                      : rd.role === 'sc'
                      ? 'SC'
                      : `${formatMicConcentration(rd.finalConcUgMl!)}`;

                  return (
                    <g
                      key={rd.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onClick={() => {
                        onInspectWell(idx);
                        if (rd.role === 'dilution' && !isInvalidSelected) {
                          onSelectMicWell(idx);
                        }
                      }}
                      data-testid={`mic-read-well-${rd.id}`}
                      className="cursor-pointer"
                    >
                      {/* MIC Selected Halo */}
                      {isMarkedMic && (
                        <circle
                          cx="0"
                          cy="0"
                          r={pos.r + 6}
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="3"
                        />
                      )}

                      {/* Dark-Field U-Bottom Well Ring */}
                      <circle
                        cx="0"
                        cy="0"
                        r={pos.r}
                        fill="#0b1220"
                        stroke={
                          isMarkedMic
                            ? '#34d399'
                            : isUnderLoupe
                            ? '#38bdf8'
                            : rd.role === 'sc'
                            ? '#38bdf8'
                            : rd.role === 'gc'
                            ? '#f59e0b'
                            : isInspected
                            ? '#64748b'
                            : '#475569'
                        }
                        strokeWidth={isMarkedMic || isUnderLoupe ? '2.6' : '1.6'}
                      />

                      {/* Subtle Translucent Amber Broth Reflection */}
                      <circle
                        cx="0"
                        cy="0"
                        r={pos.r - 3.5}
                        fill={rd.hasGrowthButton ? '#fef08a' : '#fef3c7'}
                        fillOpacity={rd.hasGrowthButton ? '0.16' : '0.07'}
                      />

                      {/* Opaque White Bacterial Button (>= 2 mm pellet) when Growth (+) */}
                      {rd.hasGrowthButton ? (
                        <g>
                          {/* Diffuse Turbidity Halo */}
                          <circle
                            cx="0"
                            cy="0"
                            r={rd.buttonSize * (isMobile ? 1.55 : 2.15)}
                            fill="#fef9c3"
                            fillOpacity="0.18"
                          />
                          {/* Distinct Circular Bacterial Pellet Button */}
                          <circle
                            cx="0"
                            cy="0"
                            r={rd.buttonSize * (isMobile ? 0.95 : 1.32)}
                            fill="url(#bacterialPelletGrad)"
                            stroke="#ffffff"
                            strokeOpacity="0.65"
                            strokeWidth="1"
                          />
                        </g>
                      ) : (
                        /* Crisp Dark-Field Refraction Specular on Crystal-Clear Inhibited Well */
                        <path
                          d={`M ${-pos.r * 0.52} ${-pos.r * 0.34} A ${pos.r * 0.65} ${
                            pos.r * 0.65
                          } 0 0 1 ${pos.r * 0.3} ${-pos.r * 0.56}`}
                          fill="none"
                          stroke="#94a3b8"
                          strokeWidth="1.5"
                          strokeOpacity="0.45"
                          strokeLinecap="round"
                        />
                      )}

                      {/* Top Well ID */}
                      <text
                        x="0"
                        y={-pos.r - 7}
                        textAnchor="middle"
                        fill={
                          rd.role === 'sc'
                            ? '#38bdf8'
                            : rd.role === 'gc'
                            ? '#fbbf24'
                            : isMarkedMic
                            ? '#34d399'
                            : '#e2e8f0'
                        }
                        fontSize={isMobile ? 11 : 13}
                        fontWeight="900"
                        direction="ltr"
                      >
                        {topLabel}
                      </text>

                      {/* Bottom Concentration (µg/mL) or Control Role */}
                      <text
                        x="0"
                        y={pos.r + (isMobile ? 15 : 18)}
                        textAnchor="middle"
                        fill={isMarkedMic ? '#34d399' : '#cbd5e1'}
                        fontSize={isMobile ? 11 : 12.5}
                        fontWeight="800"
                        fontFamily="monospace"
                        direction="ltr"
                      >
                        {bottomLabel}
                      </text>

                      {/* MIC Tag underneath marked well */}
                      {isMarkedMic && (
                        <text
                          x="0"
                          y={pos.r + (isMobile ? 28 : 33)}
                          textAnchor="middle"
                          fill="#10b981"
                          fontSize={isMobile ? 10 : 11.5}
                          fontWeight="900"
                          direction="ltr"
                        >
                          ★ MIC
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Physically Draggable Optical Dark-Field Reading Loupe */}
                <g
                  transform={`translate(${loupePos.x}, ${loupePos.y})`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      svgRef.current?.setPointerCapture(e.pointerId);
                    } catch {
                      // ignore
                    }
                    setDraggingLoupe(true);
                  }}
                  data-testid="mic-reading-loupe"
                  className="cursor-grab active:cursor-grabbing"
                  filter="url(#loupeGlow)"
                >
                  {/* Generous invisible drag target */}
                  <circle cx="0" cy="0" r={isMobile ? 36 : 48} fill="transparent" />
                  {/* Loupe Optical Rim */}
                  <circle
                    cx="0"
                    cy="0"
                    r={isMobile ? 31 : 43}
                    fill="#38bdf8"
                    fillOpacity="0.08"
                    stroke="#38bdf8"
                    strokeWidth="3.2"
                  />
                  {/* Crosshair Reticle */}
                  <line x1={isMobile ? -34 : -46} y1="0" x2={isMobile ? -22 : -32} y2="0" stroke="#38bdf8" strokeWidth="1.6" />
                  <line x1={isMobile ? 22 : 32} y1="0" x2={isMobile ? 34 : 46} y2="0" stroke="#38bdf8" strokeWidth="1.6" />
                  <line x1="0" y1={isMobile ? -34 : -46} x2="0" y2={isMobile ? -22 : -32} stroke="#38bdf8" strokeWidth="1.6" />
                  <line x1="0" y1={isMobile ? 22 : 32} x2="0" y2={isMobile ? 34 : 46} stroke="#38bdf8" strokeWidth="1.6" />
                  {/* Loupe Handle */}
                  <line
                    x1={isMobile ? 22 : 30}
                    y1={isMobile ? 22 : 30}
                    x2={isMobile ? 42 : 56}
                    y2={isMobile ? 42 : 56}
                    stroke="#e2e8f0"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                  <line
                    x1={isMobile ? 22 : 30}
                    y1={isMobile ? 22 : 30}
                    x2={isMobile ? 42 : 56}
                    y2={isMobile ? 42 : 56}
                    stroke="#0284c7"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* ================= BOTTOM ZONE: LIVE LOUPE MAGNIFICATION & BREAKPOINT CARD ================= */}
              <g>
                <rect
                  x={isMobile ? 10 : 24}
                  y={isMobile ? 374 : 370}
                  width={isMobile ? 400 : 832}
                  height={isMobile ? 156 : 98}
                  rx="16"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="1.6"
                />
                {loupeReading ? (
                  <>
                    <text
                      x={isMobile ? 210 : 440}
                      y={isMobile ? 404 : 400}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize={isMobile ? 14.5 : 16}
                      fontWeight="900"
                    >
                      {loupeReading.role === 'gc'
                        ? isAr
                          ? 'فحص عدسة المرآة: البئر A11 (شاهد النمو GC)'
                          : 'Mirror Loupe Inspection: Well A11 (Growth Control GC)'
                        : loupeReading.role === 'sc'
                        ? isAr
                          ? 'فحص عدسة المرآة: البئر A12 (شاهد العقامة SC)'
                          : 'Mirror Loupe Inspection: Well A12 (Sterility Control SC)'
                        : isAr
                        ? `فحص عدسة المرآة: البئر ${loupeReading.id} (${loupeReading.finalConcUgMl} µg/mL)`
                        : `Mirror Loupe Inspection: Well ${loupeReading.id} (${loupeReading.finalConcUgMl} µg/mL)`}
                    </text>
                    <text
                      x={isMobile ? 210 : 440}
                      y={isMobile ? 434 : 428}
                      textAnchor="middle"
                      fill={loupeReading.hasGrowthButton ? '#b45309' : '#047857'}
                      fontSize={isMobile ? 13.5 : 15}
                      fontWeight="900"
                    >
                      {loupeReading.hasGrowthButton
                        ? isAr
                          ? '● نمو جرثومي موجب (+): زر أبيض معتم مرئي في قاع البئر'
                          : '● Positive Growth (+): Opaque white bacterial pellet button visible'
                        : isAr
                        ? '○ مثبّط / رائق تماماً (−): لا يوجد زر جرثومي أو تعكّر'
                        : '○ Inhibited / Crystal Clear (−): Zero bacterial button or turbidity'}
                    </text>
                  </>
                ) : (
                  <text
                    x={isMobile ? 210 : 440}
                    y={isMobile ? 422 : 418}
                    textAnchor="middle"
                    fill="#334155"
                    fontSize={isMobile ? 13.5 : 15}
                    fontWeight="800"
                  >
                    {isAr
                      ? 'اسحب العدسة الزرقاء فوق أي بئر A1–A12 لقراءة قاع البئر بدقة'
                      : 'Slide the blue reading loupe over any well A1–A12 to inspect its U-bottom'}
                  </text>
                )}
                <text
                  x={isMobile ? 210 : 440}
                  y={isMobile ? 474 : 454}
                  textAnchor="middle"
                  fill="#0f766e"
                  fontSize={isMobile ? 11.5 : 12.5}
                  fontWeight="800"
                >
                  {track.breakpointsSummary[lang]}
                </text>
                {isMobile && (
                  <text
                    x="210"
                    y="508"
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="11.5"
                    fontWeight="800"
                  >
                    {state.selectedMicWellIndex !== null
                      ? isAr
                        ? `بئر MIC المحدّد: ${MIC_WELL_IDS[state.selectedMicWellIndex]} (${MIC_FINAL_CONCENTRATIONS[state.selectedMicWellIndex]} µg/mL) — افتح تقرير CLSI بالأسفل`
                        : `Selected MIC: ${MIC_WELL_IDS[state.selectedMicWellIndex]} (${MIC_FINAL_CONCENTRATIONS[state.selectedMicWellIndex]} µg/mL) — Open CLSI Report below`
                      : isAr
                      ? 'انقر على أقل بئر رائق لتحديده ثم افتح تقرير CLSI بالأسفل'
                      : 'Tap the lowest clear well, then open CLSI Report below'}
                  </text>
                )}
              </g>
            </svg>
          </div>

          {/* Persistent Bottom CTA to proceed to CLSI Report */}
          <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-bold text-slate-700 truncate">
              {state.selectedMicWellIndex !== null
                ? isAr
                  ? `بئر MIC المختار: ${MIC_WELL_IDS[state.selectedMicWellIndex]} (${MIC_FINAL_CONCENTRATIONS[state.selectedMicWellIndex]} µg/mL)`
                  : `Marked MIC Well: ${MIC_WELL_IDS[state.selectedMicWellIndex]} (${MIC_FINAL_CONCENTRATIONS[state.selectedMicWellIndex]} µg/mL)`
                : isAr
                ? `الآبار المفحوصة بالمرآة: ${state.inspectedWellIndices.length}/12`
                : `Mirror-inspected wells: ${state.inspectedWellIndices.length}/12`}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              data-testid="mic-open-report-cta"
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>{isAr ? 'إصدار تقرير CLSI M100' : 'Complete CLSI M100 Report'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: SCROLLABLE CLSI M100 CLINICAL REPORT PANEL ================= */}
      {activeTab === 'report' && (
        <div
          data-testid="mic-clinical-report-panel"
          className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 pb-8"
        >
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Compact Breakpoints Reference Header */}
            <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-teal-400">
                  CLSI M07 · CLSI M100 · {track.qcStrain}
                </div>
                <h2 className="text-base sm:text-lg font-black mt-0.5">{track.title[lang]}</h2>
                <p className="text-xs text-slate-300 mt-1">{track.breakpointsSummary[lang]}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('mirror')}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-extrabold text-sky-300 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                <span>{isAr ? 'العودة لمرآة القراءة' : 'Back to Reading Mirror'}</span>
              </button>
            </div>

            {/* Step 1: Validate GC (A11) & SC (A12) Controls */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {isAr
                  ? '١. التحقق من شواهد ضبط الجودة (A11 GC و A12 SC):'
                  : '1. Validate Quality Controls (A11 GC & A12 SC):'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* A11 GC */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="text-xs font-black text-amber-800" dir="ltr">
                    A11 · GC (Growth Control)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSetControlReadings('positive', state.scControlReport)}
                      data-testid="mic-gc-positive-btn"
                      className={`px-2.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                        state.gcControlReport === 'positive'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'زر جرثومي (+)' : 'Button / Turbid (+)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetControlReadings('negative', state.scControlReport)}
                      data-testid="mic-gc-negative-btn"
                      className={`px-2.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                        state.gcControlReport === 'negative'
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'رائق بلا نمو (−)' : 'No Growth (−)'}
                    </button>
                  </div>
                </div>

                {/* A12 SC */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="text-xs font-black text-sky-800" dir="ltr">
                    A12 · SC (Sterility Control)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSetControlReadings(state.gcControlReport, 'clear')}
                      data-testid="mic-sc-clear-btn"
                      className={`px-2.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                        state.scControlReport === 'clear'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'رائق تماماً (−)' : 'Crystal Clear (−)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetControlReadings(state.gcControlReport, 'turbid')}
                      data-testid="mic-sc-turbid-btn"
                      className={`px-2.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                        state.scControlReport === 'turbid'
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {isAr ? 'عكر / ملوّث (+)' : 'Turbid / Contam (+)'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Select Exact MIC Well (Lowest Clear Well A1..A10) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  {isAr
                    ? '٢. حدّد بئر MIC (أقل تركيز رائق تماماً دون زر جرثومي):'
                    : '2. Select Exact MIC Well (Lowest Concentration with Complete Visual Inhibition):'}
                </h3>
                {isInvalidSelected && (
                  <span className="text-xs font-extrabold text-rose-700">
                    {isAr ? 'غير مطبق (فشل QC)' : 'N/A (Invalid QC)'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-5 gap-2" dir="ltr">
                {MIC_FINAL_CONCENTRATIONS.map((conc, idx) => {
                  const active = state.selectedMicWellIndex === idx && !isInvalidSelected;
                  return (
                    <button
                      key={MIC_WELL_IDS[idx]}
                      type="button"
                      disabled={isInvalidSelected}
                      onClick={() => onSelectMicWell(idx)}
                      data-testid={`mic-select-well-${MIC_WELL_IDS[idx]}`}
                      className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-teal-600 text-white border-teal-700 shadow-sm'
                          : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-teal-400'
                      }`}
                    >
                      <div className="text-[11px] font-black">{MIC_WELL_IDS[idx]}</div>
                      <div className="text-xs sm:text-sm font-mono font-black">
                        {formatMicConcentration(conc)}
                      </div>
                      <div className={`text-[10px] font-bold ${active ? 'text-teal-100' : 'text-slate-500'}`}>
                        µg/mL
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: CLSI M100 Susceptibility Category Verdict */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {isAr
                  ? '٣. تصنيف الحساسية السريرية وفق نقاط القطع CLSI M100:'
                  : '3. CLSI M100 Susceptibility Interpretation Verdict:'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectVerdict('S')}
                  data-testid="mic-verdict-S"
                  className={`p-3 rounded-xl border-2 text-start flex items-start gap-2.5 cursor-pointer ${
                    state.selectedVerdict === 'S'
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-black">{isAr ? 'حساس — Susceptible (S)' : 'Susceptible (S)'}</div>
                    <div className="text-xs text-slate-600" dir="ltr">
                      MIC ≤ {track.sMax} µg/mL
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('I')}
                  data-testid="mic-verdict-I"
                  className={`p-3 rounded-xl border-2 text-start flex items-start gap-2.5 cursor-pointer ${
                    state.selectedVerdict === 'I'
                      ? 'bg-amber-50 border-amber-500 text-amber-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-black">{isAr ? 'متوسط — Intermediate (I)' : 'Intermediate (I)'}</div>
                    <div className="text-xs text-slate-600" dir="ltr">
                      MIC {track.iMin === track.iMax ? track.iMin : `${track.iMin}–${track.iMax}`} µg/mL
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('R')}
                  data-testid="mic-verdict-R"
                  className={`p-3 rounded-xl border-2 text-start flex items-start gap-2.5 cursor-pointer ${
                    state.selectedVerdict === 'R'
                      ? 'bg-rose-50 border-rose-600 text-rose-950'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-black">{isAr ? 'مقاوم — Resistant (R)' : 'Resistant (R)'}</div>
                    <div className="text-xs text-slate-600" dir="ltr">
                      MIC ≥ {track.rMin} µg/mL
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectVerdict('invalid-qc')}
                  data-testid="mic-verdict-invalid-qc"
                  className={`p-3 rounded-xl border-2 text-start flex items-start gap-2.5 cursor-pointer ${
                    state.selectedVerdict === 'invalid-qc'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                  }`}
                >
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      state.selectedVerdict === 'invalid-qc' ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-black">
                      {isAr ? 'فشل ضبط الجودة — Invalid QC' : 'Invalid QC Run — Repeat Test'}
                    </div>
                    <div
                      className={`text-xs ${
                        state.selectedVerdict === 'invalid-qc' ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {isAr ? 'شاهد العقامة SC عكر (+) أو GC رائق (−)' : 'Contaminated SC (+) or Failed GC (−)'}
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                disabled={!canSubmit}
                onClick={onSubmitReport}
                data-testid="mic-submit-report-btn"
                className="w-full mt-2 py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm sm:text-base font-black shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{isAr ? 'اعتماد التقرير السريري (CLSI M07 / M100)' : 'Submit CLSI M07 / M100 Clinical Report'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
