import { Vector2, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { art, type QualitySettings } from '../config/art';

export function createLightPipeline(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const floatTarget = renderer.extensions.has('EXT_color_buffer_float')
    || renderer.extensions.has('EXT_color_buffer_half_float');
  const composer = floatTarget ? new EffectComposer(renderer) : undefined;
  const bloom = composer && new UnrealBloomPass(new Vector2(1, 1), art.bloom.strength, art.bloom.radius,
    art.bloom.threshold);
  const output = composer && new OutputPass();
  if (composer && bloom && output) {
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(output);
  }

  return {
    resize(width: number, height: number, ratio: number, settings: QualitySettings) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      if (composer && bloom) {
        bloom.enabled = settings.bloom > 0;
        bloom.strength = art.bloom.strength * settings.bloom;
        composer.setPixelRatio(ratio);
        composer.setSize(width, height);
      }
    },
    render(delta: number) {
      if (composer) composer.render(delta);
      else renderer.render(scene, camera);
    },
    dispose() {
      output?.dispose();
      bloom?.dispose();
      composer?.dispose();
    },
  };
}
