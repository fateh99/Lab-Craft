import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DomGhostDragCue } from './DomGhostDragCue';

interface GhostGuideContextValue {
  /** Monotonically increasing counter bumped whenever the user clicks "Show Me" */
  triggerCount: number;
  /** True when a migrated lab currently owns a custom DomGhostDragCue */
  hasCustomCue: boolean;
  /** Called by the shared StudioTopBar "؟ أرني / Show Me" button */
  triggerShowMe: () => void;
  /** Called by migrated labs to suppress the auto-fallback while mounted */
  registerCustomCue: () => () => void;
}

const GhostGuideContext = createContext<GhostGuideContextValue>({
  triggerCount: 0,
  hasCustomCue: false,
  triggerShowMe: () => {},
  registerCustomCue: () => () => {},
});

export function useGhostGuideTrigger() {
  return useContext(GhostGuideContext);
}

/**
 * Registers the calling lab as having its own explicit `DomGhostDragCue` step map
 * so the global auto-fallback tap pulse stays silent while this lab is mounted.
 */
export function useRegisterCustomGhostCue(): void {
  const { registerCustomCue } = useGhostGuideTrigger();
  useEffect(() => registerCustomCue(), [registerCustomCue]);
}

const FALLBACK_CANDIDATE_SELECTORS = [
  '[data-cue-from]',
  '[data-tour="active-step"]',
  '[data-highlighted="true"]',
  'main .animate-pulse:not(svg *)',
  'main .ring-2:not(header *):not(:disabled)',
  'main [class*="animate-bounce"]:not(:disabled)',
  'main button[class*="bg-teal-600"]:not(:disabled)',
  'main button[class*="bg-sky-600"]:not(:disabled)',
  'main button[class*="bg-emerald-600"]:not(:disabled)',
  'main button[class*="bg-indigo-600"]:not(:disabled)',
  'main [draggable="true"]',
  'main button:not(:disabled)',
] as const;

function findFallbackSelector(): string | null {
  if (typeof document === 'undefined') return null;
  for (const sel of FALLBACK_CANDIDATE_SELECTORS) {
    let nodes: NodeListOf<Element>;
    try {
      nodes = document.querySelectorAll(sel);
    } catch {
      continue;
    }
    for (const el of Array.from(nodes)) {
      if (el.closest('header')) continue;
      if ((el as HTMLElement).hasAttribute('disabled')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width >= 20 && rect.height >= 20 && rect.top >= 40 && rect.bottom <= window.innerHeight) {
        // Assign a temporary marker attribute so DomGhostDragCue tracks the exact element cleanly
        const prev = document.querySelector('[data-ghost-fallback-target="1"]');
        if (prev && prev !== el) prev.removeAttribute('data-ghost-fallback-target');
        el.setAttribute('data-ghost-fallback-target', '1');
        return '[data-ghost-fallback-target="1"]';
      }
    }
  }
  return null;
}

export interface GhostGuideProviderProps {
  mode: 'training' | 'exam';
  isAr?: boolean;
  children: React.ReactNode;
}

/**
 * Shared global provider for the Training-only `؟ أرني / ? Show Me` trigger.
 * On unmigrated legacy labs, automatically finds the primary highlighted/active
 * control and runs a clean 3-second `tap` Ghost-Hand pulse on it.
 */
export function GhostGuideProvider({
  mode,
  isAr = false,
  children,
}: GhostGuideProviderProps) {
  const [triggerCount, setTriggerCount] = useState(0);
  const customCountRef = useRef(0);
  const [hasCustomCue, setHasCustomCue] = useState(false);

  const [fallbackSelector, setFallbackSelector] = useState<string | null>(null);
  const [fallbackPulseId, setFallbackPulseId] = useState(0);

  const registerCustomCue = useCallback(() => {
    customCountRef.current += 1;
    setHasCustomCue(true);
    return () => {
      customCountRef.current = Math.max(0, customCountRef.current - 1);
      if (customCountRef.current === 0) {
        setHasCustomCue(false);
      }
    };
  }, []);

  // Clear any fallback pulse if mode switches to exam
  useEffect(() => {
    if (mode === 'exam') {
      setFallbackSelector(null);
    }
  }, [mode]);

  const triggerShowMe = useCallback(() => {
    if (mode !== 'training') return;
    setTriggerCount((n) => n + 1);
    if (customCountRef.current === 0) {
      const targetSel = findFallbackSelector();
      if (targetSel) {
        setFallbackSelector(targetSel);
        setFallbackPulseId((p) => p + 1);
      }
    }
  }, [mode]);

  const value = useMemo<GhostGuideContextValue>(
    () => ({
      triggerCount,
      hasCustomCue,
      triggerShowMe,
      registerCustomCue,
    }),
    [triggerCount, hasCustomCue, triggerShowMe, registerCustomCue]
  );

  return (
    <GhostGuideContext.Provider value={value}>
      {children}
      {mode === 'training' && !hasCustomCue && fallbackSelector && (
        <DomGhostDragCue
          active={true}
          fromSelector={fallbackSelector}
          actionType="tap"
          label={isAr ? 'الخطوة التالية' : 'Next step'}
          labelDir={isAr ? 'rtl' : 'ltr'}
          stepKey={`fallback-${fallbackPulseId}`}
          forceShowTrigger={fallbackPulseId}
          autoHideAfterMs={3000}
          idleDelayMs={60000}
          testId="dom-ghost-fallback-cue"
        />
      )}
    </GhostGuideContext.Provider>
  );
}
