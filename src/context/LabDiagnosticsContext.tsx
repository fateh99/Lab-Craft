import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getLabPadContentSafe } from '../data/labPadRegistry';
import { getLabById, type LabRegistryEntry } from '../data/labRegistry';
import { appendUniqueMistake } from '../engine/labDiagnosticsEngine';
import { createMistakeEntryFromCode } from '../engine/labMistakeCatalog';
import {
  toLabMode,
  toLabRunMode,
  type LabId,
  type LabMistakeEntry,
  type LabMode,
  type LabRunMode,
} from '../types/labDiagnostics';
import type { LocalizedText } from '../types/lab';
import type { CalcContextValue } from '../engine/labCalculator';
import { LabCalculatorDrawer } from '../components/common/LabCalculatorDrawer';

export interface CalculatorOpenOptions {
  contextValues?: CalcContextValue[];
  onApplyResult?: ((formatted: string, numericValue: number) => void) | null;
  applyTargetLabel?: LocalizedText | null;
}

export interface LabDiagnosticsContextValue {
  labId: LabId | null;
  mode: LabRunMode;
  setMode: (mode: LabRunMode) => void;
  /** Standardized dual mode: 'training' (default) | 'exam' */
  labMode: LabMode;
  setLabMode: (mode: LabMode) => void;
  /** Number of optional hints revealed during an Exam Mode run */
  hintsUsedCount: number;
  recordHintUsed: () => void;
  mistakeLog: LabMistakeEntry[];
  logMistake: (entry: LabMistakeEntry) => void;
  logMistakeByCode: (
    code: string,
    overrides?: Partial<Omit<LabMistakeEntry, 'id' | 'code'>>
  ) => void;
  completedStepIds: string[];
  markStepDone: (stepId: string) => void;
  markStepsUpToOrderDone: (order: number) => void;
  activeStepId: string | null;
  resetDiagnostics: () => void;
  /** Central registry entry and derived capability flags */
  labEntry: LabRegistryEntry | null;
  mediaGuideAvailable: boolean;
  hasFullExamPhysics: boolean;
  /** Shared floating scientific lab calculator controls */
  calculatorAvailable: boolean;
  calculatorOpen: boolean;
  openCalculator: (options?: CalculatorOpenOptions) => void;
  closeCalculator: () => void;
  toggleCalculator: (options?: CalculatorOpenOptions) => void;
  setCalculatorContextValues: (values: CalcContextValue[]) => void;
}

const LabDiagnosticsContext =
  createContext<LabDiagnosticsContextValue | null>(null);

export interface LabDiagnosticsProviderProps {
  labId: LabId | null;
  resetKey?: string | number;
  mode?: LabRunMode;
  initialMode?: LabRunMode;
  onModeChange?: (mode: LabRunMode) => void;
  children: React.ReactNode;
}

export function LabDiagnosticsProvider({
  labId,
  resetKey = 0,
  mode: controlledMode,
  initialMode = 'guided',
  onModeChange,
  children,
}: LabDiagnosticsProviderProps) {
  const [internalMode, setInternalMode] = useState<LabRunMode>(initialMode);
  const [mistakeLog, setMistakeLog] = useState<LabMistakeEntry[]>([]);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [hintsUsedCount, setHintsUsedCount] = useState<number>(0);

  // Floating scientific calculator state (preserved across active lab interactions)
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [calcContextValues, setCalcContextValues] = useState<CalcContextValue[]>([]);
  const [calcOverrideValues, setCalcOverrideValues] = useState<CalcContextValue[] | null>(null);
  const [calcApplyFn, setCalcApplyFn] = useState<
    ((formatted: string, numericValue: number) => void) | null
  >(null);
  const [calcApplyLabel, setCalcApplyLabel] = useState<LocalizedText | null>(null);

  const mode = controlledMode ?? internalMode;
  const labMode: LabMode = toLabMode(mode);
  const labEntry = useMemo(() => getLabById(labId) ?? null, [labId]);
  const calculatorAvailable = Boolean(labEntry?.hasCalculator);
  const mediaGuideAvailable = Boolean(labEntry?.hasMediaGuide);
  const hasFullExamPhysics = Boolean(labEntry?.hasFullExamPhysics);

  useEffect(() => {
    setMistakeLog([]);
    setCompletedStepIds([]);
    setHintsUsedCount(0);
    setCalculatorOpen(false);
    setCalcContextValues([]);
    setCalcOverrideValues(null);
    setCalcApplyFn(null);
    setCalcApplyLabel(null);
  }, [labId, resetKey]);

  const setMode = useCallback(
    (nextMode: LabRunMode) => {
      setInternalMode(nextMode);
      onModeChange?.(nextMode);
    },
    [onModeChange]
  );

  const setLabMode = useCallback(
    (nextLabMode: LabMode) => {
      setMode(toLabRunMode(nextLabMode));
    },
    [setMode]
  );

  const recordHintUsed = useCallback(() => {
    setHintsUsedCount((prev) => prev + 1);
  }, []);

  const logMistake = useCallback((entry: LabMistakeEntry) => {
    setMistakeLog((prev) => appendUniqueMistake(prev, entry));
  }, []);

  const logMistakeByCode = useCallback(
    (
      code: string,
      overrides?: Partial<Omit<LabMistakeEntry, 'id' | 'code'>>
    ) => {
      const entry = createMistakeEntryFromCode(code, overrides);
      setMistakeLog((prev) => appendUniqueMistake(prev, entry));
    },
    []
  );

  const markStepDone = useCallback((stepId: string) => {
    if (!stepId) return;
    setCompletedStepIds((prev) =>
      prev.includes(stepId) ? prev : [...prev, stepId]
    );
  }, []);

  const markStepsUpToOrderDone = useCallback(
    (maxOrder: number) => {
      const pad = getLabPadContentSafe(labId);
      if (!pad || maxOrder < 1) return;
      const toMark = pad.missions
        .filter((step) => step.order <= maxOrder)
        .map((step) => step.id);
      if (toMark.length === 0) return;
      setCompletedStepIds((prev) => {
        const merged = new Set(prev);
        let changed = false;
        for (const id of toMark) {
          if (!merged.has(id)) {
            merged.add(id);
            changed = true;
          }
        }
        return changed ? Array.from(merged) : prev;
      });
    },
    [labId]
  );

  const resetDiagnostics = useCallback(() => {
    setMistakeLog([]);
    setCompletedStepIds([]);
    setHintsUsedCount(0);
  }, []);

  const openCalculator = useCallback((options?: CalculatorOpenOptions) => {
    setCalcOverrideValues(options?.contextValues ?? null);
    setCalcApplyFn(() => options?.onApplyResult ?? null);
    setCalcApplyLabel(options?.applyTargetLabel ?? null);
    setCalculatorOpen(true);
  }, []);

  const closeCalculator = useCallback(() => {
    setCalculatorOpen(false);
    setCalcOverrideValues(null);
    setCalcApplyFn(null);
    setCalcApplyLabel(null);
  }, []);

  const toggleCalculator = useCallback((options?: CalculatorOpenOptions) => {
    setCalculatorOpen((prev) => {
      if (prev) {
        setCalcOverrideValues(null);
        setCalcApplyFn(null);
        setCalcApplyLabel(null);
        return false;
      }
      setCalcOverrideValues(options?.contextValues ?? null);
      setCalcApplyFn(() => options?.onApplyResult ?? null);
      setCalcApplyLabel(options?.applyTargetLabel ?? null);
      return true;
    });
  }, []);

  const activeStepId = useMemo(() => {
    const pad = getLabPadContentSafe(labId);
    if (!pad) return null;
    const nextPending = pad.missions.find(
      (step) => !completedStepIds.includes(step.id)
    );
    return nextPending?.id ?? null;
  }, [labId, completedStepIds]);

  const value = useMemo<LabDiagnosticsContextValue>(
    () => ({
      labId,
      mode,
      setMode,
      labMode,
      setLabMode,
      hintsUsedCount,
      recordHintUsed,
      mistakeLog,
      logMistake,
      logMistakeByCode,
      completedStepIds,
      markStepDone,
      markStepsUpToOrderDone,
      activeStepId,
      resetDiagnostics,
      labEntry,
      mediaGuideAvailable,
      hasFullExamPhysics,
      calculatorAvailable,
      calculatorOpen,
      openCalculator,
      closeCalculator,
      toggleCalculator,
      setCalculatorContextValues: setCalcContextValues,
    }),
    [
      labId,
      mode,
      setMode,
      labMode,
      setLabMode,
      hintsUsedCount,
      recordHintUsed,
      mistakeLog,
      logMistake,
      logMistakeByCode,
      completedStepIds,
      markStepDone,
      markStepsUpToOrderDone,
      activeStepId,
      resetDiagnostics,
      labEntry,
      mediaGuideAvailable,
      hasFullExamPhysics,
      calculatorAvailable,
      calculatorOpen,
      openCalculator,
      closeCalculator,
      toggleCalculator,
    ]
  );

  return (
    <LabDiagnosticsContext.Provider value={value}>
      {children}
      {calculatorAvailable && (
        <LabCalculatorDrawer
          open={calculatorOpen}
          onClose={closeCalculator}
          contextValues={calcOverrideValues ?? calcContextValues}
          onApplyResult={calcApplyFn}
          applyTargetLabel={calcApplyLabel}
        />
      )}
    </LabDiagnosticsContext.Provider>
  );
}

export function useLabDiagnostics(): LabDiagnosticsContextValue {
  const ctx = useContext(LabDiagnosticsContext);
  if (!ctx) {
    throw new Error(
      'useLabDiagnostics must be used inside a LabDiagnosticsProvider'
    );
  }
  return ctx;
}

export function useLabDiagnosticsOptional(): LabDiagnosticsContextValue | null {
  return useContext(LabDiagnosticsContext);
}
