import type { ReactNode } from 'react';

const CATALOG_LTR_TOKEN_RE =
  /(\([^)]*[A-Za-z][^)]*\)|[A-Za-z][A-Za-z0-9₁₂₃₄₅₆₇₈₉₀⁻⁺_/\-.:×%]*(?:\s*\/\s*[A-Za-z0-9₁₂₃₄₅₆₇₈₉₀⁻⁺_/\-.:]+)*)/g;

/**
 * Isolates parenthesized English expressions, acronyms, and slash tokens inside
 * Arabic RTL headings so parentheses and hyphens never flip or split awkwardly.
 */
export function renderCatalogTitle(raw: string, isAr: boolean): ReactNode {
  if (!isAr || !raw) return raw;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let k = 0;
  CATALOG_LTR_TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = CATALOG_LTR_TOKEN_RE.exec(raw)) !== null) {
    if (m.index > lastIndex) {
      parts.push(raw.slice(lastIndex, m.index));
    }
    parts.push(
      <span
        key={k++}
        dir="ltr"
        className="inline-block [unicode-bidi:isolate]"
      >
        {m[0]}
      </span>
    );
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < raw.length) {
    parts.push(raw.slice(lastIndex));
  }
  return parts.length > 0 ? parts : raw;
}

/** Display-only clinical category sub-labels (never mutates filter keys). */
export const DISPLAY_CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  'clinical-elisa-diagnostics': {
    ar: 'التشخيص السريري والمناعي',
    en: 'Clinical & Immunoassay',
  },
  'clinical-pcr-electrophoresis': {
    ar: 'البيولوجيا الجزيئية',
    en: 'Molecular Biology',
  },
  'clinical-karyotyping-cytogenetics': {
    ar: 'الوراثة الخلوية',
    en: 'Cytogenetics',
  },
  'full-patient-diagnostic-journey': {
    ar: 'حالة سريرية متكاملة',
    en: 'Integrated Clinical Case',
  },
};

export const JOURNEY_WORKFLOW_STEPS = ['CLSI 3-Tube', 'ELISA', 'PCR', 'Karyotype'] as const;
