import { useCallback, useEffect, useRef, useState } from 'react';
import { Language, LocalizedText } from '../types/lab';

export type BilingualToastTone = 'info' | 'success' | 'warning' | 'error';

export type BilingualMessage = LocalizedText | string;

export interface BilingualToastState {
  id: number;
  tone: BilingualToastTone;
  message: LocalizedText;
}

export function toLocalizedToast(
  messageOrAr: BilingualMessage,
  en?: string
): LocalizedText {
  if (typeof messageOrAr === 'string') {
    return { ar: messageOrAr, en: en ?? messageOrAr };
  }
  return messageOrAr;
}

export function resolveBilingualToast(
  toast: BilingualToastState,
  lang: Language
): string {
  return toast.message[lang];
}

export function useBilingualToast(durationMs = 3600) {
  const [toast, setToast] = useState<BilingualToastState | null>(null);
  const seqRef = useRef(0);

  const showToast = useCallback(
    (tone: BilingualToastTone, msgOrAr: BilingualMessage, en?: string) => {
      seqRef.current += 1;
      const id = seqRef.current;
      setToast({ id, tone, message: toLocalizedToast(msgOrAr, en) });
    },
    []
  );

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === toast.id ? null : prev));
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, durationMs]);

  return { toast, showToast, clearToast };
}
