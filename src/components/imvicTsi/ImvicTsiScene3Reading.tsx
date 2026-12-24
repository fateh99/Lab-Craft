import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FlaskConical,
  HelpCircle,
  Microscope,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  IMVIC_ORGANISM_LIST,
  ImvicOrganismId,
  ImvicSign,
  ImvicTsiState,
  ImvicTubeId,
  TsiSlantButtCode,
  getImvicOrganismProfile,
  isReadyToSubmitImvicTsi,
} from '../../engine/imvicTsiEngine';
import { useI18n } from '../../i18n/I18nContext';
import { labAudio } from '../../utils/audio';
import {
  InstantChoiceFeedback,
  LtrToken,
  ProfileMatchMatrix,
  type TrainingCoachMode,
  VisualReadLegend,
  type VisualSwatchItem,
} from '../common/TrainingCoachKit';
import { ImvicTubeVisual } from './ImvicTubeVisual';

export interface ImvicTsiScene3ReadingProps {
  state: ImvicTsiState;
  isExamMode?: boolean;
  onInspectTube: (tube: ImvicTubeId) => void;
  onRecordImvic: (key: 'I' | 'M' | 'Vi' | 'C', sign: ImvicSign) => void;
  onRecordTsiSlantButt: (code: TsiSlantButtCode) => void;
  onRecordTsiGas: (sign: ImvicSign) => void;
  onRecordTsiH2s: (sign: ImvicSign) => void;
  onSelectOrganism: (org: ImvicOrganismId) => void;
  onSubmitVerdict: () => void;
  onOpenLabPad?: () => void;
}

const TUBE_ORDER: readonly ImvicTubeId[] = ['tryptone', 'mr', 'vp', 'citrate', 'tsi'];

const TUBE_META: ReadonlyArray<{
  id: ImvicTubeId;
  code: string;
  imvicKey?: 'I' | 'M' | 'Vi' | 'C';
  titleAr: React.ReactNode;
  titleEn: string;
}> = [
  {
    id: 'tryptone',
    code: 'I',
    imvicKey: 'I',
    titleAr: (
      <>
        الإندول (<LtrToken>I</LtrToken>)
      </>
    ),
    titleEn: 'Indole (Tryptone)',
  },
  {
    id: 'mr',
    code: 'M',
    imvicKey: 'M',
    titleAr: (
      <>
        أحمر الميثيل (<LtrToken>M</LtrToken>)
      </>
    ),
    titleEn: 'Methyl Red (MR)',
  },
  {
    id: 'vp',
    code: 'Vi',
    imvicKey: 'Vi',
    titleAr: (
      <>
        فوغس-بروسكاور (<LtrToken>Vi</LtrToken>)
      </>
    ),
    titleEn: 'Voges-Proskauer (VP)',
  },
  {
    id: 'citrate',
    code: 'C',
    imvicKey: 'C',
    titleAr: (
      <>
        سترات سيمونز (<LtrToken>C</LtrToken>)
      </>
    ),
    titleEn: 'Simmons Citrate',
  },
  {
    id: 'tsi',
    code: 'TSI',
    titleAr: (
      <>
        وسط <LtrToken>TSI</LtrToken> ثلاثي السكر
      </>
    ),
    titleEn: 'Triple Sugar Iron (TSI)',
  },
];

const IMVIC_KEYS: ReadonlyArray<{
  key: 'I' | 'M' | 'Vi' | 'C';
  tubeId: ImvicTubeId;
}> = [
  { key: 'I', tubeId: 'tryptone' },
  { key: 'M', tubeId: 'mr' },
  { key: 'Vi', tubeId: 'vp' },
  { key: 'C', tubeId: 'citrate' },
];

type InlineFeedback = {
  tube: ImvicTubeId;
  tone: 'ok' | 'warn';
  message: React.ReactNode;
};

/**
 * Scene 3 — Compact Side-by-Side Tube Inspection, Recording, TrainingCoachKit Active Teaching,
 * IMViC+TSI Summary & Final Organism Verdict.
 * All TrainingCoachKit hints, legends, instant feedback, and deduction matrix return null in Exam Mode.
 */
export function ImvicTsiScene3Reading({
  state,
  isExamMode = false,
  onInspectTube,
  onRecordImvic,
  onRecordTsiSlantButt,
  onRecordTsiGas,
  onRecordTsiH2s,
  onSelectOrganism,
  onSubmitVerdict,
  onOpenLabPad,
}: ImvicTsiScene3ReadingProps) {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const coachMode: TrainingCoachMode = isExamMode ? 'exam' : 'training';

  const [zoomOpen, setZoomOpen] = useState(false);
  const [tubeFeedback, setTubeFeedback] = useState<InlineFeedback | null>(null);
  const [submitWrongFeedback, setSubmitWrongFeedback] = useState<React.ReactNode | null>(null);

  const profile = getImvicOrganismProfile(state.targetOrganism);
  const activeTube: ImvicTubeId = state.inspectedTube ?? 'tsi';
  const activeMeta = TUBE_META.find((t) => t.id === activeTube) ?? TUBE_META[4];
  const readyToSubmit = isReadyToSubmitImvicTsi(state);

  const allFiveCorrect =
    state.recordedImvic.I === profile.imvic.I &&
    state.recordedImvic.M === profile.imvic.M &&
    state.recordedImvic.Vi === profile.imvic.Vi &&
    state.recordedImvic.C === profile.imvic.C &&
    state.recordedTsiSlantButt === profile.tsi.slantButt &&
    state.recordedTsiGas === profile.tsi.gas &&
    state.recordedTsiH2s === profile.tsi.h2s;

  const handleSelectTube = (tube: ImvicTubeId) => {
    labAudio.playClick();
    onInspectTube(tube);
    setTubeFeedback(null);
  };

  const handleNextTube = () => {
    const idx = TUBE_ORDER.indexOf(activeTube);
    handleSelectTube(TUBE_ORDER[(idx + 1) % TUBE_ORDER.length]);
  };

  // ==================== INSTANT FEEDBACK BUILDERS (DYNAMIC GROUND TRUTH) ====================
  const handleImvicTap = (key: 'I' | 'M' | 'Vi' | 'C', sign: ImvicSign, tube: ImvicTubeId) => {
    labAudio.playClick();
    onRecordImvic(key, sign);
    setSubmitWrongFeedback(null);
    if (isExamMode) return;

    const expected = profile.imvic[key];
    const ok = sign === expected;
    if (ok) {
      const okMsgMap: Record<'I' | 'M' | 'Vi' | 'C', React.ReactNode> = {
        I: isAr
          ? expected === '+'
            ? <>صحيح — تظهر حلقة حمراء كرزية أعلى الأنبوب (<LtrToken>+</LtrToken>).</>
            : <>صحيح — الطبقة العليا صفراء بلا تغيّر (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Correct — distinct cherry-red Kovac&apos;s ring (<LtrToken>+</LtrToken>).</>
            : <>Correct — yellow/amber top layer with no red ring (<LtrToken>-</LtrToken>).</>,
        M: isAr
          ? expected === '+'
            ? <>صحيح — المرق أحمر واضح (<LtrToken>pH &lt; 4.4</LtrToken>).</>
            : <>صحيح — المرق أصفر (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Correct — stable bright red Methyl Red broth (<LtrToken>+</LtrToken>).</>
            : <>Correct — golden yellow broth (<LtrToken>-</LtrToken>).</>,
        Vi: isAr
          ? expected === '+'
            ? <>صحيح — طبقة وردية قرمزية بالأعلى (<LtrToken>+</LtrToken>).</>
            : <>صحيح — لون نحاسي/أصفر بلا احمرار (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Correct — crimson-pink aerated top layer (<LtrToken>+</LtrToken>).</>
            : <>Correct — copper/yellow with no red layer (<LtrToken>-</LtrToken>).</>,
        C: isAr
          ? expected === '+'
            ? <>صحيح — تحوّل الوسط إلى الأزرق البروسي (<LtrToken>+</LtrToken>).</>
            : <>صحيح — بقي الوسط أخضر دون تغيّر (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Correct — Prussian blue alkaline shift (<LtrToken>+</LtrToken>).</>
            : <>Correct — slant remained green (<LtrToken>-</LtrToken>).</>,
      };
      setTubeFeedback({ tube, tone: 'ok', message: okMsgMap[key] });
    } else {
      const warnMsgMap: Record<'I' | 'M' | 'Vi' | 'C', React.ReactNode> = {
        I: isAr
          ? expected === '-'
            ? <>راجع لون الأنبوب: الحلقة صفراء وليست حمراء كرزية، لذا النتيجة الصحيحة هي سالب (<LtrToken>-</LtrToken>).</>
            : <>راجع أعلى الأنبوب: تظهر حلقة حمراء كرزية واضحة، لذا النتيجة الصحيحة هي موجب (<LtrToken>+</LtrToken>).</>
          : expected === '-'
            ? <>Check the top layer: it is yellow, not cherry-red, so Indole is negative (<LtrToken>-</LtrToken>).</>
            : <>Check the top layer: there is a cherry-red ring, so Indole is positive (<LtrToken>+</LtrToken>).</>,
        M: isAr
          ? expected === '+'
            ? <>تأمّل لون المرق: أحمر واضح يدل على تخمّر حمضي (<LtrToken>+</LtrToken>).</>
            : <>تأمّل لون المرق: أصفر وليس أحمر، لذا النتيجة الصحيحة هي سالب (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Look closely: the broth is bright red, so Methyl Red is positive (<LtrToken>+</LtrToken>).</>
            : <>Look closely: the broth is yellow, not red, so Methyl Red is negative (<LtrToken>-</LtrToken>).</>,
        Vi: isAr
          ? expected === '+'
            ? <>تأمّل الطبقة العليا: توجد طبقة وردية/حمراء واضحة (<LtrToken>+</LtrToken>).</>
            : <>تأمّل الطبقة العليا: لون أصفر/نحاسي بلا احمرار، لذا النتيجة الصحيحة سالب (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Look at the surface: a crimson-pink layer formed (<LtrToken>+</LtrToken>).</>
            : <>Look at the surface: copper/yellow only, so VP is negative (<LtrToken>-</LtrToken>).</>,
        C: isAr
          ? expected === '+'
            ? <>راجع لون الآغار: تحوّل إلى أزرق بروسي واضح (<LtrToken>+</LtrToken>).</>
            : <>راجع لون الآغار: بقي أخضر، لذا النتيجة الصحيحة سالب (<LtrToken>-</LtrToken>).</>
          : expected === '+'
            ? <>Check the agar: it turned deep Prussian blue (<LtrToken>+</LtrToken>).</>
            : <>Check the agar: it stayed forest green (<LtrToken>-</LtrToken>).</>,
      };
      setTubeFeedback({ tube, tone: 'warn', message: warnMsgMap[key] });
    }
  };

  const handleTsiSlantTap = (code: TsiSlantButtCode) => {
    labAudio.playClick();
    onRecordTsiSlantButt(code);
    setSubmitWrongFeedback(null);
    if (isExamMode) return;

    const expected = profile.tsi.slantButt;
    if (code === expected) {
      setTubeFeedback({
        tube: 'tsi',
        tone: 'ok',
        message: isAr ? (
          <>
            صحيح — نمط <LtrToken>{code}</LtrToken> يطابق لون السطح المائل والقعر
            {profile.tsi.h2s === '+' && (
              <> (مع احتساب السواد كقعر حمضي <LtrToken>A</LtrToken>)</>
            )}
            .
          </>
        ) : (
          <>
            Correct — <LtrToken>{code}</LtrToken> matches the slant and butt reaction.
          </>
        ),
      });
    } else {
      setTubeFeedback({
        tube: 'tsi',
        tone: 'warn',
        message: isAr ? (
          <>
            تأمّل السطح والقعر: {expected === 'K/A'
              ? <>السطح أحمر (<LtrToken>K</LtrToken>) والقعر حمضي (<LtrToken>A</LtrToken>) حتى لو أخفاه سواد <LtrToken>FeS</LtrToken>، لذا الصحيح <LtrToken>K/A</LtrToken>.</>
              : expected === 'A/A'
                ? <>كلا السطح والقعر أصفران حمضيان، لذا الصحيح <LtrToken>A/A</LtrToken>.</>
                : <>كلا السطح والقعر أحمران قلويان، لذا الصحيح <LtrToken>K/K</LtrToken>.</>}
          </>
        ) : (
          <>
            Re-check slant and butt colors: the matching TSI code is <LtrToken>{expected}</LtrToken>.
          </>
        ),
      });
    }
  };

  const handleTsiH2sTap = (sign: ImvicSign) => {
    labAudio.playClick();
    onRecordTsiH2s(sign);
    setSubmitWrongFeedback(null);
    if (isExamMode) return;

    const expected = profile.tsi.h2s;
    setTubeFeedback({
      tube: 'tsi',
      tone: sign === expected ? 'ok' : 'warn',
      message:
        sign === expected
          ? isAr
            ? expected === '+'
              ? <>صحيح — راسب <LtrToken>FeS</LtrToken> الأسود واضح في القعر (<LtrToken>+</LtrToken>).</>
              : <>صحيح — لا يوجد اسوداد <LtrToken>FeS</LtrToken> في القعر (<LtrToken>-</LtrToken>).</>
            : expected === '+'
              ? <>Correct — heavy black <LtrToken>FeS</LtrToken> precipitate confirms <LtrToken>H₂S +</LtrToken>.</>
              : <>Correct — no blackening in the butt (<LtrToken>H₂S -</LtrToken>).</>
          : isAr
            ? expected === '+'
              ? <>تأمّل القعر: يوجد راسب <LtrToken>FeS</LtrToken> أسود كثيف، لذا <LtrToken>H₂S</LtrToken> موجب (<LtrToken>+</LtrToken>).</>
              : <>تأمّل القعر: لا يوجد اسوداد في الآغار، لذا <LtrToken>H₂S</LtrToken> سالب (<LtrToken>-</LtrToken>).</>
            : expected === '+'
              ? <>Observe the butt: black <LtrToken>FeS</LtrToken> is present (<LtrToken>H₂S +</LtrToken>).</>
              : <>Observe the butt: no black precipitate is visible (<LtrToken>H₂S -</LtrToken>).</>,
    });
  };

  const handleTsiGasTap = (sign: ImvicSign) => {
    labAudio.playClick();
    onRecordTsiGas(sign);
    setSubmitWrongFeedback(null);
    if (isExamMode) return;

    const expected = profile.tsi.gas;
    setTubeFeedback({
      tube: 'tsi',
      tone: sign === expected ? 'ok' : 'warn',
      message:
        sign === expected
          ? isAr
            ? expected === '+'
              ? <>صحيح — تشققات وفقاعات وارتفاع الآغار تدل على غاز (<LtrToken>+</LtrToken>).</>
              : <>صحيح — الآغار متماسك بلا فقاعات غازية (<LtrToken>-</LtrToken>).</>
            : expected === '+'
              ? <>Correct — agar lift and cracks confirm Gas (<LtrToken>+</LtrToken>).</>
              : <>Correct — no gas bubbles or cracks (<LtrToken>-</LtrToken>).</>
          : isAr
            ? expected === '+'
              ? <>تأمّل قاع الآغار: توجد تشققات وفقاعات وارتفاع، لذا الغاز موجب (<LtrToken>+</LtrToken>).</>
              : <>تأمّل الآغار: لا توجد تشققات أو ارتفاع، لذا الغاز سالب (<LtrToken>-</LtrToken>).</>
            : expected === '+'
              ? <>Check the bottom of the agar: cracks and lifting indicate Gas (<LtrToken>+</LtrToken>).</>
              : <>Check the agar: intact with no cracks (<LtrToken>-</LtrToken>).</>,
    });
  };

  const handleSubmitClick = () => {
    if (!isExamMode && state.selectedOrganism && state.selectedOrganism !== state.targetOrganism) {
      const chosen = getImvicOrganismProfile(state.selectedOrganism);
      const diffs: string[] = [];
      if (chosen.imvic.I !== profile.imvic.I) diffs.push('I');
      if (chosen.imvic.M !== profile.imvic.M) diffs.push('M');
      if (chosen.imvic.Vi !== profile.imvic.Vi) diffs.push('Vi');
      if (chosen.imvic.C !== profile.imvic.C) diffs.push('C');
      if (
        chosen.tsi.slantButt !== profile.tsi.slantButt ||
        chosen.tsi.h2s !== profile.tsi.h2s ||
        chosen.tsi.gas !== profile.tsi.gas
      ) {
        diffs.push('TSI');
      }
      setSubmitWrongFeedback(
        isAr ? (
          <>
            البصمة لا تطابق <LtrToken>{chosen.nameEn}</LtrToken> في:{' '}
            <LtrToken className="font-extrabold">{diffs.join(' · ')}</LtrToken>.
            راجع جدول المطابقة أعلاه وأعد المحاولة.
          </>
        ) : (
          <>
            Profile differs from <LtrToken>{chosen.nameEn}</LtrToken> on:{' '}
            <LtrToken className="font-extrabold">{diffs.join(' · ')}</LtrToken>.
            Review the deduction matrix above and retry.
          </>
        )
      );
    } else {
      setSubmitWrongFeedback(null);
    }
    labAudio.playClick();
    onSubmitVerdict();
  };

  // ==================== PER-TUBE VISUAL READ LEGEND DATA (TRAINING ONLY) ====================
  const legendConfig = useMemo<{
    swatches: VisualSwatchItem[];
    whyText: React.ReactNode;
    calloutText?: React.ReactNode;
    layout: 'row' | 'chips';
  }>(() => {
    if (activeTube === 'tryptone') {
      return {
        layout: 'row',
        swatches: [
          {
            id: 'i-pos',
            color: '#DC2626',
            badge: <LtrToken>+</LtrToken>,
            label: isAr ? 'حلقة حمراء كرزية أعلى الأنبوب' : 'Cherry-red top ring',
          },
          {
            id: 'i-neg',
            color: '#FACC15',
            badge: <LtrToken>-</LtrToken>,
            label: isAr ? 'حلقة صفراء بدون تغيّر' : 'Yellow ring, no change',
          },
        ],
        whyText: isAr
          ? 'تكشف عن إنزيم التريبتوفاناز الذي يحلّل التريبتوفان إلى إندول، فيتفاعل مع كاشف كوفاكس منتجاً حلقة حمراء.'
          : 'Detects tryptophanase breaking tryptophan into indole, which reacts with Kovac’s reagent to form a red ring.',
      };
    }

    if (activeTube === 'mr') {
      return {
        layout: 'row',
        swatches: [
          {
            id: 'm-pos',
            color: '#DC2626',
            badge: <LtrToken>+</LtrToken>,
            label: isAr ? 'لون أحمر واضح' : 'Clear red broth',
          },
          {
            id: 'm-neg',
            color: '#FACC15',
            badge: <LtrToken>-</LtrToken>,
            label: isAr ? 'لون أصفر' : 'Yellow broth',
          },
        ],
        whyText: isAr ? (
          <>
            يثبت تخمّر الأحماض المختلطة القوي مع هبوط <LtrToken>pH</LtrToken> دون{' '}
            <LtrToken>4.4</LtrToken>، مما يُبقي الكاشف أحمر.
          </>
        ) : (
          <>
            Confirms strong mixed-acid fermentation dropping <LtrToken>pH</LtrToken> below{' '}
            <LtrToken>4.4</LtrToken>, keeping the indicator red.
          </>
        ),
      };
    }

    if (activeTube === 'vp') {
      return {
        layout: 'row',
        swatches: [
          {
            id: 'v-pos',
            color: '#BE123C',
            badge: <LtrToken>+</LtrToken>,
            label: isAr ? 'طبقة حمراء/وردية بالأعلى' : 'Red/pink top layer',
          },
          {
            id: 'v-neg',
            color: '#D9A05B',
            badge: <LtrToken>-</LtrToken>,
            label: isAr ? 'لون أصفر أو نحاسي بلا احمرار' : 'Yellow/copper, no red',
          },
        ],
        whyText: isAr ? (
          <>
            يكشف عن مركّب الأسيتوين (<LtrToken>Acetoin</LtrToken>) الناتج عن تخمّر غير حمضي بوجود كواشف باريت (
            <LtrToken>α-Naphthol + KOH</LtrToken>).
          </>
        ) : (
          <>
            Detects <LtrToken>Acetoin</LtrToken> from non-acidic fermentation using Barritt’s reagents (
            <LtrToken>α-Naphthol + KOH</LtrToken>).
          </>
        ),
      };
    }

    if (activeTube === 'citrate') {
      return {
        layout: 'row',
        swatches: [
          {
            id: 'c-pos',
            color: '#1D4ED8',
            badge: <LtrToken>+</LtrToken>,
            label: isAr ? 'لون أزرق واضح' : 'Clear blue slant',
          },
          {
            id: 'c-neg',
            color: '#15803D',
            badge: <LtrToken>-</LtrToken>,
            label: isAr ? 'يبقى أخضر' : 'Stays green',
          },
        ],
        whyText: isAr ? (
          <>
            استهلاك السترات كمصدر وحيد للكربون يرفع الـ <LtrToken>pH</LtrToken>، فيتحوّل كاشف بروموثيمول الأزرق من الأخضر إلى الأزرق.
          </>
        ) : (
          <>
            Utilizing citrate as the sole carbon source raises <LtrToken>pH</LtrToken>, turning bromothymol blue from green to blue.
          </>
        ),
      };
    }

    return {
      layout: 'chips',
      swatches: [
        {
          id: 'tsi-kk',
          color: '#DC2626',
          badge: <LtrToken>K/K</LtrToken>,
          label: isAr ? 'أحمر/أحمر: لا تخمّر للسكريات' : 'Red/Red: No sugar ferm.',
        },
        {
          id: 'tsi-ka',
          color: '#EA580C',
          badge: <LtrToken>K/A</LtrToken>,
          label: isAr ? 'أحمر/أصفر: تخمّر غلوكوز فقط' : 'Red/Yellow: Glucose only',
        },
        {
          id: 'tsi-aa',
          color: '#EAB308',
          badge: <LtrToken>A/A</LtrToken>,
          label: isAr ? 'أصفر/أصفر: تخمّر غلوكوز + لاكتوز/سكروز' : 'Yellow/Yellow: Glu+Lac/Suc',
        },
      ],
      whyText: isAr ? (
        <>
          فقاعات أو تشققات أو ارتفاع الآغار = غاز (<LtrToken>+</LtrToken>).
        </>
      ) : (
        <>
          Bubbles, cracks, or agar lifting = Gas (<LtrToken>+</LtrToken>).
        </>
      ),
      calloutText: isAr ? (
        <>
          ملاحظة هامة: راسب <LtrToken>FeS</LtrToken> الأسود يتكوّن فقط في قعر حمضي، لذا إذا أخفى السواد لون القعر الأصفر يُسجَّل القعر حمضياً (<LtrToken>A</LtrToken>).
        </>
      ) : (
        <>
          Key rule: black <LtrToken>FeS</LtrToken> forms only in an acid butt, so blackened butts are scored as acid (<LtrToken>A</LtrToken>).
        </>
      ),
    };
  }, [activeTube, isAr]);

  // ==================== PROFILE MATCH MATRIX DATA (DYNAMIC FROM ENGINE DB) ====================
  const recordedTsiCompact = state.recordedTsiSlantButt
    ? `${state.recordedTsiSlantButt}${state.recordedTsiH2s ? `/${state.recordedTsiH2s}` : ''}`
    : null;

  const matrixColumns = useMemo(
    () => [
      { key: 'I', label: 'I', recordedValue: state.recordedImvic.I },
      { key: 'M', label: 'M', recordedValue: state.recordedImvic.M },
      { key: 'Vi', label: 'Vi', recordedValue: state.recordedImvic.Vi },
      { key: 'C', label: 'C', recordedValue: state.recordedImvic.C },
      { key: 'TSI', label: 'TSI', recordedValue: recordedTsiCompact },
    ],
    [state.recordedImvic, recordedTsiCompact]
  );

  const matrixRows = useMemo(
    () =>
      IMVIC_ORGANISM_LIST.map((org) => {
        const expectedTsiCompact = `${org.tsi.slantButt}/${org.tsi.h2s}`;
        const tsiRecordedAny =
          state.recordedTsiSlantButt !== null ||
          state.recordedTsiH2s !== null ||
          state.recordedTsiGas !== null;
        const tsiMatch = !tsiRecordedAny
          ? null
          : (state.recordedTsiSlantButt === null ||
              state.recordedTsiSlantButt === org.tsi.slantButt) &&
            (state.recordedTsiH2s === null || state.recordedTsiH2s === org.tsi.h2s) &&
            (state.recordedTsiGas === null || state.recordedTsiGas === org.tsi.gas);
        return {
          id: org.id,
          name: org.shortName,
          expectedValues: {
            I: org.imvic.I,
            M: org.imvic.M,
            Vi: org.imvic.Vi,
            C: org.imvic.C,
            TSI: expectedTsiCompact,
          },
          matchOverrides: {
            TSI: tsiMatch,
          },
        };
      }),
    [state.recordedTsiSlantButt, state.recordedTsiH2s, state.recordedTsiGas]
  );

  // Clean HTML RTL-safe detailed callouts for the full-screen zoom modal
  const renderZoomModalDetails = () => {
    if (isExamMode) {
      return (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs font-bold text-slate-600 leading-relaxed">
          {isAr ? (
            <>
              وضع الامتحان: افحص اللون والطبقات بعناية وسجّل النتيجة دون تلميحات نصية (
              <LtrToken>Slant</LtrToken> / <LtrToken>Butt</LtrToken> / <LtrToken>Gas</LtrToken> / <LtrToken>H₂S</LtrToken>).
            </>
          ) : (
            'Exam Mode: Observe the tube color, layers, gas cracks, and precipitate without diagnostic text hints.'
          )}
        </div>
      );
    }

    if (activeTube === 'tsi') {
      const slantIsYellow = profile.tsi.slantButt === 'A/A';
      const buttIsYellow =
        profile.tsi.slantButt === 'A/A' || profile.tsi.slantButt === 'K/A';
      const hasGas = profile.tsi.gas === '+';
      const hasH2s = profile.tsi.h2s === '+';

      return (
        <ul className="space-y-2 text-xs sm:text-[13px] font-bold">
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                السطح المائل (<LtrToken>Slant</LtrToken>):{' '}
                <span className={slantIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {slantIsYellow ? (
                    <>أصفر حمضي (<LtrToken>Acid</LtrToken>)</>
                  ) : (
                    <>أحمر قلوي (<LtrToken>Alkaline</LtrToken>)</>
                  )}
                </span>
              </>
            ) : (
              <>
                Aerobic Slant:{' '}
                <span className={slantIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {slantIsYellow ? 'Yellow (Acid / A)' : 'Red (Alkaline / K)'}
                </span>
              </>
            )}
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                القعر اللاهوائي (<LtrToken>Butt</LtrToken>):{' '}
                <span className={hasH2s ? 'text-slate-900 font-extrabold' : buttIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {hasH2s ? (
                    <>راسب <LtrToken>FeS</LtrToken> أسود (قعر حمضي)</>
                  ) : buttIsYellow ? (
                    <>أصفر حمضي (<LtrToken>Acid</LtrToken>)</>
                  ) : (
                    <>أحمر قلوي (<LtrToken>Alkaline</LtrToken>)</>
                  )}
                </span>
              </>
            ) : (
              <>
                Anaerobic Butt:{' '}
                <span className={hasH2s ? 'text-slate-900 font-extrabold' : buttIsYellow ? 'text-amber-700 font-extrabold' : 'text-rose-700 font-extrabold'}>
                  {hasH2s
                    ? 'Black FeS precipitate (Acid Butt)'
                    : buttIsYellow
                      ? 'Yellow (Acid / A)'
                      : 'Red (Alkaline / K)'}
                </span>
              </>
            )}
          </li>
          <li className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 leading-snug">
            {isAr ? (
              <>
                الغاز و <LtrToken>H₂S</LtrToken>:{' '}
                <span className="text-sky-700 font-extrabold">
                  {hasGas ? 'تشققات وارتفاع الآغار' : 'لا يوجد ارتفاع غازي'}
                </span>
              </>
            ) : (
              <>
                Gas & <LtrToken>H₂S</LtrToken>:{' '}
                <span className="text-sky-700 font-extrabold">
                  {hasGas ? 'Agar lift & gas cracks' : 'No gas bubbles'}
                </span>
              </>
            )}
          </li>
        </ul>
      );
    }

    return (
      <VisualReadLegend
        mode={coachMode}
        isAr={isAr}
        swatches={legendConfig.swatches}
        whyText={legendConfig.whyText}
        calloutText={legendConfig.calloutText}
        layout={legendConfig.layout}
        defaultExpanded={true}
        testId="imvic-zoom-legend"
      />
    );
  };

  const tsiSummaryCode = [
    state.recordedTsiSlantButt ?? '?',
    state.recordedTsiGas ? `Gas ${state.recordedTsiGas}` : 'Gas ?',
    state.recordedTsiH2s ? `H₂S ${state.recordedTsiH2s}` : 'H₂S ?',
  ].join(' · ');

  return (
    <div
      data-testid="imvic-scene3-reading"
      className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 sm:gap-3 overflow-hidden"
    >
      {/* LEFT / TOP: COMPACT 5-TUBE SELECTOR + UNIFIED SIDE-BY-SIDE INSPECT & RECORD CARD */}
      <section className="shrink-0 lg:w-[48%] flex flex-col gap-1.5">
        {/* 1. Compact 5-Tube Selector Row */}
        <div className="shrink-0 rounded-2xl bg-white border border-slate-200 px-2 py-1.5 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-1 px-0.5">
            <span className="text-[11px] font-extrabold text-slate-800 inline-flex items-center gap-1 min-w-0 truncate">
              <Eye className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isAr
                  ? 'انقر أي أنبوب للفحص والتسجيل'
                  : 'Tap Any Tube to Inspect & Record'}
              </span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <LtrToken className="font-lab-mono text-[10.5px] font-extrabold text-sky-700">
                {profile.sampleCode}
              </LtrToken>
              {onOpenLabPad && (
                <button
                  type="button"
                  data-testid="imvic-sample-help-btn"
                  onClick={() => {
                    labAudio.playClick();
                    onOpenLabPad();
                  }}
                  aria-label={isAr ? 'فتح LabPad للمزيد من الشرح' : 'Open LabPad reference'}
                  className="w-5 h-5 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-700 inline-flex items-center justify-center cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {TUBE_META.map((tm) => {
              const selected = activeTube === tm.id;
              const statusText = tm.imvicKey
                ? (state.recordedImvic[tm.imvicKey] ?? '?')
                : (state.recordedTsiSlantButt ?? '?');
              const isRecorded = statusText !== '?';
              const isPos = statusText === '+';
              return (
                <button
                  key={tm.id}
                  type="button"
                  data-testid={`imvic-s3-tube-${tm.id}`}
                  onClick={() => handleSelectTube(tm.id)}
                  className={`rounded-xl py-1 px-1 border transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                    selected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-200'
                      : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <svg viewBox="0 0 64 114" className="w-7 h-[42px] sm:w-10 sm:h-16">
                    <ImvicTubeVisual
                      tubeId={tm.id}
                      state={state}
                      profile={profile}
                      cx={32}
                      topY={12}
                      width={30}
                      height={92}
                      incubated={true}
                      idPrefix={`s3mini-${tm.id}`}
                    />
                  </svg>
                  <LtrToken
                    className={`text-[10.5px] font-extrabold leading-none ${
                      selected ? 'text-sky-800' : 'text-slate-700'
                    }`}
                  >
                    {tm.code}
                  </LtrToken>
                  <span
                    dir="ltr"
                    className={`mt-0.5 px-1.5 py-[1px] rounded-full text-[9px] font-lab-mono font-extrabold leading-tight [unicode-bidi:isolate] ${
                      !isRecorded
                        ? 'bg-slate-200/80 text-slate-500'
                        : isPos
                          ? 'bg-emerald-600 text-white'
                          : statusText === '-'
                            ? 'bg-slate-800 text-white'
                            : 'bg-sky-600 text-white'
                    }`}
                  >
                    {statusText === '-' ? '−' : statusText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Unified Side-by-Side Inspect + Record Card */}
        <div
          data-testid="imvic-magnified-viewer"
          className="rounded-2xl bg-white border border-slate-200 p-2 shadow-xs space-y-1.5"
        >
          <div className="flex items-stretch gap-2">
            {/* Tube Column (~106–124px) */}
            <button
              type="button"
              data-testid="imvic-zoom-open-btn"
              onClick={() => {
                labAudio.playClick();
                setZoomOpen(true);
              }}
              aria-label={isAr ? 'فتح تكبير الأنبوب' : 'Open full-screen tube zoom'}
              className="relative w-[104px] sm:w-[122px] shrink-0 rounded-xl bg-slate-50 border border-slate-200 hover:border-sky-400 transition-colors flex flex-col items-center justify-center p-1 cursor-pointer group"
            >
              <svg
                direction="ltr"
                viewBox="0 0 112 184"
                className="w-[82px] h-[136px] sm:w-[96px] sm:h-[158px] select-none"
              >
                <circle
                  cx="56"
                  cy="94"
                  r="48"
                  fill="#FFFFFF"
                  stroke="#CBD5E1"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <ImvicTubeVisual
                  tubeId={activeTube}
                  state={state}
                  profile={profile}
                  cx={56}
                  topY={16}
                  width={54}
                  height={152}
                  incubated={true}
                  idPrefix="s3mag"
                />
              </svg>
              <span className="absolute bottom-1 end-1 inline-flex items-center gap-0.5 rounded-lg bg-slate-900/90 group-hover:bg-sky-600 text-white px-1.5 py-0.5 text-[9.5px] font-extrabold shadow-xs transition-colors">
                <ZoomIn className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                <span>{isAr ? 'تكبير' : 'Zoom'}</span>
              </span>
            </button>

            {/* Controls & Notes Column */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
              {/* Heading + Next tube chip */}
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">
                    {isAr ? activeMeta.titleAr : activeMeta.titleEn}
                  </h2>
                  <span className="text-[9.5px] font-bold text-slate-500">
                    {isAr ? (
                      <>
                        فحص مكبّر (<LtrToken>3×</LtrToken>)
                      </>
                    ) : (
                      'Magnified (3×)'
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="imvic-next-tube-btn"
                  onClick={handleNextTube}
                  className="shrink-0 h-7 px-2 rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-800 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>{isAr ? 'التالي' : 'Next'}</span>
                  {isAr ? (
                    <ArrowLeft className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Direct Thumb-Friendly Recording Controls RIGHT Beside the Tube */}
              {activeMeta.imvicKey ? (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="imvic-active-sign-plus"
                    onClick={() =>
                      handleImvicTap(activeMeta.imvicKey!, '+', activeMeta.id)
                    }
                    className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                      state.recordedImvic[activeMeta.imvicKey] === '+'
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-300 text-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    <LtrToken className="font-lab-mono text-base">+</LtrToken>
                    <span>{isAr ? 'موجب' : 'Positive'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="imvic-active-sign-minus"
                    onClick={() =>
                      handleImvicTap(activeMeta.imvicKey!, '-', activeMeta.id)
                    }
                    className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${
                      state.recordedImvic[activeMeta.imvicKey] === '-'
                        ? 'bg-slate-800 border-slate-900 text-white shadow-xs'
                        : 'bg-slate-50 border-slate-300 text-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <LtrToken className="font-lab-mono text-base">-</LtrToken>
                    <span>{isAr ? 'سالب' : 'Negative'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  {/* Slant / Butt compact selector */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { code: 'A/A', testId: 'imvic-tsi-AA', subAr: 'أصفر/أصفر', subEn: 'Y/Y' },
                        { code: 'K/A', testId: 'imvic-tsi-KA', subAr: 'أحمر/أصفر', subEn: 'R/Y' },
                        { code: 'K/K', testId: 'imvic-tsi-KK', subAr: 'أحمر/أحمر', subEn: 'R/R' },
                      ] as const
                    ).map((opt) => {
                      const active = state.recordedTsiSlantButt === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          data-testid={opt.testId}
                          onClick={() => handleTsiSlantTap(opt.code)}
                          className={`rounded-lg py-1.5 px-1 border text-center cursor-pointer transition-colors ${
                            active
                              ? 'bg-sky-600 border-sky-700 text-white shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-400'
                          }`}
                        >
                          <LtrToken className="font-lab-mono text-xs font-extrabold leading-none">
                            {opt.code}
                          </LtrToken>
                          <div
                            className={`mt-0.5 text-[9px] font-bold leading-none ${
                              active ? 'text-sky-100' : 'text-slate-500'
                            }`}
                          >
                            {isAr ? opt.subAr : opt.subEn}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact 2-column H2S & Gas toggles */}
                  <div className="grid grid-cols-2 gap-1">
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1 flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-extrabold text-slate-700 text-center leading-none">
                        <LtrToken>H₂S</LtrToken>
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          data-testid="imvic-tsi-h2s-plus"
                          onClick={() => handleTsiH2sTap('+')}
                          className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                            state.recordedTsiH2s === '+'
                              ? 'bg-emerald-600 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          data-testid="imvic-tsi-h2s-minus"
                          onClick={() => handleTsiH2sTap('-')}
                          className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                            state.recordedTsiH2s === '-'
                              ? 'bg-slate-800 border-slate-900 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          −
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-1 flex flex-col gap-0.5">
                      <span className="text-[9.5px] font-extrabold text-slate-700 text-center leading-none">
                        {isAr ? 'الغاز' : 'Gas'}
                      </span>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          data-testid="imvic-tsi-gas-plus"
                          onClick={() => handleTsiGasTap('+')}
                          className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                            state.recordedTsiGas === '+'
                              ? 'bg-emerald-600 border-emerald-700 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          data-testid="imvic-tsi-gas-minus"
                          onClick={() => handleTsiGasTap('-')}
                          className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer ${
                            state.recordedTsiGas === '-'
                              ? 'bg-slate-800 border-slate-900 text-white'
                              : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        >
                          −
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* TrainingCoachKit: Instant Feedback Strip (strictly null in Exam Mode) */}
          {tubeFeedback && tubeFeedback.tube === activeTube && (
            <InstantChoiceFeedback
              mode={coachMode}
              tone={tubeFeedback.tone}
              message={tubeFeedback.message}
              testId="imvic-instant-feedback"
            />
          )}

          {/* TrainingCoachKit: Visual Read Legend + Collapsible "؟ لماذا؟" (strictly null in Exam Mode) */}
          <VisualReadLegend
            key={activeTube}
            mode={coachMode}
            isAr={isAr}
            swatches={legendConfig.swatches}
            whyText={legendConfig.whyText}
            calloutText={legendConfig.calloutText}
            layout={legendConfig.layout}
            testId="imvic-visual-legend"
          />
        </div>
      </section>

      {/* RIGHT / BOTTOM: ALWAYS-VISIBLE COMPACT IMViC + TSI SUMMARY, MATRIX & FINAL IDENTIFICATION */}
      <section
        data-testid="imvic-verdict-panel"
        className="flex-1 min-h-0 overflow-y-auto pt-0.5 pb-4 space-y-2 pe-0.5"
      >
        {/* All 5 tubes correctly recorded nudge (Training Mode ONLY) */}
        {allFiveCorrect && (
          <InstantChoiceFeedback
            mode={coachMode}
            tone="ok"
            message={
              isAr ? (
                <>
                  ممتاز! الآن قارن بصمتك (<LtrToken>I M Vi C</LtrToken> و
                  <LtrToken>TSI</LtrToken>) بالجدول أدناه واختر البكتيريا المطابقة.
                </>
              ) : (
                <>
                  Great job! Now compare your <LtrToken>I M Vi C</LtrToken> and{' '}
                  <LtrToken>TSI</LtrToken> profile in the table below and pick the matching organism.
                </>
              )
            }
            testId="imvic-all-five-nudge"
          />
        )}

        {/* 1. Compact Horizontal 4-Slot IMViC Summary Grid + TSI Summary Bar */}
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <FlaskConical className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? (
                  <>
                    1. ملخص سلسلة <LtrToken>IMViC</LtrToken>
                  </>
                ) : (
                  '1. IMViC Summary'
                )}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => handleSelectTube('tsi')}
              className="rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-700 cursor-pointer"
            >
              <LtrToken>TSI: {tsiSummaryCode}</LtrToken>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {IMVIC_KEYS.map((item) => {
              const val = state.recordedImvic[item.key];
              const isSelected = activeTube === item.tubeId;
              return (
                <div
                  key={item.key}
                  className={`rounded-xl border p-1.5 flex flex-col gap-1 transition-colors ${
                    isSelected
                      ? 'bg-sky-50/70 border-sky-400'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectTube(item.tubeId)}
                    className="flex items-center justify-between gap-0.5 w-full cursor-pointer px-0.5"
                  >
                    <LtrToken className="font-lab-mono text-xs font-extrabold text-slate-900">
                      {item.key}
                    </LtrToken>
                    <span
                      dir="ltr"
                      className={`text-[10px] font-lab-mono font-extrabold px-1 rounded [unicode-bidi:isolate] ${
                        val === '+'
                          ? 'bg-emerald-100 text-emerald-800'
                          : val === '-'
                            ? 'bg-slate-800 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {val === '-' ? '−' : (val ?? '?')}
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-plus`}
                      aria-label={`${item.key} positive`}
                      onClick={() => handleImvicTap(item.key, '+', item.tubeId)}
                      className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer transition-colors ${
                        val === '+'
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      data-testid={`imvic-sign-${item.key}-minus`}
                      aria-label={`${item.key} negative`}
                      onClick={() => handleImvicTap(item.key, '-', item.tubeId)}
                      className={`h-7 rounded-md font-lab-mono text-xs font-extrabold border cursor-pointer transition-colors ${
                        val === '-'
                          ? 'bg-slate-800 border-slate-900 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-slate-500'
                      }`}
                    >
                      −
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* TrainingCoachKit: Collapsible Live Profile Deduction Matrix (strictly null in Exam Mode) */}
        <ProfileMatchMatrix
          mode={coachMode}
          isAr={isAr}
          columns={matrixColumns}
          rows={matrixRows}
          selectedRowId={state.selectedOrganism}
          onSelectRow={(id) => {
            labAudio.playClick();
            onSelectOrganism(id as ImvicOrganismId);
          }}
          testId="imvic-profile-matrix"
        />

        {/* 2. Final Organism Identification & Submit (pt-1.5 prevents top card clipping on 390×844) */}
        <div className="rounded-2xl bg-white border border-slate-200 p-2.5 pt-3 shadow-xs space-y-2 scroll-mt-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Microscope className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
              <span>
                {isAr ? '2. التعريف النهائي' : '2. Final Identification'}
              </span>
            </h2>
            {onOpenLabPad ? (
              <button
                type="button"
                onClick={() => {
                  labAudio.playClick();
                  onOpenLabPad();
                }}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                <HelpCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {isAr ? (
                    <>
                      مرجع <LtrToken>LabPad</LtrToken>
                    </>
                  ) : (
                    'LabPad Ref'
                  )}
                </span>
              </button>
            ) : (
              <span className="text-[10px] font-bold text-slate-500">
                {isAr ? (
                  <>
                    راجع <LtrToken>LabPad</LtrToken>
                  </>
                ) : (
                  'Check LabPad'
                )}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1.5 scroll-mt-2">
            {IMVIC_ORGANISM_LIST.map((org) => {
              const selected = state.selectedOrganism === org.id;
              return (
                <button
                  key={org.id}
                  type="button"
                  data-testid={`imvic-org-${org.id}`}
                  onClick={() => {
                    labAudio.playClick();
                    setSubmitWrongFeedback(null);
                    onSelectOrganism(org.id);
                  }}
                  className={`min-h-[42px] scroll-mt-2 rounded-xl px-2.5 py-2 border flex sm:flex-col items-center sm:items-start justify-between gap-1 text-start cursor-pointer transition-all ${
                    selected
                      ? 'bg-sky-50 border-sky-600 ring-2 ring-sky-200'
                      : 'bg-slate-50 border-slate-200 hover:border-sky-400'
                  }`}
                >
                  <LtrToken className="text-xs font-extrabold text-slate-900 italic">
                    {org.nameEn}
                  </LtrToken>
                  <LtrToken className="font-lab-mono text-[10px] font-bold text-sky-700 shrink-0">
                    {org.atccStrain}
                  </LtrToken>
                </button>
              );
            })}
          </div>

          {submitWrongFeedback && (
            <InstantChoiceFeedback
              mode={coachMode}
              tone="warn"
              message={submitWrongFeedback}
              actionLabel={isAr ? 'فهمت' : 'Got it'}
              onAction={() => setSubmitWrongFeedback(null)}
              testId="imvic-submit-wrong-feedback"
            />
          )}

          <button
            type="button"
            data-testid="imvic-submit-verdict-btn"
            disabled={!readyToSubmit}
            onClick={handleSubmitClick}
            className={`w-full min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
              readyToSubmit
                ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer shadow-sm'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isAr ? 'تأكيد النتيجة' : 'Submit Identification'}</span>
          </button>
        </div>
      </section>

      {/* FULL-SCREEN MAGNIFIED TUBE LIGHTBOX MODAL */}
      {zoomOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            data-testid="imvic-zoom-modal"
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setZoomOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 shadow-2xl p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {isAr ? activeMeta.titleAr : activeMeta.titleEn}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <span>
                      {isAr ? (
                        <>
                          فحص مكبّر (<LtrToken>3×</LtrToken>)
                        </>
                      ) : (
                        'Magnified (3×)'
                      )}
                    </span>
                    <LtrToken className="font-lab-mono text-sky-700 font-extrabold">
                      {profile.sampleCode}
                    </LtrToken>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="imvic-zoom-close-btn"
                  onClick={() => setZoomOpen(false)}
                  aria-label={isAr ? 'إغلاق التكبير' : 'Close zoom'}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 py-3 flex items-center justify-center">
                <svg
                  direction="ltr"
                  viewBox="0 0 180 264"
                  className="w-[180px] h-[264px] select-none"
                >
                  <circle
                    cx="90"
                    cy="134"
                    r="82"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                    strokeWidth="1.6"
                    strokeDasharray="5 4"
                  />
                  <ImvicTubeVisual
                    tubeId={activeTube}
                    state={state}
                    profile={profile}
                    cx={90}
                    topY={26}
                    width={82}
                    height={216}
                    incubated={true}
                    idPrefix="s3zoom"
                  />
                </svg>
              </div>

              {renderZoomModalDetails()}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
