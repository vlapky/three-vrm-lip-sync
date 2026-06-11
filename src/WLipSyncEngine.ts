import { createWLipSyncNode, type Profile, type WLipSyncAudioNode } from 'wlipsync';
import defaultProfileJson from './profiles/default.json';
import { createEmptyWeights, type LipSyncEngine, type VisemeName, type VisemeWeights } from './types';

/** Default MFCC calibration profile (from the wlipsync repository, MIT). */
export const defaultProfile = defaultProfileJson as Profile;

/** Maps uLipSync profile phonemes to VRM visemes. */
const PHONEME_TO_VISEME: Record<string, VisemeName> = {
  A: 'aa',
  I: 'ih',
  U: 'ou',
  E: 'ee',
  O: 'oh',
};

export interface WLipSyncEngineOptions {
  /** Custom uLipSync calibration profile; defaults to the bundled one. */
  profile?: Profile;
  /** Mouth movement smoothing in seconds (lower — snappier). Defaults to wlipsync's value. */
  smoothness?: number;
  /** Multiplier applied to the resulting weights (mouth openness). Default 1. */
  gain?: number;
}

/**
 * LipSyncEngine implementation backed by wlipsync — a WASM + AudioWorklet port
 * of uLipSync (real-time, language-independent MFCC vowel classification).
 * Works equally well with audio files and live streams.
 */
export class WLipSyncEngine implements LipSyncEngine {
  readonly node: WLipSyncAudioNode;
  /** Multiplier applied to the resulting weights (mouth openness). */
  gain: number;

  private constructor(node: WLipSyncAudioNode, options: WLipSyncEngineOptions) {
    this.node = node;
    this.gain = options.gain ?? 1;
    if (options.smoothness !== undefined) {
      node.smoothness = options.smoothness;
    }
  }

  /** Requires a secure context (localhost or HTTPS) — uses an AudioWorklet. */
  static async create(audioContext: AudioContext, options: WLipSyncEngineOptions = {}): Promise<WLipSyncEngine> {
    const node = await createWLipSyncNode(audioContext, options.profile ?? defaultProfile);
    return new WLipSyncEngine(node, options);
  }

  /** Mouth movement smoothing in seconds (lower — snappier articulation). */
  get smoothness(): number {
    return this.node.smoothness;
  }

  set smoothness(value: number) {
    this.node.smoothness = value;
  }

  /** Silence threshold as log10 of linear volume (below it the mouth stays closed). */
  get minVolume(): number {
    return this.node.minVolume;
  }

  set minVolume(value: number) {
    this.node.minVolume = value;
  }

  /** Volume of a fully open mouth as log10 of linear volume. */
  get maxVolume(): number {
    return this.node.maxVolume;
  }

  set maxVolume(value: number) {
    this.node.maxVolume = value;
  }

  get input(): AudioNode {
    return this.node;
  }

  get volume(): number {
    return this.node.volume;
  }

  get weights(): VisemeWeights {
    const result = createEmptyWeights();
    for (const [phoneme, weight] of Object.entries(this.node.weights)) {
      const viseme = PHONEME_TO_VISEME[phoneme];
      if (viseme !== undefined) {
        result[viseme] = Math.min(1, weight * this.node.volume * this.gain);
      }
    }
    return result;
  }

  dispose(): void {
    this.node.disconnect();
  }
}
