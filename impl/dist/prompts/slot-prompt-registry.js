/**
 * OBJ-051: Slot Prompt Registry
 *
 * The complete registry of prompt guidance for all geometry/slot
 * combinations. Zero runtime dependencies beyond standard JS built-ins.
 * Does NOT import from src/spatial/ or src/scenes/.
 */
// ─── Default Taxonomy (geometry = 'default') ─────────────────────────
const defaultSky = {
    slotName: 'sky',
    geometryName: 'default',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Sky, space, distant gradient. Large plane filling the far background. Should be atmospheric and expansive with no foreground objects.',
    promptTemplate: 'Expansive {theme} sky, wide angle, atmospheric, no foreground objects, cinematic lighting, vibrant colors',
    themeUsageNote: '{theme} sets the atmosphere and color palette of the sky. For "underwater caves" this becomes a deep ocean gradient; for "ancient Rome" a Mediterranean sunset.',
    perspectiveNotes: '',
    examplePrompts: [
        'Expansive deep ocean sky gradient, dark blue fading to teal, bioluminescent particles scattered, wide angle, atmospheric, no foreground objects, cinematic lighting',
        'Expansive ancient Roman sunset sky, warm golden and orange hues, wispy clouds, Mediterranean atmosphere, wide angle, no foreground objects, cinematic',
        'Expansive cosmic nebula sky, deep purple and blue starfield, distant galaxies, wide angle, atmospheric, no foreground objects, cinematic lighting',
    ],
    avoidList: [
        'Foreground objects, trees, buildings, or any ground-level elements',
        'Horizon lines with terrain (the 3D scene provides its own horizon)',
        'Text or logos',
        'Narrow or cropped compositions — sky planes are very large',
    ],
    cacheCategory: 'sky',
};
const defaultBackWall = {
    slotName: 'back_wall',
    geometryName: 'default',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Distant landscape, city skyline, or environmental backdrop at medium depth. Slightly hazy to convey atmospheric perspective.',
    promptTemplate: 'Distant {theme} landscape, atmospheric perspective, slightly hazy, wide composition, cinematic depth',
    themeUsageNote: '{theme} defines the environment type. For "jazz history" this becomes a city skyline; for "space exploration" a distant planet surface.',
    perspectiveNotes: '',
    examplePrompts: [
        'Distant coral reef landscape, atmospheric underwater haze, blue-green tones, wide composition, cinematic depth, soft ambient light',
        'Distant ancient Roman cityscape, marble columns and temples on horizon, golden hour haze, wide composition, atmospheric perspective',
        'Distant mountain range silhouette, layers of atmospheric haze, purple and blue tones, wide panoramic composition',
    ],
    avoidList: [
        'Close-up details or textures (this is a distant element)',
        'Foreground framing elements',
        'Strong focal subjects that compete with the subject slot',
    ],
    cacheCategory: 'backdrop',
};
const defaultMidground = {
    slotName: 'midground',
    geometryName: 'default',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Environmental element at middle distance — buildings, terrain features, props. Bridges the gap between backdrop and subject.',
    promptTemplate: 'Mid-distance {theme} environmental element, natural setting, moderate detail, atmospheric lighting',
    themeUsageNote: '{theme} determines what kind of environmental feature appears. For "cooking basics" this might be a kitchen counter; for "deep sea creatures" a coral formation.',
    perspectiveNotes: '',
    examplePrompts: [
        'Mid-distance coral reef formation, colorful sea fans and anemones, moderate detail, soft underwater lighting, natural ocean setting',
        'Mid-distance Roman forum ruins, broken columns and archways, golden afternoon light, moderate detail',
        'Mid-distance jazz club interior elements, tables and chairs in soft focus, warm ambient lighting, smoky atmosphere',
    ],
    avoidList: [
        'Isolated subjects on transparent backgrounds (that is the subject slot)',
        'Full-scene panoramas (that is the backdrop slot)',
        'Elements that would look wrong without ground contact — use subject slot for standing figures',
    ],
    cacheCategory: 'midground',
};
const defaultSubject = {
    slotName: 'subject',
    geometryName: 'default',
    perspective: 'frontal',
    requiresAlpha: true,
    alphaSuffix: ', isolated on transparent background, PNG',
    contentDescription: 'Primary focal element — person, creature, object. Always on transparent background. This is what the viewer looks at.',
    promptTemplate: '{theme} focal subject, dramatic lighting, high detail, isolated on transparent background, PNG',
    themeUsageNote: '{theme} IS the subject content here. For "deep sea anglerfish" the theme directly describes what to generate. The LLM should adapt {theme} to name the specific subject.',
    perspectiveNotes: '',
    examplePrompts: [
        'Deep sea anglerfish with bioluminescent lure glowing blue, dramatic underwater lighting, high detail, isolated on transparent background, PNG',
        'Roman centurion in full armor, dramatic side lighting, oil painting style, high detail, isolated on transparent background, PNG',
        'Jazz saxophone player mid-performance, warm spotlight, dynamic pose, high detail, isolated on transparent background, PNG',
    ],
    avoidList: [
        'Backgrounds of any kind — must be transparent/alpha',
        'Multiple subjects competing for attention',
        'Text, labels, or watermarks',
        'Full-body shots where feet are cut off (the plane has a bottom edge)',
    ],
    cacheCategory: 'subject',
};
const defaultNearFg = {
    slotName: 'near_fg',
    geometryName: 'default',
    perspective: 'frontal',
    requiresAlpha: true,
    alphaSuffix: ', isolated on transparent background, PNG',
    contentDescription: 'Foreground framing elements close to camera — particles, foliage, atmospheric effects. Always transparent. Often slightly blurred.',
    promptTemplate: 'Foreground {theme} particles and atmospheric elements, scattered, bokeh, transparent background, PNG',
    themeUsageNote: '{theme} flavors the particle/atmospheric type. For "underwater caves" these are bubbles and sediment; for "space" these are dust motes and lens flares.',
    perspectiveNotes: '',
    examplePrompts: [
        'Foreground underwater bubbles and floating sediment particles, scattered, bokeh blur, soft blue tint, transparent background, PNG',
        'Foreground autumn leaves and dust motes, scattered, warm golden bokeh, transparent background, PNG',
        'Foreground musical notes and smoke wisps, scattered, warm amber bokeh, transparent background, PNG',
    ],
    avoidList: [
        'Opaque backgrounds — this MUST be transparent',
        'Solid objects that would fully occlude the scene behind them',
        'Centered compositions — these elements should be scattered across the frame edges',
        'Text or readable symbols',
    ],
    cacheCategory: 'foreground',
};
// ─── Tunnel Geometry (geometry = 'tunnel') ───────────────────────────
const tunnelFloor = {
    slotName: 'floor',
    geometryName: 'tunnel',
    perspective: 'top_down',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Ground surface texture for a corridor/tunnel floor. Viewed at a steep angle through perspective projection — the near end is stretched wide, the far end compressed to a vanishing point.',
    promptTemplate: '{theme} ground surface texture, extending into the distance, top-down perspective, seamless repeating pattern, cinematic lighting',
    themeUsageNote: '{theme} sets the material/environment. For "underwater caves" this becomes "ancient ocean floor stone"; for "sci-fi corridor" this becomes "metallic grating panels".',
    perspectiveNotes: 'CRITICAL: This texture is mapped onto a horizontal plane (rotation [-PI/2, 0, 0]) and viewed through a perspective camera. The projection stretches the near end and compresses the far end. Prompts MUST request textures with repeating/seamless patterns that tolerate this distortion. Avoid centered focal-point compositions — there should be no single "hero" element. Avoid horizon lines within the image (the 3D scene creates its own). Request elongated or top-down perspective textures.',
    examplePrompts: [
        'Ancient ocean floor with scattered shells and coral fragments, wet stone texture extending into the distance, top-down perspective, seamless repeating pattern, teal and dark blue tones, cinematic lighting',
        'Worn cobblestone dungeon floor, moss in cracks, damp surface reflecting torchlight, top-down perspective, seamless repeating stone pattern, dark medieval tones',
        'Futuristic metallic floor panels with glowing grid lines, brushed steel texture, top-down perspective, seamless repeating pattern, blue-white accent lighting',
    ],
    avoidList: [
        'Centered focal compositions — no single "hero" element in the middle',
        'Horizon lines within the image',
        'Eye-level perspective photos of floors (need top-down or receding angle)',
        'Highly detailed unique patterns that break when perspective-stretched',
        'Text, symbols, or directional markings that distort under projection',
    ],
    cacheCategory: 'floor',
};
const tunnelCeiling = {
    slotName: 'ceiling',
    geometryName: 'tunnel',
    perspective: 'bottom_up',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Overhead surface texture for a tunnel ceiling. Viewed from below through perspective projection with the same distortion characteristics as the floor.',
    promptTemplate: '{theme} overhead ceiling texture, looking upward, seamless repeating pattern, atmospheric lighting',
    themeUsageNote: '{theme} sets the overhead environment. For "underwater caves" this becomes "cave ceiling with stalactites"; for "gothic cathedral" this becomes "vaulted stone arches".',
    perspectiveNotes: 'Same projection distortion as top_down but inverted — viewed from below. Textures should be seamless and repeating. Avoid images with sky or ground — the ceiling IS the overhead enclosure. Architectural overhead textures (beams, pipes, cave formations, vaulted ceilings) work best.',
    examplePrompts: [
        'Underwater cave ceiling with stalactites and mineral deposits, looking upward, bioluminescent patches, seamless repeating rocky texture, dark atmospheric lighting',
        'Industrial tunnel ceiling with pipes and exposed wiring, looking upward, rusted metal beams, seamless repeating pattern, harsh fluorescent lighting',
        'Ancient stone vault ceiling with carved reliefs, looking upward, torch-lit shadows, seamless repeating architectural pattern, warm amber tones',
    ],
    avoidList: [
        'Sky or open air — this is an enclosed overhead surface',
        'Ground-level or eye-level perspectives',
        'Centered focal compositions',
        'Horizon lines',
    ],
    cacheCategory: 'ceiling',
};
const tunnelLeftWall = {
    slotName: 'left_wall',
    geometryName: 'tunnel',
    perspective: 'side',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Wall surface texture for a corridor wall. Recedes to a vanishing point along the depth axis. Should be horizontally elongated and seamless.',
    promptTemplate: '{theme} wall surface texture, extending into the distance, horizontal elongation, seamless repeating pattern, corridor-scale proportions',
    themeUsageNote: '{theme} sets the wall material/environment. For "underwater caves" this becomes "cave wall with mineral veins"; for "spaceship" this becomes "bulkhead panels". Tunnel walls are corridor-height (compact), not cliff-face-tall.',
    perspectiveNotes: 'Wall planes are rotated [0, PI/2, 0] and recede to the vanishing point. The near end of the wall is stretched wide; the far end compresses. Horizontally seamless/tileable textures prevent visible seaming at the near edge. Avoid text, signage, or asymmetric details that become distorted or illegible under perspective. Avoid strong vertical center compositions. Tunnel walls are corridor-scale (~4 units tall) — prompt for enclosed, human-scale wall surfaces, not towering cliff faces.',
    examplePrompts: [
        'Underwater cave wall with mineral veins and embedded crystals, rock texture extending into the distance, horizontal striations, seamless repeating pattern, bioluminescent accent, dark teal tones',
        'Dungeon stone wall with iron torch sconces, rough-hewn blocks, horizontal elongation, seamless repeating masonry pattern, warm torchlight glow',
        'Spaceship corridor bulkhead panels, riveted metal plates, horizontal elongation, seamless repeating industrial pattern, cool blue accent lighting',
    ],
    avoidList: [
        'Text, signage, or readable symbols',
        'Asymmetric details that look wrong when mirrored on the opposite wall',
        'Strong vertical center compositions',
        'Vertically tall/cliff-face compositions — tunnel walls are corridor-height',
        'Window-like openings (breaks the enclosed tunnel illusion)',
    ],
    cacheCategory: 'wall',
};
const tunnelRightWall = {
    slotName: 'right_wall',
    geometryName: 'tunnel',
    perspective: 'side',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Right corridor wall. Same spatial characteristics as left_wall. Often the same image is used for both walls for symmetry, or a complementary image with matching style.',
    promptTemplate: '{theme} wall surface texture, extending into the distance, horizontal elongation, seamless repeating pattern, corridor-scale proportions',
    themeUsageNote: 'Same as left_wall. Often the same image or a stylistically matching variant. If using different images, ensure matching palette and material density.',
    perspectiveNotes: 'Same as left_wall. Wall is rotated [0, -PI/2, 0] (mirrored). Same seamless/elongation requirements. If using the same image as left_wall, the visual symmetry enhances the corridor effect.',
    examplePrompts: [
        'Underwater cave wall with smooth water-worn stone, mineral deposits, horizontal elongation, seamless repeating pattern, matching teal and dark blue tones',
        'Dungeon stone wall with drainage channels, rough-hewn blocks matching opposite wall, horizontal elongation, seamless repeating masonry pattern',
        'Spaceship corridor panel wall, matching industrial style, riveted metal, seamless repeating pattern, cool blue accent lighting',
    ],
    avoidList: [
        'Text, signage, or readable symbols',
        'Dramatically different style/palette from left_wall',
        'Strong vertical center compositions',
        'Vertically tall/cliff-face compositions — tunnel walls are corridor-height',
    ],
    cacheCategory: 'wall',
};
const tunnelEndWall = {
    slotName: 'end_wall',
    geometryName: 'tunnel',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Distant terminus at the far end of the tunnel — the vanishing point target. Heavily fog-faded by default, so high-contrast or bright images read best.',
    promptTemplate: 'Distant {theme} terminus, bright focal point, high contrast, glowing light source or distant vista, atmospheric',
    themeUsageNote: '{theme} defines what lies at the end of the tunnel. For "underwater caves" this is a glowing underwater grotto; for "sci-fi" this is a portal or distant starfield. Should be luminous — fog will heavily fade it.',
    perspectiveNotes: '',
    examplePrompts: [
        'Distant underwater grotto with bioluminescent glow, turquoise light emanating from cave opening, high contrast, ethereal atmosphere',
        'Distant light at end of stone dungeon corridor, warm golden torchlight, high contrast against darkness, atmospheric haze',
        'Distant portal of swirling energy, bright blue-white glow, sci-fi terminus, high contrast, atmospheric light rays',
    ],
    avoidList: [
        'Subtle or low-contrast images (fog will make them invisible)',
        'Complex detailed scenes (too small at distance to read)',
        'Dark images without a bright focal element',
    ],
    cacheCategory: 'backdrop',
};
// ─── Stage Geometry (geometry = 'stage') ─────────────────────────────
const stageBackdrop = {
    slotName: 'backdrop',
    geometryName: 'stage',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Full-scene background for a stage setup. Wide, atmospheric composition filling the entire back plane. No foreground elements — the subject and floor provide foreground depth.',
    promptTemplate: 'Wide {theme} backdrop, panoramic composition, atmospheric, cinematic lighting, no foreground objects',
    themeUsageNote: '{theme} sets the environment behind the subject. For "deep sea creatures" this is an expansive underwater vista; for "ancient Rome" this is a grand Roman interior or landscape.',
    perspectiveNotes: '',
    examplePrompts: [
        'Wide deep ocean underwater backdrop, expansive blue-green depths, distant light rays filtering from above, panoramic composition, cinematic lighting, no foreground objects',
        'Wide ancient Roman palace interior backdrop, marble columns and golden drapery, panoramic composition, warm atmospheric lighting, no foreground objects',
        'Wide jazz club stage backdrop, deep burgundy curtains, warm spotlights, smoky atmosphere, panoramic composition, cinematic lighting',
    ],
    avoidList: [
        'Foreground elements or objects close to the camera',
        'Subjects or focal figures (those belong in the subject slot)',
        'Narrow or cropped compositions — this must fill a wide back plane',
        'Text, signage, or logos',
    ],
    cacheCategory: 'backdrop',
};
const stageFloor = {
    slotName: 'floor',
    geometryName: 'stage',
    perspective: 'top_down',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Stage floor surface. Viewed at an angle through perspective projection, similar to tunnel floor but with less depth extension — the stage floor is shallower.',
    promptTemplate: '{theme} floor surface texture, top-down perspective, moderate repetition, natural surface, cinematic lighting',
    themeUsageNote: '{theme} sets the floor material. Stage floors are room floors or ground surfaces — hardwood, stone, carpet, grass, sand — not corridor-length industrial surfaces.',
    perspectiveNotes: 'Same perspective rules as tunnel floor (Rule P1) — mapped onto a horizontal plane with rotation [-PI/2, 0, 0]. However, the stage floor is shallower (less depth extension) than the tunnel floor, so textures with moderate repetition work well without needing extreme seamless tiling. Avoid centered focal-point compositions and horizon lines within the image.',
    examplePrompts: [
        'Polished hardwood stage floor, warm oak grain texture, top-down perspective, moderate repetition, soft spotlight reflections, cinematic lighting',
        'Ancient Roman marble floor tiles, geometric mosaic pattern, top-down perspective, warm golden tones, moderate repetition',
        'Sandy beach floor surface, fine golden sand with subtle ripple patterns, top-down perspective, moderate repetition, warm daylight',
    ],
    avoidList: [
        'Centered focal compositions or hero elements',
        'Horizon lines within the image',
        'Corridor-length industrial textures (those are for tunnel floors)',
        'Eye-level perspective photos of floors (need top-down angle)',
    ],
    cacheCategory: 'floor',
};
// ─── Canyon Geometry (geometry = 'canyon') ───────────────────────────
const canyonSky = {
    slotName: 'sky',
    geometryName: 'canyon',
    perspective: 'bottom_up',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Narrow strip of sky visible between towering canyon walls. Viewed from below through a ceiling-mounted plane, looking upward from the bottom of a gorge.',
    promptTemplate: '{theme} sky viewed from bottom of canyon, looking upward, narrow strip of sky between walls, atmospheric, dramatic lighting',
    themeUsageNote: '{theme} sets the sky atmosphere as seen from deep within a canyon or gorge. For "desert canyon" this is harsh bright sunlight; for "enchanted forest ravine" this is dappled green light filtering through.',
    perspectiveNotes: 'This is a ceiling-mounted plane (rotation [PI/2, 0, 0]) viewed from below — prompt for sky viewed from the bottom of a canyon or gorge, looking upward. The sky should feel constrained and dramatic, not wide-open. Textures should be seamless and avoid ground-level elements.',
    examplePrompts: [
        'Dramatic canyon sky viewed from below, narrow strip of bright blue between towering rock walls, looking upward, sunlight streaming down, atmospheric dust particles',
        'Enchanted forest ravine sky, dappled green and golden light filtering through canopy far above, looking upward from gorge bottom, mysterious atmosphere',
        'Night sky viewed from deep canyon, narrow band of stars and moonlight between dark cliff edges, looking upward, ethereal blue tones',
    ],
    avoidList: [
        'Wide open sky panoramas (this is a constrained view from below)',
        'Ground-level or horizon-level perspectives',
        'Foreground objects or terrain',
        'Centered focal compositions',
    ],
    cacheCategory: 'sky',
};
const canyonLeftWall = {
    slotName: 'left_wall',
    geometryName: 'canyon',
    perspective: 'side',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Towering canyon wall — a vertically dramatic cliff face rising high above the camera. Much taller than tunnel walls, conveying immense vertical scale.',
    promptTemplate: '{theme} towering cliff wall, vertically dramatic, massive scale, natural rock texture, horizontal elongation, seamless repeating pattern',
    themeUsageNote: '{theme} sets the cliff material and environment. For "desert canyon" this is sandstone with layered strata; for "ice canyon" this is glacial blue ice walls.',
    perspectiveNotes: 'Canyon walls are towering cliff faces (~14 units tall vs tunnel corridor walls at ~4 units). Prompt for vertically dramatic, massive-scale surfaces — cliff faces, building facades, vertical rock formations. This contrasts with tunnel walls which are corridor-scale and compact. The height difference naturally pushes prompt embeddings apart from tunnel wall prompts, preventing inappropriate cache reuse at the 0.92 threshold. Wall planes recede to the vanishing point — same seamless/elongation requirements as tunnel walls, but with dramatically greater vertical scale.',
    examplePrompts: [
        'Towering sandstone canyon cliff face, layered geological strata in red and orange, massive scale, horizontal elongation, seamless repeating rock pattern, dramatic sunlight',
        'Towering ice canyon wall, glacial blue ice with deep crevasses, vertically dramatic, massive frozen cliff face, horizontal elongation, seamless repeating pattern',
        'Towering ancient stone ruins wall, massive carved reliefs and crumbling architecture, vertically dramatic cliff-scale proportions, horizontal elongation, seamless pattern',
    ],
    avoidList: [
        'Corridor-scale or human-height wall surfaces (those are for tunnel walls)',
        'Text, signage, or readable symbols',
        'Strong vertical center compositions',
        'Window-like openings or doorways (breaks canyon immersion)',
        'Small-scale details that would be invisible at canyon scale',
    ],
    cacheCategory: 'wall',
};
const canyonRightWall = {
    slotName: 'right_wall',
    geometryName: 'canyon',
    perspective: 'side',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Right canyon wall. Same towering, vertically dramatic characteristics as left wall. Should have matching or complementary style for visual coherence.',
    promptTemplate: '{theme} towering cliff wall, vertically dramatic, massive scale, complementary rock texture, horizontal elongation, seamless repeating pattern',
    themeUsageNote: 'Same as canyon left_wall. Use matching or complementary style for visual coherence across the canyon.',
    perspectiveNotes: 'Same towering, vertically dramatic requirements as canyon left_wall. Canyon walls are cliff faces (~14 units tall), not corridor-scale tunnel walls (~4 units). Wall is rotated [0, -PI/2, 0] (mirrored). Matching style with the left wall enhances the canyon effect.',
    examplePrompts: [
        'Towering sandstone canyon cliff face, weathered geological layers in amber and brown, massive scale, horizontal elongation, seamless repeating rock pattern, warm afternoon light',
        'Towering ice canyon wall, crystalline blue-white ice formations, vertically dramatic, massive frozen cliff face, horizontal elongation, seamless repeating pattern',
        'Towering mossy stone cliff face, ancient rock with hanging vines, vertically dramatic canyon-scale proportions, horizontal elongation, seamless pattern',
    ],
    avoidList: [
        'Corridor-scale or human-height wall surfaces (those are for tunnel walls)',
        'Dramatically different style/palette from left_wall',
        'Text, signage, or readable symbols',
        'Strong vertical center compositions',
    ],
    cacheCategory: 'wall',
};
const canyonFloor = {
    slotName: 'floor',
    geometryName: 'canyon',
    perspective: 'top_down',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Canyon floor — a narrow path or gorge bottom between towering walls. More constrained than tunnel floor, suggesting a natural ground surface.',
    promptTemplate: '{theme} narrow canyon floor path, top-down perspective, natural ground surface, seamless repeating pattern, constrained gorge bottom',
    themeUsageNote: '{theme} sets the ground material. For "desert canyon" this is sandy rock with scattered pebbles; for "jungle ravine" this is moss-covered stone with roots.',
    perspectiveNotes: 'Same horizontal plane projection as tunnel floor (rotation [-PI/2, 0, 0]), but the canyon floor is a narrow constrained path at the bottom of a gorge. Prompt for narrow, natural ground surfaces rather than wide corridor floors. Seamless repeating patterns that tolerate perspective stretching. Avoid centered focal compositions and horizon lines.',
    examplePrompts: [
        'Narrow canyon floor path, sandy stone with scattered pebbles and rock debris, top-down perspective, seamless repeating natural pattern, warm desert tones',
        'Narrow jungle ravine floor, moss-covered stone with tangled roots, top-down perspective, seamless repeating organic pattern, damp green tones',
        'Narrow frozen gorge floor path, cracked ice over dark stone, top-down perspective, seamless repeating pattern, cold blue-white tones',
    ],
    avoidList: [
        'Wide open spaces or corridor-width floors',
        'Centered focal compositions',
        'Horizon lines within the image',
        'Eye-level perspective photos',
    ],
    cacheCategory: 'floor',
};
const canyonEndWall = {
    slotName: 'end_wall',
    geometryName: 'canyon',
    perspective: 'frontal',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Distant vista at the far end of the canyon. What the viewer sees at the vanishing point — could be an opening to a broader landscape or a dead-end wall.',
    promptTemplate: 'Distant {theme} canyon terminus, bright focal point, atmospheric perspective, high contrast, vista or light source',
    themeUsageNote: '{theme} defines what lies at the end of the canyon. For "desert canyon" this might be a sunlit desert plain; for "ice canyon" a glacial lake vista.',
    perspectiveNotes: '',
    examplePrompts: [
        'Distant sunlit desert plain visible through canyon opening, golden light, high contrast against dark canyon shadows, atmospheric haze',
        'Distant glacial lake vista at canyon end, turquoise water reflecting sky, bright and high contrast, atmospheric perspective',
        'Distant waterfall cascading at canyon terminus, misty spray catching light, bright focal point, ethereal atmosphere',
    ],
    avoidList: [
        'Low-contrast or subtle images (distance and fog will fade them)',
        'Complex detailed scenes that are too small to read at distance',
        'Dark images without a bright focal element',
    ],
    cacheCategory: 'backdrop',
};
// ─── Flyover Geometry (geometry = 'flyover') ─────────────────────────
const flyoverGround = {
    slotName: 'ground',
    geometryName: 'flyover',
    perspective: 'top_down',
    requiresAlpha: false,
    alphaSuffix: '',
    contentDescription: 'Vast terrain viewed from above. The flyover camera is elevated and moves forward, viewing the ground through a steep perspective angle. Should be sprawling natural terrain.',
    promptTemplate: 'Sprawling {theme} terrain from above, aerial perspective, vast natural landscape, seamless repeating pattern, cinematic lighting',
    themeUsageNote: '{theme} sets the terrain type. For "ocean exploration" this is deep ocean floor; for "ancient civilization" this is archaeological ruins from above.',
    perspectiveNotes: 'The flyover camera is elevated and may view the ground more directly from above than a standard forward-looking camera. Textures should work in both strong receding perspective AND a more direct overhead view. Prompt for sprawling natural terrain patterns — fields, forests, ocean, desert, geological features. Seamless repeating patterns are essential for the large ground plane. Avoid centered focal compositions and horizon lines.',
    examplePrompts: [
        'Sprawling ocean floor terrain from above, coral formations and sandy patches, aerial perspective, vast underwater landscape, seamless repeating pattern, deep blue-green tones',
        'Sprawling ancient ruins terrain from above, crumbling stone structures in desert sand, aerial perspective, vast archaeological landscape, seamless repeating pattern, golden tones',
        'Sprawling dense forest canopy from above, lush green treetops, aerial perspective, vast woodland landscape, seamless repeating pattern, natural daylight',
    ],
    avoidList: [
        'Centered focal compositions or single hero elements',
        'Horizon lines within the image',
        'Eye-level perspective landscapes',
        'Small-scale ground details (this is viewed from elevation)',
    ],
    cacheCategory: 'floor',
};
const flyoverLandmarkFar = {
    slotName: 'landmark_far',
    geometryName: 'flyover',
    perspective: 'frontal',
    requiresAlpha: true,
    alphaSuffix: ', isolated on transparent background, PNG',
    contentDescription: 'Distant landmark rising from the terrain. Small and atmospheric at the far end of the flyover path. Always on transparent background.',
    promptTemplate: 'Distant {theme} landmark, small atmospheric silhouette, isolated on transparent background, PNG',
    themeUsageNote: '{theme} defines the landmark type. For "ocean exploration" this is a distant island; for "ancient civilization" this is a far-off temple spire.',
    perspectiveNotes: '',
    examplePrompts: [
        'Distant volcanic island silhouette rising from ocean, small atmospheric shape, misty, isolated on transparent background, PNG',
        'Distant ancient pyramid silhouette on desert horizon, small and atmospheric, golden light, isolated on transparent background, PNG',
        'Distant mountain peak silhouette with snow cap, small atmospheric landmark, isolated on transparent background, PNG',
    ],
    avoidList: [
        'Backgrounds of any kind — must be transparent',
        'Large detailed landmarks (this is distant and small)',
        'Ground or terrain attached to the landmark',
        'Text or labels',
    ],
    cacheCategory: 'landmark',
};
const flyoverLandmarkLeft = {
    slotName: 'landmark_left',
    geometryName: 'flyover',
    perspective: 'frontal',
    requiresAlpha: true,
    alphaSuffix: ', isolated on transparent background, PNG',
    contentDescription: 'Left-side landmark rising from the terrain. A vertical feature visible from the flyover path. Always on transparent background.',
    promptTemplate: '{theme} vertical landmark feature, rising from terrain, isolated on transparent background, PNG',
    themeUsageNote: '{theme} defines the landmark type. For "ocean exploration" this might be a coral tower; for "ancient civilization" this might be an obelisk.',
    perspectiveNotes: '',
    examplePrompts: [
        'Tall coral tower formation rising from ocean floor, colorful marine life, vertical landmark, isolated on transparent background, PNG',
        'Ancient stone obelisk with hieroglyphic carvings, vertical landmark rising from desert, isolated on transparent background, PNG',
        'Tall pine tree cluster, vertical forest landmark, natural green tones, isolated on transparent background, PNG',
    ],
    avoidList: [
        'Backgrounds of any kind — must be transparent',
        'Horizontal or flat compositions (this is a vertical feature)',
        'Ground or terrain base (the ground plane provides context)',
        'Text or labels',
    ],
    cacheCategory: 'landmark',
};
const flyoverLandmarkRight = {
    slotName: 'landmark_right',
    geometryName: 'flyover',
    perspective: 'frontal',
    requiresAlpha: true,
    alphaSuffix: ', isolated on transparent background, PNG',
    contentDescription: 'Right-side landmark rising from the terrain. Complementary to left landmark. Always on transparent background.',
    promptTemplate: '{theme} complementary vertical landmark, rising from terrain, isolated on transparent background, PNG',
    themeUsageNote: '{theme} defines the landmark type. Should complement the left landmark in style and scale.',
    perspectiveNotes: '',
    examplePrompts: [
        'Tall sea stack rock formation rising from ocean, weathered stone, vertical landmark, isolated on transparent background, PNG',
        'Ancient ruined column cluster, broken marble architecture, vertical landmark rising from ground, isolated on transparent background, PNG',
        'Tall rock spire formation, natural stone pillar, vertical geological landmark, isolated on transparent background, PNG',
    ],
    avoidList: [
        'Backgrounds of any kind — must be transparent',
        'Dramatically different style from left landmark',
        'Horizontal or flat compositions (this is a vertical feature)',
        'Text or labels',
    ],
    cacheCategory: 'landmark',
};
// ─── Build the Registry ──────────────────────────────────────────────
function buildGeometryMap(entries) {
    const map = new Map();
    for (const entry of entries) {
        map.set(entry.slotName, entry);
    }
    return map;
}
/**
 * The complete registry of prompt guidance for all geometry/slot combinations.
 */
export const SLOT_PROMPT_REGISTRY = new Map([
    ['default', buildGeometryMap([defaultSky, defaultBackWall, defaultMidground, defaultSubject, defaultNearFg])],
    ['tunnel', buildGeometryMap([tunnelFloor, tunnelCeiling, tunnelLeftWall, tunnelRightWall, tunnelEndWall])],
    ['stage', buildGeometryMap([stageBackdrop, stageFloor])],
    ['canyon', buildGeometryMap([canyonSky, canyonLeftWall, canyonRightWall, canyonFloor, canyonEndWall])],
    ['flyover', buildGeometryMap([flyoverGround, flyoverLandmarkFar, flyoverLandmarkLeft, flyoverLandmarkRight])],
]);
/**
 * Resolves the prompt guidance for a specific geometry + slot combination.
 *
 * Resolution order:
 * 1. Geometry-specific entry for (geometryName, slotName).
 * 2. Default fallback for ('default', slotName).
 * 3. undefined if no guidance exists.
 */
export function resolvePromptGuidance(geometryName, slotName) {
    // 1. Try geometry-specific
    const geometryMap = SLOT_PROMPT_REGISTRY.get(geometryName);
    if (geometryMap) {
        const entry = geometryMap.get(slotName);
        if (entry)
            return entry;
    }
    // 2. Try default fallback (but not if we're already looking at default)
    if (geometryName !== 'default') {
        const defaultMap = SLOT_PROMPT_REGISTRY.get('default');
        if (defaultMap) {
            const entry = defaultMap.get(slotName);
            if (entry)
                return entry;
        }
    }
    // 3. Not found
    return undefined;
}
/**
 * Returns prompt guidance for a given geometry, scoped to the provided slot names.
 */
export function getGuidanceForSlots(geometryName, slotNames) {
    const result = new Map();
    for (const slotName of slotNames) {
        const guidance = resolvePromptGuidance(geometryName, slotName);
        if (guidance) {
            result.set(slotName, guidance);
        }
    }
    return result;
}
/**
 * Returns the cache category for a given geometry + slot combination.
 */
export function getCacheCategory(geometryName, slotName) {
    const guidance = resolvePromptGuidance(geometryName, slotName);
    return guidance?.cacheCategory;
}
//# sourceMappingURL=slot-prompt-registry.js.map