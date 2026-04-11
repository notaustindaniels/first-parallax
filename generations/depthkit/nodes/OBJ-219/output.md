# OBJ-219: End-to-End Long Take (Oner) Integration Test

## Summary

The oner acid test: render a continuous 45-second long take through a cylindrical environment with no scene cuts. Camera follows a composite FPV physics path that enters a forest, orbits around a central clearing, and pushes into a cave entrance. Object pool recycles trees, rocks, and vegetation. Three distinct environment regions transition seamlessly. 30fps, 1920×1080.

This proves the engine can produce continuous unbroken camera takes like the Blender FPV drone tutorial — where the camera has physical weight and the world rebuilds itself around the moving viewpoint.

## Test Manifest

```json
{
  "version": "3.0",
  "composition": {
    "width": 1920,
    "height": 1080,
    "fps": 30,
    "mode": "oner",
    "audio": {
      "src": "./test-assets/audio/ambient_45s.mp3",
      "volume": 1.0
    }
  },
  "oner": {
    "backdropRadius": 30,
    "transitionDuration": 3.0,
    "physicsProfile": "fpv_cinematic",
    "compositeCamera": {
      "segments": [
        {
          "path": "slow_push_forward",
          "startT": 0,
          "endT": 0.25,
          "blendOut": 1.0,
          "pathConfig": { "speed": 1.2 }
        },
        {
          "path": "orbit",
          "startT": 0.20,
          "endT": 0.55,
          "blendIn": 1.0,
          "blendOut": 1.0,
          "pathConfig": {
            "centerPoint": [0, 0, -15],
            "radius": 10,
            "endAngle": 4.71,
            "direction": "ccw"
          }
        },
        {
          "path": "slow_push_forward",
          "startT": 0.50,
          "endT": 1.0,
          "blendIn": 1.0,
          "pathConfig": { "speed": 0.8 }
        }
      ]
    },
    "regions": [
      {
        "id": "dense_forest",
        "startT": 0,
        "endT": 0.35,
        "panoramaTexture": "./test-assets/images/forest_pano.png",
        "fogConfig": { "color": "#1a3a0a", "near": 10, "far": 35 },
        "poolObjects": [
          { "src": "./test-assets/images/pine_tree.png", "slot_type": "midground", "count": 12 },
          { "src": "./test-assets/images/fern.png", "slot_type": "near_fg", "count": 8 },
          { "src": "./test-assets/images/fallen_log.png", "slot_type": "near_fg", "count": 3 }
        ],
        "floorTexture": "./test-assets/images/forest_floor_leaves.png"
      },
      {
        "id": "open_clearing",
        "startT": 0.30,
        "endT": 0.65,
        "panoramaTexture": "./test-assets/images/meadow_tree_line_pano.png",
        "fogConfig": { "color": "#5a7a3a", "near": 20, "far": 50 },
        "poolObjects": [
          { "src": "./test-assets/images/wildflower.png", "slot_type": "near_fg", "count": 10 },
          { "src": "./test-assets/images/boulder.png", "slot_type": "midground", "count": 4 }
        ],
        "floorTexture": "./test-assets/images/grass_floor.png",
        "ambientColor": "#ffe0b0"
      },
      {
        "id": "cave_approach",
        "startT": 0.60,
        "endT": 1.0,
        "panoramaTexture": "./test-assets/images/rock_cliff_pano.png",
        "fogConfig": { "color": "#0a0a0f", "near": 8, "far": 25 },
        "poolObjects": [
          { "src": "./test-assets/images/rock_pillar.png", "slot_type": "midground", "count": 6 },
          { "src": "./test-assets/images/moss_patch.png", "slot_type": "near_fg", "count": 5 }
        ],
        "floorTexture": "./test-assets/images/rocky_ground.png",
        "ambientColor": "#404050"
      }
    ]
  }
}
```

## Test Asset Requirements

Generate procedural test assets:
- Panoramic textures: colored gradient PNGs with text labels (4096×1024 or similar wide ratio)
- Floor textures: solid colors with pattern overlays
- Object PNGs: simple colored shapes on transparent backgrounds (different shape per object type)
- 45-second ambient audio file (generate silence with ffmpeg)

## Acceptance Criteria

1. The manifest validates against the extended Zod schema
2. The render completes without crashes, producing a valid MP4
3. The MP4 is exactly 45 seconds (1350 frames at 30fps)
4. **Continuity:** No frame in the output shows a visual cut, pop, or discontinuity. The camera moves continuously for the full duration.
5. **Three environments visible:** Frames at t=5s show forest, t=20s show clearing, t=38s show cave approach
6. **Backdrop transitions:** The cylindrical panorama visibly changes between regions (different colors/patterns in the test assets)
7. **Fog transitions:** Fog color transitions smoothly — forest fog (green) → clearing fog (lighter) → cave fog (dark)
8. **Object pool recycling:** Tree objects from the forest region are not visible in the cave region. Different objects appear in each region.
9. **Camera physics:** The camera motion has visible momentum effects — it doesn't start/stop abruptly, it accelerates and decelerates organically
10. **Orbit segment:** During the orbit phase (roughly seconds 9-24), the camera visibly circles around the scene center
11. **Composite path blending:** Transitions between path segments are smooth (no teleporting between push → orbit → push)
12. **Floor changes:** Ground texture changes between regions (different colors in test assets)
13. The MP4 plays correctly in a standard video player
14. Audio track is present and synced (45 seconds)
15. No NaN positions in any frame's camera state
16. Render completes in under 30 minutes on a 4-core machine

## Test Strategy

This exercises:
- Oner mode (OBJ-215)
- Cylindrical backdrop (OBJ-203)
- Object pool + recycling (OBJ-205)
- Dynamic spawning (OBJ-218)
- Composite camera paths (OBJ-212)
- Physics camera with FPV profile (OBJ-200, OBJ-201, OBJ-202)
- Extended manifest schema (OBJ-213)
- Full rendering pipeline (Puppeteer + Three.js + FFmpeg)

Verification:
- Extract frames at t=0, 5, 10, 15, 20, 25, 30, 35, 40, 45 — verify progressive environment change
- Log camera positions for all 1350 frames — verify smooth trajectory with no discontinuities
- Verify ffprobe reports correct duration, resolution, fps, and audio stream
- Compare consecutive frames — no pair should have abrupt content changes (continuity check)
- Verify pool object count stays within defined limits
