#!/usr/bin/env python3
"""
Auto-render tuning test clips for visual review.

Given a node ID (e.g., OBJ-064), this script:
1. Looks up the geometry name
2. Finds fixture PNGs in impl/test/fixtures/tuning/<geometry>/
3. Generates a test manifest (one scene per compatible camera preset)
4. Renders the review clip (normal camera angles)
5. Renders the debug observer clip (third-person orbit)
6. Prints paths to both videos

This eliminates manual manifest creation and rendering for tuning nodes.
"""

import json
import os
import subprocess
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

# Node ID -> geometry name mapping
# Original geometry tuning nodes
NODE_GEOMETRY = {
    "OBJ-059": "stage",
    "OBJ-060": "tunnel",
    "OBJ-061": "canyon",
    "OBJ-062": "flyover",
    "OBJ-063": "diorama",
    "OBJ-064": "portal",
    "OBJ-065": "panorama",
    "OBJ-066": "close_up",
    # New OBJ-200+ geometry tuning nodes
    "OBJ-202": "physics_camera_profiles",  # Named physics camera profiles
    "OBJ-203": "cylindrical_backdrop",      # Cylindrical backdrop geometry
    "OBJ-204": "sky_dome",                  # Spherical sky dome geometry
    "OBJ-207": "cavern",                   # Underground/cavern scene geometry
    "OBJ-208": "vertical_shaft",            # Vertical shaft transition geometry
    "OBJ-209": "cylindrical_backdrop",      # Orbit camera tested against cylindrical backdrop
    "OBJ-210": "vertical_camera",          # Vertical descent/ascent camera paths
    "OBJ-211": "cylindrical_backdrop",      # Whip pan camera tested against cylindrical backdrop
    "OBJ-214": "cross_environment",        # Cross-environment scene transitions
    "OBJ-215": "long_take",                # Long take / oner mode
    "OBJ-217": "fpv_drone",                # FPV drone camera presets
}

# Geometry -> compatible cameras for the review manifest
GEOMETRY_CAMERAS = {
    # Original geometries
    "stage":    ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "tunnel":   ["static", "tunnel_push_forward", "gentle_float"],
    "canyon":   ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "flyover":  ["flyover_glide", "gentle_float"],
    "diorama":  ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "portal":   ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "panorama": ["static", "gentle_float"],
    "close_up": ["static", "gentle_float"],
    # New geometries — cameras will be added as they're implemented
    "cylindrical_backdrop":   ["static", "slow_push_forward", "gentle_float", "dramatic_push"],
    "sky_dome":               ["static", "gentle_float", "slow_push_forward"],
    "cavern":                 ["static", "slow_push_forward", "gentle_float"],  # fpv_cinematic not yet registered
    "vertical_shaft":         ["vertical_descent", "spiral_descent", "vertical_ascent"],
    "physics_camera_profiles": ["static", "fpv_aggressive", "fpv_cinematic"],
    "orbit_camera":           ["static", "orbit"],
    "vertical_camera":        ["static", "vertical_descent", "vertical_ascent"],
    "whip_pan":               ["static", "whip_pan"],
    "cross_environment":      ["static", "slow_push_forward"],
    "long_take":              ["static", "slow_push_forward"],
    "fpv_drone":              ["static", "fpv_aggressive", "fpv_cinematic"],
}


def find_fixture_pngs(fixture_dir: Path) -> dict[str, str]:
    """Find slot PNGs in the fixture directory. Returns {slot_name: relative_path}."""
    pngs = {}
    for png in sorted(fixture_dir.glob("*.png")):
        # Use the filename stem as the slot name (e.g., "backdrop.png" -> "backdrop")
        # Skip variants like "backdrop_blue.png" — prefer the base name
        name = png.stem
        if "_" in name and name.split("_")[0] in pngs:
            continue  # Skip variant if base already found
        # Only add if it looks like a slot name (no numeric suffix, etc.)
        pngs[name] = f"./{png.name}"
    return pngs


def find_slot_pngs(fixture_dir: Path, geometry_name: str) -> dict[str, str]:
    """Find the best PNG for each slot, preferring base names over variants."""
    all_pngs = {}
    for png in sorted(fixture_dir.glob("*.png")):
        all_pngs[png.stem] = png.name

    # Known slot names per geometry (from the geometry definitions)
    KNOWN_SLOTS = {
        "stage":    ["sky", "backdrop", "floor", "midground", "subject", "near_fg"],
        "tunnel":   ["sky", "floor", "ceiling", "left_wall", "right_wall", "end_wall", "subject"],
        "canyon":   ["sky", "left_wall", "right_wall", "floor", "end_wall", "subject"],
        "flyover":  ["sky", "ground", "landmark_far", "landmark_left", "landmark_right", "near_fg"],
        "diorama":  ["backdrop", "wing_left", "wing_right", "midground", "subject", "near_fg"],
        "portal":   ["frame_outer", "frame_mid", "frame_inner", "frame_deep", "backdrop", "near_fg"],
        "panorama": ["backdrop", "sky", "ground"],
        "close_up": ["backdrop", "subject"],
        # New geometries — slots will be finalized when code is implemented
        "cylindrical_backdrop":   ["panorama", "floor", "subject", "near_fg_1", "midground_1"],
        "sky_dome":               ["sky"],
        "cavern":                 ["ceiling", "floor", "left_wall", "right_wall", "end_wall", "subject"],
        "vertical_shaft":         ["surface", "sky_above", "shaft_north", "shaft_south", "shaft_east", "shaft_west", "shaft_floor"],
        "physics_camera_profiles": ["backdrop", "floor", "subject"],
        "orbit_camera":           ["backdrop", "floor", "subject"],
        "vertical_camera":        ["backdrop", "floor", "ceiling", "subject"],
        "whip_pan":               ["backdrop", "floor", "subject"],
        "cross_environment":      ["backdrop", "floor", "subject"],
        "long_take":              ["backdrop", "floor", "subject"],
        "fpv_drone":              ["backdrop", "floor", "subject", "near_fg"],
    }

    slots = KNOWN_SLOTS.get(geometry_name, [])
    result = {}
    for slot in slots:
        if slot in all_pngs:
            result[slot] = f"./{all_pngs[slot]}"
    return result


def generate_manifest(geometry: str, cameras: list[str], planes: dict[str, str]) -> dict:
    """Generate a test manifest with one scene per camera preset."""
    scenes = []
    t = 0.0
    for i, camera in enumerate(cameras):
        duration = 5.0 if camera == "static" else 8.0
        scene = {
            "id": f"{geometry}_{camera}",
            "duration": duration,
            "start_time": t,
            "geometry": geometry,
            "camera": camera,
            "planes": {k: {"src": v} for k, v in planes.items()},
        }
        if i > 0:
            scene["transition_in"] = {"type": "cut"}
        scenes.append(scene)
        t += duration

    return {
        "version": "3.0",
        "composition": {"width": 1280, "height": 720, "fps": 24},
        "scenes": scenes,
    }


def render(impl_dir: Path, manifest_path: str, output_path: str, assets_dir: str, material_side: str | None = None) -> bool:
    """Render a manifest to MP4. Returns True on success."""
    cmd = [
        "node", "dist/cli.js", "render",
        manifest_path,
        "-o", output_path,
        "-a", assets_dir,
        "--crf", "23",
        "--gpu", "hardware",
    ]
    if material_side:
        cmd.extend(["--material-side", material_side])
    print(f"  Rendering {Path(output_path).name}...")
    result = subprocess.run(cmd, cwd=impl_dir, capture_output=True, text=True, timeout=300)
    if result.returncode != 0:
        print(f"  ERROR: {result.stderr.strip()}")
        return False
    # Extract the success line
    for line in result.stdout.strip().split("\n"):
        if "Rendered" in line or "✓" in line:
            print(f"  {line.strip()}")
    return True


def combine_split_screen(
    impl_dir: Path, review_path: str, debug_path: str, output_path: str
) -> bool:
    """Stack review (top) and debug (bottom) into a single split-screen video.

    Uses ffmpeg vstack filter. Both inputs are scaled to 1280x360 (half height)
    then stacked to produce 1280x720 output.
    """
    ffmpeg = str(impl_dir / "node_modules" / "ffmpeg-static" / "ffmpeg")
    if not Path(ffmpeg).exists():
        # Fallback to system ffmpeg
        ffmpeg = "ffmpeg"

    cmd = [
        ffmpeg,
        "-i", review_path,
        "-i", debug_path,
        "-filter_complex",
        "[0:v][1:v]vstack=inputs=2",
        "-c:v", "libx264",
        "-crf", "23",
        "-shortest",
        "-y",
        output_path,
    ]
    print(f"  Combining split-screen: {Path(output_path).name}...")
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    if result.returncode != 0:
        print(f"  ERROR combining: {result.stderr[:300]}")
        return False
    size_kb = Path(output_path).stat().st_size / 1024
    print(f"  Split-screen: {output_path} ({size_kb:.1f} KB)")
    return True


def _generate_transition_manifest(fixture_dir: Path) -> dict:
    """Generate a transition test manifest: 4 scenes with crossfade, dip_to_black, and cut."""
    stage_dir = fixture_dir / "stage"
    planes_a = {"backdrop": {"src": "./stage/backdrop_blue.png"}, "floor": {"src": "./stage/floor_gray.png"}, "subject": {"src": "./stage/subject_red.png"}}
    planes_b = {"backdrop": {"src": "./stage/backdrop_red.png"}, "floor": {"src": "./stage/floor_brown.png"}, "subject": {"src": "./stage/subject_green.png"}}
    planes_c = {"backdrop": {"src": "./stage/backdrop_green.png"}, "floor": {"src": "./stage/floor_dark.png"}, "subject": {"src": "./stage/subject_yellow.png"}}
    planes_d = {"backdrop": {"src": "./stage/backdrop_yellow.png"}, "floor": {"src": "./stage/floor_yellow.png"}, "subject": {"src": "./stage/subject_purple.png"}}

    return {
        "version": "3.0",
        "composition": {"width": 1280, "height": 720, "fps": 24},
        "scenes": [
            {"id": "scene_cf_a", "duration": 4.0, "start_time": 0.0, "geometry": "stage", "camera": "slow_push_forward",
             "transition_out": {"type": "crossfade", "duration": 1.0}, "planes": planes_a},
            {"id": "scene_cf_b", "duration": 4.0, "start_time": 3.0, "geometry": "stage", "camera": "slow_push_forward",
             "transition_in": {"type": "crossfade", "duration": 1.0},
             "transition_out": {"type": "dip_to_black", "duration": 0.75}, "planes": planes_b},
            {"id": "scene_dip_c", "duration": 4.0, "start_time": 7.0, "geometry": "stage", "camera": "slow_push_forward",
             "transition_in": {"type": "dip_to_black", "duration": 0.75},
             "transition_out": {"type": "cut"}, "planes": planes_c},
            {"id": "scene_cut_d", "duration": 4.0, "start_time": 11.0, "geometry": "stage", "camera": "slow_push_forward",
             "transition_in": {"type": "cut"}, "planes": planes_d},
        ],
    }


def render_tuning_node(node_id: str, impl_dir: Path = Path("./impl")) -> tuple[str, str, str]:
    """
    Auto-render review + debug + combined split-screen clips for a tuning node.
    Handles geometry nodes, validation nodes, and integration test nodes.

    Returns (review_path, debug_path, combined_path) or ("", "", "") on failure.
    """
    # Dispatch validation/integration test nodes to specialized handlers
    if node_id in ("OBJ-067", "OBJ-068", "OBJ-069", "OBJ-216", "OBJ-219"):
        return _render_validation_node(node_id, impl_dir)

    geometry = NODE_GEOMETRY.get(node_id)
    if not geometry:
        print(f"ERROR: Unknown tuning node {node_id}")
        return "", "", ""

    # Per-node camera overrides — when a camera-focused node tests against an existing geometry
    NODE_CAMERA_OVERRIDES = {
        "OBJ-209": ["orbit"],  # test orbit camera in cylindrical backdrop
        "OBJ-211": ["whip_pan_right", "whip_pan_left", "whip_pan_reveal"],
    }
    cameras = NODE_CAMERA_OVERRIDES.get(node_id, GEOMETRY_CAMERAS.get(geometry, ["static"]))
    fixture_dir = impl_dir / "test" / "fixtures" / "tuning" / geometry

    if not fixture_dir.exists():
        print(f"ERROR: No fixture directory: {fixture_dir}")
        return "", "", ""

    # Find slot PNGs
    planes = find_slot_pngs(fixture_dir, geometry)
    if not planes:
        print(f"ERROR: No fixture PNGs found in {fixture_dir}")
        return "", "", ""

    print(f"  Geometry: {geometry}")
    print(f"  Cameras: {', '.join(cameras)}")
    print(f"  Planes: {', '.join(planes.keys())}")

    # Generate review manifest
    review_manifest = generate_manifest(geometry, cameras, planes)
    review_manifest_path = fixture_dir / f"{geometry}-review-manifest.json"
    review_manifest_path.write_text(json.dumps(review_manifest, indent=2))

    # Mirror the review manifest exactly but swap camera to debug_observer.
    # This ensures the debug shows the same scenes, planes, and camera presets
    # as the review, just viewed from the third-person observer angle with
    # a frustum wireframe tracking the review camera.
    debug_manifest = json.loads(json.dumps(review_manifest))  # deep copy

    # Custom orbit centers for non-horizontal geometries
    GEOMETRY_ORBIT_OVERRIDES = {
        "vertical_shaft": {"orbitCenter": [0, -12, 0], "lookAtTarget": [0, -7.5, 0]},
    }
    orbit_override = GEOMETRY_ORBIT_OVERRIDES.get(geometry, {})

    for scene in debug_manifest["scenes"]:
        original_camera = scene["camera"]
        scene["camera"] = "debug_observer"
        scene["camera_params"] = {"visualize_camera": original_camera, **orbit_override}
    debug_manifest_path = fixture_dir / f"{geometry}-debug-manifest.json"
    debug_manifest_path.write_text(json.dumps(debug_manifest, indent=2))

    # Render paths — 5 videos
    review_mp4 = fixture_dir / f"{geometry}-review.mp4"
    debug_double_mp4 = fixture_dir / f"{geometry}-debug.mp4"
    debug_front_mp4 = fixture_dir / f"{geometry}-debug-frontside.mp4"
    combined_double_mp4 = fixture_dir / f"{geometry}-combined.mp4"
    combined_front_mp4 = fixture_dir / f"{geometry}-combined-frontside.mp4"
    rel_fixture = str(fixture_dir.relative_to(impl_dir))

    # 1. Render review clip (DoubleSide — production default)
    ok_review = render(
        impl_dir,
        str(review_manifest_path.relative_to(impl_dir)),
        str(review_mp4.relative_to(impl_dir)),
        rel_fixture,
    )

    # 2. Render debug clip — DoubleSide (all planes visible from both sides)
    ok_debug_double = render(
        impl_dir,
        str(debug_manifest_path.relative_to(impl_dir)),
        str(debug_double_mp4.relative_to(impl_dir)),
        rel_fixture,
    )

    # 3. Render debug clip — FrontSide (single-sided, back of planes invisible)
    ok_debug_front = render(
        impl_dir,
        str(debug_manifest_path.relative_to(impl_dir)),
        str(debug_front_mp4.relative_to(impl_dir)),
        rel_fixture,
        material_side="front",
    )

    # 4. Combined split-screen: review (top) + debug DoubleSide (bottom)
    ok_combined_double = False
    if ok_review and ok_debug_double:
        ok_combined_double = combine_split_screen(
            impl_dir, str(review_mp4), str(debug_double_mp4), str(combined_double_mp4)
        )

    # 5. Combined split-screen: review (top) + debug FrontSide (bottom)
    ok_combined_front = False
    if ok_review and ok_debug_front:
        ok_combined_front = combine_split_screen(
            impl_dir, str(review_mp4), str(debug_front_mp4), str(combined_front_mp4)
        )

    print(f"\n  Review video:       {review_mp4 if ok_review else 'FAILED'}")
    print(f"  Debug (DoubleSide): {debug_double_mp4 if ok_debug_double else 'FAILED'}")
    print(f"  Debug (FrontSide):  {debug_front_mp4 if ok_debug_front else 'FAILED'}")
    print(f"  Combined (double):  {combined_double_mp4 if ok_combined_double else 'FAILED'}")
    print(f"  Combined (front):   {combined_front_mp4 if ok_combined_front else 'FAILED'}")

    return str(review_mp4) if ok_review else "", str(debug_double_mp4) if ok_debug_double else "", str(combined_double_mp4) if ok_combined_double else ""


def _render_validation_node(node_id: str, impl_dir: Path) -> tuple[str, str, str]:
    """Render review + debug + combined for validation nodes (OBJ-067/068/069).

    These nodes test across geometries/transitions, so they use custom manifests
    but follow the same 3-video pattern as geometry nodes.
    """
    fixture_dir = impl_dir / "test" / "fixtures" / "tuning" / "transitions"
    output_dir = impl_dir / "test" / "output" / node_id.split("-")[1]  # e.g., "068"
    output_dir.mkdir(parents=True, exist_ok=True)

    if node_id == "OBJ-219":
        # 45s oner integration test
        print(f"  Node: {node_id} (45s oner integration test)")
        oner_dir = impl_dir / "test" / "fixtures" / "oner-219"
        manifest_path = oner_dir / "manifest.json"
        if not manifest_path.exists():
            print(f"ERROR: No OBJ-219 manifest at {manifest_path}")
            return "", "", ""
        review_manifest = json.loads(manifest_path.read_text())

        debug_manifest = json.loads(json.dumps(review_manifest))
        for scene in debug_manifest.get("scenes", []):
            original_camera = scene.get("camera", "slow_push_forward")
            scene["camera"] = "debug_observer"
            scene["camera_params"] = {
                "visualize_camera": original_camera,
                "orbitCenter": [0, 0, -5],
                "lookAtTarget": [0, 0, -5],
                "orbitRadius": 8,
                "elevationOffset": 4,
            }
        debug_manifest_path = oner_dir / "obj-219-debug-manifest.json"
        debug_manifest_path.write_text(json.dumps(debug_manifest, indent=2))

        review_mp4 = oner_dir / "obj-219-review.mp4"
        debug_double_mp4 = oner_dir / "obj-219-debug.mp4"
        debug_front_mp4 = oner_dir / "obj-219-debug-frontside.mp4"
        combined_double_mp4 = oner_dir / "obj-219-combined.mp4"
        combined_front_mp4 = oner_dir / "obj-219-combined-frontside.mp4"
        # Manifest paths are relative to impl/ root (e.g., ./test/fixtures/oner-219/...)
        rel_root = "."

        ok_review = render(impl_dir, str(manifest_path.relative_to(impl_dir)), str(review_mp4.relative_to(impl_dir)), rel_root)
        ok_debug_double = render(impl_dir, str(debug_manifest_path.relative_to(impl_dir)), str(debug_double_mp4.relative_to(impl_dir)), rel_root)
        ok_debug_front = render(impl_dir, str(debug_manifest_path.relative_to(impl_dir)), str(debug_front_mp4.relative_to(impl_dir)), rel_root, material_side="front")

        ok_combined_double = False
        if ok_review and ok_debug_double:
            ok_combined_double = combine_split_screen(impl_dir, str(review_mp4), str(debug_double_mp4), str(combined_double_mp4))
        ok_combined_front = False
        if ok_review and ok_debug_front:
            ok_combined_front = combine_split_screen(impl_dir, str(review_mp4), str(debug_front_mp4), str(combined_front_mp4))

        print(f"\n  Review video:       {review_mp4 if ok_review else 'FAILED'}")
        print(f"  Debug (DoubleSide): {debug_double_mp4 if ok_debug_double else 'FAILED'}")
        print(f"  Debug (FrontSide):  {debug_front_mp4 if ok_debug_front else 'FAILED'}")
        print(f"  Combined (double):  {combined_double_mp4 if ok_combined_double else 'FAILED'}")
        print(f"  Combined (front):   {combined_front_mp4 if ok_combined_front else 'FAILED'}")

        return str(review_mp4) if ok_review else "", str(debug_double_mp4) if ok_debug_double else "", str(combined_double_mp4) if ok_combined_double else ""
    elif node_id == "OBJ-216":
        # 3-scene narrative integration test — uses the pre-built manifest
        print(f"  Node: {node_id} (3-scene integration test)")
        e2e_dir = impl_dir / "test" / "fixtures" / "e2e" / "obj-216"
        manifest_path = e2e_dir / "manifest.json"
        if not manifest_path.exists():
            print(f"ERROR: No OBJ-216 manifest at {manifest_path}")
            return "", "", ""
        review_manifest = json.loads(manifest_path.read_text())

        # Build debug manifest: replace each scene's camera with debug_observer
        debug_manifest = json.loads(json.dumps(review_manifest))
        for scene in debug_manifest["scenes"]:
            original_camera = scene.get("camera", "slow_push_forward")
            scene["camera"] = "debug_observer"
            # Replace camera_params with just visualize marker + orbit overrides for vertical_shaft
            params = {"visualize_camera": original_camera}
            if scene.get("geometry") == "vertical_shaft":
                params["orbitCenter"] = [0, -12, 0]
                params["lookAtTarget"] = [0, -7.5, 0]
            scene["camera_params"] = params
        debug_manifest_path = e2e_dir / "obj-216-debug-manifest.json"
        debug_manifest_path.write_text(json.dumps(debug_manifest, indent=2))

        # Render paths
        review_mp4 = e2e_dir / "obj-216-review.mp4"
        debug_double_mp4 = e2e_dir / "obj-216-debug.mp4"
        debug_front_mp4 = e2e_dir / "obj-216-debug-frontside.mp4"
        combined_double_mp4 = e2e_dir / "obj-216-combined.mp4"
        combined_front_mp4 = e2e_dir / "obj-216-combined-frontside.mp4"
        rel_e2e = str(e2e_dir.relative_to(impl_dir))

        ok_review = render(
            impl_dir,
            str(manifest_path.relative_to(impl_dir)),
            str(review_mp4.relative_to(impl_dir)),
            rel_e2e,
        )
        ok_debug_double = render(
            impl_dir,
            str(debug_manifest_path.relative_to(impl_dir)),
            str(debug_double_mp4.relative_to(impl_dir)),
            rel_e2e,
        )
        ok_debug_front = render(
            impl_dir,
            str(debug_manifest_path.relative_to(impl_dir)),
            str(debug_front_mp4.relative_to(impl_dir)),
            rel_e2e,
            material_side="front",
        )

        ok_combined_double = False
        if ok_review and ok_debug_double:
            ok_combined_double = combine_split_screen(
                impl_dir, str(review_mp4), str(debug_double_mp4), str(combined_double_mp4)
            )
        ok_combined_front = False
        if ok_review and ok_debug_front:
            ok_combined_front = combine_split_screen(
                impl_dir, str(review_mp4), str(debug_front_mp4), str(combined_front_mp4)
            )

        print(f"\n  Review video:       {review_mp4 if ok_review else 'FAILED'}")
        print(f"  Debug (DoubleSide): {debug_double_mp4 if ok_debug_double else 'FAILED'}")
        print(f"  Debug (FrontSide):  {debug_front_mp4 if ok_debug_front else 'FAILED'}")
        print(f"  Combined (double):  {combined_double_mp4 if ok_combined_double else 'FAILED'}")
        print(f"  Combined (front):   {combined_front_mp4 if ok_combined_front else 'FAILED'}")

        return str(review_mp4) if ok_review else "", str(debug_double_mp4) if ok_debug_double else "", str(combined_double_mp4) if ok_combined_double else ""
    elif node_id == "OBJ-068":
        # Transition validation: crossfade, dip_to_black, cut
        print(f"  Node: {node_id} (transition validation)")
        review_manifest = _generate_transition_manifest(fixture_dir)
        geometry_for_debug = "stage"
        viz_camera = "slow_push_forward"
    elif node_id == "OBJ-067":
        # Cross-geometry: use stage with all camera presets as representative
        print(f"  Node: {node_id} (cross-geometry validation)")
        stage_dir = impl_dir / "test" / "fixtures" / "tuning" / "stage"
        planes = find_slot_pngs(stage_dir, "stage")
        review_manifest = generate_manifest("stage", GEOMETRY_CAMERAS["stage"], planes)
        # Fix paths to be relative to transitions dir
        for scene in review_manifest["scenes"]:
            for slot in scene["planes"].values():
                slot["src"] = slot["src"].replace("./", "../stage/")
        geometry_for_debug = "stage"
        viz_camera = "slow_push_forward"
    elif node_id == "OBJ-069":
        # Edge reveal: use stage with push forward (most likely to reveal edges)
        print(f"  Node: {node_id} (edge reveal validation)")
        stage_dir = impl_dir / "test" / "fixtures" / "tuning" / "stage"
        planes = find_slot_pngs(stage_dir, "stage")
        review_manifest = generate_manifest("stage", ["slow_push_forward", "slow_pull_back"], planes)
        for scene in review_manifest["scenes"]:
            for slot in scene["planes"].values():
                slot["src"] = slot["src"].replace("./", "../stage/")
        geometry_for_debug = "stage"
        viz_camera = "slow_push_forward"
    else:
        print(f"ERROR: Unknown validation node {node_id}")
        return "", "", ""

    total_duration = sum(s["duration"] for s in review_manifest["scenes"])

    # Write manifests
    review_manifest_path = output_dir / f"{node_id.lower()}-review-manifest.json"
    review_manifest_path.write_text(json.dumps(review_manifest, indent=2))

    # Mirror the review manifest exactly but swap camera to debug_observer
    # This ensures the debug shows the same scenes, planes, and transitions
    debug_manifest = json.loads(json.dumps(review_manifest))  # deep copy
    for scene in debug_manifest["scenes"]:
        original_camera = scene["camera"]
        scene["camera"] = "debug_observer"
        scene["camera_params"] = {"visualize_camera": original_camera}
    debug_manifest_path = output_dir / f"{node_id.lower()}-debug-manifest.json"
    debug_manifest_path.write_text(json.dumps(debug_manifest, indent=2))

    # Render paths
    review_mp4 = output_dir / f"{node_id.lower()}-review.mp4"
    debug_mp4 = output_dir / f"{node_id.lower()}-debug.mp4"
    combined_mp4 = output_dir / f"{node_id.lower()}-combined.mp4"

    # For transitions, assets dir is the transitions fixture dir
    assets_rel = str(fixture_dir.relative_to(impl_dir))

    ok1 = render(impl_dir, str(review_manifest_path.relative_to(impl_dir)),
                 str(review_mp4.relative_to(impl_dir)), assets_rel)
    ok2 = render(impl_dir, str(debug_manifest_path.relative_to(impl_dir)),
                 str(debug_mp4.relative_to(impl_dir)), assets_rel)

    ok3 = False
    if ok1 and ok2:
        ok3 = combine_split_screen(impl_dir, str(review_mp4), str(debug_mp4), str(combined_mp4))

    review_result = str(review_mp4) if ok1 else ""
    debug_result = str(debug_mp4) if ok2 else ""
    combined_result = str(combined_mp4) if ok3 else ""

    if review_result:
        print(f"\n  Review video:  {review_result}")
    if debug_result:
        print(f"  Debug video:   {debug_result}")
    if combined_result:
        print(f"  Combined:      {combined_result}")

    return review_result, debug_result, combined_result


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python render_tuning.py <NODE_ID>")
        print("  e.g.: python render_tuning.py OBJ-065")
        sys.exit(1)

    node_id = sys.argv[1]
    review, debug, combined = render_tuning_node(node_id)
    if not review:
        sys.exit(1)
