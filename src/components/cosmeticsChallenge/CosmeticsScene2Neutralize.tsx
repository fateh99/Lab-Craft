import React, { useEffect, useRef, useState } from 'react';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import {
  BENCH_KINGDOMS,
  CHALLENGE_TIMEPOINTS,
  COSMETICS_SCENARIOS,
  ChallengeTimepoint,
  CosmeticMatrixId,
  CosmeticsScenarioId,
  Scene2State,
  TIMEPOINT_LABELS,
  getNextTimepoint,
} from '../../engine/cosmeticsChallengeEngine';
import { useI18n } from '../../i18n/I18nContext';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  CosmeticContainerSvg,
  CosmeticsAgarPlateSvg,
  CosmeticsPipetteSvg,
  EugonNeutralizerTubeSvg,
  IncubatorRotaryDialSvg,
  KINGDOM_COLORS,
  LSpreaderSvg,
  TipBoxSvg,
  WasteBinSvg,
} from './CosmeticsLabVisuals';

interface CosmeticsScene2Props {
  matrixId: CosmeticMatrixId;
  scenarioId: CosmeticsScenarioId;
  state: Scene2State;
  onAttachTip: () => void;
  onEjectTip: () => void;
  onAspirateRawCosmetic: () => void;
  onDispenseToNeutralizer: () => void;
  onShakeNeutralizer: (deltaPct: number) => void;
  onAspirateNeutralized: () => void;
  onDispenseToAgar: () => void;
  onSpreadAgar: (deltaPct: number) => void;
  onAdvanceDial: (targetTp: ChallengeTimepoint) => void;
  onAdvanceToScene3: () => void;
}

type DragTool = 'none' | 'pipette' | 'tube' | 'spreader' | 'dial';

export function CosmeticsScene2Neutralize({
  matrixId,
  scenarioId,
  state,
  onAttachTip,
  onEjectTip,
  onAspirateRawCosmetic,
  onDispenseToNeutralizer,
  onShakeNeutralizer,
  onAspirateNeutralized,
  onDispenseToAgar,
  onSpreadAgar,
  onAdvanceDial,
  onAdvanceToScene3,
}: CosmeticsScene2Props) {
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

  const [dragTool, setDragTool] = useState<DragTool>('none');
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
  const [tubeShakeX, setTubeShakeX] = useState(0);

  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const lastActionRef = useRef(0);
  const dialDragStartRef = useRef<{ x: number; y: number } | null>(null);

  const vb = isMobile ? '0 0 420 640' : '0 0 880 500';
  const curAssay = state.assays[state.activeTimepoint];
  const nextTp = getNextTimepoint(state.activeTimepoint);
  const scenario = COSMETICS_SCENARIOS[scenarioId];

  // Coordinates tailored for spacious Mobile Portrait (0 0 420 640) & Desktop (0 0 880 500)
  const jarPos = isMobile ? { x: 74, y: 138 } : { x: 118, y: 162 };
  const tubePos = isMobile ? { x: 186, y: 140 } : { x: 288, y: 162 };
  const agarPos = isMobile ? { x: 322, y: 140 } : { x: 478, y: 164 };
  const dialPos = isMobile ? { x: 108, y: 314 } : { x: 718, y: 158 };
  const miniChartPos = isMobile ? { x: 204, y: 248, w: 196, h: 124 } : { x: 540, y: 318, w: 316, h: 160 };

  const tipBoxPos = isMobile ? { x: 74, y: 454 } : { x: 96, y: 396 };
  const wasteBinPos = isMobile ? { x: 174, y: 454 } : { x: 210, y: 396 };
  const spreaderHome = isMobile ? { x: 332, y: 468 } : { x: 325, y: 396 };
  const pipetteHome = isMobile ? { x: 156, y: 562 } : { x: 446, y: 388 };

  const getGuideText = (): string => {
    if (state.completed) {
      return isAr
        ? 'اكتمل عدّ الأيام T0 و T7 و T14 و T28 بنجاح ✓ — انتقل إلى حساب التخفيض اللوغاريتمي والقرار.'
        : 'All 4 timepoints (T0, T7, T14, T28) neutralized, spread, and logged ✓ — proceed to Log Reduction Verdict.';
    }
    const tpText = TIMEPOINT_LABELS[state.activeTimepoint][lang];
    if (!curAssay.sampleTransferredToNeutralizer) {
      return isAr
        ? `[${tpText}] ثبّت طرفاً معقماً، اسحب 1 g من المستحضر وأفرغه في أنبوب التحييد Eugon LT 100 (لا تزرع مباشرة على الأجار!).`
        : `[${tpText}] Attach sterile tip, transfer 1 g cosmetic sample into 9 mL Eugon LT 100 neutralizer (never plate raw product directly!).`;
    }
    if (!curAssay.neutralized) {
      return isAr
        ? `[${tpText}] أمسك أنبوب Eugon LT 100 ورجّه يميناً ويساراً حتى ١٠٠٪ لكسر المستحلب بالخرز الزجاجي وتحييد الحافظ.`
        : `[${tpText}] Grip the Eugon LT 100 tube and shake side-to-side to 100% so glass beads break the emulsion & neutralize preservatives.`;
    }
    if (!curAssay.aliquotPlatedOnAgar) {
      return isAr
        ? `[${tpText}] اسحب 100 µL من المعلّق المُحيَّد بالماصّة وأفرغه على طبق TSA / SDA.`
        : `[${tpText}] Aspirate 100 µL neutralized broth from Eugon LT 100 and dispense onto the TSA / SDA agar plate.`;
    }
    if (!curAssay.platedAndLogged) {
      return isAr
        ? `[${tpText}] اسحب الموزّع المعقّم (L-Spreader) وحرّكه بحركة دائرية على طبق الأجار حتى ١٠٠٪ لتسجيل العدّ.`
        : `[${tpText}] Drag the sterile L-Spreader across the agar plate in circular sweeps to 100% to log CFU/g counts.`;
    }
    return isAr
      ? `تم تسجيل ${tpText} ✓ — أدر قرص حاضنة 22.5 °C مع عقارب الساعة إلى ${nextTp} للمتابعة.`
      : `${tpText} logged ✓ — rotate the 22.5 °C Incubator Dial clockwise to ${nextTp} to continue.`;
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

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragTool === 'none') return;
    const pt = toSvgPt(e);
    const now = performance.now();
    setDragPos(pt);

    if (dragTool === 'pipette') {
      const tipX = pt.x;
      const tipY = pt.y + 4;
      if (now - lastActionRef.current < 240) return;

      if (Math.hypot(tipX - tipBoxPos.x, tipY - tipBoxPos.y) < 34) {
        if (!state.pipetteHasTip) {
          lastActionRef.current = now;
          onAttachTip();
        }
        return;
      }

      if (Math.hypot(tipX - wasteBinPos.x, tipY - wasteBinPos.y) < 34) {
        if (state.pipetteHasTip) {
          lastActionRef.current = now;
          onEjectTip();
        }
        return;
      }

      // Cosmetic Jar -> aspirate raw cosmetic
      if (Math.hypot(tipX - jarPos.x, tipY - (jarPos.y - 12)) < 40) {
        if (state.pipetteCargo === 'none' && !curAssay.sampleTransferredToNeutralizer) {
          lastActionRef.current = now;
          onAspirateRawCosmetic();
        }
        return;
      }

      // Eugon LT 100 tube -> dispense raw cosmetic OR aspirate neutralized broth
      if (Math.hypot(tipX - tubePos.x, tipY - (tubePos.y - 20)) < 38) {
        if (state.pipetteCargo === 'raw-cosmetic') {
          lastActionRef.current = now;
          onDispenseToNeutralizer();
        } else if (state.pipetteCargo === 'none' && curAssay.neutralized && !curAssay.aliquotPlatedOnAgar) {
          lastActionRef.current = now;
          onAspirateNeutralized();
        }
        return;
      }

      // Agar Plate -> dispense neutralized (or trigger direct plating SOP violation if raw!)
      if (Math.hypot(tipX - agarPos.x, tipY - agarPos.y) < 48) {
        if (state.pipetteCargo !== 'none') {
          lastActionRef.current = now;
          onDispenseToAgar();
        }
        return;
      }
      return;
    }

    if (dragTool === 'tube') {
      const prev = lastPtRef.current;
      const dx = prev ? pt.x - prev.x : 0;
      const dy = prev ? pt.y - prev.y : 0;
      const dist = Math.hypot(dx, dy);
      lastPtRef.current = { x: pt.x, y: pt.y };
      setTubeShakeX(Math.max(-18, Math.min(18, dx * 1.4)));
      if (dist > 3) {
        onShakeNeutralizer(dist * 0.45);
      }
      return;
    }

    if (dragTool === 'spreader') {
      const prev = lastPtRef.current;
      const dist = prev ? Math.hypot(pt.x - prev.x, pt.y - prev.y) : 0;
      lastPtRef.current = { x: pt.x, y: pt.y };
      if (dist > 2.5 && Math.hypot(pt.x - agarPos.x, pt.y - agarPos.y) < 56) {
        onSpreadAgar(dist * 0.48);
      }
      return;
    }

    if (dragTool === 'dial' && dialDragStartRef.current && nextTp) {
      const dist = Math.hypot(pt.x - dialDragStartRef.current.x, pt.y - dialDragStartRef.current.y);
      if (dist > 14 && curAssay.platedAndLogged) {
        onAdvanceDial(nextTp);
        dialDragStartRef.current = null;
        setDragTool('none');
      }
    }
  };

  const cancelPointer = (e?: React.PointerEvent<SVGSVGElement>) => {
    if (e) {
      safeReleasePointerCapture(svgRef.current, e.pointerId);
    }
    setDragTool('none');
    setTubeShakeX(0);
    lastPtRef.current = null;
    dialDragStartRef.current = null;
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    safeReleasePointerCapture(svgRef.current, e.pointerId);
    if (dragTool === 'dial' && dialDragStartRef.current && nextTp && curAssay.platedAndLogged) {
      // Allow crisp rotary click-turn when unlocked
      onAdvanceDial(nextTp);
    }
    setDragTool('none');
    setTubeShakeX(0);
    lastPtRef.current = null;
    dialDragStartRef.current = null;
  };

  const cargoColor =
    state.pipetteCargo === 'raw-cosmetic'
      ? matrixId === 'face-cream'
        ? '#E2E8F0'
        : '#F59E0B'
      : state.pipetteCargo === 'neutralized-broth'
        ? '#FBBF24'
        : null;

  // Logged timepoints for live survival preview chart
  const loggedTimepoints = CHALLENGE_TIMEPOINTS.filter((tp) => state.assays[tp].platedAndLogged);

  // Colony visual density scales with current bacteria log10 count
  const currentBactLog = Math.log10(Math.max(10, scenario.counts.bacteria[state.activeTimepoint]));
  const colonyVisual = Math.max(2, Math.min(18, Math.round(currentBactLog * 3)));

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-50">
      {/* Contextual SOP Instruction Banner */}
      <div className="shrink-0 px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <p className="text-[11.5px] sm:text-xs font-bold text-slate-700 leading-snug">
          {getGuideText()}
        </p>
        <div className="shrink-0 flex items-center gap-1" dir="ltr">
          {CHALLENGE_TIMEPOINTS.map((tp) => {
            const done = state.assays[tp].platedAndLogged;
            const active = state.activeTimepoint === tp;
            return (
              <span
                key={tp}
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border ${
                  done
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : active
                      ? 'bg-sky-600 text-white border-sky-700'
                      : 'bg-slate-100 text-slate-400 border-slate-200'
                }`}
              >
                {tp}
              </span>
            );
          })}
        </div>
      </div>

      {/* Main Tactile SVG Bench */}
      <div className="flex-1 min-h-0 relative flex items-center justify-center p-1 sm:p-2">
        <svg
          ref={svgRef}
          viewBox={vb}
          direction="ltr"
          data-testid="cosmetics-scene2-svg"
          data-tour="cosmetics-scene2-bench"
          className="w-full h-full max-h-full touch-none select-none rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-100 via-white to-slate-100 shadow-inner"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={cancelPointer}
          onLostPointerCapture={() => cancelPointer()}
        >
          {/* Active Assay Hero Bench */}
          <rect
            x="10"
            y="10"
            width={isMobile ? 400 : 860}
            height={isMobile ? 376 : 284}
            rx="16"
            fill="#F8FAFC"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          <text
            x={isMobile ? 210 : 440}
            y="30"
            textAnchor="middle"
            fontSize={isMobile ? 10.5 : 12.5}
            fontWeight="900"
            fill="#334155"
          >
            {isAr
              ? `التحييد (Eugon LT 100) والعدّ على TSA/SDA — ${TIMEPOINT_LABELS[state.activeTimepoint].ar}`
              : `Neutralization (Eugon LT 100) & Spread Plating — ${TIMEPOINT_LABELS[state.activeTimepoint].en}`}
          </text>

          {/* 1. Active Challenge Cosmetic Container */}
          <g transform={`translate(${jarPos.x}, ${jarPos.y})`} data-testid="cosmetics-s2-sample-jar">
            <CosmeticContainerSvg
              matrixId={matrixId}
              kingdom="bacteria"
              lidOpen={true}
              inoculated={true}
              homogenizePct={100}
              homogenized={true}
              highlighted={
                dragTool === 'pipette' &&
                state.pipetteHasTip &&
                state.pipetteCargo === 'none' &&
                !curAssay.sampleTransferredToNeutralizer
              }
              compact={isMobile}
              lang={lang}
            />
            <text
              x="0"
              y={isMobile ? 62 : 72}
              textAnchor="middle"
              fontSize="8.2"
              fontWeight="800"
              fill="#334155"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr ? `عينة ${state.activeTimepoint} (1 g)` : `${state.activeTimepoint} SAMPLE (1 g)`}
            </text>
          </g>

          {/* 2. Eugon LT 100 Neutralizer Tube (Grip & Shake Side-to-Side!) */}
          <g
            transform={`translate(${tubePos.x}, ${tubePos.y})`}
            data-testid="cosmetics-s2-neutralizer-tube"
            style={{
              cursor:
                curAssay.sampleTransferredToNeutralizer && !curAssay.neutralized
                  ? 'grab'
                  : 'default',
            }}
            onPointerDown={(e) => {
              if (!curAssay.sampleTransferredToNeutralizer || curAssay.neutralized) return;
              e.stopPropagation();
              safeSetPointerCapture(svgRef.current, e.pointerId);
              const pt = toSvgPt(e);
              setDragTool('tube');
              setDragPos(pt);
              lastPtRef.current = { x: pt.x, y: pt.y };
            }}
          >
            <EugonNeutralizerTubeSvg
              hasSample={curAssay.sampleTransferredToNeutralizer}
              shakePct={curAssay.neutralizerShakePct}
              neutralized={curAssay.neutralized}
              shakeOffsetX={tubeShakeX}
              highlighted={
                (dragTool === 'pipette' && state.pipetteCargo === 'raw-cosmetic') ||
                (curAssay.sampleTransferredToNeutralizer && !curAssay.neutralized)
              }
              lang={lang}
            />
          </g>

          {/* 3. TSA / SDA Agar Plate */}
          <g transform={`translate(${agarPos.x}, ${agarPos.y})`} data-testid="cosmetics-s2-agar-plate">
            <CosmeticsAgarPlateSvg
              hasAliquot={curAssay.aliquotPlatedOnAgar}
              spreadPct={curAssay.spreadPct}
              logged={curAssay.platedAndLogged}
              colonyCountVisual={colonyVisual}
              highlighted={
                (dragTool === 'pipette' && state.pipetteCargo === 'neutralized-broth') ||
                (dragTool === 'spreader' && curAssay.aliquotPlatedOnAgar && !curAssay.platedAndLogged)
              }
              compact={isMobile}
              lang={lang}
            />
          </g>

          {/* 4. 22.5 °C Incubator Rotary 28-Day Dial */}
          <g
            transform={`translate(${dialPos.x}, ${dialPos.y})`}
            data-testid="cosmetics-s2-rotary-dial"
            data-tour="cosmetics-rotary-dial"
            style={{ cursor: curAssay.platedAndLogged && nextTp ? 'grab' : 'default' }}
            onPointerDown={(e) => {
              if (!curAssay.platedAndLogged || !nextTp) return;
              e.stopPropagation();
              safeSetPointerCapture(svgRef.current, e.pointerId);
              const pt = toSvgPt(e);
              setDragTool('dial');
              dialDragStartRef.current = { x: pt.x, y: pt.y };
            }}
          >
            <IncubatorRotaryDialSvg
              activeTimepoint={state.activeTimepoint}
              dialAngleDeg={state.dialAngleDeg}
              canAdvance={curAssay.platedAndLogged && nextTp !== null}
              nextTimepoint={nextTp}
              compact={isMobile}
            />
          </g>

          {/* Bottom Tools Tray */}
          <rect
            x="10"
            y={isMobile ? 398 : 306}
            width={isMobile ? 400 : 860}
            height={isMobile ? 232 : 184}
            rx="16"
            fill="#F1F5F9"
            stroke="#CBD5E1"
            strokeWidth="1.5"
          />

          {/* Live 3-Kingdom Survival Curve Preview */}
          <g transform={`translate(${miniChartPos.x}, ${miniChartPos.y})`} data-testid="cosmetics-s2-live-chart">
            <rect
              x="0"
              y="0"
              width={miniChartPos.w}
              height={miniChartPos.h}
              rx="12"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="1.4"
            />
            <text
              x={miniChartPos.w / 2}
              y="16"
              textAnchor="middle"
              fontSize="9"
              fontWeight="900"
              fill="#0F172A"
            >
              {isAr ? 'منحنيات البقاء الحية (log₁₀ CFU/g)' : 'Live Survival Curves (log₁₀ CFU/g)'}
            </text>
            {/* Grid & Axes */}
            {[1, 2, 3, 4, 5, 6].map((logVal) => {
              const py = miniChartPos.h - 20 - ((logVal - 1) / 5) * (miniChartPos.h - 44);
              return (
                <g key={logVal}>
                  <line
                    x1="24"
                    y1={py}
                    x2={miniChartPos.w - 12}
                    y2={py}
                    stroke="#E2E8F0"
                    strokeWidth="0.9"
                  />
                  <text x="18" y={py + 3} textAnchor="end" fontSize="7" fill="#64748B" fontFamily="monospace">
                    {logVal}
                  </text>
                </g>
              );
            })}
            {CHALLENGE_TIMEPOINTS.map((tp, idx) => {
              const px = 28 + (idx / 3) * (miniChartPos.w - 46);
              return (
                <text
                  key={tp}
                  x={px}
                  y={miniChartPos.h - 6}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="800"
                  fill={state.assays[tp].platedAndLogged ? '#0F172A' : '#94A3B8'}
                >
                  {tp}
                </text>
              );
            })}
            {/* 3 Kingdom Survival Curves for all logged timepoints */}
            {BENCH_KINGDOMS.map((k) => {
              const pts = loggedTimepoints.map((tp) => {
                const idx = CHALLENGE_TIMEPOINTS.indexOf(tp);
                const px = 28 + (idx / 3) * (miniChartPos.w - 46);
                const logVal = Math.max(1, Math.min(6, Math.log10(Math.max(10, scenario.counts[k.id][tp]))));
                const py = miniChartPos.h - 20 - ((logVal - 1) / 5) * (miniChartPos.h - 44);
                return { tp, px, py };
              });
              const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.px} ${p.py}`).join(' ');
              return (
                <g key={k.id}>
                  {pts.length >= 2 && (
                    <path
                      d={d}
                      fill="none"
                      stroke={KINGDOM_COLORS[k.id].main}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {pts.map((p) => (
                    <circle
                      key={p.tp}
                      cx={p.px}
                      cy={p.py}
                      r="3.2"
                      fill={KINGDOM_COLORS[k.id].main}
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                  ))}
                </g>
              );
            })}
          </g>

          {/* Tip Box */}
          <g transform={`translate(${tipBoxPos.x}, ${tipBoxPos.y})`} data-testid="cosmetics-s2-tip-box">
            <TipBoxSvg highlighted={dragTool === 'pipette' && !state.pipetteHasTip} lang={lang} />
          </g>

          {/* Waste Bin */}
          <g transform={`translate(${wasteBinPos.x}, ${wasteBinPos.y})`} data-testid="cosmetics-s2-waste-bin">
            <WasteBinSvg lang={lang} />
          </g>

          {/* Sterile L-Spreader Dock */}
          <g transform={`translate(${spreaderHome.x}, ${spreaderHome.y})`}>
            <rect
              x="-38"
              y="-48"
              width="76"
              height="96"
              rx="12"
              fill="#FFFFFF"
              stroke={curAssay.aliquotPlatedOnAgar && !curAssay.platedAndLogged ? '#0284C7' : '#CBD5E1'}
              strokeWidth="1.8"
            />
            <text
              x="0"
              y="40"
              textAnchor="middle"
              fontSize={isAr ? '8.2' : '7.4'}
              fontWeight="800"
              fill="#0369A1"
              direction={isAr ? 'rtl' : 'ltr'}
              unicodeBidi="embed"
            >
              {isAr ? 'ناشر L' : 'L-SPREADER'}
            </text>
            {dragTool !== 'spreader' && (
              <g
                data-testid="cosmetics-s2-spreader"
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvgPt(e);
                  setDragTool('spreader');
                  setDragPos(pt);
                  lastPtRef.current = { x: pt.x, y: pt.y };
                }}
              >
                <LSpreaderSvg />
              </g>
            )}
          </g>

          {/* Micropipette Dock (Horizontal pill on mobile) */}
          <g transform={`translate(${pipetteHome.x}, ${pipetteHome.y})`}>
            {isMobile ? (
              <rect
                x="-110"
                y="-28"
                width="220"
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
              fontSize="7.4"
              fontWeight="800"
              fill="#0F766E"
            >
              {isAr ? 'ماصّة 100 µL (اسحب)' : '100 µL PIPETTE (DRAG)'}
            </text>
            {dragTool !== 'pipette' && (
              <g
                transform="translate(0, -4)"
                data-testid="cosmetics-s2-pipette"
                style={{ cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  safeSetPointerCapture(svgRef.current, e.pointerId);
                  const pt = toSvgPt(e);
                  setDragTool('pipette');
                  setDragPos(pt);
                }}
              >
                <CosmeticsPipetteSvg
                  hasTip={state.pipetteHasTip}
                  cargoColor={cargoColor}
                  volumeLabel="100 µL"
                  horizontal={isMobile}
                />
              </g>
            )}
          </g>

          {/* Active Dragged Tools Layer */}
          {dragTool === 'pipette' && (
            <g transform={`translate(${dragPos.x}, ${dragPos.y - 54})`} pointerEvents="none">
              <CosmeticsPipetteSvg
                hasTip={state.pipetteHasTip}
                cargoColor={cargoColor}
                volumeLabel="100 µL"
              />
            </g>
          )}
          {dragTool === 'spreader' && (
            <g transform={`translate(${dragPos.x - 10}, ${dragPos.y - 18})`} pointerEvents="none">
              <LSpreaderSvg />
            </g>
          )}
        </svg>

        {/* Stage Navigation Banner once all 4 timepoints are logged */}
        {state.completed && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 bg-emerald-950/95 text-white px-4 py-2.5 rounded-2xl shadow-xl border border-emerald-400/50 flex items-center gap-3 max-w-[94%]">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-xs font-extrabold">
              {isAr
                ? 'تم تسجيل منحنيات T0–T28 بالكامل ✓'
                : 'T0–T28 survival curves completely logged ✓'}
            </div>
            <button
              type="button"
              onClick={onAdvanceToScene3}
              data-testid="cosmetics-goto-scene3-btn"
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'المرحلة ٣: قرار ISO 11930' : 'Scene 3: ISO 11930 Verdict'}</span>
              {isAr ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
