/**
 * Compatibility facade delegating to the single shared `labAudio` Web Audio singleton.
 * Ensures the entire application allocates at most one AudioContext with unified mute
 * and mobile/Android background suspension handling.
 */
import { labAudio } from './audio';

export const soundEngine = labAudio;

export const playFlameIgnite = () => labAudio.playFlameIgnite();
export const playGlassClink = () => labAudio.playGlassClink();
export const playLiquidPour = () => labAudio.playLiquidPour();
export const playBeep = (freq?: number, durationSec?: number) =>
  labAudio.playBeep(freq, durationSec);
export const playSuccess = () => labAudio.playSuccess();
export const playError = () => labAudio.playError();
