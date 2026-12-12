import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useLabStore } from '../../store/useLabStore';
import { labAudio } from '../../utils/audio';
import {
  getNarratorSnapshot,
  narrate,
  stopNarration,
  subscribeNarrator,
} from '../../utils/voiceNarrator';
import { getVoiceScript } from '../../data/voiceScripts';
import type { SpotlightStep, SpotlightTourDefinition } from '../../data/spotlightTours';
import {
  computeSpotlightLayout,
  isValidTargetRect,
  resolveMountedTourSteps,
  type RectBox,
  type TooltipSize,
  type ViewportSize,
} from '../../engine/spotlightLayout';

export interface SpotlightTourOverlayProps {
  open: boolean;
  tour: SpotlightTourDefinition | null;
  initialDontShowAgain: boolean;
  onFinish: (dontShowAgain: boolean) => void;
  onSkip: (dontShowAgain: boolean) => void;
}

function queryVisibleTourRect(target: string): RectBox | null {
  if (typeof document === 'undefined') return null;
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
  for (let i = 0; i < nodes.length; i += 1) {
    const el = nodes[i];
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const r = el.getBoundingClientRect();
    const rect: RectBox = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
    if (isValidTargetRect(rect)) {
      return rect;
    }
  }
  return null;
}

/**
 * Interactive Spotlight Walkthrough Overlay (`دليل البدء التفاعلي بتسليط الضوء`).
 * Dims the viewport with an SVG live cutout around the active `[data-tour="..."]`
 * bench target, frames it with a pulsing Sky-Blue `#0EA5E9` focus ring, positions
 * a compact floating bilingual tooltip cleanly above or below inside 100dvh, and
 * optionally reads each step aloud via Web Speech API when app sound is unmuted.
 */
export function SpotlightTourOverlay({
  open,
  tour,
  initialDontShowAgain,
  onFinish,
  onSkip,
}: SpotlightTourOverlayProps) {
  const { lang, dir, isRtl } = useI18n();
  const muted = useLabStore((s) => s.muted);
  const narratorSnap = useSyncExternalStore(
    subscribeNarrator,
    getNarratorSnapshot,
    getNarratorSnapshot
  );
  const maskId = useId().replace(/:/g, '');

  const [stepIndex, setStepIndex] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(initialDontShowAgain);
  const [activeSteps, setActiveSteps] = useState<SpotlightStep[]>([]);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 }
  );
  const [tooltipSize, setTooltipSize] = useState<TooltipSize>({
    width: 340,
    height: 186,
  });

  const tooltipRef = useRef<HTMLDivElement | null>(null);

  // Resolve currently mounted steps when opening or changing tour
  useEffect(() => {
    if (!open || !tour) {
      stopNarration();
      return;
    }
    setDontShowAgain(initialDontShowAgain);
    setStepIndex(0);

    const resolveSteps = () => {
      const { steps } = resolveMountedTourSteps(tour.steps, (target) =>
        Boolean(queryVisibleTourRect(target))
      );
      setActiveSteps(steps);
    };

    resolveSteps();
    const rafId = window.requestAnimationFrame(resolveSteps);
    const settleTimer = window.setTimeout(resolveSteps, 180);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
    };
  }, [open, tour, initialDontShowAgain]);

  const currentStep = activeSteps[stepIndex] ?? tour?.steps[0] ?? null;

  const measureCurrentTarget = useCallback(() => {
    if (!open || !currentStep) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const rect = queryVisibleTourRect(currentStep.target);
    setTargetRect(rect);
  }, [open, currentStep]);

  // Measure target rect on step change, resize, and layout settle
  useLayoutEffect(() => {
    if (!open || !currentStep) return;
    measureCurrentTarget();

    const raf1 = window.requestAnimationFrame(measureCurrentTarget);
    const timer = window.setTimeout(measureCurrentTarget, 160);

    const handleResize = () => measureCurrentTarget();
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
    };
  }, [open, currentStep, measureCurrentTarget]);

  // Observe tooltip card height so vertical clamping is exact on mobile
  useLayoutEffect(() => {
    if (!open || !tooltipRef.current) return;
    const node = tooltipRef.current;
    const updateSize = () => {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTooltipSize({ width: Math.round(r.width), height: Math.round(r.height) });
      }
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(node);
      return () => ro.disconnect();
    }
    return undefined;
  }, [open, stepIndex, lang, activeSteps.length]);

  // Hybrid MP3-first + Smart Web Speech voiceover (cancels cleanly on step change, lang switch, mute, or unmount)
  useEffect(() => {
    if (!open || !currentStep) {
      stopNarration();
      return;
    }
    if (muted) {
      stopNarration();
      return;
    }
    const registered = getVoiceScript(currentStep.id);
    const fallbackText = registered
      ? registered.text
      : {
          ar: `${currentStep.title.ar}. ${currentStep.instruction.ar}`,
          en: `${currentStep.title.en}. ${currentStep.instruction.en}`,
        };
    void narrate(currentStep.id, fallbackText, lang);
    return () => {
      stopNarration();
    };
  }, [open, currentStep, lang, muted]);

  const totalSteps = activeSteps.length || tour?.steps.length || 1;
  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= totalSteps - 1;

  const handlePrev = useCallback(() => {
    if (stepIndex <= 0) return;
    labAudio.playClick();
    setStepIndex((i) => Math.max(0, i - 1));
  }, [stepIndex]);

  const handleNext = useCallback(() => {
    labAudio.playClick();
    if (isLast) {
      stopNarration();
      onFinish(dontShowAgain);
    } else {
      setStepIndex((i) => Math.min(totalSteps - 1, i + 1));
    }
  }, [isLast, dontShowAgain, onFinish, totalSteps]);

  const handleSkip = useCallback(() => {
    labAudio.playClick();
    stopNarration();
    onSkip(dontShowAgain);
  }, [dontShowAgain, onSkip]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleSkip, handleNext]);

  const layout = useMemo(
    () =>
      computeSpotlightLayout(targetRect, viewport, tooltipSize, {
        cutoutPadding: 6,
        cutoutRadius: 16,
        gap: 12,
        margin: 12,
      }),
    [targetRect, viewport, tooltipSize]
  );

  if (!open || !tour || !currentStep) return null;

  const copy =
    lang === 'ar'
      ? {
          badge: 'دليل تفاعلي',
          next: isLast ? 'ابدأ الاختبار' : 'التالي',
          prev: 'السابق',
          skip: 'تخطي',
          dontShow: 'عدم الإظهار مجدداً',
          closeAria: 'تخطي الدليل التفاعلي',
          voiceAria: 'قراءة صوتية مفعّلة',
        }
      : {
          badge: 'Interactive Guide',
          next: isLast ? 'Start Lab' : 'Next',
          prev: 'Back',
          skip: 'Skip',
          dontShow: "Don't show again",
          closeAria: 'Skip Spotlight Walkthrough',
          voiceAria: 'Voice readout active',
        };

  const NextArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-labelledby="spotlight-tour-title"
      data-testid="spotlight-tour-overlay"
      data-tour-step={currentStep.id}
      data-tour-target={currentStep.target}
      className="fixed inset-0 z-[80] h-[100dvh] w-full overflow-hidden overscroll-none select-none"
    >
      {/* Dimmed Viewport Backdrop with Live Rounded Cutout */}
      <svg
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={handleSkip}
      >
        <defs>
          <mask id={`spotlight-mask-${maskId}`}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {layout.cutout && (
              <rect
                x={layout.cutout.left}
                y={layout.cutout.top}
                width={layout.cutout.width}
                height={layout.cutout.height}
                rx={layout.cutout.radius}
                ry={layout.cutout.radius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.72)"
          mask={`url(#spotlight-mask-${maskId})`}
        />
      </svg>

      {/* Pulsing Sky-Blue #0EA5E9 Focus Ring Hugging the Highlighted Element */}
      {layout.cutout && (
        <div
          aria-hidden="true"
          data-testid="spotlight-cutout-ring"
          style={{
            left: layout.cutout.left,
            top: layout.cutout.top,
            width: layout.cutout.width,
            height: layout.cutout.height,
            borderRadius: layout.cutout.radius,
          }}
          className="fixed pointer-events-none transition-all duration-200 ease-out border-2 border-[#0EA5E9] shadow-[0_0_0_4px_rgba(14,165,233,0.28),0_0_24px_rgba(14,165,233,0.45)]"
        >
          <div
            style={{ borderRadius: layout.cutout.radius }}
            className="absolute -inset-1.5 border-2 border-sky-400/70 animate-pulse pointer-events-none"
          />
        </div>
      )}

      {/* Smart Floating Tooltip Card */}
      <div
        ref={tooltipRef}
        data-testid="spotlight-tooltip-card"
        data-placement={layout.tooltip.placement}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: layout.tooltip.left,
          top: layout.tooltip.top,
          width: layout.tooltip.width,
        }}
        className="fixed z-10 rounded-2xl bg-white/97 backdrop-blur-xl border border-white ring-1 ring-slate-200/90 shadow-[0_22px_50px_-14px_rgba(15,23,42,0.48)] text-slate-900 transition-all duration-200 ease-out"
      >
        {/* Subtle Directional Pointer Caret */}
        {layout.cutout && layout.tooltip.placement === 'below' && (
          <div
            aria-hidden="true"
            style={{ left: layout.tooltip.arrowLeft - 7 }}
            className="absolute -top-[7px] w-3.5 h-3.5 rotate-45 bg-white border-t border-l border-slate-200/90"
          />
        )}
        {layout.cutout && layout.tooltip.placement === 'above' && (
          <div
            aria-hidden="true"
            style={{ left: layout.tooltip.arrowLeft - 7 }}
            className="absolute -bottom-[7px] w-3.5 h-3.5 rotate-45 bg-white border-b border-r border-slate-200/90"
          />
        )}

        {/* Header Row: Step Counter + Voice Indicator + Close */}
        <div className="px-4 pt-3 pb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              data-testid="spotlight-step-counter"
              dir="ltr"
              className="px-2 py-0.5 rounded-lg bg-sky-500 text-white font-mono text-[11px] font-extrabold tracking-tight shadow-xs [direction:ltr] [unicode-bidi:isolate]"
            >
              {`${stepIndex + 1} / ${totalSteps}`}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700 truncate">
              <Sparkles className="w-3 h-3 text-sky-500 shrink-0" aria-hidden="true" />
              <span>{copy.badge}</span>
            </span>
            {!muted && (
              <button
                type="button"
                data-testid="spotlight-voice-btn"
                title={copy.voiceAria}
                aria-label={copy.voiceAria}
                onClick={() => {
                  if (narratorSnap.speaking) {
                    stopNarration();
                  } else {
                    const registered = getVoiceScript(currentStep.id);
                    const fallbackText = registered
                      ? registered.text
                      : {
                          ar: `${currentStep.title.ar}. ${currentStep.instruction.ar}`,
                          en: `${currentStep.title.en}. ${currentStep.instruction.en}`,
                        };
                    void narrate(currentStep.id, fallbackText, lang);
                  }
                }}
                className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-600 shrink-0 cursor-pointer transition-colors"
              >
                {narratorSnap.speaking ? (
                  <span
                    aria-hidden="true"
                    className="inline-flex items-end justify-center gap-[1.5px] h-3 w-3"
                  >
                    <span className="lc-voice-bar lc-voice-bar-1 w-[2px] h-full rounded-full bg-sky-500" />
                    <span className="lc-voice-bar lc-voice-bar-2 w-[2px] h-full rounded-full bg-sky-600" />
                    <span className="lc-voice-bar lc-voice-bar-3 w-[2px] h-full rounded-full bg-sky-500" />
                  </span>
                ) : (
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="spotlight-close-btn"
            aria-label={copy.closeAria}
            onClick={handleSkip}
            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body: Concise Action Title + 1-Line Instruction */}
        <div className="px-4 pb-3">
          <h2
            id="spotlight-tour-title"
            className={`text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug ${
              isRtl ? 'font-display-ar' : 'font-display-en'
            }`}
          >
            {currentStep.title[lang]}
          </h2>
          <p className="mt-1 text-xs sm:text-[13px] font-semibold text-slate-600 leading-relaxed">
            {currentStep.instruction[lang]}
          </p>
        </div>

        {/* Footer Controls: Don't Show Again + Skip / Back / Next */}
        <div className="px-4 py-2.5 bg-slate-50/95 border-t border-slate-200/80 rounded-b-2xl flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                data-testid="spotlight-dont-show-checkbox"
                checked={dontShowAgain}
                onChange={(e) => {
                  labAudio.playClick();
                  setDontShowAgain(e.target.checked);
                }}
                className="w-3.5 h-3.5 rounded border-slate-300 accent-[#0EA5E9] cursor-pointer"
              />
              <span>{copy.dontShow}</span>
            </label>

            <button
              type="button"
              data-testid="spotlight-skip-btn"
              onClick={handleSkip}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer"
            >
              {copy.skip}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="spotlight-prev-btn"
              disabled={isFirst}
              onClick={handlePrev}
              className={`h-9 px-3 rounded-xl border text-xs font-extrabold transition-colors whitespace-nowrap ${
                isFirst
                  ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-900 cursor-pointer'
              }`}
            >
              {copy.prev}
            </button>

            {/* Step progress dots */}
            <div className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIndex
                      ? 'w-4 bg-[#0EA5E9]'
                      : idx < stepIndex
                        ? 'w-1.5 bg-sky-300'
                        : 'w-1.5 bg-slate-200'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              data-testid="spotlight-next-btn"
              onClick={handleNext}
              className="tactile-btn h-9 px-4 rounded-xl bg-[#0EA5E9] border-[#0284C7] hover:bg-sky-400 text-white text-xs font-extrabold shadow-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>{copy.next}</span>
              {isLast ? (
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <NextArrow className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
