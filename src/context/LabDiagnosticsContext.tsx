import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getLabPadContentSafe } from '../data/labPadRegistry';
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

  const mode = controlledMode ?? internalMode;
  const labMode: LabMode = toLabMode(mode);

  useEffect(() => {
    setMistakeLog([]);
    setCompletedStepIds([]);
    setHintsUsedCount(0);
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
    ]
  );

  return (
    <LabDiagnosticsContext.Provider value={value}>
      {children}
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
