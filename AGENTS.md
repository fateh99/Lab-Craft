# LabCraft Engineering Guidelines

When creating or updating any interactive lab simulation, follow the permanent cross-app standards in [`docs/LABCRAFT_UX_SPEC.md`](docs/LABCRAFT_UX_SPEC.md).

Key reusable primitives:
- **Top instruction bar:** `src/components/common/LabInstructionBanner.tsx`
- **Continuous hold-to-pour physics:** `src/hooks/useContinuousPour.ts`
- **Training mode coaching kit:** `src/components/common/TrainingCoachKit.tsx`
- **Animated drag/tap/swirl cue:** `src/components/common/GhostDragCue.tsx`
- **Mandatory Magnetic Stirrer + Beaker + Conical Vortex:** `src/components/bench/MagneticStirrerBeaker.tsx` (`MagneticStirrerBeaker` & `MagneticStirrerBeakerSvg`)

## Non-Negotiable Magnetic Stirrer Rule
- **Every** current, upgraded, or newly created lab with magnetic liquid stirring, solid dissolution, buffer mixing, or `pH` titration **MUST import `src/components/bench/MagneticStirrerBeaker.tsx`**.
- **Explicit Ban:** Never draw ad-hoc inline `<svg>` magnetic stirrers, flat gray stirrer boxes, HTML `<input type="range">` RPM sliders, or flat circular/oval floating swirl streaks in any lab file.
- Keep Standard A (HPLC Weighing), `LabPad` concentration guides, strict RTL/Bidi isolation (`dir="ltr"` + `[unicode-bidi:isolate]`), Exam Mode neutrality, and photorealistic AI-labeled imagery intact.

