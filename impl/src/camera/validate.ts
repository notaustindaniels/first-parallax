/**
 * Validation utilities for camera path presets and camera params.
 *
 * Used during development/testing — NOT runtime manifest validation.
 *
 * Isomorphic module — no Node.js-specific or browser-specific APIs.
 *
 * @module
 */

import type { CameraPathPreset, CameraParams, CameraFrameState } from './types.js';
import { isEasingName } from '../interpolation/easings.js';

const SNAKE_CASE_REGEX = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const TOLERANCE = 1e-6;
const SAMPLE_COUNT = 100;

/**
 * Checks if a number is finite (not NaN, not +/-Infinity).
 */
function isFiniteNumber(n: number): boolean {
  return Number.isFinite(n);
}

/**
 * Checks if all components of a Vec3 are finite.
 */
function isFiniteVec3(v: readonly [number, number, number]): boolean {
  return isFiniteNumber(v[0]) && isFiniteNumber(v[1]) && isFiniteNumber(v[2]);
}

/**
 * Compares two numbers within tolerance.
 */
function approxEqual(a: number, b: number, tol: number = TOLERANCE): boolean {
  return Math.abs(a - b) <= tol;
}

/**
 * Compares two CameraFrameStates within tolerance.
 * Returns an array of mismatch descriptions. Empty = match.
 */
function compareFrameStates(
  actual: CameraFrameState,
  expected: CameraFrameState,
  label: string
): string[] {
  const errors: string[] = [];

  for (let i = 0; i < 3; i++) {
    if (!approxEqual(actual.position[i], expected.position[i])) {
      errors.push(
        `${label}: position[${i}] mismatch: evaluate returned ${actual.position[i]}, expected ${expected.position[i]} (tolerance ${TOLERANCE})`
      );
    }
  }

  for (let i = 0; i < 3; i++) {
    if (!approxEqual(actual.lookAt[i], expected.lookAt[i])) {
      errors.push(
        `${label}: lookAt[${i}] mismatch: evaluate returned ${actual.lookAt[i]}, expected ${expected.lookAt[i]} (tolerance ${TOLERANCE})`
      );
    }
  }

  if (!approxEqual(actual.fov, expected.fov)) {
    errors.push(
      `${label}: fov mismatch: evaluate returned ${actual.fov}, expected ${expected.fov} (tolerance ${TOLERANCE})`
    );
  }

  return errors;
}

/**
 * Validates that a CameraPathPreset satisfies its own internal contract.
 *
 * @param preset - The preset to validate.
 * @returns Array of validation error strings. Empty array = valid.
 */
export function validateCameraPathPreset(
  preset: CameraPathPreset
): readonly string[] {
  const errors: string[] = [];

  // Check 8: name is non-empty, lowercase snake_case
  if (!preset.name || !SNAKE_CASE_REGEX.test(preset.name)) {
    errors.push(
      `name must be non-empty lowercase snake_case (regex: /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/), got '${preset.name}'`
    );
  }

  // Check 9: compatibleGeometries is non-empty
  if (!preset.compatibleGeometries || preset.compatibleGeometries.length === 0) {
    errors.push('compatibleGeometries must be non-empty');
  }

  // Check 10: defaultEasing is a valid EasingName
  if (!isEasingName(preset.defaultEasing)) {
    errors.push(
      `defaultEasing must be a valid EasingName, got '${preset.defaultEasing}'`
    );
  }

  // Check 5: recommendedOversizeFactor >= 1.0
  if (preset.oversizeRequirements.recommendedOversizeFactor < 1.0) {
    errors.push(
      `oversizeRequirements.recommendedOversizeFactor must be >= 1.0, got ${preset.oversizeRequirements.recommendedOversizeFactor}`
    );
  }

  // Check 7: displacement values >= 0
  if (preset.oversizeRequirements.maxDisplacementX < 0) {
    errors.push(
      `oversizeRequirements.maxDisplacementX must be >= 0, got ${preset.oversizeRequirements.maxDisplacementX}`
    );
  }
  if (preset.oversizeRequirements.maxDisplacementY < 0) {
    errors.push(
      `oversizeRequirements.maxDisplacementY must be >= 0, got ${preset.oversizeRequirements.maxDisplacementY}`
    );
  }
  if (preset.oversizeRequirements.maxDisplacementZ < 0) {
    errors.push(
      `oversizeRequirements.maxDisplacementZ must be >= 0, got ${preset.oversizeRequirements.maxDisplacementZ}`
    );
  }

  // Check 6: fovRange[0] <= fovRange[1], both in (0, 180)
  const [fovMin, fovMax] = preset.oversizeRequirements.fovRange;
  if (fovMin <= 0 || fovMin >= 180) {
    errors.push(
      `oversizeRequirements.fovRange[0] must be in (0, 180), got ${fovMin}`
    );
  }
  if (fovMax <= 0 || fovMax >= 180) {
    errors.push(
      `oversizeRequirements.fovRange[1] must be in (0, 180), got ${fovMax}`
    );
  }
  if (fovMin > fovMax) {
    errors.push(
      `oversizeRequirements.fovRange min (${fovMin}) must be <= max (${fovMax})`
    );
  }

  // Check 1: evaluate(0) matches defaultStartState
  try {
    const startState = preset.evaluate(0);
    errors.push(...compareFrameStates(startState, preset.defaultStartState, 'defaultStartState'));
  } catch (e) {
    errors.push(`evaluate(0) threw: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Check 2: evaluate(1) matches defaultEndState
  try {
    const endState = preset.evaluate(1);
    errors.push(...compareFrameStates(endState, preset.defaultEndState, 'defaultEndState'));
  } catch (e) {
    errors.push(`evaluate(1) threw: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Checks 3, 4, 11: Sample 100 evenly-spaced points in [0, 1]
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const t = i / SAMPLE_COUNT;
    try {
      const state = preset.evaluate(t);

      // Check 4: finite values
      if (!isFiniteVec3(state.position)) {
        errors.push(
          `evaluate(${t}): position contains non-finite values: [${state.position.join(', ')}]`
        );
      }
      if (!isFiniteVec3(state.lookAt)) {
        errors.push(
          `evaluate(${t}): lookAt contains non-finite values: [${state.lookAt.join(', ')}]`
        );
      }
      if (!isFiniteNumber(state.fov)) {
        errors.push(
          `evaluate(${t}): fov is non-finite: ${state.fov}`
        );
      }

      // Check 3: FOV in (0, 180)
      if (isFiniteNumber(state.fov)) {
        if (state.fov <= 0) {
          errors.push(`evaluate(${t}): fov must be > 0, got ${state.fov}`);
        }
        if (state.fov >= 180) {
          errors.push(`evaluate(${t}): fov must be < 180, got ${state.fov}`);
        }

        // Check 11: FOV within declared fovRange (tolerance 1e-6)
        if (fovMin > 0 && fovMin < 180 && fovMax > 0 && fovMax < 180 && fovMin <= fovMax) {
          if (state.fov < fovMin - TOLERANCE) {
            errors.push(
              `evaluate(${t}): fov ${state.fov} is below declared fovRange min ${fovMin} (tolerance ${TOLERANCE})`
            );
          }
          if (state.fov > fovMax + TOLERANCE) {
            errors.push(
              `evaluate(${t}): fov ${state.fov} is above declared fovRange max ${fovMax} (tolerance ${TOLERANCE})`
            );
          }
        }
      }
    } catch (e) {
      errors.push(`evaluate(${t}) threw: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return errors;
}

/**
 * Validates CameraParams from a manifest scene.
 *
 * @param params - The params to validate. undefined treated as all-defaults (valid).
 * @returns Array of validation error strings. Empty array = valid.
 */
export function validateCameraParams(
  params: CameraParams | undefined
): readonly string[] {
  if (params === undefined) {
    return [];
  }

  const errors: string[] = [];

  // Check 1: speed > 0 (if provided)
  if (params.speed !== undefined) {
    if (params.speed <= 0) {
      errors.push(`speed must be greater than 0, got ${params.speed}`);
    }
  }

  // Check 2: easing is a valid EasingName (if provided)
  if (params.easing !== undefined) {
    if (!isEasingName(params.easing)) {
      errors.push(
        `easing must be a valid EasingName, got '${params.easing}'. Valid names: linear, ease_in, ease_out, ease_in_out, ease_out_cubic, ease_in_out_cubic`
      );
    }
  }

  // Check 3: offset contains finite values (if provided)
  if (params.offset !== undefined) {
    if (!isFiniteVec3(params.offset)) {
      errors.push(
        `offset must contain finite values, got [${params.offset.join(', ')}]`
      );
    }
  }

  return errors;
}
