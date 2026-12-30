import React, { useState } from 'react';
import { Eye, Lock, Sparkles } from 'lucide-react';
import { ChemText } from '../common/ChemText';

export interface AspirinRealityBridgeCardProps {
  isAr: boolean;
  mode: 'training' | 'exam';
  submitted: boolean;
}

/**
 * Honest Reality Bridge comparison viewer for Aspirin crystals & FeCl₃ colorimetric tubes.
 * Strictly expects REAL CC / Public Domain `.webp` photographs at:
 *   /assets/reality/aspirin-crystals.webp
 *   /assets/reality/aspirin-fecl3.webp
 * NO AI-generated photos! Collapses gracefully to crisp vector illustrations when absent.
 * Strictly locked until AFTER submission in Exam Mode.
 */
export const AspirinRealityBridgeCard: React.FC<AspirinRealityBridgeCardProps> = ({
  isAr,
  mode,
  submitted,
}) => {
  const [crystalStatus, setCrystalStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [fecl3Status, setFecl3Status] = useState<'loading' | 'loaded' | 'error'>('loading');
  const locked = mode === 'exam' && !submitted;

  return (
    <section
      data-testid="aspirin-reality-bridge"
      className="rounded-2xl border border-indigo-200 bg-white p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-[11.5px] font-semibold text-slate-500">
              {isAr ? (
                <>
                  مقارنة بلورات الأسبرين الإبرية الحقيقية واختبار <ChemText>FeCl₃</ChemText>
                </>
              ) : (
                'Real recrystallized aspirin needles & positive vs. negative FeCl₃ test tubes'
              )}
            </p>
          </div>
        </div>
        {locked && (
          <span
            data-testid="aspirin-reality-bridge-locked"
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900"
          >
            <Lock className="w-3.5 h-3.5" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {locked ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1">
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يُخفي صور المقارنة المرجعية حتى تسليم التقرير'
              : 'Exam Mode hides reference comparison photos until submission'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Slot 1: Real needle-like Aspirin crystals */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
            <div className="relative rounded-lg overflow-hidden bg-slate-900 aspect-[16/10] flex items-center justify-center">
              {crystalStatus !== 'error' && (
                <img
                  src="/assets/reality/aspirin-crystals.webp"
                  alt={isAr ? 'بلورات أسبرين إبرية حقيقية' : 'Real recrystallized needle-like aspirin crystals'}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onLoad={() => setCrystalStatus('loaded')}
                  onError={() => setCrystalStatus('error')}
                  className={`w-full h-full object-cover ${crystalStatus === 'loaded' ? 'block' : 'hidden'}`}
                />
              )}
              {crystalStatus !== 'loaded' && (
                <svg viewBox="0 0 240 150" direction="ltr" className="w-full h-full" aria-hidden="true">
                  <rect width="240" height="150" fill="#0f172a" />
                  <circle cx="120" cy="75" r="56" fill="#1e293b" stroke="#475569" strokeWidth="2" />
                  <g stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" opacity="0.92">
                    <line x1="78" y1="88" x2="132" y2="52" />
                    <line x1="92" y1="102" x2="148" y2="66" />
                    <line x1="88" y1="68" x2="146" y2="86" />
                    <line x1="108" y1="48" x2="128" y2="108" />
                    <line x1="118" y1="96" x2="160" y2="74" />
                  </g>
                </svg>
              )}
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Eye className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                <span>{isAr ? 'بلورات الأسبرين الإبرية النقية' : 'Pure Needle-Like Aspirin Crystals'}</span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600">
                {crystalStatus === 'loaded'
                  ? isAr
                    ? 'صورة مخبرية مرجعية مرخصة (CC / Public Domain) — بدون توليد ذكاء اصطناعي.'
                    : 'Licensed real lab photo (CC / Public Domain — zero AI imagery).'
                  : isAr
                  ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة (/assets/reality/aspirin-crystals.webp)'
                  : 'Schematic view • Reference CC/PD photo pending (/assets/reality/aspirin-crystals.webp)'}
              </p>
            </div>
          </div>

          {/* Slot 2: Real FeCl3 violet vs pale yellow */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
            <div className="relative rounded-lg overflow-hidden bg-slate-900 aspect-[16/10] flex items-center justify-center">
              {fecl3Status !== 'error' && (
                <img
                  src="/assets/reality/aspirin-fecl3.webp"
                  alt={isAr ? 'مقارنة اختبار FeCl₃ البنفسجي مقابل الأصفر الشاحب' : 'Real FeCl3 positive violet vs negative pale yellow test tubes'}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onLoad={() => setFecl3Status('loaded')}
                  onError={() => setFecl3Status('error')}
                  className={`w-full h-full object-cover ${fecl3Status === 'loaded' ? 'block' : 'hidden'}`}
                />
              )}
              {fecl3Status !== 'loaded' && (
                <svg viewBox="0 0 240 150" direction="ltr" className="w-full h-full" aria-hidden="true">
                  <rect width="240" height="150" fill="#0f172a" />
                  <rect x="64" y="24" width="34" height="106" rx="17" fill="#7e22ce" stroke="#e2e8f0" strokeWidth="2.5" />
                  <rect x="142" y="24" width="34" height="106" rx="17" fill="#eab308" stroke="#e2e8f0" strokeWidth="2.5" />
                  <text x="81" y="143" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#e9d5ff">SA (+)</text>
                  <text x="159" y="143" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fef08a">ASA (−)</text>
                </svg>
              )}
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Eye className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                <span>
                  {isAr ? (
                    <>
                      مقارنة اختبار <ChemText>FeCl₃</ChemText>
                    </>
                  ) : (
                    'FeCl₃ Positive vs. Negative'
                  )}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600">
                {fecl3Status === 'loaded'
                  ? isAr
                    ? 'صورة مخبرية مرجعية مرخصة (CC / Public Domain) — بدون توليد ذكاء اصطناعي.'
                    : 'Licensed real lab photo (CC / Public Domain — zero AI imagery).'
                  : isAr
                  ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة (/assets/reality/aspirin-fecl3.webp)'
                  : 'Schematic view • Reference CC/PD photo pending (/assets/reality/aspirin-fecl3.webp)'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
