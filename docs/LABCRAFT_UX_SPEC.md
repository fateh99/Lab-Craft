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

## 7. Reality Bridge & Catalog Image Policy (Photorealistic + Mandatory AI Label)
- **Photorealistic Style Standard:** Both **catalog cover cards** and **`RealityBridgeViewer` reference images** MAY use **AI-generated images**, provided they strictly follow a **photorealistic DSLR macro laboratory photography style** (real glass reflections, authentic agar translucency, natural cool laboratory lighting, shallow depth of field).
- **Strict Visual Bans:**
  - **NO** cartoon, anime, flat-vector, cel-shaded, or comic-style illustrations for catalog covers or Reality Bridge photos.
  - **NO** garbled/fake embedded text, labels, watermarks, or brand logos inside generated images. All labels, arrows, and hotspots must be rendered in HTML/SVG overlays.
- **Manifest Contract (`src/data/realityCredits.ts`):** Every Reality Bridge image entry **must** declare `sourceType: 'ai_illustrative' | 'verified_real'` so illustrative AI assets can later be swapped seamlessly for real licensed photos without refactoring UI components.
- **Mandatory Bilingual AI Disclosure (`RealityBridgeViewer`):**
  - When `sourceType === 'ai_illustrative'` and the image loads, display a crisp, compact bilingual badge/caption beneath or at a subtle corner (clean RTL/Bidi, light/dark contrast, safe on `390×844` and landscape):
    - **AR:** `صورة توضيحية مولّدة بالذكاء الاصطناعي`
    - **EN:** `Illustrative AI-generated image`
  - When `sourceType === 'verified_real'` and the image loads, keep full attribution (`sourceName`, `author`, `license`, `sourceUrl`).
  - While loading or when missing (`404`), collapse empty grey placeholder rectangles completely and display the crisp schematic SVG with a compact subtle caption (`رسم توضيحي • الصورة المرجعية قيد الإضافة`). Never display external photo credits beneath an SVG fallback.
- **Strict Exam Mode Gating:** `RealityBridgeViewer` remains **strictly locked/hidden until AFTER submission** whenever `mode === 'exam'`.
- **Clean Catalog Covers:** Keep catalog cover cards uniform (`object-cover`, matching aspect ratio) without bulky text banners over thumbnails; display **one compact note in the catalog footer / about area** clarifying that illustrative covers are AI-generated.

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

---

## 9. Canonical Bench Standards (Golden Reference Labs)

Every **new** or **explicitly upgraded** LabCraft simulation involving weighing, liquid pouring, solid dissolution, magnetic stirring, or `pH` adjustment **must** follow the two permanent golden reference implementations below.

### Standard A — Analytical Weighing (`معيار الوزن المعتمد`)
**Golden Reference:** HPLC Lab (`HplcBalanceScene`) + shared `AnalyticalBalanceKit`

- **Exact Source Files & Exported Names:**
  - `src/components/common/AnalyticalBalanceKit.tsx`
    - `usePowderGrainCanvas(canvasRef, isPouring)` — real-time canvas animation for falling crystalline grains.
    - `AnalyticalBalanceChassis` — sleek draft-shielded balance housing, high-contrast tabular `JetBrains Mono` LCD readout, and physical hardware `TARE` key.
    - `WeighBoatGraphic` — folded weigh boat with growing powder mound (`moundRatio`, `highlightReady`, `compact`).
    - `StainlessSpatulaGraphic` — brushed stainless spatula with optional loaded powder state (`loaded`, `compact`).
  - `src/components/hplc/HplcBalanceScene.tsx`
    - `HplcBalanceScene` — complete interactive weighing scene (`onTare`, `onOpenCap`, `onScoopPowder`, `onPourGrain`, `onClearFoil`, `onTransferFoilToFlask`).
  - `src/engine/hplcBenchEngine.ts`
    - Constants: `ALUMINUM_FOIL_TARE_G`, `SPATULA_SCOOP_MG`, `POUR_GRAIN_STEP_MG`.
    - Pure physics & state helpers: `FirstPersonHplcState`, `createInitialFirstPersonHplcState`, `getFirstPersonBalanceGrams`, `classifyFoilMass`, `scoopPowderWithSpatula`, `pourPowderGrainOntoFoil`, `transferFoilToFlask`.
- **Mandatory UX Contract (mg or g weighing):**
  1. Realistic draft-shielded balance with live `0.0000 g` (or reagent-appropriate precision) LCD readout and a **folded weigh boat / foil** seated on the pan.
  2. Explicit **`TARE`** step using the physical hardware key on the balance chassis; skipping `TARE` **must** carry the boat mass error and be penalized in **Exam Mode** (`SKIPPED_TARE`).
  3. Draggable **stainless spatula** with continuous pouring grains onto the boat (normal + fine dosing increments) and **overshoot scoop-back / clear** support so learners can recover from over-weighing.
  4. Dragging the **filled weigh boat** directly into the destination flask/beaker to transfer the solid.
  5. **Forbidden:** flat HTML buttons such as `"اضغط للوزن"` / `"أضف الملح"` / `"Weigh Sample"`.
- **Reuse Blueprint (Parameterized Future Extraction):**
  - Target mass & tolerance (`targetMassMg`, `toleranceMg`), reagent/sample display name & formula, container tare mass (`tareOffsetG`), spatula scoop/fine-grain steps (`scoopMg`, `fineStepMg`), and destination vessel label.

---

### Standard B — Pouring, Dissolution, Stirring & pH Adjustment (`معيار السكب والإذابة ومعايرة pH`)
**Golden Reference:** Mobile Phase Prep Lab (`MobilePhaseWorkbench`) + `useContinuousPour`

- **Exact Source Files & Exported Names:**
  - `src/components/mobilePhase/MobilePhaseWorkbench.tsx`
    - `MobilePhaseWorkbench` — complete interactive liquid prep, magnetic stirring, and live `pH` adjustment bench.
  - `src/components/mobilePhase/BeakerVortexCanvas.tsx`
    - `BeakerVortexCanvas` — high-DPI 60 FPS borosilicate beaker rendering with rising meniscus, pouring streams, swirl particles, cavitation air bubbles, splash drops, and stir-bar drop bounce.
  - `src/components/mobilePhase/RotaryRpmDial.tsx`
    - `RotaryRpmDial` — tactile physical rotary `RPM` dial (`0–1200 RPM`) with dual-axis pointer drag, mouse wheel, keyboard arrow support, audio ticks, and safe/cavitation arc.
  - `src/engine/mobilePhaseEngine.ts`
    - Types & config: `ReagentKind`, `MobilePhaseState`, `MOBILE_PHASE_TARGETS`, `REAGENT_FLOW_RATE_ML_PER_SEC`.
    - Pure physics & evaluation helpers: `createInitialMobilePhaseState`, `getTotalVolumeMl`, `computeBulkSolutionPh`, `computeLiveProbePh`, `dispenseReagentStep`, `dropStirBarInBeaker`, `setStirrerRpm`, `stepStirrerPhysics`, `setPhProbeDipped`, `computeSolutionColorStops`, `evaluateMobilePhase`.
  - `src/components/bench/MagneticStirrerBeaker.tsx` (**MANDATORY SINGLE SOURCE OF TRUTH**)
    - `MagneticStirrerBeaker` — canonical HTML + high-DPI `<canvas>` dark navy metallic `MAGNETIC STIRRER` chassis, glowing cyan rotary `RPM` dial, dark LCD readout (`RPM`, `التجانس %`, `الحجم (mL)`, optional `°C`), `BORO 3.3` glass beaker with auto-scaled graduations, spinning white PTFE pill stir bar, and **real parabolic conical funnel vortex (`دوامة مخروطية حقيقية`)**.
    - `MagneticStirrerBeakerSvg` — SVG-native twin (`vesselShape: 'beaker' | 'erlenmeyer'`) for interactive 1:1 `svg.getScreenCTM().inverse()` drag-and-drop benches.
    - `computeBeakerTicks(maxVolumeMl)` — auto-scaled graduations for `150`, `250`, `500`, `1000` mL vessels.
  - `src/hooks/useContinuousPour.ts`
    - `useContinuousPour`, `stepContinuousPourVolume` — continuous `requestAnimationFrame` hold-to-pour volume hook with Training soft-clamp vs. Exam unclamped over/under-fill behavior.
- **Mandatory Component Rule & Explicit Bans:**
  1. **MUST IMPORT** `src/components/bench/MagneticStirrerBeaker.tsx` (`MagneticStirrerBeaker` or `MagneticStirrerBeakerSvg`) in **every** current, upgraded, or newly created lab with magnetic liquid stirring, solid dissolution, buffer mixing, or `pH` titration.
  2. **STRICTLY BANNED:** ad-hoc inline `<svg>` magnetic stirrers, flat gray stirrer boxes, HTML `<input type="range">` `RPM` sliders, and flat circular/oval floating swirl streaks.
  3. **Docking Rule:** Optional glass `pH` electrode **must** dock **left-center inside liquid** so it never covers right-side graduation numbers.
- **Mandatory UX Contract (liquids, dissolution, stirring, pH, buffers, titrations):**
  1. Drag-and-hold **tilt-and-pour bottles** with visible liquid stream / falling drops and smoothly rising meniscus driven by continuous hold physics — **never** flat `"اضغط مطولاً للسكب"` HTML buttons.
  2. Draggable **PTFE magnetic stir bar** dropped into the vessel + physical **rotary `RPM` knob** mounted on the magnetic stirrer base — **never** an HTML `<input type="range">` slider.
  3. Draggable **glass `pH` electrode** resting outside on a stand (showing `--.--` out of liquid), dragged into the solution to read live `pH` (with realistic fluctuation/drift if solids are still undissolved or poorly mixed).
  4. Real **acid / base dropper or reagent bottles** with visible drops, smooth buffering physics, and **overshoot rescue** (adding the opposite reagent brings `pH` smoothly back into spec) — **never** flat `"NaOH"` / `"Acid"` step buttons.
- **Reuse Blueprint (Parameterized Future Extraction):**
  - Solvent/diluent label & flow rate (`solventLabel`, `flowRateMlPerSec`), target fill volume (`targetVolumeMl`, `capacityMl`), initial `pH` & target `pH` window (`initialPh`, `targetPhMin`, `targetPhMax`), base/acid reagent labels & buffering strength, and stir speed safe range (`minSafeRpm`, `maxSafeRpm`).

---

### Standard C — LabPad Concentration & Quantitative Calculations (`معيار حساب التراكيز داخل LabPad`)
**Canonical Data & UI Location:** `src/data/labPad/concentrationGuides.ts` rendered inside `UnifiedLabPadModal.tsx` (`LabPad → "النظرية والمعايير"`).

- **Mandatory Rule:** Every **new or upgraded lab** involving solution preparation, weighing to target concentration, dilutions, serial dilutions, titration, calibration curves, `%` release/assay, or microbial counts (`CFU/mL`, `MPN`) **must** include a dedicated bilingual (`AR` / `EN`) subsection inside **`LabPad → "النظرية والمعايير"`** titled:
  - **AR:** `كيفية حساب التراكيز خطوة بخطوة`
  - **EN:** `Concentration Calculations — Step by Step`
- **Required 6 Elements per Entry:**
  1. **Formula(s) used in that lab**, matching its actual variable names and units.
  2. **Brief variable & unit legend** (`g`, `mg`, `µg`, `mL`, `L`, `M`, `N`, `% w/v`, `ppm`, `DF`, `MW`, etc.).
  3. **One short worked numeric example** using **generic textbook values** (3–5 clear steps).
  4. **Unit-conversion & common-error tip** (e.g., forgetting `mL → L`, forgetting `DF`, confusing `% w/v` with `mg/mL`, or skipping moisture/purity correction).
  5. **Exam-Mode Safety:** Worked examples MUST use neutral generic numbers — **never** reveal or mirror the active lab's hidden unknown concentration or exam answer.
  6. **Strict LTR / Bidi Isolation:** Wrap every equation, symbol, number-with-unit, and formula in `dir="ltr"` `[unicode-bidi:isolate]` (or `<ChemText />`) so Arabic RTL never flips operators or units.
- **Mobile Scrollability:** Every guide card must scroll cleanly on `390×844` portrait as well as landscape and tablet viewports (`overflow-x-auto` on equation blocks).

---

### Zero-Regression & Safe Extraction Rule
- **Existing working labs MUST remain untouched** unless a task explicitly asks to migrate that specific lab to Standard A or Standard B.
- **Do NOT mass-refactor** `HplcBalanceScene`, `MobilePhaseWorkbench`, or unrelated lab files while adding a new lab. When building the **next** lab that requires weighing, stirring, or `pH` adjustment, import `AnalyticalBalanceKit` / `useContinuousPour` directly or extract a strictly typed wrapper from the reference modules above while preserving 100% existing behavior in HPLC and Mobile Phase Prep.
