import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  Calculator,
  Check,
  Copy,
  Delete,
  GripHorizontal,
  Maximize2,
  Minus,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  evaluateCalcExpression,
  toggleExpressionSign,
  type CalcContextValue,
} from '../../engine/labCalculator';

export type { CalcContextValue };

export interface LabCalculatorDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Optional live lab readings shown as one-tap insertion chips above the display */
  contextValues?: CalcContextValue[];
  /** Optional callback to paste the calculated result directly into the active input field */
  onApplyResult?: ((formatted: string, numericValue: number) => void) | null;
  /** Optional label describing which field `onApplyResult` populates */
  applyTargetLabel?: { ar: string; en: string } | null;
  testId?: string;
}

type DockEdge = 'bottom' | 'top';

interface FreePos {
  x: number;
  y: number;
}

interface HistoryEntry {
  expr: string;
  formatted: string;
}

const ERROR_COPY: Record<'syntax' | 'domain' | 'divzero', { ar: string; en: string }> = {
  syntax: { ar: 'صيغة غير صحيحة', en: 'Syntax Error' },
  domain: { ar: 'خارج المجال الرياضي', en: 'Math Error' },
  divzero: { ar: 'لا يمكن القسمة على صفر', en: 'Division by 0' },
};

const SAFE_MARGIN_PX = 8;

function getViewportSize() {
  if (typeof window === 'undefined') return { vw: 390, vh: 844 };
  const vv = window.visualViewport;
  return {
    vw: Math.round(vv?.width ?? window.innerWidth),
    vh: Math.round(vv?.height ?? window.innerHeight),
  };
}

function clampPos(pos: FreePos, width: number, height: number): FreePos {
  const { vw, vh } = getViewportSize();
  const maxX = Math.max(SAFE_MARGIN_PX, vw - width - SAFE_MARGIN_PX);
  const maxY = Math.max(SAFE_MARGIN_PX, vh - height - SAFE_MARGIN_PX);
  return {
    x: Math.max(SAFE_MARGIN_PX, Math.min(maxX, Math.round(pos.x))),
    y: Math.max(SAFE_MARGIN_PX, Math.min(maxY, Math.round(pos.y))),
  };
}

/**
 * Floating, non-blocking, draggable & dockable scientific lab calculator.
 * - ZERO full-screen blocking backdrop and ZERO body scroll lock.
 * - Outer layer is strictly `pointer-events-none`; only the calculator panel/pill accepts events.
 * - `touch-action: none` is applied strictly on the top drag handle strip.
 * - Supports free X/Y dragging, one-tap Top/Bottom snap, minimize-to-pill (state preserved),
 *   and sets `data-calc-dock="bottom"` + `--calc-offset-bottom` on `<html>` when docked at bottom
 *   so underlying lab tables/inputs can scroll completely above the panel.
 * - Works cleanly in BOTH Training and Exam modes (neutral calculator, no formula spoilers).
 */
export const LabCalculatorDrawer: React.FC<LabCalculatorDrawerProps> = ({
  open,
  onClose,
  contextValues = [],
  onApplyResult = null,
  applyTargetLabel = null,
  testId = 'lab-calculator-drawer',
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  // Persistent calculator state (preserved across minimize/expand, drag, snap & rotation)
  const [expr, setExpr] = useState<string>('');
  const [resultText, setResultText] = useState<string>('0');
  const [lastNumeric, setLastNumeric] = useState<number>(0);
  const [ans, setAns] = useState<number>(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [errorKind, setErrorKind] = useState<'syntax' | 'domain' | 'divzero' | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Floating position & window chrome state
  const [minimized, setMinimized] = useState<boolean>(false);
  const [dock, setDock] = useState<DockEdge>('bottom');
  const [freePos, setFreePos] = useState<FreePos | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragMetaRef = useRef<{
    pointerId: number;
    grabX: number;
    grabY: number;
    width: number;
    height: number;
  } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const closeDrawer = useCallback(() => {
    setMinimized(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Close gracefully with Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeDrawer]);

  // Keep freely dragged panel strictly inside viewport bounds on resize / orientation change
  useEffect(() => {
    if (!open) return;
    const reclamp = () => {
      setFreePos((prev) => {
        if (!prev || !panelRef.current) return prev;
        const rect = panelRef.current.getBoundingClientRect();
        return clampPos(prev, rect.width, rect.height);
      });
    };
    window.addEventListener('resize', reclamp);
    window.addEventListener('orientationchange', reclamp);
    window.visualViewport?.addEventListener('resize', reclamp);
    return () => {
      window.removeEventListener('resize', reclamp);
      window.removeEventListener('orientationchange', reclamp);
      window.visualViewport?.removeEventListener('resize', reclamp);
    };
  }, [open]);

  // Publish global bottom scroll spacer variable when expanded & docked at bottom
  useLayoutEffect(() => {
    const root = document.documentElement;
    const clearSpacer = () => {
      root.removeAttribute('data-calc-dock');
      root.style.setProperty('--calc-offset-bottom', '0px');
    };

    if (!open || minimized || dock !== 'bottom' || freePos !== null) {
      clearSpacer();
      return;
    }

    const applyMeasuredSpacer = () => {
      const el = panelRef.current;
      if (!el) return;
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        root.setAttribute('data-calc-dock', 'bottom');
        root.style.setProperty('--calc-offset-bottom', `${h + 18}px`);
      }
    };

    applyMeasuredSpacer();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && panelRef.current) {
      ro = new ResizeObserver(applyMeasuredSpacer);
      ro.observe(panelRef.current);
    }
    window.addEventListener('resize', applyMeasuredSpacer);
    window.addEventListener('orientationchange', applyMeasuredSpacer);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', applyMeasuredSpacer);
      window.removeEventListener('orientationchange', applyMeasuredSpacer);
      clearSpacer();
    };
  }, [open, minimized, dock, freePos]);

  // Smooth X/Y pointer dragging strictly on the drag handle strip
  const handleDragStart = useCallback((e: React.PointerEvent<HTMLElement>) => {
    // Do not initiate drag when tapping action buttons inside the bar
    if ((e.target as HTMLElement).closest('button')) return;
    if (!panelRef.current) return;

    const rect = panelRef.current.getBoundingClientRect();
    dragMetaRef.current = {
      pointerId: e.pointerId,
      grabX: e.clientX - rect.left,
      grabY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore environments without pointer capture
    }
    // Anchor immediately to current visual position without jumping
    setFreePos(clampPos({ x: rect.left, y: rect.top }, rect.width, rect.height));
  }, []);

  const handleDragMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    const next = clampPos(
      { x: e.clientX - meta.grabX, y: e.clientY - meta.grabY },
      meta.width,
      meta.height
    );
    setFreePos(next);
  }, []);

  const handleDragEnd = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    dragMetaRef.current = null;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  }, []);

  const handleToggleDock = useCallback(() => {
    labAudio.playClick();
    setFreePos(null);
    setDock((prev) => (prev === 'bottom' ? 'top' : 'bottom'));
  }, []);

  const handleToggleMinimize = useCallback(() => {
    labAudio.playClick();
    setFreePos(null);
    setMinimized((prev) => !prev);
  }, []);

  const appendToken = useCallback(
    (token: string, isOperator = false) => {
      labAudio.playClick();
      setErrorKind(null);
      setExpr((prev) => {
        if (justEvaluated) {
          setJustEvaluated(false);
          if (isOperator) {
            return `ANS${token}`;
          }
          return token;
        }
        return `${prev}${token}`;
      });
    },
    [justEvaluated]
  );

  const handleInsertChip = useCallback((rawVal: string) => {
    const cleaned = rawVal.replace(/[^\d.eE+\-−]/g, '').replaceAll('-', '−');
    if (!cleaned) return;
    labAudio.playClick();
    setErrorKind(null);
    setJustEvaluated(false);
    const safeInsert = cleaned.startsWith('−') ? `(${cleaned})` : cleaned;
    setExpr((prev) => `${prev}${safeInsert}`);
  }, []);

  const handleClear = useCallback(() => {
    labAudio.playClick();
    setExpr('');
    setResultText('0');
    setLastNumeric(0);
    setErrorKind(null);
    setJustEvaluated(false);
  }, []);

  const handleBackspace = useCallback(() => {
    labAudio.playClick();
    setErrorKind(null);
    setJustEvaluated(false);
    setExpr((prev) => {
      const multiTokens = ['sqrt(', 'pow10(', 'log(', 'ln(', 'exp(', '×10^(', 'ANS'];
      for (const tok of multiTokens) {
        if (prev.endsWith(tok)) {
          return prev.slice(0, -tok.length);
        }
      }
      return prev.slice(0, -1);
    });
  }, []);

  const handleToggleSign = useCallback(() => {
    labAudio.playClick();
    setErrorKind(null);
    setJustEvaluated(false);
    setExpr((prev) => toggleExpressionSign(prev));
  }, []);

  const handleEvaluate = useCallback(() => {
    labAudio.playClick();
    const trimmed = expr.trim();
    const res = evaluateCalcExpression(expr, ans);
    if (res.ok && res.value !== null) {
      setResultText(res.formatted);
      setLastNumeric(res.value);
      setAns(res.value);
      setErrorKind(null);
      setJustEvaluated(true);
      if (trimmed) {
        setHistory((prev) => {
          const next = [{ expr: trimmed, formatted: res.formatted }, ...prev];
          return next.slice(0, 6);
        });
      }
    } else {
      setErrorKind(res.error ?? 'syntax');
      setResultText(res.formatted);
      setJustEvaluated(false);
    }
  }, [expr, ans]);

  const handleCopy = useCallback(async () => {
    const target = errorKind ? '' : resultText;
    if (!target) return;
    labAudio.playClick();
    try {
      await navigator.clipboard.writeText(target);
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = target;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      } catch {
        // Ignore clipboard failure silently
      }
    }
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
  }, [errorKind, resultText]);

  const handleApply = useCallback(() => {
    if (!onApplyResult) return;
    let valueToApply = lastNumeric;
    let formattedToApply = resultText;
    if (expr.trim() && !justEvaluated) {
      const evaluated = evaluateCalcExpression(expr, ans);
      if (!evaluated.ok || evaluated.value === null) {
        setErrorKind(evaluated.error ?? 'syntax');
        setResultText(evaluated.formatted);
        return;
      }
      valueToApply = evaluated.value;
      formattedToApply = evaluated.formatted;
      setResultText(evaluated.formatted);
      setLastNumeric(evaluated.value);
      setAns(evaluated.value);
      setErrorKind(null);
      setJustEvaluated(true);
    }
    if (errorKind) return;
    labAudio.playSuccess();
    onApplyResult(formattedToApply, valueToApply);
    closeDrawer();
  }, [onApplyResult, expr, justEvaluated, ans, errorKind, lastNumeric, resultText, closeDrawer]);

  if (!open || typeof document === 'undefined') return null;

  // Live preview without overwriting ANS
  const livePreview =
    expr.trim() && !justEvaluated
      ? evaluateCalcExpression(expr, ans)
      : null;

  const displayOutput = errorKind
    ? ERROR_COPY[errorKind][lang]
    : livePreview && livePreview.ok
      ? livePreview.formatted
      : resultText;

  const sciKeys: Array<{ label: string; aria: string; onClick: () => void; testId: string }> = [
    { label: 'x²', aria: 'square', onClick: () => appendToken('²', true), testId: 'calc-key-sq' },
    { label: '√', aria: 'square root', onClick: () => appendToken('sqrt('), testId: 'calc-key-sqrt' },
    { label: 'log', aria: 'base 10 log', onClick: () => appendToken('log('), testId: 'calc-key-log' },
    { label: 'ln', aria: 'natural log', onClick: () => appendToken('ln('), testId: 'calc-key-ln' },
    { label: '10ˣ', aria: 'ten to the x', onClick: () => appendToken('pow10('), testId: 'calc-key-10x' },
    { label: 'eˣ', aria: 'e to the x', onClick: () => appendToken('exp('), testId: 'calc-key-ex' },
    { label: '×10ˣ', aria: 'scientific notation', onClick: () => appendToken('×10^('), testId: 'calc-key-sci' },
    { label: 'ANS', aria: 'previous answer', onClick: () => appendToken('ANS'), testId: 'calc-key-ans' },
  ];

  // Positioning class for docked vs freely dragged modes
  const dockWrapperClasses = freePos
    ? ''
    : dock === 'top'
      ? 'fixed inset-x-0 top-0 z-[95] pointer-events-none flex justify-center sm:justify-end px-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-4'
      : 'fixed inset-x-0 bottom-0 z-[95] pointer-events-none flex justify-center sm:justify-end px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4';

  const freeStyle: React.CSSProperties | undefined = freePos
    ? {
        position: 'fixed',
        left: `${freePos.x}px`,
        top: `${freePos.y}px`,
        zIndex: 95,
      }
    : undefined;

  // Compact Draggable Mini-Pill (~40px tall)
  if (minimized) {
    const pillNode = (
      <div
        ref={panelRef}
        role="region"
        aria-label={isAr ? 'الآلة الحاسبة المصغّرة' : 'Minimized Calculator'}
        data-testid={`${testId}-minimized`}
        data-calc-panel="true"
        style={freeStyle}
        className={`pointer-events-auto h-10 inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/95 backdrop-blur-md text-white shadow-xl pl-2 pr-1.5 ${
          isDragging ? 'ring-2 ring-sky-400/80 shadow-2xl' : ''
        }`}
      >
        <div
          data-testid="calc-drag-handle"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          title={isAr ? 'اسحب للتحريك' : 'Drag to move'}
          className="touch-none cursor-grab active:cursor-grabbing inline-flex items-center gap-1.5 pl-1 pr-1.5 h-full select-none"
        >
          <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <Calculator className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span
            dir="ltr"
            className="font-lab-mono text-xs font-extrabold text-emerald-300 max-w-[130px] truncate [unicode-bidi:isolate]"
          >
            {errorKind ? ERROR_COPY[errorKind][lang] : `= ${displayOutput}`}
          </span>
        </div>

        <button
          type="button"
          data-testid="calc-snap-btn"
          onClick={handleToggleDock}
          aria-label={dock === 'bottom' ? (isAr ? 'تثبيت أعلى' : 'Snap to top') : (isAr ? 'تثبيت أسفل' : 'Snap to bottom')}
          title={dock === 'bottom' ? (isAr ? 'أعلى' : 'Top') : (isAr ? 'أسفل' : 'Bottom')}
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          {dock === 'bottom' ? (
            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          data-testid="calc-restore-btn"
          onClick={handleToggleMinimize}
          aria-label={isAr ? 'توسيع الآلة الحاسبة' : 'Expand calculator'}
          title={isAr ? 'توسيع' : 'Expand'}
          className="w-7 h-7 rounded-full bg-sky-500/80 hover:bg-sky-400 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-testid="calc-close-btn"
          onClick={() => {
            labAudio.playClick();
            closeDrawer();
          }}
          aria-label={isAr ? 'إغلاق الآلة الحاسبة' : 'Close calculator'}
          title={isAr ? 'إغلاق' : 'Close'}
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-rose-500/85 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );

    if (freePos) {
      return createPortal(pillNode, document.body);
    }

    return createPortal(
      <div className={dockWrapperClasses} dir={isAr ? 'rtl' : 'ltr'}>
        {pillNode}
      </div>,
      document.body
    );
  }

  // Expanded Compact Floating Panel
  const panelNode = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'آلة حاسبة علمية مخبرية' : 'Scientific Lab Calculator'}
      data-testid={testId}
      data-calc-panel="true"
      data-dock={freePos ? 'free' : dock}
      style={freeStyle}
      className={`pointer-events-auto w-[min(96vw,380px)] sm:w-[296px] rounded-2xl border border-slate-300 bg-white/98 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col max-h-[52dvh] sm:max-h-[82dvh] ${
        isDragging ? 'ring-2 ring-sky-400/80' : ''
      }`}
    >
      {/* Compact Header with Drag Handle (touch-action: none ONLY here), Snap Top/Bottom, Minimize & Close */}
      <div className="shrink-0 bg-slate-900 text-white flex items-center justify-between gap-1 pl-2 pr-1.5 py-1.5">
        <div
          data-testid="calc-drag-handle"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          title={isAr ? 'اسحب لتحريك الآلة الحاسبة' : 'Drag to move calculator'}
          className="touch-none cursor-grab active:cursor-grabbing flex items-center gap-1.5 min-w-0 flex-1 py-0.5 select-none"
        >
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <Calculator className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span className="text-[11.5px] font-extrabold truncate">
            {isAr ? 'حاسبة علمية' : 'Calculator'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="calc-snap-btn"
            onClick={handleToggleDock}
            aria-label={dock === 'bottom' ? (isAr ? 'نقل للأعلى' : 'Snap to top') : (isAr ? 'نقل للأسفل' : 'Snap to bottom')}
            title={dock === 'bottom' ? (isAr ? '↑ أعلى' : '↑ Top') : (isAr ? '↓ أسفل' : '↓ Bottom')}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            {dock === 'bottom' ? (
              <>
                <ArrowUp className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'أعلى' : 'Top'}</span>
              </>
            ) : (
              <>
                <ArrowDown className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'أسفل' : 'Bot'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="calc-minimize-btn"
            onClick={handleToggleMinimize}
            aria-label={isAr ? 'تصغير الآلة الحاسبة' : 'Minimize calculator'}
            title={isAr ? 'تصغير' : 'Minimize'}
            className="h-7 px-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10.5px] font-extrabold inline-flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xs:inline">{isAr ? 'تصغير' : 'Min'}</span>
          </button>

          <button
            type="button"
            data-testid="calc-close-btn"
            onClick={() => {
              labAudio.playClick();
              closeDrawer();
            }}
            aria-label={isAr ? 'إغلاق الآلة الحاسبة' : 'Close calculator'}
            title={isAr ? 'إغلاق' : 'Close'}
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-rose-500/85 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Live Lab Numbers Strip (tappable chips inserting exact measured values) */}
      {contextValues.length > 0 && (
        <div
          data-testid="calc-context-strip"
          data-calc-internal-scroll="true"
          className="shrink-0 px-2 py-1 bg-slate-100 border-b border-slate-200 flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {contextValues.map((chip, idx) => (
            <button
              key={`${chip.label}-${idx}`}
              type="button"
              data-testid={`calc-chip-${idx}`}
              onClick={() => handleInsertChip(chip.value)}
              dir="ltr"
              className="h-6 px-2 rounded-lg border border-sky-200 bg-white hover:bg-sky-50 active:bg-sky-100 text-[10.5px] font-lab-mono font-bold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer [unicode-bidi:isolate]"
            >
              <span className="text-sky-700 font-extrabold">{chip.label}</span>
              <span className="text-slate-400 mx-0.5">=</span>
              <span>{chip.value}</span>
            </button>
          ))}
        </div>
      )}

      {/* Display + Copy Row (STRICTLY LTR even in Arabic mode) */}
      <div
        dir="ltr"
        className="shrink-0 px-2.5 py-1.5 bg-slate-950 text-white border-b border-slate-800 space-y-0.5 [unicode-bidi:isolate]"
      >
        {/* Tiny History Tape */}
        {history.length > 0 && (
          <div
            data-testid="calc-history-strip"
            data-calc-internal-scroll="true"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5"
          >
            {history.map((item, idx) => (
              <button
                key={`${item.expr}-${idx}`}
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  setExpr(item.formatted.replaceAll('-', '−'));
                  setResultText(item.formatted);
                  setErrorKind(null);
                  setJustEvaluated(false);
                }}
                dir="ltr"
                className="px-1.5 py-0.5 rounded bg-slate-800/90 hover:bg-slate-700 text-[9.5px] font-lab-mono text-slate-300 whitespace-nowrap shrink-0 cursor-pointer [unicode-bidi:isolate]"
              >
                {item.expr} = <span className="text-emerald-300 font-bold">{item.formatted}</span>
              </button>
            ))}
          </div>
        )}

        <div
          data-testid="calc-expression-display"
          dir="ltr"
          className="min-h-[16px] text-[11.5px] font-lab-mono text-slate-400 text-right truncate [unicode-bidi:isolate]"
        >
          {expr || '\u00A0'}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[9px] font-lab-mono text-slate-500 uppercase tracking-wider [unicode-bidi:isolate]">
              {ans !== 0 ? `ANS ${ans.toPrecision(4).replace(/\.?0+$/, '')}` : 'DEC'}
            </span>
            <button
              type="button"
              data-testid="calc-copy-btn"
              onClick={handleCopy}
              dir={isAr ? 'rtl' : 'ltr'}
              className="h-6 px-2 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copied ? (
                <Check className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
              )}
              <span>
                {copied ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}
              </span>
            </button>
          </div>

          <div
            data-testid="calc-result-display"
            dir="ltr"
            className={`font-lab-mono text-xl font-black text-right leading-tight truncate [unicode-bidi:isolate] ${
              errorKind ? 'text-rose-400 text-sm' : 'text-emerald-300'
            }`}
          >
            {displayOutput}
          </div>
        </div>
      </div>

      {/* Optional Paste-to-Field Action Row */}
      {onApplyResult && (
        <div className="shrink-0 px-2 py-1 bg-slate-50 border-b border-slate-200 flex items-center justify-end">
          <button
            type="button"
            data-testid="calc-apply-btn"
            onClick={handleApply}
            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer truncate max-w-full"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {applyTargetLabel
                ? isAr
                  ? `لصق في ${applyTargetLabel.ar}`
                  : `Use in ${applyTargetLabel.en}`
                : isAr
                  ? 'استخدام النتيجة'
                  : 'Use Result'}
            </span>
          </button>
        </div>
      )}

      {/* Keypad (STRICTLY LTR, internal scroll fallback on very short viewports) */}
      <div
        dir="ltr"
        data-calc-internal-scroll="true"
        className="p-1.5 bg-slate-100 space-y-1 select-none overflow-y-auto flex-1 min-h-0 [unicode-bidi:isolate]"
      >
        {/* Compact Scientific Row */}
        <div className="grid grid-cols-4 gap-1">
          {sciKeys.map((k) => (
            <button
              key={k.testId}
              type="button"
              data-testid={k.testId}
              aria-label={k.aria}
              onClick={k.onClick}
              className="h-[34px] sm:h-8 rounded-lg bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 border border-indigo-200/80 text-indigo-900 font-lab-mono text-[11px] font-extrabold cursor-pointer transition-colors"
            >
              {k.label}
            </button>
          ))}
        </div>

        {/* Primary Numeric & Operator Grid (>= 38-40px touch targets) */}
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            data-testid="calc-key-ac"
            onClick={handleClear}
            className="h-10 sm:h-9 rounded-xl bg-rose-100 hover:bg-rose-200 active:bg-rose-300 border border-rose-200 text-rose-900 font-lab-mono text-xs font-black cursor-pointer"
          >
            AC
          </button>
          <button
            type="button"
            data-testid="calc-key-lparen"
            onClick={() => appendToken('(')}
            className="h-10 sm:h-9 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-lab-mono text-sm font-extrabold cursor-pointer"
          >
            (
          </button>
          <button
            type="button"
            data-testid="calc-key-rparen"
            onClick={() => appendToken(')')}
            className="h-10 sm:h-9 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-lab-mono text-sm font-extrabold cursor-pointer"
          >
            )
          </button>
          <button
            type="button"
            data-testid="calc-key-back"
            aria-label="Backspace"
            onClick={handleBackspace}
            className="h-10 sm:h-9 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-200 text-amber-900 inline-flex items-center justify-center cursor-pointer"
          >
            <Delete className="w-4 h-4" aria-hidden="true" />
          </button>

          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`calc-key-${d}`}
              onClick={() => appendToken(d)}
              className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            data-testid="calc-key-div"
            onClick={() => appendToken('÷', true)}
            className="h-10 sm:h-9 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
          >
            ÷
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`calc-key-${d}`}
              onClick={() => appendToken(d)}
              className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            data-testid="calc-key-mul"
            onClick={() => appendToken('×', true)}
            className="h-10 sm:h-9 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
          >
            ×
          </button>

          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              data-testid={`calc-key-${d}`}
              onClick={() => appendToken(d)}
              className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            data-testid="calc-key-sub"
            onClick={() => appendToken('−', true)}
            className="h-10 sm:h-9 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
          >
            −
          </button>

          <button
            type="button"
            data-testid="calc-key-sign"
            onClick={handleToggleSign}
            className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-lab-mono text-sm font-extrabold cursor-pointer"
          >
            ±
          </button>
          <button
            type="button"
            data-testid="calc-key-0"
            onClick={() => appendToken('0')}
            className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            data-testid="calc-key-dot"
            onClick={() => appendToken('.')}
            className="h-10 sm:h-9 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-lab-mono text-base font-black cursor-pointer"
          >
            .
          </button>
          <button
            type="button"
            data-testid="calc-key-add"
            onClick={() => appendToken('+', true)}
            className="h-10 sm:h-9 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
          >
            +
          </button>

          <button
            type="button"
            data-testid="calc-key-eq"
            onClick={handleEvaluate}
            className="col-span-4 h-10 sm:h-9 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-emerald-300 font-lab-mono text-base font-black cursor-pointer shadow-xs"
          >
            =
          </button>
        </div>
      </div>
    </div>
  );

  if (freePos) {
    return createPortal(panelNode, document.body);
  }

  return createPortal(
    <div className={dockWrapperClasses} dir={isAr ? 'rtl' : 'ltr'}>
      {panelNode}
    </div>,
    document.body
  );
};
