import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  BENCH_KINGDOMS,
  COSMETIC_MATRICES,
  ChallengeKingdomId,
  CosmeticMatrixId,
  Scene1State,
} from '../../engine/cosmeticsChallengeEngine';
import { useI18n } from '../../i18n/I18nContext';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  ChallengeVialSvg,
  CosmeticContainerSvg,
  CosmeticsPipetteSvg,
  KINGDOM_COLORS,
  SterileSpatulaSvg,
  TipBoxSvg,
  WasteBinSvg,
} from './CosmeticsLabVisuals';

interface CosmeticsScene1Props {
  matrixId: CosmeticMatrixId;
  state: Scene1State;
  onToggleLid: (kingdom: ChallengeKingdomId, open: boolean) => void;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirateStrain: (strain: ChallengeKingdomId) => void;
  onDispenseJar: (jar: ChallengeKingdomId) => void;
  onGrabFreshSpatula: () => void;
  onStirCream: (jar: ChallengeKingdomId, deltaPct: number) => void;
  onSwirlShampoo: (jar: ChallengeKingdomId, deltaPct: number, velocity: number) => void;
  onAdvanceToScene2: () => void;
}

type DragKind = 'none' | 'pipette' | 'spatula' | 'bottle' | 'lid';

export function CosmeticsScene1Inoculate({
  matrixId,
  state,
  onToggleLid,
  onAttachTip,
  onEjectTip,
  onAspirateStrain,
  onDispenseJar,
  onGrabFreshSpatula,
  onStirCream,
  onSwirlShampoo,
  onAdvanceToScene2,
}: CosmeticsScene1Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [dragKind, setDragKind] = useState<DragKind>('none');
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [activeBottle, setActiveBottle] = useState<ChallengeKingdomId | null>(null);
  const [bottleTilt, setBottleTilt] = useState<Record<ChallengeKingdomId, number>>({
    bacteria: 0,
    yeast: 0,
    mold: 0,
  });

  const lastPtRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const lidStartRef = useRef<{ kingdom: ChallengeKingdomId; x: number; y: number } | null>(null);
  const lastActionAtRef = useRef<number>(0);

  // Responsive layout coordinates (tall mobile portrait 420x640 fills 95%+ height)
  const vb = isMobile ? '0 0 420 640' : '0 0 880 500';
  const jarCoords: Record<ChallengeKingdomId, { x: number; y: number }> = isMobile
    ? {
        bacteria: { x: 82, y: 184 },
        yeast: { x: 210, y: 184 },
        mold: { x: 338, y: 184 },
      }
    : {
        bacteria: { x: 220, y: 165 },
        yeast: { x: 440, y: 165 },
        mold: { x: 660, y: 165 },
      };

  const vialCoords: Record<ChallengeKingdomId, { x: number; y: number }> = isMobile
    ? {
        bacteria: { x: 76, y: 424 },
        yeast: { x: 152, y: 424 },
        mold: { x: 228, y: 424 },
      }
    : {
        bacteria: { x: 140, y: 392 },
        yeast: { x: 225, y: 392 },
        mold: { x: 310, y: 392 },
      };

  const tipBoxPos = isMobile ? { x: 344, y: 422 } : { x: 445, y: 396 };
  const wasteBinPos = isMobile ? { x: 348, y: 526 } : { x: 565, y: 396 };
  const spatulaHome = isMobile ? { x: 248, y: 536 } : { x: 685, y: 392 };
  const pipetteHome = isMobile ? { x: 108, y: 554 } : { x: 790, y: 388 };

  const matrix = COSMETIC_MATRICES[matrixId];
  const isCream = matrixId === 'face-cream';

  const getGuideText = (): string => {
    const anyClosed = BENCH_KINGDOMS.some((k) => !state.jars[k.id].lidOpen);
    const anyUninoculated = BENCH_KINGDOMS.some((k) => !state.jars[k.id].inoculated);

    if (state.completed) {
      return isAr
        ? 'تم تلقيح وتجانس العبوات الثلاث بنجاح (≤ ١٪) ✓ — انتقل إلى مرحلة التحييد والعدّ.'
        : 'All 3 challenge containers inoculated (≤ 1%) & homogenized ✓ — proceed to Neutralization & Plating.';
    }
    if (anyClosed && anyUninoculated) {
      return isAr
        ? 'اسحب أغطية العبوات للأعلى لفتحها، ثم ثبّت طرفاً معقماً واسحب 200 µL (١٪) من كل قارورة إلى عبوتها المطابقة.'
        : 'Swipe container lids upward to open, attach a sterile tip, and transfer 200 µL (1%) from each strain vial to its matching jar.';
    }
    if (anyUninoculated) {
      if (!state.pipetteHasTip) {
        return isAr
          ? 'اسحب الماصّة إلى علبة الأطراف المعقّمة لتثبيت طرف جديد (بدّل الطرف لكل سلالة).'
          : 'Drag the micropipette to the Sterile Tip Box (use a fresh sterile tip for each strain).';
      }
      if (!state.pipetteLoadedStrain) {
        return isAr
          ? 'اسحب الماصّة فوق قارورة السلالة غير الملقّحة لسحب 200 µL (أو تخلّص من الطرف المستعمل أولاً).'
          : 'Drag the pipette over an inoculating vial to aspirate 200 µL (eject used tip in Waste Bin before switching strains).';
      }
      return isAr
        ? 'اسحب الماصّة فوق العبوة المفتوحة المطابقة لإضافة 200 µL من اللقاح.'
        : 'Drag the loaded pipette over the matching open container to dispense 200 µL inoculum.';
    }
    return isCream
      ? isAr
        ? 'اسحب الملوق المعقّم وقلّب كل كريم بحركة دائرية حتى ١٠٠٪ — أعده لحامل الملاق المعقمة بين كل عبوة وأخرى.'
        : 'Drag the sterile spatula into each cream jar and stir in circles to 100% — return to rack for a fresh sterile spatula between jars.'
      : isAr
        ? 'أمسك كل قارورة شامبو وأملها أو حرّكها بلطف يميناً ويساراً حتى ١٠٠٪ (تجنّب الرجّ العنيف المولّد للرغوة).'
        : 'Grip each inoculated shampoo bottle and tilt/swirl gently side-to-side to 100% (avoid aggressive foaming shakes).';
  };

  const toSvgPt = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    return clientToSvgPoint(
      svg,
      e.clientX,
      e.clientY,
      e.pointerType,
      isMobile ? 420 : 880,
      isMobile ? 640 : 500
    );
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragKind === 'none') return;
    const pt = toSvgPt(e);
    const now = performance.now();

    if (dragKind === 'lid' && lidStartRef.current) {
      const dist = Math.hypot(pt.x - lidStartRef.current.x, pt.y - lidStartRef.current.y);
      if (dist > 14) {
        onToggleLid(lidStartRef.current.kingdom, true);
        lidStartRef.current = null;
        setDragKind('none');
      }
      return;
    }

    setDragPos(pt);

    if (dragKind === 'pipette') {
      const tipX = pt.x;
      const tipY = pt.y + 4;
      if (now - lastActionAtRef.current < 240) return;

      // Check Tip Box
      if (Math.hypot(tipX - tipBoxPos.x, tipY - tipBoxPos.y) < 34) {
        if (!state.pipetteHasTip) {
          lastActionAtRef.current = now;
          onAttachTip();
        }
        return;
      }

      // Check Waste Bin
      if (Math.hypot(tipX - wasteBinPos.x, tipY - wasteBinPos.y) < 34) {
        if (state.pipetteHasTip) {
          lastActionAtRef.current = now;
          onEjectTip();
        }
        return;
      }

      // Check Inoculum Vials
      for (const k of BENCH_KINGDOMS) {
        const vc = vialCoords[k.id];
        if (Math.hypot(tipX - vc.x, tipY - vc.y) < 32) {
          if (state.pipetteLoadedStrain !== k.id) {
            lastActionAtRef.current = now;
            onAspirateStrain(k.id);
          }
          return;
        }
      }

      // Check Cosmetic Jars (generous hit radius across lid & body)
      for (const k of BENCH_KINGDOMS) {
        const jc = jarCoords[k.id];
        if (Math.hypot(tipX - jc.x, tipY - jc.y) < 58) {
          if (state.pipetteLoadedStrain) {
            lastActionAtRef.current = now;
            onDispenseJar(k.id);
          }
          return;
        }
      }
      return;
    }

    if (dragKind === 'spatula') {
      const bladeX = pt.x;
      const bladeY = pt.y + 16;

      // Return to sterile rack to grab fresh spatula
      if (Math.hypot(pt.x - spatulaHome.x, pt.y - spatulaHome.y) < 36) {
        if (!state.activeSpatulaClean) {
          onGrabFreshSpatula();
        }
      }

      const prev = lastPtRef.current;
      const moveDist = prev ? Math.hypot(pt.x - prev.x, pt.y - prev.y) : 0;
      lastPtRef.current = { x: pt.x, y: pt.y, t: now };

      if (moveDist > 2.5) {
        for (const k of BENCH_KINGDOMS) {
          const jc = jarCoords[k.id];
          if (Math.hypot(bladeX - jc.x, bladeY - jc.y) < 58) {
            onStirCream(k.id, moveDist * 0.45);
            return;
          }
        }
      }
      return;
    }

    if (dragKind === 'bottle' && activeBottle) {
      const prev = lastPtRef.current;
      const dt = prev ? Math.max(12, now - prev.t) : 16;
      const dx = prev ? pt.x - prev.x : 0;
      const dy = prev ? pt.y - prev.y : 0;
      const dist = Math.hypot(dx, dy);
      lastPtRef.current = { x: pt.x, y: pt.y, t: now };

      const velocity = dist / dt;
      setBottleTilt((prevTilt) => ({
        ...prevTilt,
        [activeBottle]: Math.max(-22, Math.min(22, dx * 1.4)),
      }));

      if (dist > 3) {
        onSwirlShampoo(activeBottle, dist * 0.36, velocity);
      }
    }
  };

  const cancelSvgPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragKind('none');
    setActiveBottle(null);
    setBottleTilt({ bacteria: 0, yeast: 0, mold: 0 });
    lastPtRef.current = null;
    lidStartRef.current = null;
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (dragKind === 'lid' && lidStartRef.current) {
      // Gentle tap/click also opens lid if user tapped directly on the lid
      onToggleLid(lidStartRef.current.kingdom, true);
    }
    setDragKind('none');
    setActiveBottle(null);
    setBottleTilt({ bacteria: 0, yeast: 0, mold: 0 });
    lastPtRef.current = null;
    lidStartRef.current = null;
  };

  const loadedColor = state.pipetteLoadedStrain
    ? KINGDOM_COLORS[state.pipetteLoadedStrain].main
    : null;
  const spatulaStain = state.activeSpatulaUsedFor
    ? KINGDOM_COLORS[state.activeSpatulaUsedFor].main
    : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50">
      {/* Compact Contextual Instruction Strip */}
      <div className="shrink-0 px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <p className="text-[11.5px] sm:text-xs font-bold text-slate-700 leading-snug">
          {getGuideText()}
        </p>
        <span className="shrink-0 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10.5px] font-mono font-extrabold text-slate-700" dir="ltr">
          {matrix.inoculumVolumeUl} µL ≤ {matrix.maxInoculumPercent}%
        </span>
      </div>

      {/* Main Tactile SVG Bench */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-1 sm:p-2">
        <svg
          ref={svgRef}
          viewBox={vb}
          direction="ltr"
          data-testid="cosmetics-scene1-svg"
          data-tour="cosmetics-scene1-bench"
          className="w-full h-full max-h-full touch-none select-none rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-100 via-white to-slate-100 shadow-inner"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={cancelSvgPointer}
          onLostPointerCapture={() => cancelSvgPointer()}
        >
          {/* Bench top zone divider */}
          <rect
            x="10"
            y="10"
            width={isMobile ? 400 : 860}
            height={isMobile ? 330 : 276}
            rx="16"
            fill="#F8FAFC"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          <text
            x={isMobile ? 210 : 440}
            y="36"
            textAnchor="middle"
            fontSize={isMobile ? 11.5 : 12.5}
            fontWeight="900"
            fill="#334155"
          >
            {isAr
              ? `منصة التلقيح (≤ ١٪) والتجانس — ${matrix.title.ar}`
              : `Inoculation (≤ 1%) & Homogenization Bench — ${matrix.title.en}`}
          </text>

          {/* Subtle stainless bench surface line */}
          <line
            x1="28"
            y1={isMobile ? 256 : 228}
            x2={isMobile ? 392 : 852}
            y2={isMobile ? 256 : 228}
            stroke="#CBD5E1"
            strokeWidth="2"
          />

          {/* 3 Cosmetic Challenge Containers */}
          {BENCH_KINGDOMS.map((k) => {
            const pos = jarCoords[k.id];
            const jar = state.jars[k.id];
            const highlightJar =
              (dragKind === 'pipette' && state.pipetteLoadedStrain === k.id && jar.lidOpen && !jar.inoculated) ||
              (dragKind === 'spatula' && jar.inoculated && !jar.homogenized);

            return (
              <g
                key={k.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                data-testid={`cosmetics-jar-${k.id}`}
                style={{ cursor: !jar.lidOpen || (!isCream && jar.inoculated && !jar.homogenized) ? 'grab' : 'default' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvgPt(e);
                  if (!jar.lidOpen) {
                    setDragKind('lid');
                    lidStartRef.current = { kingdom: k.id, x: pt.x, y: pt.y };
                  } else if (!isCream && jar.inoculated && !jar.homogenized) {
                    setDragKind('bottle');
                    setActiveBottle(k.id);
                    lastPtRef.current = { x: pt.x, y: pt.y, t: performance.now() };
                  }
                }}
              >
                <CosmeticContainerSvg
                  matrixId={matrixId}
                  kingdom={k.id}
                  lidOpen={jar.lidOpen}
                  inoculated={jar.inoculated}
                  homogenizePct={jar.homogenizePct}
                  homogenized={jar.homogenized}
                  foamLevel={jar.foamLevel}
                  tiltDeg={bottleTilt[k.id]}
                  highlighted={highlightJar}
                  compact={isMobile}
                  lang={lang}
                />
                {/* Below-jar strain & inoculum pill */}
                <text
                  x="0"
                  y={isMobile ? 64 : 74}
                  textAnchor="middle"
                  fontSize={isMobile ? 8.5 : 10}
                  fontWeight="800"
                  fill="#0F172A"
                >
                  {k.strain.atccCode}
                </text>
                <text
                  x="0"
                  y={isMobile ? 76 : 87}
                  textAnchor="middle"
                  fontSize={isMobile ? 7.8 : 9}
                  fontWeight="700"
                  fill={KINGDOM_COLORS[k.id].main}
                >
                  {k.strain.targetInoculumLabel}
                </text>
              </g>
            );
          })}

          {/* Bottom Tools & Reagents Tray */}
          <rect
            x="10"
            y={isMobile ? 352 : 302}
            width={isMobile ? 400 : 860}
            height={isMobile ? 278 : 186}
            rx="16"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />
          <text
            x={isMobile ? 210 : 440}
            y={isMobile ? 374 : 323}
            textAnchor="middle"
            fontSize={isMobile ? 10.5 : 11.5}
            fontWeight="800"
            fill="#475569"
          >
            {isAr ? 'سلالات التحدي القياسية (ISO 11930) والأدوات المعقّمة' : 'ISO 11930 Challenge Inocula & Sterile Tools'}
          </text>

          {/* 3 Challenge Organism Vials */}
          {BENCH_KINGDOMS.map((k) => {
            const vc = vialCoords[k.id];
            const highlightVial =
              dragKind === 'pipette' && state.pipetteHasTip && !state.jars[k.id].inoculated;
            return (
              <g
                key={k.id}
                transform={`translate(${vc.x}, ${vc.y})`}
                data-testid={`cosmetics-vial-${k.id}`}
              >
                <ChallengeVialSvg kingdom={k.id} highlighted={highlightVial} compact={isMobile} />
              </g>
            );
          })}

          {/* Sterile Tip Box */}
          <g transform={`translate(${tipBoxPos.x}, ${tipBoxPos.y})`} data-testid="cosmetics-tip-box">
            <TipBoxSvg highlighted={dragKind === 'pipette' && !state.pipetteHasTip} lang={lang} />
          </g>

          {/* Biohazard Tip Waste Bin */}
          <g transform={`translate(${wasteBinPos.x}, ${wasteBinPos.y})`} data-testid="cosmetics-waste-bin">
            <WasteBinSvg
              highlighted={
                dragKind === 'pipette' &&
                state.pipetteHasTip &&
                state.pipetteTipUsedFor !== null &&
                state.pipetteLoadedStrain === null
              }
              lang={lang}
            />
          </g>

          {/* Sterile Spatula Rack (Cream Matrix only) */}
          {isCream && (
            <g transform={`translate(${spatulaHome.x}, ${spatulaHome.y})`}>
              <rect
                x="-38"
                y="-56"
                width="76"
                height="122"
                rx="12"
                fill="#FFFFFF"
                stroke={state.activeSpatulaClean ? '#0EA5E9' : '#F59E0B'}
                strokeWidth="1.6"
                strokeDasharray="4 3"
              />
              <text
                x="0"
                y="59"
                textAnchor="middle"
                fontSize={isAr ? '8' : '7.2'}
                fontWeight="800"
                fill="#334155"
                direction={isAr ? 'rtl' : 'ltr'}
                unicodeBidi="embed"
              >
                {isAr
                  ? state.activeSpatulaClean
                    ? 'ملوق معقّم'
                    : 'بدّل الملوق'
                  : state.activeSpatulaClean
                    ? 'STERILE SPATULA'
                    : 'SWAP SPATULA'}
              </text>
              {dragKind !== 'spatula' && (
                <g
                  transform="translate(0, -6)"
                  data-testid="cosmetics-spatula-tool"
                  style={{ cursor: 'grab' }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    safeSetPointerCapture(svgRef.current, e.pointerId);
                    const pt = toSvgPt(e);
                    setDragKind('spatula');
                    setDragPos(pt);
                    lastPtRef.current = { x: pt.x, y: pt.y, t: performance.now() };
                  }}
                >
                  <SterileSpatulaSvg stainedColor={spatulaStain} />
                </g>
              )}
            </g>
          )}

          {/* Dedicated Pipette Dock (Horizontal on Mobile so it never overlaps labels) */}
          <g transform={`translate(${pipetteHome.x}, ${pipetteHome.y})`}>
            {isMobile ? (
              <rect
                x="-88"
                y="-28"
                width="176"
                height="62"
                rx="14"
                fill="#FFFFFF"
                stroke="#0D9488"
                strokeWidth="1.8"
              />
            ) : (
              <rect
                x="-42"
                y="-64"
                width="84"
                height="142"
                rx="14"
                fill="#FFFFFF"
                stroke="#0D9488"
                strokeWidth="1.8"
              />
            )}
            <text
              x="0"
              y={isMobile ? 27 : 71}
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="800"
              fill="#0F766E"
            >
              {isAr ? 'ماصّة 200 µL (اسحب)' : '200 µL PIPETTE (DRAG)'}
            </text>
            {dragKind !== 'pipette' && (
              <g
                transform={isMobile ? 'translate(0, -4)' : 'translate(0, -4)'}
                data-testid="cosmetics-pipette-tool"
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvgPt(e);
                  setDragKind('pipette');
                  setDragPos(pt);
                }}
              >
                <CosmeticsPipetteSvg
                  hasTip={state.pipetteHasTip}
                  cargoColor={loadedColor}
                  volumeLabel="200 µL"
                  horizontal={isMobile}
                />
              </g>
            )}
          </g>

          {/* Active Dragged Tool Layer (rendered on top with 1:1 tip alignment) */}
          {dragKind === 'pipette' && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y - 54})`} pointerEvents="none">
              <CosmeticsPipetteSvg
                hasTip={state.pipetteHasTip}
                cargoColor={loadedColor}
                volumeLabel="200 µL"
              />
            </g>
          )}

          {dragKind === 'spatula' && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y - 32})`} pointerEvents="none">
              <SterileSpatulaSvg stainedColor={spatulaStain} />
            </g>
          )}
        </svg>

        {/* Stage Navigation Banner once all 3 jars are inoculated & homogenized */}
        {state.completed && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 bg-emerald-950/95 text-white px-4 py-2.5 rounded-2xl shadow-xl border border-emerald-400/50 flex items-center gap-3 max-w-[94%]">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-xs font-extrabold">
              {isAr
                ? 'تم تلقيح وتجانس العبوات الثلاث بنجاح ✓'
                : 'All 3 challenge containers inoculated & homogenized ✓'}
            </div>
            <button
              type="button"
              onClick={onAdvanceToScene2}
              data-testid="cosmetics-goto-scene2-btn"
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'المرحلة ٢: التحييد والعدّ' : 'Scene 2: Neutralize & Count'}</span>
              {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
