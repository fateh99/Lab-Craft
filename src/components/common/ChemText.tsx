import React from 'react';

export interface ChemTextProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Lightweight Bidi-safe inline wrapper for chemical formulas, ions, subscripts,
 * signed values, ratios, equations, and scientific units inside Arabic RTL prose.
 */
export const ChemText: React.FC<ChemTextProps> = ({
  children,
  className = '',
}) => (
  <span dir="ltr" className={`inline-block [unicode-bidi:isolate] ${className}`}>
    {children}
  </span>
);

/**
 * Comprehensive non-destructive token pattern matching Wave-1 analytical chemistry
 * formulas, coordination complexes, ions, comparisons, signed values, ratios, and units.
 */
const CHEM_BIDI_TOKEN_RE =
  /(dT\/dt\s*=\s*−k\(T\s*−\s*T_room\)|H⁺\(aq\)\s*\+\s*OH⁻\(aq\)\s*→\s*H₂O\(l\)|0\.0125\s*→\s*0\.0247\s*→\s*0\.0467\s*M⁻¹s⁻¹|46,XY,t\(9;22\)\(q34;q11\.2\)|47,XX,\+21|47,XY,\+21|46,XY|46,XX|t\(9;22\)|der\(9\)|der\(22\)|CLSI\s+GP41|ISO\s+15189|USP\s*<711>|<711>|OD\s*•\s*450\s*nm|37\.0\s*°C|HRP-Conjugate|BCR-ABL1|D21S11|RPMI-1640|RT-PCR|QF-PCR|A₂₆₀\/A₂₈₀|OD₄₅₀|S\/CO|K₂-EDTA|ISCN|mIU\/L|ng\/µL|UV-Vis|HPLC|(?<![A-Za-z])(?:PBST|ELISA|Blank|Pt-1|Pt-2|HRP|TMB|NC|PC|PT)(?![A-Za-z])|(?:ΔH_neut|ΔH_sol|ΔH|ΔT)\s*[<>≤≥=≈]\s*[±+\-−]?\d+(?:\.\d+)?(?:\s*(?:kJ\/mol|J\/g·°C|J\/°C|kJ|°C|J))?|(?:ΔH|ΔT)\s*[<>≤≥=≈]\s*0|Q\s*[<>≤≥=≈]\s*K_sp|~?pH\s*(?:[<>≤≥=≈]\s*)?\d+(?:\.\d+)?(?:\s*±\s*\d+(?:\.\d+)?)?|Q\s*=\s*\d+(?:\.\d+)?%|t₀\s*=\s*\d+(?:\.\d+)?\s*s|C₁V₁\s*=\s*C₂V₂|M₁V₁\s*=\s*M₂V₂|k\(25\s*°C\)\s*\(M⁻¹s⁻¹\)|E_a\s*\(kJ\/mol\)|k\(25\s*°C\)|m\s*=\s*\d+,\s*n\s*=\s*\d+|m,\s*n|\[Co\(H₂O\)₆\]²⁺|\[CoCl₄\]²⁻|\[Cu\(NH₃\)₄\]²⁺|\[Ag\(NH₃\)₂\]⁺|\[Fe\(SCN\)\]²⁺|CuSO₄·5H₂O|CuSO₄|Na₂S₂O₃|Na₂C₂O₄|NH₄NO₃|KMnO₄|KH₂PO₄|H₃PO₄|H₂SO₄|HNO₃|NH₄Cl|AgNO₃|AgCl|PbCl₂|PbI₂|Cu\(OH\)₂|Fe\(OH\)₃|KSCN|NaOH|Conc\.\s*HCl|Hot\s*H₂O|HCl|NH₃|H₂O|CO₂|KI|S₂O₈²⁻|S₂O₃²⁻|S₄O₆²⁻|C₂O₄²⁻|MnO₄⁻|MnO₂|Mn²⁺|Fe²⁺|Fe³⁺|Cu²⁺|Pb²⁺|Ag⁺|Cl⁻|Cl₂|I₃⁻|I₂|I⁻|H⁺|6\s*M\s*(?:HCl|NH₃|HNO₃|NaOH)|0\.2\s*M\s*(?:NaOH|H₃PO₄|HCl)|0\.1\s*M\s*(?:AgNO₃|KI|KSCN)|TARE|STABLE|Stock|Diluted|QC|C₁V₁|C₂V₂|M₁V₁|M₂V₂|ΔH_neut|ΔH_sol|C_cal|K_sp|E_a|T_f|V_f|V₀|t₀|ΔV[₁₂₃]?|Δ\[S₂O₈²⁻\]|\[I⁻\]\[S₂O₈²⁻\]|\[S₂O₈²⁻\]|\[I⁻\]|2:5|1:5|1:2|\d+(?:\.\d+)?\s*mL\s*≠\s*\d+(?:\.\d+)?\s*mL|\d+(?:\.\d+)?\s*±\s*\d+(?:\.\d+)?(?:\s*(?:°C|mL|mg|g|RPM))?|[±+\-−~]?\d+(?:\.\d+)?(?:×10[⁻−\d]+|e[+-]?\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?[\s\u00A0]?(?:M⁻¹s⁻¹|kJ\/mol|J\/g·°C|J\/°C|g\/mol|mmol|M\/s|RPM|µL|mL|mg|kJ|°C|mol|nm|cm|bp|L|M|g|J|K|s|h|%|°|×))/g;

/**
 * Splits Arabic prose and wraps detected chemistry tokens, numbers, signed values,
 * comparisons, and units inside `<ChemText />` without using stateful `.test()` on `/g`.
 * Returns `raw` unchanged for English (`isAr === false`).
 */
export function renderChemBidi(
  raw: string,
  isAr: boolean,
  tokenClassName = ''
): React.ReactNode {
  if (!isAr || !raw) return raw;
  // Strip any stray manual Unicode directional isolates so `<ChemText />` owns isolation
  const cleaned = raw.replace(/[\u2066\u2067\u2068\u2069]/g, '');
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  CHEM_BIDI_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CHEM_BIDI_TOKEN_RE.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(cleaned.slice(lastIndex, match.index));
    }
    nodes.push(
      <ChemText key={key++} className={tokenClassName}>
        {match[0]}
      </ChemText>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < cleaned.length) {
    nodes.push(cleaned.slice(lastIndex));
  }
  return nodes.length > 0 ? nodes : cleaned;
}
