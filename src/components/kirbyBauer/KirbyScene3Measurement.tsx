import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Maximize2,
  Minus,
  Plus,
  RotateCw,
  Ruler,
  X,
} from 'lucide-react';
import {
  ANTIBIOTIC_DISCS,
  AntibioticDiscId,
  ClsiCategory,
  KIRBY_PLATE_RADIUS_MM,
  KirbyBauerState,
  areAllDiscsEvaluated,
  getAntibioticSpec,
} from '../../engine/kirbyBauerEngine';
import { useI18n } from '../../i18n/I18nContext';
import { useIsPortraitBench } from '../../hooks/useIsPortraitBench';
import { labAudio } from '../../utils/audio';
import { Point2D, clientToSvgPoint } from '../../utils/kineticPointer';

export interface KirbyScene3MeasurementProps {
  state: KirbyBauerState;
  onLogMeasurement: (discId: AntibioticDiscId, mm: number) => void;
  onSelectCategory: (discId: AntibioticDiscId, category: ClsiCategory) => void;
  onSubmitVerdict: () => void;
}

interface RulerPose {
  /** Position of the 0 mm origin mark in SVG viewBox coordinates */
  x: number;
  y: number;
  /** Rotation angle in degrees around the 0 mm origin */
  angleDeg: number;
}

type RulerDrag =
  | { kind: 'move'; grabOffsetX: number; grabOffsetY: number }
  | { kind: 'rotate' };

const RULER_MAX_MM = 42;

/**
 * Reusable Interactive Dark-Field Incubated MHA Plate + Translucent Draggable & Rotatable Millimeter Ruler.
 * Zero auto-fill: the student physically aligns the 0 mm mark to one zone edge, rotates through
 * the disc center to the opposite edge, and reads the exact millimeter diameter.
 */
function InteractivePlateWithRuler({
  state,
  isAr,
  zoomed,
  ruler,
  onChangeRuler,
  onOpenZoom,
}: {
  state: KirbyBauerState;
  isAr: boolean;
  zoomed: boolean;
  ruler: RulerPose;
  onChangeRuler: (next: RulerPose) => void;
  onOpenZoom?: () => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drag, setDrag] = useState<RulerDrag | null>(null);
  const dragRef = useRef<RulerDrag | null>(null);
  dragRef.current = drag;

  // Use generous square viewBox for crisp 1:1 millimeter plate precision
  const vbW = 420;
  const vbH = 380;
  const plateCx = 210;
  const plateCy = 190;
  const plateR = 162; // 3.60 SVG units per 1 mm!
  const pxPerMm = plateR / KIRBY_PLATE_RADIUS_MM;
  const discRadiusPx = 3 * pxPerMm * 1.15;
  const rulerLengthPx = RULER_MAX_MM * pxPerMm;
  const rulerHeightPx = 34;

  const safeCapture = (pointerId: number) => {
    try {
      svgRef.current?.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic/canceled pointers
    }
  };

  const toSvgPt = useCallback(
    (e: React.PointerEvent<Element>): Point2D =>
      clientToSvgPoint(svgRef.current, e.clientX, e.clientY, e.pointerType, vbW, vbH),
    [vbW, vbH]
  );

  const handleStartMoveRuler = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    const pt = toSvgPt(e);
    setDrag({
      kind: 'move',
      grabOffsetX: pt.x - ruler.x,
      grabOffsetY: pt.y - ruler.y,
    });
  };

  const handleStartRotateRuler = (e: React.PointerEvent<SVGGElement>) => {
    e.preventDefault();
    e.stopPropagation();
    safeCapture(e.pointerId);
    setDrag({ kind: 'rotate' });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const cur = dragRef.current;
    if (!cur) return;
    e.preventDefault();
    const pt = toSvgPt(e);

    if (cur.kind === 'move') {
      const nextX = Math.max(24, Math.min(vbW - 24, pt.x - cur.grabOffsetX));
      const nextY = Math.max(24, Math.min(vbH - 24, pt.y - cur.grabOffsetY));
      onChangeRuler({ ...ruler, x: nextX, y: nextY });
    } else if (cur.kind === 'rotate') {
      const angleDeg =
        (Math.atan2(pt.y - ruler.y, pt.x - ruler.x) * 180) / Math.PI;
      onChangeRuler({ ...ruler, angleDeg });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    setDrag(null);
  };

  // Fallback placements in case user jumped directly in a test
  const discsToRender = useMemo(() => {
    if (state.placedDiscs.length === ANTIBIOTIC_DISCS.length) {
      return state.placedDiscs;
    }
    const defaults: Record<AntibioticDiscId, [number, number]> = {
      AMP: [-18, -16],
      CIP: [18, -16],
      GEN: [-18, 17],
      CRO: [18, 17],
    };
    return ANTIBIOTIC_DISCS.map((d) => ({
      id: d.id,
      xMm: defaults[d.id][0],
      yMm: defaults[d.id][1],
      pressed: true,
    }));
  }, [state.placedDiscs]);

  // Optical magnifier lens shows which millimeter mark on the ruler passes nearest a disc center
  // (helps user see precision ticks clearly without auto-filling!)
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  return (
    <div
      dir="ltr"
      className={`relative w-full h-full flex items-center justify-center rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden touch-none select-none ${
        zoomed ? 'p-1' : ''
      }`}
    >
      {/* Top-Left Scale Badge & Top-Right Zoom Toggle */}
      <div className="absolute top-2 left-2.5 z-10 pointer-events-none flex items-center gap-1.5 text-[11px] font-lab-mono font-bold text-slate-300 bg-slate-900/85 border border-slate-700/80 rounded-lg px-2 py-0.5">
        <Ruler className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
        <span>1:1 mm · Ø 90 mm</span>
      </div>

      {!zoomed && onOpenZoom && (
        <button
          type="button"
          data-testid="kirby-zoom-plate-btn"
          onClick={() => {
            labAudio.playClick();
            onOpenZoom();
          }}
          aria-label={isAr ? 'تكبير الطبق والمسطرة بملء الشاشة' : 'Full-Screen Zoom Plate & Ruler'}
          className="absolute top-2 right-2.5 z-10 h-8 px-2.5 rounded-xl bg-sky-600/95 hover:bg-sky-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isAr ? 'تكبير' : 'Zoom'}</span>
        </button>
      )}

      <svg
        ref={svgRef}
        direction="ltr"
        style={{ direction: 'ltr' }}
        viewBox={`0 0 ${vbW} ${vbH}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full h-full block touch-none select-none"
        role="img"
        aria-label={
          isAr
            ? 'طبق مولر هنتون بعد الحضن مع مسطرة مليمترية شفافة قابلة للسحب والتدوير لقياس أقطار هالات التثبيط'
            : 'Incubated Mueller-Hinton plate with draggable and rotatable millimeter ruler for zone measurement'
        }
      >
        <defs>
          <radialGradient id={`kb-darkfield-lawn-${zoomed ? 'z' : 'm'}`} cx="45%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#F5ECC9" stopOpacity="0.92" />
            <stop offset="75%" stopColor="#E5D7A2" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#D3C082" stopOpacity="0.86" />
          </radialGradient>
        </defs>

        {/* Dark-Field Illuminated Petri Dish Rim */}
        <circle
          cx={plateCx}
          cy={plateCy}
          r={plateR + 5}
          fill="#0F172A"
          stroke="#475569"
          strokeWidth="2.5"
        />
        {/* Confluent Creamy E. coli Bacterial Lawn */}
        <circle
          cx={plateCx}
          cy={plateCy}
          r={plateR}
          fill={`url(#kb-darkfield-lawn-${zoomed ? 'z' : 'm'})`}
          stroke="#CBD5E1"
          strokeWidth="1.5"
        />

        {/* Clear Dark-Field Zones of Inhibition (Exact 1:1 mm Radii!) */}
        {discsToRender.map((placed) => {
          const spec = getAntibioticSpec(placed.id);
          const cx = plateCx + placed.xMm * pxPerMm;
          const cy = plateCy + placed.yMm * pxPerMm;
          const zoneRadiusPx = (spec.trueZoneMm / 2) * pxPerMm;
          return (
            <g key={`halo-${placed.id}`}>
              {/* Crisp Clear Inhibition Halo */}
              <circle
                cx={cx}
                cy={cy}
                r={zoneRadiusPx}
                fill="#1E293B"
                fillOpacity="0.72"
                stroke="#0F172A"
                strokeWidth="1.4"
                strokeOpacity="0.85"
              />
              {/* Inner agar translucency reflection */}
              <circle
                cx={cx}
                cy={cy}
                r={Math.max(discRadiusPx + 1, zoneRadiusPx - 1.5)}
                fill="#334155"
                fillOpacity="0.32"
              />
              {/* 6 mm White Antibiotic Disc */}
              <circle
                cx={cx}
                cy={cy}
                r={discRadiusPx}
                fill="#FFFFFF"
                stroke={spec.accentHex}
                strokeWidth="1.8"
              />
              <text
                x={cx}
                y={cy + 3.5}
                textAnchor="middle"
                fill="#0F172A"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="800"
              >
                {spec.id}
              </text>
            </g>
          );
        })}

        {/* ================= TRANSLUCENT DRAGGABLE & ROTATABLE MILLIMETER RULER ================= */}
        <g
          data-testid={zoomed ? 'kirby-zoom-ruler' : 'kirby-mm-ruler'}
          transform={`translate(${ruler.x}, ${ruler.y}) rotate(${ruler.angleDeg})`}
        >
          {/* Ruler Body (Grab anywhere to drag/reposition) */}
          <g
            onPointerDown={handleStartMoveRuler}
            style={{ cursor: drag?.kind === 'move' ? 'grabbing' : 'grab' }}
          >
            {/* Generous touch capture strip */}
            <rect
              x="-14"
              y="-14"
              width={rulerLengthPx + 38}
              height={rulerHeightPx + 28}
              fill="transparent"
            />
            {/* Translucent Optical Acrylic Ruler Body */}
            <rect
              x="-6"
              y="0"
              width={rulerLengthPx + 30}
              height={rulerHeightPx}
              rx="5"
              fill="#F8FAFC"
              fillOpacity="0.86"
              stroke="#0284C7"
              strokeWidth="1.8"
            />
            {/* Red Alignment Zero Crosshair Hairline at 0 mm */}
            <line
              x1="0"
              y1="-8"
              x2="0"
              y2={rulerHeightPx + 4}
              stroke="#E11D48"
              strokeWidth="2"
            />

            {/* Exact 1 mm / 5 mm / 10 mm Calibration Ticks */}
            {Array.from({ length: RULER_MAX_MM + 1 }).map((_, mm) => {
              const tx = mm * pxPerMm;
              const isTen = mm % 10 === 0;
              const isFive = mm % 5 === 0;
              const tickLen = isTen ? 14 : isFive ? 10 : 6;
              return (
                <g key={mm}>
                  <line
                    x1={tx}
                    y1="0"
                    x2={tx}
                    y2={tickLen}
                    stroke={isTen ? '#0F172A' : isFive ? '#1E293B' : '#475569'}
                    strokeWidth={isTen ? '1.6' : isFive ? '1.2' : '0.85'}
                  />
                  {isTen && (
                    <text
                      x={tx}
                      y="26"
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="800"
                    >
                      {mm}
                    </text>
                  )}
                </g>
              );
            })}
            <text
              x={rulerLengthPx + 18}
              y="26"
              textAnchor="end"
              fill="#0369A1"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="800"
            >
              mm
            </text>
          </g>

          {/* Circular Rotate Handle Knob at Right Tip of Ruler */}
          <g
            data-testid={zoomed ? 'kirby-zoom-ruler-rotate' : 'kirby-mm-ruler-rotate'}
            transform={`translate(${rulerLengthPx + 38}, ${rulerHeightPx / 2})`}
            onPointerDown={handleStartRotateRuler}
            style={{ cursor: 'grab' }}
          >
            <circle cx="0" cy="0" r="22" fill="transparent" />
            <circle
              cx="0"
              cy="0"
              r="14"
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="2.2"
            />
            <path
              d="M -4 -3 A 5 5 0 1 1 -4 3"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="-6,-5 -1,-4 -4,-1" fill="#FFFFFF" />
          </g>
        </g>

        {/* Subtle Live Zero-Origin Pin Dot so user can align 0 mm exactly to halo edge */}
        <circle
          cx={ruler.x}
          cy={ruler.y}
          r="3.2"
          fill="#E11D48"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          pointerEvents="none"
        />

        {/* Subtle Live Opposite-End Alignment Guide Line (0 -> 40 mm) */}
        <line
          x1={ruler.x}
          y1={ruler.y}
          x2={ruler.x + cosA * rulerLengthPx}
          y2={ruler.y + sinA * rulerLengthPx}
          stroke="#38BDF8"
          strokeWidth="0.8"
          strokeOpacity="0.4"
          pointerEvents="none"
        />
        {/* LIVE 2x OPTICAL MAGNIFIER LOUPE ALONG RULER EDGE (Shown while dragging/rotating — unobstructed plate at rest, zero auto-fill) */}
        {drag !== null && (() => {
          // Focus the optical magnifier at the ruler position nearest any disc center along the ruler span
          let focusMm = 14;
          let bestPerp = 26;
          for (const placed of discsToRender) {
            const dx = plateCx + placed.xMm * pxPerMm - ruler.x;
            const dy = plateCy + placed.yMm * pxPerMm - ruler.y;
            const alongPx = dx * cosA + dy * sinA;
            const perpPx = Math.abs(-dx * sinA + dy * cosA);
            const spec = getAntibioticSpec(placed.id);
            const farEdgeMm = (alongPx + (spec.trueZoneMm / 2) * pxPerMm) / pxPerMm;
            if (perpPx < bestPerp && farEdgeMm >= 5 && farEdgeMm <= RULER_MAX_MM - 2) {
              bestPerp = perpPx;
              focusMm = farEdgeMm;
            }
          }
          const loupeX = Math.max(46, Math.min(vbW - 46, ruler.x + cosA * focusMm * pxPerMm));
          const loupeY = Math.max(46, Math.min(vbH - 42, ruler.y + sinA * focusMm * pxPerMm - 48));
          const centerTickMm = Math.round(focusMm);
          const loupeScalePx = pxPerMm * 2.1; // 2.1x optical zoom on ticks

          return (
            <g
              data-testid={zoomed ? 'kirby-zoom-loupe' : 'kirby-ruler-loupe'}
              transform={`translate(${loupeX}, ${loupeY})`}
              pointerEvents="none"
            >
              {/* Soft outer lens bezel */}
              <rect
                x="-42"
                y="-19"
                width="84"
                height="34"
                rx="17"
                fill="#0F172A"
                fillOpacity="0.92"
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
              {/* Magnified 1 mm tick strip (±4 mm window around focus) */}
              {Array.from({ length: 9 }).map((_, idx) => {
                const mmVal = centerTickMm - 4 + idx;
                if (mmVal < 0 || mmVal > RULER_MAX_MM) return null;
                const offsetX = (mmVal - focusMm) * loupeScalePx;
                if (Math.abs(offsetX) > 33) return null;
                const isFive = mmVal % 5 === 0;
                const isTen = mmVal % 10 === 0;
                return (
                  <g key={`loupe-tick-${mmVal}`}>
                    <line
                      x1={offsetX}
                      y1="-16"
                      x2={offsetX}
                      y2={isTen ? -2 : isFive ? -5 : -9}
                      stroke={isTen ? '#38BDF8' : '#E2E8F0'}
                      strokeWidth={isTen ? '1.8' : isFive ? '1.3' : '0.9'}
                    />
                    {isFive && (
                      <text
                        x={offsetX}
                        y="10"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="8.5"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="800"
                      >
                        {mmVal}
                      </text>
                    )}
                  </g>
                );
              })}
              {/* Fine optical glass center reticle */}
              <line
                x1="0"
                y1="-17"
                x2="0"
                y2="13"
                stroke="#F43F5E"
                strokeWidth="1"
                strokeDasharray="2 2"
                strokeOpacity="0.8"
              />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

/**
 * Scene 3 — Interactive Millimeter Ruler Measurement & CLSI M100 (S / I / R) Verdict.
 * - Zero auto-fill: student measures each zone using the translucent ruler (+ optional Full-Screen Zoom),
 *   logs diameter in mm (±1 mm tolerance), selects S / I / R against the CLSI reference breakpoints,
 *   and submits the final clinical verdict.
 * - Smooth scrollable evaluation container (`flex-1 min-h-0 overflow-y-auto pb-8`) so zero buttons clip on mobile.
 */
export function KirbyScene3Measurement({
  state,
  onLogMeasurement,
  onSelectCategory,
  onSubmitVerdict,
}: KirbyScene3MeasurementProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const isPortrait = useIsPortraitBench();

  const [ruler, setRuler] = useState<RulerPose>({ x: 112, y: 192, angleDeg: 0 });
  const [zoomOpen, setZoomOpen] = useState(false);
  const [editingDisc, setEditingDisc] = useState<AntibioticDiscId | null>(null);

  const readyToSubmit = areAllDiscsEvaluated(state);

  const categoryLabels: Record<ClsiCategory, { ar: string; en: string; activeCls: string }> = {
    S: {
      ar: 'حساس',
      en: 'Susceptible',
      activeCls: 'bg-emerald-600 text-white border-emerald-700',
    },
    I: {
      ar: 'متوسط',
      en: 'Intermediate',
      activeCls: 'bg-amber-500 text-slate-950 border-amber-600',
    },
    R: {
      ar: 'مقاوم',
      en: 'Resistant',
      activeCls: 'bg-rose-600 text-white border-rose-700',
    },
  };

  return (
    <div
      data-testid="kirby-scene-3"
      className="flex-1 min-h-0 w-full max-w-6xl mx-auto flex flex-col lg:flex-row gap-2.5 overflow-hidden select-none"
    >
      {/* LEFT / TOP STAGE: INCUBATED MHA PLATE + TRANSLUCENT INTERACTIVE MILLIMETER RULER */}
      <div
        data-tour="kirby-ruler"
        className={`shrink-0 lg:flex-1 lg:min-h-0 flex flex-col gap-1.5 ${
          isPortrait ? 'h-[40dvh] min-h-[240px] max-h-[330px]' : 'h-[42dvh] lg:h-full'
        }`}
      >
        <div className="flex-1 min-h-0">
          <InteractivePlateWithRuler
            state={state}
            isAr={isAr}
            zoomed={false}
            ruler={ruler}
            onChangeRuler={setRuler}
            onOpenZoom={() => setZoomOpen(true)}
          />
        </div>
        <div className="shrink-0 flex items-center justify-between gap-2 px-1 text-[11px] sm:text-xs font-bold text-slate-600">
          <span className="truncate">
            {isAr
              ? 'اسحب المسطرة لوضع علامة 0 مم على حافة الهالة وأدِرها عبر القرص'
              : 'Drag ruler to place 0 mm on halo edge, rotate across disc, and read diameter'}
          </span>
          <button
            type="button"
            onClick={() => {
              labAudio.playClick();
              setRuler({ x: 112, y: 192, angleDeg: 0 });
            }}
            className="inline-flex items-center gap-1 text-sky-700 font-extrabold hover:underline shrink-0 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAr ? 'توسيط' : 'Center'}</span>
          </button>
        </div>
      </div>

      {/* RIGHT / BOTTOM SCROLLABLE CLSI M100 MEASUREMENT & VERDICT PANEL (ZERO CLIPPING) */}
      <div className="flex-1 min-h-0 lg:w-[440px] lg:flex-none overflow-y-auto pb-8 px-0.5 space-y-2.5">
        {/* Compact CLSI M100 Reference Breakpoint Header */}
        <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr
                ? 'جدول معايير CLSI M100 وتسجيل القياسات'
                : 'CLSI M100 Breakpoints & Zone Log'}
            </h3>
            <span className="font-lab-mono text-[11px] font-bold text-slate-500">
              ±1 mm
            </span>
          </div>

          {/* 4 Antibiotic Evaluation Cards */}
          <div className="space-y-2">
            {ANTIBIOTIC_DISCS.map((spec) => {
              const logged = state.loggedMm[spec.id];
              const selectedCat = state.selectedCategory[spec.id];
              const isEditing = editingDisc === spec.id;

              return (
                <div
                  key={spec.id}
                  data-testid={`kirby-eval-row-${spec.id}`}
                  className="rounded-xl bg-slate-50/90 border border-slate-200 p-2.5 space-y-2"
                >
                  {/* Top Row: Disc Code + Name + CLSI Breakpoints + Logged mm Pill */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          dir="ltr"
                          className="font-lab-mono text-xs sm:text-sm font-extrabold text-slate-900"
                        >
                          {spec.code}
                        </span>
                        <span className="text-xs font-bold text-slate-600 truncate">
                          {isAr ? spec.nameAr : spec.nameEn}
                        </span>
                      </div>
                      <div
                        dir="ltr"
                        className="font-lab-mono text-[11px] font-semibold text-slate-500 mt-0.5 [direction:ltr] [unicode-bidi:isolate]"
                      >
                        R ≤ {spec.rMaxMm} · I {spec.iMinMm}–{spec.iMaxMm} · S ≥ {spec.sMinMm} mm
                      </div>
                    </div>

                    {/* Measurement Pill Button (Opens tactile stepper / numeric entry) */}
                    <button
                      type="button"
                      data-testid={`kirby-log-mm-btn-${spec.id}`}
                      onClick={() => {
                        labAudio.playClick();
                        if (logged === null) {
                          onLogMeasurement(spec.id, 15);
                        }
                        setEditingDisc(isEditing ? null : spec.id);
                      }}
                      className={`h-9 px-3 rounded-xl border text-xs font-lab-mono font-extrabold shrink-0 cursor-pointer transition-colors ${
                        logged !== null
                          ? 'bg-sky-50 border-sky-300 text-sky-900'
                          : 'bg-white border-slate-300 text-slate-600 hover:border-sky-400'
                      }`}
                    >
                      {logged !== null ? `${logged} mm` : isAr ? 'سجّل مم' : 'Log mm'}
                    </button>
                  </div>

                  {/* Expanded Millimeter Stepper & Numeric Input */}
                  {isEditing && (
                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-sky-200 p-2">
                      <button
                        type="button"
                        data-testid={`kirby-mm-minus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogMeasurement(spec.id, (logged ?? 15) - 1);
                        }}
                        aria-label={isAr ? 'إنقاص 1 مم' : 'Decrease 1 mm'}
                        className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={6}
                          max={45}
                          step={1}
                          data-testid={`kirby-mm-input-${spec.id}`}
                          aria-label={isAr ? `قطر هالة ${spec.code} بالمليمتر` : `${spec.code} zone diameter in mm`}
                          value={logged ?? ''}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (Number.isFinite(val)) {
                              onLogMeasurement(spec.id, val);
                            }
                          }}
                          className="w-16 h-9 text-center font-lab-mono text-sm font-extrabold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        <span className="font-lab-mono text-xs font-bold text-slate-500">
                          mm
                        </span>
                      </div>

                      <button
                        type="button"
                        data-testid={`kirby-mm-plus-${spec.id}`}
                        onClick={() => {
                          labAudio.playClick();
                          onLogMeasurement(spec.id, (logged ?? 15) + 1);
                        }}
                        aria-label={isAr ? 'زيادة 1 مم' : 'Increase 1 mm'}
                        className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* S / I / R Scientific Classification Buttons (SCIENTIFIC_VERDICT category) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['S', 'I', 'R'] as const).map((cat) => {
                      const active = selectedCat === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          data-testid={`kirby-cat-${spec.id}-${cat}`}
                          onClick={() => {
                            labAudio.playClick();
                            onSelectCategory(spec.id, cat);
                          }}
                          className={`h-9 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? categoryLabels[cat].activeCls
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="font-lab-mono">{cat}</span>
                          <span className="text-[11px]">
                            {isAr ? categoryLabels[cat].ar : categoryLabels[cat].en.slice(0, 4)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FINAL SCIENTIFIC VERDICT SUBMIT BUTTON */}
        <button
          type="button"
          data-testid="kirby-submit-verdict-btn"
          disabled={!readyToSubmit}
          onClick={() => {
            labAudio.playClick();
            onSubmitVerdict();
          }}
          className={`w-full h-12 rounded-2xl text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all ${
            readyToSubmit
              ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer active:scale-[0.99]'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>
            {readyToSubmit
              ? isAr
                ? 'اعتماد تقرير الحساسية الدوائية (CLSI)'
                : 'Submit CLSI Susceptibility Verdict'
              : isAr
                ? 'سجّل القياس وتصنيف S/I/R للأقراص الأربعة أولاً'
                : 'Log mm & Select S/I/R for All 4 Discs First'}
          </span>
        </button>
      </div>

      {/* FULL-SCREEN MAGNIFIED DARK-FIELD ZONE MEASUREMENT MODAL (Mobile & Desktop Precision) */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="kirby-zoom-modal"
          className="fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md flex flex-col p-3 sm:p-5 h-[100dvh] w-full overflow-hidden"
        >
          <div className="shrink-0 flex items-center justify-between gap-3 pb-2.5 text-white">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                {isAr
                  ? 'قياس هالات التثبيط المكبّر — مسطرة مليمترية تفاعلية'
                  : 'Magnified Zone Measurement — Interactive Millimeter Ruler'}
              </h2>
              <p className="text-[11px] text-slate-300 font-semibold truncate">
                {isAr
                  ? 'اسحب المسطرة لمحاذاة 0 مم على حافة الهالة وأدِر المقبض الأزرق عبر مركز القرص'
                  : 'Drag ruler body to set 0 mm on halo edge; drag blue knob to rotate across disc center'}
              </p>
            </div>
            <button
              type="button"
              data-testid="kirby-zoom-close-btn"
              onClick={() => {
                labAudio.playClick();
                setZoomOpen(false);
              }}
              aria-label={isAr ? 'إغلاق التكبير' : 'Close Zoom'}
              className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>{isAr ? 'إغلاق' : 'Done'}</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 w-full max-w-2xl mx-auto">
            <InteractivePlateWithRuler
              state={state}
              isAr={isAr}
              zoomed={true}
              ruler={ruler}
              onChangeRuler={setRuler}
            />
          </div>
        </div>
      )}
    </div>
  );
}
