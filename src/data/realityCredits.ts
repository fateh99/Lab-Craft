export type RealitySourceType = 'ai_illustrative' | 'verified_real';

export interface RealityCreditEntry {
  id: string;
  labId: string;
  path: string;
  sourceType: RealitySourceType;
  title: { ar: string; en: string };
  sourceName?: string;
  author?: string;
  license?: string;
  sourceUrl?: string;
  notes?: string;
}

export const AI_ILLUSTRATIVE_BADGE = {
  ar: 'صورة توضيحية مولّدة بالذكاء الاصطناعي',
  en: 'Illustrative AI-generated image',
} as const;

/**
 * Central Reality Bridge media manifest.
 * Swap `sourceType` to `'verified_real'` and fill attribution fields
 * (`sourceName`, `author`, `license`, `sourceUrl`) when replacing an
 * illustrative AI image with a verified licensed laboratory photograph.
 */
export const REALITY_CREDITS: Record<string, RealityCreditEntry> = {
  'tlc-uv254': {
    id: 'tlc-uv254',
    labId: 'tlc-rf-chromatography',
    path: '/assets/reality/tlc-uv254.webp',
    sourceType: 'ai_illustrative',
    title: {
      ar: 'إخماد التألّق تحت UV 254 nm',
      en: 'Fluorescence Quenching (UV 254 nm)',
    },
    notes: 'Swap to verified_real once a licensed Silica Gel 60 F254 UV 254 nm photo is uploaded.',
  },
  'tlc-iodine': {
    id: 'tlc-iodine',
    labId: 'tlc-rf-chromatography',
    path: '/assets/reality/tlc-iodine.webp',
    sourceType: 'ai_illustrative',
    title: {
      ar: 'تصبّغ عكوس ببخار اليود I₂',
      en: 'Reversible I₂ Vapor Staining',
    },
    notes: 'Swap to verified_real once a licensed iodine-vapor TLC plate photo is uploaded.',
  },
  'aspirin-crystals': {
    id: 'aspirin-crystals',
    labId: 'aspirin-synthesis-lab',
    path: '/assets/reality/aspirin-crystals.webp',
    sourceType: 'ai_illustrative',
    title: {
      ar: 'بلورات الأسبرين الإبرية النقية',
      en: 'Pure Needle-Like Aspirin Crystals',
    },
    notes: 'Swap to verified_real once a licensed recrystallized aspirin macro photo is uploaded.',
  },
  'aspirin-fecl3': {
    id: 'aspirin-fecl3',
    labId: 'aspirin-synthesis-lab',
    path: '/assets/reality/aspirin-fecl3.webp',
    sourceType: 'ai_illustrative',
    title: {
      ar: 'مقارنة اختبار FeCl₃',
      en: 'FeCl₃ Positive vs. Negative',
    },
    notes: 'Swap to verified_real once a licensed FeCl3 positive/negative tubes photo is uploaded.',
  },
};

export const CATALOG_AI_COVER_DISCLOSURE = {
  ar: 'بعض صور أغلفة التجارب التوضيحية مولّدة بالذكاء الاصطناعي بأسلوب تصوير مخبري واقعي.',
  en: 'Some illustrative simulation cover images are AI-generated in a photorealistic lab photography style.',
} as const;
