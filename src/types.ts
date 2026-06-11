/**
 * VRM expression preset names for visemes.
 * https://github.com/vrm-c/vrm-specification — aa/ih/ou/ee/oh
 */
export const VISEME_NAMES = ['aa', 'ih', 'ou', 'ee', 'oh'] as const;

export type VisemeName = (typeof VISEME_NAMES)[number];

/** Per-frame viseme weights, 0..1. */
export type VisemeWeights = Record<VisemeName, number>;

/**
 * Audio analysis engine: audio in, viseme weights out.
 * Connect any audio source to `input` through the standard Web Audio graph
 * and read the current weights in your render loop.
 */
export interface LipSyncEngine {
  /** Audio node that sources (file, microphone, stream) connect to. */
  readonly input: AudioNode;
  /** Viseme weights for the current frame (volume already applied). */
  readonly weights: VisemeWeights;
  /** Current normalized loudness, 0..1. */
  readonly volume: number;
  /** Releases engine resources. */
  dispose(): void;
}

/**
 * Unified audio source for lip sync.
 * Wraps AudioBufferSourceNode / MediaStreamAudioSourceNode / MediaElementAudioSourceNode.
 */
export interface LipSyncSource {
  /** Output node of the source — connect it to the engine and/or destination. */
  readonly node: AudioNode;
  /** Starts playback (no-op for live streams). */
  start(): void;
  /** Stops playback/capture and releases resources. */
  stop(): void;
  /** Resolves when the source has finished or has been stopped. */
  readonly ended: Promise<void>;
}

export function createEmptyWeights(): VisemeWeights {
  return { aa: 0, ih: 0, ou: 0, ee: 0, oh: 0 };
}
