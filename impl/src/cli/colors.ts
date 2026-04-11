/**
 * Minimal ANSI color utilities for depthkit CLI.
 * No external dependencies — uses raw ANSI escape codes.
 *
 * @module
 */

let _colorEnabled = true;

/**
 * Sets whether color output is enabled globally.
 */
export function setColorEnabled(enabled: boolean): void {
  _colorEnabled = enabled;
}

/**
 * Returns whether color output is currently enabled.
 */
export function isColorEnabled(): boolean {
  return _colorEnabled;
}

function wrap(code: string, resetCode: string): (text: string) => string {
  return (text: string) => {
    if (!_colorEnabled) return text;
    return `\x1b[${code}m${text}\x1b[${resetCode}m`;
  };
}

/** Red text (errors). */
export const red = wrap('31', '39');

/** Green text (success). */
export const green = wrap('32', '39');

/** Yellow text (warnings). */
export const yellow = wrap('33', '39');

/** Cyan text (info). */
export const cyan = wrap('36', '39');

/** Bold text. */
export const bold = wrap('1', '22');

/** Dim text. */
export const dim = wrap('2', '22');
