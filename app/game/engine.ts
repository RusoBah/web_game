import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
export function engine(canvas: HTMLCanvasElement) {
  const gpu = new Engine(canvas, true);
  const resize = () => gpu.resize();
  window.addEventListener("resize", resize);
  function level(depth: number) {
    const scene = new Scene(gpu);
    scene.clearColor = new Color4(0.025, 0.034, 0.045, 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogColor = new Color3(0.085, 0.108, 0.13);
    scene.fogDensity = 0.045 + depth * 0.005;
    const camera = new FreeCamera("eyes", new Vector3(0, 1.58, 0), scene);
    camera.minZ = 0.045;
    camera.maxZ = 48;
    camera.fov = 1.16;
    return { scene, camera };
  }
  return {
    gpu,
    level,
    loop(tick: (seconds: number) => void) {
      gpu.runRenderLoop(() => tick(Math.min(0.06, gpu.getDeltaTime() / 1000)));
    },
    dispose() {
      window.removeEventListener("resize", resize);
      gpu.dispose();
    },
  };
}
