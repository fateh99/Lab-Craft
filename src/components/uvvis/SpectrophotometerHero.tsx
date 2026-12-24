import React, { useCallback, useEffect, useRef } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Lock,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  UV_VIS_LAMBDA_MAX_NM,
  UvVisCuvetteId,
  UvVisCuvetteSpec,
  UvVisSimulationState,
  isCuvetteWiped,
  isWavelengthAtPeak,
} from '../../engine/uvVisEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

export interface SpectrophotometerHeroProps {
  state: UvVisSimulationState;
  specs: readonly UvVisCuvetteSpec[];
  beamPulseActive: boolean;
  hoverZone: 'cradle' | 'holder' | null;
  draggingKind: 'tissue' | 'cuvette' | null;
  isWipingActive?: boolean;
  cradleRef: React.RefObject<HTMLDivElement | null>;
  holderRef: React.RefObject<HTMLDivElement | null>;
  onStepWavelength: (deltaNm: number) => void;
  onToggleLid: () => void;
  onPressZeroBlank: () => void;
  onPressRead: () => void;
  onStartDragCuvette: (
    id: UvVisCuvetteId,
    source: 'cradle' | 'holder',
    e: React.PointerEvent
  ) => void;
}

/**
 * Realistic folded optical lens-cleaning tissue SVG (2-ply off-white/pale-blue
 * crepe paper with delicate fiber lines and curled folded corner flap).
 * Reused in both the resting dock button and the topmost airborne drag layer.
 */
export function LensTissueSvg({
  className = 'w-[72px] h-[58px]',
  wiping = false,
}: {
  className?: string;
  wiping?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 84 68"
      direction="ltr"
      style={{ direction: 'ltr' }}
      className={`${className} overflow-visible select-none block`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lens-tissue-back" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#CBD5E1" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id="lens-tissue-front" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.97" />
          <stop offset="52%" stopColor="#F0F7FF" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id="lens-tissue-fold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="100%" stopColor="#DCE8F5" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="lens-tissue-crease" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.3" />
          <stop offset="50%" stopColor="#64748B" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#94A3B8" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Back folded ply slightly offset for authentic paper thickness */}
      <path
        d="M12 16 L67 10 C71 10 74 13 75 18 L77 48 C77 52 74 55 70 55 L17 59 C13 59 10 56 10 52 Z"
        fill="url(#lens-tissue-back)"
        stroke="#94A3B8"
        strokeOpacity="0.55"
        strokeWidth="1"
      />

      {/* Front semi-translucent optical crepe sheet with dog-eared top-right fold */}
      <path
        d="M8 21 C8 16.5 11.5 13 16 12.5 L54 9 L72 25 L70 51 C69.5 55.5 66 58.5 61.5 59 L14 62 C9.5 62 6.5 58.5 7 54 Z"
        fill="url(#lens-tissue-front)"
        stroke="#94A3B8"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />

      {/* Delicate crepe fiber lines across the optical tissue */}
      <g stroke="#94A3B8" strokeWidth="0.65" strokeLinecap="round" opacity="0.28">
        <path d="M14 23 Q30 21 48 20" />
        <path d="M13 29 Q33 27 56 26" />
        <path d="M13 35 Q36 33 63 32" />
        <path d="M12 41 Q35 39 63 38" />
        <path d="M12 47 Q34 45 62 44" />
        <path d="M13 53 Q34 51 58 50" />
      </g>

      {/* Soft diagonal fold crease shadow */}
      <path
        d="M18 14 C28 32 32 45 36 60"
        fill="none"
        stroke="url(#lens-tissue-crease)"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Shadow directly beneath the curled corner flap */}
      <path
        d="M53.5 9.5 L51 25 C51 27 52.5 28.5 54.5 28.5 L71.5 26 Z"
        fill="#64748B"
        opacity="0.18"
      />

      {/* Curled folded corner flap */}
      <path
        d="M54 9 L53.2 22.5 C53.1 24.4 54.6 25.9 56.5 25.8 L72 25 Z"
        fill="url(#lens-tissue-fold)"
        stroke="#94A3B8"
        strokeWidth="1.15"
        strokeLinejoin="round"
      />

      {/* Active optical polish sheen while passing over the cuvette quartz window */}
      {wiping && (
        <path
          d="M14 48 L36 16 L46 16 L24 48 Z"
          fill="#38BDF8"
          opacity="0.28"
        />
      )}
    </svg>
  );
}

/**
 * Holdable hardware arrow button for tactile wavelength adjustment (±1 nm tap,
 * continuous smooth stepping when held).
 */
function WavelengthStepButton({
  delta,
  testId,
  ariaLabel,
  onStep,
  children,
}: {
  delta: number;
  testId: string;
  ariaLabel: string;
  onStep: (d: number) => void;
  children: React.ReactNode;
}) {
  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  const stop = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        labAudio.playClick();
        stepRef.current(delta);
        stop();
        timeoutRef.current = window.setTimeout(() => {
          intervalRef.current = window.setInterval(() => {
            stepRef.current(delta);
          }, 55);
        }, 260);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          labAudio.playClick();
          stepRef.current(delta);
        }
      }}
      className="touch-none select-none w-9 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-600 text-sky-300 flex items-center justify-center cursor-pointer transition-transform"
    >
      {children}
    </button>
  );
}

/**
 * Reusable vector Quartz Cuvette with frosted side grip ribs, clear optical front
 * window, solution meniscus, and visible fingerprint smudge when unwiped.
 */
function QuartzCuvetteGraphic({
  spec,
  wipePct,
  compact = false,
  shimmer = false,
}: {
  spec: UvVisCuvetteSpec;
  wipePct: number;
  compact?: boolean;
  shimmer?: boolean;
}) {
  const clean = wipePct >= 100;
  const smudgeOpacity = Math.max(0, (100 - wipePct) / 100);
  const h = compact ? 64 : 92;
  const w = compact ? 36 : 50;

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 56 104"
      className="block select-none drop-shadow-xs"
      aria-hidden="true"
    >
      {/* Cap */}
      <rect x="11" y="4" width="34" height="12" rx="3" fill={spec.capColor} />
      <rect x="14" y="6" width="28" height="3" rx="1" fill="rgba(255,255,255,0.28)" />

      {/* Quartz Body Outer Frame */}
      <rect
        x="10"
        y="16"
        width="36"
        height="82"
        rx="4"
        fill="#f8fafc"
        stroke="#94a3b8"
        strokeWidth="2"
      />

      {/* Frosted Grip Left & Right Side Walls */}
      <rect x="11" y="18" width="6" height="78" fill="#cbd5e1" opacity="0.72" />
      <rect x="39" y="18" width="6" height="78" fill="#cbd5e1" opacity="0.72" />
      {[26, 36, 46, 56, 66, 76, 86].map((ry) => (
        <g key={ry} stroke="#94a3b8" strokeWidth="0.9" opacity="0.65">
          <line x1="12" y1={ry} x2="16" y2={ry} />
          <line x1="40" y1={ry} x2="44" y2={ry} />
        </g>
      ))}

      {/* Clear Optical Window & Aqueous Sample Meniscus */}
      <rect x="17" y="18" width="22" height="77" fill="#ffffff" opacity="0.9" />
      <path
        d="M 17 40 Q 28 43 39 40 L 39 94 L 17 94 Z"
        fill={spec.kind === 'unknown' ? '#fef3c7' : '#e0f2fe'}
        opacity="0.75"
      />
      <path
        d="M 17 40 Q 28 43 39 40"
        fill="none"
        stroke={spec.kind === 'unknown' ? '#d97706' : '#38bdf8'}
        strokeWidth="1.4"
      />

      {/* Optical Pass Triangle Mark at Top of Clear Face */}
      <polygon points="28,22 25,27 31,27" fill="#64748b" opacity="0.55" />

      {/* Visible Translucent Fingerprint Smudge on Clear Face when Unwiped */}
      {!clean && (
        <g opacity={smudgeOpacity * 0.9}>
          <ellipse
            cx="28"
            cy="64"
            rx="8.5"
            ry="12"
            fill="#94a3b8"
            opacity="0.32"
          />
          <ellipse
            cx="28"
            cy="64"
            rx="6"
            ry="9"
            fill="none"
            stroke="#64748b"
            strokeWidth="1"
            strokeDasharray="3 2"
          />
          <ellipse
            cx="28"
            cy="64"
            rx="3.2"
            ry="5.5"
            fill="none"
            stroke="#475569"
            strokeWidth="0.9"
            strokeDasharray="2 1.5"
          />
          <path
            d="M 24 58 Q 28 54 32 58 M 23 64 Q 28 60 33 64 M 24 70 Q 28 66 32 70"
            fill="none"
            stroke="#475569"
            strokeWidth="0.85"
            opacity="0.85"
          />
        </g>
      )}

      {/* Clean Optical Glint when Wiped */}
      {clean && (
        <path
          d="M 20 50 L 24 46 M 20 56 L 28 48"
          stroke="#0ea5e9"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.65"
        />
      )}

      {/* Soft optical wipe shimmer directly on the clear quartz face */}
      {shimmer && (
        <g opacity="0.88">
          <rect x="17" y="18" width="22" height="77" fill="#38bdf8" opacity="0.22" />
          <path
            d="M 17 52 L 39 28 L 39 40 L 17 64 Z"
            fill="#ffffff"
            opacity="0.7"
          />
          <circle cx="29" cy="40" r="2.2" fill="#e0f2fe" />
        </g>
      )}
    </svg>
  );
}

/**
 * Brand-Neutral Benchtop UV-Vis Spectrophotometer Hero & Cuvette Wiping Cradle.
 */
export function SpectrophotometerHero({
  state,
  specs,
  beamPulseActive,
  hoverZone,
  draggingKind,
  isWipingActive = false,
  cradleRef,
  holderRef,
  onStepWavelength,
  onToggleLid,
  onPressZeroBlank,
  onPressRead,
  onStartDragCuvette,
}: SpectrophotometerHeroProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const cradleSpec = state.cradleCuvetteId
    ? specs.find((s) => s.id === state.cradleCuvetteId) ?? null
    : null;
  const holderSpec = state.holderCuvetteId
    ? specs.find((s) => s.id === state.holderCuvetteId) ?? null
    : null;

  const cradleWipePct = cradleSpec ? state.wipeProgress[cradleSpec.id] ?? 0 : 0;
  const holderWipePct = holderSpec ? state.wipeProgress[holderSpec.id] ?? 0 : 0;
  const holderClean = holderSpec ? isCuvetteWiped(state.wipeProgress, holderSpec.id) : false;
  const atPeak = isWavelengthAtPeak(state.wavelengthNm);

  const beamAttenuatedOpacity =
    state.lastLcdAbsorbance !== null
      ? Math.max(0.18, Math.pow(10, -Math.min(1.6, state.lastLcdAbsorbance)))
      : 0.72;

  return (
    <div className="w-full max-w-3xl flex flex-col md:flex-row items-stretch justify-center gap-2 sm:gap-3">
      {/* Left/Side: Cuvette Inspection & Optical Wiping Cradle */}
      <div
        ref={cradleRef}
        data-testid="uvvis-wipe-cradle"
        className={`md:w-44 shrink-0 rounded-2xl border px-2.5 py-1.5 sm:p-3 flex flex-row md:flex-col items-center justify-between md:justify-center gap-2 sm:gap-2.5 transition-colors bg-white ${
          hoverZone === 'cradle'
            ? 'border-sky-500 ring-4 ring-sky-200/70 bg-sky-50/40'
            : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col items-start md:items-center text-start md:text-center gap-0.5">
          <span className="text-[11px] font-extrabold text-slate-800">
            {isAr ? 'حامل المسح البصري' : 'Optical Wipe Cradle'}
          </span>
          <span className="text-[10px] font-semibold text-slate-500">
            {cradleSpec ? (
              <span
                dir={cradleSpec.kind === 'unknown' && isAr ? 'rtl' : 'ltr'}
                className="inline-block [unicode-bidi:isolate]"
              >
                {isAr ? cradleSpec.shortLabel.ar : cradleSpec.shortLabel.en}
              </span>
            ) : isAr ? (
              'اسحب كيوفيت هنا'
            ) : (
              'Drag cuvette here'
            )}
          </span>
        </div>

        {/* Cuvette Visual in Cradle */}
        <div className="relative flex items-center justify-center min-h-[62px] md:min-h-[96px]">
          {cradleSpec ? (
            <div
              role="button"
              tabIndex={0}
              data-testid={`uvvis-cradle-cuvette-${cradleSpec.id}`}
              onPointerDown={(e) => onStartDragCuvette(cradleSpec.id, 'cradle', e)}
              aria-label={
                isAr
                  ? `اسحب كيوفيت ${cradleSpec.label.ar} إلى حجرة المطياف`
                  : `Drag ${cradleSpec.label.en} cuvette to sample compartment`
              }
              className="touch-none select-none cursor-grab active:cursor-grabbing relative flex flex-col items-center"
            >
              <div className="md:hidden">
                <QuartzCuvetteGraphic
                  spec={cradleSpec}
                  wipePct={cradleWipePct}
                  compact
                  shimmer={isWipingActive && hoverZone === 'cradle'}
                />
              </div>
              <div className="hidden md:block">
                <QuartzCuvetteGraphic
                  spec={cradleSpec}
                  wipePct={cradleWipePct}
                  compact={false}
                  shimmer={isWipingActive && hoverZone === 'cradle'}
                />
              </div>
            </div>
          ) : (
            <div className="w-14 h-20 rounded-xl border-2 border-dashed border-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-400 text-center px-1">
              {isAr ? 'فارغ' : 'Empty'}
            </div>
          )}
        </div>

        {/* Cleanliness Progress / Status (Unboxed Text-First Telemetry) */}
        <div className="w-28 md:w-full space-y-1">
          {cradleSpec ? (
            <>
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span
                  className={
                    cradleWipePct >= 100
                      ? 'text-emerald-700 inline-flex items-center gap-1'
                      : 'text-amber-700 inline-flex items-center gap-1'
                  }
                >
                  {cradleWipePct >= 100 ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      <span>{isAr ? 'وجه نظيف' : 'Optics Clean'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                      <span>{isAr ? 'بصمة إصبع' : 'Smudge'}</span>
                    </>
                  )}
                </span>
                <span className="font-lab-mono tabular-nums text-slate-500">
                  {Math.round(cradleWipePct)}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden" dir="ltr">
                <div
                  className={`h-full transition-all duration-150 ${
                    cradleWipePct >= 100 ? 'bg-emerald-500' : 'bg-sky-500'
                  }`}
                  style={{ width: `${Math.min(100, cradleWipePct)}%` }}
                />
              </div>
              <p className="text-[9.5px] font-semibold text-slate-500 text-center leading-tight">
                {cradleWipePct >= 100
                  ? isAr
                    ? 'اسحبها داخل المطياف'
                    : 'Drag into chamber'
                  : isAr
                    ? 'امسح بورق العدسات'
                    : 'Wipe with lens paper'}
              </p>
            </>
          ) : (
            <p className="text-[10px] font-semibold text-slate-400 text-center">
              {isAr ? 'اختر كيوفيت من الأسفل' : 'Pick cuvette below'}
            </p>
          )}
        </div>
      </div>

      {/* Main Hero: Sleek Brand-Neutral Benchtop UV-Vis Spectrophotometer */}
      <div
        data-testid="uvvis-instrument-chassis"
        className="flex-1 min-w-0 rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-sm p-2 sm:p-4 flex flex-col gap-1.5 sm:gap-3"
      >
        {/* Top Instrument Housing Header (Clean Unboxed Scientific Label) */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-bold text-slate-500 border-b border-slate-100 pb-1 sm:pb-2">
          <span className="text-slate-800 font-extrabold">
            {isAr ? (
              <>
                مطياف الأشعة فوق البنفسجية والمرئية{' '}
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  (UV-Vis)
                </span>
              </>
            ) : (
              'Dual-Beam UV-Vis Spectrophotometer'
            )}
          </span>
          <span className="font-lab-mono tabular-nums text-slate-500 whitespace-nowrap">
            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
              190–900 nm
            </span>{' '}
            ·{' '}
            <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
              b = 1.00 cm
            </span>
          </span>
        </div>

        {/* Instrument Core: Sample Compartment (Left) + Digital LCD & Hardware Keys (Right) */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 items-stretch">
          {/* Sample Compartment + Live Optical Beam Path (6 cols on sm+) */}
          <div data-tour="uvvis-chamber" className="sm:col-span-6 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-slate-700">
                {isAr ? 'حجرة العينة البصرية' : 'Optical Sample Chamber'}
              </span>
              <span
                className={`text-[10px] font-extrabold ${
                  state.lidClosed ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {state.lidClosed
                  ? isAr
                    ? 'معتمة ✓'
                    : 'Sealed ✓'
                  : isAr
                    ? 'غطاء مفتوح'
                    : 'Lid Open'}
              </span>
            </div>

            {/* Physical Hinged Compartment Lid Handle (Drag up/down or tap to flip) */}
            <div
              role="button"
              tabIndex={0}
              data-testid="uvvis-lid-toggle"
              onPointerDown={(e) => {
                e.preventDefault();
                const startY = e.clientY;
                let toggled = false;
                const onMove = (me: PointerEvent) => {
                  const dy = me.clientY - startY;
                  if (!toggled && Math.abs(dy) > 14) {
                    const wantsClose = dy > 0;
                    if (wantsClose !== state.lidClosed) {
                      toggled = true;
                      labAudio.playClick();
                      onToggleLid();
                    }
                  }
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                  window.removeEventListener('pointercancel', onUp);
                  if (!toggled) {
                    labAudio.playClick();
                    onToggleLid();
                  }
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  labAudio.playClick();
                  onToggleLid();
                }
              }}
              aria-label={
                state.lidClosed
                  ? isAr
                    ? 'اسحب الغطاء المفصلي للأعلى أو انقر لفتحه'
                    : 'Drag hinged lid up or flip to open'
                  : isAr
                    ? 'اسحب الغطاء المفصلي للأسفل أو انقر لإغلاقه'
                    : 'Drag hinged lid down or flip to close'
              }
              className={`touch-none select-none mt-0.5 sm:mt-1.5 h-7 sm:h-8 px-2.5 sm:px-3 rounded-t-xl rounded-b-sm border-2 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing transition-all ${
                state.lidClosed
                  ? 'bg-slate-800 border-emerald-500 text-emerald-300 translate-y-0.5'
                  : 'bg-slate-700 border-amber-400 text-amber-200 -rotate-1 origin-left'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold">
                {state.lidClosed ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {state.lidClosed
                    ? isAr
                      ? 'الغطاء المفصلي مغلق (اسحب للفتح)'
                      : 'Hinged Lid Closed (Flip Open)'
                    : isAr
                      ? 'الغطاء المفصلي مفتوح (اسحب للإغلاق)'
                      : 'Hinged Lid Open (Flip Shut)'}
                </span>
              </span>
              <span className="w-8 h-1.5 rounded-full bg-current opacity-60 shrink-0" aria-hidden="true" />
            </div>

            {/* Sample Compartment Bay & Optical Beam Cutaway */}
            <div
              ref={holderRef}
              data-testid="uvvis-holder-slot"
              className={`relative flex-1 min-h-[102px] sm:min-h-[146px] rounded-b-2xl rounded-t-md border-2 overflow-hidden transition-all flex flex-col items-center justify-center pt-1.5 pb-5 px-2 sm:pt-2.5 sm:pb-7 sm:px-2.5 ${
                state.lidClosed
                  ? 'bg-slate-900 border-slate-700'
                  : hoverZone === 'holder'
                    ? 'bg-sky-50/70 border-sky-500 ring-4 ring-sky-200/60'
                    : draggingKind === 'cuvette'
                      ? 'bg-sky-50/30 border-sky-400 border-dashed'
                      : 'bg-slate-100/90 border-slate-300'
              }`}
            >
              {/* Ambient Stray Light Rays when Lid is Open */}
              {!state.lidClosed && (
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-amber-200/45 to-transparent"
                  aria-hidden="true"
                />
              )}

              {/* Optical Beam Path SVG (Lamp -> Slit -> Cuvette -> Photodiode) */}
              <svg
                viewBox="0 0 240 120"
                className="pointer-events-none absolute inset-0 w-full h-full"
                aria-hidden="true"
              >
                {/* Left Deuterium UV Lamp Housing */}
                <rect x="6" y="48" width="22" height="24" rx="4" fill="#334155" />
                <circle
                  cx="28"
                  cy="60"
                  r="5"
                  fill={beamPulseActive ? '#38bdf8' : '#64748b'}
                />
                {/* Right Silicon Photodiode Detector */}
                <rect x="212" y="48" width="22" height="24" rx="4" fill="#334155" />
                <rect
                  x="208"
                  y="52"
                  width="5"
                  height="16"
                  rx="1"
                  fill={beamPulseActive ? '#34d399' : '#64748b'}
                />

                {/* Incident UV Beam (Lamp -> Cuvette) */}
                <line
                  x1="31"
                  y1="60"
                  x2="96"
                  y2="60"
                  stroke={state.wavelengthNm < 300 ? '#818cf8' : '#38bdf8'}
                  strokeWidth={beamPulseActive ? '4.5' : '2'}
                  strokeDasharray={beamPulseActive ? undefined : '4 4'}
                  opacity={beamPulseActive ? 0.95 : state.lidClosed ? 0.45 : 0.25}
                />

                {/* Transmitted Beam (Cuvette -> Detector) */}
                <line
                  x1="144"
                  y1="60"
                  x2="208"
                  y2="60"
                  stroke={
                    state.lastStrayLightAlarm
                      ? '#f59e0b'
                      : state.wavelengthNm < 300
                        ? '#818cf8'
                        : '#38bdf8'
                  }
                  strokeWidth={beamPulseActive ? '4' : '1.8'}
                  strokeDasharray={beamPulseActive ? undefined : '4 4'}
                  opacity={
                    beamPulseActive
                      ? beamAttenuatedOpacity
                      : state.lidClosed
                        ? 0.35
                        : 0.2
                  }
                />

                {/* Scattering Rays if Cuvette is Unwiped during Beam Pulse */}
                {beamPulseActive && holderSpec && !holderClean && (
                  <g stroke="#fb7185" strokeWidth="1.4" opacity="0.85">
                    <line x1="120" y1="60" x2="148" y2="34" strokeDasharray="3 2" />
                    <line x1="120" y1="60" x2="152" y2="86" strokeDasharray="3 2" />
                    <line x1="120" y1="60" x2="94" y2="36" strokeDasharray="3 2" />
                  </g>
                )}
              </svg>

              {/* Inserted Cuvette OR Empty Drop Prompt */}
              <div className="relative z-10 flex flex-col items-center justify-center">
                {holderSpec ? (
                  <div
                    role="button"
                    tabIndex={0}
                    data-testid={`uvvis-holder-cuvette-${holderSpec.id}`}
                    onPointerDown={(e) => {
                      if (!state.lidClosed) {
                        onStartDragCuvette(holderSpec.id, 'holder', e);
                      }
                    }}
                    className={`touch-none select-none flex flex-col items-center ${
                      state.lidClosed ? 'opacity-90' : 'cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <QuartzCuvetteGraphic
                      spec={holderSpec}
                      wipePct={holderWipePct}
                      compact
                      shimmer={isWipingActive && hoverZone === 'holder' && !state.lidClosed}
                    />
                    <span
                      dir={holderSpec.kind === 'unknown' && isAr ? 'rtl' : 'ltr'}
                      className={`mt-0.5 inline-block [unicode-bidi:isolate] text-[10px] font-extrabold font-lab-mono ${
                        state.lidClosed ? 'text-sky-200' : 'text-slate-700'
                      }`}
                    >
                      {isAr ? holderSpec.shortLabel.ar : holderSpec.shortLabel.en}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`w-16 h-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center px-1.5 ${
                      state.lidClosed
                        ? 'border-slate-600 text-slate-400'
                        : 'border-slate-400 text-slate-500'
                    }`}
                  >
                    <span className="text-[10px] font-extrabold leading-tight">
                      {state.lidClosed
                        ? isAr
                          ? 'افتح الغطاء للإدخال'
                          : 'Open lid first'
                        : draggingKind === 'cuvette'
                          ? isAr
                            ? 'أفلت الكيوفيت هنا'
                            : 'Drop cuvette here'
                          : isAr
                            ? 'حامل الكيوفيت'
                            : 'Cuvette Holder'}
                    </span>
                  </div>
                )}
              </div>

              {/* Optical Chamber Seal Footer Text */}
              <div
                className={`absolute bottom-1.5 inset-x-2.5 flex items-center justify-between text-[9.5px] font-lab-mono ${
                  state.lidClosed ? 'text-emerald-300' : 'text-amber-700 font-bold'
                }`}
              >
                <span>
                  {isAr ? (
                    <>
                      مصباح{' '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                        D₂
                      </span>
                    </>
                  ) : (
                    <>
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                        D₂
                      </span>{' '}
                      Lamp
                    </>
                  )}
                </span>
                <span>
                  {state.lidClosed
                    ? isAr
                      ? 'حجرة معتمة ✓'
                      : 'Dark Seal ✓'
                    : isAr
                      ? 'ضوء محيط مكشوف'
                      : 'Ambient Light Open'}
                </span>
                <span>{isAr ? 'الكاشف' : 'Detector'}</span>
              </div>
            </div>
          </div>

          {/* Recessed Digital LCD & Membrane Keypad (6 cols on sm+) */}
          <div className="sm:col-span-6 flex flex-col justify-between gap-1.5 sm:gap-2">
            {/* High-Contrast Obsidian Instrument Display */}
            <div className="rounded-2xl bg-[#0B1220] border border-slate-800 p-2 sm:p-3 text-white flex flex-col gap-1.5 sm:gap-2">
              {/* Row 1: Wavelength Control & Readout */}
              <div
                data-tour="uvvis-wavelength"
                className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5 sm:pb-2"
              >
                <div>
                  <div className="text-[10px] font-bold text-slate-400">
                    {isAr ? (
                      <>
                        الطول الموجي{' '}
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          (λ)
                        </span>
                      </>
                    ) : (
                      'Wavelength (λ)'
                    )}
                  </div>
                  <div className="flex items-baseline gap-1" dir="ltr">
                    <span
                      data-testid="uvvis-wavelength-readout"
                      className={`font-lab-mono tabular-nums text-2xl font-extrabold leading-none ${
                        atPeak ? 'text-emerald-400' : 'text-sky-300'
                      }`}
                    >
                      {state.wavelengthNm}
                    </span>
                    <span className="font-lab-mono text-xs text-slate-400">nm</span>
                  </div>
                  <div className="text-[9.5px] font-lab-mono text-slate-400 mt-0.5">
                    {atPeak ? (
                      isAr ? (
                        <>
                          ● ذروة الباراسيتامول{' '}
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            ({UV_VIS_LAMBDA_MAX_NM} nm)
                          </span>
                        </>
                      ) : (
                        <>
                          ● Peak{' '}
                          <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                            λmax ({UV_VIS_LAMBDA_MAX_NM} nm)
                          </span>
                        </>
                      )
                    ) : isAr ? (
                      <>
                        الهدف:{' '}
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          {UV_VIS_LAMBDA_MAX_NM} nm
                        </span>
                      </>
                    ) : (
                      <>
                        Target{' '}
                        <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                          λmax: {UV_VIS_LAMBDA_MAX_NM} nm
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <WavelengthStepButton
                    delta={1}
                    testId="uvvis-wl-up"
                    ariaLabel={isAr ? 'زيادة الطول الموجي' : 'Increase wavelength'}
                    onStep={onStepWavelength}
                  >
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  </WavelengthStepButton>
                  <WavelengthStepButton
                    delta={-1}
                    testId="uvvis-wl-down"
                    ariaLabel={isAr ? 'خفض الطول الموجي' : 'Decrease wavelength'}
                    onStep={onStepWavelength}
                  >
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </WavelengthStepButton>
                </div>
              </div>

              {/* Row 2: Live Photometric Absorbance Readout */}
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold text-slate-400">
                    {isAr ? 'الامتصاصية الضوئية (Abs)' : 'Absorbance (AU)'}
                  </div>
                  {state.lastStrayLightAlarm ? (
                    <div
                      data-testid="uvvis-abs-readout"
                      className="flex items-center gap-1.5 text-amber-400 font-lab-mono text-sm font-extrabold mt-1"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {isAr ? 'خطأ ضوء شارد!' : 'ERR: STRAY LIGHT'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-1.5" dir="ltr">
                      <span
                        data-testid="uvvis-abs-readout"
                        className="font-lab-mono tabular-nums text-2xl sm:text-3xl font-extrabold text-emerald-300 leading-none"
                      >
                        {state.lastLcdAbsorbance !== null
                          ? state.lastLcdAbsorbance.toFixed(3)
                          : '-.---'}
                      </span>
                      <span className="font-lab-mono text-xs text-slate-400">Abs</span>
                    </div>
                  )}
                </div>

                {/* Unboxed Compact Status Readout */}
                <div className="text-end text-[10px] font-extrabold space-y-0.5">
                  <div className={state.isBlanked ? 'text-emerald-400' : 'text-amber-300'}>
                    {state.isBlanked ? (
                      isAr ? (
                        <>
                          ● مُصفَّر{' '}
                          <span
                            dir="ltr"
                            className="inline-block [unicode-bidi:isolate] font-lab-mono tabular-nums"
                          >
                            0.000
                          </span>
                        </>
                      ) : (
                        <span
                          dir="ltr"
                          className="inline-block [unicode-bidi:isolate] font-lab-mono"
                        >
                          ● BLANK 0.000
                        </span>
                      )
                    ) : isAr ? (
                      '▲ غير مُصفَّر'
                    ) : (
                      <span
                        dir="ltr"
                        className="inline-block [unicode-bidi:isolate] font-lab-mono"
                      >
                        ▲ UNBLANKED
                      </span>
                    )}
                  </div>
                  <div className={state.lidClosed ? 'text-slate-300' : 'text-rose-400'}>
                    {state.lidClosed
                      ? isAr
                        ? '● الغطاء مغلق'
                        : '● LID CLOSED'
                      : isAr
                        ? '✖ الغطاء مفتوح'
                        : '✖ LID OPEN'}
                  </div>
                </div>
              </div>
            </div>

            {/* Physical Hardware Membrane Keys on Instrument Front Panel */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="uvvis-zero-btn"
                onClick={() => {
                  labAudio.playClick();
                  onPressZeroBlank();
                }}
                className="tactile-btn h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-slate-800 hover:bg-slate-900 border-slate-950 text-white font-lab-mono font-extrabold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span dir="ltr" className="inline-block [unicode-bidi:isolate]">
                  ZERO / BLANK
                </span>
              </button>

              <button
                type="button"
                data-testid="uvvis-read-btn"
                onClick={() => {
                  labAudio.playClick();
                  onPressRead();
                }}
                className="tactile-btn h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-sky-600 hover:bg-sky-700 border-sky-700 text-white font-extrabold text-[11px] sm:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {isAr ? (
                    <>
                      قياس{' '}
                      <span dir="ltr" className="inline-block [unicode-bidi:isolate] font-lab-mono">
                        (READ)
                      </span>
                    </>
                  ) : (
                    'MEASURE (READ)'
                  )}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
