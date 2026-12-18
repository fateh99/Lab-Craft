import React from 'react';
import {
  COSMETIC_MATRICES,
  CosmeticMatrixId,
  ISO_11930_ALL_STRAINS,
} from '../../engine/cosmeticsChallengeEngine';
import { useI18n } from '../../i18n/I18nContext';
import { UnifiedLabPadModal } from '../UnifiedLabPadModal';

interface CosmeticsLabPadModalProps {
  open: boolean;
  onClose: () => void;
  matrixId: CosmeticMatrixId;
}

export function CosmeticsLabPadModal({
  open,
  onClose,
  matrixId,
}: CosmeticsLabPadModalProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const matrix = COSMETIC_MATRICES[matrixId];

  const matrixAndStrainsSlot = (
    <div className="space-y-3 pt-1">
      <div className="rounded-2xl bg-slate-100 border border-slate-200 p-3 text-xs leading-relaxed">
        <strong>{isAr ? 'ملاحظة المصفوفة الحالية:' : 'Current Matrix Note:'}</strong>{' '}
        {matrix.title[lang]} — {matrix.neutralizerNote[lang]}
      </div>

      <div className="space-y-2">
        {ISO_11930_ALL_STRAINS.map((s) => (
          <div
            key={s.id}
            className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
          >
            <div>
              <div className="font-extrabold text-slate-900 flex items-center gap-2 text-xs">
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: s.colorHex }}
                />
                <span dir="ltr">
                  <em>{s.species}</em> ({s.atccCode})
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">{s.role[lang]}</p>
            </div>
            <div className="shrink-0 text-end font-lab-mono text-[11px]" dir="ltr">
              <div className="font-extrabold text-slate-800">{s.targetInoculumLabel}</div>
              <div className="text-slate-500">
                {s.agarMedium} · {s.incubationTempC}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <UnifiedLabPadModal
      open={open}
      labId="cosmetics-iso11930-challenge"
      onClose={onClose}
      testId="cosmetics-labpad-modal"
      extraTheorySlot={matrixAndStrainsSlot}
    />
  );
}
