import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  DilutionLevelId,
  FoodPlateCountState,
  INCUBATION_DURATION_HOURS,
  areAllDilutionsComplete,
  areAllPlatesInoculated,
  areAllPlatesPoured,
  areAllPlatesSwirled,
  getNextRequiredDilutionTransfer,
  getTubeAwaitingVortex,
} from '../../engine/foodPlateCountEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  LalMicropipetteSvg,
  LalTipBoxSvg,
  LalWasteBinSvg,
} from '../lal/LalBenchSvgs';

export interface FoodSerialDilutionSceneProps {
  state: FoodPlateCountState;
  onMountTip: () => void;
  onEjectTip: () => void;
  onTransferTube: (target: DilutionLevelId) => void;
  onVortexTube: (tube: DilutionLevelId) => void;
  onInoculatePlate: (dilution: DilutionLevelId) => void;
  onPourPca: () => void;
  onSwirlStep: (delta: number) => void;
  onStartIncubation: () => void;
  onProceedScene3: () => void;
  onDragStateChange?: (dragging: boolean) => void;
  onAspiratedSourceChange?: (source: '10-1' | DilutionLevelId | null) => void;
  onLoadedPlatesChange?: (loaded: Record<DilutionLevelId, boolean>) => void;
}

type DragKind = 'pipette' | 'pca-bottle' | 'plate-10-2' | 'plate-10-3' | 'plate-10-4';

type HoverTarget =
  | null
  | 'tip-box'
  | 'waste-bin'
  | 'bag-10-1'
  | 'tube-10-2'
  | 'tube-10-3'
  | 'tube-10-4'
  | 'plate-10-2'
  | 'plate-10-3'
  | 'plate-10-4'
  | 'plates-zone'
  | 'incubator';

interface DragSession {
  kind: DragKind;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  grabDx: number;
  grabDy: number;
  width: number;
  height: number;
  isTouch: boolean;
  moved: boolean;
  hoverTarget: HoverTarget;
}

interface SpringBackState {
  kind: DragKind;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  width: number;
  height: number;
  active: boolean;
}

const TOUCH_LIFT_PX = 22;

const LEVELS: ReadonlyArray<{
  id: DilutionLevelId;
  label: string;
  liquidBase: string;
  liquidMixed: string;
}> = [
  { id: '10-2', label: '10⁻²', liquidBase: '#E0F2FE', liquidMixed: '#FDE68A' },
  { id: '10-3', label: '10⁻³', liquidBase: '#E0F2FE', liquidMixed: '#FEF08A' },
  { id: '10-4', label: '10⁻⁴', liquidBase: '#E0F2FE', liquidMixed: '#FEF9C3' },
];

const EMPTY_LOADED: Record<DilutionLevelId, boolean> = {
  '10-2': false,
  '10-3': false,
  '10-4': false,
};

function safeSetPointerCapture(el: Element | null, pointerId: number) {
  try {
    el?.setPointerCapture(pointerId);
  } catch {
    // Ignore unsupported synthetic pointer capture calls
  }
}

function safeReleasePointerCapture(el: Element | null, pointerId: number) {
  try {
    if (el && el.hasPointerCapture(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore release errors when pointer already left capture
  }
}

function pointInRect(px: number, py: number, rect: DOMRect | undefined, pad = 10): boolean {
  if (!rect) return false;
  return (
    px >= rect.left - pad &&
    px <= rect.right + pad &&
    py >= rect.top - pad &&
    py <= rect.bottom + pad
  );
}

/** Isolates scientific tokens, exponents, units & temperatures inside RTL Arabic text */
const Ltr: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <span dir="ltr" className={`inline-block [unicode-bidi:isolate] ${className}`}>
    {children}
  </span>
);

/** Distinct amber borosilicate 10⁻¹ primary suspension bottle */
const Suspension10Minus1BottleSvg: React.FC<{
  active?: boolean;
  hover?: boolean;
  className?: string;
}> = ({ active = false, hover = false, className = 'w-[54px] h-[94px]' }) => (
  <svg
    viewBox="0 0 64 112"
    className={`${className} overflow-visible transition-transform duration-150 ${
      hover ? 'scale-105' : 'scale-100'
    }`}
    aria-hidden="true"
    style={{ direction: 'ltr' }}
  >
    <defs>
      <linearGradient id="food-amber-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#92400E" />
        <stop offset="28%" stopColor="#D97706" />
        <stop offset="65%" stopColor="#B45309" />
        <stop offset="100%" stopColor="#78350F" />
      </linearGradient>
      <linearGradient id="food-amber-susp" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FCD34D" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#B45309" stopOpacity="0.96" />
      </linearGradient>
      <clipPath id="food-amber-clip">
        <path d="M 20 28 L 10 42 L 10 95 Q 10 102 17 102 L 47 102 Q 54 102 54 95 L 54 42 L 44 28 Z" />
      </clipPath>
    </defs>

    {/* Contact shadow */}
    <ellipse cx="32" cy="105" rx="22" ry="3.5" fill="#64748B" opacity="0.28" />

    {/* Blue screw cap */}
    <rect x="20" y="6" width="24" height="12" rx="3" fill="#0369A1" stroke="#0C4A6E" strokeWidth="1.4" />
    <line x1="25" y1="8.5" x2="25" y2="15.5" stroke="#BAE6FD" strokeWidth="1" opacity="0.65" />
    <line x1="32" y1="8.5" x2="32" y2="15.5" stroke="#BAE6FD" strokeWidth="1" opacity="0.65" />
    <line x1="39" y1="8.5" x2="39" y2="15.5" stroke="#BAE6FD" strokeWidth="1" opacity="0.65" />
    <rect x="19" y="18" width="26" height="4.5" rx="1.5" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1" />

    {/* Shouldered amber media bottle */}
    <path
      d="M 21 22.5 L 21 28 L 9 43 L 9 95 Q 9 103 17 103 L 47 103 Q 55 103 55 95 L 55 43 L 43 28 L 43 22.5 Z"
      fill="url(#food-amber-glass)"
      stroke={hover || active ? '#0284C7' : '#78350F'}
      strokeWidth={hover || active ? '2.4' : '1.5'}
      strokeLinejoin="round"
    />

    {/* Suspended homogenate liquid & meniscus */}
    <g clipPath="url(#food-amber-clip)">
      <rect x="9" y="48" width="46" height="55" fill="url(#food-amber-susp)" />
      <ellipse cx="32" cy="48" rx="22" ry="3.2" fill="#FEF3C7" opacity="0.72" />
      {/* Subtle food particles suspended inside */}
      <circle cx="22" cy="88" r="1.4" fill="#78350F" opacity="0.45" />
      <circle cx="40" cy="91" r="1.2" fill="#78350F" opacity="0.4" />
      <circle cx="31" cy="94" r="1.6" fill="#78350F" opacity="0.35" />
      {/* Crisp white front label */}
      <rect x="14" y="56" width="36" height="24" rx="2.5" fill="rgba(255,255,255,0.95)" stroke="#CBD5E1" strokeWidth="1" />
      <rect x="14" y="56" width="36" height="5" fill="#D97706" />
      <text
        x="32"
        y="71.5"
        textAnchor="middle"
        fontSize="11"
        fontWeight="900"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill="#0F172A"
        direction="ltr"
      >
        10⁻¹
      </text>
      <text
        x="32"
        y="78"
        textAnchor="middle"
        fontSize="4.6"
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill="#64748B"
        direction="ltr"
      >
        250 mL
      </text>
    </g>

    {/* Specular glass reflection */}
    <path d="M 14 45 L 14 91" stroke="#FEF3C7" strokeWidth="2.8" strokeLinecap="round" opacity="0.58" />
    <path d="M 49 48 L 49 88" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" opacity="0.35" />
  </svg>
);

/** Borosilicate glass 9 mL BPW dilution tube with blue screw cap & meniscus */
const BpwDilutionTubeSvg: React.FC<{
  id: DilutionLevelId;
  label: string;
  transferred: boolean;
  vortexed: boolean;
  splashing?: boolean;
  highlight?: boolean;
  hover?: boolean;
  wobbling?: boolean;
}> = ({
  id,
  label,
  transferred,
  vortexed,
  splashing = false,
  highlight = false,
  hover = false,
  wobbling = false,
}) => {
  // Base 9 mL fills ~58% height; adding 1 mL lifts smoothly to ~67% height
  const liqY = transferred ? 46 : 54;
  const liqH = 104 - liqY;
  const liquidColor =
    id === '10-2'
      ? vortexed
        ? '#FCD34D'
        : transferred
          ? '#FDE68A'
          : '#BAE6FD'
      : id === '10-3'
        ? vortexed
          ? '#FDE68A'
          : transferred
            ? '#FEF08A'
            : '#BAE6FD'
        : vortexed
          ? '#FEF08A'
          : transferred
            ? '#FEF9C3'
            : '#BAE6FD';

  return (
    <svg
      viewBox="0 0 54 114"
      className={`w-[42px] h-[88px] sm:w-[46px] sm:h-[96px] overflow-visible transition-transform duration-150 ${
        hover ? 'scale-105' : 'scale-100'
      } ${wobbling ? 'animate-pulse' : ''}`}
      aria-hidden="true"
      style={{
        direction: 'ltr',
        transform: wobbling ? 'rotate(-5deg)' : undefined,
      }}
    >
      <defs>
        <clipPath id={`food-bpw-clip-${id}`}>
          <path d="M 14 22 L 14 91 A 13 13 0 0 0 40 91 L 40 22 Z" />
        </clipPath>
      </defs>

      {/* Blue ribbed screw cap (unsealed / lifted slightly when target active) */}
      <g
        style={{
          transform: hover || highlight ? 'translateY(-4px) rotate(-6deg)' : 'translateY(0)',
          transformOrigin: '27px 14px',
          transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="13" y="4" width="28" height="12" rx="3" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.3" />
        <line x1="18" y1="6.5" x2="18" y2="13.5" stroke="#BAE6FD" strokeWidth="0.9" opacity="0.7" />
        <line x1="27" y1="6.5" x2="27" y2="13.5" stroke="#BAE6FD" strokeWidth="0.9" opacity="0.7" />
        <line x1="36" y1="6.5" x2="36" y2="13.5" stroke="#BAE6FD" strokeWidth="0.9" opacity="0.7" />
      </g>

      {/* Glass tube body */}
      <path
        d="M 13 20 L 13 91 A 14 14 0 0 0 41 91 L 41 20"
        fill="rgba(255,255,255,0.88)"
        stroke={hover ? '#0284C7' : highlight ? '#0EA5E9' : '#64748B'}
        strokeWidth={hover || highlight ? '2.2' : '1.6'}
      />

      {/* Liquid column + curved meniscus */}
      <g clipPath={`url(#food-bpw-clip-${id})`}>
        <rect
          x="12"
          y={liqY}
          width="30"
          height={liqH + 6}
          fill={liquidColor}
          opacity={transferred ? 0.92 : 0.72}
          style={{
            transition: 'y 360ms cubic-bezier(0.22, 1, 0.36, 1), height 360ms cubic-bezier(0.22, 1, 0.36, 1), fill 300ms ease',
          }}
        />
        <ellipse
          cx="27"
          cy={liqY}
          rx="13.5"
          ry="2.6"
          fill="#FFFFFF"
          opacity="0.78"
          style={{ transition: 'cy 360ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        {/* Vortex swirl lines */}
        {wobbling && (
          <path
            d="M 18 68 Q 27 62 36 68 Q 27 74 18 80 Q 27 86 36 80"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.85"
          />
        )}
        {/* White ceramic graduation lines */}
        <line x1="16" y1="54" x2="23" y2="54" stroke="#475569" strokeWidth="1" opacity="0.6" />
        <line x1="16" y1="70" x2="21" y2="70" stroke="#475569" strokeWidth="0.9" opacity="0.5" />
        <line x1="16" y1="86" x2="21" y2="86" stroke="#475569" strokeWidth="0.9" opacity="0.5" />
      </g>

      {/* Dispensed droplet splash animation */}
      {splashing && (
        <g className="animate-bounce">
          <circle cx="27" cy="28" r="2.8" fill="#F59E0B" opacity="0.9" />
          <circle cx="24" cy="39" r="2.0" fill="#FBBF24" opacity="0.8" />
          <circle cx="30" cy="43" r="1.8" fill="#FFFFFF" opacity="0.9" />
        </g>
      )}

      {/* Label strip */}
      <rect x="14.5" y="25" width="25" height="14" rx="2" fill="rgba(255,255,255,0.96)" stroke="#CBD5E1" strokeWidth="0.9" />
      <text
        x="27"
        y="35"
        textAnchor="middle"
        fontSize="8.8"
        fontWeight="900"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill="#0F172A"
        direction="ltr"
      >
        {label}
      </text>

      {/* Top glass lip */}
      <ellipse cx="27" cy="20" rx="14.5" ry="3.2" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.3" />

      {/* Specular highlights */}
      <path d="M 18 24 L 18 90" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
      <path d="M 36 42 L 36 86" stroke="#CBD5E1" strokeWidth="1" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
};

/** Circular translucent-rimmed Petri dish SVG showing empty / droplet / glossy agar states */
const PetriDishSvg: React.FC<{
  label: string;
  inoculated: boolean;
  poured: boolean;
  swirled: boolean;
  swirlPct?: number;
  highlight?: boolean;
  hover?: boolean;
  inverted?: boolean;
  className?: string;
}> = ({
  label,
  inoculated,
  poured,
  swirled,
  swirlPct = 0,
  highlight = false,
  hover = false,
  inverted = false,
  className = 'w-[62px] h-[62px] sm:w-[74px] sm:h-[74px]',
}) => (
  <svg
    viewBox="0 0 80 80"
    className={`${className} overflow-visible transition-transform duration-150 ${
      hover ? 'scale-105' : 'scale-100'
    }`}
    aria-hidden="true"
    style={{ direction: 'ltr' }}
  >
    <defs>
      <radialGradient id={`food-agar-grad-${label}`} cx="38%" cy="34%" r="65%">
        <stop offset="0%" stopColor={swirled ? '#FEF3C7' : '#FDE68A'} />
        <stop offset="68%" stopColor={swirled ? '#FCD34D' : '#F59E0B'} stopOpacity={swirled ? 0.88 : 0.72} />
        <stop offset="100%" stopColor="#D97706" stopOpacity={swirled ? 0.76 : 0.65} />
      </radialGradient>
    </defs>

    {/* Ground shadow */}
    <ellipse cx="40" cy="46" rx="34" ry="30" fill="#64748B" opacity="0.18" />

    {/* Outer translucent polystyrene dish rim */}
    <circle
      cx="40"
      cy="40"
      r="35"
      fill="rgba(241, 245, 249, 0.86)"
      stroke={hover ? '#0284C7' : highlight ? '#0EA5E9' : '#94A3B8'}
      strokeWidth={hover || highlight ? '2.6' : '1.8'}
    />
    {/* Inner dish floor */}
    <circle cx="40" cy="40" r="30.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

    {/* Inoculum droplet (1 mL sample before agar pour) */}
    {inoculated && !poured && (
      <g>
        <ellipse cx="40" cy="43" rx="11.5" ry="9" fill="#FDE68A" opacity="0.88" stroke="#D97706" strokeWidth="0.9" />
        <ellipse cx="36" cy="40" rx="3.4" ry="2.2" fill="#FFFFFF" opacity="0.8" />
      </g>
    )}

    {/* Glossy molten / solidified PCA agar layer */}
    {poured && (
      <g>
        <circle
          cx="40"
          cy="40"
          r="29.5"
          fill={`url(#food-agar-grad-${label})`}
          opacity={inverted ? 0.92 : 0.96}
        />
        {/* Swirl ripple ring while mixing figure-8 */}
        {!swirled && (
          <path
            d="M 24 40 C 24 27, 40 27, 40 40 C 40 53, 56 53, 56 40"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={0.45 + (swirlPct / 100) * 0.45}
            strokeDasharray="6 4"
          />
        )}
        {/* Solidified translucent glossy highlight arc */}
        <path
          d="M 20 29 A 22 22 0 0 1 48 18"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.72"
        />
        {/* Tiny micro-bubble glint if swirled */}
        {swirled && (
          <>
            <circle cx="54" cy="49" r="1.4" fill="#FFFFFF" opacity="0.65" />
            <circle cx="29" cy="52" r="1.1" fill="#FFFFFF" opacity="0.55" />
          </>
        )}
      </g>
    )}

    {/* Crisp top glass rim reflection */}
    <path
      d="M 16 26 A 27 27 0 0 1 60 22"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
      opacity="0.82"
    />

    {/* Compact center label printed lightly on bottom */}
    <text
      x="40"
      y="43"
      textAnchor="middle"
      fontSize="11.5"
      fontWeight="900"
      fontFamily="ui-sans-serif, system-ui, sans-serif"
      fill={poured ? '#78350F' : '#334155'}
      opacity={poured ? 0.92 : 0.85}
      direction="ltr"
    >
      {label}
    </text>
  </svg>
);

/** Molten PCA 45 °C glass reagent bottle for pouring agar */
const MoltenPcaBottleSvg: React.FC<{
  ready?: boolean;
  poured?: boolean;
  pouring?: boolean;
  className?: string;
}> = ({ ready = false, poured = false, pouring = false, className = 'w-[48px] h-[74px]' }) => (
  <svg
    viewBox="0 0 58 88"
    className={`${className} overflow-visible`}
    aria-hidden="true"
    style={{ direction: 'ltr' }}
  >
    <defs>
      <clipPath id="food-pca-bottle-clip">
        <path d="M 18 22 L 10 34 L 10 74 Q 10 80 16 80 L 42 80 Q 48 80 48 74 L 48 34 L 40 22 Z" />
      </clipPath>
    </defs>

    <ellipse cx="29" cy="83" rx="18" ry="2.8" fill="#64748B" opacity="0.25" />

    {/* Orange high-temp screw cap (removed visually while pouring) */}
    {!pouring && (
      <g>
        <rect x="19" y="5" width="20" height="10" rx="2.5" fill="#EA580C" stroke="#9A3412" strokeWidth="1.2" />
        <rect x="18" y="15" width="22" height="3.5" rx="1" fill="#F97316" stroke="#9A3412" strokeWidth="0.9" />
      </g>
    )}

    {/* Borosilicate flask body */}
    <path
      d="M 19 18.5 L 19 22 L 9.5 34.5 L 9.5 74 Q 9.5 80.5 16 80.5 L 42 80.5 Q 48.5 80.5 48.5 74 L 48.5 34.5 L 39 22 L 39 18.5 Z"
      fill="rgba(255,255,255,0.9)"
      stroke={ready ? '#EA580C' : '#64748B'}
      strokeWidth={ready ? '2.2' : '1.5'}
      strokeLinejoin="round"
    />

    {/* Golden molten agar fill */}
    <g clipPath="url(#food-pca-bottle-clip)">
      <rect
        x="9"
        y={poured ? 64 : 38}
        width="40"
        height={poured ? 18 : 44}
        fill={poured ? '#FDE68A' : '#F59E0B'}
        opacity={poured ? 0.65 : 0.92}
        style={{ transition: 'y 400ms ease, height 400ms ease' }}
      />
      <ellipse
        cx="29"
        cy={poured ? 64 : 38}
        rx="19"
        ry="2.6"
        fill="#FEF3C7"
        opacity="0.82"
      />
      <rect x="13" y="47" width="32" height="19" rx="2" fill="rgba(255,255,255,0.94)" stroke="#FED7AA" strokeWidth="0.9" />
      <rect x="13" y="47" width="32" height="4" fill="#EA580C" />
      <text x="29" y="59" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#0F172A" direction="ltr">
        PCA
      </text>
      <text x="29" y="64.5" textAnchor="middle" fontSize="5" fontWeight="800" fill="#C2410C" direction="ltr">
        45 °C
      </text>
    </g>

    {/* Pour stream when hovering over dishes */}
    {pouring && (
      <path
        d="M 25 14 Q 14 2 8 24"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.9"
      />
    )}

    <path d="M 14 36 L 14 71" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" opacity="0.78" />
  </svg>
);

export function FoodSerialDilutionScene({
  state,
  onMountTip,
  onEjectTip,
  onTransferTube,
  onVortexTube,
  onInoculatePlate,
  onPourPca,
  onSwirlStep,
  onStartIncubation,
  onProceedScene3,
  onDragStateChange,
  onAspiratedSourceChange,
  onLoadedPlatesChange,
}: FoodSerialDilutionSceneProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [aspiratedSource, setAspiratedSource] = useState<'10-1' | DilutionLevelId | null>(null);
  const [usedTipsCount, setUsedTipsCount] = useState(0);
  const [loadedPlates, setLoadedPlates] = useState<Record<DilutionLevelId, boolean>>(EMPTY_LOADED);
  const [drag, setDrag] = useState<DragSession | null>(null);
  const [springBack, setSpringBack] = useState<SpringBackState | null>(null);
  const [ejectingTipAnim, setEjectingTipAnim] = useState(false);
  const [popPipette, setPopPipette] = useState(false);
  const [splashTube, setSplashTube] = useState<DilutionLevelId | null>(null);
  const [wobbleTube, setWobbleTube] = useState<DilutionLevelId | null>(null);
  const [pouringPcaAnim, setPouringPcaAnim] = useState(false);

  const springTimerRef = useRef<number | null>(null);
  const batchRef = useRef(state.batch.batchCode);
  const lastSwirlPosRef = useRef<{ x: number; y: number } | null>(null);
  const swirlAccumRef = useRef(0);

  // Refs for hit-testing & spring-back home rects
  const pipetteSlotRef = useRef<HTMLDivElement | null>(null);
  const tipBoxRef = useRef<HTMLDivElement | null>(null);
  const wasteBinRef = useRef<HTMLDivElement | null>(null);
  const bag101Ref = useRef<HTMLDivElement | null>(null);
  const tubeRefs = useRef<Record<DilutionLevelId, HTMLDivElement | null>>({
    '10-2': null,
    '10-3': null,
    '10-4': null,
  });
  const plateRefs = useRef<Record<DilutionLevelId, HTMLDivElement | null>>({
    '10-2': null,
    '10-3': null,
    '10-4': null,
  });
  const platesZoneRef = useRef<HTMLDivElement | null>(null);
  const pcaBottleSlotRef = useRef<HTMLDivElement | null>(null);
  const incubatorRef = useRef<HTMLDivElement | null>(null);

  const allDilutionsDone = areAllDilutionsComplete(state);
  const allInoculated = areAllPlatesInoculated(state);
  const allPoured = areAllPlatesPoured(state);
  const allSwirled = areAllPlatesSwirled(state);
  const nextReq = getNextRequiredDilutionTransfer(state);
  const tubeAwaitingVortex = getTubeAwaitingVortex(state);
  const completedDilutions = LEVELS.filter(
    (l) => state.dilutions[l.id].transferred && state.dilutions[l.id].vortexed
  ).length;
  const loadedCount = LEVELS.filter((l) => loadedPlates[l.id]).length;

  // Reset UI-only states when a fresh batch starts or plates reset
  useEffect(() => {
    if (batchRef.current !== state.batch.batchCode) {
      batchRef.current = state.batch.batchCode;
      setAspiratedSource(null);
      setUsedTipsCount(0);
      setLoadedPlates(EMPTY_LOADED);
      setDrag(null);
      setSpringBack(null);
    }
  }, [state.batch.batchCode]);

  // Clear aspirated source if tip gets ejected externally
  useEffect(() => {
    if (!state.tipMounted && aspiratedSource !== null) {
      setAspiratedSource(null);
    }
  }, [state.tipMounted, aspiratedSource]);

  useEffect(() => {
    onDragStateChange?.(Boolean(drag));
  }, [drag, onDragStateChange]);

  useEffect(() => {
    onAspiratedSourceChange?.(aspiratedSource);
  }, [aspiratedSource, onAspiratedSourceChange]);

  useEffect(() => {
    onLoadedPlatesChange?.(loadedPlates);
  }, [loadedPlates, onLoadedPlatesChange]);

  useEffect(() => {
    return () => {
      if (springTimerRef.current !== null) {
        window.clearTimeout(springTimerRef.current);
      }
    };
  }, []);

  const triggerSpringBack = useCallback(
    (session: DragSession, homeEl: HTMLDivElement | null) => {
      const homeRect = homeEl?.getBoundingClientRect();
      if (!homeRect) return;
      const toX = homeRect.left + homeRect.width / 2 - session.width / 2;
      const toY = homeRect.top + homeRect.height / 2 - session.height / 2;
      const fromX = session.x - session.grabDx;
      const fromY = session.y - session.grabDy;
      if (springTimerRef.current !== null) {
        window.clearTimeout(springTimerRef.current);
      }
      setSpringBack({
        kind: session.kind,
        fromX,
        fromY,
        toX,
        toY,
        width: session.width,
        height: session.height,
        active: false,
      });
      requestAnimationFrame(() => {
        setSpringBack((prev) => (prev ? { ...prev, active: true } : null));
      });
      springTimerRef.current = window.setTimeout(() => {
        setSpringBack(null);
      }, 190);
    },
    []
  );

  const resolveHoverTarget = useCallback(
    (kind: DragKind, rawX: number, rawY: number, isTouch: boolean): HoverTarget => {
      const px = rawX;
      const py = rawY - (isTouch ? TOUCH_LIFT_PX : 0);

      if (kind === 'pipette') {
        if (pointInRect(px, py, tipBoxRef.current?.getBoundingClientRect(), 12)) {
          return 'tip-box';
        }
        if (pointInRect(px, py, wasteBinRef.current?.getBoundingClientRect(), 12)) {
          return 'waste-bin';
        }
        if (pointInRect(px, py, bag101Ref.current?.getBoundingClientRect(), 14)) {
          return 'bag-10-1';
        }
        for (const lvl of LEVELS) {
          if (pointInRect(px, py, tubeRefs.current[lvl.id]?.getBoundingClientRect(), 10)) {
            return `tube-${lvl.id}` as HoverTarget;
          }
        }
        if (allDilutionsDone) {
          for (const lvl of LEVELS) {
            if (pointInRect(px, py, plateRefs.current[lvl.id]?.getBoundingClientRect(), 10)) {
              return `plate-${lvl.id}` as HoverTarget;
            }
          }
        }
        return null;
      }

      if (kind === 'pca-bottle') {
        if (pointInRect(px, py, platesZoneRef.current?.getBoundingClientRect(), 14)) {
          return 'plates-zone';
        }
        return null;
      }

      if (kind.startsWith('plate-')) {
        if (pointInRect(px, py, incubatorRef.current?.getBoundingClientRect(), 16)) {
          return 'incubator';
        }
        return null;
      }

      return null;
    },
    [allDilutionsDone]
  );

  const handleVortexTap = useCallback(
    (id: DilutionLevelId) => {
      if (!state.dilutions[id].transferred || state.dilutions[id].vortexed) return;
      setWobbleTube(id);
      onVortexTube(id);
      window.setTimeout(() => {
        setWobbleTube((prev) => (prev === id ? null : prev));
      }, 420);
    },
    [state.dilutions, onVortexTube]
  );

  const startDrag = useCallback(
    (kind: DragKind, homeEl: HTMLDivElement | null, e: React.PointerEvent) => {
      if (state.incubating || state.incubationDone) return;
      if (kind === 'pca-bottle' && (!allInoculated || allPoured)) return;
      if (kind.startsWith('plate-')) {
        const id = kind.replace('plate-', '') as DilutionLevelId;
        if (!allSwirled || loadedPlates[id]) return;
      }

      e.preventDefault();
      e.stopPropagation();
      safeSetPointerCapture(e.currentTarget, e.pointerId);

      const rect = homeEl?.getBoundingClientRect();
      const width = rect?.width ?? (kind === 'pipette' ? 56 : kind === 'pca-bottle' ? 54 : 68);
      const height = rect?.height ?? (kind === 'pipette' ? 92 : kind === 'pca-bottle' ? 78 : 68);
      const grabDx = rect ? e.clientX - rect.left : width / 2;
      const grabDy = rect ? e.clientY - rect.top : height / 2;
      const isTouch = e.pointerType === 'touch';

      const hoverTarget = resolveHoverTarget(kind, e.clientX, e.clientY, isTouch);
      setDrag({
        kind,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        grabDx,
        grabDy,
        width,
        height,
        isTouch,
        moved: false,
        hoverTarget,
      });
    },
    [state.incubating, state.incubationDone, allInoculated, allPoured, allSwirled, loadedPlates, resolveHoverTarget]
  );

  const moveDrag = useCallback(
    (e: React.PointerEvent) => {
      setDrag((prev) => {
        if (!prev || prev.pointerId !== e.pointerId) return prev;
        const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
        const hoverTarget = resolveHoverTarget(prev.kind, e.clientX, e.clientY, prev.isTouch);
        return {
          ...prev,
          x: e.clientX,
          y: e.clientY,
          moved: prev.moved || dist > 6,
          hoverTarget,
        };
      });
    },
    [resolveHoverTarget]
  );

  const endDrag = useCallback(
    (e: React.PointerEvent) => {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      setDrag((current) => {
        if (!current || current.pointerId !== e.pointerId) return current;

        const target = resolveHoverTarget(current.kind, e.clientX, e.clientY, current.isTouch);
        const homeEl =
          current.kind === 'pipette'
            ? pipetteSlotRef.current
            : current.kind === 'pca-bottle'
              ? pcaBottleSlotRef.current
              : plateRefs.current[current.kind.replace('plate-', '') as DilutionLevelId];

        let handled = false;

        if (current.kind === 'pipette' && target) {
          if (target === 'tip-box') {
            if (!state.tipMounted) {
              onMountTip();
              setUsedTipsCount((c) => c + 1);
              setPopPipette(true);
              window.setTimeout(() => setPopPipette(false), 180);
              handled = true;
            }
          } else if (target === 'waste-bin') {
            if (state.tipMounted) {
              setEjectingTipAnim(true);
              setAspiratedSource(null);
              onEjectTip();
              window.setTimeout(() => setEjectingTipAnim(false), 320);
              handled = true;
            }
          } else if (target === 'bag-10-1') {
            if (state.tipMounted && !allDilutionsDone && !tubeAwaitingVortex && nextReq?.from === '10-1') {
              labAudio.playLiquidDrop();
              setAspiratedSource('10-1');
              setPopPipette(true);
              window.setTimeout(() => setPopPipette(false), 160);
              handled = true;
            } else if (!state.tipMounted) {
              labAudio.playError();
            }
          } else if (target.startsWith('tube-')) {
            const tubeId = target.replace('tube-', '') as DilutionLevelId;
            if (!state.tipMounted) {
              labAudio.playError();
            } else if (allDilutionsDone) {
              // Phase 2: aspirate from completed dilution tube to inoculate matching PCA dish
              if (!state.plates[tubeId].inoculated) {
                labAudio.playLiquidDrop();
                setAspiratedSource(tubeId);
                setPopPipette(true);
                window.setTimeout(() => setPopPipette(false), 160);
                handled = true;
              }
            } else if (tubeAwaitingVortex === tubeId && !aspiratedSource) {
              handleVortexTap(tubeId);
              handled = true;
            } else if (aspiratedSource) {
              // Dispense into target dilution tube (preserves carryover penalty if tip wasn't ejected!)
              setSplashTube(tubeId);
              window.setTimeout(() => setSplashTube((prev) => (prev === tubeId ? null : prev)), 360);
              onTransferTube(tubeId);
              setAspiratedSource(null);
              handled = true;
            } else if (
              nextReq &&
              nextReq.from === tubeId &&
              state.dilutions[tubeId].transferred &&
              state.dilutions[tubeId].vortexed
            ) {
              // Aspirate from vortexed tube for the next serial transfer
              labAudio.playLiquidDrop();
              setAspiratedSource(tubeId);
              setPopPipette(true);
              window.setTimeout(() => setPopPipette(false), 160);
              handled = true;
            } else {
              // Let engine handle wrong-order error cleanly if attempted
              labAudio.playError();
            }
          } else if (target.startsWith('plate-')) {
            const plateId = target.replace('plate-', '') as DilutionLevelId;
            if (!state.tipMounted) {
              labAudio.playError();
            } else if (allDilutionsDone && !state.plates[plateId].inoculated) {
              if (aspiratedSource === plateId || aspiratedSource !== null) {
                onInoculatePlate(plateId);
                setAspiratedSource(null);
                handled = true;
              } else {
                labAudio.playError();
              }
            }
          }
        } else if (current.kind === 'pca-bottle' && target === 'plates-zone') {
          if (allInoculated && !allPoured) {
            setPouringPcaAnim(true);
            onPourPca();
            window.setTimeout(() => setPouringPcaAnim(false), 450);
            handled = true;
          }
        } else if (current.kind.startsWith('plate-') && target === 'incubator') {
          const plateId = current.kind.replace('plate-', '') as DilutionLevelId;
          if (allSwirled && !loadedPlates[plateId]) {
            labAudio.playSoftPop();
            const nextLoaded = { ...loadedPlates, [plateId]: true };
            setLoadedPlates(nextLoaded);
            if (LEVELS.every((l) => nextLoaded[l.id])) {
              onStartIncubation();
            }
            handled = true;
          }
        }

        if (!handled && current.moved) {
          triggerSpringBack(current, homeEl);
        }
        return null;
      });
    },
    [
      resolveHoverTarget,
      state.tipMounted,
      state.plates,
      state.dilutions,
      allDilutionsDone,
      allInoculated,
      allPoured,
      allSwirled,
      tubeAwaitingVortex,
      nextReq,
      aspiratedSource,
      loadedPlates,
      onMountTip,
      onEjectTip,
      onTransferTube,
      onInoculatePlate,
      onPourPca,
      onStartIncubation,
      handleVortexTap,
      triggerSpringBack,
    ]
  );

  // Figure-8 swirl gesture directly on the Petri dish tray
  const handleSwirlPointerMove = (e: React.PointerEvent) => {
    if (!allPoured || allSwirled || e.buttons === 0) return;
    if (!lastSwirlPosRef.current) {
      lastSwirlPosRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    const dx = e.clientX - lastSwirlPosRef.current.x;
    const dy = e.clientY - lastSwirlPosRef.current.y;
    const stepDist = Math.hypot(dx, dy);
    lastSwirlPosRef.current = { x: e.clientX, y: e.clientY };
    swirlAccumRef.current += stepDist;
    if (swirlAccumRef.current >= 22) {
      swirlAccumRef.current = 0;
      onSwirlStep(18);
    }
  };

  // Liquid color visible inside the micropipette tip when aspirated
  const pipetteLiquidColor = useMemo(() => {
    if (!aspiratedSource) return null;
    if (aspiratedSource === '10-1') return '#D97706';
    if (aspiratedSource === '10-2') return '#F59E0B';
    if (aspiratedSource === '10-3') return '#FBBF24';
    return '#FDE68A';
  }, [aspiratedSource]);

  // Concise RTL/Bidi-isolated top instruction banner
  const instructionContent = useMemo(() => {
    if (state.incubationDone) {
      return isAr ? (
        <>اكتمل الحضن عند <Ltr>30 °C</Ltr> لمدة <Ltr>72h</Ltr> — انتقل لعدّ المستعمرات</>
      ) : (
        <>Incubation complete (<Ltr>30 °C · 72h</Ltr>) — proceed to colony counting</>
      );
    }
    if (state.incubating) {
      return isAr ? (
        <>جارٍ حضن الأطباق مقلوبة عند <Ltr>30.0 °C</Ltr> ({state.incubationHours} / <Ltr>72h</Ltr>)...</>
      ) : (
        <>Incubating inverted plates at <Ltr>30.0 °C</Ltr> ({state.incubationHours} / <Ltr>72h</Ltr>)...</>
      );
    }
    if (allSwirled) {
      return isAr ? (
        <>اسحب كل طبق <Ltr>PCA</Ltr> إلى حاضنة <Ltr>30 °C</Ltr> ({loadedCount}/3)</>
      ) : (
        <>Drag each <Ltr>PCA</Ltr> dish into the <Ltr>30 °C</Ltr> incubator ({loadedCount}/3)</>
      );
    }
    if (allPoured) {
      return isAr ? (
        <>حرّك إصبعك بشكل 8 فوق الأطباق للمزج ({state.swirlProgress}%)</>
      ) : (
        <>Swirl in a figure-8 over the dishes to mix ({state.swirlProgress}%)</>
      );
    }
    if (allInoculated) {
      return isAr ? (
        <>اسحب قارورة <Ltr>PCA 45 °C</Ltr> واسكبها فوق الأطباق الثلاثة</>
      ) : (
        <>Drag the <Ltr>PCA 45 °C</Ltr> bottle over the dishes to pour agar</>
      );
    }
    if (allDilutionsDone) {
      if (!state.tipMounted) {
        return isAr ? (
          <>اسحب الماصة إلى صندوق الأطراف لتركيب طرف معقّم</>
        ) : (
          <>Drag micropipette to the Tip Box to mount a sterile tip</>
        );
      }
      if (aspiratedSource && aspiratedSource !== '10-1') {
        const lbl = aspiratedSource === '10-2' ? '10⁻²' : aspiratedSource === '10-3' ? '10⁻³' : '10⁻⁴';
        return isAr ? (
          <>أفرغ <Ltr>1 mL</Ltr> داخل طبق <Ltr>PCA {lbl}</Ltr></>
        ) : (
          <>Dispense <Ltr>1 mL</Ltr> into the matching <Ltr>PCA {lbl}</Ltr> dish</>
        );
      }
      const nextPlate = LEVELS.find((l) => !state.plates[l.id].inoculated);
      return isAr ? (
        <>اسحب <Ltr>1 mL</Ltr> من أنبوب <Ltr>{nextPlate?.label ?? '10⁻²'}</Ltr> ثم لقّح طبقه</>
      ) : (
        <>Aspirate <Ltr>1 mL</Ltr> from <Ltr>{nextPlate?.label ?? '10⁻²'}</Ltr> and plate matching dish</>
      );
    }
    if (tubeAwaitingVortex) {
      const lbl = tubeAwaitingVortex === '10-2' ? '10⁻²' : tubeAwaitingVortex === '10-3' ? '10⁻³' : '10⁻⁴';
      return isAr ? (
        <>اضغط أنبوب <Ltr>{lbl}</Ltr> لمزجه جيداً قبل المتابعة</>
      ) : (
        <>Tap tube <Ltr>{lbl}</Ltr> to vortex-mix before next transfer</>
      );
    }
    if (nextReq && state.tipMounted && state.tipContaminated) {
      return isAr ? (
        <>اسحب الماصة إلى سلة الطرد للتخلّص من الطرف المستعمل</>
      ) : (
        <>Drag micropipette to the Waste Bin to eject the used tip</>
      );
    }
    if (!state.tipMounted) {
      return isAr ? (
        <>اسحب الماصة إلى صندوق الأطراف لتركيب طرف <Ltr>1 mL</Ltr> معقّم</>
      ) : (
        <>Drag micropipette to the Tip Box to attach a sterile <Ltr>1 mL</Ltr> tip</>
      );
    }
    if (aspiratedSource && nextReq) {
      const toLbl = nextReq.to === '10-2' ? '10⁻²' : nextReq.to === '10-3' ? '10⁻³' : '10⁻⁴';
      return isAr ? (
        <>اسحب الماصة وأفرغ <Ltr>1 mL</Ltr> داخل أنبوب <Ltr>{toLbl}</Ltr></>
      ) : (
        <>Drag micropipette and dispense <Ltr>1 mL</Ltr> into tube <Ltr>{toLbl}</Ltr></>
      );
    }
    if (nextReq) {
      const fromLbl = nextReq.from === '10-1' ? '10⁻¹' : nextReq.from === '10-2' ? '10⁻²' : '10⁻³';
      const toLbl = nextReq.to === '10-2' ? '10⁻²' : nextReq.to === '10-3' ? '10⁻³' : '10⁻⁴';
      return isAr ? (
        <>اسحب <Ltr>1 mL</Ltr> من <Ltr>{fromLbl}</Ltr> لنقلها إلى <Ltr>{toLbl}</Ltr></>
      ) : (
        <>Aspirate <Ltr>1 mL</Ltr> from <Ltr>{fromLbl}</Ltr> to dilute into <Ltr>{toLbl}</Ltr></>
      );
    }
    return isAr ? 'أكمل التخفيفات العشرية بالسحب والإفلات' : 'Complete serial dilutions via drag & drop';
  }, [state, isAr, allSwirled, allPoured, allInoculated, allDilutionsDone, aspiratedSource, tubeAwaitingVortex, nextReq, loadedCount]);

  // Portal floating element renderer (1:1 real SVG object under finger)
  const renderDraggedVisual = (kind: DragKind, hoverTarget: HoverTarget, isActive: boolean) => {
    if (kind === 'pipette') {
      const tilt =
        hoverTarget === 'bag-10-1' || (hoverTarget && hoverTarget.startsWith('tube-'))
          ? -10
          : hoverTarget === 'waste-bin'
            ? 14
            : hoverTarget === 'tip-box'
              ? -6
              : isActive
                ? -4
                : 0;
      return (
        <LalMicropipetteSvg
          hasTip={state.tipMounted}
          liquidColor={pipetteLiquidColor}
          volumeText="1000"
          angleDeg={tilt}
          popScale={popPipette}
          ejectingTip={ejectingTipAnim}
          className="w-12 h-[92px] drop-shadow-xl"
        />
      );
    }
    if (kind === 'pca-bottle') {
      const overDishes = hoverTarget === 'plates-zone';
      return (
        <div
          style={{
            transform: overDishes ? 'rotate(-36deg)' : 'rotate(-6deg)',
            transition: 'transform 160ms ease',
          }}
        >
          <MoltenPcaBottleSvg
            ready
            pouring={overDishes}
            className="w-[52px] h-[78px] drop-shadow-xl"
          />
        </div>
      );
    }
    const id = kind.replace('plate-', '') as DilutionLevelId;
    const lvl = LEVELS.find((l) => l.id === id)!;
    return (
      <PetriDishSvg
        label={lvl.label}
        inoculated={state.plates[id].inoculated}
        poured={state.plates[id].pcaPoured}
        swirled={state.plates[id].swirled}
        swirlPct={state.swirlProgress}
        inverted={hoverTarget === 'incubator'}
        className="w-[66px] h-[66px] drop-shadow-xl"
      />
    );
  };

  const pipetteStatusLabel = !state.tipMounted
    ? isAr ? 'بلا طرف' : 'No Tip'
    : aspiratedSource
      ? '1 mL'
      : state.tipContaminated
        ? isAr ? 'طرف مستعمل' : 'Used Tip'
        : isAr ? 'طرف معقّم' : 'Sterile Tip';

  const incProgressPct = Math.round((state.incubationHours / INCUBATION_DURATION_HOURS) * 100);

  return (
    <div
      className="flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden"
      style={{ touchAction: drag ? 'none' : 'auto' }}
    >
      {/* Zone 1: Compact Instruction Banner + Arabic Counter */}
      <div className="shrink-0 flex items-center justify-between gap-2 rounded-2xl bg-slate-900 text-white px-3 py-1.5 shadow-2xs">
        <p className="text-[11px] sm:text-xs font-extrabold leading-tight min-w-0 truncate">
          {instructionContent}
        </p>
        <span
          data-testid="food-dilution-counter"
          className="shrink-0 rounded-lg bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10.5px] font-extrabold text-sky-300 tabular-nums whitespace-nowrap"
        >
          {isAr
            ? `${completedDilutions}/3 أنابيب`
            : `${completedDilutions}/3 Tubes`}
        </span>
      </div>

      {/* Middle Interactive Bench Area (Responsive: stacked zero-scroll on 390×844, spacious 2-col on desktop) */}
      <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 gap-2 overflow-hidden">
        {/* Zone 2: Amber 10⁻¹ Bottle + Brushed-Aluminum Dilution Rack (3 BPW Tubes) */}
        <section className="md:col-span-6 min-h-0 flex flex-col justify-between rounded-2xl bg-gradient-to-b from-slate-50 via-white to-slate-100 border border-slate-200 px-2.5 py-2 shadow-inner overflow-hidden">
          <div className="flex items-center justify-between gap-1 shrink-0">
            <span className="text-[10.5px] sm:text-[11px] font-extrabold text-slate-700 truncate">
              {isAr ? (
                <>سلسلة التخفيفات العشرية (<Ltr>9 mL BPW</Ltr>)</>
              ) : (
                <>Serial Dilutions (<Ltr>9 mL BPW</Ltr>)</>
              )}
            </span>
            {state.lastTipReuseWarning && (
              <span className="text-[10px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-1.5 py-0.5 whitespace-nowrap shrink-0">
                {isAr ? 'تلوث مرحّل' : 'Carryover!'}
              </span>
            )}
          </div>

          <div className="flex-1 min-h-0 flex items-end justify-center gap-2.5 sm:gap-4 pt-1">
            {/* Primary 10⁻¹ Amber Homogenate Bottle */}
            <div
              ref={bag101Ref}
              data-testid="food-bag-10-1"
              className={`relative flex flex-col items-center shrink-0 pb-1 px-1 rounded-2xl transition-all ${
                drag?.kind === 'pipette' && drag.hoverTarget === 'bag-10-1'
                  ? 'ring-2 ring-amber-500 bg-amber-50/70'
                  : nextReq?.from === '10-1' && state.tipMounted && !aspiratedSource
                    ? 'ring-2 ring-amber-300/80 bg-amber-50/40'
                    : ''
              }`}
            >
              <Suspension10Minus1BottleSvg
                active={nextReq?.from === '10-1' && state.tipMounted && !aspiratedSource}
                hover={drag?.kind === 'pipette' && drag.hoverTarget === 'bag-10-1'}
                className="w-[50px] h-[88px] sm:w-[58px] sm:h-[100px]"
              />
              <span className="mt-0.5 text-[10px] font-extrabold text-amber-900 whitespace-nowrap leading-none">
                {isAr ? (
                  <>المعلّق <Ltr>10⁻¹</Ltr></>
                ) : (
                  <><Ltr>10⁻¹</Ltr> Stock</>
                )}
              </span>
            </div>

            {/* Brushed-Aluminum Tube Rack holding 3 borosilicate BPW tubes */}
            <div className="relative flex-1 max-w-[270px] flex flex-col items-stretch justify-end">
              <div className="flex items-end justify-around px-1.5 relative z-10">
                {LEVELS.map((lvl) => {
                  const t = state.dilutions[lvl.id];
                  const isTarget =
                    (Boolean(aspiratedSource) && nextReq?.to === lvl.id) ||
                    (allDilutionsDone && !state.plates[lvl.id].inoculated && !aspiratedSource && state.tipMounted);
                  const isSource =
                    (!allDilutionsDone && nextReq?.from === lvl.id && t.transferred && t.vortexed && !aspiratedSource) ||
                    (allDilutionsDone && !state.plates[lvl.id].inoculated && !aspiratedSource);
                  const awaitsMix = tubeAwaitingVortex === lvl.id;
                  const isHovered = drag?.kind === 'pipette' && drag.hoverTarget === `tube-${lvl.id}`;

                  return (
                    <div
                      key={lvl.id}
                      ref={(el) => {
                        tubeRefs.current[lvl.id] = el;
                      }}
                      data-testid={`food-tube-${lvl.id}`}
                      onClick={() => {
                        if (awaitsMix) handleVortexTap(lvl.id);
                      }}
                      className={`relative flex flex-col items-center px-1 pt-1 rounded-xl transition-all ${
                        awaitsMix ? 'cursor-pointer ring-2 ring-sky-500 bg-sky-50/70' : ''
                      } ${
                        isHovered
                          ? 'ring-2 ring-emerald-500 bg-emerald-50/70'
                          : isTarget && !awaitsMix
                            ? 'ring-2 ring-amber-400/70 bg-amber-50/40'
                            : isSource && state.tipMounted && !awaitsMix
                              ? 'ring-1 ring-sky-300/80'
                              : ''
                      }`}
                    >
                      {awaitsMix && (
                        <button
                          type="button"
                          data-testid="food-vortex-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVortexTap(lvl.id);
                          }}
                          className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-0.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white px-2 py-0.5 text-[9px] font-extrabold shadow-xs whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className="w-2.5 h-2.5 animate-spin" style={{ animationDuration: '2.8s' }} aria-hidden="true" />
                          <span>{isAr ? 'مزج' : 'Mix'}</span>
                        </button>
                      )}
                      <BpwDilutionTubeSvg
                        id={lvl.id}
                        label={lvl.label}
                        transferred={t.transferred}
                        vortexed={t.vortexed}
                        splashing={splashTube === lvl.id}
                        highlight={isTarget || awaitsMix}
                        hover={isHovered}
                        wobbling={wobbleTube === lvl.id}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Brushed-Aluminum Rack Base Rails */}
              <div className="relative -mt-2 h-6 rounded-xl bg-gradient-to-b from-slate-200 via-slate-300 to-slate-400 border border-slate-400/90 shadow-sm flex items-center justify-around px-2">
                {LEVELS.map((lvl) => {
                  const done = state.dilutions[lvl.id].transferred && state.dilutions[lvl.id].vortexed;
                  return (
                    <span
                      key={lvl.id}
                      className={`text-[9.5px] font-extrabold tabular-nums leading-none whitespace-nowrap ${
                        done ? 'text-emerald-900' : 'text-slate-700'
                      }`}
                    >
                      <Ltr>{lvl.label}</Ltr> {done ? '✓' : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Zone 3: Petri Dish Pour-Plate Tray + Molten PCA Bottle + Digital 30.0 °C Incubator */}
        <section className="md:col-span-6 min-h-0 flex flex-col justify-between gap-1.5 overflow-hidden">
          {/* Sub-row A: 3 Circular Petri Dishes + Draggable Molten PCA 45 °C Bottle */}
          <div
            ref={platesZoneRef}
            data-testid="food-pour-plates-zone"
            onPointerMove={handleSwirlPointerMove}
            onPointerUp={() => {
              lastSwirlPosRef.current = null;
            }}
            onClick={() => {
              if (allPoured && !allSwirled) onSwirlStep(34);
            }}
            className={`relative flex-1 min-h-0 flex items-center justify-between gap-1.5 rounded-2xl border px-2 py-1.5 transition-all overflow-hidden ${
              drag?.kind === 'pca-bottle' && drag.hoverTarget === 'plates-zone'
                ? 'bg-amber-50/90 border-amber-400 ring-2 ring-amber-400'
                : allPoured && !allSwirled
                  ? 'bg-sky-50/70 border-sky-300 cursor-grab active:cursor-grabbing'
                  : 'bg-white border-slate-200'
            }`}
          >
            {/* 3 Circular Petri Dishes */}
            <div className="flex-1 min-w-0 flex items-center justify-around gap-1">
              {LEVELS.map((lvl) => {
                const p = state.plates[lvl.id];
                const isSeatedInInc = loadedPlates[lvl.id];
                const isBeingDragged = drag?.kind === `plate-${lvl.id}`;
                const canDragDish = allSwirled && !isSeatedInInc && !state.incubating && !state.incubationDone;
                const isPipetteTarget =
                  allDilutionsDone &&
                  !p.inoculated &&
                  drag?.kind === 'pipette' &&
                  drag.hoverTarget === `plate-${lvl.id}`;

                return (
                  <div key={lvl.id} className="flex flex-col items-center gap-0.5 shrink-0">
                    <div
                      ref={(el) => {
                        plateRefs.current[lvl.id] = el;
                      }}
                      data-testid={`food-plate-${lvl.id}`}
                      onPointerDown={(e) => {
                        if (canDragDish) startDrag(`plate-${lvl.id}`, plateRefs.current[lvl.id], e);
                      }}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      className={`relative w-[64px] h-[64px] sm:w-[76px] sm:h-[76px] rounded-full flex items-center justify-center transition-all ${
                        canDragDish ? 'cursor-grab active:cursor-grabbing touch-none' : ''
                      } ${
                        isPipetteTarget ? 'ring-2 ring-emerald-500 bg-emerald-50/60' : ''
                      }`}
                      style={{ touchAction: canDragDish ? 'none' : 'auto' }}
                    >
                      {isSeatedInInc || isBeingDragged || springBack?.kind === `plate-${lvl.id}` ? (
                        <div className="w-[58px] h-[58px] sm:w-[68px] sm:h-[68px] rounded-full border-2 border-dashed border-slate-300 bg-slate-50/60" />
                      ) : (
                        <PetriDishSvg
                          label={lvl.label}
                          inoculated={p.inoculated}
                          poured={p.pcaPoured}
                          swirled={p.swirled}
                          swirlPct={state.swirlProgress}
                          highlight={
                            (allDilutionsDone && !p.inoculated && state.tipMounted) || canDragDish
                          }
                          hover={isPipetteTarget}
                        />
                      )}
                    </div>
                    <span className="text-[9.5px] font-extrabold text-slate-600 leading-none whitespace-nowrap">
                      <Ltr>PCA {lvl.label}</Ltr>
                      {p.swirled ? ' ✓' : p.pcaPoured ? ' •' : p.inoculated ? ' ◉' : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Draggable Molten PCA 45 °C Bottle */}
            <div className="shrink-0 flex flex-col items-center gap-0.5 ps-1 border-s border-slate-200/80">
              <div
                ref={pcaBottleSlotRef}
                data-testid="food-pca-bottle"
                onPointerDown={(e) => {
                  if (allInoculated && !allPoured) {
                    startDrag('pca-bottle', pcaBottleSlotRef.current, e);
                  }
                }}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className={`relative w-[50px] h-[68px] sm:w-[54px] sm:h-[76px] flex items-center justify-center rounded-xl transition-all ${
                  allInoculated && !allPoured
                    ? 'cursor-grab active:cursor-grabbing ring-2 ring-amber-400/80 bg-amber-50/60'
                    : 'opacity-80'
                }`}
                style={{ touchAction: allInoculated && !allPoured ? 'none' : 'auto' }}
              >
                {drag?.kind === 'pca-bottle' || springBack?.kind === 'pca-bottle' ? (
                  <div className="w-[40px] h-[60px] rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/30" />
                ) : (
                  <MoltenPcaBottleSvg
                    ready={allInoculated && !allPoured}
                    poured={allPoured}
                    pouring={pouringPcaAnim}
                    className="w-[46px] h-[68px] sm:w-[50px] sm:h-[74px]"
                  />
                )}
              </div>
              <span className="text-[9.5px] font-extrabold text-amber-800 leading-none whitespace-nowrap">
                <Ltr>45 °C</Ltr>
              </span>
            </div>

            {/* Compact Swirl Ring Handle when poured & awaiting figure-8 mix */}
            {allPoured && !allSwirled && (
              <button
                type="button"
                data-testid="food-swirl-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onSwirlStep(34);
                }}
                className="absolute top-1 end-1 z-10 inline-flex items-center gap-1 rounded-full bg-sky-600 hover:bg-sky-700 text-white px-2 py-0.5 text-[9.5px] font-extrabold shadow-sm cursor-pointer"
              >
                <RefreshCw className="w-2.5 h-2.5" aria-hidden="true" />
                <span className="tabular-nums">{state.swirlProgress}%</span>
              </button>
            )}
          </div>

          {/* Sub-row B: Sleek Digital 30.0 °C Incubator with 3 Glass-Door Slots */}
          <div
            ref={incubatorRef}
            data-testid="food-incubator-unit"
            className={`shrink-0 h-[92px] sm:h-[104px] rounded-2xl bg-slate-800 border-2 p-1.5 flex items-stretch gap-2 shadow-sm transition-all ${
              drag?.kind.startsWith('plate-') && drag.hoverTarget === 'incubator'
                ? 'border-emerald-400 ring-2 ring-emerald-400/70'
                : state.incubating
                  ? 'border-amber-500/80'
                  : 'border-slate-700'
            }`}
          >
            {/* Dark Digital LED Readout Panel */}
            <div className="w-[96px] sm:w-[112px] shrink-0 rounded-xl bg-slate-950 border border-slate-700 px-2 py-1.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-bold text-slate-400 truncate">
                  {isAr ? 'حاضنة' : 'INC'}
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    state.incubationDone
                      ? 'bg-emerald-400'
                      : state.incubating
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-sky-400'
                  }`}
                />
              </div>
              <div className="text-center leading-none">
                <div className="font-lab-mono text-[15px] sm:text-base font-black text-emerald-400 tabular-nums">
                  <Ltr>30.0 °C</Ltr>
                </div>
                <div className="mt-1 font-lab-mono text-[10px] font-extrabold text-amber-300 tabular-nums whitespace-nowrap">
                  {isAr ? (
                    <>{state.incubationHours} / 72 ساعة</>
                  ) : (
                    <Ltr>{state.incubationHours}h / 72h</Ltr>
                  )}
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-150 ${
                    state.incubationDone ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${incProgressPct}%` }}
                />
              </div>
            </div>

            {/* Clear Glass Chamber Door with 3 Fillable Dish Slots */}
            <div
              className={`relative flex-1 min-w-0 rounded-xl border border-slate-600/90 px-2 py-1 flex flex-col justify-between transition-colors ${
                state.incubating
                  ? 'bg-gradient-to-b from-amber-500/25 via-amber-400/15 to-slate-900/70'
                  : state.incubationDone
                    ? 'bg-gradient-to-b from-emerald-500/20 to-slate-900/65'
                    : 'bg-gradient-to-b from-slate-700/60 to-slate-900/75'
              }`}
            >
              <span className="text-[9.5px] font-bold text-slate-200 leading-none truncate">
                {isAr ? (
                  <>حاضنة <Ltr>30 °C</Ltr> (72 ساعة)</>
                ) : (
                  <>Incubator <Ltr>30 °C (72h)</Ltr></>
                )}
              </span>

              <div className="grid grid-cols-3 gap-1.5 items-center flex-1 min-h-0">
                {LEVELS.map((lvl) => {
                  const seated = loadedPlates[lvl.id] || state.incubating || state.incubationDone;
                  return (
                    <div
                      key={lvl.id}
                      data-testid={`food-incubator-slot-${lvl.id}`}
                      className={`h-[44px] sm:h-[52px] rounded-xl border flex flex-col items-center justify-center transition-all ${
                        seated
                          ? 'bg-amber-200/20 border-amber-300/70'
                          : allSwirled
                            ? 'bg-slate-900/50 border-dashed border-sky-400/80'
                            : 'bg-slate-900/40 border-dashed border-slate-600'
                      }`}
                    >
                      {seated ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <div className="w-8 h-3 rounded-full bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 border border-amber-600/60 shadow-inner" />
                          <span className="text-[8.5px] font-extrabold text-amber-100 leading-none">
                            <Ltr>{lvl.label}</Ltr>
                          </span>
                        </div>
                      ) : (
                        <span className="text-[9px] font-bold text-slate-400 leading-none">
                          <Ltr>{lvl.label}</Ltr>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Glass glare diagonal sheen */}
              <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-tr from-transparent via-white/5 to-white/10" />
            </div>
          </div>
        </section>
      </div>

      {/* Zone 4: Compact Tactile 1 mL Pipetting Dock (ZERO action buttons!) OR Scene 3 Advance Button */}
      {state.incubationDone ? (
        <div className="shrink-0 flex items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
          <button
            type="button"
            data-testid="food-goto-scene3-btn"
            onClick={onProceedScene3}
            className="tactile-btn h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 border-emerald-800 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap w-full sm:w-auto"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isAr ? (
                <>المرحلة 3: عدّ المستعمرات و <Ltr>CFU/g</Ltr></>
              ) : (
                <>Next: Count Colonies & <Ltr>CFU/g</Ltr></>
              )}
            </span>
            <ArrowRight
              className={`w-4 h-4 shrink-0 ${isAr ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      ) : (
        <div className="shrink-0 rounded-2xl bg-slate-50/95 border border-slate-200 px-2 py-1.5 grid grid-cols-3 gap-2 items-end">
          {/* Draggable 1 mL (1000 µL) Micropipette — reused directly from LalBenchSvgs */}
          <div className="flex flex-col items-center gap-0.5">
            <div
              ref={pipetteSlotRef}
              data-testid="food-pipette-tool"
              onPointerDown={(e) => startDrag('pipette', pipetteSlotRef.current, e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className="relative w-14 h-[78px] sm:h-[84px] flex items-center justify-center rounded-xl cursor-grab active:cursor-grabbing hover:bg-white/80 transition-colors"
              style={{ touchAction: 'none' }}
            >
              {drag?.kind === 'pipette' || springBack?.kind === 'pipette' ? (
                <div className="w-9 h-[68px] rounded-xl border-2 border-dashed border-sky-300 bg-sky-50/40" />
              ) : (
                <LalMicropipetteSvg
                  hasTip={state.tipMounted}
                  liquidColor={pipetteLiquidColor}
                  volumeText="1000"
                  popScale={popPipette}
                  ejectingTip={ejectingTipAnim}
                  className="w-11 h-[76px] sm:h-[82px]"
                />
              )}
            </div>
            <span
              className={`text-[10px] font-extrabold leading-none whitespace-nowrap ${
                state.tipContaminated
                  ? 'text-amber-700'
                  : state.tipMounted
                    ? 'text-sky-700'
                    : 'text-slate-600'
              }`}
            >
              {aspiratedSource ? <Ltr>{pipetteStatusLabel}</Ltr> : pipetteStatusLabel}
            </span>
          </div>

          {/* Open Hinged Sterile Tip Box — reused directly from LalBenchSvgs */}
          <div className="flex flex-col items-center gap-0.5">
            <div
              ref={tipBoxRef}
              data-testid="food-tip-box"
              className={`h-[78px] sm:h-[84px] px-2 flex items-center justify-center rounded-xl transition-all ${
                drag?.kind === 'pipette' && drag.hoverTarget === 'tip-box'
                  ? 'ring-2 ring-sky-500 bg-sky-50'
                  : !state.tipMounted
                    ? 'ring-1 ring-sky-300/80 bg-white/70'
                    : ''
              }`}
            >
              <LalTipBoxSvg
                hasEmptySlot={usedTipsCount > 0}
                emptyCount={usedTipsCount}
                highlight={!state.tipMounted}
                hoverActive={drag?.kind === 'pipette' && drag.hoverTarget === 'tip-box'}
                className="w-[70px] h-[58px] sm:w-[76px] sm:h-[62px]"
              />
            </div>
            <span className="text-[10px] font-extrabold text-slate-700 leading-none whitespace-nowrap">
              {isAr ? 'صندوق الأطراف' : 'Tip Box'}
            </span>
          </div>

          {/* Red/Slate Flip-Top Tip Waste Bin — reused directly from LalBenchSvgs */}
          <div className="flex flex-col items-center gap-0.5">
            <div
              ref={wasteBinRef}
              data-testid="food-waste-bin"
              className={`h-[78px] sm:h-[84px] px-2 flex items-center justify-center rounded-xl transition-all ${
                drag?.kind === 'pipette' && drag.hoverTarget === 'waste-bin'
                  ? 'ring-2 ring-rose-500 bg-rose-50'
                  : state.tipMounted && state.tipContaminated
                    ? 'ring-1 ring-rose-300/80 bg-white/70'
                    : ''
              }`}
            >
              <LalWasteBinSvg
                highlight={state.tipMounted && state.tipContaminated}
                hoverActive={drag?.kind === 'pipette' && drag.hoverTarget === 'waste-bin'}
                lidOpen={ejectingTipAnim}
                className="w-[54px] h-[58px] sm:w-[60px] sm:h-[62px]"
              />
            </div>
            <span className="text-[10px] font-extrabold text-rose-700 leading-none whitespace-nowrap">
              {isAr ? 'سلة الطرد' : 'Waste Bin'}
            </span>
          </div>
        </div>
      )}

      {/* Topmost 1:1 GPU translate3d Drag Portal */}
      {typeof document !== 'undefined' &&
        drag &&
        createPortal(
          <div className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden">
            <div
              style={{
                position: 'fixed',
                left: 0,
                top: 0,
                width: `${drag.width}px`,
                height: `${drag.height}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translate3d(${drag.x - drag.grabDx}px, ${
                  drag.y - drag.grabDy - (drag.isTouch ? TOUCH_LIFT_PX : 0)
                }px, 0)`,
                willChange: 'transform',
              }}
            >
              {renderDraggedVisual(drag.kind, drag.hoverTarget, true)}
            </div>
          </div>,
          document.body
        )}

      {/* Smooth ~180ms Spring-Back on Invalid Drop */}
      {typeof document !== 'undefined' &&
        springBack &&
        createPortal(
          <div className="fixed inset-0 z-50 pointer-events-none select-none overflow-hidden">
            <div
              style={{
                position: 'fixed',
                left: 0,
                top: 0,
                width: `${springBack.width}px`,
                height: `${springBack.height}px`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translate3d(${
                  springBack.active ? springBack.toX : springBack.fromX
                }px, ${springBack.active ? springBack.toY : springBack.fromY}px, 0)`,
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {renderDraggedVisual(springBack.kind, null, false)}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
