/**
 * depthkit — Library entry point.
 *
 * Re-exports the public API surface for programmatic consumers.
 *
 * @module
 */
// -- Re-exports from OBJ-035 (Orchestrator) --------------------------------
export { Orchestrator, OrchestratorError } from './engine/orchestrator.js';
// -- Re-exports from Library API (OBJ-047) --------------------------------
export { render, renderFile } from './api.js';
// -- Re-exports from shared registry --------------------------------
export { initRegistries } from './registry.js';
//# sourceMappingURL=index.js.map