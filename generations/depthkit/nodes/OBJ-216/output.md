# OBJ-216: End-to-End Multi-Scene Narrative Integration Test

## Summary

The acid test: render a complete multi-scene narrative video that demonstrates every advanced capability. Three scenes — above-ground forest, vertical descent through a shaft, and underground cavern exploration. Uses FPV physics camera, animated planes, cross-environment transitions, varied scene geometries, and full audio sync. Minimum 30 seconds, 30fps, 1920×1080. This proves the engine can produce the kind of output shown in the reference videos, not just colored rectangles with a gentle push.

## Test Manifest

The implementation must create and render this exact manifest (or one materially equivalent):

```json
{
  "version": "3.0",
  "composition": {
    "width": 1920,
    "height": 1080,
    "fps": 30,
    "mode": "standard",
    "audio": {
      "src": "./test-assets/audio/narration_30s.mp3",
      "volume": 1.0
    }
  },
  "scenes": [
    {
      "id": "forest_above",
      "duration": 12,
      "start_time": 0,
      "geometry": "stage",
      "camera": "slow_push_forward",
      "camera_params": {
        "speed": 0.8,
        "easing": "ease_in_out",
        "physics": {
          "profile": "fpv_cinematic"
        }
      },
      "planes": {
        "backdrop": { "src": "./test-assets/images/forest_bg.png" },
        "floor": { "src": "./test-assets/images/forest_floor.png" },
        "subject": {
          "src": "./test-assets/images/ancient_tree.png",
          "animation": {
            "scale": [
              { "time": 0, "value": 1.0 },
              { "time": 12, "value": 1.05, "easing": "ease_in_out" }
            ]
          }
        },
        "near_fg": {
          "src": "./test-assets/images/ferns.png",
          "animation": {
            "position": [
              { "time": 0, "value": [0, 0, 0] },
              { "time": 12, "value": [-0.5, 0, 0], "easing": "linear" }
            ]
          }
        }
      },
      "transition_out": {
        "type": "descent",
        "duration": 3,
        "fogFrom": { "color": "#2d5016", "near": 15, "far": 45 },
        "fogTo": { "color": "#0a0a0f", "near": 3, "far": 20 },
        "cameraPath": "vertical_descent"
      }
    },
    {
      "id": "shaft_descent",
      "duration": 8,
      "start_time": 10,
      "geometry": "vertical_shaft",
      "camera": "spiral_descent",
      "camera_params": {
        "physics": { "profile": "fpv_gentle" }
      },
      "planes": {
        "surface": { "src": "./test-assets/images/ground_with_hole.png" },
        "shaft_north": { "src": "./test-assets/images/soil_cross_section.png" },
        "shaft_south": { "src": "./test-assets/images/soil_cross_section.png" },
        "shaft_east": { "src": "./test-assets/images/rock_layers.png" },
        "shaft_west": { "src": "./test-assets/images/rock_layers.png" },
        "shaft_floor": { "src": "./test-assets/images/cave_floor.png" },
        "embedded_1": {
          "src": "./test-assets/images/bones_in_dirt.png",
          "animation": {
            "opacity": [
              { "time": 0, "value": 0 },
              { "time": 2, "value": 0 },
              { "time": 3, "value": 1, "easing": "ease_in" },
              { "time": 8, "value": 1 }
            ]
          }
        },
        "embedded_2": { "src": "./test-assets/images/tree_roots.png" }
      },
      "transition_in": { "type": "descent", "duration": 3 },
      "transition_out": { "type": "crossfade", "duration": 1.5 }
    },
    {
      "id": "cavern_exploration",
      "duration": 14,
      "start_time": 17,
      "geometry": "cavern",
      "camera": "slow_push_forward",
      "camera_params": {
        "speed": 0.5,
        "easing": "ease_in_out_cubic",
        "physics": { "profile": "fpv_gentle" }
      },
      "planes": {
        "ceiling": { "src": "./test-assets/images/cave_ceiling.png" },
        "floor": { "src": "./test-assets/images/cave_floor_rubble.png" },
        "left_wall": { "src": "./test-assets/images/cave_wall_left.png" },
        "right_wall": { "src": "./test-assets/images/cave_wall_right.png" },
        "end_wall": { "src": "./test-assets/images/cave_deep_darkness.png" },
        "light_crack": {
          "src": "./test-assets/images/light_beam.png",
          "animation": {
            "opacity": [
              { "time": 0, "value": 0.3 },
              { "time": 7, "value": 0.8, "easing": "ease_in_out" },
              { "time": 14, "value": 0.3, "easing": "ease_in_out" }
            ]
          }
        },
        "subject": {
          "src": "./test-assets/images/ancient_artifact.png",
          "animation": {
            "opacity": [
              { "time": 0, "value": 0 },
              { "time": 6, "value": 0 },
              { "time": 9, "value": 1, "easing": "ease_in" }
            ]
          }
        }
      },
      "transition_in": { "type": "crossfade", "duration": 1.5 }
    }
  ]
}
```

## Test Asset Generation

Since the execution harness won't have real AI-generated images, the test must generate simple procedural test assets:
- Solid color PNGs with text labels for each slot (e.g., "FOREST_BG" on green, "CAVE_CEILING" on dark brown)
- A 30-second silent audio file (or use `ffmpeg -f lavfi -i anullsrc -t 30 narration_30s.mp3`)
- Alpha-masked PNGs for subject planes (colored shape on transparent background)
- Cross-section textures: horizontal stripe patterns representing soil layers

## Acceptance Criteria

1. The full manifest validates against the extended Zod schema without errors
2. The render completes without crashes, producing a valid MP4 file
3. The MP4 is exactly 30 seconds (900 frames at 30fps), matching the audio duration
4. **Scene 1 (forest):** Camera pushes forward with FPV physics momentum (not robotic linear motion). Fern plane drifts laterally. Tree scales subtly.
5. **Transition 1→2 (descent):** Fog transitions from green-forest to dark-cave over 3 seconds. Camera switches to vertical descent path.
6. **Scene 2 (shaft):** Camera spirals downward. Soil cross-section walls are visible on all four sides. Embedded bones fade in at second 3 of the scene. Roots are visible at a different depth.
7. **Transition 2→3 (crossfade):** Smooth crossfade from shaft bottom to cavern entrance over 1.5 seconds.
8. **Scene 3 (cavern):** Slow push through cavern with FPV gentle physics. Light crack pulses in opacity. Ancient artifact fades in at second 9 of the scene. Fog is dark and atmospheric.
9. No frame in the output contains NaN positions, black frames (unless intended fog), or rendering errors
10. Each scene's geometry is visually distinct (different plane arrangements, fog, atmosphere)
11. Physics camera produces visible momentum effects — the camera doesn't start or stop abruptly
12. Animated planes actually animate — the fern, light crack, and artifact change over time
13. The MP4 plays correctly in a standard video player (VLC, browser)
14. The render completes in under 20 minutes on a 4-core machine (performance target scaled for 30s)

## Test Strategy

This is an integration test — it exercises the full pipeline:
- Manifest validation (OBJ-213)
- Physics camera (OBJ-200, OBJ-201, OBJ-202)
- Plane animation (OBJ-206)
- Scene geometries: stage (existing), vertical_shaft (OBJ-208), cavern (OBJ-207)
- Camera paths: slow_push_forward (existing), spiral_descent (OBJ-210), vertical_descent (OBJ-210)
- Cross-environment transitions (OBJ-214)
- Scene sequencer with multiple scenes and transitions
- FFmpeg encoding with audio mux
- Puppeteer frame capture through the full sequence

Verification approach:
- Extract frames at key timestamps and verify expected content:
  - Frame 0: forest scene visible
  - Frame 300 (t=10s): shaft descent beginning
  - Frame 450 (t=15s): inside shaft, walls visible
  - Frame 600 (t=20s): cavern scene, dark atmosphere
  - Frame 810 (t=27s): artifact visible in cavern
- Verify no NaN in any camera position log
- Verify MP4 file size > 0 and plays in ffprobe
- Verify audio track is present in MP4
