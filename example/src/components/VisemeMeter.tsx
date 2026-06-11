import { useEffect, useRef } from 'react';
import { VISEME_NAMES, type VisemeWeights } from 'three-vrm-lip-sync';

interface VisemeMeterProps {
  /** Returns the current weights, or null until the engine is created. */
  getWeights: () => VisemeWeights | null;
}

/** Bars showing the current viseme weights. Updates via rAF, bypassing React renders. */
export function VisemeMeter({ getWeights }: VisemeMeterProps) {
  const barsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const getWeightsRef = useRef(getWeights);

  useEffect(() => {
    getWeightsRef.current = getWeights;
  });

  useEffect(() => {
    let raf = 0;
    const update = () => {
      const weights = getWeightsRef.current();
      for (const name of VISEME_NAMES) {
        const bar = barsRef.current.get(name);
        if (bar) bar.style.transform = `scaleY(${weights ? Math.max(0.04, weights[name]) : 0.04})`;
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="viseme-meter" aria-hidden="true">
      {VISEME_NAMES.map((name) => (
        <div key={name} className="viseme-meter__col">
          <div className="viseme-meter__track">
            <div
              className="viseme-meter__bar"
              ref={(el) => {
                if (el) barsRef.current.set(name, el);
                else barsRef.current.delete(name);
              }}
            />
          </div>
          <span className="viseme-meter__label">{name}</span>
        </div>
      ))}
    </div>
  );
}
