import type { VRM } from '@pixiv/three-vrm';
import { WLipSyncEngine, type WLipSyncEngineOptions } from './WLipSyncEngine';
import {
  createBufferSource,
  createMediaElementSource,
  createMicrophoneSource,
  createStreamSource,
  createUrlSource,
  type UrlSourceOptions,
} from './sources';
import { VISEME_NAMES, type LipSyncSource, type VisemeName, type VisemeWeights } from './types';

export interface VRMLipSyncOptions extends WLipSyncEngineOptions {
  /** Existing AudioContext to use; a new one is created by default. */
  audioContext?: AudioContext;
  /** Per-viseme multipliers to tune mouth shapes for a specific model. */
  visemeGain?: Partial<VisemeWeights>;
  /**
   * When true (default), the driver stops writing viseme expressions once the
   * voice goes silent, releasing the mouth back to your other animations
   * (AnimationMixer clips, VRMA, expression presets, etc.).
   */
  autoRelease?: boolean;
}

/** Weights below this are considered silence for auto-release purposes. */
const SILENCE_EPSILON = 0.001;

/**
 * Ready-to-use lip sync for a VRM avatar: feed it an audio file or a live
 * audio stream and call `update()` once per frame — it drives the model's
 * viseme expressions (aa/ih/ou/ee/oh) through @pixiv/three-vrm.
 *
 * It only ever writes the five viseme expressions, and with `autoRelease`
 * (default) it stops writing them while silent, so it composes cleanly with
 * any other animation running on the same model:
 *
 * ```ts
 * const lipSync = await VRMLipSync.create(vrm); // after a user gesture
 * await lipSync.playUrl('/voice.wav');
 *
 * // render loop:
 * mixer.update(delta);   // your animations
 * lipSync.update();      // viseme weights only
 * vrm.update(delta);     // three-vrm applies everything
 * ```
 */
export class VRMLipSync {
  readonly vrm: VRM;
  readonly engine: WLipSyncEngine;
  readonly audioContext: AudioContext;
  /** Per-viseme multipliers to tune mouth shapes for a specific model. */
  visemeGain: VisemeWeights = { aa: 1, ih: 1, ou: 1, ee: 1, oh: 1 };
  /** Release the mouth to other animations while silent. */
  autoRelease: boolean;

  /** Visemes the model actually has. */
  private readonly available: VisemeName[];
  private source: LipSyncSource | null = null;
  private wasSpeaking = false;

  private constructor(vrm: VRM, engine: WLipSyncEngine, audioContext: AudioContext, options: VRMLipSyncOptions) {
    this.vrm = vrm;
    this.engine = engine;
    this.audioContext = audioContext;
    this.autoRelease = options.autoRelease ?? true;
    Object.assign(this.visemeGain, options.visemeGain);
    this.available = VISEME_NAMES.filter(
      (name) => vrm.expressionManager?.getExpression(name) != null,
    );
  }

  /**
   * Creates the audio analysis pipeline for a model.
   * Call from (or after) a user gesture — autoplay policies on iOS/Android
   * require the AudioContext to be created or resumed in a tap handler.
   */
  static async create(vrm: VRM, options: VRMLipSyncOptions = {}): Promise<VRMLipSync> {
    const audioContext = options.audioContext ?? new AudioContext();
    const engine = await WLipSyncEngine.create(audioContext, options);
    return new VRMLipSync(vrm, engine, audioContext, options);
  }

  /** Currently playing/capturing source, if any. */
  get currentSource(): LipSyncSource | null {
    return this.source;
  }

  /** Plays an audio file by URL (audible) and lip-syncs to it. */
  async playUrl(url: string, options?: UrlSourceOptions): Promise<LipSyncSource> {
    const source = await createUrlSource(this.audioContext, url, options);
    return this.play(source);
  }

  /** Plays a decoded AudioBuffer (audible) and lip-syncs to it. */
  async playBuffer(buffer: AudioBuffer, options?: UrlSourceOptions): Promise<LipSyncSource> {
    return this.play(createBufferSource(this.audioContext, buffer, options));
  }

  /** Lip-syncs to an <audio>/<video> element and starts its playback. */
  async playMediaElement(element: HTMLMediaElement): Promise<LipSyncSource> {
    return this.attach(createMediaElementSource(this.audioContext, element), { audible: false });
  }

  /** Captures the microphone and lip-syncs to it (analysis only, no audible output). */
  async useMicrophone(): Promise<LipSyncSource> {
    const source = await createMicrophoneSource(this.audioContext);
    return this.attach(source, { audible: false });
  }

  /** Lip-syncs to any MediaStream, e.g. a WebRTC track (analysis only, no audible output). */
  async useStream(stream: MediaStream): Promise<LipSyncSource> {
    return this.attach(createStreamSource(this.audioContext, stream), { audible: false });
  }

  /** Attaches a custom LipSyncSource. `audible: true` also routes it to the speakers. */
  async attach(source: LipSyncSource, { audible = false } = {}): Promise<LipSyncSource> {
    this.stop();
    await this.audioContext.resume();
    source.node.connect(this.engine.input);
    if (audible) {
      source.node.connect(this.audioContext.destination);
    }
    this.source = source;
    void source.ended.then(() => {
      if (this.source === source) this.source = null;
    });
    source.start();
    return source;
  }

  private play(source: LipSyncSource): Promise<LipSyncSource> {
    return this.attach(source, { audible: true });
  }

  /** Stops the current source (the mouth eases shut via engine smoothing). */
  stop(): void {
    this.source?.stop();
    this.source = null;
  }

  /**
   * Writes the current viseme weights into the model's expressions.
   * Call once per frame, after your animation updates and before `vrm.update(delta)`.
   */
  update(): void {
    const manager = this.vrm.expressionManager;
    if (!manager) return;

    const weights = this.engine.weights;
    let total = 0;
    for (const name of this.available) {
      total += weights[name];
    }

    const speaking = total > SILENCE_EPSILON;
    // With autoRelease, skip writing while silent so other animations keep
    // control of the mouth; write zeros once on the speaking → silent edge.
    if (!speaking && this.autoRelease && !this.wasSpeaking) return;
    this.wasSpeaking = speaking;

    for (const name of this.available) {
      manager.setValue(name, Math.min(1, weights[name] * this.visemeGain[name]));
    }
  }

  /** Resets all viseme expressions to 0. */
  reset(): void {
    const manager = this.vrm.expressionManager;
    if (!manager) return;
    for (const name of this.available) {
      manager.setValue(name, 0);
    }
  }

  /** Stops the source and releases audio resources (does not close a provided AudioContext). */
  dispose(): void {
    this.stop();
    this.reset();
    this.engine.dispose();
  }
}
