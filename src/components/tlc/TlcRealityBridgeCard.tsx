import React from 'react';
import { ChemText } from '../common/ChemText';
import {
  RealityBridgeImageSlot,
  RealityBridgeViewer,
} from '../common/RealityBridgeViewer';
import { REALITY_CREDITS } from '../../data/realityCredits';

export interface TlcRealityBridgeCardProps {
  isAr: boolean;
  mode: 'training' | 'exam';
  submitted: boolean;
}

/**
 * TLC Reality Bridge comparison viewer backed by `RealityBridgeViewer`
 * and `REALITY_CREDITS` (`sourceType: 'ai_illustrative' | 'verified_real'`).
 * - Strictly locked/hidden until after submission in Exam Mode.
 * - Shows mandatory bilingual AI-generated label when `sourceType === 'ai_illustrative'`.
 * - Gracefully collapses missing images into crisp schematic SVG views.
 */
export const TlcRealityBridgeCard: React.FC<TlcRealityBridgeCardProps> = ({
  isAr,
  mode,
  submitted,
}) => {
  return (
    <RealityBridgeViewer
      isAr={isAr}
      mode={mode}
      submitted={submitted}
      testId="tlc-reality-bridge"
      lockedTestId="tlc-reality-bridge-locked"
      ariaLabel={
        isAr
          ? 'جسر الواقع المخبري — صفائح TLC المرجعية'
          : 'Reality Bridge — Reference TLC Plates'
      }
      subtitle={
        isAr ? (
          <>
            مقارنة مرجعية لصفيحة <ChemText>Silica Gel 60 F₂₅₄</ChemText> تحت{' '}
            <ChemText>UV 254 nm</ChemText> وبخار <ChemText>I₂</ChemText>
          </>
        ) : (
          'Reference Silica Gel 60 F₂₅₄ plate comparison under UV 254 nm & I₂ vapor'
        )
      }
      accentBorderClass="border-emerald-200"
      accentIconBgClass="bg-emerald-100"
      accentIconTextClass="text-emerald-700"
      lockedTitle={
        isAr
          ? 'وضع الامتحان يُخفي صور المقارنة المرجعية حتى اعتماد التقرير'
          : 'Exam Mode hides reference plate photos until you submit'
      }
      lockedDescription={
        isAr ? (
          <>
            أكمل حساب قيم <ChemText>Rf</ChemText> وتشخيص العينة <ChemText>U</ChemText>{' '}
            ثم اضغط تسليم لفتح المقارنة.
          </>
        ) : (
          'Complete your Rf calculations and unknown diagnosis to unlock plate comparison.'
        )
      }
    >
      <RealityBridgeImageSlot
        credit={REALITY_CREDITS['tlc-uv254']}
        isAr={isAr}
        alt={
          isAr
            ? 'صفيحة TLC تحت UV 254 nm'
            : 'Silica Gel 60 F254 TLC plate under UV 254 nm'
        }
        heading={
          isAr ? (
            <>
              إخماد التألّق تحت <ChemText>UV 254 nm</ChemText>
            </>
          ) : (
            'Fluorescence Quenching (UV 254 nm)'
          )
        }
        iconClassName="text-emerald-700"
        frameBgClassName="bg-emerald-950"
        fallbackSvg={
          <svg
            viewBox="0 0 240 150"
            direction="ltr"
            className="w-full h-full"
            aria-hidden="true"
          >
            <rect width="240" height="150" fill="#064e3b" />
            <rect
              x="66"
              y="10"
              width="108"
              height="130"
              rx="4"
              fill="#4ade80"
              stroke="#dcfce7"
              strokeWidth="2"
            />
            <line
              x1="72"
              y1="122"
              x2="168"
              y2="122"
              stroke="#065f46"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            <line x1="72" y1="26" x2="168" y2="26" stroke="#065f46" strokeWidth="1.2" />
            <ellipse cx="88" cy="68" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
            <ellipse cx="108" cy="90" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
            <ellipse cx="128" cy="107" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
            <ellipse cx="148" cy="56" rx="6" ry="4" fill="#2e1065" opacity="0.86" />
          </svg>
        }
      />

      <RealityBridgeImageSlot
        credit={REALITY_CREDITS['tlc-iodine']}
        isAr={isAr}
        alt={
          isAr
            ? 'صفيحة TLC مصبوغة ببخار اليود I₂'
            : 'TLC plate stained reversibly with iodine vapor'
        }
        heading={
          isAr ? (
            <>
              تصبّغ عكوس ببخار اليود <ChemText>I₂</ChemText>
            </>
          ) : (
            'Reversible I₂ Vapor Staining'
          )
        }
        iconClassName="text-amber-700"
        frameBgClassName="bg-amber-950"
        fallbackSvg={
          <svg
            viewBox="0 0 240 150"
            direction="ltr"
            className="w-full h-full"
            aria-hidden="true"
          >
            <rect width="240" height="150" fill="#451a03" />
            <rect
              x="66"
              y="10"
              width="108"
              height="130"
              rx="4"
              fill="#fef3c7"
              stroke="#fde68a"
              strokeWidth="2"
            />
            <line
              x1="72"
              y1="122"
              x2="168"
              y2="122"
              stroke="#92400e"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            <line x1="72" y1="26" x2="168" y2="26" stroke="#92400e" strokeWidth="1.2" />
            <ellipse cx="88" cy="68" rx="6" ry="4" fill="#b45309" opacity="0.72" />
            <ellipse cx="108" cy="90" rx="6" ry="4" fill="#b45309" opacity="0.72" />
            <ellipse cx="128" cy="107" rx="6" ry="4" fill="#b45309" opacity="0.72" />
            <ellipse cx="148" cy="56" rx="6" ry="4" fill="#b45309" opacity="0.72" />
          </svg>
        }
      />
    </RealityBridgeViewer>
  );
};
