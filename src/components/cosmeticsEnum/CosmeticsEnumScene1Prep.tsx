import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Scale } from 'lucide-react';
import {
  CosmCategoryId,
  CosmScene1State,
} from '../../engine/cosmeticsEnumEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import { clientToSvgPoint } from '../../utils/kineticPointer';
import {
  AnalyticalBalanceSvg,
  CosmeticJarSvg,
  CosmEnumSvgDefs,
  EugonTubeSvg,
  MicropipetteSvg,
  SterileSpatulaSvg,
  svgTextDir,
  TipBoxSvg,
  TipWasteBinSvg,
} from './CosmeticsEnumVisuals';

interface CosmeticsEnumScene1Props {
  categoryId: CosmCategoryId;
  state: CosmScene1State;
  onPlaceTube1OnBalance: () => void;
  onTareBalance: () => void;
  onDispenseSample: () => void;
  onVortexTube1: (deltaPct: number) => void;
  onAttachTip: () => void;
  onAspirateTube1: () => void;
  onDispenseTube2: () => void;
  onEjectTip: () => void;
  onShakeTube2: (deltaPct: number) => void;
  onAdvanceToScene2: () => void;
}

type DragKind = 'none' | 'tube1' | 'tube2' | 'spatula' | 'pipette';

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function CosmeticsEnumScene1Prep({
  categoryId,
  state,
  onPlaceTube1OnBalance,
  onTareBalance,
  onDispenseSample,
  onVortexTube1,
  onAttachTip,
  onAspirateTube1,
  onDispenseTube2,
  onEjectTip,
  onShakeTube2,
  onAdvanceToScene2,
}: CosmeticsEnumScene1Props) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragKind, setDragKind] = useState<DragKind>('none');
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [spatulaHasCream, setSpatulaHasCream] = useState(false);

  const lastShakePosRef = useRef<{ x: number; y: number } | null>(null);
  const lastSoundTsRef = useRef(0);

  const vbW = isMobile ? 420 : 960;
  const vbH = isMobile ? 660 : 520;

  // Responsive bench anchors
  const layout = isMobile
    ? {
        balance: { x: 118, y: 156 },
        panTube: { x: 118, y: 102 },
        jar: { x: 318, y: 162 },
        tube1Rack: { x: 122, y: 312 },
        tube2Rack: { x: 298, y: 312 },
        trayY: 400,
        spatulaHome: { x: 92, y: 472 },
        pipetteHome: { x: 215, y: 520 },
        tipBox: { x: 334, y: 472 },
        wasteBin: { x: 334, y: 576 },
      }
    : {
        balance: { x: 196, y: 204 },
        panTube: { x: 196, y: 150 },
        jar: { x: 432, y: 204 },
        tube1Rack: { x: 642, y: 196 },
        tube2Rack: { x: 786, y: 196 },
        trayY: 336,
        spatulaHome: { x: 155, y: 424 },
        pipetteHome: { x: 412, y: 418 },
        tipBox: { x: 618, y: 428 },
        wasteBin: { x: 794, y: 428 },
      };

  // Determine Tube 1 resting coordinates: on balance pan while weighing, else in rack
  const tube1Home =
    state.tube1OnBalance && !state.tube1Homogenized ? layout.panTube : layout.tube1Rack;

  // Dynamic step instruction banner
  const getStepHint = (): string => {
    if (!state.tube1OnBalance) {
      return isAr
        ? '١. اسحب أنبوب Eugon LT 100 (10⁻¹) ذي الكريات الزجاجية وضعه فوق كفّة الميزان التحليلي.'
        : '1. Drag the 10⁻¹ Eugon LT 100 tube (with glass beads) onto the Analytical Balance pan.';
    }
    if (!state.balanceTared) {
      return isAr
        ? '٢. اضغط مفتاح TARE على الميزان لتصفير الوزن (0.00 g) قبل وزن المستحضر.'
        : '2. Tap the TARE switch on the Analytical Balance to zero to 0.00 g.';
    }
    if (!state.sampleWeighed) {
      return isAr
        ? '٣. اسحب الملعقة المعقمة فوق عبوة الكريم لغرف 1.00 g ثم أفلتها فوق أنبوب 10⁻¹ على الميزان.'
        : '3. Drag the Sterile Spatula over the Cosmetic Jar to scoop 1.00 g, then drop it into the 10⁻¹ tube.';
    }
    if (!state.tube1Homogenized) {
      return isAr
        ? `٤. أمسك أنبوب 10⁻¹ ورجّه يميناً ويساراً بقوة لتشتيت المستحلب بالكريات الزجاجية (${state.vortex1Pct}%).`
        : `4. Grab the 10⁻¹ tube and shake side-to-side to disperse the cream with glass beads (${state.vortex1Pct}%).`;
    }
    if (!state.pipetteHasTip && !state.transferToTube2Done) {
      return isAr
        ? '٥. اسحب الماصة (1.0 mL) فوق علبة الأطراف المعقمة لتركيب طرف جديد.'
        : '5. Drag the 1.0 mL Micropipette onto the Sterile Tip Box to attach a fresh tip.';
    }
    if (state.pipetteVolumeMl < 1.0 && !state.transferToTube2Done) {
      return isAr
        ? '٦. اسحب الماصة فوق أنبوب 10⁻¹ المتجانس لسحب 1.0 mL.'
        : '6. Drag the Micropipette over the homogenized 10⁻¹ tube to aspirate 1.0 mL.';
    }
    if (!state.transferToTube2Done) {
      return isAr
        ? '٧. اسحب الماصة المملوءة (1.0 mL) وأفلتها فوق أنبوب 10⁻² لتحضير التخفيف العشري الثاني.'
        : '7. Drag the loaded Micropipette over the 10⁻² tube to dispense 1.0 mL.';
    }
    if (!state.tipEjectedAfterTransfer) {
      return isAr
        ? '٨. اسحب الماصة إلى حاوية الأطراف الحمراء لتفريغ الطرف المستعمل بأمان.'
        : '8. Drag the Micropipette over the red Tip Waste bin to eject the used tip.';
    }
    if (!state.tube2Homogenized) {
      return isAr
        ? `٩. أمسك أنبوب 10⁻² ورجّه جانبياً لمجانسة التخفيف (${state.vortex2Pct}%).`
        : `9. Grab the 10⁻² tube and shake side-to-side to homogenize the dilution (${state.vortex2Pct}%).`;
    }
    return isAr
      ? 'اكتمل التحضير وتحييد المواد الحافظة (10⁻¹ و 10⁻²) ✓ — انتقل الآن للصب عند 45 °C والحضن.'
      : '10⁻¹ Eugon neutralization & 10⁻² dilution complete ✓ — proceed to 45 °C Pour-Plate & Incubation.';
  };

  const startDrag = (kind: DragKind, e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    const svg = svgRef.current;
    if (!svg) return;
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDragKind(kind);
    setDragPos(pt);
    lastShakePosRef.current = pt;
    labAudio.playSoftPop();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragKind === 'none') return;
    const svg = svgRef.current;
    if (!svg) return;
    const pt = clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH);
    setDragPos(pt);

    // Spatula auto-scoops cream when passing over Cosmetic Jar
    if (dragKind === 'spatula' && !spatulaHasCream && !state.sampleWeighed) {
      if (dist(pt.x, pt.y, layout.jar.x, layout.jar.y) < 58) {
        setSpatulaHasCream(true);
        labAudio.playSoftPop();
      }
    }

    // Tube 1 vigorous horizontal shake for glass-bead emulsion dispersion
    if (dragKind === 'tube1' && state.sampleWeighed && !state.tube1Homogenized) {
      const prev = lastShakePosRef.current;
      if (prev) {
        const dx = Math.abs(pt.x - prev.x);
        const dy = Math.abs(pt.y - prev.y);
        const move = dx * 1.15 + dy * 0.45;
        if (move > 8) {
          onVortexTube1(Math.min(18, move * 0.34));
          const now = Date.now();
          if (now - lastSoundTsRef.current > 240) {
            lastSoundTsRef.current = now;
            labAudio.playSoftPop();
          }
          lastShakePosRef.current = pt;
        }
      }
    }

    // Tube 2 shake to homogenize 10⁻² dilution
    if (dragKind === 'tube2' && state.transferToTube2Done && !state.tube2Homogenized) {
      const prev = lastShakePosRef.current;
      if (prev) {
        const dx = Math.abs(pt.x - prev.x);
        const dy = Math.abs(pt.y - prev.y);
        const move = dx * 1.15 + dy * 0.45;
        if (move > 8) {
          onShakeTube2(Math.min(20, move * 0.38));
          const now = Date.now();
          if (now - lastSoundTsRef.current > 240) {
            lastSoundTsRef.current = now;
            labAudio.playSoftPop();
          }
          lastShakePosRef.current = pt;
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragKind === 'none') return;
    const svg = svgRef.current;
    const pt = svg ? clientToSvgPoint(svg, e.clientX, e.clientY, e.pointerType, vbW, vbH) : dragPos;

    if (dragKind === 'tube1') {
      if (!state.tube1OnBalance && dist(pt.x, pt.y, layout.balance.x, layout.balance.y - 24) < 88) {
        onPlaceTube1OnBalance();
      }
    } else if (dragKind === 'spatula') {
      if (spatulaHasCream && dist(pt.x, pt.y, layout.panTube.x, layout.panTube.y) < 76) {
        onDispenseSample();
        setSpatulaHasCream(false);
      } else if (!spatulaHasCream && dist(pt.x, pt.y, layout.jar.x, layout.jar.y) < 62) {
        setSpatulaHasCream(true);
      }
    } else if (dragKind === 'pipette') {
      // Check tip box, tube 1, tube 2, waste bin
      const tipX = pt.x;
      const tipY = pt.y + 42;
      if (!state.pipetteHasTip && dist(tipX, tipY, layout.tipBox.x, layout.tipBox.y) < 68) {
        onAttachTip();
      } else if (
        state.pipetteHasTip &&
        state.pipetteVolumeMl < 1.0 &&
        !state.transferToTube2Done &&
        dist(tipX, tipY, tube1Home.x, tube1Home.y) < 68
      ) {
        onAspirateTube1();
      } else if (
        state.pipetteVolumeMl >= 1.0 &&
        dist(tipX, tipY, layout.tube2Rack.x, layout.tube2Rack.y) < 68
      ) {
        onDispenseTube2();
      } else if (
        state.pipetteHasTip &&
        dist(tipX, tipY, layout.wasteBin.x, layout.wasteBin.y) < 68
      ) {
        onEjectTip();
      }
    }

    setDragKind('none');
    lastShakePosRef.current = null;
  };

  const benchTitle = isAr
    ? 'طاولة تحضير المستحلب والتخفيف (Eugon LT 100 + كريات زجاجية)'
    : 'Emulsion Neutralization & Dilution Bench (Eugon LT 100 + Glass Beads)';
  const trayTitle = isAr ? 'صينية الأدوات المعقمة' : 'Sterile Instrument Tray';

  return (
    <div
      data-testid="cosmetics-enum-scene1"
      data-tour="cosmetics-enum-scene1-bench"
      className="flex-1 min-h-0 flex flex-col bg-slate-50 overflow-hidden"
    >
      {/* Active Instruction Banner */}
      <div className="shrink-0 bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Scale className="w-4 h-4 text-teal-600 shrink-0" />
          <p className="text-xs sm:text-sm font-extrabold text-slate-800 leading-snug line-clamp-2">
            {getStepHint()}
          </p>
        </div>
        {state.completed && (
          <button
            type="button"
            onClick={onAdvanceToScene2}
            data-testid="cosmetics-enum-next-scene2"
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isAr ? 'المرحلة 2: الصب 45 °C' : 'Stage 2: 45 °C Pour-Plate'}</span>
            {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Tactile Interactive SVG Workspace */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${vbW} ${vbH}`}
          direction="ltr"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full max-w-[1040px] touch-none select-none rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs"
        >
          <CosmEnumSvgDefs />

          {/* Top Hero Bench Surface (~58% height) */}
          <rect x="0" y="0" width={vbW} height={layout.trayY} fill="#F8FAFC" />
          <rect x="0" y={layout.trayY - 6} width={vbW} height="6" fill="#E2E8F0" />
          <text
            x={vbW / 2}
            y="22"
            textAnchor="middle"
            fontSize={isMobile ? '11.5' : '13'}
            fontWeight="900"
            fill="#0F172A"
            direction={svgTextDir(benchTitle)}
          >
            {benchTitle}
          </text>

          {/* Bottom Equipment Tray (~42% height) */}
          <rect x="0" y={layout.trayY} width={vbW} height={vbH - layout.trayY} fill="#F1F5F9" />
          <text
            x={vbW / 2}
            y={layout.trayY + 20}
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#475569"
            direction={svgTextDir(trayTitle)}
          >
            {trayTitle}
          </text>

          {/* Rack base behind Tubes */}
          <rect
            x={layout.tube1Rack.x - 42}
            y={layout.tube1Rack.y + 34}
            width={layout.tube2Rack.x - layout.tube1Rack.x + 84}
            height="14"
            rx="5"
            fill="#CBD5E1"
            stroke="#94A3B8"
            strokeWidth="1.2"
          />

          {/* 1. Analytical Balance */}
          <AnalyticalBalanceSvg
            x={layout.balance.x}
            y={layout.balance.y}
            grams={state.weighedGrams}
            tared={state.balanceTared}
            tubeOnPan={state.tube1OnBalance && !state.tube1Homogenized}
            highlightTare={state.tube1OnBalance && !state.balanceTared}
            onTare={onTareBalance}
            isAr={isAr}
          />

          {/* 2. Cosmetic Jar */}
          <CosmeticJarSvg
            x={layout.jar.x}
            y={layout.jar.y}
            categoryId={categoryId}
            highlight={state.balanceTared && !state.sampleWeighed && !spatulaHasCream}
            isAr={isAr}
          />

          {/* 3. Sterile Tip Box & Biohazard Waste Bin */}
          <TipBoxSvg
            x={layout.tipBox.x}
            y={layout.tipBox.y}
            highlight={state.tube1Homogenized && !state.pipetteHasTip && !state.transferToTube2Done}
            isAr={isAr}
          />
          <TipWasteBinSvg
            x={layout.wasteBin.x}
            y={layout.wasteBin.y}
            highlight={state.transferToTube2Done && !state.tipEjectedAfterTransfer}
            isAr={isAr}
          />

          {/* 4. Tube 1 (9 mL Eugon LT 100 + Glass Beads) */}
          <g
            data-testid="scene1-tube-10-1"
            onPointerDown={(e) => startDrag('tube1', e)}
          >
            <EugonTubeSvg
              x={dragKind === 'tube1' ? dragPos.x : tube1Home.x}
              y={dragKind === 'tube1' ? dragPos.y : tube1Home.y}
              code="10⁻¹"
              subLabel={
                state.tube1OnBalance && !state.tube1Homogenized
                  ? undefined
                  : 'Eugon LT 100 (9 mL)'
              }
              hasGlassBeads
              hasCreamDrop={state.sampleWeighed}
              homogenized={state.tube1Homogenized}
              vortexPct={state.vortex1Pct}
              filledMl={state.sampleWeighed ? 10 : 9}
              highlight={
                !state.tube1OnBalance ||
                (state.sampleWeighed && !state.tube1Homogenized) ||
                (state.pipetteHasTip && state.pipetteVolumeMl < 1 && !state.transferToTube2Done)
              }
              dragging={dragKind === 'tube1'}
            />
          </g>

          {/* 5. Tube 2 (9 mL 10⁻² Neutralizer Diluent) */}
          <g
            data-testid="scene1-tube-10-2"
            onPointerDown={(e) => startDrag('tube2', e)}
          >
            <EugonTubeSvg
              x={dragKind === 'tube2' ? dragPos.x : layout.tube2Rack.x}
              y={dragKind === 'tube2' ? dragPos.y : layout.tube2Rack.y}
              code="10⁻²"
              subLabel={isAr ? 'تخفيف 10⁻² (9 mL)' : 'Diluent 10⁻² (9 mL)'}
              hasGlassBeads={false}
              homogenized={state.tube2Homogenized}
              vortexPct={state.vortex2Pct}
              filledMl={state.transferToTube2Done ? 10 : 9}
              highlight={
                state.pipetteVolumeMl >= 1.0 ||
                (state.transferToTube2Done && state.tipEjectedAfterTransfer && !state.tube2Homogenized)
              }
              dragging={dragKind === 'tube2'}
            />
          </g>

          {/* 6. Sterile Spatula */}
          <g
            data-testid="scene1-spatula"
            onPointerDown={(e) => startDrag('spatula', e)}
          >
            <SterileSpatulaSvg
              x={dragKind === 'spatula' ? dragPos.x : layout.spatulaHome.x}
              y={dragKind === 'spatula' ? dragPos.y : layout.spatulaHome.y}
              hasCream={spatulaHasCream}
              dragging={dragKind === 'spatula'}
              label={isAr ? 'ملعقة معقمة (1.0 g)' : 'Sterile Spatula'}
            />
          </g>

          {/* 7. Micropipette (1.0 mL) — rendered last so it floats above tubes when dragged */}
          <g
            data-testid="scene1-pipette"
            onPointerDown={(e) => startDrag('pipette', e)}
          >
            <MicropipetteSvg
              x={dragKind === 'pipette' ? dragPos.x : layout.pipetteHome.x}
              y={dragKind === 'pipette' ? dragPos.y : layout.pipetteHome.y}
              hasTip={state.pipetteHasTip}
              loaded={state.pipetteVolumeMl >= 1.0}
              loadedLabel="1.0 mL"
              dragging={dragKind === 'pipette'}
              highlight={
                state.tube1Homogenized && !state.tipEjectedAfterTransfer
              }
              label={isAr ? 'ماصة دقيقة 1.0 mL' : '1.0 mL Pipette'}
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
