#!/usr/bin/env node
// Quick verification for OBJ-061 canyon geometry tests
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const { getGeometry, isCameraCompatible, getRequiredSlotNames, getOptionalSlotNames, validateGeometryDefinition, getAllSlotNames } = await import(path.join(ROOT, 'dist/scenes/geometries/index.js'));

const canyon = getGeometry('canyon');
console.log('canyon defined:', !!canyon);
console.log('name:', canyon?.name);
console.log('slots:', Object.keys(canyon?.slots || {}));
console.log('required:', getRequiredSlotNames(canyon));
console.log('optional:', getOptionalSlotNames(canyon));
console.log('compatible cameras:', canyon?.compatible_cameras);
console.log('default camera:', canyon?.default_camera);
console.log('fog:', canyon?.fog);
console.log('preferred_aspect:', canyon?.preferred_aspect);
console.log('validation errors:', validateGeometryDefinition(canyon));

// Camera compatibility
console.log('static compatible:', isCameraCompatible(canyon, 'static'));
console.log('slow_push_forward compatible:', isCameraCompatible(canyon, 'slow_push_forward'));
console.log('slow_pull_back compatible:', isCameraCompatible(canyon, 'slow_pull_back'));
console.log('gentle_float compatible:', isCameraCompatible(canyon, 'gentle_float'));
console.log('tunnel_push_forward compatible:', isCameraCompatible(canyon, 'tunnel_push_forward'));
console.log('lateral_track_left compatible:', isCameraCompatible(canyon, 'lateral_track_left'));

// Camera presets
const { staticPreset } = await import(path.join(ROOT, 'dist/camera/presets/static.js'));
const { slowPushForward, slowPullBack } = await import(path.join(ROOT, 'dist/camera/presets/push_pull.js'));
const { gentleFloat } = await import(path.join(ROOT, 'dist/camera/presets/gentle_float.js'));
console.log('static name:', staticPreset.name, 'evaluate:', typeof staticPreset.evaluate);
console.log('push name:', slowPushForward.name, 'evaluate:', typeof slowPushForward.evaluate);
console.log('pull name:', slowPullBack.name, 'evaluate:', typeof slowPullBack.evaluate);
console.log('float name:', gentleFloat.name, 'evaluate:', typeof gentleFloat.evaluate);

// Test render imports
const { renderTestClip, resolveQualityDimensions, QUALITY_PRESETS } = await import(path.join(ROOT, 'dist/tools/test-render.js'));
console.log('renderTestClip:', typeof renderTestClip);
console.log('resolveQualityDimensions:', typeof resolveQualityDimensions);
console.log('QUALITY_PRESETS keys:', Object.keys(QUALITY_PRESETS));
console.log('QUALITY_PRESETS.review:', QUALITY_PRESETS.review);

// Tuning log schema
const { TuningLogSchema, TuningRoundSchema, countBudgetRounds } = await import(path.join(ROOT, 'dist/tools/tuning-log-schema.js'));
console.log('TuningLogSchema:', typeof TuningLogSchema?.parse);
console.log('TuningRoundSchema:', typeof TuningRoundSchema?.parse);
console.log('countBudgetRounds:', typeof countBudgetRounds);
