import type { VisemeWeights } from 'three-vrm-lip-sync';
import { VisemeMeter } from './VisemeMeter';

export type PlaybackStatus = 'loading' | 'idle' | 'file' | 'mic';

interface ControlsProps {
  status: PlaybackStatus;
  error: string | null;
  onPlayFile: () => void;
  onStartMic: () => void;
  onStop: () => void;
  getWeights: () => VisemeWeights | null;
}

/** Control bar: play the sample file, use the microphone, stop + viseme meter. */
export function Controls({ status, error, onPlayFile, onStartMic, onStop, getWeights }: ControlsProps) {
  const busy = status === 'loading';
  const active = status === 'file' || status === 'mic';

  return (
    <div className="controls">
      <VisemeMeter getWeights={getWeights} />
      <div className="controls__buttons">
        <button
          type="button"
          className={`btn ${status === 'file' ? 'btn--active' : ''}`}
          disabled={busy}
          onClick={status === 'file' ? onStop : onPlayFile}
        >
          {status === 'file' ? '⏹ Stop' : '▶ voice.wav'}
        </button>
        <button
          type="button"
          className={`btn ${status === 'mic' ? 'btn--active' : ''}`}
          disabled={busy}
          onClick={status === 'mic' ? onStop : onStartMic}
        >
          {status === 'mic' ? '⏹ Mic off' : '🎤 Microphone'}
        </button>
      </div>
      <p className="controls__hint">
        {error ??
          (busy
            ? 'Loading the model…'
            : active
              ? status === 'file'
                ? 'Playing voice.wav'
                : 'Listening to the microphone'
              : 'Press a button — the model will speak')}
      </p>
    </div>
  );
}
