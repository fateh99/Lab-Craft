import { useCallback, useEffect } from 'react';
import { LabChecklistStep } from '../types/lab';
import { getNextHintStep } from '../engine/labPadEngine';
import { useI18n } from '../i18n/I18nContext';
import {
  destroyBenchSpotlight,
  showBenchSpotlightHint,
} from '../utils/driverHint';
import { playBeep } from '../utils/soundEngine';

interface UseLabHintsOptions {
  steps: LabChecklistStep[];
  disabled?: boolean;
  missionKey?: string;
}

/**
 * Wires the HUD "Hint" button to driver.js to spotlight the exact next
 * required interactive tool on the bench with a concise 1-line bilingual tooltip.
 */
export function useLabHints({
  steps,
  disabled = false,
  missionKey,
}: UseLabHintsOptions) {
  const { isRtl, t, loc } = useI18n();

  // Destroy any active spotlight on unmount or mission switch
  useEffect(() => {
    return () => {
      destroyBenchSpotlight();
    };
  }, [missionKey]);

  const triggerNextHint = useCallback(() => {
    if (disabled) return false;
    playBeep(760, 0.055);

    const nextStep = getNextHintStep(steps);
    if (nextStep) {
      return showBenchSpotlightHint({
        selector: nextStep.selector,
        title: loc(nextStep.label),
        description: loc(nextStep.hintDesc),
        doneLabel: t('hud.hintNextBtn'),
        isRtl,
      });
    }

    return showBenchSpotlightHint({
      selector: '[data-testid="labpad-toggle-btn"]',
      title: t('hud.hintDoneTitle'),
      description: t('hud.hintDoneDesc'),
      doneLabel: t('hud.hintNextBtn'),
      isRtl,
    });
  }, [disabled, isRtl, loc, steps, t]);

  const clearHint = useCallback(() => {
    destroyBenchSpotlight();
  }, []);

  return {
    triggerNextHint,
    clearHint,
    nextStep: getNextHintStep(steps),
  };
}
