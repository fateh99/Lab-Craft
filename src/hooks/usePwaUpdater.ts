import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createPwaUpdateCoordinator,
  type PwaUpdateCoordinatorHandle,
} from '../engine/pwaUpdateEngine';

export interface UsePwaUpdaterOptions {
  /**
   * True whenever the learner is actively inside a lab workbench or instrument simulator.
   * Prevents automatic reload from discarding mid-experiment state and shows a toast instead.
   */
  isMidExperiment: boolean;
}

export interface UsePwaUpdaterResult {
  updateAvailable: boolean;
  refreshNow: () => void;
  dismissBanner: () => void;
}

export function usePwaUpdater({
  isMidExperiment,
}: UsePwaUpdaterOptions): UsePwaUpdaterResult {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const isMidExperimentRef = useRef(isMidExperiment);
  const coordinatorRef = useRef<PwaUpdateCoordinatorHandle | null>(null);

  useEffect(() => {
    isMidExperimentRef.current = isMidExperiment;
  }, [isMidExperiment]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    const coordinator = createPwaUpdateCoordinator({
      swContainer: navigator.serviceWorker,
      doc: document,
      win: window,
      swUrl: '/sw.js',
      isMidExperiment: () => isMidExperimentRef.current,
      onShowBanner: () => setUpdateAvailable(true),
      onReload: () => window.location.reload(),
    });

    coordinatorRef.current = coordinator;

    return () => {
      coordinator.dispose();
      coordinatorRef.current = null;
    };
  }, []);

  const refreshNow = useCallback(() => {
    if (coordinatorRef.current) {
      coordinatorRef.current.applyUpdate();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setUpdateAvailable(false);
  }, []);

  return {
    updateAvailable,
    refreshNow,
    dismissBanner,
  };
}
