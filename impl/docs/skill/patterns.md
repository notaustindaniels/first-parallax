# Video Patterns

Common multi-scene video patterns for depthkit. Each pattern provides a template for structuring scenes, selecting geometries and cameras, timing, transitions, and audio strategy.

---

## Pattern 1: Explainer Video (60-90 seconds)

**Purpose:** Educational or informational content. A narrator explains a topic across 5-7 scenes, each illustrating a different aspect. Clear structure with varied visual pacing.

**Scene count:** 5-7 scenes

**Structure:**

| Scene | Geometry | Camera | Purpose |
|-------|----------|--------|---------|
| 1. Opening | `stage` | `slow_push_forward` | Introduce the topic. Subject is the central theme image. |
| 2-4. Body | `stage`, `tunnel`, or `diorama` | `slow_push_forward` or `gentle_float` | Each scene covers one subtopic. Vary geometry for visual interest. |
| 5. Detail | `stage` | `gentle_float` | Close examination of a key element. Calm pacing. |
| 6. Conclusion | `stage` | `slow_pull_back` | Pull back to reveal the full picture. Closing summary. |

**Transitions:** `dip_to_black` for the opening entry. `crossfade` (0.8-1.0s) between body scenes. `dip_to_black` (1.0-1.5s) for the closing exit.

**Timing:** 8-15 seconds per scene. Align `start_time` values with narration segment timestamps. Total duration matches the narration audio length.

**Audio strategy:** Full narration track. Set `composition.audio.src` to the narration file (e.g., `"./audio/narration.mp3"`). Each scene's `start_time` and `duration` align with narration cues.

**Why use varied geometries:** Alternating between `stage`, `tunnel`, and other geometries across body scenes prevents visual monotony. Each geometry creates a different spatial feel — `stage` for subject-focused moments, `tunnel` for immersive passages, `diorama` for layered environmental shots. Geometry variety enhances viewer engagement over longer videos.

**Complete manifest example:**

```json
{
  "version": "3.0",
  "composition": {
    "width": 1920,
    "height": 1080,
    "fps": 30,
    "audio": {
      "src": "./audio/narration.mp3",
      "volume": 1.0
    }
  },
  "scenes": [
    {
      "id": "opening",
      "duration": 10.0,
      "start_time": 0,
      "geometry": "stage",
      "camera": "slow_push_forward",
      "camera_params": { "speed": 0.8, "easing": "ease_in_out" },
      "transition_in": { "type": "dip_to_black", "duration": 1.0 },
      "transition_out": { "type": "crossfade", "duration": 1.0 },
      "planes": {
        "backdrop": { "src": "./images/opening_backdrop.png" },
        "floor": { "src": "./images/opening_floor.png" },
        "subject": { "src": "./images/opening_subject.png" }
      }
    },
    {
      "id": "body_1",
      "duration": 12.0,
      "start_time": 9.0,
      "geometry": "tunnel",
      "camera": "slow_push_forward",
      "camera_params": { "speed": 1.0, "easing": "ease_in_out" },
      "transition_in": { "type": "crossfade", "duration": 1.0 },
      "transition_out": { "type": "crossfade", "duration": 0.8 },
      "planes": {
        "floor": { "src": "./images/body_1_floor.png" },
        "left_wall": { "src": "./images/body_1_left_wall.png" },
        "right_wall": { "src": "./images/body_1_right_wall.png" },
        "end_wall": { "src": "./images/body_1_end_wall.png" }
      }
    },
    {
      "id": "body_2",
      "duration": 12.0,
      "start_time": 20.2,
      "geometry": "stage",
      "camera": "gentle_float",
      "transition_in": { "type": "crossfade", "duration": 0.8 },
      "transition_out": { "type": "crossfade", "duration": 1.0 },
      "planes": {
        "backdrop": { "src": "./images/body_2_backdrop.png" },
        "floor": { "src": "./images/body_2_floor.png" },
        "subject": { "src": "./images/body_2_subject.png" }
      }
    },
    {
      "id": "detail",
      "duration": 10.0,
      "start_time": 31.2,
      "geometry": "stage",
      "camera": "gentle_float",
      "transition_in": { "type": "crossfade", "duration": 1.0 },
      "transition_out": { "type": "crossfade", "duration": 1.0 },
      "planes": {
        "backdrop": { "src": "./images/detail_backdrop.png" },
        "floor": { "src": "./images/detail_floor.png" },
        "subject": { "src": "./images/detail_subject.png" },
        "near_fg": { "src": "./images/detail_near_fg.png" }
      }
    },
    {
      "id": "closing",
      "duration": 10.0,
      "start_time": 40.2,
      "geometry": "stage",
      "camera": "slow_pull_back",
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
}
```

---

## Pattern 2: Social Media Clip (15-30 seconds)

**Purpose:** Short, punchy content for social media platforms. Fast-paced with high visual impact. Designed for 9:16 portrait mode (Instagram Reels, TikTok, YouTube Shorts).

**Scene count:** 3-4 scenes

**Structure:**

| Scene | Geometry | Camera | Purpose |
|-------|----------|--------|---------|
| 1. Hook | `stage` | `slow_push_forward` (speed 1.2) | Grab attention immediately. Strong subject, dramatic push. |
| 2. Detail | `stage` | `gentle_float` | Show the key detail or message. Brief pause. |
| 3. Closing | `stage` | `slow_pull_back` | Quick reveal and exit. |

**Transitions:** `dip_to_black` (0.3s) for opening. `crossfade` (0.3-0.5s) between scenes. `dip_to_black` (0.5s) for closing.

**Timing:** 5-10 seconds per scene. Fast pacing — each scene should feel purposeful. Much shorter per-scene durations than Explainer videos.

**Audio strategy:** Background music or short narration. For portrait mode, set `composition.width: 1080` and `composition.height: 1920` for 9:16 aspect ratio.

---

## Pattern 3: Ambient / Mood Video (60-180 seconds)

**Purpose:** Atmospheric, contemplative content. Slow pacing, minimal transitions, focus on mood and environment. Good for background videos, meditation content, or atmospheric storytelling.

**Scene count:** 3-5 scenes

**Structure:**

| Scene | Geometry | Camera | Purpose |
|-------|----------|--------|---------|
| 1-N. Environment | `stage` or `diorama` | `gentle_float` or `static` | Each scene presents a different atmospheric view. Very slow or no camera motion. |
| Final | `stage` | `slow_pull_back` (speed 0.5) | Gentle departure. Very slow pull-back to close. |

**Transitions:** `dip_to_black` (1.5-2.0s) for opening. `dip_to_black` (1.5s) between all scenes for meditative pacing. `dip_to_black` (2.0s) for closing. The long transition durations create a contemplative, breathing rhythm.

**Timing:** 15-45 seconds per scene. Long durations let the subtle camera motion breathe. Much longer than Explainer or Social patterns.

**Audio strategy:** Ambient music or nature sounds. Low volume (0.6-0.8). No narration. Set `composition.audio.src` to the ambient track.

---

## Pattern 4: Topic Tour (45-90 seconds)

**Purpose:** A guided tour through different environments or aspects of a topic. Each scene presents a distinct visual environment. Varied geometries create visual diversity and prevent monotony.

**Scene count:** 4-6 scenes

**Structure:**

| Scene | Geometry | Camera | Purpose |
|-------|----------|--------|---------|
| 1. Establishing | `stage` | `slow_push_forward` | Set the topic context with a clear subject. |
| 2. Environment A | `tunnel` | `slow_push_forward` | Immersive enclosed environment for the first exploration. |
| 3. Environment B | `flyover` | `slow_push_forward` | Aerial perspective for contrast and scale. |
| 4. Focus | `stage` | `gentle_float` | Return to subject focus for key insight. |
| 5. Closing | `stage` | `slow_pull_back` | Final reveal and exit. |

**Why varied geometries:** The Topic Tour uses at least 3 distinct geometry types (`stage`, `tunnel`, `flyover`) to create visual variety. Each geometry produces a fundamentally different spatial feel — `stage` for subject-focused moments, `tunnel` for enclosed immersion, `flyover` for aerial scale. This variety keeps viewers engaged across longer videos and gives each topic section its own visual identity.

**Transitions:** `dip_to_black` for opening entry. `crossfade` (1.0s) between scenes for smooth flow. `dip_to_black` for closing exit.

**Timing:** 8-15 seconds per scene. Balanced pacing — enough time to appreciate each environment. Align scene start_time with narration segment changes.

**Audio strategy:** Narration with background music. Each scene change aligns with a new narration segment. Set `composition.audio.src` to the narration track.
