import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getSpotlightTour,
  isSpotlightTourDismissed,
  setSpotlightTourDismissed,
  type SpotlightTourId,
} from '../../data/spotlightTours';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from '../../engine/navHistoryEngine';
import { cancelSpotlightSpeech } from '../../engine/spotlightLayout';
import { SpotlightTourOverlay } from './SpotlightTourOverlay';

interface TestGuideContextValue {
  activeGuideId: SpotlightTourId | null;
  canOpenGuide: boolean;
  openGuide: () => void;
}

const TestGuideContext = createContext<TestGuideContextValue>({
  activeGuideId: null,
  canOpenGuide: false,
  openGuide: () => {},
});

export function useTestGuide() {
  return useContext(TestGuideContext);
}

export interface TestGuideProviderProps {
  activeGuideId: SpotlightTourId | null;
  /** Suppresses automatic popup while another blocking overlay (e.g. Welcome or PPE) is active */
  suppressAutoOpen?: boolean;
  children: React.ReactNode;
}

/**
 * Provides universal Interactive Spotlight Walkthrough state across all LabCraft
 * workbenches: auto-launches once per test, persists opt-out safely, exposes the
 * `?` replay button for `StudioTopBar`, and intercepts browser Back in capture
 * phase so backing out of the tour never exits the active lab.
 */
export function TestGuideProvider({
  activeGuideId,
  suppressAutoOpen = false,
  children,
}: TestGuideProviderProps) {
  const [open, setOpen] = useState(false);
  const [dontShowInitial, setDontShowInitial] = useState(false);

  const openRef = useRef(false);
  const lastAutoPromptedIdRef = useRef<SpotlightTourId | null>(null);
  const suppressNextPopRef = useRef(false);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const pushGuideHistoryEntry = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (
      !isLabCraftHistoryState(window.history.state) ||
      window.history.state.route !== 'test_guide_overlay'
    ) {
      window.history.pushState(
        createHistoryState(99, 'test_guide_overlay', { overlay: 'test_guide' }),
        ''
      );
    }
  }, []);

  const popGuideHistoryIfTop = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (
      isLabCraftHistoryState(window.history.state) &&
      window.history.state.route === 'test_guide_overlay'
    ) {
      suppressNextPopRef.current = true;
      window.history.back();
    }
  }, []);

  // Auto-launch Spotlight Walkthrough once per workbench entry unless opted out
  useEffect(() => {
    if (!activeGuideId) {
      lastAutoPromptedIdRef.current = null;
      if (openRef.current) {
        cancelSpotlightSpeech();
        setOpen(false);
        popGuideHistoryIfTop();
      }
      return;
    }

    if (suppressAutoOpen) {
      return;
    }

    if (lastAutoPromptedIdRef.current !== activeGuideId) {
      lastAutoPromptedIdRef.current = activeGuideId;
      const dismissed = isSpotlightTourDismissed(activeGuideId);
      setDontShowInitial(dismissed);
      if (!dismissed) {
        // Defer one frame so target [data-tour="..."] anchors finish mounting & layout
        const rafId = window.requestAnimationFrame(() => {
          setOpen(true);
          pushGuideHistoryEntry();
        });
        return () => window.cancelAnimationFrame(rafId);
      }
    }
    return undefined;
  }, [activeGuideId, suppressAutoOpen, pushGuideHistoryEntry, popGuideHistoryIfTop]);

  // Capture-phase History API interception so browser/mobile Back closes ONLY the Spotlight Tour
  useEffect(() => {
    const handlePopStateCapture = (e: PopStateEvent) => {
      if (suppressNextPopRef.current) {
        suppressNextPopRef.current = false;
        e.stopImmediatePropagation();
        return;
      }
      if (openRef.current) {
        openRef.current = false;
        cancelSpotlightSpeech();
        setOpen(false);
        e.stopImmediatePropagation();
      }
    };

    window.addEventListener('popstate', handlePopStateCapture, true);
    return () => {
      window.removeEventListener('popstate', handlePopStateCapture, true);
      cancelSpotlightSpeech();
    };
  }, []);

  const openGuide = useCallback(() => {
    if (!activeGuideId) return;
    setDontShowInitial(isSpotlightTourDismissed(activeGuideId));
    setOpen(true);
    pushGuideHistoryEntry();
  }, [activeGuideId, pushGuideHistoryEntry]);

  const handleCloseTour = useCallback(
    (dontShowAgain: boolean) => {
      if (activeGuideId) {
        setSpotlightTourDismissed(activeGuideId, dontShowAgain);
      }
      cancelSpotlightSpeech();
      openRef.current = false;
      setOpen(false);
      popGuideHistoryIfTop();
    },
    [activeGuideId, popGuideHistoryIfTop]
  );

  const tour = useMemo(() => getSpotlightTour(activeGuideId), [activeGuideId]);

  const contextValue = useMemo<TestGuideContextValue>(
    () => ({
      activeGuideId,
      canOpenGuide: Boolean(tour),
      openGuide,
    }),
    [activeGuideId, tour, openGuide]
  );

  return (
    <TestGuideContext.Provider value={contextValue}>
      {children}
      <SpotlightTourOverlay
        open={open && Boolean(tour)}
        tour={tour}
        initialDontShowAgain={dontShowInitial}
        onFinish={handleCloseTour}
        onSkip={handleCloseTour}
      />
    </TestGuideContext.Provider>
  );
}
