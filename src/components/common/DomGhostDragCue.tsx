import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface ViewportPoint {
  x: number;
  y: number;
}

export interface DomGhostDragCueProps {
  /** Strictly true ONLY in training mode when a cue should be shown */
  active: boolean;
  /** CSS selector for the source element (tool/bottle/tube/button) */
  fromSelector?: string;
  /** CSS selector for the target drop/pour zone */
  toSelector?: string;
  /** Gesture type to animate */
  actionType: 'drag' | 'tap';
  /** Tiny localized floating pill label (e.g., "اسكب هنا" / "Pour here") */
  label?: string;
  /** Increment to force-replay the cue immediately (e.g., from the "Show Me" button) */
  forceShowTrigger?: number;
  /** Step key — changing this reveals the cue immediately for the new step */
  stepKey?: string;
  /** Idle delay in ms before gently reappearing after interaction (default 6000 ms) */
  idleDelayMs?: number;
  /** Optional auto-hide duration in ms (used by smart fallback 3-second tap pulse) */
  autoHideAfterMs?: number;
  /** Optional text direction for the label pill */
  labelDir?: 'rtl' | 'ltr';
  /** Optional test ID */
  testId?: string;
}

function getElementCenter(selector: string | undefined): ViewportPoint | null {
  if (!selector || typeof document === 'undefined') return null;
  let el: Element | null = null;
  try {
    el = document.querySelector(selector);
  } catch {
    return null;
  }
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  // Ignore elements completely outside viewport
  if (
    rect.right < 0 ||
    rect.bottom < 0 ||
    rect.left > window.innerWidth ||
    rect.top > window.innerHeight
  ) {
    return null;
  }
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

/**
 * Universal viewport-level ghost-hand overlay (`fixed inset-0 z-40 pointer-events-none`)
 * that dynamically tracks HTML or SVG DOM elements via `getBoundingClientRect()`.
 * Strictly renders `null` when inactive (Exam Mode).
 */
export const DomGhostDragCue: React.FC<DomGhostDragCueProps> = ({
  active,
  fromSelector,
  toSelector,
  actionType,
  label,
  forceShowTrigger = 0,
  stepKey,
  idleDelayMs = 6000,
  autoHideAfterMs,
  labelDir,
  testId = 'dom-ghost-drag-cue',
}) => {
  const uid = useId().replace(/[:]/g, '');
  const idleTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);
  const prevForceRef = useRef<number>(forceShowTrigger);
  const rafRef = useRef<number | null>(null);

  const [visible, setVisible] = useState<boolean>(active);
  const [animCycle, setAnimCycle] = useState<number>(0);
  const [coords, setCoords] = useState<{
    from: ViewportPoint | null;
    to: ViewportPoint | null;
    vw: number;
    vh: number;
  }>({ from: null, to: null, vw: 1280, vh: 720 });

  const clearTimers = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  };

  const scheduleAutoHideIfNeeded = () => {
    if (autoHideAfterMs && autoHideAfterMs > 0) {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
      }
      autoHideTimerRef.current = window.setTimeout(() => {
        autoHideTimerRef.current = null;
        setVisible(false);
      }, autoHideAfterMs);
    }
  };

  const scheduleReappear = () => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      idleTimerRef.current = null;
      setVisible(true);
      setAnimCycle((c) => c + 1);
      scheduleAutoHideIfNeeded();
    }, Math.max(1000, idleDelayMs));
  };

  // Show immediately when activated or when step changes
  const trackingKey = `${stepKey ?? ''}|${fromSelector ?? ''}|${toSelector ?? ''}|${actionType}`;
  useEffect(() => {
    clearTimers();
    if (!active) {
      setVisible(false);
      return;
    }
    setVisible(true);
    setAnimCycle((c) => c + 1);
    scheduleAutoHideIfNeeded();
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, trackingKey]);

  // Force replay immediately on Show Me trigger
  useEffect(() => {
    if (!active) {
      prevForceRef.current = forceShowTrigger;
      return;
    }
    if (forceShowTrigger !== prevForceRef.current) {
      prevForceRef.current = forceShowTrigger;
      clearTimers();
      setVisible(true);
      setAnimCycle((c) => c + 1);
      scheduleAutoHideIfNeeded();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, forceShowTrigger]);

  // Hide instantly on any pointerdown; reappear after idleDelayMs (unless autoHide-only fallback)
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const onPointerDown = () => {
      clearTimers();
      setVisible(false);
    };
    const onPointerEnd = () => {
      if (!autoHideAfterMs) {
        scheduleReappear();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerEnd, { passive: true });
    return () => {
      clearTimers();
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, idleDelayMs, autoHideAfterMs]);

  // Track live DOM bounding rects via resize, scroll, and rAF while active & visible
  useEffect(() => {
    if (!active || !visible || typeof window === 'undefined') return;

    const sync = () => {
      const nextFrom = getElementCenter(fromSelector);
      const nextTo = actionType === 'drag' ? getElementCenter(toSelector) : nextFrom;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setCoords((prev) => {
        const sameFrom =
          prev.from === nextFrom ||
          (prev.from &&
            nextFrom &&
            Math.abs(prev.from.x - nextFrom.x) < 1 &&
            Math.abs(prev.from.y - nextFrom.y) < 1);
        const sameTo =
          prev.to === nextTo ||
          (prev.to &&
            nextTo &&
            Math.abs(prev.to.x - nextTo.x) < 1 &&
            Math.abs(prev.to.y - nextTo.y) < 1);
        if (sameFrom && sameTo && prev.vw === vw && prev.vh === vh) return prev;
        return { from: nextFrom, to: nextTo, vw, vh };
      });
    };

    sync();
    const tick = () => {
      sync();
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    let settleTimer: number | null = null;
    const syncAfterRotation = () => {
      sync();
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        window.requestAnimationFrame(() => window.requestAnimationFrame(sync));
      }, 120);
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync);
      ro.observe(document.documentElement);
      const fromEl = fromSelector ? document.querySelector(fromSelector) : null;
      const toEl = toSelector ? document.querySelector(toSelector) : null;
      if (fromEl) ro.observe(fromEl);
      if (toEl) ro.observe(toEl);
    }

    window.addEventListener('resize', syncAfterRotation, { passive: true });
    window.addEventListener('orientationchange', syncAfterRotation, { passive: true });
    window.visualViewport?.addEventListener('resize', syncAfterRotation, { passive: true });
    window.addEventListener('scroll', sync, { passive: true, capture: true });

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      ro?.disconnect();
      window.removeEventListener('resize', syncAfterRotation);
      window.removeEventListener('orientationchange', syncAfterRotation);
      window.visualViewport?.removeEventListener('resize', syncAfterRotation);
      window.removeEventListener('scroll', sync, { capture: true });
    };
  }, [active, visible, fromSelector, toSelector, actionType]);

  const pathId = `dom-ghost-path-${uid}-${animCycle}`;
  const arrowId = `dom-ghost-arrow-${uid}`;
  const shadowId = `dom-ghost-shadow-${uid}`;

  const geometry = useMemo(() => {
    const f = coords.from;
    const t = coords.to;
    if (!f) return null;
    if (actionType !== 'drag' || !t) return { from: f, to: f, dist: 0, dragPath: '' };
    const dx = t.x - f.x;
    const dy = t.y - f.y;
    const dist = Math.hypot(dx, dy);
    const midX = (f.x + t.x) / 2;
    const midY = (f.y + t.y) / 2;
    const lift = Math.min(72, Math.max(28, dist * 0.28));
    const ctrlX = midX;
    const ctrlY = Math.max(24, midY - lift);
    return {
      from: f,
      to: t,
      dist,
      dragPath: `M ${f.x.toFixed(1)} ${f.y.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${t.x.toFixed(1)} ${t.y.toFixed(1)}`,
    };
  }, [coords.from, coords.to, actionType]);

  // Strictly null in Exam mode or when hidden / unmounted targets
  if (!active || !visible || !geometry) {
    return null;
  }

  const { from, to, dist, dragPath } = geometry;
  const isDragArc = actionType === 'drag' && dist > 16;
  const labelAnchor = isDragArc ? to : from;
  const resolvedLabel = label?.trim();
  const labelWidth = resolvedLabel
    ? Math.max(60, Math.min(160, resolvedLabel.length * 7.2 + 20))
    : 0;
  const clampedLabelX = Math.max(
    labelWidth / 2 + 8,
    Math.min(coords.vw - labelWidth / 2 - 8, labelAnchor.x)
  );
  const clampedLabelY = Math.max(22, labelAnchor.y - 36);

  return (
    <div
      data-testid={testId}
      data-action-type={actionType}
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none select-none overflow-hidden"
      style={{ pointerEvents: 'none' }}
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${coords.vw} ${coords.vh}`}
        className="w-full h-full block pointer-events-none"
        style={{ pointerEvents: 'none' }}
      >
        <defs>
          <marker
            id={arrowId}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="#0D9488" />
          </marker>
          <filter id={shadowId} x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="2.2"
              floodColor="#0F172A"
              floodOpacity="0.34"
            />
          </filter>
        </defs>

        <style>{`
          @keyframes labcraft-dom-ghost-dash {
            from { stroke-dashoffset: 24; }
            to { stroke-dashoffset: 0; }
          }
          @keyframes labcraft-dom-ghost-ring {
            0% { r: 18px; opacity: 0.85; stroke-width: 2.8px; }
            72% { r: 34px; opacity: 0.14; stroke-width: 1.4px; }
            100% { r: 38px; opacity: 0; stroke-width: 1px; }
          }
          @keyframes labcraft-dom-ghost-tap {
            0%, 100% { transform: translate(0px, -6px) scale(1); }
            45% { transform: translate(0px, 3px) scale(0.9); }
            62% { transform: translate(0px, -1px) scale(0.96); }
          }
          @keyframes labcraft-dom-ghost-fade {
            0% { opacity: 0; }
            12% { opacity: 1; }
            82% { opacity: 1; }
            100% { opacity: 0.15; }
          }
        `}</style>

        {/* Source pulsing teal ring */}
        <circle
          cx={from.x}
          cy={from.y}
          r={22}
          fill="#14B8A6"
          fillOpacity={0.14}
          stroke="#0D9488"
          strokeWidth={2.2}
          strokeOpacity={0.8}
        />
        <circle
          cx={from.x}
          cy={from.y}
          r={18}
          fill="none"
          stroke="#0D9488"
          strokeWidth={2.4}
          style={{ animation: 'labcraft-dom-ghost-ring 1.85s ease-out infinite' }}
        />

        {/* Drag mode: dashed drop zone + curved animated arc + gliding pointing hand */}
        {isDragArc ? (
          <g>
            <circle
              cx={to.x}
              cy={to.y}
              r={28}
              fill="#14B8A6"
              fillOpacity={0.12}
              stroke="#0D9488"
              strokeWidth={2.2}
              strokeDasharray="6 4"
            />
            <path
              id={pathId}
              d={dragPath}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={5.5}
              strokeLinecap="round"
              strokeOpacity={0.75}
            />
            <path
              d={dragPath}
              fill="none"
              stroke="#0D9488"
              strokeWidth={2.8}
              strokeLinecap="round"
              strokeDasharray="6 6"
              markerEnd={`url(#${arrowId})`}
              style={{ animation: 'labcraft-dom-ghost-dash 0.9s linear infinite' }}
            />
            <g
              filter={`url(#${shadowId})`}
              style={{ animation: 'labcraft-dom-ghost-fade 2.1s ease-in-out infinite' }}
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
              <g transform="translate(-8, -2) scale(1.18)">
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
        ) : (
          /* Tap mode: pulsing dashed ring + bobbing pointing hand */
          <g transform={`translate(${from.x.toFixed(1)}, ${from.y.toFixed(1)})`}>
            <g filter={`url(#${shadowId})`}>
              <g style={{ animation: 'labcraft-dom-ghost-tap 1.25s ease-in-out infinite' }}>
                <g transform="translate(-8, 0) scale(1.18)">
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

        {/* Localized floating target label pill */}
        {resolvedLabel && (
          <g transform={`translate(${clampedLabelX.toFixed(1)}, ${clampedLabelY.toFixed(1)})`}>
            <rect
              x={-labelWidth / 2}
              y={-12}
              width={labelWidth}
              height={22}
              rx={11}
              fill="#0F766E"
              fillOpacity={0.95}
              stroke="#FFFFFF"
              strokeWidth={1.3}
            />
            <text
              x={0}
              y={0}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={10.5}
              fontWeight={800}
              fill="#FFFFFF"
              direction={labelDir}
            >
              {resolvedLabel}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};
