import React, { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import {
  getSvgPoint,
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';
import { renderChemBidi } from '../../components/common/ChemText';
import type { ActiveSiteNode, EnzymePreset } from './enzymePresets';

export interface EnzymeActiveSiteDiagramProps {
  preset: EnzymePreset;
  condition: 'native' | 'heat' | 'ph';
  substrateDocked: boolean;
  isExam: boolean;
  hideMysteryIdentity: boolean;
  isAr: boolean;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onDockChange: (docked: boolean) => void;
  showToast: (msg: string) => void;
}

const VIEW_W = 420;
const VIEW_H = 264;
const POCKET_X = 210;
const POCKET_Y = 148;
const SUB_HOME_X = 210;
const SUB_HOME_Y = 38;
const SUB_DOCK_X = 210;
const SUB_DOCK_Y = 128;

function estimatePillWidth(label: string, minW = 68, charW = 8.4, padX = 26): number {
  const cleanLen = [...label].length;
  return Math.max(minW, Math.round(cleanLen * charW + padX));
}

function nodePillColors(kind: ActiveSiteNode['kind']): {
  bg: string;
  stroke: string;
  text: string;
} {
  switch (kind) {
    case 'cofactor':
      return { bg: '#FEF3C7', stroke: '#D97706', text: '#78350F' };
    case 'ion':
      return { bg: '#DCFCE7', stroke: '#16A34A', text: '#14532D' };
    case 'component':
      return { bg: '#FFF7ED', stroke: '#EA580C', text: '#7C2D12' };
    default:
      return { bg: '#EFF6FF', stroke: '#2563EB', text: '#1E3A8A' };
  }
}

/** Crisp auto-padded node pill button inside SVG — zero overlap or text slicing */
const NodePill: React.FC<{
  node: ActiveSiteNode;
  x: number;
  y: number;
  selected: boolean;
  hiddenLabel: boolean;
  dimmed?: boolean;
  phCharge?: '+' | '−' | null;
  onClick: () => void;
}> = ({ node, x, y, selected, hiddenLabel, dimmed = false, phCharge = null, onClick }) => {
  const colors = nodePillColors(node.kind);
  const label = hiddenLabel ? '?' : node.shortLabel;
  const w = hiddenLabel ? 26 : estimatePillWidth(label, 42, 6.9, 18);
  const h = 21;
  return (
    <g
      transform={`translate(${x}, ${y})`}
      className="cursor-pointer"
      data-testid={`active-site-node-${node.id}`}
      style={{ touchAction: 'none' }}
      opacity={dimmed ? 0.52 : 1}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {selected && (
        <rect
          x={-w / 2 - 3.5}
          y={-h / 2 - 3.5}
          width={w + 7}
          height={h + 7}
          rx={13}
          fill="none"
          stroke={node.color}
          strokeWidth={2}
          strokeDasharray="3 2"
        />
      )}
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={10.5}
        fill={hiddenLabel ? '#E2E8F0' : colors.bg}
        stroke={hiddenLabel ? '#64748B' : node.color}
        strokeWidth={selected ? 2.2 : 1.5}
      />
      <text
        y={3.8}
        textAnchor="middle"
        fontSize={hiddenLabel ? 10.5 : 9.8}
        fontWeight={800}
        fill={hiddenLabel ? '#334155' : colors.text}
        direction="ltr"
        style={{ unicodeBidi: 'isolate' }}
      >
        {label}
      </text>
      {phCharge && !hiddenLabel && (
        <g transform={`translate(${w / 2 - 2}, ${-h / 2 + 1})`}>
          <circle r={6.5} fill="#E11D48" stroke="#FFFFFF" strokeWidth={1.2} />
          <text y={3.2} textAnchor="middle" fontSize={9} fontWeight={900} fill="#FFFFFF" direction="ltr">
            {phCharge}
          </text>
        </g>
      )}
    </g>
  );
};

export const EnzymeActiveSiteDiagram: React.FC<EnzymeActiveSiteDiagramProps> = ({
  preset,
  condition,
  substrateDocked,
  isExam,
  hideMysteryIdentity,
  isAr,
  selectedNodeId,
  onSelectNode,
  onDockChange,
  showToast,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const isHeat = condition === 'heat';
  const isPh = condition === 'ph';
  const isNative = condition === 'native';
  const hideLabels = isExam || hideMysteryIdentity;

  const nodes = preset.activeSiteNodes;
  const activeNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  // Release stuck pointer drag cleanly on window blur/up
  useEffect(() => {
    if (!dragging) return;
    const cancel = () => {
      setDragging(false);
      setDragPos(null);
    };
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
    };
  }, [dragging]);

  const dockTarget =
    preset.diagramVariant === 'fatty_acid_tunnel'
      ? { x: 202, y: 146 }
      : preset.diagramVariant === 'synergy_mixture'
        ? { x: 210, y: 158 }
        : { x: POCKET_X, y: POCKET_Y };

  const subX = dragPos?.x ?? (substrateDocked ? dockTarget.x : SUB_HOME_X);
  const subY =
    dragPos?.y ??
    (substrateDocked
      ? dockTarget.y - (preset.diagramVariant === 'synergy_mixture' ? 4 : 18)
      : isPh
        ? SUB_HOME_Y - 4
        : SUB_HOME_Y);

  const nearDock =
    dragPos !== null && Math.hypot(dragPos.x - dockTarget.x, dragPos.y - dockTarget.y) < 58;
  const lipLidOpen = isHeat || substrateDocked || nearDock;

  const subLabel = hideMysteryIdentity ? 'S' : preset.substrateShortLabel;
  const subPillW = estimatePillWidth(subLabel, 76, 7.6, 26);

  const onNodeClick = (id: string) => {
    if (hideLabels) return;
    onSelectNode(selectedNodeId === id ? null : id);
  };

  /* -------------------- 9 Distinct Biochemical SVG Architectures -------------------- */
  const renderArchitecture = () => {
    switch (preset.diagramVariant) {
      case 'heme_tetramer': {
        /* 1. CATALASE: 4-lobe tetramer hint + red-gold porphyrin ring + Fe³⁺ core */
        const spread = isHeat ? 16 : 0;
        const shiftY = isPh ? 6 : 0;
        return (
          <g>
            {/* 4-lobe tetramer background hint */}
            {[
              { cx: 138 - spread, cy: 112 - spread * 0.4, rx: 68, ry: 44 },
              { cx: 282 + spread, cy: 112 - spread * 0.4, rx: 68, ry: 44 },
              { cx: 144 - spread, cy: 176 + spread * 0.3, rx: 66, ry: 44 },
              { cx: 276 + spread, cy: 176 + spread * 0.3, rx: 66, ry: 44 },
            ].map((lobe, idx) => (
              <ellipse
                key={idx}
                cx={lobe.cx}
                cy={lobe.cy}
                rx={lobe.rx}
                ry={lobe.ry}
                fill={isNative ? 'url(#enzSkyGrad)' : '#FEE2E2'}
                stroke={isNative ? '#0284C7' : '#E11D48'}
                strokeWidth={1.6}
                opacity={idx < 2 ? 0.85 : 0.72}
              />
            ))}
            {/* Central pocket housing the heme prosthetic group */}
            <ellipse
              cx={210}
              cy={152 + shiftY}
              rx={74 + spread * 0.3}
              ry={46}
              fill={isNative ? '#FFFFFF' : '#FFF1F2'}
              stroke={isNative ? '#0369A1' : '#BE123C'}
              strokeWidth={2}
              strokeDasharray={isHeat ? '5 3' : undefined}
            />
            {/* Red-gold porphyrin macrocycle ring */}
            <g transform={`translate(210, ${156 + shiftY})`} opacity={isHeat ? 0.55 : 1}>
              <polygon
                points="0,-29 38,0 0,29 -38,0"
                fill="#FEF2F2"
                stroke="#B91C1C"
                strokeWidth={2.6}
                strokeDasharray={isHeat ? '4 3' : undefined}
              />
              <polygon
                points="0,-22 29,0 0,22 -29,0"
                fill="none"
                stroke="#D97706"
                strokeWidth={1.2}
                opacity={0.85}
              />
              {[-22, 22].map((nx) => (
                <circle key={nx} cx={nx} cy={0} r={3.2} fill="#1D4ED8" />
              ))}
              {[-16, 16].map((ny) => (
                <circle key={ny} cx={0} cy={ny} r={3.2} fill="#1D4ED8" />
              ))}
              <line x1={-19} y1={0} x2={-9} y2={0} stroke="#DC2626" strokeWidth={1.8} />
              <line x1={19} y1={0} x2={9} y2={0} stroke="#DC2626" strokeWidth={1.8} />
              <line x1={0} y1={-14} x2={0} y2={-9} stroke="#DC2626" strokeWidth={1.8} />
              <line x1={0} y1={14} x2={0} y2={9} stroke="#DC2626" strokeWidth={1.8} />
              <circle r={11} fill="#DC2626" stroke="#FDE68A" strokeWidth={1.8} />
              <text y={3.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#FFFFFF" direction="ltr">
                {hideLabels ? '?' : 'Fe³⁺'}
              </text>
            </g>
            {/* Spaced node pills */}
            {nodes[1] && (
              <NodePill
                node={nodes[1]}
                x={106 - spread * 0.6}
                y={136}
                selected={selectedNodeId === nodes[1].id}
                hiddenLabel={hideLabels}
                phCharge={isPh ? '+' : null}
                onClick={() => onNodeClick(nodes[1].id)}
              />
            )}
            {nodes[2] && (
              <NodePill
                node={nodes[2]}
                x={314 + spread * 0.6}
                y={136}
                selected={selectedNodeId === nodes[2].id}
                hiddenLabel={hideLabels}
                phCharge={isPh ? '−' : null}
                onClick={() => onNodeClick(nodes[2].id)}
              />
            )}
            {nodes[0] && (
              <NodePill
                node={nodes[0]}
                x={210}
                y={214 + shiftY * 0.4}
                selected={selectedNodeId === nodes[0].id}
                hiddenLabel={hideLabels}
                onClick={() => onNodeClick(nodes[0].id)}
              />
            )}
            {/* Product reaction burst when docked: 2 H₂O + rising O₂↑ bubbles */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <g className="animate-bounce">
                  <circle cx={150} cy={88} r={8} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.5} />
                  <text x={150} y={91} textAnchor="middle" fontSize={7} fontWeight={900} fill="#0369A1" direction="ltr">O₂↑</text>
                  <circle cx={270} cy={82} r={9} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.5} />
                  <text x={270} y={85} textAnchor="middle" fontSize={7.2} fontWeight={900} fill="#0369A1" direction="ltr">O₂↑</text>
                </g>
                <text x={118} y={108} fontSize={8.5} fontWeight={800} fill="#0369A1" direction="ltr">2 H₂O</text>
                <text x={282} y={108} fontSize={8.5} fontWeight={800} fill="#0369A1" direction="ltr">2 H₂O</text>
              </g>
            )}
          </g>
        );
      }

      case 'starch_cleft': {
        /* 2. AMYLASE: Elongated deep substrate-binding cleft + Asp-Glu-Asp triad + Ca²⁺ stabilizer */
        const widen = isHeat ? 20 : 0;
        return (
          <g>
            {/* Elongated horizontal enzyme body with deep open cleft */}
            <path
              d={`M 48 190 Q 44 106 94 98 L 146 98 Q 160 ${148 + widen * 0.4} 210 ${150 + widen * 0.4} Q 260 ${148 + widen * 0.4} 274 98 L 326 98 Q 376 106 372 190 Q 368 212 328 214 L 92 214 Q 52 212 48 190 Z`}
              fill={isNative ? 'url(#enzAmberGrad)' : '#FEE2E2'}
              stroke={isNative ? '#B45309' : '#E11D48'}
              strokeWidth={2.2}
              strokeDasharray={isHeat ? '6 3' : undefined}
            />
            {/* Deep cleft floor highlight */}
            <path
              d={`M 110 132 Q 210 ${186 + widen * 0.4} 310 132`}
              fill="none"
              stroke={isNative ? '#D97706' : '#E11D48'}
              strokeWidth={3}
              strokeDasharray="4 3"
              opacity={0.75}
            />
            {/* Structural Ca²⁺ bridge line */}
            <line x1={82} y1={164} x2={152} y2={176} stroke="#16A34A" strokeWidth={1.8} strokeDasharray="3 2" opacity={isHeat ? 0.35 : 0.9} />
            {/* Spaced catalytic triad & Ca²⁺ pills */}
            {nodes[0] && (
              <NodePill node={nodes[0]} x={156 - widen * 0.4} y={182} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={210} y={194} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {nodes[2] && (
              <NodePill node={nodes[2]} x={264 + widen * 0.4} y={182} selected={selectedNodeId === nodes[2].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[2].id)} />
            )}
            {nodes[3] && (
              <NodePill node={nodes[3]} x={78 - widen * 0.2} y={154} selected={selectedNodeId === nodes[3].id} hiddenLabel={hideLabels} dimmed={isHeat} onClick={() => onNodeClick(nodes[3].id)} />
            )}
            {/* Product maltose dimers flying out when docked */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <g transform="translate(114, 78)">
                  <circle cx={-10} cy={0} r={8} fill="#F59E0B" stroke="#78350F" strokeWidth={1.4} />
                  <line x1={-2} y1={0} x2={2} y2={0} stroke="#78350F" strokeWidth={2} />
                  <circle cx={10} cy={0} r={8} fill="#FBBF24" stroke="#78350F" strokeWidth={1.4} />
                  <text y={18} textAnchor="middle" fontSize={8.2} fontWeight={800} fill="#92400E" direction="ltr">Maltose</text>
                </g>
                <g transform="translate(306, 78)">
                  <circle cx={-10} cy={0} r={8} fill="#F59E0B" stroke="#78350F" strokeWidth={1.4} />
                  <line x1={-2} y1={0} x2={2} y2={0} stroke="#78350F" strokeWidth={2} />
                  <circle cx={10} cy={0} r={8} fill="#FBBF24" stroke="#78350F" strokeWidth={1.4} />
                  <text y={18} textAnchor="middle" fontSize={8.2} fontWeight={800} fill="#92400E" direction="ltr">Maltose</text>
                </g>
              </g>
            )}
          </g>
        );
      }

      case 'papain_v_cleft': {
        /* 3. BROMELAIN: Two asymmetrical L-domain / R-domain lobes forming a sharp V-cleft + Cys–His dyad */
        const split = isHeat ? 24 : 0;
        return (
          <g>
            {/* L-domain lobe */}
            <path
              d={`M ${68 - split} 196 Q ${50 - split} 118 ${118 - split} 86 Q ${158 - split} 74 ${188 - split} 136 Q ${202 - split} 178 ${196 - split} 214 Q ${120 - split} 224 ${68 - split} 196 Z`}
              fill={isNative ? 'url(#enzEmeraldGrad)' : '#FEE2E2'}
              stroke={isNative ? '#059669' : '#E11D48'}
              strokeWidth={2.2}
              strokeDasharray={isHeat ? '5 3' : undefined}
            />
            {/* R-domain lobe */}
            <path
              d={`M ${352 + split} 194 Q ${370 + split} 122 ${304 + split} 90 Q ${264 + split} 78 ${232 + split} 138 Q ${218 + split} 178 ${224 + split} 214 Q ${300 + split} 224 ${352 + split} 194 Z`}
              fill={isNative ? 'url(#enzBlueSoftGrad)' : '#FEE2E2'}
              stroke={isNative ? '#0D9488' : '#E11D48'}
              strokeWidth={2.2}
              strokeDasharray={isHeat ? '5 3' : undefined}
            />
            {!hideLabels && (
              <>
                <text x={118 - split} y={114} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#065F46" direction="ltr">L-Domain</text>
                <text x={302 + split} y={114} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#115E59" direction="ltr">R-Domain</text>
              </>
            )}
            {/* Proton shuttle dashed arc between Cys(S⁻) & His(H⁺) */}
            <path
              d={`M ${172 - split * 0.5} 168 Q 210 144 ${248 + split * 0.5} 168`}
              fill="none"
              stroke={isPh ? '#E11D48' : '#0F766E'}
              strokeWidth={2}
              strokeDasharray={isHeat ? '2 5' : '4 2'}
            />
            {!hideLabels && (
              <text x={210} y={150} textAnchor="middle" fontSize={8} fontWeight={900} fill={isPh ? '#E11D48' : '#0F766E'} direction="ltr">H⁺</text>
            )}
            {nodes[0] && (
              <NodePill node={nodes[0]} x={152 - split * 0.6} y={184} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={268 + split * 0.6} y={184} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {/* Cleaved peptide fragments */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <rect x={92} y={56} width={52} height={18} rx={9} fill="#10B981" stroke="#065F46" strokeWidth={1.3} />
                <text x={118} y={68} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#FFFFFF" direction="ltr">Peptide A</text>
                <rect x={276} y={56} width={52} height={18} rx={9} fill="#14B8A6" stroke="#115E59" strokeWidth={1.3} />
                <text x={302} y={68} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#FFFFFF" direction="ltr">Peptide B</text>
              </g>
            )}
          </g>
        );
      }

      case 'glycoside_pocket': {
        /* 4. INVERTASE: Radial β-propeller rosette style pocket + Asp / Glu catalytic pair */
        const bladeSpread = isHeat ? 10 : 0;
        return (
          <g>
            {/* 5-blade β-propeller rosette ring */}
            {[0, 72, 144, 216, 288].map((deg, idx) => {
              const rad = ((deg + 18) * Math.PI) / 180;
              const bx = 210 + Math.cos(rad) * (54 + bladeSpread);
              const by = 160 + Math.sin(rad) * (42 + bladeSpread * 0.7);
              return (
                <ellipse
                  key={idx}
                  cx={bx}
                  cy={by}
                  rx={38}
                  ry={24}
                  transform={`rotate(${deg + 18}, ${bx}, ${by})`}
                  fill={isNative ? 'url(#enzRoseGrad)' : '#FEE2E2'}
                  stroke={isNative ? '#BE123C' : '#E11D48'}
                  strokeWidth={1.8}
                  opacity={0.85}
                />
              );
            })}
            {/* Deep central rosette cavity */}
            <circle
              cx={210}
              cy={158}
              r={42 + bladeSpread * 0.35}
              fill={isNative ? '#FFFFFF' : '#FFF1F2'}
              stroke={isNative ? '#9F1239' : '#BE123C'}
              strokeWidth={2}
              strokeDasharray={isHeat ? '4 3' : undefined}
            />
            {nodes[0] && (
              <NodePill node={nodes[0]} x={162 - bladeSpread * 0.6} y={170} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={258 + bladeSpread * 0.6} y={170} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {/* Split Glc + Fru rings upon docking */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <g transform="translate(132, 82)">
                  <polygon points="0,-13 12,-6 12,6 0,13 -12,6 -12,-6" fill="#FDE047" stroke="#A16207" strokeWidth={1.6} />
                  <text y={3.2} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#713F12" direction="ltr">Glc</text>
                </g>
                <g transform="translate(288, 82)">
                  <polygon points="0,-13 13,-3 8,12 -8,12 -13,-3" fill="#FDA4AF" stroke="#9F1239" strokeWidth={1.6} />
                  <text y={3.2} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#881337" direction="ltr">Fru</text>
                </g>
              </g>
            )}
          </g>
        );
      }

      case 'binuclear_copper': {
        /* 5. PPO: Oxygen-accessible wide pocket + bridged Cu²⁺—O₂—Cu²⁺ coordinated by His */
        const sep = isHeat ? 18 : 0;
        return (
          <g>
            <path
              d={`M 74 188 Q 62 110 116 96 L 154 96 Q 178 134 210 134 Q 242 134 266 96 L 304 96 Q 358 110 346 188 Q 336 218 210 218 Q 84 218 74 188 Z`}
              fill={isNative ? 'url(#enzWarmAmberGrad)' : '#FEE2E2'}
              stroke={isNative ? '#92400E' : '#E11D48'}
              strokeWidth={2.2}
              strokeDasharray={isHeat ? '5 3' : undefined}
            />
            {/* Coordinating His lines */}
            <line x1={128} y1={194} x2={168 - sep * 0.5} y2={162} stroke="#2563EB" strokeWidth={2} />
            <line x1={292} y1={194} x2={252 + sep * 0.5} y2={162} stroke="#2563EB" strokeWidth={2} />
            {/* O₂ dioxygen bridge */}
            <line
              x1={178 - sep * 0.4}
              y1={162}
              x2={242 + sep * 0.4}
              y2={162}
              stroke={isHeat ? '#DC2626' : '#0284C7'}
              strokeWidth={2.6}
              strokeDasharray={isHeat ? '2 5' : '5 2'}
            />
            <rect x={195} y={149} width={30} height={15} rx={6} fill="#E0F2FE" stroke="#0284C7" strokeWidth={1.2} />
            <text x={210} y={159.5} textAnchor="middle" fontSize={7.6} fontWeight={900} fill="#0369A1" direction="ltr">O₂</text>
            {/* Copper pills */}
            {nodes[0] && (
              <NodePill node={nodes[0]} x={160 - sep * 0.5} y={162} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={260 + sep * 0.5} y={162} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {nodes[2] && (
              <NodePill node={nodes[2]} x={210} y={200} selected={selectedNodeId === nodes[2].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[2].id)} />
            )}
            {/* Amber-brown o-quinone browning badge on dock */}
            {substrateDocked && isNative && !hideLabels && (
              <g transform="translate(310, 74)">
                <rect x={-36} y={-12} width={72} height={24} rx={12} fill="#78350F" stroke="#451A03" strokeWidth={1.5} />
                <text y={3.5} textAnchor="middle" fontSize={8} fontWeight={900} fill="#FEF3C7" direction="ltr">o-Quinone</text>
              </g>
            )}
          </g>
        );
      }

      case 'lid_hydrolase': {
        /* 6. LIPASE: Globular α/β-hydrolase with animated hinged hydrophobic lid + Ser–His–Asp */
        const spread = isHeat ? 10 : 0;
        return (
          <g>
            {/* Main globular body */}
            <path
              d="M 86 196 Q 68 124 128 106 L 160 112 Q 186 154 210 154 Q 234 154 260 112 L 292 106 Q 352 124 334 196 Q 318 220 210 220 Q 102 220 86 196 Z"
              fill={isNative ? 'url(#enzTealGrad)' : '#FEE2E2'}
              stroke={isNative ? '#0F766E' : '#E11D48'}
              strokeWidth={2.2}
            />
            {/* Animated hinged hydrophobic lid (flips open on drag hover / dock / heat!) */}
            <g
              style={{
                transformOrigin: '146px 104px',
                transform: lipLidOpen ? 'rotate(-36deg)' : 'rotate(0deg)',
                transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                x={146}
                y={90}
                width={128}
                height={18}
                rx={9}
                fill={isHeat ? '#FCA5A5' : '#DDD6FE'}
                stroke={isHeat ? '#BE123C' : '#6D28D9'}
                strokeWidth={2}
              />
              {!hideLabels && (
                <text x={210} y={102.5} textAnchor="middle" fontSize={8} fontWeight={800} fill={isHeat ? '#881337' : '#4C1D95'}>
                  {isAr ? 'غطاء كاره للماء' : 'Hydrophobic Lid'}
                </text>
              )}
            </g>
            {/* Ser – His – Asp catalytic triad */}
            <line x1={154 - spread} y1={186} x2={266 + spread} y2={186} stroke="#0F766E" strokeWidth={2} strokeDasharray="3 2" opacity={0.75} />
            {nodes[0] && (
              <NodePill node={nodes[0]} x={148 - spread} y={186} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={210} y={186} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {nodes[2] && (
              <NodePill node={nodes[2]} x={272 + spread} y={186} selected={selectedNodeId === nodes[2].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[2].id)} />
            )}
            {/* Released FFA waving tails when docked */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <path d="M 306 72 Q 320 64 334 72 Q 348 80 362 72" fill="none" stroke="#0F766E" strokeWidth={2.5} strokeLinecap="round" />
                <text x={334} y={60} textAnchor="middle" fontSize={8} fontWeight={900} fill="#0F766E" direction="ltr">3 FFA</text>
                <rect x={68} y={64} width={54} height={18} rx={9} fill="#CCFBF1" stroke="#0F766E" strokeWidth={1.3} />
                <text x={95} y={76} textAnchor="middle" fontSize={7.8} fontWeight={900} fill="#115E59" direction="ltr">Glycerol</text>
              </g>
            )}
          </g>
        );
      }

      case 'fatty_acid_tunnel': {
        /* 7. LOX: Elongated bent L-shaped hydrophobic channel + non-heme Fe center anchored by His */
        const drift = isHeat ? 16 : 0;
        return (
          <g>
            {/* Outer L-shaped protein silhouette */}
            <path
              d={`M 66 106 L 346 106 Q 372 108 372 138 L 372 186 Q 372 214 342 214 L 96 214 Q 66 214 66 184 Z`}
              fill={isNative ? 'url(#enzLimeGrad)' : '#FEE2E2'}
              stroke={isNative ? '#4D7C0F' : '#E11D48'}
              strokeWidth={2.2}
              strokeDasharray={isHeat ? '6 3' : undefined}
            />
            {/* Bent L-shaped internal hydrophobic tunnel */}
            <path
              d={`M 88 ${146 + drift * 0.25} L 222 ${146 + drift * 0.25} Q 252 ${146 + drift * 0.25} 266 174 L 346 174`}
              fill="none"
              stroke={isNative ? '#FFFFFF' : '#FFF1F2'}
              strokeWidth={26}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={`M 88 ${146 + drift * 0.25} L 222 ${146 + drift * 0.25} Q 252 ${146 + drift * 0.25} 266 174 L 346 174`}
              fill="none"
              stroke={isNative ? '#65A30D' : '#E11D48'}
              strokeWidth={1.8}
              strokeDasharray="4 3"
            />
            {/* His coordination struts to mononuclear non-heme Fe */}
            <line x1={194} y1={196} x2={228} y2={158 + drift * 0.4} stroke="#2563EB" strokeWidth={2} />
            <line x1={262} y1={124} x2={228} y2={158 + drift * 0.4} stroke="#2563EB" strokeWidth={2} />
            {nodes[0] && (
              <NodePill node={nodes[0]} x={236 + drift * 0.3} y={146} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={170} y={196} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {/* Product ROOH hydroperoxide emerging at tunnel exit */}
            {substrateDocked && isNative && !hideLabels && (
              <g transform="translate(334, 174)">
                <rect x={-26} y={-11} width={52} height={22} rx={11} fill="#3F6212" stroke="#ECFCCB" strokeWidth={1.6} />
                <text y={3.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#FFFFFF" direction="ltr">ROOH</text>
              </g>
            )}
          </g>
        );
      }

      case 'plp_dimer': {
        /* 8. ALLIINASE: Two-subunit homodimer meeting at a cleft holding a gold hexagonal PLP + PO₄ */
        const split = isHeat ? 20 : 0;
        return (
          <g>
            {/* Left subunit */}
            <ellipse
              cx={142 - split}
              cy={158}
              rx={74}
              ry={56}
              fill={isNative ? 'url(#enzPurpleGrad)' : '#FEE2E2'}
              stroke={isNative ? '#6B21A8' : '#E11D48'}
              strokeWidth={2.2}
            />
            {/* Right subunit */}
            <ellipse
              cx={278 + split}
              cy={158}
              rx={74}
              ry={56}
              fill={isNative ? 'url(#enzPurpleSoftGrad)' : '#FEE2E2'}
              stroke={isNative ? '#7E22CE' : '#E11D48'}
              strokeWidth={2.2}
            />
            {/* Gold hexagonal PLP cofactor seated right at the dimer interface */}
            <g transform={`translate(210, ${156 + (isPh ? 6 : 0)})`} opacity={isHeat ? 0.55 : 1}>
              <polygon
                points="0,-24 22,-12 22,12 0,24 -22,12 -22,-12"
                fill="#FEF08A"
                stroke="#B45309"
                strokeWidth={2.4}
              />
              <text y={3.5} textAnchor="middle" fontSize={9.5} fontWeight={900} fill="#78350F" direction="ltr">
                {hideLabels ? '?' : 'PLP'}
              </text>
              {/* PO₄ phosphate badge attached to ring */}
              <g transform="translate(30, -14)">
                <rect x={-16} y={-9} width={32} height={18} rx={9} fill="#9333EA" stroke="#FFFFFF" strokeWidth={1.4} />
                <text y={3.2} textAnchor="middle" fontSize={7.6} fontWeight={900} fill="#FFFFFF" direction="ltr">PO₄</text>
              </g>
            </g>
            {/* Spaced node pills */}
            {nodes[0] && (
              <NodePill node={nodes[0]} x={210} y={206} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} onClick={() => onNodeClick(nodes[0].id)} />
            )}
            {nodes[1] && (
              <NodePill node={nodes[1]} x={118 - split * 0.6} y={162} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} phCharge={isPh ? '+' : null} onClick={() => onNodeClick(nodes[1].id)} />
            )}
            {nodes[2] && (
              <NodePill node={nodes[2]} x={302 + split * 0.6} y={162} selected={selectedNodeId === nodes[2].id} hiddenLabel={hideLabels} dimmed={isHeat} onClick={() => onNodeClick(nodes[2].id)} />
            )}
            {/* Product Allicin + tiny NH₃ puff */}
            {substrateDocked && isNative && !hideLabels && (
              <g>
                <rect x={274} y={64} width={54} height={20} rx={10} fill="#7E22CE" stroke="#FFFFFF" strokeWidth={1.4} />
                <text x={301} y={77.5} textAnchor="middle" fontSize={8.2} fontWeight={900} fill="#FFFFFF" direction="ltr">Allicin</text>
                <circle cx={128} cy={72} r={12} fill="#F3E8FF" stroke="#9333EA" strokeWidth={1.3} />
                <text x={128} y={75} textAnchor="middle" fontSize={7.4} fontWeight={900} fill="#6B21A8" direction="ltr">NH₃↑</text>
              </g>
            )}
          </g>
        );
      }

      case 'synergy_mixture': {
        /* 9. CITRUS CLEANER: Multi-component surface-cleaning synergy (NOT a single enzyme!) */
        return (
          <g>
            {/* Ceramic tile surface at the base */}
            <rect x={28} y={194} width={364} height={28} rx={6} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={1.6} />
            <line x1={148} y1={194} x2={148} y2={222} stroke="#CBD5E1" strokeWidth={1.4} />
            <line x1={272} y1={194} x2={272} y2={222} stroke="#CBD5E1" strokeWidth={1.4} />
            {/* Grease / pectin stain droplet sitting on the tile */}
            <path
              d="M 118 194 Q 112 152 162 146 Q 212 138 256 148 Q 308 156 300 194 Z"
              fill={substrateDocked ? '#FDE68A' : '#78350F'}
              stroke={substrateDocked ? '#D97706' : '#451A03'}
              strokeWidth={2}
              opacity={substrateDocked ? (isHeat ? 0.62 : 0.34) : 0.88}
            />
            {!hideLabels && (
              <text x={210} y={180} textAnchor="middle" fontSize={9.5} fontWeight={900} fill={substrateDocked ? '#78350F' : '#FEF3C7'}>
                {substrateDocked
                  ? isHeat
                    ? isAr ? 'إزالة جزئية (أحماض + تربين)' : 'Partial Clear (Acids + Terpene)'
                    : isAr ? 'تفكّكت البقعة بالكامل ✓' : 'Stain Cleared ✓'
                  : isAr ? 'بُقعة دهن / بكتين' : 'Grease / Pectin Stain'}
              </text>
            )}
            {/* Component 1: Organic acids (always active under heat!) */}
            <g transform="translate(86, 120)">
              <circle r={18} fill="#DCFCE7" stroke="#16A34A" strokeWidth={2} />
              <text y={3.5} textAnchor="middle" fontSize={8.5} fontWeight={900} fill="#14532D" direction="ltr">H⁺</text>
            </g>
            {nodes[0] && (
              <NodePill node={nodes[0]} x={86} y={88} selected={selectedNodeId === nodes[0].id} hiddenLabel={hideLabels} phCharge={isPh ? '−' : null} onClick={() => onNodeClick(nodes[0].id)} />
            )}

            {/* Component 2: D-limonene terpene ring (always active under heat!) */}
            <g transform="translate(210, 112)">
              <polygon points="0,-16 14,-8 14,8 0,16 -14,8 -14,-8" fill="#FEF3C7" stroke="#D97706" strokeWidth={2} />
              <circle r={6} fill="none" stroke="#B45309" strokeWidth={1.3} strokeDasharray="2 2" />
            </g>
            {nodes[1] && (
              <NodePill node={nodes[1]} x={210} y={82} selected={selectedNodeId === nodes[1].id} hiddenLabel={hideLabels} onClick={() => onNodeClick(nodes[1].id)} />
            )}

            {/* Component 3: Crude hydrolases (ONLY component that unfolds & crosses out under HEAT!) */}
            <g transform="translate(334, 120)" opacity={isHeat ? 0.5 : 1}>
              <circle r={18} fill={isHeat ? '#FEE2E2' : '#FFEDD5'} stroke={isHeat ? '#DC2626' : '#EA580C'} strokeWidth={2} strokeDasharray={isHeat ? '4 2' : undefined} />
              <path d="M -7 -5 L 7 5 M -7 5 L 7 -5" stroke={isHeat ? '#DC2626' : '#C2410C'} strokeWidth={2.2} strokeLinecap="round" />
              {isHeat && (
                <line x1={-16} y1={-16} x2={16} y2={16} stroke="#BE123C" strokeWidth={2.8} strokeLinecap="round" />
              )}
            </g>
            {nodes[2] && (
              <NodePill
                node={nodes[2]}
                x={334}
                y={88}
                selected={selectedNodeId === nodes[2].id}
                hiddenLabel={hideLabels}
                dimmed={isHeat}
                phCharge={isPh ? '+' : null}
                onClick={() => onNodeClick(nodes[2].id)}
              />
            )}

            {/* Synergy arrows toward stain */}
            <line x1={104} y1={134} x2={138} y2={156} stroke="#16A34A" strokeWidth={2} strokeDasharray="3 2" />
            <line x1={210} y1={130} x2={210} y2={146} stroke="#D97706" strokeWidth={2} strokeDasharray="3 2" />
            {!isHeat && (
              <line x1={316} y1={134} x2={282} y2={156} stroke="#EA580C" strokeWidth={2} strokeDasharray="3 2" />
            )}
          </g>
        );
      }
    }
  };

  /* -------------------- Custom Draggable Substrate Shapes -------------------- */
  const renderSubstrateBody = () => {
    const fill = substrateDocked ? '#10B981' : '#F59E0B';
    const stroke = substrateDocked ? '#065F46' : '#92400E';
    if (preset.diagramVariant === 'starch_cleft' && !hideMysteryIdentity) {
      return (
        <g>
          {/* Linked 5-bead starch chain above pill */}
          {[-34, -17, 0, 17, 34].map((bx, i) => (
            <circle key={i} cx={bx} cy={-16} r={5.5} fill="#FBBF24" stroke="#92400E" strokeWidth={1.3} />
          ))}
          <line x1={-34} y1={-16} x2={34} y2={-16} stroke="#92400E" strokeWidth={1.6} />
          <rect x={-subPillW / 2} y={-11} width={subPillW} height={24} rx={12} fill={fill} stroke={stroke} strokeWidth={1.8} />
        </g>
      );
    }
    if (preset.diagramVariant === 'glycoside_pocket' && !hideMysteryIdentity) {
      return (
        <g>
          <polygon points="-14,-23 -7,-27 0,-23 0,-15 -7,-11 -14,-15" fill="#FDE047" stroke="#92400E" strokeWidth={1.2} />
          <polygon points="3,-23 11,-27 17,-20 13,-12 4,-12" fill="#FDA4AF" stroke="#9F1239" strokeWidth={1.2} />
          <rect x={-subPillW / 2} y={-11} width={subPillW} height={24} rx={12} fill={fill} stroke={stroke} strokeWidth={1.8} />
        </g>
      );
    }
    if (preset.diagramVariant === 'lid_hydrolase' && !hideMysteryIdentity) {
      return (
        <g>
          <line x1={-18} y1={-20} x2={18} y2={-20} stroke="#0F766E" strokeWidth={3} strokeLinecap="round" />
          {[-12, 0, 12].map((tx) => (
            <path key={tx} d={`M ${tx} -20 Q ${tx + 4} -14 ${tx} -11`} fill="none" stroke="#B45309" strokeWidth={1.8} />
          ))}
          <rect x={-subPillW / 2} y={-11} width={subPillW} height={24} rx={12} fill={fill} stroke={stroke} strokeWidth={1.8} />
        </g>
      );
    }
    return (
      <rect
        x={-subPillW / 2}
        y={-12}
        width={subPillW}
        height={25}
        rx={12.5}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.9}
      />
    );
  };

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-slate-100/80 p-2 flex flex-col items-center">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          data-testid="enzyme-stage1-svg"
          data-diagram-variant={preset.diagramVariant}
          className="w-full max-w-[580px] min-h-[235px] sm:min-h-[268px] select-none"
          style={{ touchAction: 'pan-y' }}
          onClick={() => onSelectNode(null)}
        >
          <defs>
            <linearGradient id="enzSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
            <linearGradient id="enzAmberGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
            <linearGradient id="enzWarmAmberGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFEDD5" />
              <stop offset="100%" stopColor="#FED7AA" />
            </linearGradient>
            <linearGradient id="enzEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D1FAE5" />
              <stop offset="100%" stopColor="#A7F3D0" />
            </linearGradient>
            <linearGradient id="enzBlueSoftGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CCFBF1" />
              <stop offset="100%" stopColor="#99F6E4" />
            </linearGradient>
            <linearGradient id="enzRoseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFE4E6" />
              <stop offset="100%" stopColor="#FECDD3" />
            </linearGradient>
            <linearGradient id="enzTealGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CCFBF1" />
              <stop offset="100%" stopColor="#99F6E4" />
            </linearGradient>
            <linearGradient id="enzLimeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ECFCCB" />
              <stop offset="100%" stopColor="#D9F99D" />
            </linearGradient>
            <linearGradient id="enzPurpleGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F3E8FF" />
              <stop offset="100%" stopColor="#E9D5FF" />
            </linearGradient>
            <linearGradient id="enzPurpleSoftGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EDE9FE" />
              <stop offset="100%" stopColor="#DDD6FE" />
            </linearGradient>
          </defs>

          {/* Distinct biochemical architecture per preset */}
          {renderArchitecture()}

          {/* Training-only dashed docking guide */}
          {!isExam && isNative && !substrateDocked && preset.diagramVariant !== 'synergy_mixture' && (
            <ellipse
              cx={dockTarget.x}
              cy={dockTarget.y - 16}
              rx={38}
              ry={16}
              fill="none"
              stroke={nearDock ? '#10B981' : '#0EA5E9'}
              strokeWidth={1.8}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}

          {/* Auto-padded Draggable Substrate Pill (NEVER clips text!) */}
          <g
            data-testid="enzyme-substrate-drag"
            transform={`translate(${subX}, ${subY})`}
            style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
            onPointerDown={(e) => {
              if (!svgRef.current) return;
              e.preventDefault();
              e.stopPropagation();
              safeSetPointerCapture(svgRef.current, e.pointerId);
              const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
              setDragging(true);
              setDragPos({ x: pt.x, y: pt.y - (e.pointerType === 'touch' ? 20 : 0) });
            }}
            onPointerMove={(e) => {
              if (!dragging || !svgRef.current) return;
              const pt = getSvgPoint(svgRef.current, e.clientX, e.clientY);
              setDragPos({ x: pt.x, y: pt.y - (e.pointerType === 'touch' ? 20 : 0) });
            }}
            onPointerUp={(e) => {
              if (svgRef.current) safeReleasePointerCapture(svgRef.current, e.pointerId);
              if (dragPos && Math.hypot(dragPos.x - dockTarget.x, dragPos.y - dockTarget.y) < 58) {
                if (isNative) {
                  onDockChange(true);
                  showToast(
                    preset.diagramVariant === 'synergy_mixture'
                      ? isAr
                        ? 'تآزر ممتاز! الأحماض + D-limonene + الهيدرولازات تفكّك البقعة.'
                        : 'Synergy active! Acids + D-limonene + hydrolases break down the stain.'
                      : isAr
                        ? 'تلاؤم مستحث ناجح! ارتبطت الركيزة بالموقع الفعّال.'
                        : 'Induced fit achieved! Substrate docked in the active site.'
                  );
                } else if (isHeat && preset.diagramVariant === 'synergy_mixture') {
                  onDockChange(true);
                  showToast(
                    isAr
                      ? 'إزالة جزئية! تعطّلت الهيدرولازات فقط بينما بقيت الأحماض وD-limonene نشطة.'
                      : 'Partial cleaning! Hydrolases denatured, acids & D-limonene remain active.'
                  );
                } else {
                  showToast(
                    isAr
                      ? 'الجيب غير متوافق في هذه الحالة (حرارة/pH) — ارجع إلى "طبيعي".'
                      : 'Pocket mismatched under heat/pH stress — return to "Native".'
                  );
                }
              }
              setDragging(false);
              setDragPos(null);
            }}
          >
            {renderSubstrateBody()}
            <text
              y={4}
              textAnchor="middle"
              fontSize={10.2}
              fontWeight={900}
              fill={substrateDocked ? '#FFFFFF' : '#1E293B'}
              direction="ltr"
              style={{ unicodeBidi: 'isolate', pointerEvents: 'none' }}
            >
              {subLabel}
            </text>
          </g>

          {/* Bottom live condition status caption inside SVG */}
          <text
            x={VIEW_W / 2}
            y={250}
            textAnchor="middle"
            fontSize={11.2}
            fontWeight={800}
            fill={isNative ? '#0F766E' : '#BE123C'}
          >
            {isNative
              ? substrateDocked
                ? preset.diagramVariant === 'synergy_mixture'
                  ? isAr
                    ? 'تآزر نشط بين الأحماض وD-limonene والهيدرولازات'
                    : 'Synergistic action: acids, D-limonene & hydrolases'
                  : isAr
                    ? 'تشكّل معقّد E–S بنجاح (تلاؤم مستحث)'
                    : 'E–S complex formed successfully (induced fit)'
                : isAr
                  ? 'اسحب الركيزة إلى الجيب التحفيزي أو اضغط على أي جزء للشرح'
                  : 'Drag substrate into pocket or tap any labeled node'
              : isHeat
                ? preset.diagramVariant === 'synergy_mixture'
                  ? isAr
                    ? 'الحرارة تعطّل الهيدرولازات فقط وتبقى الأحماض والتربينات فعّالة جزئياً'
                    : 'Heat unfolds crude hydrolases only; acids & terpene stay active'
                  : isAr
                    ? 'تفكك حراري — اختلّ شكل الجيب التحفيزي وانزاحت المرافقات'
                    : 'Heat denatured — pocket unfolded & cofactors shifted'
                : isAr
                  ? 'خلل pH — تبدّلت شحنات الموقع الفعّال فتنافرت الركيزة'
                  : 'Extreme pH — flipped charge states repel the substrate'}
          </text>
        </svg>

        {/* Mandatory explicit scientific honesty caption */}
        <p
          data-testid="enzyme-stage1-honesty-caption"
          className="mt-1.5 text-[11px] font-semibold text-slate-600 text-center flex items-center justify-center gap-1.5 px-2 leading-snug"
        >
          <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          <span>
            {isAr ? (
              <>
                مخطط تخطيطي تعليمي مبسّط لآلية العمل — وليس بنية{' '}
                <span dir="ltr" className="font-lab-mono font-bold [unicode-bidi:isolate]">
                  PDB
                </span>{' '}
                ذرّية ثلاثية الأبعاد
              </>
            ) : (
              <>
                Simplified educational mechanism schematic — not an atomic 3D{' '}
                <span dir="ltr" className="font-lab-mono font-bold [unicode-bidi:isolate]">
                  PDB
                </span>{' '}
                structure
              </>
            )}
          </span>
        </p>
      </div>

      {/* Tap-to-inspect crisp single-line role card (hidden in Exam / Mystery!) */}
      {!hideLabels && activeNode && (
        <div
          data-testid="active-site-role-card"
          className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11.5px] leading-snug"
        >
          <span className="font-extrabold text-sky-900">
            {renderChemBidi(isAr ? activeNode.roleTitleAr : activeNode.roleTitleEn, isAr)}:{' '}
          </span>
          <span className="font-semibold text-sky-950">
            {renderChemBidi(isAr ? activeNode.roleDescAr : activeNode.roleDescEn, isAr)}
          </span>
        </div>
      )}
    </div>
  );
};
