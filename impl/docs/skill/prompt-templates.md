# Prompt Templates

Image generation prompt templates organized by slot type for Flux.1 Schnell or similar AI image generators.

**Adapting for your topic:** Each template uses a `{theme}` placeholder for the video's topic (e.g., "underwater caves", "ancient Rome", "jazz history"). Substitute naturally. The `{theme}` modifies different aspects per slot — backgrounds use it for atmosphere, subjects use it to name the focal element directly.

---

## Backgrounds (`backdrop`, `sky`, `back_wall`)

**Purpose:** Full-scene background images filling the deepest planes. Set environment, mood, atmosphere. Always opaque.

**Template pattern:** `Expansive {theme} [sky/backdrop], wide angle, atmospheric, no foreground objects, cinematic lighting`

**Example prompts:**
1. `"Expansive ocean horizon at golden hour, warm atmospheric haze, cinematic, wide angle, no foreground objects, no people"`
2. `"Futuristic city skyline at night, neon lights reflecting off glass buildings, cyberpunk atmosphere, panoramic view, no people"`
3. `"Expansive cosmic nebula sky, deep purple and blue starfield, distant galaxies, wide angle, atmospheric, no foreground objects, cinematic lighting"`

**Key rules:**
- Specify "no foreground objects" — backgrounds must be pure environments
- Include atmospheric qualities (haze, fog, light) to enhance depth
- Request wide angle or panoramic framing
- Do NOT request transparent backgrounds — these use opaque images
- Avoid horizon lines with terrain for sky planes (the 3D scene provides its own)

---

## Floor / Ground (`floor`, `ground`)

**Purpose:** Ground surface textures on horizontal planes with perspective foreshortening. Rotated `[-PI/2, 0, 0]`, viewed at a steep angle. Near end stretched wide, far end compressed to vanishing point.

**Template pattern:** `{theme} ground surface texture, extending into the distance, top-down perspective, seamless repeating pattern, cinematic lighting`

**Example prompts:**
1. `"Weathered wooden floorboards texture, top-down view, warm brown tones, detailed grain, even lighting, seamless"`
2. `"Ancient ocean floor with scattered shells and coral fragments, wet stone extending into the distance, top-down perspective, seamless repeating pattern, teal tones"`
3. `"Cracked desert earth texture, top-down view, dry mud patterns, warm sandy tones, harsh sunlight, seamless"`

**Key rules:**
- Request "top-down view" or "extending into the distance" — floors are seen from above at an angle
- Use seamless or tileable textures that tolerate perspective stretching
- Do NOT request transparent backgrounds — floor slots use opaque images
- Avoid centered focal-point compositions — no single "hero" element in the middle
- Avoid horizon lines within the image — the 3D scene provides its own horizon
- Avoid eye-level perspective photos (need top-down or receding angle)

---

## Wall Textures (`left_wall`, `right_wall`)

**Purpose:** Wall surfaces on vertical planes receding to a vanishing point. Rotated `[0, +-PI/2, 0]`. Used in tunnel and canyon geometries.

**Template pattern:** `{theme} wall surface texture, extending into the distance, horizontal elongation, seamless repeating pattern`

**Important — wall scale varies by geometry:**
- **Tunnel walls** (~4 units tall): corridor-scale, compact, human-scale. Prompt for stone blocks, metal panels, tiled walls
- **Canyon walls** (~14 units tall): towering cliff faces, vertically dramatic, massive scale. Prompt for cliff faces, geological strata, ice formations

This differentiation produces different embeddings, preventing inappropriate cache reuse.

**Example prompts (tunnel — corridor-scale):**
1. `"Underwater cave wall with mineral veins, rock texture extending into the distance, horizontal striations, seamless repeating pattern, dark teal tones"`
2. `"Dungeon stone wall with iron torch sconces, rough-hewn blocks, horizontal elongation, seamless repeating masonry pattern, warm torchlight glow"`
3. `"Spaceship corridor bulkhead panels, riveted metal plates, horizontal elongation, seamless repeating industrial pattern, cool blue accent lighting"`

**Example prompts (canyon — towering cliff-scale):**
1. `"Towering sandstone canyon cliff face, layered geological strata in red and orange, massive scale, horizontal elongation, seamless repeating rock pattern"`
2. `"Towering ice canyon wall, glacial blue ice with deep crevasses, vertically dramatic, massive frozen cliff face, horizontal elongation, seamless repeating pattern"`
3. `"Towering ancient stone ruins wall, massive carved reliefs, vertically dramatic cliff-scale proportions, horizontal elongation, seamless pattern"`

**Key rules:**
- Request horizontal elongation and seamless repeating patterns
- Do NOT include text, signage, or readable symbols — they distort under perspective and become illegible
- Avoid strong vertical center compositions
- Match left and right wall styles for visual coherence
- Do NOT request transparent backgrounds

---

## Ceiling Textures (`ceiling`)

**Purpose:** Overhead surface for enclosed spaces (tunnels). Viewed from below (bottom-up perspective). Rotated `[PI/2, 0, 0]`, same distortion as floors but inverted.

**Template pattern:** `{theme} overhead ceiling texture, looking upward, seamless repeating pattern, atmospheric lighting`

**Example prompts:**
1. `"Underwater cave ceiling with stalactites and mineral deposits, looking upward, bioluminescent patches, seamless repeating rocky texture"`
2. `"Industrial tunnel ceiling with pipes and exposed wiring, looking upward, rusted metal beams, seamless repeating pattern"`
3. `"Ancient stone vault ceiling with carved reliefs, looking upward, torch-lit shadows, seamless repeating architectural pattern"`

**Key rules:**
- Request "looking upward" orientation — viewed from below
- Use seamless textures that tolerate perspective stretching
- Avoid images with sky or open air — the ceiling IS the overhead enclosure
- Do NOT request transparent backgrounds

---

## Subject (`subject`)

**Purpose:** Primary focal element — person, animal, object. Always isolated on transparent background at shallow depth.

**Template pattern:** `{theme} focal subject, dramatic lighting, high detail, isolated on transparent background, PNG`

**Example prompts:**
1. `"Majestic deep sea anglerfish with bioluminescent lure, dramatic side lighting, isolated on transparent background, PNG, hyper-detailed"`
2. `"Ancient Roman centurion in full armor, heroic pose, warm rim lighting, isolated on transparent background, PNG, cinematic portrait"`
3. `"Jazz musician playing saxophone, dynamic performance pose, moody blue spotlight, isolated on transparent background, PNG"`

**Key rules:**
- **Always** include "isolated on transparent background" and "PNG" — subject planes MUST have alpha transparency
- Focus on a single primary subject — not a complex scene
- Do NOT request backgrounds, environments, or ground planes — the subject must be isolated
- Avoid text, labels, or watermarks

**Transparency fallback:** If Flux.1 fails to produce alpha, the asset pipeline applies automatic background removal (rembg) as post-processing.

---

## Foreground (`near_fg`)

**Purpose:** Foreground framing elements close to camera — particles, foliage, bokeh, dust, light effects. Always transparent.

**Template pattern:** `Foreground {theme} particles and atmospheric elements, scattered, bokeh, transparent background, PNG`

**Example prompts:**
1. `"Underwater bubbles and particles floating upward, scattered, transparent background, PNG, soft bokeh, dreamy atmosphere"`
2. `"Autumn leaves falling, scattered maple leaves in red and gold, transparent background, PNG, slight motion blur, warm tones"`
3. `"Dust particles caught in a beam of light, scattered golden specks, transparent background, PNG, cinematic lens flare"`

**Key rules:**
- **Always** include "transparent background" and "PNG"
- Request "scattered" placement — should not form a solid wall that fully occludes the scene
- Include "bokeh" or "blur" for shallow depth of field
- Foreground elements frame the scene — should not occlude the center

**Transparency fallback:** If alpha fails, the asset pipeline applies automatic background removal (rembg).

---

## Midground (`midground`)

**Purpose:** Environmental elements between background and subject. Buildings, terrain, vegetation. Usually opaque.

**Template pattern:** `Mid-distance {theme} environmental element, natural setting, moderate detail, atmospheric lighting`

**Example prompts:**
1. `"Mountain range silhouette at twilight, middle distance, slight atmospheric haze, cinematic landscape, wide framing"`
2. `"Coral reef formation with colorful fish, middle distance underwater, blue-green atmospheric perspective, nature documentary style"`
3. `"Row of ancient stone columns in a temple, middle distance, warm sunlight with dust in the air, epic historical"`

**Key rules:**
- Midground images typically do NOT need transparent backgrounds
- Include "atmospheric perspective" or "haze" for depth separation
- Frame for middle distance — not as wide as backgrounds, not as focused as subjects

---

## End Wall / Terminus (`end_wall`)

**Purpose:** Distant terminus at the far end of a tunnel or canyon — the vanishing point target. Heavily fog-faded, so only high-contrast or bright images read clearly.

**Template pattern:** `Distant {theme} terminus, bright focal point, high contrast, glowing light source or distant vista, atmospheric`

**Example prompts:**
1. `"Distant underwater grotto with bioluminescent glow, turquoise light emanating from cave opening, high contrast, ethereal atmosphere"`
2. `"Distant light at end of stone dungeon corridor, warm golden torchlight, high contrast against darkness, atmospheric haze"`
3. `"Distant portal of swirling energy, bright blue-white glow, sci-fi terminus, high contrast, atmospheric light rays"`

**Key rules:**
- Use high-contrast and bright focal elements — fog makes subtle details invisible
- Avoid low-contrast or dark images without a bright focal point
- Avoid complex detailed scenes — too small and distant to read
- Do NOT request transparent backgrounds

---

## Landmarks (`landmark_far`, `landmark_left`, `landmark_right`)

**Purpose:** Vertical features rising from terrain in flyover geometry. Isolated on transparent backgrounds.

**Template pattern:** `{theme} vertical landmark feature, rising from terrain, isolated on transparent background, PNG`

**Example prompts:**
1. `"Distant volcanic island silhouette rising from ocean, small atmospheric shape, misty, isolated on transparent background, PNG"`
2. `"Ancient stone obelisk with hieroglyphic carvings, vertical landmark rising from desert, isolated on transparent background, PNG"`
3. `"Tall coral tower formation rising from ocean floor, colorful marine life, vertical landmark, isolated on transparent background, PNG"`

**Key rules:**
- **Always** include "isolated on transparent background" and "PNG"
- Landmarks are vertical features rising from terrain
- `landmark_far` = small/atmospheric. `landmark_left`/`landmark_right` = closer, more detailed
- Match left/right landmark styles. Avoid backgrounds — the ground plane provides context

**Transparency fallback:** If alpha fails, the asset pipeline applies rembg background removal.

---

## General Guidelines

**Transparency:** Slots requiring transparent backgrounds: `subject`, `near_fg`, `landmark_far`, `landmark_left`, `landmark_right`. All others use opaque images.

**Theme adaptation:** Backgrounds/sky = atmosphere; floor/ground = surface material; walls = wall material; subject = focal element directly; foreground = particle type; landmarks = feature type.

**Cache categories:** `sky`, `backdrop` (backdrop/back_wall/end_wall), `floor` (floor/ground), `ceiling`, `wall` (left_wall/right_wall), `midground`, `subject`, `foreground` (near_fg), `landmark` (landmark_far/landmark_left/landmark_right).
