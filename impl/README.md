# depthkit

## Overview

depthkit is a custom, zero-license Node.js video engine that renders 2.5D parallax video from declarative JSON scene manifests. It uses Puppeteer to load a Three.js WebGL canvas in headless Chromium, deterministically steps through frames using a virtualized clock, and pipes pixel buffers directly into FFmpeg to encode the final MP4.

## Prerequisites

- **Node.js >= 18** — required for stable ESM support and built-in fetch.
- **Puppeteer/Chromium** — Puppeteer downloads Chromium automatically on `npm install`. In Docker/CI environments, set `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true` and ensure Chromium is available in the container image.
- **FFmpeg** — bundled via `ffmpeg-static`. To use a system-installed FFmpeg instead, set `FFMPEG_PATH=/path/to/ffmpeg`.

## Quick Start

```bash
npm install
npm run build
npx depthkit --help
```

## Development

```bash
npm run dev       # Watch mode TypeScript compilation
npm test          # Run all tests
npm run test:unit # Run unit tests only
npm run typecheck # Type-check without emitting
npm run lint      # Lint source files
```

<!-- TODO: Expand with usage examples, manifest authoring guide, and API documentation -->
