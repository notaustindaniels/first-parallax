# OBJ-215: Long Take / Oner Mode

## Summary

Implement a scene mode where the camera follows a composite path continuously without scene cuts. The cylindrical backdrop (OBJ-203) provides seamless 360° backgrounds. The object pool (OBJ-205) recycles foreground and midground planes ahead of the camera. The scene sequencer treats the entire oner as a single scene with internally managed sub-environments defined as regions along the camera path.

This is the "Volume stage" mode — the camera never cuts, and the world rebuilds itself around the camera as it moves.

## Design

### Sub-Environments

A oner defines **regions** along the camera path. Each region specifies which textures appear on the cylindrical backdrop, what objects are in the pool, and what atmospheric settings (fog, lighting) apply. As the camera moves between regions, the environment transitions smoothly.

```typescript
export interface OnerRegion {
  id: string;
  startT: number;               // Normalized start time along the composite path
  endT: number;                 // Normalized end time
  panoramaTexture: string;      // Backdrop image for this region
  fogConfig: { color: string; near: number; far: number };
  poolObjects: PooledObjectDef[];  // Objects active in this region
  floorTexture?: string;        // Ground texture for this region
  ambientColor?: string;        // Ambient light color
}

export interface OnerConfig {
  backdropRadius: number;       // Cylindrical backdrop radius
  regions: OnerRegion[];
  compositeCamera: CompositePathConfig;  // The full camera choreography
  physicsProfile?: string;      // Physics camera profile name
  transitionDuration: number;   // Seconds to blend between regions. Default: 2.0
}
```

### Scene Sequencer Integration

When `composition.mode === 'oner'`:
1. The scene sequencer creates a single scene spanning the full video duration
2. The cylindrical backdrop is always present, with its texture cross-fading between regions
3. The object pool manages all foreground/midground objects
4. The composite camera path drives all camera motion
5. Region transitions happen by:
   - Cross-fading the backdrop panorama texture
   - Transitioning fog/atmosphere settings
   - Swapping active pool objects (despawn old region's, spawn new region's)

### Manifest Usage

```json
{
  "composition": {
    "mode": "oner",
    "width": 1920,
    "height": 1080,
    "fps": 30,
    "audio": { "src": "./audio/narration.mp3" }
  },
  "oner": {
    "backdropRadius": 30,
    "transitionDuration": 2.5,
    "physicsProfile": "fpv_cinematic",
    "compositeCamera": {
      "segments": [
        { "path": "slow_push_forward", "startT": 0, "endT": 0.3 },
        { "path": "orbit", "pathConfig": { "endAngle": 3.14 }, "startT": 0.25, "endT": 0.55 },
        { "path": "slow_push_forward", "startT": 0.5, "endT": 1.0 }
      ]
    },
    "regions": [
      {
        "id": "forest",
        "startT": 0,
        "endT": 0.4,
        "panoramaTexture": "./images/forest_panorama.png",
        "fogConfig": { "color": "#2d5016", "near": 15, "far": 45 },
        "poolObjects": [
          { "src": "./images/tree.png", "slot_type": "midground", "count": 10 },
          { "src": "./images/bush.png", "slot_type": "near_fg", "count": 6 }
        ],
        "floorTexture": "./images/forest_floor.png"
      },
      {
        "id": "clearing",
        "startT": 0.35,
        "endT": 0.7,
        "panoramaTexture": "./images/meadow_panorama.png",
        "fogConfig": { "color": "#87CEEB", "near": 25, "far": 60 },
        "poolObjects": [
          { "src": "./images/flower.png", "slot_type": "near_fg", "count": 8 }
        ],
        "floorTexture": "./images/grass_floor.png"
      },
      {
        "id": "cave_entrance",
        "startT": 0.65,
        "endT": 1.0,
        "panoramaTexture": "./images/rock_wall_panorama.png",
        "fogConfig": { "color": "#1a1a1a", "near": 8, "far": 25 },
        "poolObjects": [
          { "src": "./images/stalactite.png", "slot_type": "midground", "count": 5 }
        ],
        "floorTexture": "./images/cave_floor.png"
      }
    ]
  }
}
```

## Acceptance Criteria

1. When `composition.mode === 'oner'`, the scene sequencer enters oner mode
2. A single continuous Three.js scene is maintained for the full video duration (no scene graph swaps)
3. The cylindrical backdrop's panorama texture cross-fades between regions at region boundaries
4. Fog color, near, and far values interpolate smoothly between regions
5. Object pool activates/deactivates objects based on the current region
6. The composite camera path drives all camera motion continuously
7. Physics camera profile applies to the entire oner
8. Region overlap (startT of next < endT of current) defines the transition zone
9. Floor texture transitions at region boundaries
10. The rendered output shows a continuous, unbroken camera take with the environment changing around the camera
11. At least 3 distinct visual environments are distinguishable in a test render of a 3-region oner
12. No visible popping of objects during region transitions
13. Object pool recycling works correctly — objects exit behind camera and reappear ahead with the new region's textures
14. The oner manifest validates against the extended Zod schema

## Edge Cases

- Single region: oner behaves like a normal scene with cylindrical backdrop
- Region with no pool objects: only backdrop and floor change
- Very short transition (< 0.5s): may look like a cut — warn but don't reject
- Camera reverses direction mid-oner: pool and region logic should handle (which region is "active" is based on camera path t, not position)

## Test Strategy

- Unit: region selection at t=0.0, 0.5, 1.0 returns correct region
- Unit: region transition at boundary interpolates fog correctly
- Integration: render a 10-second 2-region oner, verify backdrop changes midway
- Integration: render a 20-second 3-region oner, verify three distinct environments visible
- Object pool: verify pool objects change between regions
- Continuity: no frame in the output shows a visual discontinuity (no cuts, no pops)
- Physics: camera motion has organic momentum throughout the oner
