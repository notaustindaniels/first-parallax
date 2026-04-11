/**
 * OBJ-074 — Benchmark Asset Generator
 *
 * Generates solid-color PNG test images for the benchmark manifest
 * using only Node.js built-in `zlib` (no image library dependency).
 *
 * Each slot type gets a distinct color:
 *   sky      = deep blue    #001133  (RGB)
 *   backdrop = dark green   #003311  (RGB)
 *   midground = brown       #553311  (RGB)
 *   floor    = gray         #444444  (RGB)
 *   subject  = red          #CC0000  (RGBA — centered rectangle on transparent bg)
 *   near_fg  = semi-white   rgba(255,255,255,128) (RGBA — centered rectangle on transparent bg)
 *
 * Subject and near_fg use RGBA (color type 6) with alpha channels.
 * Others use RGB (color type 2) — opaque images.
 */
interface SlotColor {
    r: number;
    g: number;
    b: number;
    a?: number;
    hasAlpha: boolean;
}
/**
 * Returns the slot color definitions (for external reference).
 */
export declare function getSlotColors(): Readonly<Record<string, SlotColor>>;
/**
 * Generates solid-color PNG test images for the benchmark manifest
 * and writes them to the specified directory.
 *
 * Creates one image per unique slot type. Images are 1920x1080
 * solid-color PNGs constructed using Node.js `zlib`.
 *
 * @param outputDir - Directory to write images. Created if missing.
 * @returns Map of slot names to absolute file paths on disk.
 */
export declare function generateBenchmarkAssets(outputDir: string): Promise<Map<string, string>>;
export {};
//# sourceMappingURL=generate-assets.d.ts.map