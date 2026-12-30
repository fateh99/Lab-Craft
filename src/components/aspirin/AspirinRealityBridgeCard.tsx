import React from 'react';
import { ChemText } from '../common/ChemText';
import {
  RealityBridgeImageSlot,
  RealityBridgeViewer,
} from '../common/RealityBridgeViewer';
import { REALITY_CREDITS } from '../../data/realityCredits';

export interface AspirinRealityBridgeCardProps {
  isAr: boolean;
  mode: 'training' | 'exam';
  submitted: boolean;
}

/**
 * Aspirin Reality Bridge comparison viewer backed by `RealityBridgeViewer`
 * and `REALITY_CREDITS` (`sourceType: 'ai_illustrative' | 'verified_real'`).
 * - Strictly locked/hidden until AFTER submission in Exam Mode.
 * - Shows mandatory bilingual AI-generated label when `sourceType === 'ai_illustrative'`.
 * - Collapses gracefully to crisp vector schematics when absent.
 */
export const AspirinRealityBridgeCard: React.FC<AspirinRealityBridgeCardProps> = ({
  isAr,
  mode,
  submitted,
}) => {
  return (
    <RealityBridgeViewer
      isAr={isAr}
      mode={mode}
      submitted={submitted}
      testId="aspirin-reality-bridge"
      lockedTestId="aspirin-reality-bridge-locked"
      ariaLabel={
        isAr
          ? 'جسر الواقع المخبري — بلورات الأسبرين واختبار FeCl₃'
          : 'Reality Bridge — Aspirin Crystals & FeCl₃ Test'
      }
      subtitle={
        isAr ? (
          <>
            مقارنة بلورات الأسبرين الإبرية واختبار <ChemText>FeCl₃</ChemText>
          </>
        ) : (
          'Recrystallized aspirin needles & positive vs. negative FeCl₃ test tubes'
        )
      }
      accentBorderClass="border-indigo-200"
      accentIconBgClass="bg-indigo-100"
      accentIconTextClass="text-indigo-700"
      lockedTitle={
        isAr
          ? 'وضع الامتحان يُخفي صور المقارنة المرجعية حتى تسليم التقرير'
          : 'Exam Mode hides reference comparison photos until submission'
      }
    >
      <RealityBridgeImageSlot
        credit={REALITY_CREDITS['aspirin-crystals']}
        isAr={isAr}
        alt={
          isAr
            ? 'بلورات أسبرين إبرية نقية'
            : 'Recrystallized needle-like aspirin crystals'
        }
        heading={
          isAr
            ? 'بلورات الأسبرين الإبرية النقية'
            : 'Pure Needle-Like Aspirin Crystals'
        }
        iconClassName="text-indigo-700"
        frameBgClassName="bg-slate-900"
        fallbackSvg={
          <svg
            viewBox="0 0 240 150"
            direction="ltr"
            className="w-full h-full"
            aria-hidden="true"
          >
            <rect width="240" height="150" fill="#0f172a" />
            <circle
              cx="120"
              cy="75"
              r="56"
              fill="#1e293b"
              stroke="#475569"
              strokeWidth="2"
            />
            <g stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" opacity="0.92">
              <line x1="78" y1="88" x2="132" y2="52" />
              <line x1="92" y1="102" x2="148" y2="66" />
              <line x1="88" y1="68" x2="146" y2="86" />
              <line x1="108" y1="48" x2="128" y2="108" />
              <line x1="118" y1="96" x2="160" y2="74" />
            </g>
          </svg>
        }
      />

      <RealityBridgeImageSlot
        credit={REALITY_CREDITS['aspirin-fecl3']}
        isAr={isAr}
        alt={
          isAr
            ? 'مقارنة اختبار FeCl₃ البنفسجي مقابل الأصفر الشاحب'
            : 'FeCl3 positive violet vs negative pale yellow test tubes'
        }
        heading={
          isAr ? (
            <>
              مقارنة اختبار <ChemText>FeCl₃</ChemText>
            </>
          ) : (
            'FeCl₃ Positive vs. Negative'
          )
        }
        iconClassName="text-purple-700"
        frameBgClassName="bg-slate-900"
        fallbackSvg={
          <svg
            viewBox="0 0 240 150"
            direction="ltr"
            className="w-full h-full"
            aria-hidden="true"
          >
            <rect width="240" height="150" fill="#0f172a" />
            <rect
              x="64"
              y="24"
              width="34"
              height="106"
              rx="17"
              fill="#7e22ce"
              stroke="#e2e8f0"
              strokeWidth="2.5"
            />
            <rect
              x="142"
              y="24"
              width="34"
              height="106"
              rx="17"
              fill="#eab308"
              stroke="#e2e8f0"
              strokeWidth="2.5"
            />
            <text
              x="81"
              y="143"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="#e9d5ff"
            >
              SA (+)
            </text>
            <text
              x="159"
              y="143"
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="800"
              fill="#fef08a"
            >
              ASA (−)
            </text>
          </svg>
        }
      />
    </RealityBridgeViewer>
  );
};
