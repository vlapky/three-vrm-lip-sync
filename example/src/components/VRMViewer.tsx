import { useEffect, useRef } from 'react';
import type { VRM } from '@pixiv/three-vrm';
import { VRMScene } from '../scene/VRMScene';

interface VRMViewerProps {
  modelUrl: string;
  onReady: (scene: VRMScene, vrm: VRM) => void;
  onError: (error: unknown) => void;
}

/** Canvas + VRMScene lifecycle (create/dispose, StrictMode-safe). */
export function VRMViewer({ modelUrl, onReady, onError }: VRMViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new VRMScene(canvas);
    let cancelled = false;
    scene
      .load(modelUrl)
      .then((vrm) => {
        if (!cancelled) onReadyRef.current(scene, vrm);
      })
      .catch((error: unknown) => {
        if (!cancelled) onErrorRef.current(error);
      });

    return () => {
      cancelled = true;
      scene.dispose();
    };
  }, [modelUrl]);

  return <canvas ref={canvasRef} className="vrm-canvas" />;
}
