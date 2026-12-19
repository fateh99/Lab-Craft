import React, { useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import type { Language, LocalizedText } from '../../types/lab';
import type { LabMode } from '../../types/labDiagnostics';
import type { CalcContextValue } from '../../engine/labCalculator';
import { labAudio } from '../../utils/audio';
import { ChemText, renderChemBidi } from '../common/ChemText';

export interface CalcCoachStep {
  label: LocalizedText;
  /** Live numeric/symbolic expression shown isolated in LTR */
  expression: string;
}

export interface InlineCalcCoachProps {
  /** Training shows full worked formula & live steps; Exam hides completely before submission */
  mode: LabMode;
  lang: Language;
  /** Short coach title (e.g., Mass Calculation / Dilution / ΔH_neut) */
  title: LocalizedText;
  /** Governing formula rendered strictly LTR (e.g., "m = C × V × M") */
  formula: string;
  /** Live step-by-step substitution using student's current run values */
  steps: CalcCoachStep[];
  /** Tappable chips preloaded into LabCalculatorDrawer when clicking Calculate */
  contextValues?: CalcContextValue[];
  /** Optional handler to open LabCalculatorDrawer with this coach's values */
  onOpenCalculator?: (
    contextValues: CalcContextValue[],
    targetLabel: LocalizedText
  ) => void;
  /** Default expanded state in Training Mode (keeps compact vertical footprint) */
  defaultExpanded?: boolean;
  /** Set true ONLY inside post-lab autopsy after submission to reveal worked steps in Exam Mode */
  forceShowPostSubmit?: boolean;
  testId?: string;
}

/**
 * Inline Step-by-Step Calculation Coach rendered directly beside/above calculation inputs.
 * - `mode === 'training'`: shows governing formula, live step-by-step substitution, and one-tap Calculate button.
 * - `mode === 'exam'` (before submission): returns `null` (completely hidden!).
 * - `forceShowPostSubmit`: renders post-submission worked review inside Post-Lab Autopsy.
 */
export const InlineCalcCoach: React.FC<InlineCalcCoachProps> = ({
  mode,
  lang,
  title,
  formula,
  steps,
  contextValues = [],
  onOpenCalculator,
  defaultExpanded = false,
  forceShowPostSubmit = false,
  testId = 'inline-calc-coach',
}) => {
  const isAr = lang === 'ar';
  const [expanded, setExpanded] = useState(defaultExpanded);

  // STRICT EXAM MODE RULE: hide completely before final submission!
  if (mode === 'exam' && !forceShowPostSubmit) {
    return null;
  }

  const handleOpenCalc = (e: React.MouseEvent) => {
    e.stopPropagation();
    labAudio.playClick();
    onOpenCalculator?.(contextValues, title);
  };

  return (
    <div
      data-testid={testId}
      className={`rounded-xl border overflow-hidden ${
        forceShowPostSubmit
          ? 'border-amber-200 bg-amber-50/70'
          : 'border-sky-200 bg-sky-50/70'
      }`}
    >
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            labAudio.playClick();
            setExpanded((v) => !v);
          }}
          className="flex-1 min-w-0 flex items-center gap-1.5 text-start cursor-pointer"
        >
          <Sparkles
            className={`w-3.5 h-3.5 shrink-0 ${
              forceShowPostSubmit ? 'text-amber-600' : 'text-sky-600'
            }`}
            aria-hidden="true"
          />
          <span
            className={`text-[11px] font-extrabold truncate ${
              forceShowPostSubmit ? 'text-amber-950' : 'text-sky-950'
            }`}
          >
            {title[lang]}
          </span>
          <span className="hidden sm:inline-flex shrink-0">
            <ChemText className="font-lab-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded-md bg-white/90 border border-slate-200 text-slate-800 whitespace-nowrap">
              {formula}
            </ChemText>
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
          )}
        </button>

        {onOpenCalculator && (
          <button
            type="button"
            data-testid={`${testId}-calc-btn`}
            onClick={handleOpenCalc}
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calculator className="w-3 h-3 text-sky-300 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'احسبها الآن' : 'Calculate'}</span>
          </button>
        )}
      </div>

      {/* Compact mobile governing formula strip */}
      <div className="sm:hidden px-2.5 pb-1.5">
        <ChemText className="font-lab-mono text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-900">
          {formula}
        </ChemText>
      </div>

      {expanded && (
        <div className="px-2.5 pb-2 pt-1 border-t border-slate-200/70 space-y-1.5">
          {steps.map((step, i) => (
            <div
              key={`${i}-${step.expression}`}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 rounded-lg bg-white/90 border border-slate-200/80 px-2 py-1"
            >
              <span className="text-[10.5px] font-bold text-slate-700 leading-snug">
                <span className="font-extrabold text-slate-900">
                  {isAr ? `الخطوة ${i + 1}: ` : `Step ${i + 1}: `}
                </span>
                {renderChemBidi(step.label[lang], isAr, 'font-lab-mono')}
              </span>
              <ChemText className="font-lab-mono text-[10.5px] font-extrabold text-slate-900 self-start sm:self-auto">
                {step.expression}
              </ChemText>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
