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
NODE_GEOMETRY = {
    "OBJ-059": "stage",
    "OBJ-060": "tunnel",
    "OBJ-061": "canyon",
    "OBJ-062": "flyover",
    "OBJ-063": "diorama",
    "OBJ-064": "portal",
    "OBJ-065": "panorama",
    "OBJ-066": "close_up",
}

# Geometry -> compatible cameras for the review manifest
# Only include cameras that are implemented (not dramatic_push, crane_up, etc.)
GEOMETRY_CAMERAS = {
    "stage":    ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "tunnel":   ["static", "tunnel_push_forward", "gentle_float"],
    "canyon":   ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "flyover":  ["flyover_glide", "gentle_float"],
    "diorama":  ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "portal":   ["static", "slow_push_forward", "slow_pull_back", "gentle_float"],
    "panorama": ["static", "gentle_float"],
    "close_up": ["static", "gentle_float"],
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


def render(impl_dir: Path, manifest_path: str, output_path: str, assets_dir: str) -> bool:
    """Render a manifest to MP4. Returns True on success."""
    cmd = [
        "node", "dist/cli.js", "render",
        manifest_path,
        "-o", output_path,
        "-a", assets_dir,
        "--crf", "23",
        "--gpu", "hardware",
    ]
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
    Handles both geometry nodes (OBJ-059-066) and validation nodes (OBJ-067-069).

    Returns (review_path, debug_path, combined_path) or ("", "", "") on failure.
    """
    # Dispatch validation nodes to their specialized handlers
    if node_id in ("OBJ-067", "OBJ-068", "OBJ-069"):
        return _render_validation_node(node_id, impl_dir)

    geometry = NODE_GEOMETRY.get(node_id)
    if not geometry:
        print(f"ERROR: Unknown tuning node {node_id}")
        return "", "", "", ""

    cameras = GEOMETRY_CAMERAS.get(geometry, ["static"])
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
    for scene in debug_manifest["scenes"]:
        original_camera = scene["camera"]
        scene["camera"] = "debug_observer"
        scene["camera_params"] = {"visualize_camera": original_camera}
    debug_manifest_path = fixture_dir / f"{geometry}-debug-manifest.json"
    debug_manifest_path.write_text(json.dumps(debug_manifest, indent=2))

    # Render paths
    review_mp4 = fixture_dir / f"{geometry}-review.mp4"
    debug_mp4 = fixture_dir / f"{geometry}-debug.mp4"
    combined_mp4 = fixture_dir / f"{geometry}-combined.mp4"
    rel_fixture = str(fixture_dir.relative_to(impl_dir))

    # Render review clip
    ok1 = render(
        impl_dir,
        str(review_manifest_path.relative_to(impl_dir)),
        str(review_mp4.relative_to(impl_dir)),
        rel_fixture,
    )

    # Render debug clip
    ok2 = render(
        impl_dir,
        str(debug_manifest_path.relative_to(impl_dir)),
        str(debug_mp4.relative_to(impl_dir)),
        rel_fixture,
    )

    # Combine into split-screen (top: review, bottom: debug observer)
    ok3 = False
    if ok1 and ok2:
        ok3 = combine_split_screen(
            impl_dir, str(review_mp4), str(debug_mp4), str(combined_mp4)
        )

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


def _render_validation_node(node_id: str, impl_dir: Path) -> tuple[str, str, str]:
    """Render review + debug + combined for validation nodes (OBJ-067/068/069).

    These nodes test across geometries/transitions, so they use custom manifests
    but follow the same 3-video pattern as geometry nodes.
    """
    fixture_dir = impl_dir / "test" / "fixtures" / "tuning" / "transitions"
    output_dir = impl_dir / "test" / "output" / node_id.split("-")[1]  # e.g., "068"
    output_dir.mkdir(parents=True, exist_ok=True)

    if node_id == "OBJ-068":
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
        return "", "", "", ""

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
