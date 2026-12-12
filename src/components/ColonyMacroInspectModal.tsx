import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Microscope, X } from 'lucide-react';
import {
  CompendialOrganismId,
  CompendialOrganismSpec,
  getCompendialOrganism,
} from '../data/compendialOrganisms';
import { getMediumSpec } from '../data/missions';
import { useI18n } from '../i18n/I18nContext';
import { CultureMediumId, LocalizedText } from '../types/lab';
import { labAudio } from '../utils/audio';

interface MacroCallout {
  id: string;
  /** Target point on the 560x560 macro photograph */
  targetX: number;
  targetY: number;
  /** Label anchor on the 560x560 SVG overlay */
  labelX: number;
  labelY: number;
  align: 'start' | 'end';
  title: LocalizedText;
  detail: LocalizedText;
  accent: string;
}

export interface ColonyMacroInspectModalProps {
  open: boolean;
  organismId: CompendialOrganismId;
  mediumId: CultureMediumId;
  hasGrowth: boolean;
  onClose: () => void;
  onLaunchMicroscope?: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getMacroCallouts(
  organismId: CompendialOrganismId,
  mediumId: CultureMediumId,
  hasGrowth: boolean
): MacroCallout[] {
  if (!hasGrowth) {
    return [
      {
        id: 'clear-agar',
        targetX: 280,
        targetY: 280,
        labelX: 430,
        labelY: 165,
        align: 'end',
        title: { ar: 'سطح آغار خالٍ من النمو', en: 'Sterile / Inhibited Agar Surface' },
        detail: {
          ar: 'تثبيط انتقائي أو حرارة تحضين غير مناسبة',
          en: 'Selective inhibition or off-spec incubation',
        },
        accent: '#F59E0B',
      },
    ];
  }

  if (organismId === 'staph-aureus') {
    const isMsa = mediumId === 'msa';
    return [
      {
        id: 'sa-colony',
        targetX: 268,
        targetY: 256,
        labelX: 112,
        labelY: 112,
        align: 'start',
        title: {
          ar: isMsa ? 'مستعمرات صفراء ذهبية محدّبة' : 'مستعمرات ذهبية لامعة ملساء',
          en: isMsa ? 'Golden-Yellow Raised Colonies' : 'Glossy Golden-Yellow Colonies',
        },
        detail: {
          ar: 'قطر 1–2 مم، حواف منتظمة ولمعان زبدي',
          en: '1–2 mm circular convex with smooth buttery sheen',
        },
        accent: '#F59E0B',
      },
      {
        id: 'sa-halo',
        targetX: 332,
        targetY: 320,
        labelX: 465,
        labelY: 424,
        align: 'end',
        title: {
          ar: isMsa ? 'هالة صفراء لتخمّر المانيتول' : 'صبغة الستافيلوكسانثين الذهبية',
          en: isMsa ? 'Yellow Mannitol Fermentation Halo' : 'Staphyloxanthin Golden Pigment',
        },
        detail: {
          ar: isMsa
            ? 'تحوّل كاشف الفينول الأحمر من الوردي للأصفر بسبب الحمض'
            : 'تفرز صبغة كاروتينويدية ذهبية مميّزة على TSA',
          en: isMsa
            ? 'Acid lowers pH turning Phenol Red agar bright yellow'
            : 'Distinctive golden carotenoid pigment on TSA',
        },
        accent: '#EAB308',
      },
    ];
  }

  if (organismId === 'ecoli') {
    const isMac = mediumId === 'macconkey';
    return [
      {
        id: 'ec-colony',
        targetX: 266,
        targetY: 248,
        labelX: 110,
        labelY: 114,
        align: 'start',
        title: {
          ar: isMac ? 'مستعمرات وردية مخمّرة للاكتوز' : 'مستعمرات رمادية-بيضاء لامعة',
          en: isMac ? 'Pink Lactose-Fermenting Colonies' : 'Smooth Off-White Glossy Colonies',
        },
        detail: {
          ar: isMac ? 'تخمّر قوي للاكتوز مع احمرار واضح' : 'مستديرة رطبة ذات حواف كاملة على الوسط العام',
          en: isMac ? 'Intense pink-red color from lactose acid' : 'Moist, circular, entire margins on non-selective agar',
        },
        accent: '#EC4899',
      },
      {
        id: 'ec-precip',
        targetX: 335,
        targetY: 318,
        labelX: 468,
        labelY: 422,
        align: 'end',
        title: {
          ar: isMac ? 'هالة ترسّب أملاح الصفراء' : 'تدرّج تخفيف معزول (Q3/Q4)',
          en: isMac ? 'Bile Salt Precipitate Halo' : 'Isolated Colony Margin',
        },
        detail: {
          ar: isMac
            ? 'تعكّر وردي حول المستعمرة بسبب هبوط pH تحت 6.8'
            : 'مستعمرات منفردة صالحة لأخذ مسحة صبغة غرام',
          en: isMac
            ? 'Hazy pink bile precipitation around dense colonies'
            : 'Well-isolated single colonies ideal for Gram smear',
        },
        accent: '#DB2777',
      },
    ];
  }

  if (organismId === 'pseudomonas-aeruginosa') {
    return [
      {
        id: 'pa-colony',
        targetX: 264,
        targetY: 258,
        labelX: 108,
        labelY: 116,
        align: 'start',
        title: {
          ar: 'مستعمرات مسطّحة ذات لمعان معدني',
          en: 'Flat Spreading Metallic-Sheen Colonies',
        },
        detail: {
          ar: 'حواف مسنّنة قليلاً وملمس رطب سطحي',
          en: 'Slightly irregular edges with iridescent surface sheen',
        },
        accent: '#10B981',
      },
      {
        id: 'pa-pyocyanin',
        targetX: 338,
        targetY: 326,
        labelX: 466,
        labelY: 426,
        align: 'end',
        title: {
          ar: 'انتشار صبغة البيوسيانين الخضراء المزرقة',
          en: 'Diffusible Blue-Green Pyocyanin Halo',
        },
        detail: {
          ar: 'صبغة ذائبة في الماء تصبغ الآغار المحيط بالزمردي',
          en: 'Water-soluble emerald-cyan pigment diffusing into agar',
        },
        accent: '#06B6D4',
      },
    ];
  }

  if (organismId === 'salmonella-enterica') {
    const isMac = mediumId === 'macconkey';
    return [
      {
        id: 'se-colony',
        targetX: 272,
        targetY: 256,
        labelX: 106,
        labelY: 116,
        align: 'start',
        title: {
          ar: isMac ? 'مستعمرات شفافة غير مخمّرة للاكتوز' : 'مستعمرات رمادية نصف شفافة ملساء',
          en: isMac ? 'Colorless Non-Lactose-Fermenting' : 'Smooth Translucent Gray Colonies',
        },
        detail: {
          ar: 'محدّبة رطبة، لا تنتج حمضاً من اللاكتوز',
          en: 'Convex moist translucent domes with negative lactose reaction',
        },
        accent: '#F97316',
      },
      {
        id: 'se-agar',
        targetX: 342,
        targetY: 320,
        labelX: 468,
        labelY: 424,
        align: 'end',
        title: {
          ar: isMac ? 'آغار شاحب مصفرّ بدون احمرار' : 'نمو نقي منتظم الحواف',
          en: isMac ? 'Unchanged Pale-Amber Agar Zone' : 'Uniform Pure Growth',
        },
        detail: {
          ar: isMac
            ? 'يميزها عن E. coli الوردية على وسط MacConkey'
            : 'جاهزة للتأكيد بصبغة غرام والاختبارات البيوكيميائية',
          en: isMac
            ? 'Key contrast vs pink lactose-positive E. coli'
            : 'Ready for Gram stain & biochemical confirmation',
        },
        accent: '#EA580C',
      },
    ];
  }

  if (organismId === 'bacillus-subtilis') {
    return [
      {
        id: 'bs-colony',
        targetX: 266,
        targetY: 254,
        labelX: 108,
        labelY: 114,
        align: 'start',
        title: {
          ar: 'مستعمرات كبيرة مطفية ومجعّدة',
          en: 'Large Matte Wrinkled (Rugose) Colonies',
        },
        detail: {
          ar: 'سطح جاف متعرّج شمعي يميز عصيات Bacillus',
          en: 'Dry, opaque, rough-textured surface classic for Bacillus',
        },
        accent: '#64748B',
      },
      {
        id: 'bs-edge',
        targetX: 332,
        targetY: 318,
        labelX: 468,
        labelY: 424,
        align: 'end',
        title: {
          ar: 'حواف مفصّصة غير منتظمة (Lobate)',
          en: 'Irregular Lobate Spreading Margin',
        },
        detail: {
          ar: 'تمتد بحواف متموجة وتحتوي على أبواغ داخلية',
          en: 'Spreading wavy outer rim rich in endospores',
        },
        accent: '#475569',
      },
    ];
  }

  if (organismId === 'candida-albicans') {
    return [
      {
        id: 'ca-colony',
        targetX: 268,
        targetY: 256,
        labelX: 108,
        labelY: 114,
        align: 'start',
        title: {
          ar: 'مستعمرات خميرية كريمية بيضاء قبّية',
          en: 'Creamy-White Domed Yeast Colonies',
        },
        detail: {
          ar: 'قوام زبدي ناعم ولامع مرتفع عن سطح الآغار',
          en: 'Pasty, smooth, high-convex glossy cream domes',
        },
        accent: '#0EA5E9',
      },
      {
        id: 'ca-sda',
        targetX: 336,
        targetY: 320,
        labelX: 468,
        labelY: 424,
        align: 'end',
        title: {
          ar: 'سطح SDA حامضي مثالي للفطريات (pH 5.6)',
          en: 'Acidic SDA Surface (pH 5.6)',
        },
        detail: {
          ar: 'يثبّط معظم البكتيريا ويدعم نمو الخمائر خلال 48–72 ساعة',
          en: 'Suppresses bacteria while enriching yeast colonies',
        },
        accent: '#0284C7',
      },
    ];
  }

  // Aspergillus brasiliensis
  return [
    {
      id: 'ab-mycelium',
      targetX: 222,
      targetY: 274,
      labelX: 110,
      labelY: 120,
      align: 'start',
      title: {
        ar: 'غزل فطري قاعدي أبيض قطني',
        en: 'White Cottony Basal Mycelium',
      },
      detail: {
        ar: 'خيوط هوائية بيضاء تمتد شعاعياً على حافة المستعمرة',
        en: 'Fluffy radial white vegetative hyphae border',
      },
      accent: '#38BDF8',
    },
    {
      id: 'ab-spores',
      targetX: 304,
      targetY: 268,
      labelX: 468,
      labelY: 424,
      align: 'end',
      title: {
        ar: 'رؤوس أبواغ كونيدية سوداء مسحوقية',
        en: 'Black Powdery Conidial Spore Heads',
      },
      detail: {
        ar: 'تجمّع كثيف من الأبواغ السوداء في مركز المستعمرة على SDA',
        en: 'Dense velvety black sporulating center characteristic on SDA',
      },
      accent: '#1E293B',
    },
  ];
}

function drawMacroAgarAndColonies(
  ctx: CanvasRenderingContext2D,
  size: number,
  organismId: CompendialOrganismId,
  mediumId: CultureMediumId,
  hasGrowth: boolean
) {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.47;
  const medium = getMediumSpec(mediumId);
  const rng = mulberry32(
    organismId.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 73)
  );

  ctx.clearRect(0, 0, size, size);

  // Studio rim shadow around macro plate lens
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();

  // Clip to circular macro Petri field
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Realistic translucent illuminated agar base color
  let baseInner = medium.agarColor;
  let baseOuter = medium.agarRimColor;
  if (hasGrowth && organismId === 'staph-aureus' && mediumId === 'msa') {
    // Mannitol fermentation shifts pink MSA strongly yellow across growth area
    baseInner = '#FEF08A';
    baseOuter = '#F472B6';
  } else if (hasGrowth && organismId === 'pseudomonas-aeruginosa') {
    baseInner = '#99F6E4';
    baseOuter = '#0D9488';
  }

  const agarGrad = ctx.createRadialGradient(
    cx - 48,
    cy - 54,
    24,
    cx,
    cy,
    radius * 1.05
  );
  agarGrad.addColorStop(0, baseInner);
  agarGrad.addColorStop(0.76, baseOuter);
  agarGrad.addColorStop(1, '#334155');
  ctx.fillStyle = agarGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle agar gel micro-texture & gentle oblique streak indentation marks
  ctx.save();
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#0F172A';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let s = 0; s < 5; s++) {
    ctx.beginPath();
    ctx.moveTo(85 + s * 22, 165 + s * 46);
    ctx.bezierCurveTo(
      210,
      140 + s * 42,
      340,
      200 + s * 38,
      460 - s * 16,
      195 + s * 46
    );
    ctx.stroke();
  }
  ctx.restore();

  if (hasGrowth) {
    // Cluster of focal isolated colonies positioned near center + surrounding micro-colonies
    const heroColonies = [
      { x: 268, y: 256, r: 44 },
      { x: 344, y: 318, r: 34 },
      { x: 204, y: 326, r: 28 },
      { x: 342, y: 202, r: 24 },
      { x: 186, y: 214, r: 22 },
      { x: 278, y: 368, r: 26 },
      { x: 404, y: 264, r: 20 },
      { x: 146, y: 282, r: 17 },
      { x: 254, y: 162, r: 19 },
    ];

    if (organismId === 'aspergillus-brasiliensis') {
      // High-detail macro filamentous mold colonies (fluffy white basal mycelium + black velvet conidial heads)
      const moldPads = [
        { x: 284, y: 274, r: 96 },
        { x: 174, y: 210, r: 54 },
        { x: 382, y: 356, r: 52 },
      ];
      for (const pad of moldPads) {
        // Outer white cottony basal hyphae strands
        ctx.save();
        for (let ray = 0; ray < 150; ray++) {
          const ang = (ray / 150) * Math.PI * 2 + (rng() - 0.5) * 0.08;
          const len = pad.r * (0.78 + rng() * 0.28);
          ctx.beginPath();
          ctx.moveTo(pad.x, pad.y);
          ctx.quadraticCurveTo(
            pad.x + Math.cos(ang + 0.14) * len * 0.55,
            pad.y + Math.sin(ang + 0.14) * len * 0.55,
            pad.x + Math.cos(ang) * len,
            pad.y + Math.sin(ang) * len
          );
          ctx.strokeStyle =
            ray % 3 === 0
              ? 'rgba(255, 255, 255, 0.88)'
              : 'rgba(241, 245, 249, 0.65)';
          ctx.lineWidth = 1.6 + rng() * 1.4;
          ctx.stroke();
        }

        // Translucent cottony cushion
        const baseGrad = ctx.createRadialGradient(
          pad.x,
          pad.y,
          pad.r * 0.2,
          pad.x,
          pad.y,
          pad.r * 0.92
        );
        baseGrad.addColorStop(0, 'rgba(255,255,255,0.96)');
        baseGrad.addColorStop(0.68, 'rgba(248,250,252,0.85)');
        baseGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = baseGrad;
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, pad.r * 0.92, 0, Math.PI * 2);
        ctx.fill();

        // Dense powdery black-brown conidial spore heads clustered across the center
        const sporeCount = Math.round(pad.r * 4.4);
        for (let sp = 0; sp < sporeCount; sp++) {
          const a = rng() * Math.PI * 2;
          const d = Math.pow(rng(), 0.72) * pad.r * 0.64;
          const sx = pad.x + Math.cos(a) * d;
          const sy = pad.y + Math.sin(a) * d;
          const sr = 2.2 + rng() * 3.8;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fillStyle =
            rng() < 0.72 ? '#0F172A' : rng() < 0.85 ? '#1E293B' : '#3F3F46';
          ctx.fill();
          if (rng() < 0.3) {
            ctx.beginPath();
            ctx.arc(sx - sr * 0.28, sy - sr * 0.28, sr * 0.26, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(226,232,240,0.45)';
            ctx.fill();
          }
        }
        ctx.restore();
      }
    } else {
      // Draw diagnostic halos underneath colonies first
      for (const col of heroColonies) {
        if (organismId === 'staph-aureus' && mediumId === 'msa') {
          const halo = ctx.createRadialGradient(
            col.x,
            col.y,
            col.r * 0.5,
            col.x,
            col.y,
            col.r * 2.5
          );
          halo.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
          halo.addColorStop(0.55, 'rgba(253, 224, 71, 0.42)');
          halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(col.x, col.y, col.r * 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (organismId === 'ecoli' && mediumId === 'macconkey') {
          // Bile salt precipitation halo
          const halo = ctx.createRadialGradient(
            col.x,
            col.y,
            col.r * 0.7,
            col.x,
            col.y,
            col.r * 2.1
          );
          halo.addColorStop(0, 'rgba(219, 39, 119, 0.46)');
          halo.addColorStop(0.6, 'rgba(244, 114, 182, 0.24)');
          halo.addColorStop(1, 'rgba(244, 114, 182, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(col.x, col.y, col.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (organismId === 'pseudomonas-aeruginosa') {
          const halo = ctx.createRadialGradient(
            col.x,
            col.y,
            col.r * 0.6,
            col.x,
            col.y,
            col.r * 2.6
          );
          halo.addColorStop(0, 'rgba(16, 185, 129, 0.55)');
          halo.addColorStop(0.55, 'rgba(6, 182, 212, 0.28)');
          halo.addColorStop(1, 'rgba(6, 182, 212, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(col.x, col.y, col.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw each lifelike 3D-lit colony with elevation shadow, dome shading, texture, & specular highlight
      for (const col of heroColonies) {
        ctx.save();

        // Soft directional contact shadow on agar
        ctx.beginPath();
        ctx.arc(col.x + col.r * 0.14, col.y + col.r * 0.18, col.r * 1.03, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.fill();

        const palette = (() => {
          if (organismId === 'staph-aureus') {
            return {
              hi: '#FEF9C3',
              mid: '#FACC15',
              low: '#CA8A04',
              rim: '#A16207',
              gloss: 0.72,
              wrinkled: false,
              irregular: false,
            };
          }
          if (organismId === 'ecoli') {
            if (mediumId === 'macconkey') {
              return {
                hi: '#FBCFE8',
                mid: '#EC4899',
                low: '#9D174D',
                rim: '#831843',
                gloss: 0.62,
                wrinkled: false,
                irregular: false,
              };
            }
            return {
              hi: '#FFFFFF',
              mid: '#F1F5F9',
              low: '#CBD5E1',
              rim: '#94A3B8',
              gloss: 0.65,
              wrinkled: false,
              irregular: false,
            };
          }
          if (organismId === 'pseudomonas-aeruginosa') {
            return {
              hi: '#A7F3D0',
              mid: '#34D399',
              low: '#047857',
              rim: '#065F46',
              gloss: 0.78,
              wrinkled: false,
              irregular: true,
            };
          }
          if (organismId === 'salmonella-enterica') {
            return {
              hi: 'rgba(255, 251, 235, 0.88)',
              mid: 'rgba(241, 245, 249, 0.72)',
              low: 'rgba(203, 213, 225, 0.78)',
              rim: 'rgba(148, 163, 184, 0.82)',
              gloss: 0.58,
              wrinkled: false,
              irregular: false,
            };
          }
          if (organismId === 'bacillus-subtilis') {
            return {
              hi: '#F8FAFC',
              mid: '#E2E8F0',
              low: '#94A3B8',
              rim: '#64748B',
              gloss: 0.14,
              wrinkled: true,
              irregular: true,
            };
          }
          // Candida albicans: creamy-white glossy high-convex yeast domes
          return {
            hi: '#FFFFFF',
            mid: '#FEFCE8',
            low: '#E5E7EB',
            rim: '#CBD5E1',
            gloss: 0.86,
            wrinkled: false,
            irregular: false,
          };
        })();

        // Build colony silhouette (lobate/irregular for Bacillus & Pseudomonas, circular for others)
        ctx.beginPath();
        if (palette.irregular) {
          const pts = 28;
          for (let i = 0; i <= pts; i++) {
            const ang = (i / pts) * Math.PI * 2;
            const wobble =
              1 +
              Math.sin(ang * 5 + col.x) * 0.09 +
              Math.cos(ang * 3 + col.y) * 0.07;
            const px = col.x + Math.cos(ang) * col.r * wobble;
            const py = col.y + Math.sin(ang) * col.r * wobble;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else {
          ctx.arc(col.x, col.y, col.r, 0, Math.PI * 2);
        }

        const domeGrad = ctx.createRadialGradient(
          col.x - col.r * 0.32,
          col.y - col.r * 0.32,
          col.r * 0.08,
          col.x,
          col.y,
          col.r * 1.08
        );
        domeGrad.addColorStop(0, palette.hi);
        domeGrad.addColorStop(0.55, palette.mid);
        domeGrad.addColorStop(1, palette.low);
        ctx.fillStyle = domeGrad;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = palette.rim;
        ctx.stroke();

        // Wrinkled matte striations for Bacillus subtilis
        if (palette.wrinkled) {
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
          ctx.lineWidth = 1.3;
          for (let w = 0; w < 9; w++) {
            const a = (w / 9) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(col.x + Math.cos(a) * col.r * 0.18, col.y + Math.sin(a) * col.r * 0.18);
            ctx.quadraticCurveTo(
              col.x + Math.cos(a + 0.4) * col.r * 0.55,
              col.y + Math.sin(a + 0.4) * col.r * 0.55,
              col.x + Math.cos(a) * col.r * 0.9,
              col.y + Math.sin(a) * col.r * 0.9
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        // Studio macro light specular reflection crescent
        if (palette.gloss > 0.2) {
          ctx.beginPath();
          ctx.ellipse(
            col.x - col.r * 0.3,
            col.y - col.r * 0.32,
            col.r * 0.28,
            col.r * 0.14,
            -0.62,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = `rgba(255, 255, 255, ${palette.gloss})`;
          ctx.fill();
        }

        ctx.restore();
      }
    }
  }

  // Optical macro rim glass reflection & edge vignette
  const glassSheen = ctx.createLinearGradient(0, 0, size, size);
  glassSheen.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  glassSheen.addColorStop(0.28, 'rgba(255, 255, 255, 0)');
  glassSheen.addColorStop(0.75, 'rgba(15, 23, 42, 0)');
  glassSheen.addColorStop(1, 'rgba(15, 23, 42, 0.32)');
  ctx.fillStyle = glassSheen;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();

  // Crisp inner glass rim ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.stroke();
}

/**
 * High-Realism Macro Colony Inspection Overlay (`backdrop-blur-md`) with
 * procedural lifelike agar/colony macro photography and crisp on-image
 * scientific leader-line callouts (شرح ضمن الصورة).
 */
export function ColonyMacroInspectModal({
  open,
  organismId,
  mediumId,
  hasGrowth,
  onClose,
  onLaunchMicroscope,
}: ColonyMacroInspectModalProps) {
  const { t, loc, lang } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showCallouts, setShowCallouts] = useState(true);

  const organism: CompendialOrganismSpec = getCompendialOrganism(organismId);
  const medium = getMediumSpec(mediumId);
  const callouts = useMemo(
    () => getMacroCallouts(organismId, mediumId, hasGrowth),
    [organismId, mediumId, hasGrowth]
  );

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 560;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    drawMacroAgarAndColonies(ctx, size, organismId, mediumId, hasGrowth);
    ctx.restore();
  }, [open, organismId, mediumId, hasGrowth]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="macro-inspect-title"
      data-testid="colony-macro-inspect-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 backdrop-blur-md bg-slate-950/75"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-700/90 text-white shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 font-lab-mono text-[10px] font-extrabold text-sky-300 shrink-0">
                {t('macroInspect.zoomTag')}
              </span>
              <h2
                id="macro-inspect-title"
                className="text-sm sm:text-base font-extrabold text-white truncate"
              >
                {t('macroInspect.title')}
              </h2>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              {organism.shortName} · {lang === 'ar' ? organism.arabicName : organism.scientificName} ·{' '}
              {medium.code}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="macro-toggle-callouts-btn"
              onClick={() => {
                labAudio.playClick();
                setShowCallouts((s) => !s);
              }}
              className="h-8 px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showCallouts ? (
                <EyeOff className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <Eye className="w-3.5 h-3.5 text-sky-400" />
              )}
              <span className="hidden sm:inline">
                {showCallouts
                  ? t('macroInspect.toggleCalloutsOff')
                  : t('macroInspect.toggleCalloutsOn')}
              </span>
            </button>
            <button
              type="button"
              data-testid="macro-close-btn"
              onClick={() => {
                labAudio.playClick();
                onClose();
              }}
              aria-label={t('macroInspect.closeBtn')}
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* High-Realism Macro Canvas + On-Image SVG Leader-Line Scientific Callouts */}
        <div className="relative flex-1 min-h-0 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 overflow-hidden">
          <div className="relative w-[min(100%,44dvh,420px)] sm:w-[min(100%,52dvh,460px)] aspect-square mx-auto">
            <canvas
              ref={canvasRef}
              data-testid="colony-macro-canvas"
              className="w-full h-full block rounded-full shadow-[0_24px_70px_-12px_rgba(0,0,0,0.85)]"
            />

            {/* Crisp SVG Leader Lines & Pin Dots Directly Over the Macro View */}
            {showCallouts && (
              <svg
                viewBox="0 0 560 560"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                {callouts.map((c) => {
                  const midX = c.align === 'start' ? c.labelX + 58 : c.labelX - 58;
                  return (
                    <g key={c.id}>
                      {/* Outer pulse ring on diagnostic target */}
                      <circle
                        cx={c.targetX}
                        cy={c.targetY}
                        r={12}
                        fill="none"
                        stroke={c.accent}
                        strokeWidth={2}
                        strokeOpacity={0.7}
                      />
                      <circle
                        cx={c.targetX}
                        cy={c.targetY}
                        r={4.5}
                        fill={c.accent}
                        stroke="#FFFFFF"
                        strokeWidth={1.8}
                      />
                      {/* Clean elbow leader line */}
                      <polyline
                        points={`${c.targetX},${c.targetY} ${midX},${c.labelY} ${c.labelX},${c.labelY}`}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeOpacity={0.92}
                      />
                      <circle cx={c.labelX} cy={c.labelY} r={3} fill="#FFFFFF" />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Floating On-Image Bilingual Diagnostic Callout Cards */}
            {showCallouts &&
              callouts.map((c) => (
                <div
                  key={c.id}
                  data-testid={`macro-callout-${c.id}`}
                  style={{
                    top: `${(c.labelY / 560) * 100}%`,
                    left: c.align === 'start' ? '2%' : undefined,
                    right: c.align === 'end' ? '2%' : undefined,
                    transform: 'translateY(-50%)',
                  }}
                  className="absolute z-10 max-w-[46%] sm:max-w-[235px] rounded-xl bg-slate-950/92 border border-slate-600/90 px-2.5 py-2 shadow-xl pointer-events-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: c.accent }}
                    />
                    <span className="text-[11px] font-extrabold text-white leading-tight">
                      {loc(c.title)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                    {loc(c.detail)}
                  </p>
                </div>
              ))}
          </div>
        </div>

        {/* Compact Diagnostic Summary Footer + Direct Launch to Staining / 3D Microscope */}
        <div className="px-3.5 sm:px-5 py-3 border-t border-slate-800 bg-slate-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-200 leading-snug">
              {hasGrowth ? loc(organism.colonyMorphology) : t('macroInspect.inhibitedDesc')}
            </p>
          </div>

          <div
            data-testid="macro-footer-actions"
            className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto shrink-0"
          >
            <button
              type="button"
              data-testid="macro-back-report-btn"
              onClick={() => {
                labAudio.playClick();
                onClose();
              }}
              className="w-full sm:w-auto min-w-0 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-extrabold whitespace-normal text-center leading-snug cursor-pointer"
            >
              {t('macroInspect.closeBtn')}
            </button>
            {hasGrowth && onLaunchMicroscope && (
              <button
                type="button"
                data-testid="macro-launch-microscope-btn"
                onClick={() => {
                  labAudio.playClick();
                  onClose();
                  onLaunchMicroscope();
                }}
                className="tactile-btn w-full sm:w-auto min-w-0 px-3 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 border-indigo-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-normal text-center leading-snug cursor-pointer"
              >
                <Microscope className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{t('macroInspect.prepareSlideBtn')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
