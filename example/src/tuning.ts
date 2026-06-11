import type { VisemeName } from 'three-vrm-lip-sync';

/** Lip sync settings adjustable on the fly. */
export interface TuningSettings {
  gain: number;
  smoothness: number;
  minVolume: number;
  maxVolume: number;
  visemeGain: Record<VisemeName, number>;
}

export const DEFAULT_TUNING: TuningSettings = {
  gain: 1.25,
  smoothness: 0.05,
  minVolume: -2.5,
  maxVolume: -1.5,
  visemeGain: { aa: 1, ih: 1, ou: 1, ee: 1, oh: 1 },
};
