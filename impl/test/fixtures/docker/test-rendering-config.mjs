// Test resolveRenderingConfig inside the container
import { resolveRenderingConfig } from '../../dist/engine/rendering-config.js';

const config = resolveRenderingConfig('software');
console.log(JSON.stringify({
  bridgeGpu: config.bridgeGpu,
  resolvedMode: config.resolvedMode,
  requestedMode: config.requestedMode,
  extraArgs: config.extraArgs,
}, null, 2));
