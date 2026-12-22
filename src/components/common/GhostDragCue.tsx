import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface GhostPoint {
  x: number;
  y: number;
}

export interface GhostDragCueProps {
  /** Strictly true ONLY in training mode when the active step has a drag/tap/swirl gesture */
  active: boolean;
  /** SVG coordinate of the source bottle/tube/tool */
  from: GhostPoint;
  /** SVG coordinate of the target drop/pour zone */
  to: GhostPoint;
  /** Gesture style animated by the ghost hand */
  actionType?: 'drag' | 'tap' | 'swirl';
  /** Tiny localized pill label above/around target (e.g. "اسكب هنا" / "Pour here") */
  targetLabel?: string;
  /** Idle time in ms before the cue gently reappears after user interaction stops */
  idleDelayMs?: number;
  /** Increment to force-replay the cue immediately (e.g. from the "Show Me" button) */
  forceShowTrigger?: number;
  /** Step identifier — changing this resets visibility so new steps animate within 1s */
  stepKey?: string;
  /** Text direction for targetLabel pill */
  labelDir?: 'rtl' | 'ltr';
  /** Optional custom test id */
  testId?: string;
}

/**
 * Lightweight, zero-dependency SVG ghost-hand overlay for Training Mode guidance.
 * Always renders with `pointer-events: none` so it never blocks touch/drag gestures.
 */
export const GhostDragCue: React.FC<GhostDragCueProps> = ({
  active,
  from,
  to,
  actionType = 'drag',
  targetLabel,
  idleDelayMs = 6000,
  forceShowTrigger = 0,
  stepKey,
  labelDir,
  testId = 'ghost-drag-cue',
}) => {
  const uid = useId().replace(/[:]/g, '');
  const gRef = useRef<SVGGElement | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const prevForceRef = useRef<number>(forceShowTrigger);

  const [visible, setVisible] = useState<boolean>(active);
  const [animCycle, setAnimCycle] = useState<number>(0);

  const clearIdleTimer = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  };

  const scheduleReappear = () => {
    clearIdleTimer();
    idleTimerRef.current = window.setTimeout(() => {
      idleTimerRef.current = null;
      setVisible(true);
      setAnimCycle((c) => c + 1);
    }, Math.max(1000, idleDelayMs));
  };

  // Immediately show cue on activation or when moving to a brand-new step
  const coordKey = `${stepKey ?? ''}|${Math.round(from.x)},${Math.round(from.y)}|${Math.round(to.x)},${Math.round(to.y)}|${actionType}`;
  useEffect(() => {
    clearIdleTimer();
    if (!active) {
      setVisible(false);
      return;
    }
    setVisible(true);
    setAnimCycle((c) => c + 1);
    return clearIdleTimer;
  }, [active, coordKey]);

  // Replay immediately when user taps "Show Me"
  useEffect(() => {
    if (!active) {
      prevForceRef.current = forceShowTrigger;
      return;
    }
    if (forceShowTrigger !== prevForceRef.current) {
      prevForceRef.current = forceShowTrigger;
      clearIdleTimer();
      setVisible(true);
      setAnimCycle((c) => c + 1);
    }
  }, [active, forceShowTrigger]);

  // Hide instantly on any pointer interaction with the parent SVG; reappear after idleDelayMs
  useEffect(() => {
    if (!active) return;
    const svgEl = gRef.current?.ownerSVGElement;
    if (!svgEl) return;

    const handlePointerDown = () => {
      clearIdleTimer();
      setVisible(false);
    };
    const handlePointerEnd = () => {
      scheduleReappear();
    };

    svgEl.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
    window.addEventListener('pointerup', handlePointerEnd, { passive: true });
    window.addEventListener('pointercancel', handlePointerEnd, { passive: true });

    return () => {
      clearIdleTimer();
      svgEl.removeEventListener('pointerdown', handlePointerDown, { capture: true });
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, idleDelayMs]);

  const pathId = `ghost-path-${uid}-${animCycle}`;
  const arrowId = `ghost-arrow-${uid}`;
  const shadowId = `ghost-shadow-${uid}`;

  const geometry = useMemo(() => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const midX = (from.x + to.x) / 2;
    const midY = (from.y + to.y) / 2;
    // Curve upward gracefully perpendicular to vector
    const arcLift = Math.min(64, Math.max(22, dist * 0.28));
    const ctrlX = midX;
    const ctrlY = Math.max(18, midY - arcLift);

    const dragPath = `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    const swirlR = 22;
    const swirlPath = `M ${(from.x + swirlR).toFixed(1)} ${from.y.toFixed(1)} A ${swirlR} ${swirlR} 0 1 1 ${(from.x - swirlR).toFixed(1)} ${from.y.toFixed(1)} A ${swirlR} ${swirlR} 0 1 1 ${(from.x + swirlR).toFixed(1)} ${from.y.toFixed(1)}`;

    return { dist, dragPath, swirlPath, swirlR };
  }, [from.x, from.y, to.x, to.y]);

  // Strictly render nothing when disabled (e.g. Exam Mode)
  if (!active) {
    return null;
  }

  const resolvedLabel = targetLabel?.trim();
  const labelWidth = resolvedLabel ? Math.max(54, Math.min(138, resolvedLabel.length * 6.8 + 16)) : 0;
  const labelAnchor = actionType === 'drag' ? to : from;
  const labelY = Math.max(16, labelAnchor.y - 34);

  const isVisibleNow = visible;

  return (
    <g
      ref={gRef}
      data-testid={testId}
      data-action-type={actionType}
      data-visible={isVisibleNow ? 'true' : 'false'}
      aria-hidden="true"
      role="presentation"
      pointerEvents="none"
      style={{
        pointerEvents: 'none',
        opacity: isVisibleNow ? 1 : 0,
        transition: isVisibleNow ? 'opacity 320ms ease-out' : 'opacity 140ms ease-in',
      }}
    >
      {isVisibleNow && (
        <>
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0D9488" />
            </marker>
            <filter id={shadowId} x="-40%" y="-40%" width="180%" height="180%">
              <feDropShadow dx="0" dy="1.8" stdDeviation="1.8" floodColor="#0F172A" floodOpacity="0.32" />
            </filter>
          </defs>

          <style>{`
            @keyframes labcraft-ghost-dash {
              from { stroke-dashoffset: 24; }
              to { stroke-dashoffset: 0; }
            }
            @keyframes labcraft-ghost-ring {
              0% { r: 16px; opacity: 0.78; stroke-width: 2.6px; }
              70% { r: 30px; opacity: 0.14; stroke-width: 1.4px; }
              100% { r: 32px; opacity: 0; stroke-width: 1px; }
            }
            @keyframes labcraft-ghost-tap {
              0%, 100% { transform: translate(0px, -6px) scale(1); }
              45% { transform: translate(0px, 2px) scale(0.92); }
              60% { transform: translate(0px, -1px) scale(0.97); }
            }
            @keyframes labcraft-ghost-fade {
              0% { opacity: 0; }
              12% { opacity: 1; }
              82% { opacity: 1; }
              100% { opacity: 0.15; }
            }
          `}</style>

          {/* 1. Pulsing teal target glow ring around source object */}
          <g pointerEvents="none">
            <circle
              cx={from.x}
              cy={from.y}
              r={20}
              fill="#14B8A6"
              fillOpacity={0.14}
              stroke="#0D9488"
              strokeWidth={2}
              strokeOpacity={0.75}
            />
            <circle
              cx={from.x}
              cy={from.y}
              r={18}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.2}
              style={{ animation: 'labcraft-ghost-ring 1.9s ease-out infinite' }}
            />
          </g>

          {/* 2. DRAG MODE: smooth dashed arc + drop zone ring + gliding hand */}
          {actionType === 'drag' && geometry.dist > 14 && (
            <g pointerEvents="none">
              {/* Target drop zone soft highlight */}
              <circle
                cx={to.x}
                cy={to.y}
                r={26}
                fill="#14B8A6"
                fillOpacity={0.12}
                stroke="#0D9488"
                strokeWidth={2}
                strokeDasharray="5 4"
                strokeOpacity={0.9}
              />

              {/* Animated dashed flight arc */}
              <path
                id={pathId}
                d={geometry.dragPath}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={5.2}
                strokeLinecap="round"
                strokeOpacity={0.7}
              />
              <path
                d={geometry.dragPath}
                fill="none"
                stroke="#0D9488"
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeDasharray="6 6"
                markerEnd={`url(#${arrowId})`}
                style={{ animation: 'labcraft-ghost-dash 0.9s linear infinite' }}
              />

              {/* Gliding ghost hand icon */}
              <g
                filter={`url(#${shadowId})`}
                style={{ animation: 'labcraft-ghost-fade 2.1s ease-in-out infinite' }}
              >
                <animateMotion
                  key={animCycle}
                  dur="2.1s"
                  repeatCount="indefinite"
                  calcMode="spline"
                  keySplines="0.35 0 0.25 1"
                  keyTimes="0;1"
                >
                  <mpath href={`#${pathId}`} />
                </animateMotion>
                <g transform="translate(-7, -2) scale(1.05)">
                  <path
                    d="M7 1.5c1.1 0 2 .9 2 2V9l1.2-.3c.9-.2 1.8.2 2.2 1l.2.5 1.1-.1c1 0 1.8.6 2.1 1.5l.1.3.9.2c1 .3 1.6 1.2 1.4 2.2l-.7 3.6c-.4 2.1-2.2 3.6-4.4 3.6H9.8c-1.5 0-2.9-.7-3.8-1.9L2.2 14.5c-.7-.9-.5-2.1.4-2.8.8-.6 2-.5 2.6.2L5 12V3.5c0-1.1.9-2 2-2Z"
                    fill="#FFFFFF"
                    stroke="#0F766E"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <circle cx="7" cy="2.6" r="1.4" fill="#14B8A6" fillOpacity="0.65" />
                </g>
              </g>
            </g>
          )}

          {/* 3. TAP MODE: pulsing ripple + bobbing pointing hand */}
          {actionType === 'tap' && (
            <g pointerEvents="none">
              <circle
                cx={from.x}
                cy={from.y}
                r={14}
                fill="#14B8A6"
                fillOpacity={0.18}
                stroke="#0D9488"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              <g
                transform={`translate(${from.x.toFixed(1)}, ${from.y.toFixed(1)})`}
                filter={`url(#${shadowId})`}
              >
                <g style={{ animation: 'labcraft-ghost-tap 1.3s ease-in-out infinite' }}>
                  <g transform="translate(-7, -1) scale(1.05)">
                    <path
                      d="M7 1.5c1.1 0 2 .9 2 2V9l1.2-.3c.9-.2 1.8.2 2.2 1l.2.5 1.1-.1c1 0 1.8.6 2.1 1.5l.1.3.9.2c1 .3 1.6 1.2 1.4 2.2l-.7 3.6c-.4 2.1-2.2 3.6-4.4 3.6H9.8c-1.5 0-2.9-.7-3.8-1.9L2.2 14.5c-.7-.9-.5-2.1.4-2.8.8-.6 2-.5 2.6.2L5 12V3.5c0-1.1.9-2 2-2Z"
                      fill="#FFFFFF"
                      stroke="#0F766E"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </g>
                </g>
              </g>
            </g>
          )}

          {/* 4. SWIRL MODE: dashed orbit + orbiting hand */}
          {actionType === 'swirl' && (
            <g pointerEvents="none">
              <path
                id={pathId}
                d={geometry.swirlPath}
                fill="none"
                stroke="#0D9488"
                strokeWidth={2.2}
                strokeDasharray="5 4"
                strokeOpacity={0.9}
                style={{ animation: 'labcraft-ghost-dash 1.1s linear infinite' }}
              />
              <g filter={`url(#${shadowId})`}>
                <animateMotion key={animCycle} dur="1.8s" repeatCount="indefinite">
                  <mpath href={`#${pathId}`} />
                </animateMotion>
                <g transform="translate(-7, -2) scale(1.02)">
                  <path
                    d="M7 1.5c1.1 0 2 .9 2 2V9l1.2-.3c.9-.2 1.8.2 2.2 1l.2.5 1.1-.1c1 0 1.8.6 2.1 1.5l.1.3.9.2c1 .3 1.6 1.2 1.4 2.2l-.7 3.6c-.4 2.1-2.2 3.6-4.4 3.6H9.8c-1.5 0-2.9-.7-3.8-1.9L2.2 14.5c-.7-.9-.5-2.1.4-2.8.8-.6 2-.5 2.6.2L5 12V3.5c0-1.1.9-2 2-2Z"
                    fill="#FFFFFF"
                    stroke="#0F766E"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            </g>
          )}

          {/* 5. Compact floating localized target label pill */}
          {resolvedLabel && (
            <g pointerEvents="none" transform={`translate(${labelAnchor.x.toFixed(1)}, ${labelY.toFixed(1)})`}>
              <rect
                x={-labelWidth / 2}
                y={-11}
                width={labelWidth}
                height={18}
                rx={9}
                fill="#0F766E"
                fillOpacity={0.94}
                stroke="#FFFFFF"
                strokeWidth={1.2}
              />
              <text
                x={0}
                y={1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={8.8}
                fontWeight={800}
                fill="#FFFFFF"
                direction={labelDir}
              >
                {resolvedLabel}
              </text>
            </g>
          )}
        </>
      )}
    </g>
  );
};
