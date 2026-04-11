# Depthkit SKILL Reference — v3.0

Depthkit is a custom, zero-license Node.js video engine that renders **2.5D parallax video** from declarative JSON manifests. It maps AI-generated 2D images onto flat mesh planes positioned in a true 3D scene (Three.js WebGL), then moves a perspective camera through that scene to produce real perspective distortion — foreshortening, vanishing points, and depth separation — all handled natively by the WebGL projection matrix.

**The blind-authoring constraint:** An LLM with no visual perception must author a valid manifest that produces a visually correct video. Every spatial decision is a selection from a finite vocabulary of validated presets — scene geometries, camera paths, and named plane slots — rather than raw 3D coordinates.

Manifests must specify `"version": "3.0"`.

---

## Quick Start

The simplest valid manifest: one scene using the `stage` geometry with the `slow_push_forward` camera.

```json
{
  "version": "3.0",
  "composition": {
    "width": 1920,
    "height": 1080,
    "fps": 30
  },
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
}
```

**Key fields:** `version` = always `"3.0"`. `composition` = resolution + fps. `scenes` = ordered array. Each scene: `id` (unique), `duration` (seconds > 0), `start_time` (>= 0), `geometry` (preset name), `camera` (compatible preset), `planes` (slot-to-image mapping).

---

## Manifest Structure Overview

| Field | Type | Description |
|-------|------|-------------|
| `version` | `"3.0"` (literal) | Manifest format version. |
| `composition` | object | Global video settings: `width` (int), `height` (int), `fps` (int 1–120), optional `audio`. |
| `scenes` | array | Ordered list of scenes (at least 1). |
| `metadata` | object (optional) | Arbitrary key-value pairs. Ignored by engine. |

Each scene:

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `id` | string | yes | — | Unique identifier (`/^[a-zA-Z0-9_]+$/`). |
| `duration` | number | yes | — | Duration in seconds (> 0). |
| `start_time` | number | yes | — | Start time in seconds (>= 0). |
| `geometry` | string | yes | — | Scene geometry preset name. |
| `camera` | string | yes | — | Camera path preset name. |
| `camera_params` | object | no | `{}` | Override camera speed, easing, FOV. |
| `transition_in` | object | no | — | Entry transition (`type` + `duration`). |
| `transition_out` | object | no | — | Exit transition (`type` + `duration`). |
| `planes` | object | yes | — | Slot-name-to-image mapping. |

For the full schema reference, see `docs/skill/manifest-schema-reference.md`.

---

## Scene Authoring Workflow

1. **Choose a geometry.** Pick the geometry matching your visual intent (see Geometry Summary). It defines which plane slots exist.

2. **Choose a camera.** Select a compatible camera path preset. An incompatible pair produces `INCOMPATIBLE_CAMERA`.

3. **Assign images to slots.** Use only listed slot names — unknown keys produce `UNKNOWN_SLOT`. All required slots must be filled. Subject and `near_fg` slots require transparent backgrounds.

4. **Set timing.** Set `duration` and `start_time`. Scenes should be ordered by `start_time`.

5. **Set transitions.** `crossfade` requires an adjacent scene — cannot be `transition_in` on first scene or `transition_out` on last (`CROSSFADE_NO_ADJACENT`). `dip_to_black` and `cut` work on any scene.

6. **Repeat** for each scene.

7. **Set composition globals.** Configure `width`, `height`, `fps`, optional `audio`.

8. **Validate.** Run `depthkit validate manifest.json`.

---

## Geometry Summary

| Geometry | Required Slots | Default Camera | When to Use |
|----------|---------------|----------------|-------------|
| `stage` | `backdrop`, `floor`, `subject` | `slow_push_forward` | General-purpose subject-in-front-of-background. The most versatile geometry. |
| `tunnel` | `floor`, `left_wall`, `right_wall`, `end_wall` | `tunnel_push_forward` | Enclosed corridors, hallways, caves. Walls recede to a vanishing point. |
| `canyon` | `sky`, `left_wall`, `right_wall`, `floor` | `slow_push_forward` | Gorges, alleys, narrow dramatic spaces with tall walls and open sky above. |
| `flyover` | `sky`, `ground` | `slow_push_forward` | Landscapes, aerial views, travel themes. Camera glides above a ground plane. |
| `diorama` | *(TBD — not verified)* | *(TBD)* | Paper-theater layers at varying depths. Gentle parallax, classic look. |
| `portal` | *(TBD — not verified)* | *(TBD)* | Concentric frames creating a "looking through layers" effect. Dreamlike. |
| `panorama` | *(TBD — not verified)* | *(TBD)* | Wide environment with camera rotation (panning). No foreground elements. |
| `close_up` | *(TBD — not verified)* | *(TBD)* | Subject fills most of the frame. Minimal background. Very subtle motion. |

For full slot definitions, image guidance, and authoring tips per geometry, see `docs/skill/geometry-reference.md`.

---

## Camera Summary

| Camera | Motion | Compatible Geometries | When to Use |
|--------|--------|-----------------------|-------------|
| `slow_push_forward` | Forward Z-axis push into the scene | stage, tunnel, canyon, flyover, diorama, portal, close_up | Default for most scenes. The defining 2.5D motion. Creates depth and immersion. |
| `slow_pull_back` | Backward Z-axis retreat from the scene | stage, tunnel, canyon, flyover, diorama, portal, close_up | Scene reveals and establishing shots. Pulls back to show the full spatial arrangement. |
| `static` | No movement | stage, tunnel, canyon, flyover, diorama, portal, panorama, close_up | When the composition speaks for itself. Good for title cards or pauses. |
| `gentle_float` | Very slow, subtle drift in all axes | stage, tunnel, canyon, flyover, diorama, portal, panorama, close_up | Ambient scenes. Adds life without drawing attention to camera movement. |
| `lateral_track_left` | Horizontal slide left along X axis | stage, diorama, portal, panorama * | Cinematic tracking shot, revealing lateral depth. |
| `lateral_track_right` | Horizontal slide right along X axis | stage, diorama, portal, panorama * | Mirror of lateral_track_left. Tracking shot moving right. |
| `tunnel_push_forward` | Deep Z-axis push through corridor | tunnel | Traveling through enclosed spaces. Walls converge to vanishing point. |
| `flyover_glide` | Elevated forward glide, looking down | flyover | Aerial/bird's-eye establishing shots over terrain. |
| `dramatic_push` | *(stub — details pending)* | *(TBD)* | Emphasis moments, dramatic reveals. |
| `crane_up` | *(stub — details pending)* | *(TBD)* | Revealing vertical space, upward reveals. |
| `dolly_zoom` | *(stub — details pending)* | *(TBD)* | Hitchcock "vertigo" effect. Use sparingly. |

\* Lateral tracks also claim `canyon` compatibility, but the canyon geometry does not list them as compatible — this pairing will fail manifest validation. Trust the geometry's compatible cameras list.

For full motion descriptions, parameters, and usage notes, see `docs/skill/camera-reference.md`.

---

## Transitions

| Type | Effect | Duration Required | Adjacency Rule |
|------|--------|-------------------|----------------|
| `cut` | Instant switch. No blending. | Ignored. | Works on any scene. |
| `crossfade` | Opacity blend between adjacent scenes. | Must be > 0. | **Requires adjacent scene.** Cannot be `transition_in` on first or `transition_out` on last. |
| `dip_to_black` | Fade to black, then fade from black. | Must be > 0. | Works on any scene. |

**Overlapping scenes:** Both must have compatible transitions (`crossfade` or `dip_to_black`) with durations >= overlap. Duration guidance: 0.5–1.0s for crossfades, 0.3–0.5s for dip-to-black.

---

## Easing

| Name | Feel |
|------|------|
| `linear` | Constant speed. Mechanical, uniform. |
| `ease_in` | Starts slow, accelerates. Building momentum. |
| `ease_out` | Starts fast, decelerates. Coming to rest. |
| `ease_in_out` | Slow start, fast middle, slow end. Most natural. **Default for most presets.** |
| `ease_out_cubic` | Pronounced deceleration. Dramatic settling. |
| `ease_in_out_cubic` | Sharper acceleration/deceleration. More dramatic. |

---

## Audio Synchronization

```json
"composition": {
  "width": 1920, "height": 1080, "fps": 30,
  "audio": { "src": "./audio/narration.mp3", "volume": 1.0 }
}
```

- **`src`**: Path to WAV or MP3. **`volume`**: 0.0–2.0 (default 1.0). **`duration`** (optional): If differs from total scene duration, emits `AUDIO_DURATION_MISMATCH` warning.

**Timing:** Set each scene's `start_time` and `duration` to align with narration cues. Divide audio into segments at natural breaks.

---

## Anti-Patterns

- **Never place text on scene planes.** Text with parallax looks wrong. Use HUD layers (not yet available) or post-processing.
- **Never use raw XYZ coordinates.** Geometries handle positioning. `position_override` is an escape hatch, not the standard workflow.
- **Always check camera-geometry compatibility.** Consult the geometry's compatible cameras list.
- **Always provide transparent backgrounds for subject and near_fg slots.**
- **Don't assume optional slots are needed.** A stage with just `backdrop`, `floor`, `subject` is perfectly valid.

---

## CLI Usage

```bash
depthkit render manifest.json -o output.mp4          # Basic render
depthkit render manifest.json -o out.mp4 -W 1080 -H 1920 --fps 24  # Override resolution
depthkit validate manifest.json                       # Validate only
depthkit preview manifest.json -p 3000                # Browser preview
```

Key flags: `--output` (`-o`), `--width` (`-W`), `--height` (`-H`), `--fps`, `--verbose` (`-v`), `--assets-dir` (`-a`), `--gpu` (software/hardware/auto), `--preset`, `--crf` (0–51), `--ffmpeg-path`, `--chromium-path`.

---

## Sub-File Loading Guide

- **Always load:** This file (`SKILL.md`)
- **For geometry details:** `docs/skill/geometry-reference.md`
- **For camera details:** `docs/skill/camera-reference.md`
- **For image generation:** `docs/skill/prompt-templates.md`
- **For schema details:** `docs/skill/manifest-schema-reference.md`
- **For multi-scene patterns:** `docs/skill/patterns.md`

---

## Complete Annotated Example

A production manifest with multiple geometries, transitions, and audio:

```json
{
  "version": "3.0",
  "composition": {
    "width": 1920, "height": 1080, "fps": 30,
    "audio": { "src": "./audio/narration.mp3", "volume": 1.0 }
  },
  "scenes": [
    {
      "id": "intro",
      "duration": 6.0,
      "start_time": 0,
      "geometry": "stage",
      "camera": "slow_push_forward",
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
      "id": "exploration",
      "duration": 10.0,
      "start_time": 5.0,
      "geometry": "tunnel",
      "camera": "slow_push_forward",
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
      "id": "vista",
      "duration": 8.0,
      "start_time": 14.0,
      "geometry": "flyover",
      "camera": "slow_push_forward",
      "camera_params": { "speed": 0.6, "easing": "ease_out" },
      "transition_in": { "type": "crossfade", "duration": 1.0 },
      "transition_out": { "type": "crossfade", "duration": 0.8 },
      "planes": {
        "ground": { "src": "./images/vista_ground.png" },
        "sky": { "src": "./images/vista_sky.png" }
      }
    },
    {
      "id": "closing",
      "duration": 6.0,
      "start_time": 21.5,
      "geometry": "stage",
      "camera": "slow_pull_back",
      "camera_params": { "speed": 0.7, "easing": "ease_in_out" },
      "transition_in": { "type": "crossfade", "duration": 0.8 },
      "transition_out": { "type": "dip_to_black", "duration": 1.5 },
      "planes": {
        "sky": { "src": "./images/closing_sky.png" },
        "backdrop": { "src": "./images/closing_backdrop.png" },
        "floor": { "src": "./images/closing_floor.png" },
        "subject": { "src": "./images/closing_subject.png" }
      }
    }
  ]
}
```

**Notes:** `dip_to_black` for first/last scenes (safe). `crossfade` between adjacent scenes. Tunnel uses all 5 slots. Flyover needs only `sky` + `ground`. Scenes overlap at crossfade boundaries. For 9:16 portrait, set composition to `1080x1920`.

---

## Planned Features (Not Yet Available in V1)

- **HUD Layers** — 2D overlay for titles, captions anchored to the viewport.
- **Per-frame opacity animation** — Animating plane opacity over time.
- **Camera path composition** — Chaining multiple camera motions within a single scene.
