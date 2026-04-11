/**
 * OBJ-051: Slot Prompt Registry
 *
 * The complete registry of prompt guidance for all geometry/slot
 * combinations. Zero runtime dependencies beyond standard JS built-ins.
 * Does NOT import from src/spatial/ or src/scenes/.
 */
import type { SlotPromptGuidance, SlotCacheCategory } from './types.js';
/**
 * The complete registry of prompt guidance for all geometry/slot combinations.
 */
export declare const SLOT_PROMPT_REGISTRY: ReadonlyMap<string, ReadonlyMap<string, SlotPromptGuidance>>;
/**
 * Resolves the prompt guidance for a specific geometry + slot combination.
 *
 * Resolution order:
 * 1. Geometry-specific entry for (geometryName, slotName).
 * 2. Default fallback for ('default', slotName).
 * 3. undefined if no guidance exists.
 */
export declare function resolvePromptGuidance(geometryName: string, slotName: string): SlotPromptGuidance | undefined;
/**
 * Returns prompt guidance for a given geometry, scoped to the provided slot names.
 */
export declare function getGuidanceForSlots(geometryName: string, slotNames: readonly string[]): ReadonlyMap<string, SlotPromptGuidance>;
/**
 * Returns the cache category for a given geometry + slot combination.
 */
export declare function getCacheCategory(geometryName: string, slotName: string): SlotCacheCategory | undefined;
//# sourceMappingURL=slot-prompt-registry.d.ts.map