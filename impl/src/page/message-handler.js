// src/page/message-handler.js
// Stub: Message protocol between Puppeteer orchestrator and browser page.
//
// OBJ-011 defines every message type crossing the Node.js/browser boundary:
// frame step commands, scene setup/teardown, texture loading signals, etc.
//
// Messages arrive via page.evaluate() calls from the Node.js orchestrator.
// The handler calls into window.depthkit methods (init, renderFrame, dispose).
//
// TODO: OBJ-011 — Full message protocol
export {};
