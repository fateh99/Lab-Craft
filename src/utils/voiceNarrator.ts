import type { Language, LocalizedText } from '../types/lab';
import {
  getVoiceAudioUrl,
  getVoiceScript,
  type VoiceCueId,
} from '../data/voiceScripts';
import {
  getSafeLocalStorage,
  safeStorageGet,
  safeStorageSet,
} from './safeStorage';
import type { StorageLike } from '../engine/welcomeSplashState';

export const AUDIO_MUTED_STORAGE_KEY = 'labcraft_audio_muted_v1';

export type NarrationMode = 'mp3' | 'speech' | null;

export interface NarratorLastCue {
  cueId: string;
  fallbackText: LocalizedText;
  lang: Language;
}

export interface NarratorSnapshot {
  speaking: boolean;
  activeCueId: string | null;
  activeLang: Language | null;
  activeMode: NarrationMode;
  lastCue: NarratorLastCue | null;
  muted: boolean;
}

export interface SpeechVoiceLike {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
}

export interface SpeechUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: SpeechVoiceLike | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface SpeechSynthesisLike {
  getVoices(): SpeechVoiceLike[];
  speak(utterance: SpeechUtteranceLike): void;
  cancel(): void;
  onvoiceschanged?: (() => void) | null;
  addEventListener?: (type: 'voiceschanged', listener: () => void) => void;
  removeEventListener?: (type: 'voiceschanged', listener: () => void) => void;
}

export interface HtmlAudioLike {
  src: string;
  volume: number;
  currentTime: number;
  playsInline?: boolean;
  preload?: string;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play(): Promise<void> | void;
  pause(): void;
  load?: () => void;
  removeAttribute?: (name: string) => void;
}

export interface VoiceNarratorDeps {
  createAudio?: () => HtmlAudioLike | null;
  getSpeechSynthesis?: () => SpeechSynthesisLike | null;
  createUtterance?: (text: string) => SpeechUtteranceLike | null;
  storage?: StorageLike | null;
  voiceWaitTimeoutMs?: number;
}

/**
 * Safely reads persisted mute state from localStorage without throwing in
 * restricted iframes or private browsing modes.
 */
export function readMutedPreference(
  storage: StorageLike | null = getSafeLocalStorage()
): boolean {
  return safeStorageGet(storage, AUDIO_MUTED_STORAGE_KEY) === '1';
}

/**
 * Persists global mute toggle safely in localStorage.
 */
export function writeMutedPreference(
  muted: boolean,
  storage: StorageLike | null = getSafeLocalStorage()
): void {
  safeStorageSet(storage, AUDIO_MUTED_STORAGE_KEY, muted ? '1' : '0');
}

const AR_VOICE_PREFERENCE_WEIGHTS: ReadonlyArray<{
  pattern: RegExp;
  score: number;
}> = [
  // Highest priority: Modern Standard Arabic female neural / named voices
  { pattern: /\bzariyah\b/i, score: 90 },
  { pattern: /\bsalma\b/i, score: 82 },
  { pattern: /\bfatima\b|\bfatimah\b/i, score: 80 },
  { pattern: /\blaila\b|\bleila\b|\blayla\b/i, score: 78 },
  { pattern: /\bamina\b|\baminah\b/i, score: 76 },
  { pattern: /\bnoura\b|\bnora\b/i, score: 76 },
  { pattern: /\bhoda\b|\bhuda\b/i, score: 74 },
  {
    pattern:
      /\bmariam\b|\bmaryam\b|\brana\b|\breem\b|\bsana\b|\bamal\b|\bnadia\b|\bdalia\b|\bmona\b|\bzeinab\b/i,
    score: 68,
  },
  { pattern: /google\s*(?:العربية|arabic)/i, score: 66 },
  { pattern: /\bfemale\b|أنثى|سيدة/i, score: 60 },
  // Quality boosts for neural/online voices
  { pattern: /\bnatural\b/i, score: 58 },
  { pattern: /\bneural\b/i, score: 54 },
  { pattern: /\bonline\b/i, score: 22 },
  { pattern: /\bgoogle\b/i, score: 34 },
  // Deprioritize male Arabic voices so female voices always win when available,
  // while still allowing clean fallback if only male Arabic voices are installed
  {
    pattern:
      /\bhamed\b|\bmaged\b|\bmajed\b|\btariq\b|\btarik\b|\bshakir\b|\bbassel\b|\bfahed\b|\bnaayf\b|\bhamdan\b|\bomar\b|\bmale\b/i,
    score: -45,
  },
];

const EN_VOICE_PREFERENCE_WEIGHTS: ReadonlyArray<{
  pattern: RegExp;
  score: number;
}> = [
  { pattern: /\bnatural\b/i, score: 65 },
  { pattern: /\bneural\b/i, score: 60 },
  { pattern: /google us english/i, score: 58 },
  { pattern: /\baria\b/i, score: 54 },
  { pattern: /\bandrew\b/i, score: 52 },
  { pattern: /\bsamantha\b/i, score: 48 },
  { pattern: /\bgoogle\b/i, score: 42 },
  { pattern: /\bjenny\b|\bguy\b|\bava\b|\bdaniel\b/i, score: 36 },
];

/**
 * Pure neural-voice ranking selector for Arabic ('ar') and English ('en').
 * Strictly matches language prefix first. For Arabic, prioritizes clear,
 * eloquent Modern Standard Arabic female voices (Zariyah, Salma, Fatima,
 * Laila, Amina, Noura, Hoda, Google العربية, or any Arabic female neural/online
 * voice) across ar-SA, ar-EG, ar-AE, and ar before falling back to generic ar.
 */
export function pickBestSpeechVoice<T extends SpeechVoiceLike>(
  voices: readonly T[],
  lang: Language
): T | null {
  if (!voices || voices.length === 0) return null;

  const prefix = lang === 'ar' ? 'ar' : 'en';
  const matching = voices.filter((voice) => {
    const normalizedLang = (voice.lang || '').toLowerCase().replace('_', '-');
    return normalizedLang === prefix || normalizedLang.startsWith(`${prefix}-`);
  });

  if (matching.length === 0) return null;

  const weights =
    lang === 'ar' ? AR_VOICE_PREFERENCE_WEIGHTS : EN_VOICE_PREFERENCE_WEIGHTS;

  let bestVoice: T = matching[0];
  let bestScore = -Infinity;

  for (const voice of matching) {
    const name = voice.name || '';
    const normLang = (voice.lang || '').toLowerCase().replace('_', '-');
    let score = 0;

    for (const rule of weights) {
      if (rule.pattern.test(name)) {
        score += rule.score;
      }
    }

    if (lang === 'ar') {
      if (normLang === 'ar-sa') score += 28;
      else if (normLang === 'ar-eg') score += 22;
      else if (normLang === 'ar-ae') score += 20;
      else if (normLang === 'ar-jo' || normLang === 'ar-qa' || normLang === 'ar-kw')
        score += 16;
      else score += 10;
    } else {
      if (normLang === 'en-us') score += 28;
      else if (normLang === 'en-gb') score += 22;
      else if (normLang === 'en-au' || normLang === 'en-ca') score += 14;
      else score += 8;
    }

    // Penalize obviously robotic / novelty voices
    if (/espeak|compact|whisper|zarvox|trinoids|albert|bells|boing/i.test(name)) {
      score -= 80;
    }

    if (voice.default) {
      score += 2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

const ARABIC_SPEECH_REPLACEMENTS: ReadonlyArray<[RegExp, string]> = [
  // Strip UI arrows (turn directional transitions into a brief natural pause)
  [/\s*[←→↔➔➜➤]+\s*/g, '، '],
  [/[↑↓↕]/g, ' '],
  // Strip emojis, pictographs, variation selectors, and zero-width joiners
  [/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ''],
  // Compound pharmacopeial & chemical expressions (matched before single symbols)
  [/\bUSP\s*<\s*\d+\s*>/gi, ' دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيّ '],
  [/\bUSP\s*\d+\b/gi, ' دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيّ '],
  [/\bUSP\b/gi, ' دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيّ '],
  [/\bEP\s*[\d.]+/gi, ' دُسْتُورِ الأَدْوِيَةِ الأُورُوبِّيّ '],
  [/70\s*%\s*IPA\b/gi, ' كُحُولِ الأَيْزُوبْرُوبَانُول بِتَرْكِيزِ سَبْعِينَ بِالمِئَة '],
  [/3\s*%\s*H(?:₂|2)O(?:₂|2)(?![A-Za-z0-9₂₄])/gi, ' فَوْقِ أُوكْسِيدِ الهِيدْرُوجِين بِتَرْكِيزِ ثَلاثَةٍ بِالمِئَة '],
  [/\bH(?:₂|2)SO(?:₄|4)(?![A-Za-z0-9₂₄])/g, ' حِمْضِ الكِبْرِيتِيك '],
  [/\bH(?:₂|2)O(?:₂|2)(?![A-Za-z0-9₂₄])/g, ' فَوْقِ أُوكْسِيدِ الهِيدْرُوجِين '],
  [/\bLabCraft\b/gi, ' لَاب كْرَافْت '],
  [/\bELISA\b/gi, ' إِلَايْزَا '],
  [/\bHPLC\b/gi, ' إِتْش بِي إِل سِي '],
  [/\bPCR\b/gi, ' بِي سِي آر '],
  [/\bUV-?Vis\b/gi, ' الأَشِعَّةِ فَوْقَ البَنَفْسَجِيَّةِ وَالمَرْئِيَّة '],
  [/\bLAL\b/g, ' اللِّيسَات '],
  [/\bWFI\b/g, ' مِيَاهِ الحَقْن '],
  [/\bFTM\b/g, ' إِف تِي إِم '],
  [/\bTSB\b/g, ' تِي إِس بِي '],
  [/\bR2A\b/gi, ' آر تُو إِيه '],
  [/\bTMB\b/g, ' تِي إِم بِي '],
  [/\bHRP\b/g, ' إِتْش آر بِي '],
  [/\bIPA\b/g, ' كُحُولِ الأَيْزُوبْرُوبَانُول '],
  [/\bDNA\b/g, ' الحِمْضِ النَّوَوِيّ '],
  [/\bpH\b/g, ' الأُسِّ الهِيدْرُوجِينِيّ '],
  [/\bRPM\b/gi, ' دَوْرَة فِي الدَّقِيقَة '],
  // Inline measurement units & symbols (match both "100 mL" and "100mL")
  [/°\s*C(?![A-Za-z])/gi, ' دَرَجَة مِئَوِيَّة '],
  [/°/g, ' دَرَجَة '],
  [/%/g, ' بِالمِئَة '],
  [/(?<![A-Za-z])(?:µ|μ)L(?![A-Za-z])/gi, ' مَايْكْرُولِتْر '],
  [/(?<![A-Za-z])mL(?![A-Za-z])/g, ' مِلِّيلِتْر '],
  [/(?<![A-Za-z])(?:µ|μ)m(?![A-Za-z])/gi, ' مَايْكْرُومِتْر '],
  [/(?<![A-Za-z])nm(?![A-Za-z])/g, ' نَانُومِتْر '],
  [/(?<![A-Za-z])CFU(?![A-Za-z])/gi, ' وَحْدَة مُكَوِّنَة لِلمُسْتَعْمَرَة '],
  [/(?<![A-Za-z])mg(?![A-Za-z])/g, ' مِلِّيجْرَام '],
  // Clean visual separators that read awkwardly in speech synthesis
  [/\s*[|·•]\s*/g, '، '],
  [/[<>]/g, ' '],
];

/**
 * Normalizes any Arabic narration text right before Web Speech synthesis so
 * remaining scientific units, symbols, acronyms, arrows, or emojis are spoken
 * naturally as clean Arabic words with smooth punctuation pauses.
 */
export function normalizeArabicForSpeech(text: string): string {
  let out = text;
  for (const [pattern, replacement] of ARABIC_SPEECH_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/\s+([،.؛!؟)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/([،؛!؟])(?=[^\s،.؛!؟)])/g, '$1 ')
    .replace(/\.(?=[^\s،.؛!؟)\d])/g, '. ')
    .replace(/(?:،\s*){2,}/g, '، ')
    .replace(/^[،\s]+/, '')
    .trim();
}

function defaultCreateAudio(): HtmlAudioLike | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  try {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = 0.92;
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    el.setAttribute?.('playsinline', 'true');
    el.setAttribute?.('webkit-playsinline', 'true');
    return el as unknown as HtmlAudioLike;
  } catch {
    return null;
  }
}

function defaultGetSpeechSynthesis(): SpeechSynthesisLike | null {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    !window.speechSynthesis
  ) {
    return null;
  }
  return window.speechSynthesis as unknown as SpeechSynthesisLike;
}

function defaultCreateUtterance(text: string): SpeechUtteranceLike | null {
  if (
    typeof window === 'undefined' ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return null;
  }
  try {
    return new SpeechSynthesisUtterance(text) as unknown as SpeechUtteranceLike;
  } catch {
    return null;
  }
}

function isAutoplayBlockedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: string }).name;
  return name === 'NotAllowedError' || name === 'AbortError';
}

export interface VoiceNarratorEngine {
  narrate: (
    cueId: string,
    fallbackText: LocalizedText,
    lang: Language
  ) => Promise<NarrationMode>;
  narrateCue: (cueId: VoiceCueId, lang: Language) => Promise<NarrationMode>;
  stopNarration: () => void;
  replayLastNarration: (overrideLang?: Language) => Promise<NarrationMode>;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  getSnapshot: () => NarratorSnapshot;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Factory for the Hybrid MP3-First + Smart Web Speech Voiceover Engine.
 * Supports dependency injection for deterministic unit tests while exposing
 * a singleton instance (`voiceNarrator`) for runtime app use.
 */
export function createVoiceNarratorEngine(
  deps: VoiceNarratorDeps = {}
): VoiceNarratorEngine {
  const createAudio = deps.createAudio ?? defaultCreateAudio;
  const getSpeechSynthesis =
    deps.getSpeechSynthesis ?? defaultGetSpeechSynthesis;
  const createUtterance = deps.createUtterance ?? defaultCreateUtterance;
  const storage =
    deps.storage !== undefined ? deps.storage : getSafeLocalStorage();
  const voiceWaitTimeoutMs = deps.voiceWaitTimeoutMs ?? 350;

  let singletonAudio: HtmlAudioLike | null = null;
  const missingMp3Cache = new Set<string>();
  const listeners = new Set<() => void>();
  let sessionToken = 0;

  let snapshot: NarratorSnapshot = {
    speaking: false,
    activeCueId: null,
    activeLang: null,
    activeMode: null,
    lastCue: null,
    muted: readMutedPreference(storage),
  };

  function emit(patch: Partial<NarratorSnapshot>): void {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // Never allow subscriber errors to break narration lifecycle
      }
    });
  }

  function ensureAudioElement(): HtmlAudioLike | null {
    if (!singletonAudio) {
      singletonAudio = createAudio();
    }
    return singletonAudio;
  }

  function waitForVoices(synth: SpeechSynthesisLike): Promise<SpeechVoiceLike[]> {
    try {
      const immediate = synth.getVoices();
      if (immediate && immediate.length > 0) {
        return Promise.resolve(immediate);
      }
    } catch {
      return Promise.resolve([]);
    }

    const supportsEventListener = Boolean(
      synth.addEventListener && synth.removeEventListener
    );
    const supportsOnVoicesChanged = 'onvoiceschanged' in synth;

    if (!supportsEventListener && !supportsOnVoicesChanged) {
      return Promise.resolve([]);
    }

    return new Promise((resolve) => {
      let settled = false;
      const prevOnVoicesChanged = supportsOnVoicesChanged
        ? synth.onvoiceschanged
        : null;

      const finish = () => {
        if (settled) return;
        settled = true;
        try {
          if (supportsEventListener) {
            synth.removeEventListener?.('voiceschanged', onVoicesChanged);
          }
          if (supportsOnVoicesChanged && synth.onvoiceschanged === onVoicesChanged) {
            synth.onvoiceschanged = prevOnVoicesChanged ?? null;
          }
        } catch {
          // Ignore cleanup errors
        }
        try {
          resolve(synth.getVoices() || []);
        } catch {
          resolve([]);
        }
      };

      const onVoicesChanged = () => {
        clearTimeout(timer);
        if (typeof prevOnVoicesChanged === 'function') {
          try {
            prevOnVoicesChanged();
          } catch {
            // Ignore prior handler errors
          }
        }
        finish();
      };

      const timer = setTimeout(finish, voiceWaitTimeoutMs);
      try {
        if (supportsEventListener) {
          synth.addEventListener?.('voiceschanged', onVoicesChanged);
        } else if (supportsOnVoicesChanged) {
          synth.onvoiceschanged = onVoicesChanged;
        }
      } catch {
        clearTimeout(timer);
        finish();
      }
    });
  }

  function stopNarration(): void {
    sessionToken += 1;

    if (singletonAudio) {
      try {
        singletonAudio.onended = null;
        singletonAudio.onerror = null;
        singletonAudio.pause();
        singletonAudio.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
    }

    try {
      const synth = getSpeechSynthesis();
      synth?.cancel();
    } catch {
      // Ignore restricted speech environments
    }

    if (
      snapshot.speaking ||
      snapshot.activeCueId !== null ||
      snapshot.activeMode !== null
    ) {
      emit({
        speaking: false,
        activeCueId: null,
        activeLang: null,
        activeMode: null,
      });
    }
  }

  function tryPlayMp3(
    url: string,
    cueId: string,
    lang: Language,
    token: number
  ): Promise<'played' | 'fallback' | 'aborted'> {
    if (missingMp3Cache.has(url)) {
      return Promise.resolve('fallback');
    }

    const audio = ensureAudioElement();
    if (!audio) {
      return Promise.resolve('fallback');
    }

    return new Promise((resolve) => {
      let settled = false;
      const done = (result: 'played' | 'fallback' | 'aborted') => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      audio.volume = 0.92;
      audio.playsInline = true;
      audio.preload = 'auto';

      audio.onended = () => {
        if (token === sessionToken) {
          emit({
            speaking: false,
            activeCueId: null,
            activeLang: null,
            activeMode: null,
          });
        }
      };

      audio.onerror = () => {
        audio.onended = null;
        audio.onerror = null;
        missingMp3Cache.add(url);
        if (token !== sessionToken) {
          done('aborted');
          return;
        }
        done('fallback');
      };

      try {
        audio.src = url;
        audio.currentTime = 0;
        const playResult = audio.play();
        if (playResult && typeof playResult.then === 'function') {
          playResult
            .then(() => {
              if (token !== sessionToken) {
                try {
                  audio.pause();
                } catch {
                  // Ignore
                }
                done('aborted');
                return;
              }
              emit({
                speaking: true,
                activeCueId: cueId,
                activeLang: lang,
                activeMode: 'mp3',
              });
              done('played');
            })
            .catch((err) => {
              audio.onended = null;
              audio.onerror = null;
              if (token !== sessionToken) {
                done('aborted');
                return;
              }
              if (isAutoplayBlockedError(err)) {
                // Respect browser autoplay policy silently
                done('aborted');
                return;
              }
              missingMp3Cache.add(url);
              done('fallback');
            });
        } else {
          if (token !== sessionToken) {
            done('aborted');
            return;
          }
          emit({
            speaking: true,
            activeCueId: cueId,
            activeLang: lang,
            activeMode: 'mp3',
          });
          done('played');
        }
      } catch {
        missingMp3Cache.add(url);
        done('fallback');
      }
    });
  }

  async function speakWithWebSpeech(
    text: string,
    cueId: string,
    lang: Language,
    token: number
  ): Promise<NarrationMode> {
    const cleanText = text.trim();
    if (!cleanText || token !== sessionToken || snapshot.muted) {
      return null;
    }

    const synth = getSpeechSynthesis();
    if (!synth) return null;

    const voices = await waitForVoices(synth);
    if (token !== sessionToken || snapshot.muted) {
      return null;
    }

    const preparedText =
      lang === 'ar' ? normalizeArabicForSpeech(cleanText) : cleanText;
    if (!preparedText) return null;

    const utterance = createUtterance(preparedText);
    if (!utterance) return null;

    const selectedVoice = pickBestSpeechVoice(voices, lang);
    utterance.voice = selectedVoice;
    utterance.lang =
      lang === 'ar' ? 'ar-SA' : selectedVoice?.lang || 'en-US';
    utterance.rate = lang === 'ar' ? 0.94 : 0.96;
    utterance.pitch = lang === 'ar' ? 1.04 : 1.0;
    utterance.volume = 0.92;

    utterance.onstart = () => {
      if (token === sessionToken) {
        emit({
          speaking: true,
          activeCueId: cueId,
          activeLang: lang,
          activeMode: 'speech',
        });
      }
    };

    const clearIfCurrent = () => {
      if (token === sessionToken) {
        emit({
          speaking: false,
          activeCueId: null,
          activeLang: null,
          activeMode: null,
        });
      }
    };

    utterance.onend = clearIfCurrent;
    utterance.onerror = clearIfCurrent;

    try {
      synth.cancel();
      // Optimistically mark active so UI indicator reflects active narration cleanly
      emit({
        speaking: true,
        activeCueId: cueId,
        activeLang: lang,
        activeMode: 'speech',
      });
      synth.speak(utterance);
      return 'speech';
    } catch {
      clearIfCurrent();
      return null;
    }
  }

  async function narrate(
    cueId: string,
    fallbackText: LocalizedText,
    lang: Language
  ): Promise<NarrationMode> {
    stopNarration();
    const token = sessionToken;

    const scriptEntry = getVoiceScript(cueId);
    const resolvedText: LocalizedText = {
      ar: fallbackText.ar?.trim() || scriptEntry?.text.ar || '',
      en: fallbackText.en?.trim() || scriptEntry?.text.en || '',
    };

    // Always remember last cue so user can replay once unmuted or on demand
    emit({
      lastCue: {
        cueId,
        fallbackText: resolvedText,
        lang,
      },
    });

    if (snapshot.muted) {
      return null;
    }

    const mp3Url = getVoiceAudioUrl(cueId, lang);
    const mp3Outcome = await tryPlayMp3(mp3Url, cueId, lang, token);

    if (token !== sessionToken || snapshot.muted) {
      return null;
    }

    if (mp3Outcome === 'played') {
      return 'mp3';
    }

    if (mp3Outcome === 'aborted') {
      return null;
    }

    return speakWithWebSpeech(resolvedText[lang], cueId, lang, token);
  }

  function narrateCue(
    cueId: VoiceCueId,
    lang: Language
  ): Promise<NarrationMode> {
    const entry = getVoiceScript(cueId);
    if (!entry) return Promise.resolve(null);
    return narrate(entry.id, entry.text, lang);
  }

  function replayLastNarration(overrideLang?: Language): Promise<NarrationMode> {
    const last = snapshot.lastCue;
    if (!last || snapshot.muted) return Promise.resolve(null);
    return narrate(last.cueId, last.fallbackText, overrideLang ?? last.lang);
  }

  function setMuted(muted: boolean): void {
    writeMutedPreference(muted, storage);
    if (muted) {
      stopNarration();
    }
    if (snapshot.muted !== muted) {
      emit({ muted });
    }
  }

  function isMuted(): boolean {
    return snapshot.muted;
  }

  function getSnapshot(): NarratorSnapshot {
    return snapshot;
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    narrate,
    narrateCue,
    stopNarration,
    replayLastNarration,
    setMuted,
    isMuted,
    getSnapshot,
    subscribe,
  };
}

export const voiceNarrator = createVoiceNarratorEngine();

// Global lifecycle cleanup: silence voiceover immediately when tab hides/unloads
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      voiceNarrator.stopNarration();
    }
  });
}
if (typeof window !== 'undefined') {
  // Proactively warm up browser speechSynthesis voice list on load (desktop & mobile)
  try {
    if ('speechSynthesis' in window && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  } catch {
    // Ignore restricted speech environments
  }

  window.addEventListener('pagehide', () => {
    voiceNarrator.stopNarration();
  });
}

// Named convenience exports matching the requested API surface
export const narrate = voiceNarrator.narrate;
export const narrateCue = voiceNarrator.narrateCue;
export const stopNarration = voiceNarrator.stopNarration;
export const replayLastNarration = voiceNarrator.replayLastNarration;
export const setNarrationMuted = voiceNarrator.setMuted;
export const isNarrationMuted = voiceNarrator.isMuted;
export const getNarratorSnapshot = voiceNarrator.getSnapshot;
export const subscribeNarrator = voiceNarrator.subscribe;
