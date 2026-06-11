import type { LipSyncSource } from './types';

export interface UrlSourceOptions {
  loop?: boolean;
}

/**
 * Source from an audio file URL: fetch + decodeAudioData → AudioBufferSourceNode.
 * More reliable than <audio> + MediaElementSource (especially on iOS Safari).
 */
export async function createUrlSource(
  audioContext: AudioContext,
  url: string,
  options: UrlSourceOptions = {},
): Promise<LipSyncSource> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load audio "${url}": HTTP ${response.status}`);
  }
  const buffer = await audioContext.decodeAudioData(await response.arrayBuffer());
  return createBufferSource(audioContext, buffer, options);
}

/** Source from an already decoded AudioBuffer. */
export function createBufferSource(
  audioContext: AudioContext,
  buffer: AudioBuffer,
  options: UrlSourceOptions = {},
): LipSyncSource {
  const node = audioContext.createBufferSource();
  node.buffer = buffer;
  node.loop = options.loop ?? false;

  let resolveEnded: () => void;
  const ended = new Promise<void>((resolve) => {
    resolveEnded = resolve;
  });
  node.addEventListener('ended', () => resolveEnded());

  let stopped = false;
  return {
    node,
    ended,
    start: () => node.start(),
    stop: () => {
      if (stopped) return;
      stopped = true;
      try {
        node.stop();
      } catch {
        // the source may not have been started yet — that's fine
      }
      node.disconnect();
      resolveEnded();
    },
  };
}

/**
 * Source from a live stream (microphone, WebRTC, etc.).
 * Pass `stopTracks: true` when the stream was obtained solely for lip sync.
 */
export function createStreamSource(
  audioContext: AudioContext,
  stream: MediaStream,
  { stopTracks = false }: { stopTracks?: boolean } = {},
): LipSyncSource {
  const node = audioContext.createMediaStreamSource(stream);

  let resolveEnded: () => void;
  const ended = new Promise<void>((resolve) => {
    resolveEnded = resolve;
  });

  let stopped = false;
  return {
    node,
    ended,
    start: () => {},
    stop: () => {
      if (stopped) return;
      stopped = true;
      node.disconnect();
      if (stopTracks) {
        for (const track of stream.getTracks()) track.stop();
      }
      resolveEnded();
    },
  };
}

/**
 * Microphone source. Echo cancellation and noise suppression are disabled —
 * they distort the spectrum and hurt phoneme recognition.
 */
export async function createMicrophoneSource(audioContext: AudioContext): Promise<LipSyncSource> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: true,
    },
  });
  return createStreamSource(audioContext, stream, { stopTracks: true });
}

/** Source from an existing <audio>/<video> element. */
export function createMediaElementSource(
  audioContext: AudioContext,
  element: HTMLMediaElement,
): LipSyncSource {
  const node = audioContext.createMediaElementSource(element);

  let resolveEnded: () => void;
  const ended = new Promise<void>((resolve) => {
    resolveEnded = resolve;
  });
  element.addEventListener('ended', () => resolveEnded());

  let stopped = false;
  return {
    node,
    ended,
    start: () => void element.play(),
    stop: () => {
      if (stopped) return;
      stopped = true;
      element.pause();
      node.disconnect();
      resolveEnded();
    },
  };
}
