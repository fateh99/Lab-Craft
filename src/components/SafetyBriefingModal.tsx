import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { labAudio } from '../utils/audio';
import { isPointInRect } from '../engine/workflowEngine';

export type PpeItemId = 'coat' | 'gloves' | 'goggles';

interface SafetyBriefingModalProps {
  open: boolean;
  onComplete: () => void;
}

const PPE_ITEMS: PpeItemId[] = ['coat', 'gloves', 'goggles'];

export function SafetyBriefingModal({
  open,
  onComplete,
}: SafetyBriefingModalProps) {
  const { isRtl, t } = useI18n();
  const ForwardIcon = isRtl ? ArrowLeft : ArrowRight;

  const [equipped, setEquipped] = useState<Record<PpeItemId, boolean>>({
    coat: false,
    gloves: false,
    goggles: false,
  });
  const [draggingId, setDraggingId] = useState<PpeItemId | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [hoverAvatar, setHoverAvatar] = useState(false);

  const avatarZoneRef = useRef<HTMLDivElement | null>(null);
  const dragIdRef = useRef<PpeItemId | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const dragMovedRef = useRef(false);

  useEffect(() => {
    if (open) {
      setEquipped({ coat: false, gloves: false, goggles: false });
      setDraggingId(null);
      setHoverAvatar(false);
    }
  }, [open]);

  const equipItem = useCallback((id: PpeItemId) => {
    setEquipped((prev) => {
      if (prev[id]) return prev;
      labAudio.playSterileChime();
      return { ...prev, [id]: true };
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleMove = (e: PointerEvent) => {
      const active = dragIdRef.current;
      if (!active) return;
      const x = e.clientX;
      const y = e.clientY;
      setDragPos({ x, y });

      if (dragOriginRef.current) {
        if (
          Math.hypot(x - dragOriginRef.current.x, y - dragOriginRef.current.y) >
          6
        ) {
          dragMovedRef.current = true;
        }
      }

      const rect = avatarZoneRef.current?.getBoundingClientRect();
      setHoverAvatar(isPointInRect(x, y, rect, 18));
    };

    const handleUp = (e: PointerEvent) => {
      const active = dragIdRef.current;
      if (!active) return;

      const rect = avatarZoneRef.current?.getBoundingClientRect();
      const droppedOnAvatar = isPointInRect(e.clientX, e.clientY, rect, 24);
      const wasTap = !dragMovedRef.current;

      if (droppedOnAvatar || wasTap) {
        equipItem(active);
      }

      dragIdRef.current = null;
      dragOriginRef.current = null;
      dragMovedRef.current = false;
      setDraggingId(null);
      setHoverAvatar(false);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [open, equipItem]);

  if (!open) return null;

  const equippedCount = PPE_ITEMS.filter((id) => equipped[id]).length;
  const allEquipped = equippedCount === 3;

  const startDrag = (id: PpeItemId, e: React.PointerEvent) => {
    if (equipped[id]) return;
    e.preventDefault();
    dragIdRef.current = id;
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    dragMovedRef.current = false;
    setDragPos({ x: e.clientX, y: e.clientY });
    setDraggingId(id);
  };

  const renderPpeIcon = (id: PpeItemId, sizeClass = 'w-11 h-11') => {
    if (id === 'coat') {
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
          <path
            d="M22 10 L32 22 L42 10 L54 18 L50 32 L44 29 L44 56 L20 56 L20 29 L14 32 L10 18 Z"
            fill="#FFFFFF"
            stroke="#0284C7"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <line
            x1="32"
            y1="22"
            x2="32"
            y2="56"
            stroke="#94A3B8"
            strokeWidth="2"
          />
          <rect
            x="36"
            y="34"
            width="6"
            height="6"
            rx="1"
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1.5"
          />
        </svg>
      );
    }
    if (id === 'gloves') {
      return (
        <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
          <path
            d="M20 34 V18 A3 3 0 0 1 26 18 V28 V14 A3 3 0 0 1 32 14 V28 V16 A3 3 0 0 1 38 16 V28 V21 A3 3 0 0 1 44 21 V40 C44 48 39 54 31 54 C24 54 18 49 16 42 L13 33 A3 3 0 0 1 19 31 Z"
            fill="#A78BFA"
            stroke="#5B21B6"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} aria-hidden="true">
        <rect
          x="8"
          y="22"
          width="48"
          height="20"
          rx="8"
          fill="#E0F2FE"
          stroke="#0F172A"
          strokeWidth="3"
        />
        <path
          d="M27 42 C29 36 35 36 37 42"
          fill="#FFFDF9"
          stroke="#0F172A"
          strokeWidth="2.5"
        />
        <line
          x1="15"
          y1="27"
          x2="24"
          y2="37"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="39"
          y1="27"
          x2="48"
          y2="37"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  };

  const getPpeMeta = (id: PpeItemId) => {
    if (id === 'coat') {
      return { name: t('safety.coatName'), why: t('safety.coatWhy') };
    }
    if (id === 'gloves') {
      return { name: t('safety.glovesName'), why: t('safety.glovesWhy') };
    }
    return { name: t('safety.gogglesName'), why: t('safety.gogglesWhy') };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safety-briefing-title"
      data-testid="safety-briefing-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/55 backdrop-blur-sm select-none"
    >
      <div className="tactile-card w-full max-w-3xl bg-[#FFFDF9] p-4 sm:p-6 shadow-2xl max-h-[96dvh] flex flex-col justify-between overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 mb-1">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t('safety.equippedCount', { done: equippedCount })}
              </span>
            </div>
            <h2
              id="safety-briefing-title"
              className="text-lg sm:text-2xl font-extrabold text-slate-900 leading-tight"
            >
              {t('safety.title')}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {t('safety.dragPrompt')}
            </p>
          </div>
        </div>

        {/* Interactive Drag-and-Drop Arena */}
        <div className="mt-3 sm:mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-center flex-1 min-h-0">
          {/* Vector Lab Technician Avatar Drop Zone */}
          <div
            ref={avatarZoneRef}
            data-testid="ppe-avatar-dropzone"
            className={`sm:col-span-5 rounded-2xl border-2 border-dashed p-3 sm:p-4 flex flex-col items-center justify-center transition-all ${
              allEquipped
                ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-200'
                : hoverAvatar
                  ? 'bg-sky-50 border-sky-500 ring-4 ring-sky-200 scale-[1.02]'
                  : 'bg-slate-50 border-slate-300'
            }`}
          >
            <svg
              viewBox="0 0 180 220"
              className="w-32 h-40 sm:w-44 sm:h-52"
              aria-hidden="true"
            >
              {/* Subtle Floor Shadow */}
              <ellipse cx="90" cy="206" rx="48" ry="8" fill="#E2E8F0" />

              {/* Casual Under-Clothes (Before Lab Coat) */}
              <rect
                x="58"
                y="148"
                width="26"
                height="52"
                rx="10"
                fill="#334155"
              />
              <rect
                x="96"
                y="148"
                width="26"
                height="52"
                rx="10"
                fill="#334155"
              />
              <path
                d="M52 84 C52 74 68 70 90 70 C112 70 128 74 128 84 L134 152 H46 Z"
                fill="#0EA5E9"
              />

              {/* Arms */}
              <rect
                x="32"
                y="84"
                width="20"
                height="62"
                rx="10"
                fill={equipped.coat ? '#FFFFFF' : '#0284C7'}
                stroke={equipped.coat ? '#0284C7' : 'none'}
                strokeWidth="2.5"
              />
              <rect
                x="128"
                y="84"
                width="20"
                height="62"
                rx="10"
                fill={equipped.coat ? '#FFFFFF' : '#0284C7'}
                stroke={equipped.coat ? '#0284C7' : 'none'}
                strokeWidth="2.5"
              />

              {/* EQUIPPED LAYER 1: LAB COAT */}
              {equipped.coat && (
                <g data-testid="avatar-layer-coat">
                  <path
                    d="M50 82 L78 72 L90 98 L102 72 L130 82 L134 176 H46 Z"
                    fill="#FFFFFF"
                    stroke="#0284C7"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                  <line
                    x1="90"
                    y1="98"
                    x2="90"
                    y2="176"
                    stroke="#CBD5E1"
                    strokeWidth="2"
                  />
                  <rect
                    x="100"
                    y="124"
                    width="18"
                    height="18"
                    rx="3"
                    fill="#F0F9FF"
                    stroke="#0284C7"
                    strokeWidth="2"
                  />
                  <circle cx="84" cy="116" r="2.5" fill="#94A3B8" />
                  <circle cx="84" cy="134" r="2.5" fill="#94A3B8" />
                </g>
              )}

              {/* Hands / EQUIPPED LAYER 2: NITRILE GLOVES */}
              <circle
                cx="42"
                cy="152"
                r="11"
                fill={equipped.gloves ? '#8B5CF6' : '#FCD5B5'}
                stroke={equipped.gloves ? '#5B21B6' : '#D4A373'}
                strokeWidth="2.5"
              />
              <circle
                cx="138"
                cy="152"
                r="11"
                fill={equipped.gloves ? '#8B5CF6' : '#FCD5B5'}
                stroke={equipped.gloves ? '#5B21B6' : '#D4A373'}
                strokeWidth="2.5"
              />

              {/* Neck & Head */}
              <rect x="81" y="58" width="18" height="16" rx="6" fill="#FCD5B5" />
              <circle
                cx="90"
                cy="42"
                r="24"
                fill="#FCD5B5"
                stroke="#D4A373"
                strokeWidth="2"
              />
              {/* Hair */}
              <path
                d="M66 38 C66 20 78 14 90 14 C102 14 114 20 114 38 C108 29 98 27 90 27 C82 27 72 29 66 38 Z"
                fill="#1E293B"
              />
              {/* Eyes & Smile */}
              <circle cx="81" cy="42" r="2.8" fill="#0F172A" />
              <circle cx="99" cy="42" r="2.8" fill="#0F172A" />
              <path
                d="M82 52 Q90 58 98 52"
                fill="none"
                stroke="#7C2D12"
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* EQUIPPED LAYER 3: SAFETY GOGGLES */}
              {equipped.goggles && (
                <g data-testid="avatar-layer-goggles">
                  <rect
                    x="67"
                    y="33"
                    width="46"
                    height="17"
                    rx="6"
                    fill="rgba(224, 242, 254, 0.78)"
                    stroke="#0F172A"
                    strokeWidth="2.8"
                  />
                  <line
                    x1="73"
                    y1="37"
                    x2="79"
                    y2="45"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="97"
                    y1="37"
                    x2="103"
                    y2="45"
                    stroke="#FFFFFF"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </g>
              )}
            </svg>

            <div className="mt-1.5 text-center">
              {allEquipped ? (
                <span className="text-xs font-extrabold text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('safety.allEquippedMsg')}</span>
                </span>
              ) : (
                <span className="text-[11px] font-bold text-slate-500">
                  {t('safety.dropZoneLabel')}
                </span>
              )}
            </div>
          </div>

          {/* 3 Draggable PPE Item Cards */}
          <div className="sm:col-span-7 flex flex-col gap-2 sm:gap-2.5">
            {PPE_ITEMS.map((id) => {
              const isEquipped = equipped[id];
              const isDragging = draggingId === id;
              const meta = getPpeMeta(id);
              return (
                <div
                  key={id}
                  role="button"
                  tabIndex={isEquipped ? -1 : 0}
                  data-testid={`ppe-item-${id}`}
                  aria-pressed={isEquipped}
                  onPointerDown={(e) => startDrag(id, e)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      equipItem(id);
                    }
                  }}
                  className={`touch-none tactile-card p-2.5 sm:p-3 flex items-center gap-3 transition-all ${
                    isEquipped
                      ? 'bg-emerald-50 border-emerald-400 opacity-85 cursor-default'
                      : isDragging
                        ? 'bg-sky-50 border-sky-400 opacity-45 cursor-grabbing'
                        : 'bg-white border-slate-200 hover:border-sky-400 cursor-grab active:cursor-grabbing'
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                    {renderPpeIcon(id, 'w-10 h-10')}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {meta.name}
                      </span>
                      {isEquipped && (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-600 leading-snug mt-0.5 line-clamp-2">
                      {meta.why}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unlock Bench Footer CTA */}
        <div className="mt-3 sm:mt-5 pt-3 border-t border-slate-200 shrink-0">
          <button
            type="button"
            data-testid="ppe-unlock-btn"
            disabled={!allEquipped}
            onClick={() => {
              labAudio.playSuccessFanfare();
              onComplete();
            }}
            className={`tactile-btn w-full py-3 px-6 rounded-2xl font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap ${
              allEquipped
                ? 'bg-emerald-500 border-emerald-600 text-white hover:bg-emerald-600'
                : 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
            }`}
          >
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            <span>{t('safety.unlockBenchBtn')}</span>
            <ForwardIcon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Floating Dragged PPE Ghost */}
      {draggingId && (
        <div
          style={{
            transform: `translate3d(${dragPos.x - 32}px, ${dragPos.y - 32}px, 0)`,
          }}
          className="fixed top-0 left-0 pointer-events-none z-50 w-16 h-16 rounded-2xl bg-white/95 border-2 border-sky-400 shadow-2xl flex items-center justify-center will-change-transform"
        >
          {renderPpeIcon(draggingId, 'w-12 h-12')}
        </div>
      )}
    </div>
  );
}
