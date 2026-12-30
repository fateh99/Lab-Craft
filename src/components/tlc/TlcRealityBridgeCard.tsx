import React, { useState } from 'react';
import { Eye, Lock, Sparkles } from 'lucide-react';
import { ChemText } from '../common/ChemText';

export interface TlcRealityBridgeCardProps {
  isAr: boolean;
  mode: 'training' | 'exam';
  submitted: boolean;
}

/**
 * Honest Reality Bridge comparison viewer for real Silica Gel 60 F₂₅₄ TLC plates.
 * - Strictly expects CC / Public Domain real laboratory photographs uploaded at:
 *     /assets/reality/tlc-uv254.webp
 *     /assets/reality/tlc-iodine.webp
 *   (NO AI-generated plate photos!)
 * - Strictly locked/hidden until after submission in Exam Mode.
 * - Gracefully collapses missing images into crisp schematic SVG views with honest caption.
 */
export const TlcRealityBridgeCard: React.FC<TlcRealityBridgeCardProps> = ({
  isAr,
  mode,
  submitted,
}) => {
  const [uvStatus, setUvStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [i2Status, setI2Status] = useState<'loading' | 'loaded' | 'error'>('loading');
  const locked = mode === 'exam' && !submitted;

  return (
    <section
      data-testid="tlc-reality-bridge"
      aria-label={isAr ? 'جسر الواقع المخبري — صفائح TLC الحقيقية' : 'Reality Bridge — Real TLC Plates'}
      className="rounded-2xl border border-emerald-200 bg-white p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900">
              {isAr ? 'جسر الواقع المخبري' : 'Laboratory Reality Bridge'}
            </h3>
            <p className="text-[11.5px] font-semibold text-slate-500">
              {isAr ? (
                <>
                  مقارنة حقيقية لصفيحة <ChemText>Silica Gel 60 F₂₅₄</ChemText> تحت{' '}
                  <ChemText>UV 254 nm</ChemText> وبخار <ChemText>I₂</ChemText>
                </>
              ) : (
                'Real Silica Gel 60 F₂₅₄ plate comparison under UV 254 nm & I₂ vapor'
              )}
            </p>
          </div>
        </div>
        {locked && (
          <span
            data-testid="tlc-reality-bridge-locked"
            className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-900"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            {isAr ? 'مقفل حتى التسليم' : 'Locked Until Submit'}
          </span>
        )}
      </div>

      {locked ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-center space-y-1">
          <p className="text-xs font-extrabold text-amber-950">
            {isAr
              ? 'وضع الامتحان يُخفي صور المقارنة المرجعية حتى اعتماد التقرير'
              : 'Exam Mode hides reference plate photos until you submit'}
          </p>
          <p className="text-[11px] font-semibold text-amber-800">
            {isAr ? (
              <>
                أكمل حساب قيم <ChemText>Rf</ChemText> وتشخيص العينة <ChemText>U</ChemText> ثم اضغط تسليم لفتح المقارنة.
              </>
            ) : (
              'Complete your Rf calculations and unknown diagnosis to unlock real-plate comparison.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Slot 1: Real UV 254 nm plate */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
            <div className="relative rounded-lg overflow-hidden bg-emerald-950 aspect-[16/10] flex items-center justify-center">
              {uvStatus !== 'error' && (
                <img
                  src="/assets/reality/tlc-uv254.webp"
                  alt={
                    isAr
                      ? 'صفيحة TLC حقيقية تحت UV 254 nm'
                      : 'Real Silica Gel 60 F254 TLC plate under UV 254 nm'
                  }
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onLoad={() => setUvStatus('loaded')}
                  onError={() => setUvStatus('error')}
                  className={`w-full h-full object-cover ${
                    uvStatus === 'loaded' ? 'block' : 'hidden'
                  }`}
                />
              )}
              {uvStatus !== 'loaded' && (
                <svg
                  viewBox="0 0 240 150"
                  direction="ltr"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <rect width="240" height="150" fill="#064e3b" />
                  <rect x="66" y="10" width="108" height="130" rx="4" fill="#4ade80" stroke="#dcfce7" strokeWidth="2" />
                  <line x1="72" y1="122" x2="168" y2="122" stroke="#065f46" strokeWidth="1" strokeDasharray="3 2" />
                  <line x1="72" y1="26" x2="168" y2="26" stroke="#065f46" strokeWidth="1.2" />
                  <ellipse cx="88" cy="68" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
                  <ellipse cx="108" cy="90" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
                  <ellipse cx="128" cy="107" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
                  <ellipse cx="148" cy="56" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
                </svg>
              )}
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Eye className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  {isAr ? (
                    <>
                      إخماد التألّق تحت <ChemText>UV 254 nm</ChemText>
                    </>
                  ) : (
                    'Fluorescence Quenching (UV 254 nm)'
                  )}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600">
                {uvStatus === 'loaded'
                  ? isAr
                    ? 'صورة مخبرية مرجعية مرخصة (CC / Public Domain) — بدون توليد ذكاء اصطناعي.'
                    : 'Licensed real laboratory reference photo (CC / Public Domain — zero AI imagery).'
                  : isAr
                  ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة (/assets/reality/tlc-uv254.webp)'
                  : 'Schematic view • Reference CC/PD photo pending (/assets/reality/tlc-uv254.webp)'}
              </p>
            </div>
          </div>

          {/* Slot 2: Real Iodine Vapor stain plate */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
            <div className="relative rounded-lg overflow-hidden bg-amber-950 aspect-[16/10] flex items-center justify-center">
              {i2Status !== 'error' && (
                <img
                  src="/assets/reality/tlc-iodine.webp"
                  alt={
                    isAr
                      ? 'صفيحة TLC حقيقية مصبوغة ببخار اليود I₂'
                      : 'Real TLC plate stained reversibly with iodine vapor'
                  }
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onLoad={() => setI2Status('loaded')}
                  onError={() => setI2Status('error')}
                  className={`w-full h-full object-cover ${
                    i2Status === 'loaded' ? 'block' : 'hidden'
                  }`}
                />
              )}
              {i2Status !== 'loaded' && (
                <svg
                  viewBox="0 0 240 150"
                  direction="ltr"
                  className="w-full h-full"
                  aria-hidden="true"
                >
                  <rect width="240" height="150" fill="#451a03" />
                  <rect x="66" y="10" width="108" height="130" rx="4" fill="#fef3c7" stroke="#fde68a" strokeWidth="2" />
                  <line x1="72" y1="122" x2="168" y2="122" stroke="#92400e" strokeWidth="1" strokeDasharray="3 2" />
                  <line x1="72" y1="26" x2="168" y2="26" stroke="#92400e" strokeWidth="1.2" />
                  <ellipse cx="88" cy="68" rx="6" ry="4" fill="#b45309" opacity="0.72" />
                  <ellipse cx="108" cy="90" rx="6" ry="4" fill="#b45309" opacity="0.72" />
                  <ellipse cx="128" cy="107" rx="6" ry="4" fill="#b45309" opacity="0.72" />
                  <ellipse cx="148" cy="56" rx="6" ry="4" fill="#b45309" opacity="0.72" />
                </svg>
              )}
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                <Eye className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  {isAr ? (
                    <>
                      تصبّغ عكوس ببخار اليود <ChemText>I₂</ChemText>
                    </>
                  ) : (
                    'Reversible I₂ Vapor Staining'
                  )}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-600">
                {i2Status === 'loaded'
                  ? isAr
                    ? 'صورة مخبرية مرجعية مرخصة (CC / Public Domain) — بدون توليد ذكاء اصطناعي.'
                    : 'Licensed real laboratory reference photo (CC / Public Domain — zero AI imagery).'
                  : isAr
                  ? 'رسم توضيحي • الصورة المرجعية قيد الإضافة (/assets/reality/tlc-iodine.webp)'
                  : 'Schematic view • Reference CC/PD photo pending (/assets/reality/tlc-iodine.webp)'}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
