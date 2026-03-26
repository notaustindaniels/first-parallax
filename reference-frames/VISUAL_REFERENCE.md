# Visual Reference Guide

This document describes the target output quality for depthkit, based on two reference videos.

## Reference 1: Iceland Story (2.5D Parallax Final Output)

**Source:** `34_80__The_Iceland_Story_-_A_journey_from_ice_to_fire.mp4`
**Duration:** 46 seconds | **Resolution:** 640×360 | **FPS:** 24

This video demonstrates the final rendered output quality that depthkit should achieve. Key observations:

### Scene Composition Patterns

- **Multiple depth planes per scene**: Each scene uses 3-5 distinct depth layers — a far background (landscape/sky), midground elements (terrain features), a subject (person), and foreground elements (birds, particles, rocks)
- **Subject isolation**: The primary subject (a person/traveler) is placed on a separate plane with transparency, positioned at the "subject" depth slot
- **Foreground parallax elements**: Birds, ice chunks, and organic elements are placed on near-foreground planes at shallow Z-depth, creating strong depth separation as the camera moves
- **Background atmospheric depth**: Far backgrounds use hazy, atmospheric imagery that creates natural depth cues even before the parallax motion begins

### Camera Motion Quality

- **Slow, cinematic push**: The dominant camera motion is a gentle forward push on the Z-axis (seed's `slow_push_forward` preset), creating the "moving into the scene" effect
- **Eased motion**: Camera speed is not linear — it eases in at the start and eases out at the end, creating an organic, non-robotic feel
- **Subtle lateral drift**: Some scenes add a very slight X-axis drift on top of the Z-push, preventing the motion from feeling perfectly centered and sterile
- **No edge reveals**: At no point during any camera motion do you see the rectangular edges of any image plane — all planes are oversized relative to the camera's travel range

### Depth Perception

- **Clear layer separation**: When the camera moves, each depth plane moves at a visibly different rate — the foreground birds move quickly across frame while the far background barely shifts
- **Perspective foreshortening on floor/ground planes**: Ground planes (ice, terrain) use rotation to create real perspective distortion, not just horizontal sliding
- **Fog/atmospheric perspective**: Some scenes use depth-based opacity fading to enhance the sense of distance

---

## Reference 2: After Effects Parallax Breakdown (Technical Construction)

**Source:** `YTDown_com_YouTube_After-Effects-Parallax-Animation-Breakdo_Media_pFaTUEJtwBE_001_1080p.mp4`
**Duration:** 17.5 seconds | **Resolution:** 1080×1920 (9:16 portrait) | **FPS:** 24

This video reveals the internal construction of a 2.5D parallax scene — the exact multiplane architecture that depthkit replicates in Three.js.

### What the 3D Workspace View Reveals

The AE breakdown shows the scene from a rotated perspective, making the flat plane arrangement visible:

1. **Flat images on separate Z-planes**: Every visible element (clouds, castle, trees, knight, grass, underground dirt, skull) is a flat 2D image mapped onto a plane positioned at a specific Z-depth. There is no 3D geometry — only flat planes with image textures.

2. **Varying Z-spacing**: The planes are NOT evenly spaced. The background planes (clouds, castle) are clustered together at deep Z, while the foreground elements (grass, underground) are spread out at shallow Z. This creates the correct parallax rate — backgrounds move slowly, foregrounds move quickly.

3. **Plane sizing**: Each plane is significantly oversized relative to the visible camera frame. The cloud plane extends well beyond the viewport edges. This prevents edge reveals during camera motion.

4. **Plane rotation**: The ground/grass plane is rotated on its X-axis (rotated to lie flat, facing up), exactly like the seed's floor plane convention (`rotation: [-Math.PI/2, 0, 0]`). This creates real perspective foreshortening on the ground as the camera looks down at it.

5. **Layer count**: The AE timeline shows approximately 30+ layers for this single scene. While depthkit's scene geometries target 3-5 main planes, the AE composition uses many more for fine detail (individual grass blades, scattered debris, multiple cloud layers). The lesson: even within a single "slot" like `near_fg`, consider using multiple overlapping planes for richness.

### Camera View (Final Render)

When the 3D camera looks straight through the scene (the bottom panel in each frame):
- The flat planes are **invisible as planes** — the composition looks like a continuous 3D environment
- The perspective camera's projection matrix creates convincing depth, vanishing points, and foreshortening
- Elements at different Z-depths exhibit correct parallax motion when the camera moves
- The depth-of-field blur (shallow focus on the subject, slight blur on far background) further sells the 3D illusion

### Construction Technique Mapping to depthkit

| AE Technique | depthkit Equivalent |
|---|---|
| Flat layers in 3D space | `THREE.Mesh` with `THREE.PlaneGeometry` |
| 3D camera push | `PerspectiveCamera` position interpolation on Z |
| Layer Z-depth spacing | Scene geometry depth slot positions |
| Layer X-axis rotation for ground | `rotation: [-Math.PI/2, 0, 0]` on floor mesh |
| Oversized layers | Plane sizing > visible area (seed Section 8.3) |
| 30+ layers | 3-5 geometry slots, each potentially using multiple overlapping planes |
| Depth of field blur | Optional: Three.js `BokehPass` or CSS blur on near/far planes |
| Camera easing | Engine's `interpolate()` with `ease_in_out` functions |

---

## Key Takeaways for Implementation

1. **The illusion is all in the Z-spacing.** Get the relative positions of planes wrong and it looks flat. Get them right and flat images look like a 3D world.

2. **Oversizing prevents edge reveals.** Every plane must be larger than what the camera can see at its most extreme position during the camera path.

3. **Eased camera motion is non-negotiable.** Linear camera movement looks robotic and breaks the illusion. Real cameras have mass — they accelerate and decelerate.

4. **Floor/ground planes must be rotated.** A background-facing plane for the ground creates flat 2D sliding. A floor-rotated plane creates real perspective foreshortening that sells the 3D depth.

5. **Foreground elements at very shallow Z create the strongest depth cue.** The birds in the Iceland video and the grass blades in the AE breakdown are the elements that most powerfully communicate "this is 3D" — because they move the fastest relative to the background.

---

## Using These References in Visual Review

When Gemini reviews a depthkit test render, compare against these benchmarks:

- **Does the depth feel as separated as the Iceland video?** If everything looks equidistant, the Z-spacing needs exaggerating.
- **Does the camera motion feel as smooth as these references?** If it looks robotic, the easing needs work.
- **Are any plane edges visible?** The AE breakdown shows how aggressively oversized the planes are — depthkit must match this.
- **Does the ground/floor have real perspective?** Compare against the grass plane in the AE breakdown — it skews and foreshortens as the camera moves, not just slides.
