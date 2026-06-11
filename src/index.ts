/**
 * three-vrm-lip-sync — ready-to-use lip sync for VRM avatars.
 *
 * Feed an audio file or a live audio stream, get real-time mouth animation
 * on top of @pixiv/three-vrm without interfering with other animations.
 *
 * High-level entry point: {@link VRMLipSync}.
 * Lower-level building blocks (engine, sources) are exported for advanced use.
 */
export { VRMLipSync } from './VRMLipSync';
export type { VRMLipSyncOptions } from './VRMLipSync';
export { WLipSyncEngine, defaultProfile } from './WLipSyncEngine';
export type { WLipSyncEngineOptions } from './WLipSyncEngine';
export {
  createBufferSource,
  createMediaElementSource,
  createMicrophoneSource,
  createStreamSource,
  createUrlSource,
} from './sources';
export type { UrlSourceOptions } from './sources';
export { VISEME_NAMES, createEmptyWeights } from './types';
export type { LipSyncEngine, LipSyncSource, VisemeName, VisemeWeights } from './types';
