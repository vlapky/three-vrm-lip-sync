import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';

/**
 * Three.js scene with a VRM model: renderer, lights, face-framing camera,
 * auto-blink and an onFrame hook for lip sync. No React here.
 */
export class VRMScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly timer = new THREE.Timer();
  private readonly resizeObserver: ResizeObserver;
  private vrm: VRM | null = null;
  private blinkTime = 0;
  private nextBlinkAt = 2;
  private disposed = false;
  private readonly canvas: HTMLCanvasElement;

  /** Called every frame before vrm.update(); lip sync hooks in here. */
  onFrame: ((delta: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);

    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(1, 2, 3);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xbfd4ff, 0.6);
    fill.position.set(-2, 1, 1);
    this.scene.add(fill);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement ?? canvas);
    this.resize();

    this.renderer.setAnimationLoop(() => this.tick());
  }

  async load(url: string): Promise<VRM> {
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    const gltf = await loader.loadAsync(url);
    if (this.disposed) {
      throw new Error('Scene was disposed while the model was loading');
    }

    const vrm = gltf.userData.vrm as VRM;
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.combineSkeletons(vrm.scene);
    VRMUtils.rotateVRM0(vrm); // after this every model faces +Z

    this.vrm = vrm;
    this.scene.add(vrm.scene);
    this.relaxArms(vrm);
    this.frameFace(vrm);
    return vrm;
  }

  /** Lowers the arms out of the T-pose. */
  private relaxArms(vrm: VRM): void {
    const left = vrm.humanoid?.getNormalizedBoneNode('leftUpperArm');
    const right = vrm.humanoid?.getNormalizedBoneNode('rightUpperArm');
    if (left) left.rotation.z = -1.2;
    if (right) right.rotation.z = 1.2;
  }

  /** Positions the camera to frame the head and shoulders. */
  private frameFace(vrm: VRM): void {
    const head = vrm.humanoid?.getNormalizedBoneNode('head');
    const headY = head ? head.getWorldPosition(new THREE.Vector3()).y : 1.4;
    const faceY = headY + 0.06;
    this.camera.position.set(0, faceY, 0.8);
    this.camera.lookAt(0, faceY, 0);
  }

  private tick(): void {
    this.timer.update();
    const delta = this.timer.getDelta();
    this.onFrame?.(delta);
    if (this.vrm) {
      this.updateBlink(delta);
      this.vrm.update(delta);
    }
    this.renderer.render(this.scene, this.camera);
  }

  private updateBlink(delta: number): void {
    const manager = this.vrm?.expressionManager;
    if (!manager || manager.getExpression('blink') == null) return;

    this.blinkTime += delta;
    const sinceBlink = this.blinkTime - this.nextBlinkAt;
    const BLINK_DURATION = 0.18;
    if (sinceBlink >= 0 && sinceBlink < BLINK_DURATION) {
      manager.setValue('blink', Math.sin((sinceBlink / BLINK_DURATION) * Math.PI));
    } else if (sinceBlink >= BLINK_DURATION) {
      manager.setValue('blink', 0);
      this.nextBlinkAt = this.blinkTime + 1.5 + Math.random() * 4;
    }
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const width = parent?.clientWidth ?? window.innerWidth;
    const height = parent?.clientHeight ?? window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.renderer.setAnimationLoop(null);
    if (this.vrm) {
      this.scene.remove(this.vrm.scene);
      VRMUtils.deepDispose(this.vrm.scene);
      this.vrm = null;
    }
    this.renderer.dispose();
  }
}
