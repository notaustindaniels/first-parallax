import { generateReferenceManifest } from "./dist/benchmark/runner.js";
import { createRegistry } from "./dist/manifest/schema.js";
import { loadManifest } from "./dist/manifest/loader.js";

// Create a registry with stage geometry and slow_push_forward camera
const registry = createRegistry();

registry.registerGeometry({
  name: "stage",
  slots: {
    sky: { required: false, description: "Sky" },
    backdrop: { required: true, description: "Backdrop" },
    floor: { required: true, description: "Floor" },
    midground: { required: false, description: "Midground" },
    subject: { required: true, description: "Subject" },
    near_fg: { required: false, description: "Near fg" },
  },
  compatibleCameras: ["slow_push_forward", "static"],
  defaultCamera: "slow_push_forward",
});

registry.registerCamera({
  name: "slow_push_forward",
  compatibleGeometries: ["stage"],
  supportsFovAnimation: false,
});

const manifest = generateReferenceManifest();
console.log("Generated manifest version:", manifest.version);

const result = loadManifest(manifest, registry);
if (result.success) {
  console.log("PASS: Manifest validation succeeded");
  console.log("Warnings:", result.warnings.length);
  for (const w of result.warnings) {
    console.log("  Warning:", w.code, w.message);
  }
} else {
  console.log("FAIL: Manifest validation failed");
  for (const e of result.errors) {
    console.log("  Error:", e.code, e.message, e.severity, e.path);
  }
}
