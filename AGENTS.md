# LabCraft Engineering Guidelines

When creating or updating any interactive lab simulation, follow the permanent cross-app standards in [`docs/LABCRAFT_UX_SPEC.md`](docs/LABCRAFT_UX_SPEC.md).

Key reusable primitives:
- **Top instruction bar:** `src/components/common/LabInstructionBanner.tsx`
- **Continuous hold-to-pour physics:** `src/hooks/useContinuousPour.ts`
- **Training mode coaching kit:** `src/components/common/TrainingCoachKit.tsx`
- **Animated drag/tap/swirl cue:** `src/components/common/GhostDragCue.tsx`
