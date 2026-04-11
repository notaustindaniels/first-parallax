/**
 * Validation utilities for camera path presets and camera params.
 *
 * Used during development/testing — NOT runtime manifest validation.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */
import type { CameraPathPreset, CameraParams } from './types.js';
/**
 * Validates that a CameraPathPreset satisfies its own internal contract.
 *
 * @param preset - The preset to validate.
 * @returns Array of validation error strings. Empty array = valid.
 */
export declare function validateCameraPathPreset(preset: CameraPathPreset): readonly string[];
/**
 * Validates CameraParams from a manifest scene.
 *
 * @param params - The params to validate. undefined treated as all-defaults (valid).
 * @returns Array of validation error strings. Empty array = valid.
 */
export declare function validateCameraParams(params: CameraParams | undefined): readonly string[];
//# sourceMappingURL=validate.d.ts.map