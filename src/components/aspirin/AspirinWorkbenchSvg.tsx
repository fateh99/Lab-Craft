import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AspirinState,
  type AspirinTubeId,
  computeProductOutcome,
} from '../../engine/aspirinEngine';

export interface AspirinWorkbenchSvgProps {
  state: AspirinState;
  isAr: boolean;
  cueActive: boolean;
  onToggleSafety: (field: 'glovesOn' | 'gogglesOn' | 'sashSafe') => void;
  onPourAa: (nextMl: number) => void;
  onToggleAaCap: () => void;
  onDropCatalyst: () => void;
  onToggleFlaskInBath: (inBath: boolean) => void;
  onPourQuenchWater: (nextMl: number, fastSputter: boolean) => void;
  onPourColdDiluteWater: (nextMl: number) => void;
  onToggleFlaskInIce: (inIce: boolean) => void;
  onScratchGlassWall: () => void;
  onSeatFilterPaper: () => void;
  onMoistenFilterPaper: () => void;
  onToggleVacuum: (on: boolean) => void;
  onDisconnectVacuumHose: () => void;
  onPourSlurryToBuchner: () => void;
  onPourIceWash: (nextMl: number) => void;
  onPourHotWash: (nextMl: number) => void;
  onTransferCrudeToBeaker: () => void;
  onPourEthanol: (nextMl: number) => void;
  onPourWarmWater: (nextMl: number) => void;
  onSlowCoolRoomTemp: () => void;
  onShockChillIce: () => void;
  onRecrystIceChill: () => void;
  onFilterRecrystCake: () => void;
  onDropFeCl3: (tubeId: AspirinTubeId) => void;
  onToggleCrudeCompare: () => void;
  onPackCapillary: () => void;
  onInsertCapillaryInMp: () => void;
  onRecordOnset: () => void;
  onRecordClear: () => void;
  onNotifyHint?: (ar: string, en: string) => void;
}

type DragId =
  | null
  | 'aa_bottle'
  | 'h3po4_dropper'
  | 'flask_bath'
  | 'cold_water'
  | 'hot_water'
  | 'glass_rod'
  | 'filter_paper'
  | 'slurry_flask'
  | 'ethanol_bottle'
  | 'warm_water_bottle'
  | 'fecl3_dropper'
  | 'capillary';

function getSvgPoint(
  svg: SVGSVGElement | null,
  clientX: number,
  clientY: number
): { x: number; y: number } {
  if (!svg) return { x: 300, y: 185 };
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 300, y: 185 };
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const inv = ctm.inverse();
  const mapped = pt.matrixTransform(inv);
  return { x: mapped.x, y: mapped.y };
}

export const AspirinWorkbenchSvg: React.FC<AspirinWorkbenchSvgProps> = ({
  state,
  isAr,
  cueActive,
  onToggleSafety,
  onPourAa,
  onToggleAaCap,
  onDropCatalyst,
  onToggleFlaskInBath,
  onPourQuenchWater,
  onPourColdDiluteWater,
  onToggleFlaskInIce,
  onScratchGlassWall,
  onSeatFilterPaper,
  onMoistenFilterPaper,
  onToggleVacuum,
  onDisconnectVacuumHose,
  onPourSlurryToBuchner,
  onPourIceWash,
  onPourHotWash,
  onTransferCrudeToBeaker,
  onPourEthanol,
  onPourWarmWater,
  onSlowCoolRoomTemp,
  onShockChillIce,
  onRecrystIceChill,
  onFilterRecrystCake,
  onDropFeCl3,
  onToggleCrudeCompare,
  onPackCapillary,
  onInsertCapillaryInMp,
  onRecordOnset,
  onRecordClear,
  onNotifyHint,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragId, setDragId] = useState<DragId>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 300, y: 185 });
  const grabRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const isTouchRef = useRef(false);

  // Continuous hold-to-pour loop (Standard B!)
  const [activePour, setActivePour] = useState<DragId>(null);
  const pourRafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const outcome = computeProductOutcome(state);
  const showCue = state.mode === 'training' && cueActive;

  const stopPour = useCallback(() => {
    if (pourRafRef.current !== null) {
      cancelAnimationFrame(pourRafRef.current);
      pourRafRef.current = null;
    }
    lastTsRef.current = null;
    setActivePour(null);
  }, []);

  useEffect(() => {
    return () => stopPour();
  }, [stopPour, state.stage]);

  const startPour = useCallback(
    (id: DragId) => {
      if (!id || pourRafRef.current !== null) return;
      setActivePour(id);
      const tick = (ts: number) => {
        if (lastTsRef.current === null) lastTsRef.current = ts;
        const dt = Math.min(0.08, Math.max(0, (ts - lastTsRef.current) / 1000));
        lastTsRef.current = ts;
        const s = stateRef.current;

        if (id === 'aa_bottle') {
          const ceil = s.mode === 'training' ? 5.0 : 8.5;
          const next = Math.min(ceil, s.aaVolumeMl + 1.8 * dt);
          if (next > s.aaVolumeMl + 0.002) onPourAa(Number(next.toFixed(2)));
        } else if (id === 'cold_water') {
          if (s.quenchWaterMl < 2.0) {
            const nextQ = Math.min(2.0, s.quenchWaterMl + 1.1 * dt);
            onPourQuenchWater(Number(nextQ.toFixed(2)), false);
          } else if (s.coldDiluteWaterMl < 20.0 && !s.slurryPouredToBuchner) {
            const nextD = Math.min(20.0, s.coldDiluteWaterMl + 6.5 * dt);
            onPourColdDiluteWater(Number(nextD.toFixed(1)));
          } else if (s.slurryPouredToBuchner) {
            const ceil = s.mode === 'training' ? 10.0 : 15.0;
            const nextW = Math.min(ceil, s.iceWashMl + 3.4 * dt);
            onPourIceWash(Number(nextW.toFixed(1)));
          }
        } else if (id === 'hot_water') {
          const nextH = Math.min(12.0, s.hotWashMl + 3.6 * dt);
          onPourHotWash(Number(nextH.toFixed(1)));
        } else if (id === 'ethanol_bottle') {
          const ceil = s.mode === 'training' ? 7.0 : 16.0;
          const nextE = Math.min(ceil, s.ethanolMl + 2.4 * dt);
          onPourEthanol(Number(nextE.toFixed(1)));
        } else if (id === 'warm_water_bottle') {
          const ceil = s.mode === 'training' ? 18.0 : 25.0;
          const nextW = Math.min(ceil, s.warmWaterMl + 5.2 * dt);
          onPourWarmWater(Number(nextW.toFixed(1)));
        }

        pourRafRef.current = requestAnimationFrame(tick);
      };
      pourRafRef.current = requestAnimationFrame(tick);
    },
    [onPourAa, onPourColdDiluteWater, onPourEthanol, onPourHotWash, onPourIceWash, onPourQuenchWater, onPourWarmWater]
  );

  const beginDrag = useCallback(
    (e: React.PointerEvent<SVGElement>, id: NonNullable<DragId>, ax: number, ay: number) => {
      e.stopPropagation();
      isTouchRef.current = e.pointerType === 'touch';
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      grabRef.current = { dx: pt.x - ax, dy: pt.y - ay };
      setDragId(id);
      setDragPos({ x: ax, y: ay });
      svgRef.current?.setPointerCapture?.(e.pointerId);
    },
    []
  );

  const handleMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragId) return;
      const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
      const x = pt.x - grabRef.current.dx;
      const y = pt.y - grabRef.current.dy + (isTouchRef.current ? -18 : 0);
      setDragPos({ x, y });

      // Live tilt-and-pour trigger zones
      if (dragId === 'aa_bottle') {
        if (Math.abs(x - 320) < 68 && y < 220) startPour('aa_bottle');
        else if (activePour === 'aa_bottle') stopPour();
      } else if (dragId === 'cold_water') {
        const overFlask = Math.abs(x - 165) < 75 && y < 225;
        const overBuchner = Math.abs(x - 455) < 82 && y < 210;
        if (overFlask || (state.slurryPouredToBuchner && overBuchner)) startPour('cold_water');
        else if (activePour === 'cold_water') stopPour();
      } else if (dragId === 'hot_water') {
        const overBuchner = Math.abs(x - 455) < 82 && y < 210;
        if (overBuchner) startPour('hot_water');
        else if (activePour === 'hot_water') stopPour();
      } else if (dragId === 'ethanol_bottle') {
        if (Math.abs(x - 285) < 74 && y < 225) startPour('ethanol_bottle');
        else if (activePour === 'ethanol_bottle') stopPour();
      } else if (dragId === 'warm_water_bottle') {
        if (Math.abs(x - 285) < 74 && y < 225) startPour('warm_water_bottle');
        else if (activePour === 'warm_water_bottle') stopPour();
      }
    },
    [activePour, dragId, startPour, state.slurryPouredToBuchner, stopPour]
  );

  const handleUp = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (!dragId) return;
      try {
        svgRef.current?.releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      const { x, y } = dragPos;
      stopPour();

      if (dragId === 'h3po4_dropper' && Math.abs(x - 320) < 76 && y < 245) {
        onDropCatalyst();
      } else if (dragId === 'flask_bath' && x > 380 && y > 130) {
        onToggleFlaskInBath(true);
      } else if (dragId === 'glass_rod' && Math.abs(x - 165) < 70 && y > 130) {
        onScratchGlassWall();
      } else if (dragId === 'filter_paper' && Math.abs(x - 455) < 75 && y < 220) {
        onSeatFilterPaper();
      } else if (dragId === 'slurry_flask' && Math.abs(x - 455) < 92 && y < 235) {
        onPourSlurryToBuchner();
      } else if (dragId === 'fecl3_dropper') {
        if (Math.abs(x - 180) < 42 && y < 260) onDropFeCl3('blank');
        else if (Math.abs(x - 300) < 42 && y < 260) onDropFeCl3('salicylic');
        else if (Math.abs(x - 420) < 42 && y < 260) onDropFeCl3('product');
      } else if (dragId === 'capillary') {
        if (x < 240) onPackCapillary();
        else if (x > 260) onInsertCapillaryInMp();
      }

      setDragId(null);
    },
    [dragId, dragPos, onDropCatalyst, onDropFeCl3, onInsertCapillaryInMp, onPackCapillary, onPourSlurryToBuchner, onScratchGlassWall, onSeatFilterPaper, onToggleFlaskInBath, stopPour]
  );

  const renderCue = (x1: number, y1: number, x2: number, y2: number, label: string) => {
    if (!showCue) return null;
    return (
      <g pointerEvents="none" opacity={0.92}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0D9488" strokeWidth={2.4} strokeDasharray="6 4" />
        <circle cx={x1} cy={y1} r={4.5} fill="#0D9488" />
        <rect x={(x1 + x2) / 2 - 50} y={(y1 + y2) / 2 - 20} width={100} height={17} rx={8.5} fill="#0F766E" />
        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 8} textAnchor="middle" fontSize={9} fontWeight={800} fill="#FFFFFF">
          {label}
        </text>
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 1: PPE, Acetic Anhydride Pour, H₃PO₄ Catalyst & Hot-Water Bath       */
  /* -------------------------------------------------------------------------- */
  const renderReactStage = () => {
    const aaPos = dragId === 'aa_bottle' ? { x: dragPos.x, y: dragPos.y, rot: activePour === 'aa_bottle' ? 60 : 0 } : { x: 96, y: 185, rot: 0 };
    const catPos = dragId === 'h3po4_dropper' ? { x: dragPos.x, y: dragPos.y } : { x: 186, y: 196 };
    const flaskPos = dragId === 'flask_bath' ? { x: dragPos.x, y: dragPos.y } : state.flaskInBath ? { x: 472, y: 205 } : { x: 320, y: 222 };
    const overheated = state.bathTempC > 92;
    const warmOptimal = state.bathTempC >= 70 && state.bathTempC <= 85;

    return (
      <g>
        <rect x={12} y={12} width={576} height={356} rx={14} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />
        <rect x={12} y={12} width={576} height={34} rx={14} fill="#1E293B" />
        <rect x={12} y={30} width={576} height={16} fill="#1E293B" />

        {/* Safety PPE Strip in Hood Header */}
        {([
          ['glovesOn', isAr ? 'قفازات' : 'Gloves', 95],
          ['gogglesOn', isAr ? 'نظارات' : 'Goggles', 195],
          ['sashSafe', isAr ? 'زجاج الخزانة' : 'Sash', 305],
        ] as ['glovesOn' | 'gogglesOn' | 'sashSafe', string, number][]).map(([field, lbl, cx]) => (
          <g key={field} style={{ cursor: 'pointer' }} onClick={() => onToggleSafety(field)}>
            <rect
              x={cx - 42}
              y={19}
              width={84}
              height={20}
              rx={10}
              fill={state[field] ? '#059669' : '#DC2626'}
            />
            <text x={cx} y={32.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#FFFFFF">
              {state[field] ? '✓ ' : '⚠ '}
              {lbl}
            </text>
          </g>
        ))}

        {/* Bench deck */}
        <rect x={24} y={288} width={552} height={68} rx={8} fill="#E2E8F0" stroke="#CBD5E1" />

        {/* Pouring stream from Acetic anhydride bottle */}
        {activePour === 'aa_bottle' && (
          <path
            d={`M ${aaPos.x + 28} ${aaPos.y + 18} Q 320 ${aaPos.y + 42} 320 245`}
            fill="none"
            stroke="#0284C7"
            strokeWidth={5}
            strokeLinecap="round"
            opacity={0.75}
          />
        )}

        {/* Hot-Water Bath (right) */}
        <g>
          <rect x={398} y={176} width={148} height={116} rx={12} fill="#FFFFFF" stroke="#475569" strokeWidth={2.5} />
          <rect
            x={403}
            y={202}
            width={138}
            height={85}
            rx={6}
            fill={overheated ? '#FECACA' : warmOptimal ? '#FEF08A' : '#BAE6FD'}
            fillOpacity={0.76}
          />
          <text x={472} y={312} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#0F172A">
            {isAr ? 'حمام الماء الساخن' : 'Hot-Water Bath'}
          </text>
          <text
            x={472}
            y={328}
            textAnchor="middle"
            fontSize={10}
            fontWeight={900}
            fill={overheated ? '#DC2626' : warmOptimal ? '#047857' : '#0369A1'}
            direction="ltr"
          >
            {state.bathTempC} °C • {state.reactionTimeMin.toFixed(1)} min
          </text>
          {/* Steam puffs when warm/overheated */}
          {state.bathTempC >= 65 && (
            <g opacity={overheated ? 0.78 : 0.42} stroke={overheated ? '#DC2626' : '#64748B'} strokeWidth={2} fill="none" strokeLinecap="round">
              <path d="M442,168 Q436,154 444,142" />
              <path d="M472,164 Q466,148 474,134" />
              <path d="M502,168 Q496,154 504,142" />
            </g>
          )}
        </g>

        {/* Draggable 125 mL Erlenmeyer Reaction Flask */}
        <g
          transform={`translate(${flaskPos.x}, ${flaskPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'flask_bath', flaskPos.x, flaskPos.y)}
        >
          <path
            d="M-16,-56 L16,-56 L16,-14 L46,54 C49,62 44,68 35,68 L-35,68 C-44,68 -49,62 -46,54 L-16,-14 Z"
            fill="#FFFFFF"
            fillOpacity={0.86}
            stroke="#334155"
            strokeWidth={2.4}
          />
          {/* Solid salicylic powder + liquid level */}
          {state.saTransferredToFlask && (
            <ellipse cx={0} cy={58} rx={28} ry={6} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.2} />
          )}
          {state.aaVolumeMl > 0 && (
            <path
              d="M-24,18 L24,18 L43,56 C45,62 41,66 34,66 L-34,66 C-41,66 -45,62 -43,56 Z"
              fill={overheated ? '#FDE68A' : '#BAE6FD'}
              fillOpacity={0.78}
            />
          )}
          <text x={0} y={85} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#0F172A" direction="ltr">
            125 mL Flask
          </text>
        </g>

        {/* Draggable Acetic Anhydride Bottle */}
        <g
          transform={`translate(${aaPos.x}, ${aaPos.y}) rotate(${aaPos.rot})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'aa_bottle', aaPos.x, aaPos.y)}
        >
          <rect x={-28} y={-20} width={56} height={88} rx={9} fill="#FFFBEB" stroke="#92400E" strokeWidth={2} />
          <rect x={-25} y={8} width={50} height={57} rx={6} fill="#BAE6FD" opacity={0.82} />
          <rect x={-12} y={-38} width={24} height={20} rx={3} fill="#E2E8F0" stroke="#475569" strokeWidth={1.8} />
          {state.aaBottleCapped && (
            <rect
              x={-15}
              y={-48}
              width={30}
              height={12}
              rx={3}
              fill="#0284C7"
              stroke="#0F172A"
              strokeWidth={1}
              onClick={(e) => {
                e.stopPropagation();
                onToggleAaCap();
              }}
            />
          )}
          <text x={0} y={24} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#0F172A" direction="ltr">
            (CH₃CO)₂O
          </text>
          <text x={0} y={40} textAnchor="middle" fontSize={9} fontWeight={800} fill="#0369A1" direction="ltr">
            {state.aaVolumeMl.toFixed(1)}
            {state.mode === 'training' ? '/5.0' : ''} mL
          </text>
        </g>
        {/* Cap warning toggle */}
        {!state.aaBottleCapped && (
          <g style={{ cursor: 'pointer' }} onClick={() => onToggleAaCap()}>
            <rect x={54} y={272} width={84} height={20} rx={10} fill="#F59E0B" />
            <text x={96} y={285.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#0F172A">
              {isAr ? 'أغلق الغطاء!' : 'Recap bottle'}
            </text>
          </g>
        )}

        {/* Draggable 85% H₃PO₄ Catalyst Dropper */}
        <g
          transform={`translate(${catPos.x}, ${catPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'h3po4_dropper', catPos.x, catPos.y)}
          onClick={() => onDropCatalyst()}
        >
          <rect x={-24} y={-10} width={48} height={68} rx={8} fill="#FFFFFF" stroke="#4F46E5" strokeWidth={2} />
          <rect x={-9} y={-28} width={18} height={20} rx={4} fill="#4F46E5" />
          <text x={0} y={20} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#312E81" direction="ltr">
            H₃PO₄
          </text>
          <text x={0} y={35} textAnchor="middle" fontSize={9} fontWeight={800} fill="#4338CA" direction="ltr">
            {state.catalystDrops}/5 dr
          </text>
        </g>

        {!state.saTransferredToFlask &&
          renderCue(320, 140, 320, 195, isAr ? 'زن الساليسيليك أولاً' : 'Weigh SA first')}
        {state.saTransferredToFlask &&
          state.aaVolumeMl < 4.8 &&
          renderCue(120, 165, 310, 165, isAr ? 'اسكب 5.0 mL' : 'Pour 5.0 mL')}
        {state.aaVolumeMl >= 4.8 &&
          state.catalystDrops < 5 &&
          renderCue(186, 172, 316, 172, isAr ? 'أضف 5 قطرات' : '5 drops H₃PO₄')}
        {state.catalystDrops >= 5 &&
          !state.flaskInBath &&
          renderCue(348, 215, 456, 215, isAr ? 'ضع بالحمام' : 'Place in bath')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 2: Quench, Ice Bath & Büchner Vacuum Filtration                      */
  /* -------------------------------------------------------------------------- */
  const renderFilterStage = () => {
    const coldPos = dragId === 'cold_water' ? { x: dragPos.x, y: dragPos.y, rot: activePour === 'cold_water' ? 56 : 0 } : { x: 76, y: 120, rot: 0 };
    const hotPos = dragId === 'hot_water' ? { x: dragPos.x, y: dragPos.y, rot: activePour === 'hot_water' ? 56 : 0 } : { x: 76, y: 224, rot: 0 };
    const flaskPos = dragId === 'slurry_flask' ? { x: dragPos.x, y: dragPos.y } : { x: 222, y: 215 };
    const rodPos = dragId === 'glass_rod' ? { x: dragPos.x, y: dragPos.y } : { x: 312, y: 162 };

    return (
      <g>
        <rect x={12} y={12} width={576} height={356} rx={14} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.5} />
        <rect x={24} y={288} width={552} height={68} rx={8} fill="#E2E8F0" stroke="#CBD5E1" />

        {/* Ice-water cooling flask + crystals */}
        <g
          transform={`translate(${flaskPos.x}, ${flaskPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'slurry_flask', flaskPos.x, flaskPos.y)}
        >
          {state.flaskInIceBath && (
            <rect x={-56} y={24} width={112} height={54} rx={10} fill="#E0F2FE" stroke="#0284C7" strokeWidth={2} />
          )}
          <path
            d="M-16,-56 L16,-56 L16,-14 L46,54 C49,62 44,68 35,68 L-35,68 C-44,68 -49,62 -46,54 L-16,-14 Z"
            fill="#FFFFFF"
            fillOpacity={0.9}
            stroke="#334155"
            strokeWidth={2.2}
          />
          <path d="M-30,28 L30,28 L42,58 L-42,58 Z" fill="#BAE6FD" fillOpacity={0.75} />
          {/* Precipitated crystal needles */}
          {state.crystalsPrecipitatedPct > 10 && (
            <g stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round">
              <line x1={-22} y1={52} x2={-4} y2={42} />
              <line x1={0} y1={56} x2={18} y2={44} />
              <line x1={-12} y1={58} x2={8} y2={49} />
            </g>
          )}
          <text x={0} y={92} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#0F172A">
            {isAr ? `ترسيب: ${Math.round(state.crystalsPrecipitatedPct)}%` : `Crystals: ${Math.round(state.crystalsPrecipitatedPct)}%`}
          </text>
        </g>

        {/* Glass stirring rod (scratch wall to nucleate!) */}
        <g
          transform={`translate(${rodPos.x}, ${rodPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'glass_rod', rodPos.x, rodPos.y)}
          onClick={() => onScratchGlassWall()}
        >
          <rect x={-16} y={-28} width={32} height={70} rx={8} fill="#E0F2FE" fillOpacity={0.6} stroke="#0284C7" strokeWidth={1.2} />
          <line x1={-4} y1={-18} x2={4} y2={26} stroke="#0F172A" strokeWidth={3} strokeLinecap="round" />
          <text x={0} y={54} textAnchor="middle" fontSize={8} fontWeight={800} fill="#0369A1">
            {isAr ? 'قضيب' : 'Rod'}
          </text>
        </g>

        {/* Ice bath toggle */}
        <g style={{ cursor: 'pointer' }} onClick={() => onToggleFlaskInIce(!state.flaskInIceBath)}>
          <rect x={166} y={322} width={112} height={26} rx={10} fill={state.flaskInIceBath ? '#0284C7' : '#FFFFFF'} stroke="#0284C7" strokeWidth={1.5} />
          <text x={222} y={338.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={state.flaskInIceBath ? '#FFFFFF' : '#0369A1'}>
            {isAr ? 'حمام ثلج 0–4 °C' : 'Ice Bath 0–4 °C'}
          </text>
        </g>

        {/* Pour streams */}
        {activePour === 'cold_water' && (
          <path d={`M ${coldPos.x + 26} ${coldPos.y + 10} Q ${state.slurryPouredToBuchner ? 455 : 222} ${coldPos.y + 20} ${state.slurryPouredToBuchner ? 455 : 222} 195`} fill="none" stroke="#0EA5E9" strokeWidth={4.5} strokeLinecap="round" />
        )}
        {activePour === 'hot_water' && (
          <path d={`M ${hotPos.x + 26} ${hotPos.y + 10} Q 455 ${hotPos.y - 10} 455 182`} fill="none" stroke="#F97316" strokeWidth={5} strokeLinecap="round" />
        )}

        {/* ICE-COLD Wash Bottle */}
        <g
          transform={`translate(${coldPos.x}, ${coldPos.y}) rotate(${coldPos.rot})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'cold_water', coldPos.x, coldPos.y)}
        >
          <rect x={-26} y={-24} width={52} height={68} rx={9} fill="#E0F2FE" stroke="#0284C7" strokeWidth={2} />
          <text x={0} y={4} textAnchor="middle" fontSize={9} fontWeight={900} fill="#0369A1" direction="ltr">ICE DI</text>
          <text x={0} y={19} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#0F172A" direction="ltr">0–4 °C</text>
          <text x={0} y={33} textAnchor="middle" fontSize={8} fontWeight={800} fill="#0284C7" direction="ltr">
            {state.quenchWaterMl.toFixed(0)}+{state.coldDiluteWaterMl.toFixed(0)} mL
          </text>
        </g>

        {/* HOT WATER Wash Bottle (Critical TRAP!) */}
        <g
          transform={`translate(${hotPos.x}, ${hotPos.y}) rotate(${hotPos.rot})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'hot_water', hotPos.x, hotPos.y)}
        >
          <rect x={-26} y={-24} width={52} height={68} rx={9} fill="#FFEDD5" stroke="#EA580C" strokeWidth={2} />
          <text x={0} y={4} textAnchor="middle" fontSize={9} fontWeight={900} fill="#9A3412" direction="ltr">HOT DI</text>
          <text x={0} y={19} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#C2410C" direction="ltr">~70 °C</text>
          {state.hotWashMl > 0 && (
            <text x={0} y={33} textAnchor="middle" fontSize={8} fontWeight={900} fill="#DC2626" direction="ltr">
              -{state.hotWashMl.toFixed(1)} mL!
            </text>
          )}
        </g>

        {/* Büchner Vacuum Filtration Assembly (right) */}
        <g>
          {/* Side-arm filter flask */}
          <path d="M438,180 L472,180 L472,210 L504,282 C506,288 501,292 492,292 L418,292 C409,292 404,288 406,282 L438,210 Z" fill="#FFFFFF" stroke="#334155" strokeWidth={2.4} />
          {/* Side-arm vacuum hose */}
          <path
            d={state.vacuumHoseDisconnectedBeforeOff ? 'M476,220 L516,220' : 'M476,220 L558,220 L558,284'}
            fill="none"
            stroke="#475569"
            strokeWidth={4}
            strokeLinecap="round"
          />
          {/* Funnel top */}
          <path d="M412,138 L498,138 L484,182 L426,182 Z" fill="#FFFFFF" stroke="#334155" strokeWidth={2.4} />
          {/* Filter paper inside funnel */}
          {state.buchnerPaperSeated && (
            <rect
              x={424}
              y={162}
              width={62}
              height={7}
              rx={3}
              fill={state.buchnerPaperMoistened ? '#BAE6FD' : '#FEF9C3'}
              stroke="#64748B"
              strokeWidth={1.3}
            />
          )}
          {/* White Aspirin filter cake (shrinks dramatically if washed with HOT water!) */}
          {state.slurryPouredToBuchner && (
            <ellipse
              cx={455}
              cy={156}
              rx={Math.max(8, 28 - state.hotWashMl * 1.9)}
              ry={Math.max(3, 8 - state.hotWashMl * 0.45)}
              fill="#FFFFFF"
              stroke="#94A3B8"
              strokeWidth={1.5}
            />
          )}
          {/* Controls under Büchner */}
          <g style={{ cursor: 'pointer' }} onClick={() => onSeatFilterPaper()}>
            <rect x={378} y={300} width={52} height={24} rx={7} fill={state.buchnerPaperSeated ? '#059669' : '#FFFFFF'} stroke="#059669" />
            <text x={404} y={315.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={state.buchnerPaperSeated ? '#FFFFFF' : '#065F46'}>
              {isAr ? 'ورقة' : 'Paper'}
            </text>
          </g>
          <g style={{ cursor: 'pointer' }} onClick={() => onMoistenFilterPaper()}>
            <rect x={436} y={300} width={52} height={24} rx={7} fill={state.buchnerPaperMoistened ? '#0284C7' : '#FFFFFF'} stroke="#0284C7" />
            <text x={462} y={315.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={state.buchnerPaperMoistened ? '#FFFFFF' : '#0369A1'}>
              {isAr ? 'تبليل' : 'Seal'}
            </text>
          </g>
          <g style={{ cursor: 'pointer' }} onClick={() => onDisconnectVacuumHose()}>
            <rect x={494} y={300} width={66} height={24} rx={7} fill={state.vacuumHoseDisconnectedBeforeOff ? '#475569' : '#FFFFFF'} stroke="#475569" />
            <text x={527} y={315.5} textAnchor="middle" fontSize={8} fontWeight={800} fill={state.vacuumHoseDisconnectedBeforeOff ? '#FFFFFF' : '#334155'}>
              {isAr ? 'فصل خرطوم' : 'Vent hose'}
            </text>
          </g>
          <g style={{ cursor: 'pointer' }} onClick={() => onToggleVacuum(!state.vacuumOn)}>
            <rect x={410} y={330} width={114} height={24} rx={8} fill={state.vacuumOn ? '#0284C7' : '#0F172A'} />
            <text x={467} y={345.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#FFFFFF">
              {state.vacuumOn ? (isAr ? 'تفريغ ON' : 'Vacuum ON') : (isAr ? 'تشغيل التفريغ' : 'Vacuum OFF')}
            </text>
          </g>
        </g>

        {!state.buchnerPaperSeated &&
          renderCue(404, 290, 455, 170, isAr ? 'ثبّت ورقة الترشيح' : 'Seat filter paper')}
        {state.buchnerPaperSeated &&
          !state.slurryPouredToBuchner &&
          renderCue(256, 198, 438, 152, isAr ? 'اسكب المعلّق' : 'Pour slurry')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 3: Recrystallization (Ethanol / Warm Water) & Drying Oven            */
  /* -------------------------------------------------------------------------- */
  const renderRecrystStage = () => {
    const etohPos = dragId === 'ethanol_bottle' ? { x: dragPos.x, y: dragPos.y, rot: activePour === 'ethanol_bottle' ? 56 : 0 } : { x: 86, y: 128, rot: 0 };
    const wwPos = dragId === 'warm_water_bottle' ? { x: dragPos.x, y: dragPos.y, rot: activePour === 'warm_water_bottle' ? 56 : 0 } : { x: 86, y: 234, rot: 0 };
    const ovenDanger = state.ovenTempC > 100;

    return (
      <g>
        <rect x={12} y={12} width={576} height={356} rx={14} fill="#F1F5F9" stroke="#CBD5E1" strokeWidth={1.5} />
        <rect x={24} y={292} width={552} height={64} rx={8} fill="#E2E8F0" stroke="#CBD5E1" />

        {activePour === 'ethanol_bottle' && (
          <path d={`M ${etohPos.x + 26} ${etohPos.y + 8} Q 285 ${etohPos.y + 18} 285 205`} fill="none" stroke="#8B5CF6" strokeWidth={4.5} strokeLinecap="round" />
        )}
        {activePour === 'warm_water_bottle' && (
          <path d={`M ${wwPos.x + 26} ${wwPos.y + 8} Q 285 ${wwPos.y - 10} 285 205`} fill="none" stroke="#0EA5E9" strokeWidth={4.5} strokeLinecap="round" />
        )}

        {/* 95% Ethanol bottle */}
        <g
          transform={`translate(${etohPos.x}, ${etohPos.y}) rotate(${etohPos.rot})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'ethanol_bottle', etohPos.x, etohPos.y)}
        >
          <rect x={-30} y={-24} width={60} height={70} rx={9} fill="#F5F3FF" stroke="#7C3AED" strokeWidth={2} />
          <text x={0} y={4} textAnchor="middle" fontSize={9} fontWeight={900} fill="#5B21B6" direction="ltr">95% EtOH</text>
          <text x={0} y={20} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#6D28D9" direction="ltr">
            {state.ethanolMl.toFixed(1)} mL
          </text>
        </g>

        {/* Warm DI water bottle */}
        <g
          transform={`translate(${wwPos.x}, ${wwPos.y}) rotate(${wwPos.rot})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'warm_water_bottle', wwPos.x, wwPos.y)}
        >
          <rect x={-30} y={-24} width={60} height={70} rx={9} fill="#E0F2FE" stroke="#0284C7" strokeWidth={2} />
          <text x={0} y={4} textAnchor="middle" fontSize={9} fontWeight={900} fill="#0369A1" direction="ltr">Warm DI</text>
          <text x={0} y={20} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#0284C7" direction="ltr">
            {state.warmWaterMl.toFixed(1)} mL
          </text>
        </g>

        {/* Central Recrystallization Beaker */}
        <g transform="translate(285, 200)">
          <rect x={-58} y={-68} width={116} height={152} rx={8} fill="#FFFFFF" fillOpacity={0.9} stroke="#334155" strokeWidth={2.5} />
          <rect
            x={-54}
            y={Math.max(-22, 74 - (state.ethanolMl + state.warmWaterMl) * 3.4)}
            width={108}
            height={Math.min(96, (state.ethanolMl + state.warmWaterMl) * 3.4)}
            rx={4}
            fill={state.slowCooledRoomTemp ? '#DBEAFE' : '#BAE6FD'}
            fillOpacity={0.78}
          />
          {/* Needles appear when slow cooled! */}
          {state.slowCooledRoomTemp && (
            <g stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round">
              <line x1={-32} y1={52} x2={-8} y2={24} />
              <line x1={-10} y1={60} x2={22} y2={30} />
              <line x1={8} y1={62} x2={34} y2={42} />
              <line x1={-24} y1={64} x2={2} y2={48} />
            </g>
          )}
          {/* Clumps if shock chilled! */}
          {state.shockChilledError && (
            <g fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.2}>
              <circle cx={-16} cy={56} r={11} />
              <circle cx={14} cy={58} r={13} />
            </g>
          )}
          <text x={0} y={102} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0F172A">
            {isAr ? 'دورق إعادة التبلور' : 'Recryst. Beaker'}
          </text>
        </g>

        {/* Action controls beneath beaker */}
        <g style={{ cursor: 'pointer' }} onClick={() => onTransferCrudeToBeaker()}>
          <rect x={166} y={322} width={66} height={26} rx={8} fill={state.crudeTransferredToBeaker ? '#059669' : '#0F172A'} />
          <text x={199} y={338.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#FFFFFF">
            {isAr ? 'نقل الكعكة' : 'Add crude'}
          </text>
        </g>
        <g style={{ cursor: 'pointer' }} onClick={() => onSlowCoolRoomTemp()}>
          <rect x={238} y={322} width={72} height={26} rx={8} fill={state.slowCooledRoomTemp ? '#0284C7' : '#FFFFFF'} stroke="#0284C7" />
          <text x={274} y={338.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={state.slowCooledRoomTemp ? '#FFFFFF' : '#0369A1'}>
            {isAr ? 'تبريد بطيء' : 'Slow cool'}
          </text>
        </g>
        <g style={{ cursor: 'pointer' }} onClick={() => onShockChillIce()}>
          <rect x={316} y={322} width={70} height={26} rx={8} fill={state.shockChilledError ? '#DC2626' : '#FFFFFF'} stroke="#DC2626" />
          <text x={351} y={338.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={state.shockChilledError ? '#FFFFFF' : '#B91C1C'}>
            {isAr ? 'ثلج فوري!' : 'Shock ice'}
          </text>
        </g>

        {/* Right: Drying Oven / Desiccator */}
        <g>
          <rect x={410} y={98} width={154} height={192} rx={12} fill="#FFFFFF" stroke={ovenDanger ? '#DC2626' : '#475569'} strokeWidth={2.5} />
          <rect x={424} y={136} width={126} height={106} rx={8} fill={ovenDanger ? '#FEE2E2' : '#FEF9C3'} stroke="#94A3B8" strokeWidth={1.5} />
          <text x={487} y={124} textAnchor="middle" fontSize={10} fontWeight={900} fill="#0F172A">
            {isAr ? 'فرن التجفيف' : 'Drying Oven'}
          </text>
          <text x={487} y={190} textAnchor="middle" fontSize={15} fontWeight={900} fill={ovenDanger ? '#DC2626' : '#B45309'} direction="ltr">
            {state.ovenTempC} °C
          </text>
          <text x={487} y={210} textAnchor="middle" fontSize={10} fontWeight={800} fill="#334155" direction="ltr">
            Dry: {state.ovenDriedMinutes.toFixed(0)} min
          </text>
          <g style={{ cursor: 'pointer' }} onClick={() => { onRecrystIceChill(); onFilterRecrystCake(); }}>
            <rect x={426} y={252} width={122} height={26} rx={8} fill={state.recrystFiltered ? '#059669' : '#0F172A'} />
            <text x={487} y={268.5} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#FFFFFF">
              {state.recrystFiltered ? (isAr ? 'مرشّحة بالفرن ✓' : 'In oven ✓') : (isAr ? 'ترشيح وإدخال الفرن' : 'Filter & dry')}
            </text>
          </g>
        </g>

        {!state.crudeTransferredToBeaker &&
          renderCue(199, 316, 260, 224, isAr ? 'انقل الكعكة الخام' : 'Transfer crude')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 4: FeCl₃ Colorimetric Purity Tubes (Blank / SA / Product)            */
  /* -------------------------------------------------------------------------- */
  const renderPurityStage = () => {
    const dropPos = dragId === 'fecl3_dropper' ? { x: dragPos.x, y: dragPos.y } : { x: 82, y: 170 };
    const tubeFill = {
      blank: state.fecl3DropsAdded.blank > 0 ? '#EAB308' : '#E2E8F0',
      salicylic: state.fecl3DropsAdded.salicylic > 0 ? '#581C87' : '#E2E8F0',
      product:
        state.fecl3DropsAdded.product > 0
          ? state.compareCrudeInTube
            ? outcome.crudeFecl3Hex
            : outcome.fecl3Hex
          : '#E2E8F0',
    };

    return (
      <g>
        <rect x={12} y={12} width={576} height={356} rx={14} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.5} />
        <rect x={140} y={282} width={356} height={22} rx={7} fill="#475569" />

        {/* 1% w/v FeCl₃ Dropper Bottle */}
        <g
          transform={`translate(${dropPos.x}, ${dropPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'fecl3_dropper', dropPos.x, dropPos.y)}
        >
          <rect x={-32} y={-20} width={64} height={84} rx={10} fill="#FEF3C7" stroke="#B45309" strokeWidth={2} />
          <rect x={-10} y={-40} width={20} height={22} rx={5} fill="#78350F" />
          <text x={0} y={14} textAnchor="middle" fontSize={10} fontWeight={900} fill="#78350F" direction="ltr">FeCl₃</text>
          <text x={0} y={30} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#92400E" direction="ltr">1.0% w/v</text>
        </g>

        {/* Three Side-by-Side Test Tubes */}
        {([
          ['blank', 190, isAr ? 'شاهد (EtOH)' : 'Blank (EtOH)'],
          ['salicylic', 318, isAr ? 'ساليسيليك (+)' : 'Salicylic (+)'],
          ['product', 446, state.compareCrudeInTube ? (isAr ? 'أسبرين خام' : 'Crude ASA') : (isAr ? 'أسبرين منقّى' : 'Pure ASA')],
        ] as [AspirinTubeId, number, string][]).map(([tid, cx, lbl]) => (
          <g
            key={tid}
            style={{ cursor: 'pointer' }}
            onClick={() => onDropFeCl3(tid)}
          >
            <rect x={cx - 26} y={92} width={52} height={192} rx={26} fill="#FFFFFF" stroke="#334155" strokeWidth={2.5} />
            <path
              d={`M ${cx - 22},178 L ${cx + 22},178 L ${cx + 22},258 C ${cx + 22},272 ${cx + 12},280 ${cx},280 C ${cx - 12},280 ${cx - 22},272 ${cx - 22},258 Z`}
              fill={tubeFill[tid]}
              fillOpacity={0.9}
            />
            <text x={cx} y={76} textAnchor="middle" fontSize={10} fontWeight={800} fill="#0F172A">
              {lbl}
            </text>
            <text x={cx} y={322} textAnchor="middle" fontSize={9} fontWeight={800} fill="#475569" direction="ltr">
              {state.fecl3DropsAdded[tid]} dr
            </text>
          </g>
        ))}

        {/* Toggle Crude vs Recrystallized in Tube 3 */}
        <g style={{ cursor: 'pointer' }} onClick={() => onToggleCrudeCompare()}>
          <rect x={378} y={334} width={136} height={24} rx={8} fill="#7C3AED" />
          <text x={446} y={349.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#FFFFFF">
            {state.compareCrudeInTube ? (isAr ? 'عرض الناتج المنقّى' : 'Show recrystallized') : (isAr ? 'مقارنة بالخام' : 'Compare crude')}
          </text>
        </g>

        {state.fecl3DropsAdded.product === 0 &&
          renderCue(114, 150, 440, 120, isAr ? 'أضف FeCl₃ لكل أنبوب' : 'Drop FeCl₃ into tubes')}
      </g>
    );
  };

  /* -------------------------------------------------------------------------- */
  /* STAGE 5: Capillary Packing & Melting Point Apparatus Magnifier             */
  /* -------------------------------------------------------------------------- */
  const renderMpStage = () => {
    const capPos = dragId === 'capillary' ? { x: dragPos.x, y: dragPos.y } : { x: 112, y: 205 };
    const t = state.mpTempC;
    const meltFrac =
      t <= outcome.observedOnsetC
        ? 0
        : t >= outcome.observedClearC
        ? 1
        : (t - outcome.observedOnsetC) / Math.max(0.5, outcome.observedClearC - outcome.observedOnsetC);

    return (
      <g>
        <rect x={12} y={12} width={576} height={356} rx={14} fill="#0F172A" stroke="#334155" strokeWidth={1.5} />

        {/* Left: Capillary Packing Bench */}
        <rect x={32} y={48} width={164} height={284} rx={12} fill="#1E293B" stroke="#475569" strokeWidth={1.5} />
        <text x={114} y={76} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#E2E8F0">
          {isAr ? 'تعبئة الأنبوب الشعري' : 'Capillary Packing'}
        </text>
        {/* Powder mound */}
        <path d="M56,294 Q114,252 172,294 Z" fill="#F8FAFC" />
        {/* Draggable capillary */}
        <g
          transform={`translate(${capPos.x}, ${capPos.y})`}
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => beginDrag(e, 'capillary', capPos.x, capPos.y)}
          onClick={() => onPackCapillary()}
        >
          <rect x={-10} y={-52} width={20} height={106} rx={5} fill="#E2E8F0" fillOpacity={0.35} stroke="#CBD5E1" strokeWidth={2} />
          {state.capillaryPackedMm > 0 && (
            <rect
              x={-8}
              y={52 - Math.min(28, state.capillaryPackedMm * 9)}
              width={16}
              height={Math.min(28, state.capillaryPackedMm * 9)}
              fill="#FFFFFF"
            />
          )}
        </g>
        <text x={114} y={316} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#BAE6FD" direction="ltr">
          Packed: {state.capillaryPackedMm.toFixed(1)} mm (2–3 mm)
        </text>

        {/* Right: Digital Melting-Point Apparatus with Live Circular Magnifier! */}
        <rect x={228} y={48} width={332} height={284} rx={14} fill="#1E293B" stroke="#475569" strokeWidth={2} />
        {/* Digital temp screen */}
        <rect x={262} y={72} width={132} height={46} rx={10} fill="#020617" stroke="#334155" strokeWidth={2} />
        <text x={328} y={103} textAnchor="middle" fontSize={22} fontWeight={900} fill={meltFrac >= 1 ? '#6EE7B7' : meltFrac > 0 ? '#FDE047' : '#38BDF8'} direction="ltr">
          {state.mpTempC.toFixed(1)} °C
        </text>
        <text x={328} y={138} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#94A3B8" direction="ltr">
          Ramp: {state.mpRampRateCPerMin.toFixed(1)} °C/min
        </text>

        {/* Circular Optical Magnifier Viewport */}
        <circle cx={468} cy={176} r={74} fill="#020617" stroke="#94A3B8" strokeWidth={4} />
        <clipPath id="mpLensClip">
          <circle cx={468} cy={176} r={70} />
        </clipPath>
        <g clipPath="url(#mpLensClip)">
          {/* Magnified capillary glass column */}
          <rect x={446} y={106} width={44} height={140} fill="#334155" fillOpacity={0.35} stroke="#CBD5E1" strokeWidth={2} />
          {/* Clear melted liquid meniscus rising */}
          {meltFrac > 0 && (
            <rect
              x={448}
              y={230 - meltFrac * 68}
              width={40}
              height={meltFrac * 68}
              fill="#7DD3FC"
              fillOpacity={0.55}
            />
          )}
          {/* Solid white powder crystals shrinking as meltFrac -> 1 */}
          {meltFrac < 1 && (
            <g opacity={1 - meltFrac * 0.92}>
              <rect x={450} y={168 + meltFrac * 42} width={36} height={60 * (1 - meltFrac * 0.72)} rx={6} fill="#FFFFFF" />
            </g>
          )}
        </g>
        <text x={468} y={268} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#E2E8F0">
          {meltFrac === 0
            ? isAr ? 'مسحوق صلب' : 'Solid crystals'
            : meltFrac < 1
            ? isAr ? 'بداية الانصهار (قطرة!)' : 'Melting (sweating!)'
            : isAr ? 'سائل رائق تماماً' : 'Clear meniscus'}
        </text>

        {/* Record Onset / Clear Tap Buttons inside Apparatus Panel */}
        <g style={{ cursor: 'pointer' }} onClick={() => onRecordOnset()}>
          <rect x={252} y={168} width={118} height={34} rx={10} fill="#D97706" />
          <text x={311} y={189} textAnchor="middle" fontSize={10} fontWeight={800} fill="#FFFFFF">
            {isAr ? 'تسجيل T_onset' : 'Mark T_onset'}
          </text>
        </g>
        <g style={{ cursor: 'pointer' }} onClick={() => onRecordClear()}>
          <rect x={252} y={214} width={118} height={34} rx={10} fill="#059669" />
          <text x={311} y={235} textAnchor="middle" fontSize={10} fontWeight={800} fill="#FFFFFF">
            {isAr ? 'تسجيل T_clear' : 'Mark T_clear'}
          </text>
        </g>

        {/* Insert capillary if not inserted */}
        {!state.mpInserted && (
          <g style={{ cursor: 'pointer' }} onClick={() => onInsertCapillaryInMp()}>
            <rect x={252} y={264} width={144} height={32} rx={10} fill="#0284C7" />
            <text x={324} y={284} textAnchor="middle" fontSize={10} fontWeight={800} fill="#FFFFFF">
              {isAr ? 'إدخال الأنبوب بالجهاز' : 'Insert capillary'}
            </text>
          </g>
        )}

        {!state.mpInserted && state.capillaryPackedMm >= 2 &&
          renderCue(132, 205, 446, 176, isAr ? 'أدخل الأنبوب بالجهاز' : 'Insert in M.P.')}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 600 380"
      preserveAspectRatio="xMidYMid meet"
      direction="ltr"
      data-testid="aspirin-workbench-svg"
      style={{ touchAction: 'none' }}
      className="w-full h-full min-h-[250px] max-h-[600px] select-none block"
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      {state.stage === 'react' && renderReactStage()}
      {state.stage === 'filter' && renderFilterStage()}
      {state.stage === 'recryst' && renderRecrystStage()}
      {state.stage === 'purity' && renderPurityStage()}
      {state.stage === 'mp' && renderMpStage()}
    </svg>
  );
};
