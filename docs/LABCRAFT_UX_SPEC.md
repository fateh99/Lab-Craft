# LabCraft Gold-Standard Tactile UX Specification

This document defines the non-negotiable engineering and visual standards for every interactive laboratory simulation in **LabCraft**. All new labs and lab overhauls must comply with these rules.

## 1. Zero Button-Based Lab Actions
- Physical bench actions (pouring, dropping, pipetting, clamping, swirling, shaking, inserting, lifting, weighing, reading dials) **must** be performed via direct pointer/touch gestures on realistic SVG apparatus.
- Do **not** add HTML buttons such as "Pour 2.0 mL", "Add Reagent", "Heat Tube", or "Shake" to replace real gestures.
- Use `setPointerCapture`, `svg.getScreenCTM().inverse()` (via `getSvgPoint`), and `touchAction: 'none'` for exact 1:1 pointer tracking across mobile and desktop viewports.

## 2. Top-Pinned Instruction Bar (`LabInstructionBanner`)
- Every tactile lab scene **must** mount `<LabInstructionBanner />` pinned **directly below the scene tabs** (`shrink-0 sticky top-0 z-30 w-full`).
- Never bury the active step instruction at the bottom edge of the mobile viewport.
- Typography: `14.5–15.5px` bold text, scannable in one glance.
- `؟ أرني` / `? Show Me` button: `min-h-[38px] text-[13.5px] font-bold px-3`, strictly rendered in **Training Mode** only and completely hidden in **Exam Mode**.
- Optional live numeric status pills must use isolated LTR rendering (`<span dir="ltr" className="inline-block [unicode-bidi:isolate]">`).

## 3. Continuous Hold-to-Pour Physics (`useContinuousPour`)
- Dispensing liquids from bottles or droppers **must** use continuous `requestAnimationFrame`-driven pouring via `src/hooks/useContinuousPour.ts` — never drop-to-autofill.
- Liquids flow strictly while the vessel/dropper is held over a valid target rim, and stop **immediately** on pointer release, pointer cancel, or drag-away.
- **Training Mode:** displays the target meniscus line (`2.0 mL` / `1.5 mL`), a live `current / target mL` floating gauge above the target rim, and applies a gentle soft clamp at the target volume.
- **Exam Mode:** hides the target line, hides the denominator (`current mL` only), removes clamping and auto-stop so learners can realistically under-fill or over-fill up to vessel capacity. Record quantitative volume deviations in the post-lab autopsy (`ChemPostLabAutopsy`).

## 4. Visual Readability & Mobile Layout (`390×844`)
- Aqueous and colorless samples must remain visibly readable against glass (e.g., pale sky-blue `#BAE6FD` → `#7DD3FC`, `opacity 0.72–0.82`, `#0284C7` `1.5px` meniscus stroke, white specular highlight, and crisp graduation ticks).
- Tighten SVG `viewBox` framing to avoid empty vertical bands on `390×844` mobile screens.
- Enforce `≥ 28–34` SVG units of vertical clearance between tube rack labels, section headers, and tool/bottle bulbs — zero overlapping labels or hitboxes.
- Keep effective rendered SVG label sizes `≥ 12–13.5px` at high contrast (`#0F172A`, bold).
- Anchor `GhostDragCue` hands to bottle shoulders or upper corners so printed bottle labels remain unobstructed.

## 5. Strict Training vs. Exam Mode Parity
- In **Exam Mode**, hide all hints: `GhostDragCue`, `؟ أرني`, `TrainingCoachKit` legends/matrices/feedback, target volume lines, and negative-control preview cards.
- Never allow Exam Mode spoilers in tooltips, headers, or SVG labels.

## 6. Strict RTL / Bidi Isolation
- Set `direction="ltr"` on every lab `<svg>` root element.
- Inside Arabic HTML copy, wrap every Latin token, chemical formula, unit, code, percentage, and sign inside `<LtrToken>` (`<span dir="ltr" className="inline-block [unicode-bidi:isolate]">`).
- Inside Arabic SVG `<text>` elements, wrap every embedded LTR number/unit/formula inside `<tspan direction="ltr" unicodeBidi="isolate">...</tspan>`.

## 7. Honest Reality Bridge Media Attribution
- Reference lab photos are revealed only when image loading succeeds (`status === 'loaded'`).
- While loading or when missing (`404`), collapse empty grey placeholder rectangles completely and display the crisp schematic SVG with a compact subtle caption (`رسم توضيحي • الصورة المرجعية قيد الإضافة`).
- Never display external photo credits beneath an SVG fallback.

## 8. Responsive Orientation & Tablet Support (All 4 Viewport Classes)
- Every LabCraft simulation and overlay **must** render cleanly without clipping, horizontal overflow, or stretched SVG artwork across all four viewport classes:
  - **Phone Portrait:** `390×844` (and compact `360×740`) — zero-scroll vertical stack (`phone-portrait`).
  - **Phone Landscape:** `844×390` / `915×412` (`height <= 560px`) — slim header + 2-pane split or safe landscape scroll (`lab-safe-scroll-landscape`, `phone-landscape`).
  - **Tablet Portrait:** `768×1024` / `820×1180` — spacious centered `max-w-3xl` layout (`tablet-portrait`).
  - **Tablet Landscape:** `1024×768` / `1180×820` / `1366×1024` — balanced RTL-aware 2-column workspace (`tablet-landscape`).
- Use `src/hooks/useViewportLayout.ts` (`classifyViewportLayout` + `orientationVersion`) and `src/components/common/ResponsiveLabShell.tsx` for new/overhauled labs.
- Enable `viewport-fit=cover` in `index.html` and apply `.safe-area-lab` padding for notched devices in portrait and landscape.
- Set `preserveAspectRatio="xMidYMid meet"` on primary bench `<svg>` canvases and avoid brittle phone-only width locks (`max-w-[440px]`).
- Cancel active mid-air pointer drags/pours cleanly whenever `orientationVersion` increments.
- Overlay cues (`DomGhostDragCue`) must observe `ResizeObserver`, `orientationchange`, and `visualViewport.resize` to stay locked onto moved targets after rotation.

