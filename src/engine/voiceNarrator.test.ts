import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_MUTED_STORAGE_KEY,
  createVoiceNarratorEngine,
  normalizeArabicForSpeech,
  pickBestSpeechVoice,
  readMutedPreference,
  writeMutedPreference,
  type HtmlAudioLike,
  type SpeechSynthesisLike,
  type SpeechUtteranceLike,
  type SpeechVoiceLike,
} from '../utils/voiceNarrator';
import {
  ALL_VOICE_CUE_IDS,
  VOICE_SCRIPTS,
  exportVoiceScriptsManifest,
  getVoiceScript,
} from '../data/voiceScripts';
import { ALL_SPOTLIGHT_TOUR_IDS, SPOTLIGHT_TOURS } from '../data/spotlightTours';
import type { StorageLike } from './welcomeSplashState';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

function createMockSpeechEnv(voices: SpeechVoiceLike[], delayVoices = false) {
  let loadedVoices: SpeechVoiceLike[] = delayVoices ? [] : voices;
  const spoken: SpeechUtteranceLike[] = [];
  let cancelCount = 0;
  const listeners = new Set<() => void>();

  const synth: SpeechSynthesisLike = {
    getVoices: () => loadedVoices,
    speak: (utterance) => {
      spoken.push(utterance);
      utterance.onstart?.();
    },
    cancel: () => {
      cancelCount += 1;
    },
    addEventListener: (_type, cb) => {
      listeners.add(cb);
    },
    removeEventListener: (_type, cb) => {
      listeners.delete(cb);
    },
  };

  const createUtterance = (text: string): SpeechUtteranceLike => ({
    text,
    lang: '',
    rate: 1,
    pitch: 1,
    volume: 1,
    voice: null,
    onstart: null,
    onend: null,
    onerror: null,
  });

  const emitVoicesLoaded = () => {
    loadedVoices = voices;
    listeners.forEach((cb) => cb());
  };

  return {
    synth,
    createUtterance,
    spoken,
    getCancelCount: () => cancelCount,
    emitVoicesLoaded,
  };
}

test('pickBestSpeechVoice prioritizes Modern Standard Arabic female voices and falls back safely', () => {
  const voices: SpeechVoiceLike[] = [
    { name: 'eSpeak Arabic', lang: 'ar' },
    { name: 'Arabic Basic', lang: 'ar-EG' },
    { name: 'Microsoft Hamed Online (Natural) - Arabic (Saudi Arabia)', lang: 'ar-SA' },
    { name: 'Microsoft Zariyah Online (Natural) - Arabic (Saudi Arabia)', lang: 'ar-SA' },
    { name: 'Maged', lang: 'ar-SA' },
    { name: 'English Compact', lang: 'en-US' },
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
    { name: 'Samantha', lang: 'en-US' },
  ];

  const arBest = pickBestSpeechVoice(voices, 'ar');
  assert.ok(arBest);
  assert.match(arBest.name, /Zariyah.*Natural/i);

  // Named Arabic female voices (Salma, Fatima, Laila, Amina, Noura, Hoda, Google العربية) always beat male voices
  for (const femaleVoice of [
    { name: 'Microsoft Salma Online (Natural) - Arabic (Egypt)', lang: 'ar-EG' },
    { name: 'Microsoft Fatima Online (Natural) - Arabic (UAE)', lang: 'ar-AE' },
    { name: 'Laila', lang: 'ar-SA' },
    { name: 'Amina', lang: 'ar-MA' },
    { name: 'Noura', lang: 'ar-SA' },
    { name: 'Microsoft Hoda - Arabic (Egypt)', lang: 'ar-EG' },
    { name: 'Google العربية', lang: 'ar' },
  ]) {
    const picked = pickBestSpeechVoice(
      [
        { name: 'Microsoft Hamed Online (Natural) - Arabic (Saudi Arabia)', lang: 'ar-SA' },
        { name: 'Maged', lang: 'ar-SA' },
        femaleVoice,
      ],
      'ar'
    );
    assert.equal(picked?.name, femaleVoice.name);
  }

  const enBest = pickBestSpeechVoice(voices, 'en');
  assert.ok(enBest);
  assert.match(enBest.name, /Aria.*Natural/i);

  // Falls back safely to generic/available Arabic voice when no female voice is installed
  const fallbackAr = pickBestSpeechVoice(
    [
      { name: 'Arabic Generic', lang: 'ar-SA' },
      { name: 'Maged', lang: 'ar-SA' },
    ],
    'ar'
  );
  assert.ok(fallbackAr);
  assert.equal(fallbackAr.lang, 'ar-SA');

  const fallbackEn = pickBestSpeechVoice(
    [
      { name: 'English UK Generic', lang: 'en-GB' },
      { name: 'Google US English', lang: 'en-US' },
    ],
    'en'
  );
  assert.equal(fallbackEn?.name, 'Google US English');

  // Returns null cleanly when no matching language voice exists
  assert.equal(
    pickBestSpeechVoice([{ name: 'French Voice', lang: 'fr-FR' }], 'ar'),
    null
  );
});

test('Hybrid engine plays MP3 first at volume 0.92 with playsInline and falls back to Smart Web Speech when MP3 fails', async () => {
  const storage = createMemoryStorage();
  let audioPlaySuccess = true;
  const audioLog: string[] = [];

  const mockAudio: HtmlAudioLike = {
    src: '',
    volume: 1,
    currentTime: 0,
    playsInline: false,
    preload: 'none',
    onended: null,
    onerror: null,
    play() {
      audioLog.push(this.src);
      if (audioPlaySuccess) {
        return Promise.resolve();
      }
      return Promise.reject(new Error('404 Not Found'));
    },
    pause() {
      // no-op
    },
  };

  const speechEnv = createMockSpeechEnv([
    { name: 'Microsoft Zariyah Online (Natural)', lang: 'ar-SA' },
    { name: 'Microsoft Andrew Online (Natural)', lang: 'en-US' },
  ]);

  const engine = createVoiceNarratorEngine({
    createAudio: () => mockAudio,
    getSpeechSynthesis: () => speechEnv.synth,
    createUtterance: speechEnv.createUtterance,
    storage,
  });

  // 1. MP3-first path succeeds
  const mode1 = await engine.narrate(
    'welcome_intro',
    VOICE_SCRIPTS.welcome_intro.text,
    'ar'
  );
  assert.equal(mode1, 'mp3');
  assert.equal(mockAudio.src, '/audio/ar/welcome_intro.mp3');
  assert.equal(mockAudio.volume, 0.92);
  assert.equal(mockAudio.playsInline, true);
  assert.equal(engine.getSnapshot().speaking, true);
  assert.equal(engine.getSnapshot().activeMode, 'mp3');
  assert.equal(speechEnv.spoken.length, 0);

  // Audio ends -> speaking resets cleanly
  mockAudio.onended?.();
  assert.equal(engine.getSnapshot().speaking, false);

  // 2. Missing MP3 falls back cleanly to Smart Web Speech (rate 0.96, pitch 1.0)
  audioPlaySuccess = false;
  const mode2 = await engine.narrate(
    'sterility-filtration',
    VOICE_SCRIPTS['sterility-filtration'].text,
    'en'
  );
  assert.equal(mode2, 'speech');
  assert.equal(speechEnv.spoken.length, 1);
  assert.equal(speechEnv.spoken[0].rate, 0.96);
  assert.equal(speechEnv.spoken[0].pitch, 1.0);
  assert.equal(speechEnv.spoken[0].voice?.name, 'Microsoft Andrew Online (Natural)');
  assert.equal(engine.getSnapshot().activeMode, 'speech');
  assert.equal(engine.getSnapshot().speaking, true);

  // Stop narration cancels cleanly
  engine.stopNarration();
  assert.equal(engine.getSnapshot().speaking, false);
  assert.ok(speechEnv.getCancelCount() >= 2);
});

test('Voice engine respects persisted localStorage mute toggle and prevents overlapping cues', async () => {
  const storage = createMemoryStorage();
  writeMutedPreference(true, storage);
  assert.equal(readMutedPreference(storage), true);
  assert.equal(storage.getItem(AUDIO_MUTED_STORAGE_KEY), '1');

  const speechEnv = createMockSpeechEnv(
    [{ name: 'Google US English', lang: 'en-US' }],
    true
  );

  const engine = createVoiceNarratorEngine({
    createAudio: () => null,
    getSpeechSynthesis: () => speechEnv.synth,
    createUtterance: speechEnv.createUtterance,
    storage,
    voiceWaitTimeoutMs: 60,
  });

  // Starts muted from localStorage
  assert.equal(engine.isMuted(), true);
  const blocked = await engine.narrateCue('verdict_lal_pass', 'en');
  assert.equal(blocked, null);
  assert.equal(speechEnv.spoken.length, 0);
  // Last cue is still remembered for replay once unmuted
  assert.equal(engine.getSnapshot().lastCue?.cueId, 'verdict_lal_pass');

  // Unmute persists to localStorage and allows replay
  engine.setMuted(false);
  assert.equal(readMutedPreference(storage), false);

  const firstPromise = engine.replayLastNarration('en');
  // Immediately start a newer cue before voiceschanged resolves -> first must abort
  const secondPromise = engine.narrateCue('verdict_sterility_pass', 'en');
  speechEnv.emitVoicesLoaded();

  const [res1, res2] = await Promise.all([firstPromise, secondPromise]);
  assert.equal(res1, null);
  assert.equal(res2, 'speech');
  assert.equal(speechEnv.spoken.length, 1);
  assert.equal(speechEnv.spoken[0].text, VOICE_SCRIPTS.verdict_sterility_pass.text.en);

  // Muting mid-narration immediately halts speaking
  engine.setMuted(true);
  assert.equal(engine.getSnapshot().speaking, false);
});

test('VOICE_SCRIPTS covers every Spotlight Tour step, welcome, step-complete, and verdict cues in AR/EN and exports MP3 manifest', () => {
  assert.ok(ALL_VOICE_CUE_IDS.length >= 50);

  // Every Spotlight Tour step across all playable simulations must have a registered script
  for (const tourId of ALL_SPOTLIGHT_TOUR_IDS) {
    const tour = SPOTLIGHT_TOURS[tourId];
    for (const step of tour.steps) {
      const entry = getVoiceScript(step.id);
      assert.ok(
        entry,
        `Missing VOICE_SCRIPTS entry for spotlight step "${step.id}" in tour "${tourId}"`
      );
      assert.equal(entry.category, 'spotlight');
    }
  }

  // Every script has concise non-empty Modern Standard Arabic & Technical English
  for (const cueId of ALL_VOICE_CUE_IDS) {
    const entry = VOICE_SCRIPTS[cueId];
    assert.ok(entry.text.ar.trim().length >= 12, `Arabic script too short for ${cueId}`);
    assert.ok(entry.text.en.trim().length >= 12, `English script too short for ${cueId}`);
  }

  // Batch MP3 manifest points cleanly to /public/audio/{ar,en}/{cueId}.mp3
  const manifest = exportVoiceScriptsManifest();
  assert.equal(manifest.length, ALL_VOICE_CUE_IDS.length);
  const sterilityVerdict = manifest.find(
    (item) => item.cueId === 'verdict_sterility_pass'
  );
  assert.ok(sterilityVerdict);
  assert.equal(
    sterilityVerdict.audioPaths.ar,
    '/public/audio/ar/verdict_sterility_pass.mp3'
  );
  assert.equal(
    sterilityVerdict.audioPaths.en,
    '/public/audio/en/verdict_sterility_pass.mp3'
  );
});

test('normalizeArabicForSpeech expands units, formulas, and acronyms while stripping arrows and emojis, and Arabic speech uses ar-SA, rate 0.94, pitch 1.04', async () => {
  const raw =
    '🧪 عقّم بـ 70% IPA ← رشّح 100 mL عبر 0.45 µm ثم أضف 100µL عند 37 °C و 450 nm (≤ 10 CFU) وفق USP <71> و ELISA و HPLC و PCR و 3% H₂O₂ ✅ → ممتاز';
  const normalized = normalizeArabicForSpeech(raw);

  assert.ok(!/[°%µμ←→🧪✅<>]/.test(normalized), `Unexpected raw symbols in: ${normalized}`);
  assert.ok(!/\b(?:IPA|USP|ELISA|HPLC|PCR|mL|nm|CFU)\b/.test(normalized));
  assert.match(normalized, /كُحُولِ الأَيْزُوبْرُوبَانُول بِتَرْكِيزِ سَبْعِينَ بِالمِئَة/);
  assert.match(normalized, /مِلِّيلِتْر/);
  assert.match(normalized, /مَايْكْرُومِتْر/);
  assert.match(normalized, /مَايْكْرُولِتْر/);
  assert.match(normalized, /دَرَجَة مِئَوِيَّة/);
  assert.match(normalized, /نَانُومِتْر/);
  assert.match(normalized, /وَحْدَة مُكَوِّنَة لِلمُسْتَعْمَرَة/);
  assert.match(normalized, /دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيّ/);
  assert.match(normalized, /إِلَايْزَا/);
  assert.match(normalized, /إِتْش بِي إِل سِي/);
  assert.match(normalized, /بِي سِي آر/);
  assert.match(normalized, /فَوْقِ أُوكْسِيدِ الهِيدْرُوجِين بِتَرْكِيزِ ثَلاثَةٍ بِالمِئَة/);

  // Verify Arabic Web Speech path normalizes text, selects female voice, and uses ar-SA, rate 0.94, pitch 1.04
  const speechEnv = createMockSpeechEnv([
    { name: 'Microsoft Hamed Online (Natural)', lang: 'ar-SA' },
    { name: 'Microsoft Zariyah Online (Natural)', lang: 'ar-SA' },
  ]);
  const engine = createVoiceNarratorEngine({
    createAudio: () => null,
    getSpeechSynthesis: () => speechEnv.synth,
    createUtterance: speechEnv.createUtterance,
    storage: createMemoryStorage(),
  });

  const mode = await engine.narrate(
    'adhoc_ar_test',
    { ar: '🔬 حضن عند 37 °C ← 100 µL (95%)', en: 'Incubate at 37 C' },
    'ar'
  );
  assert.equal(mode, 'speech');
  assert.equal(speechEnv.spoken.length, 1);
  assert.equal(speechEnv.spoken[0].lang, 'ar-SA');
  assert.equal(speechEnv.spoken[0].rate, 0.94);
  assert.equal(speechEnv.spoken[0].pitch, 1.04);
  assert.equal(speechEnv.spoken[0].voice?.name, 'Microsoft Zariyah Online (Natural)');
  assert.ok(!/[🔬←°%µ]/.test(speechEnv.spoken[0].text));
  assert.match(speechEnv.spoken[0].text, /دَرَجَة مِئَوِيَّة/);
  assert.match(speechEnv.spoken[0].text, /مَايْكْرُولِتْر/);
  assert.match(speechEnv.spoken[0].text, /بِالمِئَة/);
});

test('Voice engine resolves delayed voices via onvoiceschanged property fallback when addEventListener is unavailable', async () => {
  let voices: SpeechVoiceLike[] = [];
  const spoken: SpeechUtteranceLike[] = [];

  const synth: SpeechSynthesisLike = {
    getVoices: () => voices,
    speak: (u) => {
      spoken.push(u);
      u.onstart?.();
    },
    cancel: () => {},
    onvoiceschanged: null,
  };

  const engine = createVoiceNarratorEngine({
    createAudio: () => null,
    getSpeechSynthesis: () => synth,
    createUtterance: (text) => ({
      text,
      lang: '',
      rate: 1,
      pitch: 1,
      volume: 1,
      voice: null,
      onstart: null,
      onend: null,
      onerror: null,
    }),
    storage: createMemoryStorage(),
    voiceWaitTimeoutMs: 200,
  });

  const promise = engine.narrateCue('goal_tests', 'ar');
  setTimeout(() => {
    voices = [{ name: 'Microsoft Salma Online (Natural)', lang: 'ar-EG' }];
    synth.onvoiceschanged?.();
  }, 15);

  const mode = await promise;
  assert.equal(mode, 'speech');
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].voice?.name, 'Microsoft Salma Online (Natural)');
  assert.equal(spoken[0].lang, 'ar-SA');
  assert.equal(spoken[0].rate, 0.94);
  assert.equal(spoken[0].pitch, 1.04);
});

test('All Arabic VOICE_SCRIPTS are fully diacritized, include exact goal_tests phrasing, and are free of raw symbols, Latin letters, digits, arrows, or emojis', () => {
  assert.equal(
    VOICE_SCRIPTS.goal_tests.text.ar,
    'اِخْتَرِ اِخْتِبَارًا مَخْبَرِيًّا مِنَ الْمَكْتَبَةِ، لِتَبْدَأَ التَّطْبِيقَ الْعَمَلِيَّ خُطْوَةً بِخُطْوَةٍ.'
  );

  const tashkeelRegex = /[\u064B-\u0652]/g;
  const forbiddenInSpokenArabic =
    /[A-Za-z0-9٠-٩°%µμ←→↔<>]|[\p{Extended_Pictographic}]/u;

  for (const cueId of ALL_VOICE_CUE_IDS) {
    const ar = VOICE_SCRIPTS[cueId].text.ar;
    const diacriticCount = (ar.match(tashkeelRegex) || []).length;
    assert.ok(
      diacriticCount >= 18,
      `Arabic script "${cueId}" should be richly diacritized (found ${diacriticCount} marks): ${ar}`
    );
    assert.equal(
      forbiddenInSpokenArabic.test(ar),
      false,
      `Arabic script "${cueId}" contains raw symbol/acronym/digit/emoji: ${ar}`
    );
  }
});

