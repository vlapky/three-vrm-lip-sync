import { useCallback, useRef, useState } from 'react';
import type { VRM } from '@pixiv/three-vrm';
import { VRMLipSync } from 'three-vrm-lip-sync';
import type { VRMScene } from './scene/VRMScene';
import { VRMViewer } from './components/VRMViewer';
import { Controls, type PlaybackStatus } from './components/Controls';
import { TuningPanel } from './components/TuningPanel';
import { DEFAULT_TUNING, type TuningSettings } from './tuning';

const MODEL_URL = `${import.meta.env.BASE_URL}model.vrm`;
const VOICE_URL = `${import.meta.env.BASE_URL}voice.wav`;

function applyTuning(lipSync: VRMLipSync, tuning: TuningSettings): void {
  lipSync.engine.gain = tuning.gain;
  lipSync.engine.smoothness = tuning.smoothness;
  lipSync.engine.minVolume = tuning.minVolume;
  lipSync.engine.maxVolume = tuning.maxVolume;
  lipSync.visemeGain = { ...tuning.visemeGain };
}

function App() {
  const [status, setStatus] = useState<PlaybackStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [tuning, setTuning] = useState<TuningSettings>(DEFAULT_TUNING);

  const sceneRef = useRef<VRMScene | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const lipSyncRef = useRef<VRMLipSync | null>(null);
  const tuningRef = useRef(tuning);

  const handleTuningChange = useCallback((next: TuningSettings) => {
    tuningRef.current = next;
    setTuning(next);
    if (lipSyncRef.current) applyTuning(lipSyncRef.current, next);
  }, []);

  const handleReady = useCallback((scene: VRMScene, vrm: VRM) => {
    sceneRef.current = scene;
    vrmRef.current = vrm;
    setStatus('idle');
  }, []);

  const handleSceneError = useCallback((err: unknown) => {
    setError(`Failed to load the model: ${err instanceof Error ? err.message : String(err)}`);
  }, []);

  /**
   * The audio pipeline is created lazily on the first tap: autoplay policies
   * on iOS/Android require the AudioContext to start from a gesture handler.
   */
  const ensureLipSync = useCallback(async (): Promise<VRMLipSync> => {
    const vrm = vrmRef.current;
    const scene = sceneRef.current;
    if (!vrm || !scene) throw new Error('The model is not loaded yet');

    if (!lipSyncRef.current) {
      const lipSync = await VRMLipSync.create(vrm);
      scene.onFrame = () => lipSync.update();
      lipSyncRef.current = lipSync;
      applyTuning(lipSync, tuningRef.current);
      if (import.meta.env.DEV) {
        Object.assign(window, { __lipsync: lipSync });
      }
    }
    return lipSyncRef.current;
  }, []);

  const stop = useCallback(() => {
    lipSyncRef.current?.stop();
    setStatus('idle');
  }, []);

  const playFile = useCallback(async () => {
    try {
      setError(null);
      const lipSync = await ensureLipSync();
      const source = await lipSync.playUrl(VOICE_URL);
      setStatus('file');
      void source.ended.then(() => {
        // Reset the status only if nothing else has started meanwhile.
        if (lipSync.currentSource === null) setStatus('idle');
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus('idle');
    }
  }, [ensureLipSync]);

  const startMic = useCallback(async () => {
    try {
      setError(null);
      const lipSync = await ensureLipSync();
      await lipSync.useMicrophone();
      setStatus('mic');
    } catch (err) {
      const denied = err instanceof DOMException && err.name === 'NotAllowedError';
      setError(denied ? 'Microphone access denied' : err instanceof Error ? err.message : String(err));
      setStatus('idle');
    }
  }, [ensureLipSync]);

  return (
    <div className="app">
      <div className="viewer">
        <VRMViewer modelUrl={MODEL_URL} onReady={handleReady} onError={handleSceneError} />
        <TuningPanel tuning={tuning} onChange={handleTuningChange} />
      </div>
      <Controls
        status={status}
        error={error}
        onPlayFile={() => void playFile()}
        onStartMic={() => void startMic()}
        onStop={stop}
        getWeights={() => lipSyncRef.current?.engine.weights ?? null}
      />
    </div>
  );
}

export default App;
