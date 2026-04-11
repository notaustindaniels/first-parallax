/**
 * Verification for OBJ-070 Tests 9 and 13.
 * Runs loadManifest() against the SKILL.md JSON examples.
 */

import { describe, it, expect } from 'vitest';
import { createRegistry } from '../src/manifest/schema.js';
import { loadManifest } from '../src/manifest/loader.js';
import { stageGeometry } from '../src/scenes/geometries/stage.js';
import { slowPushForward, slowPullBack } from '../src/camera/presets/push_pull.js';
import { gentleFloat } from '../src/camera/presets/gentle_float.js';
import type { ManifestRegistry } from '../src/manifest/schema.js';

function registerStageGeometry(registry: ManifestRegistry): void {
  const slots: Record<string, { required: boolean; description: string }> = {};
  for (const [name, slot] of Object.entries(stageGeometry.slots)) {
    slots[name] = { required: slot.required, description: slot.description };
  }
  registry.registerGeometry({
    name: stageGeometry.name,
    slots,
    compatibleCameras: [...stageGeometry.compatible_cameras],
    defaultCamera: stageGeometry.default_camera,
  });
}

function registerCamera(
  registry: ManifestRegistry,
  preset: { name: string; compatibleGeometries: readonly string[] },
  supportsFov = false,
): void {
  registry.registerCamera({
    name: preset.name,
    compatibleGeometries: [...preset.compatibleGeometries],
    supportsFovAnimation: supportsFov,
  });
}

describe('OBJ-070 SKILL.md Example Validation', () => {

  // ============================================================
  // TEST 9: Quick-Start Example Validation
  // ============================================================
  it('Test 9: Quick-start example passes loadManifest with zero errors', () => {
    const quickStartJson = {
      "version": "3.0",
      "composition": { "width": 1920, "height": 1080, "fps": 30 },
      "scenes": [
        {
          "id": "scene_001",
          "duration": 8.0,
          "start_time": 0,
          "geometry": "stage",
          "camera": "slow_push_forward",
          "planes": {
            "backdrop": { "src": "./images/scene_001_backdrop.png" },
            "floor": { "src": "./images/scene_001_floor.png" },
            "subject": { "src": "./images/scene_001_subject.png" }
          }
        }
      ]
    };

    const registry = createRegistry();
    registerStageGeometry(registry);
    registerCamera(registry, slowPushForward);

    const result = loadManifest(quickStartJson, registry);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.warnings).toHaveLength(0);
      expect(result.manifest.scenes).toHaveLength(1);
      expect(result.manifest.scenes[0].id).toBe('scene_001');
    }
  });

  // ============================================================
  // TEST 13: Complete Example Validation
  // ============================================================
  it('Test 13: Complete example passes loadManifest with zero errors (warnings ok)', () => {
    const completeJson = {
      "version": "3.0",
      "composition": {
        "width": 1920, "height": 1080, "fps": 30,
        "audio": { "src": "./audio/narration.mp3", "volume": 1.0 }
      },
      "scenes": [
        {
          "id": "intro", "duration": 6.0, "start_time": 0,
          "geometry": "stage", "camera": "slow_push_forward",
          "camera_params": { "speed": 0.8, "easing": "ease_in_out" },
          "transition_in": { "type": "dip_to_black", "duration": 1.0 },
          "transition_out": { "type": "crossfade", "duration": 1.0 },
          "planes": {
            "backdrop": { "src": "./images/intro_backdrop.png" },
            "floor": { "src": "./images/intro_floor.png" },
            "subject": { "src": "./images/intro_subject.png" },
            "near_fg": { "src": "./images/intro_near_fg.png" }
          }
        },
        {
          "id": "exploration", "duration": 10.0, "start_time": 5.0,
          "geometry": "tunnel", "camera": "slow_push_forward",
          "camera_params": { "speed": 1.0, "easing": "ease_in_out" },
          "transition_in": { "type": "crossfade", "duration": 1.0 },
          "transition_out": { "type": "crossfade", "duration": 1.0 },
          "planes": {
            "floor": { "src": "./images/exploration_floor.png" },
            "ceiling": { "src": "./images/exploration_ceiling.png" },
            "left_wall": { "src": "./images/exploration_left_wall.png" },
            "right_wall": { "src": "./images/exploration_right_wall.png" },
            "end_wall": { "src": "./images/exploration_end_wall.png" }
          }
        },
        {
          "id": "vista", "duration": 8.0, "start_time": 14.0,
          "geometry": "flyover", "camera": "slow_push_forward",
          "camera_params": { "speed": 0.6, "easing": "ease_out" },
          "transition_in": { "type": "crossfade", "duration": 1.0 },
          "transition_out": { "type": "crossfade", "duration": 0.8 },
          "planes": {
            "ground": { "src": "./images/vista_ground.png" },
            "sky": { "src": "./images/vista_sky.png" }
          }
        },
        {
          "id": "detail", "duration": 7.0, "start_time": 21.5,
          "geometry": "stage", "camera": "gentle_float",
          "transition_in": { "type": "crossfade", "duration": 0.8 },
          "transition_out": { "type": "crossfade", "duration": 1.0 },
          "planes": {
            "backdrop": { "src": "./images/detail_backdrop.png" },
            "floor": { "src": "./images/detail_floor.png" },
            "subject": { "src": "./images/detail_subject.png" },
            "midground": { "src": "./images/detail_midground.png" }
          }
        },
        {
          "id": "closing", "duration": 6.0, "start_time": 27.5,
          "geometry": "stage", "camera": "slow_pull_back",
          "camera_params": { "speed": 0.7, "easing": "ease_in_out" },
          "transition_in": { "type": "crossfade", "duration": 1.0 },
          "transition_out": { "type": "dip_to_black", "duration": 1.5 },
          "planes": {
            "sky": { "src": "./images/closing_sky.png" },
            "backdrop": { "src": "./images/closing_backdrop.png" },
            "floor": { "src": "./images/closing_floor.png" },
            "subject": { "src": "./images/closing_subject.png" }
          }
        }
      ]
    };

    const registry = createRegistry();
    registerStageGeometry(registry);

    registry.registerGeometry({
      name: 'tunnel',
      slots: {
        floor: { required: true, description: 'Tunnel floor' },
        left_wall: { required: true, description: 'Tunnel left wall' },
        right_wall: { required: true, description: 'Tunnel right wall' },
        end_wall: { required: true, description: 'Tunnel end wall' },
        ceiling: { required: false, description: 'Tunnel ceiling' },
      },
      compatibleCameras: ['slow_push_forward', 'slow_pull_back', 'gentle_float', 'static'],
      defaultCamera: 'slow_push_forward',
    });

    registry.registerGeometry({
      name: 'flyover',
      slots: {
        ground: { required: true, description: 'Ground surface' },
        sky: { required: true, description: 'Sky backdrop' },
        landmark: { required: false, description: 'Optional landmark' },
      },
      compatibleCameras: ['slow_push_forward', 'slow_pull_back', 'gentle_float', 'static'],
      defaultCamera: 'slow_push_forward',
    });

    registerCamera(registry, slowPushForward);
    registerCamera(registry, slowPullBack);
    registerCamera(registry, gentleFloat);

    const result = loadManifest(completeJson, registry);

    // Log details for diagnostics
    if (!result.success) {
      console.log('ERRORS:');
      for (const e of result.errors) {
        console.log(`  [${e.severity}] ${e.code} @ ${e.path}: ${e.message}`);
      }
    }

    expect(result.success).toBe(true);
    if (result.success) {
      // Warnings are acceptable
      if (result.warnings.length > 0) {
        console.log(`WARNINGS (${result.warnings.length}):`);
        for (const w of result.warnings) {
          console.log(`  [${w.code}] ${w.message}`);
        }
      }
      expect(result.manifest.scenes).toHaveLength(5);
      expect(result.manifest.scenes[0].id).toBe('intro');
      expect(result.manifest.scenes[4].id).toBe('closing');
      expect(result.manifest.composition.audio).toBeDefined();
    }
  });
});
