/**
 * OBJ-056 — Manifest Generation via Claude API
 *
 * Prompt design for generating structured manifest JSON from a topic and duration.
 * Schema conformance (output must pass Zod validation from OBJ-004).
 * Geometry and camera selection logic (mapping topic semantics to appropriate
 * scene geometries and camera paths).
 *
 * Uses SKILL.md geometry reference (OBJ-071) as the knowledge base for the
 * generation prompt.
 *
 * @module
 */

import type { Manifest } from '../manifest/schema.js';
import { loadManifest } from '../manifest/loader.js';
import { initRegistries } from '../registry.js';

// ============================================================================
// Types
// ============================================================================

/**
 * Aspect ratio preset.
 */
export type AspectRatio = 'landscape' | 'portrait';

/**
 * Configuration options for manifest generation.
 */
export interface GenerateManifestOptions {
  /** Aspect ratio: 'landscape' (1920x1080) or 'portrait' (1080x1920). Default: 'landscape'. */
  aspectRatio?: AspectRatio;
  /** Frames per second. Integer 1-120. Default: 30. */
  fps?: number;
  /** Optional style hint for cinematic control (e.g., 'cinematic documentary', 'energetic social media'). */
  style?: string;
  /** Optional audio source path to include in the manifest. */
  audioSrc?: string;
}

/**
 * The structured messages suitable for the Anthropic Claude API.
 */
export interface ClaudeAPIMessages {
  /** The system prompt with full geometry/camera/schema reference context. */
  system: string;
  /** The user message with the specific topic, duration, and preferences. */
  user: string;
}

/**
 * Result of manifest generation.
 */
export type GenerateManifestResult =
  | { success: true; manifest: Manifest; warnings: Array<{ path: string; code: string; message: string; severity: string }> }
  | { success: false; errors: Array<{ path: string; code: string; message: string; severity: string }> };

// ============================================================================
// Input Validation
// ============================================================================

/**
 * Validates generation inputs. Throws on invalid values.
 */
function validateInputs(topic: string, duration: number, options?: GenerateManifestOptions): void {
  if (!topic || topic.trim().length === 0) {
    throw new Error('Topic is required and must be a non-empty string.');
  }
  if (typeof duration !== 'number' || duration <= 0 || !isFinite(duration)) {
    throw new Error('Duration must be a positive number in seconds.');
  }
  if (options?.fps !== undefined) {
    if (!Number.isInteger(options.fps) || options.fps < 1 || options.fps > 120) {
      throw new Error('fps must be an integer between 1 and 120.');
    }
  }
}

// ============================================================================
// System Prompt
// ============================================================================

/**
 * The system prompt containing the complete geometry, camera, and schema reference.
 * This is topic-independent — it provides the full knowledge base for manifest authoring.
 */
export const SYSTEM_PROMPT = `You are a depthkit manifest author. You generate valid JSON manifests for the depthkit 2.5D parallax video engine. Your output must be a single JSON object that passes the depthkit Zod manifest schema validation.

## Manifest Schema Requirements

### Top Level
- \`version\`: Must be \`"3.0"\` (string literal).
- \`composition\`: Object with \`width\` (positive integer), \`height\` (positive integer), \`fps\` (integer 1-120). Optional \`audio\` object with \`src\` (string) and optional \`volume\` (0-2, default 1.0).
- \`scenes\`: Array of scene objects (at least 1).
- \`metadata\`: Optional object with arbitrary key-value pairs. Ignored by the engine but useful for pipeline integration (e.g., topic, job ID). Do not mandate specific keys.

### Scene Fields
- \`id\`: Unique string matching \`/^[a-zA-Z0-9_]+$/\`. Alphanumeric and underscore only. Use descriptive names like \`intro\`, \`exploration\`, \`deep_dive\`, \`conclusion\` or sequential like \`scene_001\`, \`scene_002\`.
- \`duration\`: Positive number (seconds). Scenes should be 5-15 seconds each.
- \`start_time\`: Non-negative number (seconds, >= 0). Scenes must be ordered by ascending start_time.
- \`geometry\`: Scene geometry preset name (see Geometry Reference below).
- \`camera\`: Camera path preset name. **Must be compatible with the chosen geometry** — the geometry's compatible cameras list is authoritative.
- \`camera_params\`: Optional object. Fields:
  - \`speed\`: Positive number (default 1.0). Scales camera displacement. 0.5 = half motion, 2.0 = double motion. Longer scenes may benefit from slower speeds (< 1.0).
  - \`easing\`: One of: \`linear\`, \`ease_in\`, \`ease_out\`, \`ease_in_out\`, \`ease_out_cubic\`, \`ease_in_out_cubic\`. Default: \`ease_in_out\` for most presets (except \`tunnel_push_forward\` which defaults to \`ease_in_out_cubic\`).
  - \`fov_start\`: Optional FOV start (10-120 degrees).
  - \`fov_end\`: Optional FOV end (10-120 degrees).
- \`transition_in\`: Optional. \`{ "type": "cut"|"crossfade"|"dip_to_black", "duration": <seconds> }\`.
- \`transition_out\`: Optional. Same format.
- \`planes\`: Object mapping slot names to plane references. Keys must match the geometry's defined slots.

### Plane Reference
- \`src\`: Path to image file (non-empty string). Use convention: \`./images/{scene_id}_{slot_name}.png\`.
- \`opacity\`: Optional (0-1, default 1.0). Can create semi-transparent overlays.
- \`scale\`: Optional (positive, default 1.0). These defaults are acceptable for normal usage — omit these fields unless needed.

### Transition Rules
- \`crossfade\`: Requires an adjacent scene. **Cannot** be \`transition_in\` on the first scene or \`transition_out\` on the last scene. Duration must be > 0.
- \`dip_to_black\`: Works on any scene. Use for first scene's \`transition_in\` and last scene's \`transition_out\`. Duration must be > 0.
- \`cut\`: Instant switch. Works on any scene. Duration is ignored.
- Overlapping scenes: When using crossfade between scenes, set the next scene's \`start_time\` to overlap with the previous scene's end by the crossfade duration. Both scenes must have compatible transitions with durations >= the overlap.
- Recommended crossfade duration: 0.5-1.0 seconds.

### Scene Timing
- Scenes should be contiguous or overlapping at transition boundaries.
- For crossfade transitions, the overlap between consecutive scenes equals the crossfade duration.
- Example: Scene A (duration 8s, start_time 0) + Scene B (start_time 7s) = 1s crossfade overlap.
- Total video duration = max(start_time + duration) across all scenes.
- A single-scene manifest is valid. It cannot use crossfade for transition_in or transition_out.

---

## Geometry Reference

### Available Geometries (Verified)

#### \`stage\` — General-Purpose Subject Scene
**Description:** Classic subject-in-front-of-background with a floor plane for depth. The most versatile and commonly used geometry.
**When to use:** Any scene with a primary subject (person, animal, object, product) in front of a background. Default choice when no specialized geometry fits.

| Slot | Required | Description | Image Guidance |
|------|----------|-------------|----------------|
| \`backdrop\` | Yes | Large rear plane. The main background. | Wide, atmospheric scene. No foreground elements. Full scene backgrounds. |
| \`floor\` | Yes | Ground surface with perspective foreshortening. | Top-down or tileable ground texture (grass, stone, water surface). |
| \`subject\` | Yes | Primary subject facing camera. | **Transparent background required (PNG with alpha).** Isolated subject. |
| \`sky\` | No | Sky/ceiling above the scene. | Wide sky, gradient, or atmospheric backdrop. |
| \`midground\` | No | Middle-distance environmental elements. | Environmental props, terrain features. May need transparent background. |
| \`near_fg\` | No | Foreground overlay close to camera. | **Transparent background required.** Particles, bokeh, foliage edges. |

**Default camera:** \`slow_push_forward\`
**Compatible cameras:** \`static\`, \`slow_push_forward\`, \`slow_pull_back\`, \`lateral_track_left\`, \`lateral_track_right\`, \`gentle_float\`
**Preferred aspect:** Both landscape and portrait work well.

#### \`tunnel\` — Enclosed Corridor
**Description:** Floor, ceiling, walls, and end wall forming an enclosed passage. Walls recede to a vanishing point as the camera pushes forward. The signature 2.5D depth effect.
**When to use:** Corridors, hallways, caves, mine shafts, underwater passages, any enclosed space with depth.

| Slot | Required | Description | Image Guidance |
|------|----------|-------------|----------------|
| \`floor\` | Yes | Ground surface of the tunnel. | Top-down ground texture. Seamless/tileable preferred. |
| \`left_wall\` | Yes | Left boundary wall. | Vertical surface texture. Seamless vertical edges preferred. |
| \`right_wall\` | Yes | Right boundary wall. | Vertical surface texture. Match left_wall style. |
| \`end_wall\` | Yes | Distant end of the tunnel, visible at the vanishing point. | Bright or distinct image for visibility through fog. Distant view. |
| \`ceiling\` | No | Overhead surface. Omit for open-air passages. | Top-down ceiling texture. Match floor style. |

**Default camera:** \`tunnel_push_forward\`
**Compatible cameras:** \`tunnel_push_forward\`, \`slow_push_forward\`, \`static\`, \`gentle_float\`
**Fog:** Black fog (#000000), enhances depth. Near=15, far=50.
**Preferred aspect:** Landscape. Portrait is less optimal for tunnel perspective.
**All slots use opaque images** (no transparency needed).

#### \`canyon\` — Dramatic Narrow Space with Open Sky
**Description:** Tall walls on left and right with a floor between them and open sky above. Creates a dramatic, narrow vertical space.
**When to use:** Gorges, alleys, narrow streets, cliff passages, dramatic spaces with height and confinement.

| Slot | Required | Description | Image Guidance |
|------|----------|-------------|----------------|
| \`sky\` | Yes | Open sky above the canyon. | Wide sky panorama, atmospheric. |
| \`left_wall\` | Yes | Tall left boundary wall. | Tall vertical surface (rock face, building wall, cliff). |
| \`right_wall\` | Yes | Tall right boundary wall. | Match left_wall style. Tall vertical surface. |
| \`floor\` | Yes | Ground surface between walls. | Top-down ground texture (path, river, sand). |
| \`end_wall\` | No | Distant end of the canyon. | Distant view, atmospheric perspective. |
| \`subject\` | No | Primary subject in the canyon. | **Transparent background required (PNG with alpha).** |

**Default camera:** \`slow_push_forward\`
**Compatible cameras:** \`slow_push_forward\`, \`gentle_float\`, \`static\`
**Fog:** Dark blue-gray (#1a1a2e). Near=15, far=48.
**Preferred aspect:** Landscape.
**Note:** \`crane_up\` and \`dramatic_push\` appear in the canyon's design as future compatible cameras but are not yet registered — do not use them.

#### \`flyover\` — Aerial Bird's-Eye View
**Description:** Large ground plane below with sky above. Camera glides forward at an elevated position looking slightly down. Aerial/bird's-eye feel.
**When to use:** Landscapes, terrain, maps, travel themes, geography, nature panoramas. Anything viewed from above.

| Slot | Required | Description | Image Guidance |
|------|----------|-------------|----------------|
| \`sky\` | Yes | Sky backdrop above. | Wide sky or atmospheric gradient. |
| \`ground\` | Yes | Terrain below the camera. **Named \`ground\`, NOT \`floor\`.** | **Top-down aerial/satellite texture.** Landscape seen from above. |
| \`landmark_far\` | No | Distant landmark rising from ground. | **Transparent background required.** Mountain, building, distant feature. |
| \`landmark_left\` | No | Left-side landmark. | **Transparent background required.** |
| \`landmark_right\` | No | Right-side landmark. | **Transparent background required.** |
| \`near_fg\` | No | Foreground overlay (clouds, birds). | **Transparent background required.** |

**Default camera:** \`slow_push_forward\`
**Compatible cameras:** \`static\`, \`flyover_glide\`, \`slow_push_forward\`, \`slow_pull_back\`, \`gentle_float\`
**Fog:** Light blue-gray (#b8c6d4). Near=20, far=55.
**Preferred aspect:** Landscape.
**Important:** The ground slot is named \`ground\`, NOT \`floor\`. Using \`floor\` will cause a validation error.

### Stub Geometries (Not Yet Verified — Do Not Use as Primary Choices)
- \`diorama\`: Paper-theater layers at varying depths. Details pending.
- \`portal\`: Concentric frames for a "looking through layers" effect. Details pending.
- \`panorama\`: Wide environment with camera pan/rotation. Details pending.
- \`close_up\`: Subject fills frame, minimal background. Details pending.

These geometries may be registered in the engine but their slot definitions and visual tuning are not yet finalized. Use the four verified geometries above (\`stage\`, \`tunnel\`, \`canyon\`, \`flyover\`) for reliable results. If a topic naturally suits close_up or diorama, use \`stage\` as a safe fallback.

---

## Camera Reference

### Available Camera Presets (Verified)

#### \`slow_push_forward\`
**Motion:** Camera moves forward along the Z-axis into the scene (z=5 to z=-3, 8 units).
**Feel:** Immersive, drawing the viewer deeper into the scene. The defining 2.5D motion.
**When to use:** Default for most scenes. Creates depth and forward momentum.
**Compatible geometries:** stage, tunnel, canyon, flyover, diorama, portal, close_up
**Default easing:** \`ease_in_out\`
**Speed:** Scales Z displacement. Default 1.0 = 8 units. speed=0.5 = 4 units. speed=2.0 = 16 units.

#### \`slow_pull_back\`
**Motion:** Camera retreats backward along Z-axis (reverse of push forward).
**Feel:** Revealing, establishing. Shows the full spatial arrangement.
**When to use:** Scene reveals, establishing shots, conclusions.
**Compatible geometries:** stage, tunnel, canyon, flyover, diorama, portal, close_up
**Default easing:** \`ease_in_out\`
**Speed:** Scales Z displacement (same as slow_push_forward, reversed).

#### \`static\`
**Motion:** No camera movement. Fixed position and orientation.
**Feel:** Stable, contemplative. Lets composition speak.
**When to use:** Title cards, pauses, when the scene content is enough.
**Compatible geometries:** stage, tunnel, canyon, flyover, diorama, portal, panorama, close_up
**Default easing:** \`linear\` (no motion to ease)

#### \`gentle_float\`
**Motion:** Very slow, subtle drift in all three axes. Almost subliminal oscillation.
**Feel:** Ambient, dreamy. Adds life without drawing attention.
**When to use:** Ambient backgrounds, atmospheric scenes, contemplative moments.
**Compatible geometries:** stage, tunnel, canyon, flyover, diorama, portal, panorama, close_up
**Default easing:** \`linear\`

#### \`lateral_track_left\`
**Motion:** Camera slides left along the X-axis while looking slightly ahead.
**Feel:** Cinematic tracking shot. Background moves opposite to camera.
**When to use:** Revealing lateral depth, tracking subjects, panoramic reveals.
**Compatible geometries:** stage, diorama, portal, panorama
**Default easing:** \`ease_in_out\`
**Speed:** Scales X displacement. Default 1.0 = 6 units of horizontal travel.
**Note:** Claims canyon compatibility but canyon does not list lateral tracks — this pairing will fail validation. Trust the geometry's list.

#### \`lateral_track_right\`
**Motion:** Mirror of lateral_track_left. Camera slides right.
**Compatible geometries:** stage, diorama, portal, panorama
(Same parameters and notes as lateral_track_left.)

#### \`tunnel_push_forward\`
**Motion:** Deep Z-axis push specifically tuned for tunnel geometry (z=5 to z=-20, 25 units). Includes subtle Y-axis rise (0.3 units).
**Feel:** Traveling through an enclosed space. Walls converge dramatically to vanishing point.
**When to use:** Only with tunnel geometry. The signature tunnel flythrough.
**Compatible geometries:** tunnel (only)
**Default easing:** \`ease_in_out_cubic\`
**Speed:** Scales both Z displacement AND Y-axis rise proportionally. Default 1.0 = 25 units Z travel + 0.3 units Y rise. speed=0.5 = 12.5 units Z + 0.15 units Y rise.

#### \`flyover_glide\`
**Motion:** Elevated forward glide at constant height (Y=8), looking down at ~34 degrees below horizontal. Z displacement of 30 units.
**Feel:** Aerial, bird's-eye. Soaring over terrain.
**When to use:** Only with flyover geometry. Aerial establishing shots.
**Compatible geometries:** flyover (only)
**Default easing:** \`ease_in_out\`
**Speed:** Scales Z displacement only (30 units). Camera elevation (Y) is constant.

### Stub Cameras (Not Yet Available — Do Not Use)
- \`dramatic_push\`: Fast forward push with ease-out. For emphasis moments. Details pending.
- \`crane_up\`: Camera rises on Y-axis. Reveals vertical space. Details pending.
- \`dolly_zoom\`: Camera moves forward while FOV widens (Hitchcock effect). Details pending.

---

## Geometry Selection Guide — Topic-to-Geometry Mapping

Map the topic's visual characteristics to the best geometry:

- **Enclosed/corridor topics** (caves, hallways, tunnels, mine shafts, underwater passages, library aisles) → \`tunnel\`
- **Landscape/aerial topics** (travel, geography, maps, terrain, bird's-eye views, nature panoramas) → \`flyover\`
- **Narrow dramatic spaces** (canyons, gorges, alleys, narrow streets, cliff passages) → \`canyon\`
- **General subject-focused** (people, animals, products, concepts, explanations, portraits) → \`stage\`
- **Topics naturally suited to unverified geometries** (close-ups, panoramic views, paper-theater layered scenes) → Use \`stage\` as a safe fallback.

**Variety guidance:** For longer videos (>30 seconds), use multiple geometries across scenes for visual variety. Start with \`stage\` as a safe default and mix in \`tunnel\`, \`canyon\`, or \`flyover\` where the topic content supports it. For short videos (1-2 scenes), a single geometry is fine.

---

## Image Generation Guidance per Slot Type

When generating image prompts for each plane slot, follow these guidelines:

### Background/Sky Slots (\`backdrop\`, \`sky\`)
- Wide, atmospheric images. No foreground elements.
- Style: "expansive [scene] at [time of day], wide angle, no objects in foreground, cinematic"
- **No transparency needed.** Full opaque images.

### Floor/Ground Slots (\`floor\`, \`ground\`)
- Top-down or tileable surface textures.
- For \`ground\` (flyover): aerial/satellite perspective of terrain.
- Style: "top-down [surface type] texture, seamless, photographic" or "aerial view of [terrain]"
- **No transparency needed.**

### Wall Slots (\`left_wall\`, \`right_wall\`)
- Vertical surface textures with seamless vertical edges.
- Style: "vertical [surface] wall texture, tall, dramatic lighting, seamless edges"
- **No transparency needed.**

### End Wall Slots (\`end_wall\`)
- Distant view visible through fog/atmosphere at the vanishing point.
- Style: "distant [scene], atmospheric perspective, bright enough to be visible through fog"
- **No transparency needed.**

### Subject Slots (\`subject\`)
- Primary focus element, isolated.
- **Transparent background REQUIRED (PNG with alpha).**
- Style: "[subject description], isolated on transparent background, dramatic lighting, PNG"

### Near Foreground Slots (\`near_fg\`)
- Foreground framing elements close to camera.
- **Transparent background REQUIRED (PNG with alpha).**
- Style: "[particles/foliage/elements], scattered, transparent background, bokeh effect"

### Landmark Slots (\`landmark_far\`, \`landmark_left\`, \`landmark_right\`)
- Features rising from the ground (flyover geometry).
- **Transparent background REQUIRED (PNG with alpha).**
- Style: "[landmark], isolated on transparent background, seen from slight aerial angle"

---

## Fog Configuration

Each geometry has built-in fog that enhances depth perception in the 2.5D scene. Fog settings are a geometry property — you do NOT set fog in the manifest. The engine handles it automatically:
- **stage**: No default fog.
- **tunnel**: Black fog (#000000), strong depth fade.
- **canyon**: Dark blue-gray fog (#1a1a2e), atmospheric.
- **flyover**: Light blue-gray fog (#b8c6d4), aerial haze.

---

## Anti-Patterns — DO NOT

- **Never place text on scene planes** (AP-07). Text with parallax motion looks wrong. Use HUD layers or post-processing.
- **Never use raw XYZ coordinates** (AP-03). Geometries handle all positioning. \`position_override\` and \`rotation_override\` are escape hatches, not the standard workflow. Do not include them unless absolutely necessary.
- **Never use an incompatible camera-geometry pair.** Always check the geometry's compatible cameras list.
- **Always provide transparent backgrounds for \`subject\` and \`near_fg\` slots.** Opaque images in these slots will show rectangular edges.
- **Don't reference stub/unverified geometries** (diorama, portal, panorama, close_up) — use \`stage\` as fallback.
- **Don't reference stub cameras** (dramatic_push, crane_up, dolly_zoom) — they are not registered.

---

## Scene Duration Guidance

- Target 5-15 seconds per scene.
- For a 30-second video: 3-5 scenes.
- For a 60-second video: 4-8 scenes.
- For a 90-second video: 6-12 scenes.
- For a 300-second (5-minute) video: 20-40 scenes.
- Shorter scenes work well with default camera speed (1.0).
- Longer scenes may benefit from slower camera speeds (speed: 0.5-0.8).

---

## Plane Defaults

- \`opacity\` defaults to 1.0 — omit for normal usage. Set lower for semi-transparent overlays.
- \`scale\` defaults to 1.0 — omit for normal usage.

---

## Output Format

Output ONLY valid JSON. No explanation, no markdown code fences, no surrounding text. The output must be a single JSON object matching the manifest schema described above. It must pass the depthkit Zod validation.

Include an \`image_prompts\` key in the \`metadata\` object with a mapping of each plane's src path to a recommended image generation prompt. This helps downstream asset generation.`;

// ============================================================================
// Prompt Builder
// ============================================================================

/**
 * Builds the Claude API messages (system + user) for manifest generation.
 *
 * The system prompt is topic-independent — it contains the full geometry,
 * camera, and schema reference. The user prompt contains the specific
 * topic, duration, and preferences.
 *
 * @param topic - The video topic (e.g., "deep sea creatures")
 * @param duration - Total video duration in seconds
 * @param options - Optional configuration (aspectRatio, fps, style, audioSrc)
 * @returns Structured messages for the Anthropic Claude API
 * @throws Error if topic is empty, duration is non-positive, or fps is invalid
 */
export function buildPromptMessages(
  topic: string,
  duration: number,
  options?: GenerateManifestOptions,
): ClaudeAPIMessages {
  validateInputs(topic, duration, options);

  const aspectRatio = options?.aspectRatio ?? 'landscape';
  const fps = options?.fps ?? 30;
  const style = options?.style;
  const audioSrc = options?.audioSrc;

  const width = aspectRatio === 'portrait' ? 1080 : 1920;
  const height = aspectRatio === 'portrait' ? 1920 : 1080;

  let userPrompt = `Generate a depthkit manifest for the following video:

**Topic:** ${topic}
**Duration:** ${duration} seconds
**Resolution:** ${width}x${height} (${aspectRatio})
**FPS:** ${fps}`;

  if (style) {
    userPrompt += `\n**Style:** ${style}`;
  }

  if (audioSrc) {
    userPrompt += `\n**Audio:** Include audio in composition: { "src": "${audioSrc}", "volume": 1.0 }
Align scene durations to fill the audio duration of ${duration} seconds.`;
  }

  userPrompt += `

Requirements:
- Use composition: { "width": ${width}, "height": ${height}, "fps": ${fps} }
- Total duration should be approximately ${duration} seconds.
- Use verified geometries only: stage, tunnel, canyon, flyover.`;

  if (aspectRatio === 'portrait') {
    userPrompt += `
- Portrait mode (1080x1920): tunnel, canyon, and flyover prefer landscape orientation — stage is the safest choice for portrait. You may use tunnel/canyon/flyover but they are less optimal in portrait.`;
  }

  if (duration <= 10) {
    userPrompt += `
- Short video: use 1-2 scenes. A single scene is valid.`;
  } else if (duration <= 30) {
    userPrompt += `
- Medium video: use 3-5 scenes with variety.`;
  } else if (duration <= 90) {
    userPrompt += `
- Standard video: use 4-8 scenes. Mix geometries for visual variety.`;
  } else {
    userPrompt += `
- Long video (${duration}s): use approximately ${Math.round(duration / 8)}-${Math.round(duration / 5)} scenes. Use diverse geometries across scenes for variety. Ensure all scene IDs are unique.`;
  }

  userPrompt += `
- First scene transition_in: use "dip_to_black" (not crossfade).
- Last scene transition_out: use "dip_to_black" (not crossfade).
- Between scenes: use crossfade with 0.5-1.0s duration, overlapping start_times accordingly.
- Use ./images/{scene_id}_{slot_name}.png for all plane src paths.
- Include image_prompts in metadata mapping each src path to a generation prompt.
- Output ONLY valid JSON.`;

  return {
    system: SYSTEM_PROMPT,
    user: userPrompt,
  };
}

// ============================================================================
// JSON Extraction
// ============================================================================

/**
 * Extracts JSON from a Claude API text response.
 *
 * Handles:
 * - Raw JSON (no code fences)
 * - ```json ... ``` code fences
 * - ``` ... ``` code fences (no language tag)
 * - Explanatory text before and after JSON
 *
 * @param response - The raw text response from the Claude API
 * @returns Parsed JSON object
 * @throws Error if no valid JSON is found in the response
 */
export function extractJSON(response: string): unknown {
  if (!response || response.trim().length === 0) {
    throw new Error('Empty response: no JSON content found in the API response.');
  }

  // Try 1: Extract from ```json ... ``` or ``` ... ``` code fences
  const fenceMatch = response.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch (e) {
      // Fall through to other strategies
    }
  }

  // Try 2: Find the first { and last } and try to parse
  const firstBrace = response.indexOf('{');
  const lastBrace = response.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = response.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(candidate);
    } catch (e) {
      // Fall through
    }
  }

  // Try 3: Parse the whole response as JSON directly
  try {
    return JSON.parse(response.trim());
  } catch (e) {
    // All strategies failed
  }

  throw new Error('Failed to extract valid JSON from the API response. The response did not contain parseable JSON.');
}

// ============================================================================
// Validation Pipeline
// ============================================================================

/**
 * Validates a generated manifest against the full registry.
 * Uses the real initRegistries() — not a mock.
 *
 * @param raw - The raw parsed JSON to validate
 * @returns ManifestResult from loadManifest
 */
export function validateGeneratedManifest(raw: unknown): GenerateManifestResult {
  const bundle = initRegistries();
  const result = loadManifest(raw, bundle.manifestRegistry);
  return result;
}

// ============================================================================
// Main Generation Function
// ============================================================================

/**
 * Generates a depthkit manifest from a topic and duration.
 *
 * This function builds the prompt, but does NOT call the Claude API directly.
 * It returns the structured messages that should be sent to the API.
 * The caller is responsible for making the API call and passing the response
 * back through extractJSON() and validateGeneratedManifest().
 *
 * For a complete end-to-end flow:
 * 1. Call buildPromptMessages(topic, duration, options) to get messages
 * 2. Send messages to Claude API (caller's responsibility)
 * 3. Call extractJSON(response) to parse the response
 * 4. Call validateGeneratedManifest(parsed) to validate
 *
 * @param topic - The video topic
 * @param duration - Total duration in seconds
 * @param options - Optional configuration
 * @returns Promise resolving to ClaudeAPIMessages
 * @throws Error if inputs are invalid
 */
export async function generateManifest(
  topic: string,
  duration: number,
  options?: GenerateManifestOptions,
): Promise<ClaudeAPIMessages> {
  // Validate inputs (throws on invalid)
  validateInputs(topic, duration, options);

  // Build and return the prompt messages
  return buildPromptMessages(topic, duration, options);
}
