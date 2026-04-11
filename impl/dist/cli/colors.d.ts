/**
 * Minimal ANSI color utilities for depthkit CLI.
 * No external dependencies — uses raw ANSI escape codes.
 *
 * @module
 */
/**
 * Sets whether color output is enabled globally.
 */
export declare function setColorEnabled(enabled: boolean): void;
/**
 * Returns whether color output is currently enabled.
 */
export declare function isColorEnabled(): boolean;
/** Red text (errors). */
export declare const red: (text: string) => string;
/** Green text (success). */
export declare const green: (text: string) => string;
/** Yellow text (warnings). */
export declare const yellow: (text: string) => string;
/** Cyan text (info). */
export declare const cyan: (text: string) => string;
/** Bold text. */
export declare const bold: (text: string) => string;
/** Dim text. */
export declare const dim: (text: string) => string;
//# sourceMappingURL=colors.d.ts.map