import { useState } from 'react';
import { VISEME_NAMES } from 'three-vrm-lip-sync';
import { DEFAULT_TUNING, type TuningSettings } from '../tuning';

interface TuningPanelProps {
  tuning: TuningSettings;
  onChange: (next: TuningSettings) => void;
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function Slider({ label, value, min, max, step, onChange }: SliderProps) {
  return (
    <label className="tuning__row">
      <span className="tuning__label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="tuning__value">{value.toFixed(2)}</span>
    </label>
  );
}

/** Collapsible panel for tuning lip sync parameters. */
export function TuningPanel({ tuning, onChange }: TuningPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`tuning ${open ? 'tuning--open' : ''}`}>
      <button type="button" className="tuning__toggle" onClick={() => setOpen(!open)}>
        {open ? '✕' : '⚙'}
      </button>
      {open && (
        <div className="tuning__panel">
          <Slider
            label="Gain"
            value={tuning.gain}
            min={0}
            max={3}
            step={0.05}
            onChange={(gain) => onChange({ ...tuning, gain })}
          />
          <Slider
            label="Smoothness"
            value={tuning.smoothness}
            min={0.01}
            max={0.2}
            step={0.005}
            onChange={(smoothness) => onChange({ ...tuning, smoothness })}
          />
          <Slider
            label="Silence level"
            value={tuning.minVolume}
            min={-4}
            max={-1.6}
            step={0.05}
            onChange={(minVolume) => onChange({ ...tuning, minVolume })}
          />
          <Slider
            label="Full open"
            value={tuning.maxVolume}
            min={-2.4}
            max={0}
            step={0.05}
            onChange={(maxVolume) => onChange({ ...tuning, maxVolume })}
          />
          <div className="tuning__group">Visemes</div>
          {VISEME_NAMES.map((name) => (
            <Slider
              key={name}
              label={name}
              value={tuning.visemeGain[name]}
              min={0}
              max={2}
              step={0.05}
              onChange={(value) =>
                onChange({ ...tuning, visemeGain: { ...tuning.visemeGain, [name]: value } })
              }
            />
          ))}
          <button type="button" className="tuning__reset" onClick={() => onChange(DEFAULT_TUNING)}>
            Reset
          </button>
        </div>
      )}
    </div>
  );
}
