import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export interface FormulaBlockProps {
  /** LaTeX / chemical formula expression */
  latex: string;
  caption?: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Reusable KaTeX formula and chemical equation block.
 * Isolated with dir="ltr" so Arabic RTL layouts never scramble subscripts or arrows.
 * Falls back cleanly to formatted monospace text if rendering fails.
 */
export default function FormulaBlock({
  latex,
  caption,
  displayMode = true,
  className = '',
}: FormulaBlockProps) {
  const renderedHtml = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      return null;
    }
  }, [displayMode, latex]);

  return (
    <div
      data-testid="formula-block"
      className={`rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2 ${className}`}
    >
      <div
        dir="ltr"
        className="overflow-x-auto text-center text-slate-900 py-0.5 [&_.katex-display]:my-0.5 [&_.katex]:text-[0.88em]"
      >
        {renderedHtml ? (
          <div
            className="inline-block"
            // Safe: generated strictly by KaTeX with trust: false from static curriculum formulas
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        ) : (
          <code className="font-lab-mono text-[11px] font-bold text-slate-800">
            {latex}
          </code>
        )}
      </div>
      {caption && (
        <div className="mt-1 text-[10px] font-bold text-slate-500 text-center">
          {caption}
        </div>
      )}
    </div>
  );
}
