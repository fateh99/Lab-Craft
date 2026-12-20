import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  Calculator,
  Check,
  Copy,
  Delete,
  Maximize2,
  Minimize2,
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

const ERROR_COPY: Record<'syntax' | 'domain' | 'divzero', { ar: string; en: string }> = {
  syntax: { ar: 'صيغة غير صحيحة', en: 'Syntax Error' },
  domain: { ar: 'خارج المجال الرياضي', en: 'Math Error' },
  divzero: { ar: 'لا يمكن القسمة على صفر', en: 'Division by 0' },
};

/**
 * Floating non-destructive scientific lab calculator bottom-sheet / overlay.
 * - Available in BOTH Training and Exam modes (never exposes formulas).
 * - Display and keypad stay strictly `dir="ltr"` even in Arabic RTL mode.
 * - Never navigates away, resets lab state, or breaks `100dvh` workbenches.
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

  const [expr, setExpr] = useState<string>('');
  const [resultText, setResultText] = useState<string>('0');
  const [lastNumeric, setLastNumeric] = useState<number>(0);
  const [ans, setAns] = useState<number>(0);
  const [errorKind, setErrorKind] = useState<'syntax' | 'domain' | 'divzero' | null>(null);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [minimized, setMinimized] = useState<boolean>(false);

  const closeDrawer = useCallback(() => {
    setMinimized(false);
    onClose();
  }, [onClose]);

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

  const handleInsertChip = useCallback(
    (rawVal: string) => {
      // Strip units or stray spaces so only clean numeric value inserts
      const cleaned = rawVal.replace(/[^\d.eE+\-−]/g, '').replaceAll('-', '−');
      if (!cleaned) return;
      labAudio.playClick();
      setErrorKind(null);
      setJustEvaluated(false);
      // Wrap negative chip values cleanly to prevent sign collision
      const safeInsert = cleaned.startsWith('−') ? `(${cleaned})` : cleaned;
      setExpr((prev) => `${prev}${safeInsert}`);
    },
    []
  );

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
    const res = evaluateCalcExpression(expr, ans);
    if (res.ok && res.value !== null) {
      setResultText(res.formatted);
      setLastNumeric(res.value);
      setAns(res.value);
      setErrorKind(null);
      setJustEvaluated(true);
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
      // Fallback for restricted iframe clipboard permissions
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
    window.setTimeout(() => setCopied(false), 1600);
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

  if (minimized) {
    return createPortal(
      <div
        className="fixed inset-x-0 bottom-0 z-[95] pointer-events-none flex justify-end px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          role="region"
          aria-label={isAr ? 'الآلة الحاسبة المصغّرة' : 'Minimized Calculator'}
          data-testid={`${testId}-minimized`}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/95 backdrop-blur-md text-white shadow-xl pl-2.5 pr-1.5 py-1.5"
        >
          <Calculator className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span
            dir="ltr"
            className="font-lab-mono text-xs font-extrabold text-emerald-300 max-w-[110px] truncate"
          >
            {errorKind ? ERROR_COPY[errorKind][lang] : livePreview && livePreview.ok ? livePreview.formatted : resultText}
          </span>
          <button
            type="button"
            data-testid="calc-restore-btn"
            onClick={() => {
              labAudio.playClick();
              setMinimized(false);
            }}
            aria-label={isAr ? 'توسيع الآلة الحاسبة' : 'Expand calculator'}
            title={isAr ? 'توسيع الآلة الحاسبة' : 'Expand calculator'}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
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
            title={isAr ? 'إغلاق الآلة الحاسبة' : 'Close calculator'}
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-rose-500/80 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-x-0 bottom-0 z-[95] pointer-events-none flex justify-center sm:justify-end sm:px-4 sm:pb-4"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <section
        role="dialog"
        aria-modal="false"
        aria-label={isAr ? 'آلة حاسبة علمية مخبرية' : 'Scientific Lab Calculator'}
        data-testid={testId}
        className="pointer-events-auto w-full sm:w-[356px] rounded-t-2xl sm:rounded-2xl border border-slate-300 bg-white/98 backdrop-blur-md shadow-2xl overflow-hidden flex flex-col max-h-[52dvh] sm:max-h-[82dvh]"
      >
        {/* Compact Header */}
        <div className="shrink-0 px-3 py-1.5 bg-slate-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calculator className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-extrabold truncate">
              {isAr ? 'آلة حاسبة علمية' : 'Scientific Calculator'}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="calc-minimize-btn"
              onClick={() => {
                labAudio.playClick();
                setMinimized(true);
              }}
              aria-label={isAr ? 'تصغير الآلة الحاسبة' : 'Minimize calculator'}
              title={isAr ? 'تصغير الآلة الحاسبة' : 'Minimize calculator'}
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="calc-close-btn"
              onClick={() => {
                labAudio.playClick();
                closeDrawer();
              }}
              aria-label={isAr ? 'إغلاق الآلة الحاسبة' : 'Close calculator'}
              title={isAr ? 'إغلاق الآلة الحاسبة' : 'Close calculator'}
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Lab Numbers Strip (tappable chips inserting exact measured values) */}
        {contextValues.length > 0 && (
          <div
            data-testid="calc-context-strip"
            className="shrink-0 px-2.5 py-1 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
          >
            {contextValues.map((chip, idx) => (
              <button
                key={`${chip.label}-${idx}`}
                type="button"
                data-testid={`calc-chip-${idx}`}
                onClick={() => handleInsertChip(chip.value)}
                dir="ltr"
                className="h-6 px-2 rounded-lg border border-sky-200 bg-white hover:bg-sky-50 active:bg-sky-100 text-[10.5px] font-lab-mono font-bold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span className="text-sky-700 font-extrabold">{chip.label}</span>
                <span className="text-slate-400 mx-0.5">=</span>
                <span>{chip.value}</span>
              </button>
            ))}
          </div>
        )}

        {/* Display (STRICTLY LTR even in Arabic mode) */}
        <div
          dir="ltr"
          className="shrink-0 px-3 py-1.5 bg-slate-950 text-white border-b border-slate-800 space-y-0.5"
        >
          <div
            data-testid="calc-expression-display"
            className="min-h-[18px] text-[12px] font-lab-mono text-slate-400 text-right truncate"
          >
            {expr || '\u00A0'}
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-[9.5px] font-lab-mono text-slate-500 uppercase tracking-wider shrink-0">
              {ans !== 0 ? `ANS ${ans.toPrecision(4).replace(/\.?0+$/, '')}` : 'DEG/DEC'}
            </span>
            <div
              data-testid="calc-result-display"
              className={`font-lab-mono text-2xl font-black text-right leading-tight truncate ${
                errorKind ? 'text-rose-400 text-base' : 'text-emerald-300'
              }`}
            >
              {errorKind
                ? ERROR_COPY[errorKind][lang]
                : livePreview && livePreview.ok
                  ? livePreview.formatted
                  : resultText}
            </div>
          </div>
        </div>

        {/* One-tap Copy & Optional Paste-to-Field Action Row */}
        <div className="shrink-0 px-2.5 py-1 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1.5">
          <button
            type="button"
            data-testid="calc-copy-btn"
            onClick={handleCopy}
            className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copied
                ? isAr
                  ? 'تم النسخ'
                  : 'Copied'
                : isAr
                  ? 'نسخ النتيجة'
                  : 'Copy'}
            </span>
          </button>

          {onApplyResult && (
            <button
              type="button"
              data-testid="calc-apply-btn"
              onClick={handleApply}
              className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer truncate max-w-[60%]"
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
          )}
        </div>

        {/* Keypad (STRICTLY LTR) */}
        <div
          dir="ltr"
          className="p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:pb-1.5 bg-slate-100 space-y-1 select-none overflow-y-auto"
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
                className="h-7 sm:h-8 rounded-lg bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 border border-indigo-200/80 text-indigo-900 font-lab-mono text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                {k.label}
              </button>
            ))}
          </div>

          {/* Primary Numeric & Operator Grid */}
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              data-testid="calc-key-ac"
              onClick={handleClear}
              className="h-9 sm:h-10 rounded-xl bg-rose-100 hover:bg-rose-200 active:bg-rose-300 border border-rose-200 text-rose-900 font-lab-mono text-xs font-black cursor-pointer"
            >
              AC
            </button>
            <button
              type="button"
              data-testid="calc-key-lparen"
              onClick={() => appendToken('(')}
              className="h-9 sm:h-10 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-lab-mono text-sm font-extrabold cursor-pointer"
            >
              (
            </button>
            <button
              type="button"
              data-testid="calc-key-rparen"
              onClick={() => appendToken(')')}
              className="h-9 sm:h-10 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 font-lab-mono text-sm font-extrabold cursor-pointer"
            >
              )
            </button>
            <button
              type="button"
              data-testid="calc-key-back"
              aria-label="Backspace"
              onClick={handleBackspace}
              className="h-9 sm:h-10 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-200 text-amber-900 inline-flex items-center justify-center cursor-pointer"
            >
              <Delete className="w-4 h-4" aria-hidden="true" />
            </button>

            {['7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                data-testid={`calc-key-${d}`}
                onClick={() => appendToken(d)}
                className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              data-testid="calc-key-div"
              onClick={() => appendToken('÷', true)}
              className="h-9 sm:h-10 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
            >
              ÷
            </button>

            {['4', '5', '6'].map((d) => (
              <button
                key={d}
                type="button"
                data-testid={`calc-key-${d}`}
                onClick={() => appendToken(d)}
                className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              data-testid="calc-key-mul"
              onClick={() => appendToken('×', true)}
              className="h-9 sm:h-10 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
            >
              ×
            </button>

            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                data-testid={`calc-key-${d}`}
                onClick={() => appendToken(d)}
                className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              data-testid="calc-key-sub"
              onClick={() => appendToken('−', true)}
              className="h-9 sm:h-10 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
            >
              −
            </button>

            <button
              type="button"
              data-testid="calc-key-sign"
              onClick={handleToggleSign}
              className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-lab-mono text-sm font-extrabold cursor-pointer"
            >
              ±
            </button>
            <button
              type="button"
              data-testid="calc-key-0"
              onClick={() => appendToken('0')}
              className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 active:bg-slate-200 border border-slate-200 text-slate-900 font-lab-mono text-base font-extrabold cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              data-testid="calc-key-dot"
              onClick={() => appendToken('.')}
              className="h-9 sm:h-10 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 font-lab-mono text-base font-black cursor-pointer"
            >
              .
            </button>
            <button
              type="button"
              data-testid="calc-key-add"
              onClick={() => appendToken('+', true)}
              className="h-9 sm:h-10 rounded-xl bg-sky-100 hover:bg-sky-200 border border-sky-200 text-sky-900 font-lab-mono text-lg font-black cursor-pointer"
            >
              +
            </button>

            <button
              type="button"
              data-testid="calc-key-eq"
              onClick={handleEvaluate}
              className="col-span-4 h-9 sm:h-10 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-emerald-300 font-lab-mono text-base font-black cursor-pointer shadow-xs"
            >
              =
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
};
