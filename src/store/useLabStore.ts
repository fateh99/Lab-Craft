import { create } from 'zustand';
import confetti from 'canvas-confetti';
import { soundEngine } from '../utils/soundEngine';
import {
  readMutedPreference,
  setNarrationMuted,
} from '../utils/voiceNarrator';

export type LabPadTab = 'overview' | 'mission' | 'theory' | 'quiz';

export interface BenchActionEntry {
  id: string;
  timestamp: number;
  label?: string;
}

interface LabStoreState {
  activeMissionId: string | null;
  completedStepIds: string[];
  actionHistory: BenchActionEntry[];
  progressPct: number;
  liveScore: number;
  labPadOpen: boolean;
  labPadTab: LabPadTab;
  quizAnswers: Record<string, number>;
  quizBonusPoints: number;
  confettiTriggered: boolean;
  muted: boolean;

  initSession: (missionId: string) => void;
  syncFromWorkbench: (payload: {
    completedStepIds: string[];
    progressPct: number;
    liveScore: number;
  }) => void;
  recordBenchAction: (actionId: string, label?: string) => void;
  undoLastAction: () => string | null;
  toggleLabPad: () => void;
  setLabPadOpen: (open: boolean) => void;
  setLabPadTab: (tab: LabPadTab) => void;
  answerQuizQuestion: (
    questionId: string,
    optionIndex: number,
    isCorrect: boolean
  ) => void;
  markConfettiTriggered: () => void;
  setMuted: (muted: boolean) => void;
}

function fireSubtleConfettiBurst(): void {
  if (typeof window === 'undefined') return;
  try {
    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;
    confetti({
      particleCount: 64,
      spread: 62,
      origin: { y: 0.66 },
      colors: ['#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6'],
    });
  } catch {
    // Graceful no-op in non-DOM / headless test environments
  }
}

const INITIAL_MUTED = readMutedPreference();
soundEngine.setMuted(INITIAL_MUTED);

export const useLabStore = create<LabStoreState>((set, get) => ({
  activeMissionId: null,
  completedStepIds: [],
  actionHistory: [],
  progressPct: 0,
  liveScore: 0,
  labPadOpen: false,
  labPadTab: 'mission',
  quizAnswers: {},
  quizBonusPoints: 0,
  confettiTriggered: false,
  muted: INITIAL_MUTED,

  initSession: (missionId) =>
    set({
      activeMissionId: missionId,
      completedStepIds: [],
      actionHistory: [],
      progressPct: 0,
      liveScore: 0,
      labPadOpen: false,
      labPadTab: 'mission',
      quizAnswers: {},
      quizBonusPoints: 0,
      confettiTriggered: false,
    }),

  syncFromWorkbench: ({ completedStepIds, progressPct, liveScore }) => {
    const prev = get();
    const sameSteps =
      prev.completedStepIds.length === completedStepIds.length &&
      prev.completedStepIds.every((id, idx) => id === completedStepIds[idx]);

    const newlyReachedFull = progressPct === 100 && !prev.confettiTriggered;

    if (
      sameSteps &&
      prev.progressPct === progressPct &&
      prev.liveScore === liveScore &&
      !newlyReachedFull
    ) {
      return;
    }

    // Track newly completed step IDs in actionHistory for undo support
    const prevSet = new Set(prev.completedStepIds);
    const addedEntries: BenchActionEntry[] = completedStepIds
      .filter((id) => !prevSet.has(id))
      .map((id) => ({ id, timestamp: Date.now() }));

    const nextHistory =
      addedEntries.length > 0
        ? [...prev.actionHistory, ...addedEntries]
        : prev.actionHistory.filter((e) => completedStepIds.includes(e.id));

    set({
      completedStepIds,
      actionHistory: nextHistory,
      progressPct,
      liveScore,
      confettiTriggered: newlyReachedFull ? true : prev.confettiTriggered,
    });

    if (newlyReachedFull) {
      fireSubtleConfettiBurst();
    }
  },

  recordBenchAction: (actionId, label) =>
    set((state) => {
      const nextCompleted = state.completedStepIds.includes(actionId)
        ? state.completedStepIds
        : [...state.completedStepIds, actionId];
      return {
        completedStepIds: nextCompleted,
        actionHistory: [
          ...state.actionHistory,
          { id: actionId, timestamp: Date.now(), label },
        ],
      };
    }),

  undoLastAction: () => {
    const state = get();
    if (state.actionHistory.length === 0) return null;
    const lastEntry = state.actionHistory[state.actionHistory.length - 1];
    const remainingHistory = state.actionHistory.slice(0, -1);
    const stillPresent = remainingHistory.some((e) => e.id === lastEntry.id);
    const nextCompleted = stillPresent
      ? state.completedStepIds
      : state.completedStepIds.filter((id) => id !== lastEntry.id);

    set({
      actionHistory: remainingHistory,
      completedStepIds: nextCompleted,
    });
    return lastEntry.id;
  },

  toggleLabPad: () => set((state) => ({ labPadOpen: !state.labPadOpen })),
  setLabPadOpen: (open) => set({ labPadOpen: open }),
  setLabPadTab: (tab) => set({ labPadTab: tab }),

  answerQuizQuestion: (questionId, optionIndex, isCorrect) =>
    set((state) => {
      if (state.quizAnswers[questionId] !== undefined) return state;
      return {
        quizAnswers: {
          ...state.quizAnswers,
          [questionId]: optionIndex,
        },
        quizBonusPoints: state.quizBonusPoints + (isCorrect ? 5 : 0),
      };
    }),

  markConfettiTriggered: () => set({ confettiTriggered: true }),

  setMuted: (muted) => {
    soundEngine.setMuted(muted);
    setNarrationMuted(muted);
    set({ muted });
  },
}));
