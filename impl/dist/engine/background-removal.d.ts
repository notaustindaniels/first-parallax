import type { BackgroundRemovalOptions, BackgroundRemovalResult, SlotRemovalStrategy } from './background-removal-types.js';
import type { TextureMetadata } from './texture-types.js';
import type { SceneGeometry } from '../scenes/geometries/types.js';
export type { BackgroundRemovalMethod, BackgroundRemovalOptions, BackgroundRemovalResult, SlotRemovalStrategy, } from './background-removal-types.js';
/**
 * Returns whether background removal should be applied for a given slot type.
 * Uses the known transparent slot set as the source of truth.
 * Unknown slot types default to false (no removal).
 */
export declare function shouldRemoveBackground(slotType: string): boolean;
/**
 * Returns the removal strategy for a given slot type.
 */
export declare function getRemovalStrategy(slotType: string): SlotRemovalStrategy;
/**
 * Returns the removal strategy for a specific slot within a geometry definition.
 * Uses the geometry's PlaneSlot.transparent field as ground truth.
 */
export declare function getRemovalStrategyForGeometrySlot(geometry: SceneGeometry, slotName: string): SlotRemovalStrategy;
/**
 * Checks whether the 'rembg' Python command is available on the system PATH.
 * Caches the result to avoid repeated subprocess calls.
 */
export declare function isRembgAvailable(): Promise<boolean>;
/**
 * Checks whether the Sharp npm module can be dynamically imported.
 * Caches the result.
 */
export declare function isSharpAvailable(): Promise<boolean>;
/**
 * Resets availability caches. For testing only.
 */
export declare function _resetAvailabilityCache(): void;
/**
 * Removes background using the rembg Python subprocess.
 * Uses 'rembg i <input> <output>' CLI syntax.
 * Uses execFile (not exec) for security — no shell interpolation.
 */
export declare function removeBackgroundWithRembg(inputPath: string, outputPath: string, timeout?: number): Promise<BackgroundRemovalResult>;
/**
 * Removes background using Sharp chroma key (color-based removal).
 * Reads image pixels, makes pixels within `threshold` distance of `color`
 * transparent, and writes a PNG output.
 */
export declare function removeBackgroundWithChromaKey(inputPath: string, outputPath: string, options?: {
    color: string;
    threshold?: number;
}): Promise<BackgroundRemovalResult>;
/**
 * Removes background from an image using the specified or default method.
 * If method is 'rembg' and rembg is unavailable, falls back to 'chroma_key'.
 */
export declare function removeBackground(inputPath: string, outputPath: string, options?: BackgroundRemovalOptions): Promise<BackgroundRemovalResult>;
/**
 * Processes an image for a specific slot type, applying background removal
 * if the slot type requires transparency.
 *
 * - For opaque slots (sky, floor, walls, etc.): copies input to output, returns method='none'.
 * - For transparent slots (subject, near_fg, etc.): checks if image already has alpha;
 *   if yes, skips removal; if no, applies removal using the best available method.
 */
export declare function processImageForSlot(inputPath: string, outputPath: string, slotType: string, options?: BackgroundRemovalOptions): Promise<BackgroundRemovalResult>;
/**
 * Accepts a TextureMetadata object (from OBJ-015) to determine if
 * background removal should be skipped based on existing alpha.
 * This bridges OBJ-052 with OBJ-015's alpha detection.
 */
export declare function processImageForSlotWithMetadata(inputPath: string, outputPath: string, slotType: string, textureMetadata?: TextureMetadata, options?: BackgroundRemovalOptions): Promise<BackgroundRemovalResult>;
//# sourceMappingURL=background-removal.d.ts.map