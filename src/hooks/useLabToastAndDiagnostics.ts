import { useCallback } from 'react';
import { useLabDiagnosticsOptional } from '../context/LabDiagnosticsContext';
import { shouldShowGuidedAlert } from '../engine/labDiagnosticsEngine';
import type { LabMistakeEntry } from '../types/labDiagnostics';

/**
 * Coordinates SOP warning alerts and silent mistake logging between Guided Mode
 * (instant alert feedback) and Realistic Mode (non-blocking silent logging that
 * surfaces in the Post-Lab Autopsy Report).
 */
export function useLabToastAndDiagnostics() {
  const ctx = useLabDiagnosticsOptional();
  const mode = ctx?.mode ?? 'guided';
  const isRealistic = mode === 'realistic';

  const handleSopDeviation = useCallback(
    (params: {
      code: string;
      overrides?: Partial<Omit<LabMistakeEntry, 'id' | 'code'>>;
      onGuidedAlert?: () => void;
    }): boolean => {
      ctx?.logMistakeByCode(params.code, params.overrides);
      if (shouldShowGuidedAlert(mode)) {
        params.onGuidedAlert?.();
        return true;
      }
      return false;
    },
    [ctx, mode]
  );

  return {
    mode,
    isRealistic,
    shouldShowAlert: shouldShowGuidedAlert(mode),
    logMistakeByCode: ctx?.logMistakeByCode,
    logMistake: ctx?.logMistake,
    markStepDone: ctx?.markStepDone,
    markStepsUpToOrderDone: ctx?.markStepsUpToOrderDone,
    handleSopDeviation,
  };
}
