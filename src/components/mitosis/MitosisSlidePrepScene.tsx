import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Hand,
  Layers,
  Microscope,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {
  MITOSIS_SPECIMENS,
  MitosisSpecimenId,
  getMitosisSpecimen,
} from '../../data/mitosisSpecimens';
import {
  MitosisSlidePrepState,
  classifyRootCutPosition,
  classifySquashPressure,
  isMitosisSlideReadyForMicroscope,
} from '../../engine/mitosisEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';

type DragToolId =
  | 'scalpel'
  | 'blastula-section'
  | 'hcl'
  | 'water'
  | 'stain'
  | 'coverslip';

interface DragState {
  tool: DragToolId;
  x: number;
  y: number;
  startY: number;
  startTime: number;
}

export interface MitosisSlidePrepSceneProps {
  prep: MitosisSlidePrepState;
  onSelectSpecimen: (specimenId: MitosisSpecimenId) => void;
  onUpdatePrep: (
    updater: (prev: MitosisSlidePrepState) => MitosisSlidePrepState
  ) => void;
  onProceedToMicroscope: () => void;
}

export function MitosisSlidePrepScene({
  prep,
  onSelectSpecimen,
  onUpdatePrep,
  onProceedToMicroscope,
}: MitosisSlidePrepSceneProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const spec = getMitosisSpecimen(prep.specimenId);
  const isPlant = spec.kind === 'plant';
  const slideReady = isMitosisSlideReadyForMicroscope(prep);

  const rootZoneRef = useRef<HTMLDivElement | null>(null);
  const slideZoneRef = useRef<HTMLDivElement | null>(null);

  const [drag, setDrag] = useState<DragState | null>(null);
  const [hoverTarget, setHoverTarget] = useState<'root' | 'slide' | null>(null);
  const [hoverCutMm, setHoverCutMm] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    tone: 'ok' | 'warn' | 'info';
    message: { ar: string; en: string };
  } | null>(null);

  // Thumb press-and-hold squash physics
  const [squashing, setSquashing] = useState(false);
  const squashRafRef = useRef<number | null>(null);
  const squashLastTsRef = useRef<number>(0);

  const showFeedback = useCallback(
    (tone: 'ok' | 'warn' | 'info', ar: string, en: string) => {
      setToast({ tone, message: { ar, en } });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Press-and-hold thumb squash loop
  useEffect(() => {
    if (!squashing) {
      if (squashRafRef.current !== null) {
        cancelAnimationFrame(squashRafRef.current);
        squashRafRef.current = null;
      }
      return;
    }
    squashLastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(80, now - squashLastTsRef.current);
      squashLastTsRef.current = now;
      onUpdatePrep((prev) => {
        const nextPct = Math.min(100, prev.squashPressurePct + dt * 0.048);
        return {
          ...prev,
          squashPressurePct: Number(nextPct.toFixed(1)),
          squashQuality: classifySquashPressure(nextPct),
        };
      });
      squashRafRef.current = requestAnimationFrame(tick);
    };
    squashRafRef.current = requestAnimationFrame(tick);
    return () => {
      if (squashRafRef.current !== null) {
        cancelAnimationFrame(squashRafRef.current);
        squashRafRef.current = null;
      }
    };
  }, [squashing, onUpdatePrep]);

  const pointInRect = (x: number, y: number, rect: DOMRect | undefined) => {
    if (!rect) return false;
    return (
      x >= rect.left - 18 &&
      x <= rect.right + 18 &&
      y >= rect.top - 18 &&
      y <= rect.bottom + 18
    );
  };

  // Global drag listeners for hands-on tool manipulation
  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      e.preventDefault();
      setDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));

      const rootRect = rootZoneRef.current?.getBoundingClientRect();
      const slideRect = slideZoneRef.current?.getBoundingClientRect();

      if (drag.tool === 'scalpel' && pointInRect(e.clientX, e.clientY, rootRect) && rootRect) {
        setHoverTarget('root');
        // Left edge of root tip is 0 mm (cap), right edge is 5.5 mm
        const ratio = Math.max(
          0,
          Math.min(1, (e.clientX - rootRect.left) / Math.max(1, rootRect.width))
        );
        const mm = Number((0.4 + ratio * 5.0).toFixed(1));
        setHoverCutMm(mm);
      } else if (pointInRect(e.clientX, e.clientY, slideRect)) {
        setHoverTarget('slide');
        setHoverCutMm(null);
      } else {
        setHoverTarget(null);
        setHoverCutMm(null);
      }
    };

    const handleUp = (e: PointerEvent) => {
      const rootRect = rootZoneRef.current?.getBoundingClientRect();
      const slideRect = slideZoneRef.current?.getBoundingClientRect();

      if (drag.tool === 'scalpel' && pointInRect(e.clientX, e.clientY, rootRect) && rootRect) {
        const ratio = Math.max(
          0,
          Math.min(1, (e.clientX - rootRect.left) / Math.max(1, rootRect.width))
        );
        const cutMm = Number((0.4 + ratio * 5.0).toFixed(1));
        const cutZone = classifyRootCutPosition(cutMm);
        labAudio.playClick();
        onUpdatePrep((prev) => ({
          ...prev,
          cutMm,
          cutZone,
        }));
        if (cutZone === 'apical-meristem') {
          showFeedback(
            'ok',
            `تم قطع القمة النامية بدقة (${cutMm} مم) ونقلها إلى الشريحة الزجاجية!`,
            `Apical meristem cleanly sliced (${cutMm} mm) and transferred to slide!`
          );
        } else {
          showFeedback(
            'warn',
            `تم القطع عند ${cutMm} مم (منطقة الاستطالة) — عدد الخلايا المنقسمة هنا أقل!`,
            `Cut at ${cutMm} mm (Elongation Zone) — fewer actively dividing cells here!`
          );
        }
      } else if (pointInRect(e.clientX, e.clientY, slideRect)) {
        if (drag.tool === 'blastula-section') {
          labAudio.playClick();
          onUpdatePrep((prev) => ({ ...prev, sectionMounted: true }));
          showFeedback(
            'ok',
            'تم تثبيت مقطع أريمة سمك الوايت فيش على الشريحة الزجاجية.',
            'Fixed Whitefish Blastula paraffin section mounted on glass slide.'
          );
        } else if (drag.tool === 'hcl') {
          if (prep.cutZone === 'none') {
            showFeedback(
              'warn',
              'اقطع القمة النامية بالمشرط أولاً لتوضع على الشريحة.',
              'Slice the root tip with the scalpel onto the slide first.'
            );
          } else {
            labAudio.playClick();
            onUpdatePrep((prev) => ({ ...prev, hclApplied: true }));
            showFeedback(
              'ok',
              'تم تطبيق حمض 1M HCl (60 °C) لتفكيك الصفيحة الوسطى بين الخلايا.',
              '1M HCl (60 °C) applied — pectin middle lamellae hydrolyzed.'
            );
          }
        } else if (drag.tool === 'water') {
          if (isPlant ? prep.cutZone === 'none' : !prep.sectionMounted) {
            showFeedback(
              'warn',
              'ثبّت العينة على الشريحة أولاً قبل الشطف.',
              'Place the specimen onto the glass slide before rinsing.'
            );
          } else {
            labAudio.playClick();
            onUpdatePrep((prev) => ({ ...prev, rinsed: true }));
            showFeedback(
              'ok',
              'تم شطف العينة برفق بالماء المقطّر.',
              'Specimen gently rinsed with distilled water.'
            );
          }
        } else if (drag.tool === 'stain') {
          if (isPlant ? prep.cutZone === 'none' : !prep.sectionMounted) {
            showFeedback(
              'warn',
              'ثبّت العينة على الشريحة أولاً قبل الصبغ.',
              'Place the specimen onto the glass slide before staining.'
            );
          } else {
            labAudio.playClick();
            onUpdatePrep((prev) => ({ ...prev, stainApplied: true }));
            showFeedback(
              'ok',
              `تم تطبيق ${spec.stainName.ar} لتوضيح الكروموسومات.`,
              `${spec.stainName.en} applied for chromosome contrast.`
            );
          }
        } else if (drag.tool === 'coverslip') {
          if (isPlant ? prep.cutZone === 'none' : !prep.sectionMounted) {
            showFeedback(
              'warn',
              'ضع العينة على الشريحة أولاً قبل إنزال غطاء الشريحة.',
              'Mount the specimen on the slide before lowering the coverslip.'
            );
          } else {
            // Smooth controlled drop (>= 220ms) represents careful 45° lowering; abrupt drop traps air bubbles
            const elapsed = performance.now() - drag.startTime;
            const angleOk = elapsed >= 220;
            labAudio.playClick();
            onUpdatePrep((prev) => ({
              ...prev,
              coverslipPlaced: true,
              coverslipAngleOk: angleOk,
            }));
            if (angleOk) {
              showFeedback(
                'ok',
                isPlant
                  ? 'تم إنزال غطاء الشريحة بزاوية 45° — اضغط مع الاستمرار بالإبهام لسحق العينة في طبقة أحادية.'
                  : 'تم إنزال غطاء الشريحة بزاوية 45° بدون فقاعات هواء — الشريحة جاهزة للمجهر!',
                isPlant
                  ? 'Coverslip lowered cleanly at 45° — press & hold to thumb-squash into a monolayer.'
                  : 'Coverslip lowered cleanly at 45° with zero air bubbles — ready for 3D microscope!'
              );
            } else {
              showFeedback(
                'warn',
                'تم إسقاط الغطاء بسرعة وبشكل مسطّح — انحبست فقاعات هواء تحت الشريحة!',
                'Coverslip dropped flat too quickly — refractive air bubbles trapped underneath!'
              );
            }
          }
        }
      }

      setDrag(null);
      setHoverTarget(null);
      setHoverCutMm(null);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [drag, isPlant, onUpdatePrep, prep.cutZone, prep.sectionMounted, showFeedback, spec.stainName]);

  const startDrag = (tool: DragToolId, e: React.PointerEvent) => {
    e.preventDefault();
    labAudio.playClick();
    setDrag({
      tool,
      x: e.clientX,
      y: e.clientY,
      startY: e.clientY,
      startTime: performance.now(),
    });
  };

  const stopSquash = useCallback(() => {
    if (!squashing) return;
    setSquashing(false);
    const q = classifySquashPressure(prep.squashPressurePct);
    if (q === 'optimal') {
      showFeedback(
        'ok',
        'طبقة أحادية مثالية (Optimal Monolayer)! يمكنك الآن نقل الشريحة إلى المجهر الضوئي 3D.',
        'Optimal Monolayer achieved! Ready to transfer slide to the 3D Optical Microscope.'
      );
    } else if (q === 'crushed') {
      showFeedback(
        'warn',
        'ضغط مفرط! تهشّمت بعض الجدران الخلوية — ستلاحظ ذلك تحت المجهر.',
        'Crushed! Excessive thumb pressure ruptured cells — observable under the microscope.'
      );
    } else {
      showFeedback(
        'info',
        'الضغط ما زال خفيفاً — اضغط مع الاستمرار حتى يصل المؤشر للمنطقة الخضراء المثلى.',
        'Under-squashed — press and hold until the gauge enters the Optimal Monolayer green zone.'
      );
    }
  }, [prep.squashPressurePct, showFeedback, squashing]);

  const NextArrow = isAr ? ArrowLeft : ArrowRight;

  // Determine current gentle hands-on guidance hint (non-interactive)
  const guidanceText = (() => {
    if (isPlant) {
      if (prep.cutZone === 'none') {
        return isAr
          ? 'اسحب المشرط فوق قمة الجذر عند العلامة 1–2 مم لعزل الميريستيم القمي'
          : 'Drag the Scalpel across the root tip at 1–2 mm to isolate the Apical Meristem';
      }
      if (!prep.hclApplied) {
        return isAr
          ? 'اسحب قطّارة حمض 1M HCl (60 °C) فوق الشريحة لتفكيك الجدران، ثم اشطف بالماء المقطّر'
          : 'Drag 1M HCl (60 °C) dropper onto the slide to hydrolyze tissue, then rinse with H₂O';
      }
      if (!prep.rinsed) {
        return isAr
          ? 'اسحب قطّارة الماء المقطّر فوق الشريحة لشطف بقايا الحمض'
          : 'Drag Distilled Water dropper onto the slide to rinse excess HCl';
      }
      if (!prep.stainApplied) {
        return isAr
          ? `اسحب قطّارة ${spec.stainName.ar} فوق الشريحة لصبغ الكروموسومات`
          : `Drag ${spec.stainName.en} dropper onto the slide to stain chromosomes`;
      }
      if (!prep.coverslipPlaced) {
        return isAr
          ? 'اسحب غطاء الشريحة ببطء (زاوية 45°) وأفلته فوق العينة'
          : 'Slowly drag the 45° Coverslip and lower it gently over the root tip';
      }
      if (prep.squashQuality === 'none' || prep.squashQuality === 'under') {
        return isAr
          ? 'اضغط مع الاستمرار بالإبهام مباشرة فوق غطاء الشريحة حتى تصل لمنطقة الطبقة الأحادية المثلى'
          : 'Press and hold directly on the coverslip until the gauge hits Optimal Monolayer';
      }
      return isAr
        ? 'الشريحة جاهزة! انقلها الآن إلى المجهر الضوئي ثلاثي الأبعاد لرصد الأطوار'
        : 'Slide ready! Transfer to the 3D Optical Microscope to inspect & tag mitosis phases';
    } else {
      if (!prep.sectionMounted) {
        return isAr
          ? 'اسحب مقطع أريمة سمك الوايت فيش المثبّت إلى منتصف الشريحة الزجاجية'
          : 'Drag the fixed Whitefish Blastula section onto the center of the glass slide';
      }
      if (!prep.stainApplied) {
        return isAr
          ? 'اسحب قطّارة صبغة H&E فوق الشريحة لصبغ الكروموسومات والمريكزات'
          : 'Drag the H&E Stain dropper onto the blastula section on the slide';
      }
      if (!prep.rinsed) {
        return isAr
          ? 'اسحب قطّارة الماء المقطّر فوق الشريحة لشطف فائض الصبغة'
          : 'Drag Distilled Water onto the slide to rinse excess stain';
      }
      if (!prep.coverslipPlaced) {
        return isAr
          ? 'اسحب غطاء الشريحة ببطء بزاوية 45° لتجنب فقاعات الهواء'
          : 'Slowly drag the 45° Coverslip onto the slide to avoid air bubbles';
      }
      return isAr
        ? 'شريحة الأريمة جاهزة! انتقل إلى المجهر الضوئي 3D لرصد المريكزات وأخدود الانقسام'
        : 'Blastula slide mounted! Proceed to the 3D Microscope to observe asters & cleavage furrows';
    }
  })();

  const squashZoneLabel =
    prep.squashQuality === 'optimal'
      ? isAr
        ? 'طبقة أحادية مثالية ✓'
        : 'Optimal Monolayer ✓'
      : prep.squashQuality === 'crushed'
        ? isAr
          ? 'مهشّمة! ضغط مفرط'
          : 'Crushed! Over-pressed'
        : prep.squashQuality === 'under'
          ? isAr
            ? 'سحق خفيف'
            : 'Under-squashed'
          : isAr
            ? 'اضغط مع الاستمرار'
            : 'Press & Hold';

  return (
    <div
      data-testid="mitosis-slide-prep-scene"
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden select-none touch-none"
    >
      {/* Top Specimen Selector Bar */}
      <div className="shrink-0 px-2.5 sm:px-5 pt-2 pb-1.5 flex items-center justify-center">
        <div
          role="tablist"
          data-tour="mitosis-specimen-bar"
          aria-label={isAr ? 'اختيار العينة البيولوجية' : 'Select Biological Specimen'}
          className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-2xl bg-white/90 border-2 border-slate-200 border-b-4 shadow-xs max-w-full"
        >
          {MITOSIS_SPECIMENS.map((item) => {
            const active = item.id === prep.specimenId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mitosis-specimen-${item.id}`}
                onClick={() => {
                  labAudio.playClick();
                  onSelectSpecimen(item.id);
                }}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                  style={{ backgroundColor: item.stainColorHex }}
                  aria-hidden="true"
                />
                <span className="sm:hidden">
                  {item.id === 'onion-root'
                    ? isAr
                      ? 'جذر البصل'
                      : 'Onion Root'
                    : item.id === 'whitefish-blastula'
                      ? isAr
                        ? 'أريمة الوايت فيش'
                        : 'Whitefish'
                      : isAr
                        ? 'جذر الفول'
                        : 'Broad Bean'}
                </span>
                <span className="hidden sm:inline">
                  {isAr ? item.name.ar : item.name.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactile Guidance Banner */}
      <div className="shrink-0 px-3 flex justify-center">
        <div className="px-3 py-1 rounded-xl bg-amber-50/95 border border-amber-200/90 text-amber-950 text-[11px] sm:text-xs font-bold text-center max-w-2xl">
          {guidanceText}
        </div>
      </div>

      {/* Floating Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`pointer-events-none absolute top-[94px] sm:top-[84px] left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl border-2 text-xs font-extrabold shadow-lg max-w-[92vw] text-center ${
            toast.tone === 'ok'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : toast.tone === 'warn'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-sky-50 border-sky-300 text-sky-900'
          }`}
        >
          {toast.message[lang]}
        </div>
      )}

      {/* Center Hero Tactile Bench Stage */}
      <div className="flex-1 min-h-0 px-3 sm:px-6 py-2 flex flex-col items-center justify-center gap-3 sm:gap-4 overflow-hidden">
        {/* Plant Root Tip Slicing Station (Only for Plant Specimens) */}
        {isPlant && (
          <div
            ref={rootZoneRef}
            data-testid="mitosis-root-cut-zone"
            className={`relative w-full max-w-lg rounded-2xl bg-[#FFFDF9] border-2 border-b-4 px-4 py-3 transition-all ${
              hoverTarget === 'root'
                ? 'border-sky-500 bg-sky-50/40 scale-[1.01]'
                : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-600 mb-2">
              <span>
                {isAr
                  ? `جذر ${spec.scientificName} — اسحب المشرط للقطع عند 1–2 مم`
                  : `${spec.scientificName} Root — Drag Scalpel to slice at 1–2 mm`}
              </span>
              <span className="font-lab-mono text-sky-700">
                {prep.cutMm !== null
                  ? `${prep.cutMm} mm`
                  : hoverCutMm !== null
                    ? `${hoverCutMm} mm`
                    : '0–5 mm'}
              </span>
            </div>

            {/* Root SVG + Millimeter Ruler */}
            <div className="relative h-14 sm:h-16 flex items-center" dir="ltr">
              {/* Highlighted 1-2 mm Apical Meristem Target Band */}
              <div
                className="absolute top-0 bottom-4 rounded-lg bg-emerald-100/75 border border-dashed border-emerald-500/80 pointer-events-none"
                style={{ left: '12%', width: '24%' }}
              >
                <span className="absolute -top-2 left-1 text-[9px] font-extrabold text-emerald-800 bg-emerald-50 px-1 rounded">
                  1–2 mm
                </span>
              </div>

              {/* Botanical Root Tip Illustration */}
              <svg
                viewBox="0 0 400 56"
                className="w-full h-11 relative z-10 overflow-visible"
                aria-hidden="true"
              >
                {/* Root cap & meristem tip on left, elongation zone extending right */}
                <path
                  d="M 18 28 C 18 14, 48 10, 96 11 L 386 15 L 386 41 L 96 45 C 48 46, 18 42, 18 28 Z"
                  fill={prep.specimenId === 'vicia-faba' ? '#e7d2b5' : '#f3e5c7'}
                  stroke="#9a7b52"
                  strokeWidth="2"
                />
                {/* Root cap tip shading */}
                <path
                  d="M 18 28 C 18 16, 38 12, 54 12 L 54 44 C 38 44, 18 40, 18 28 Z"
                  fill="#d8b98a"
                  opacity="0.7"
                />
                {/* Fine cellular striations */}
                <line x1="70" y1="20" x2="372" y2="21" stroke="#b8986b" strokeWidth="1" strokeDasharray="6 6" opacity="0.55" />
                <line x1="70" y1="35" x2="372" y2="34" stroke="#b8986b" strokeWidth="1" strokeDasharray="6 6" opacity="0.55" />

                {/* Active or Completed Cut Line */}
                {(hoverCutMm !== null || prep.cutMm !== null) && (() => {
                  const mmVal = hoverCutMm ?? prep.cutMm ?? 1.5;
                  const pct = Math.max(4, Math.min(96, ((mmVal - 0.4) / 5.0) * 100));
                  const cx = (pct / 100) * 400;
                  const isGood = classifyRootCutPosition(mmVal) === 'apical-meristem';
                  return (
                    <g>
                      <line
                        x1={cx}
                        y1={2}
                        x2={cx}
                        y2={54}
                        stroke={isGood ? '#059669' : '#e11d48'}
                        strokeWidth="3"
                        strokeDasharray={hoverCutMm !== null ? '4 3' : undefined}
                      />
                      <circle cx={cx} cy={28} r="4" fill={isGood ? '#059669' : '#e11d48'} />
                    </g>
                  );
                })()}
              </svg>

              {/* Ruler ticks */}
              <div className="absolute bottom-0 inset-x-0 flex justify-between text-[9px] font-lab-mono font-bold text-slate-400 px-2">
                <span>0 mm</span>
                <span className="text-emerald-700 font-extrabold">1 mm</span>
                <span className="text-emerald-700 font-extrabold">2 mm</span>
                <span>3 mm</span>
                <span>4 mm</span>
                <span>5 mm</span>
              </div>
            </div>
          </div>
        )}

        {/* Glass Microscope Slide Hero Target */}
        <div
          ref={slideZoneRef}
          data-testid="mitosis-glass-slide"
          data-tour="mitosis-stage"
          onPointerDown={(e) => {
            // Press-and-hold directly on the glass slide once coverslip is mounted (Plant Squash)
            if (isPlant && prep.coverslipPlaced && !drag) {
              e.preventDefault();
              labAudio.playClick();
              setSquashing(true);
            }
          }}
          onPointerUp={stopSquash}
          onPointerLeave={stopSquash}
          onPointerCancel={stopSquash}
          className={`relative w-full max-w-lg h-36 sm:h-44 rounded-2xl border-2 transition-all flex items-center justify-center overflow-hidden ${
            hoverTarget === 'slide'
              ? 'border-sky-500 ring-4 ring-sky-200/70 bg-sky-50/70'
              : 'border-slate-300/90 bg-gradient-to-br from-white via-sky-50/40 to-slate-100/80 shadow-md'
          } ${isPlant && prep.coverslipPlaced ? 'cursor-pointer' : ''}`}
        >
          {/* Frosted Glass Label End */}
          <div className="absolute inset-y-2 start-2 w-12 sm:w-14 rounded-lg bg-slate-200/65 border border-slate-300/80 flex flex-col items-center justify-center px-1 text-center pointer-events-none">
            <span className="text-[9px] font-lab-mono font-extrabold text-slate-600 leading-tight">
              {spec.kind === 'plant' ? 'ROOT' : 'H&E'}
            </span>
            <span className="text-[8px] font-bold text-slate-500 mt-0.5 truncate max-w-full">
              {spec.kind === 'plant' ? spec.chromosomeCountLabel : 'Blastula'}
            </span>
          </div>

          {/* Center Specimen Visual on Glass Slide */}
          <div className="relative flex items-center justify-center">
            {/* Liquid Drop (HCl / Rinse / Stain) */}
            {(prep.hclApplied || prep.rinsed || prep.stainApplied) && (
              <div
                className="absolute w-24 h-24 sm:w-28 sm:h-28 rounded-full transition-all duration-300 pointer-events-none"
                style={{
                  background: prep.stainApplied
                    ? `radial-gradient(circle, ${spec.stainColorHex}55 0%, ${spec.stainColorHex}22 65%, transparent 100%)`
                    : 'radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(56,189,248,0.08) 70%, transparent 100%)',
                }}
              />
            )}

            {/* Specimen Tissue Visual */}
            {(isPlant ? prep.cutZone !== 'none' : prep.sectionMounted) ? (
              <div
                className="relative z-10 transition-all duration-300 flex items-center justify-center"
                style={{
                  transform:
                    isPlant && prep.squashPressurePct > 10
                      ? `scale(${1 + prep.squashPressurePct * 0.0085}, ${1 + prep.squashPressurePct * 0.0045})`
                      : undefined,
                }}
              >
                {isPlant ? (
                  <div
                    className="w-12 h-5 rounded-full border-2 shadow-xs transition-colors"
                    style={{
                      backgroundColor: prep.stainApplied
                        ? spec.stainColorHex
                        : prep.hclApplied
                          ? '#f5d0a9'
                          : '#e6cfa3',
                      borderColor: prep.stainApplied ? '#4c0519' : '#9a7b52',
                      opacity: prep.squashQuality === 'crushed' ? 0.6 : 0.92,
                    }}
                  />
                ) : (
                  <div
                    className="w-14 h-14 rounded-full border-2 border-dashed flex items-center justify-center transition-colors"
                    style={{
                      backgroundColor: prep.stainApplied
                        ? `${spec.stainColorHex}44`
                        : 'rgba(226,232,240,0.65)',
                      borderColor: prep.stainApplied
                        ? spec.stainColorHex
                        : '#94a3b8',
                    }}
                  >
                    <div className="grid grid-cols-2 gap-1">
                      {[0, 1, 2, 3].map((k) => (
                        <span
                          key={k}
                          className="w-3.5 h-3.5 rounded-full border"
                          style={{
                            backgroundColor: prep.stainApplied
                              ? '#c084fc'
                              : '#e2e8f0',
                            borderColor: prep.stainApplied
                              ? '#581c87'
                              : '#94a3b8',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs font-bold text-slate-400 text-center px-4 pointer-events-none">
                {isPlant
                  ? isAr
                    ? 'شريحة زجاجية نظيفة — اقطع القمة النامية بالمشرط'
                    : 'Clean Glass Slide — Slice root tip with Scalpel'
                  : isAr
                    ? 'شريحة زجاجية نظيفة — اسحب مقطع الأريمة هنا'
                    : 'Clean Glass Slide — Drag Blastula Section here'}
              </div>
            )}

            {/* 45° Coverslip Square */}
            {prep.coverslipPlaced && (
              <div
                className={`absolute w-24 h-24 sm:w-28 sm:h-28 rounded-md border-2 border-sky-300/90 bg-sky-100/20 shadow-inner pointer-events-none transition-transform ${
                  squashing ? 'scale-95 border-emerald-500' : ''
                }`}
              >
                {!prep.coverslipAngleOk && (
                  <>
                    <span className="absolute top-3 start-4 w-3 h-3 rounded-full border-2 border-slate-700/70 bg-white/70" />
                    <span className="absolute bottom-4 end-3 w-4 h-4 rounded-full border-2 border-slate-700/70 bg-white/70" />
                  </>
                )}
              </div>
            )}
          </div>

          {/* Live Status Pills on Slide Top-Right (Compact non-interactive state readouts) */}
          <div className="absolute top-2 end-2 flex flex-wrap gap-1 justify-end max-w-[65%] pointer-events-none">
            {isPlant && prep.hclApplied && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                1M HCl
              </span>
            )}
            {prep.rinsed && (
              <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-900 text-[10px] font-extrabold">
                H₂O
              </span>
            )}
            {prep.stainApplied && (
              <span
                className="px-1.5 py-0.5 rounded-md text-white text-[10px] font-extrabold"
                style={{ backgroundColor: spec.stainColorHex }}
              >
                {spec.kind === 'animal' ? 'H&E' : isAr ? 'مصبوغ' : 'Stained'}
              </span>
            )}
            {prep.coverslipPlaced && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-[10px] font-extrabold">
                45°
              </span>
            )}
          </div>

          {/* Interactive Thumb Squash Hint Overlay when Coverslip is on Plant Slide */}
          {isPlant && prep.coverslipPlaced && (
            <div className="absolute bottom-2 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900/85 text-white text-[10px] font-extrabold">
                <Hand className="w-3 h-3" aria-hidden="true" />
                <span>
                  {isAr
                    ? 'اضغط مع الاستمرار هنا للسحق بالإبهام'
                    : 'Press & hold slide to thumb-squash'}
                </span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                  prep.squashQuality === 'optimal'
                    ? 'bg-emerald-600 text-white'
                    : prep.squashQuality === 'crushed'
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                }`}
              >
                {squashZoneLabel}
              </span>
            </div>
          )}
        </div>

        {/* Live Squash Pressure Gauge (Plant Specimens once coverslip is placed) */}
        {isPlant && prep.coverslipPlaced && (
          <div
            data-testid="mitosis-squash-gauge"
            onPointerDown={(e) => {
              if (isPlant && prep.coverslipPlaced && !drag) {
                e.preventDefault();
                labAudio.playClick();
                setSquashing(true);
              }
            }}
            onPointerUp={stopSquash}
            onPointerLeave={stopSquash}
            onPointerCancel={stopSquash}
            className="w-full max-w-lg rounded-2xl bg-white/95 border-2 border-slate-200 px-3.5 py-2.5 shadow-xs cursor-pointer touch-none select-none"
          >
            <div className="flex items-center justify-between text-[11px] font-extrabold mb-1.5">
              <span className="text-slate-700">
                {isAr ? 'مقياس ضغط السحق (Squash Gauge)' : 'Thumb Squash Pressure Gauge'}
              </span>
              <span className="font-lab-mono text-slate-900">
                {Math.round(prep.squashPressurePct)}% · {squashZoneLabel}
              </span>
            </div>
            <div className="relative h-4 rounded-full overflow-hidden bg-slate-100 border border-slate-200" dir="ltr">
              {/* Under-squashed zone (0..42%) */}
              <div className="absolute inset-y-0 left-0 w-[42%] bg-amber-200/70" />
              {/* Optimal Monolayer zone (42..78%) */}
              <div className="absolute inset-y-0 left-[42%] w-[36%] bg-emerald-400/75" />
              {/* Crushed zone (78..100%) */}
              <div className="absolute inset-y-0 left-[78%] w-[22%] bg-rose-400/80" />
              {/* Live Needle */}
              <div
                className="absolute top-0 bottom-0 w-1.5 bg-slate-900 rounded-full shadow-xs transition-all duration-75"
                style={{ left: `calc(${Math.min(98, prep.squashPressurePct)}% - 3px)` }}
              />
            </div>
            <div className="flex justify-between text-[9px] font-bold text-slate-500 mt-1" dir="ltr">
              <span>{isAr ? 'سميك' : 'Thick'}</span>
              <span className="text-emerald-700 font-extrabold">
                {isAr ? 'طبقة أحادية مثالية (42–78%)' : 'Optimal Monolayer (42–78%)'}
              </span>
              <span className="text-rose-700 font-extrabold">
                {isAr ? 'مهشّم!' : 'Crushed!'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tactile Hands-On Tool Tray (Pure Drag-and-Drop, Zero Checklist Action Buttons) */}
      <div
        data-tour="mitosis-tool-dock"
        className="shrink-0 px-2.5 sm:px-5 pb-2.5 pt-1.5 bg-white/95 border-t border-slate-200/90"
      >
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 py-0.5 flex-1">
            {isPlant ? (
              <div
                role="button"
                tabIndex={0}
                data-testid="mitosis-tool-scalpel"
                onPointerDown={(e) => startDrag('scalpel', e)}
                aria-label={isAr ? 'اسحب المشرط لقطع قمة الجذر' : 'Drag Scalpel to slice root tip'}
                className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                  prep.cutZone !== 'none'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                }`}
              >
                <Scissors className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'المشرط' : 'Scalpel'}</span>
                {prep.cutZone !== 'none' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                )}
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                data-testid="mitosis-tool-blastula"
                onPointerDown={(e) => startDrag('blastula-section', e)}
                aria-label={isAr ? 'اسحب مقطع الأريمة للشريحة' : 'Drag Blastula Section to slide'}
                className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                  prep.sectionMounted
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
                }`}
              >
                <Sparkles className="w-4 h-4 text-violet-600 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'مقطع الأريمة' : 'Blastula Section'}</span>
                {prep.sectionMounted && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                )}
              </div>
            )}

            {isPlant && (
              <div
                role="button"
                tabIndex={0}
                data-testid="mitosis-tool-hcl"
                onPointerDown={(e) => startDrag('hcl', e)}
                aria-label={isAr ? 'اسحب حمض 1M HCl (60°C) للشريحة' : 'Drag 1M HCl (60°C) onto slide'}
                className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                  prep.hclApplied
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-white border-amber-200 text-amber-950 hover:border-amber-400'
                }`}
              >
                <FlaskConical className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                <span>1M HCl 60°C</span>
                {prep.hclApplied && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                )}
              </div>
            )}

            <div
              role="button"
              tabIndex={0}
              data-testid="mitosis-tool-water"
              onPointerDown={(e) => startDrag('water', e)}
              aria-label={isAr ? 'اسحب قطارة الماء المقطر للشطف' : 'Drag Distilled Water dropper'}
              className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                prep.rinsed
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-sky-200 text-sky-900 hover:border-sky-400'
              }`}
            >
              <Droplets className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'ماء مقطّر' : 'H₂O Rinse'}</span>
              {prep.rinsed && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              )}
            </div>

            <div
              role="button"
              tabIndex={0}
              data-testid="mitosis-tool-stain"
              onPointerDown={(e) => startDrag('stain', e)}
              aria-label={isAr ? `اسحب ${spec.stainName.ar}` : `Drag ${spec.stainName.en}`}
              className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                prep.stainApplied
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-rose-200 text-slate-900 hover:border-rose-400'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0"
                style={{ backgroundColor: spec.stainColorHex }}
                aria-hidden="true"
              />
              <span>
                {spec.id === 'onion-root'
                  ? isAr
                    ? 'أسيتوكارمين'
                    : 'Acetocarmine'
                  : spec.id === 'vicia-faba'
                    ? isAr
                      ? 'أسيتوأورسين'
                      : 'Aceto-orcein'
                    : 'H&E Stain'}
              </span>
              {prep.stainApplied && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              )}
            </div>

            <div
              role="button"
              tabIndex={0}
              data-testid="mitosis-tool-coverslip"
              onPointerDown={(e) => startDrag('coverslip', e)}
              aria-label={isAr ? 'اسحب غطاء الشريحة بزاوية 45 درجة' : 'Drag 45° Coverslip'}
              className={`tactile-btn touch-none shrink-0 px-2.5 sm:px-3 py-2 rounded-xl border-2 text-xs font-extrabold flex items-center gap-1.5 cursor-grab active:cursor-grabbing ${
                prep.coverslipPlaced
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-slate-200 text-slate-800 hover:border-sky-300'
              }`}
            >
              <Layers className="w-4 h-4 text-sky-600 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'غطاء 45°' : '45° Coverslip'}</span>
              {prep.coverslipPlaced && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              )}
            </div>
          </div>

          {/* Transfer Slide to 3D Microscope CTA */}
          <button
            type="button"
            data-testid="mitosis-proceed-microscope-btn"
            disabled={!slideReady}
            onClick={() => {
              labAudio.playClick();
              onProceedToMicroscope();
            }}
            className="tactile-btn shrink-0 w-full sm:w-auto justify-center px-3.5 sm:px-4 py-2 rounded-xl bg-sky-600 border-sky-700 hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Microscope className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'إلى المجهر 3D' : 'To 3D Microscope'}</span>
            <NextArrow className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live Drag Ghost Indicator */}
      {drag && (
        <div
          className="fixed pointer-events-none z-50 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-slate-900/95 text-white text-xs font-extrabold shadow-xl border border-white/20 flex items-center gap-1.5"
          style={{ left: drag.x, top: drag.y }}
        >
          {drag.tool === 'scalpel' && <Scissors className="w-4 h-4 text-amber-300" />}
          {drag.tool === 'hcl' && <FlaskConical className="w-4 h-4 text-amber-300" />}
          {drag.tool === 'water' && <Droplets className="w-4 h-4 text-sky-300" />}
          {drag.tool === 'stain' && (
            <span
              className="w-3.5 h-3.5 rounded-full border border-white"
              style={{ backgroundColor: spec.stainColorHex }}
            />
          )}
          {drag.tool === 'coverslip' && <Layers className="w-4 h-4 text-sky-300" />}
          {drag.tool === 'blastula-section' && <Sparkles className="w-4 h-4 text-violet-300" />}
          <span>
            {drag.tool === 'scalpel'
              ? hoverCutMm !== null
                ? `${hoverCutMm} mm`
                : isAr
                  ? 'المشرط'
                  : 'Scalpel'
              : drag.tool === 'hcl'
                ? '1M HCl (60°C)'
                : drag.tool === 'water'
                  ? 'H₂O'
                  : drag.tool === 'stain'
                    ? isAr
                      ? 'قطّارة الصبغة'
                      : 'Stain Dropper'
                    : drag.tool === 'coverslip'
                      ? isAr
                        ? 'غطاء 45°'
                        : '45° Coverslip'
                      : isAr
                        ? 'مقطع الأريمة'
                        : 'Blastula Section'}
          </span>
        </div>
      )}
    </div>
  );
}
