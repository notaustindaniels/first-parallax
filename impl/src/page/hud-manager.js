// src/page/hud-manager.js
// OBJ-043 — Page-side HUD layer manager.
// Creates HTML/CSS overlay elements on top of the Three.js canvas.
// HUD elements are NOT part of the Three.js scene graph (AP-07 compliance).
// They are viewport-pinned and unaffected by camera changes.

const HUD_CONTAINER_ID = 'depthkit-hud-container';

/** @type {string[]} Currently active HUD element IDs in insertion order */
let _activeIds = [];

/**
 * Get the anchor CSS properties for a given anchor position.
 * Returns an object of CSS properties to apply to the wrapper div
 * that positions the HUD element within the container.
 */
function getAnchorStyles(anchor, viewportWidth, viewportHeight) {
  const a = anchor || 'bottom-center';
  const styles = {
    position: 'absolute',
    display: 'flex',
  };

  // Vertical
  if (a.startsWith('top')) {
    styles.top = '0';
    styles.alignItems = 'flex-start';
  } else if (a.startsWith('bottom')) {
    styles.bottom = '0';
    styles.alignItems = 'flex-end';
  } else {
    // center-*
    styles.top = '50%';
    styles.transform = 'translateY(-50%)';
    styles.alignItems = 'center';
  }

  // Horizontal
  if (a.endsWith('-left') || a === 'center-left') {
    styles.left = '0';
    styles.justifyContent = 'flex-start';
  } else if (a.endsWith('-right') || a === 'center-right') {
    styles.right = '0';
    styles.justifyContent = 'flex-end';
  } else {
    // *-center or 'center'
    styles.left = '50%';
    if (styles.transform) {
      styles.transform = 'translate(-50%, -50%)';
    } else {
      styles.transform = 'translateX(-50%)';
    }
    styles.justifyContent = 'center';
  }

  return styles;
}

/**
 * Apply HUD style properties to a DOM element.
 */
function applyHUDStyle(el, style) {
  // Defaults
  el.style.color = '#ffffff';
  el.style.fontSize = '24px';
  el.style.fontFamily = 'sans-serif';
  el.style.boxSizing = 'border-box';
  el.style.wordWrap = 'break-word';
  el.style.overflowWrap = 'break-word';
  el.style.whiteSpace = 'pre-wrap';

  if (!style) return;

  if (style.fontFamily !== undefined) el.style.fontFamily = style.fontFamily;
  if (style.fontSize !== undefined) el.style.fontSize = style.fontSize + 'px';
  if (style.fontWeight !== undefined) el.style.fontWeight = style.fontWeight;
  if (style.color !== undefined) el.style.color = style.color;
  if (style.backgroundColor !== undefined) el.style.backgroundColor = style.backgroundColor;
  if (style.padding !== undefined) el.style.padding = style.padding;
  if (style.borderRadius !== undefined) el.style.borderRadius = style.borderRadius + 'px';
  if (style.opacity !== undefined) el.style.opacity = String(style.opacity);
  if (style.textAlign !== undefined) el.style.textAlign = style.textAlign;
  if (style.maxWidth !== undefined) el.style.maxWidth = style.maxWidth + 'px';
  if (style.lineHeight !== undefined) el.style.lineHeight = String(style.lineHeight);
  if (style.textShadow !== undefined) el.style.textShadow = style.textShadow;
}

/**
 * Set up HUD elements over the canvas.
 * If a previous HUD exists, it is torn down first.
 *
 * @param {object} config - { elements, viewportWidth, viewportHeight }
 */
export function setupHUD(config) {
  const { elements, viewportWidth, viewportHeight } = config;

  // Tear down any existing HUD first
  teardownHUD();

  // Create the container
  const container = document.createElement('div');
  container.id = HUD_CONTAINER_ID;
  container.style.position = 'absolute';
  container.style.top = '0';
  container.style.left = '0';
  container.style.width = viewportWidth + 'px';
  container.style.height = viewportHeight + 'px';
  container.style.pointerEvents = 'none';
  container.style.overflow = 'hidden';
  container.style.zIndex = '10';

  _activeIds = [];

  for (const elem of elements) {
    const anchor = elem.anchor || 'bottom-center';
    const offsetX = elem.offsetX || 0;
    const offsetY = elem.offsetY || 0;

    // Create wrapper div for positioning
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-hud-id', elem.id);

    const anchorStyles = getAnchorStyles(anchor, viewportWidth, viewportHeight);
    for (const [prop, val] of Object.entries(anchorStyles)) {
      wrapper.style[prop] = val;
    }

    // Apply offsets: positive X = rightward, positive Y = downward
    // For right-anchored elements, offsetX shifts via right offset
    // For bottom-anchored elements, offsetY shifts via bottom offset
    if (offsetX !== 0 || offsetY !== 0) {
      // Horizontal offset: adjust the position property that's set
      if (anchor.endsWith('-right') || anchor === 'center-right') {
        // Element has right: 0, shift via right
        if (offsetX !== 0) wrapper.style.right = (-offsetX) + 'px';
      } else if (anchor.endsWith('-left') || anchor === 'center-left') {
        // Element has left: 0, shift via left
        if (offsetX !== 0) wrapper.style.left = offsetX + 'px';
      } else {
        // Center-horizontal: uses left: 50% + transform. Adjust via marginLeft
        if (offsetX !== 0) wrapper.style.marginLeft = offsetX + 'px';
      }

      // Vertical offset: adjust the position property that's set
      if (anchor.startsWith('bottom')) {
        // Element has bottom: 0, shift via bottom
        if (offsetY !== 0) wrapper.style.bottom = (-offsetY) + 'px';
      } else if (anchor.startsWith('top')) {
        // Element has top: 0, shift via top
        if (offsetY !== 0) wrapper.style.top = offsetY + 'px';
      } else {
        // Center-vertical: uses top: 50% + transform. Adjust via marginTop
        if (offsetY !== 0) wrapper.style.marginTop = offsetY + 'px';
      }
    }

    // Apply text/style properties directly to wrapper
    applyHUDStyle(wrapper, elem.style);

    // Set content as textContent to prevent XSS
    wrapper.textContent = elem.content;

    container.appendChild(wrapper);
    _activeIds.push(elem.id);
  }

  document.body.appendChild(container);
}

/**
 * Remove all HUD elements and the container from the DOM.
 * Idempotent — safe to call when no HUD exists.
 */
export function teardownHUD() {
  const container = document.getElementById(HUD_CONTAINER_ID);
  if (container) {
    container.parentNode.removeChild(container);
  }
  _activeIds = [];
}

/**
 * Update properties of an existing HUD element.
 * Supports updating opacity and content.
 *
 * @param {string} elementId - The HUD element's id
 * @param {object} updates - { opacity?: number, content?: string }
 */
export function updateHUDElement(elementId, updates) {
  const el = document.querySelector(`[data-hud-id="${elementId}"]`);
  if (!el) {
    // Graceful no-op for non-existent elements
    return;
  }

  if (updates.opacity !== undefined) {
    el.style.opacity = String(updates.opacity);
  }
  if (updates.content !== undefined) {
    el.textContent = updates.content;
  }
}

/**
 * Get the IDs of currently active HUD elements.
 *
 * @returns {string[]} Array of active HUD element IDs in insertion order
 */
export function getActiveHUDElements() {
  return [..._activeIds];
}
