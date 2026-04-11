// Test probeWebGLRenderer using actual bridge inside the container
import { PuppeteerBridge } from '../../dist/engine/puppeteer-bridge.js';
import { resolveRenderingConfig, probeWebGLRenderer } from '../../dist/engine/rendering-config.js';

async function main() {
  const config = resolveRenderingConfig('software');
  const bridge = new PuppeteerBridge({
    width: 320,
    height: 240,
    gpu: config.bridgeGpu,
    extraArgs: config.extraArgs,
  });

  try {
    await bridge.launch();
    const info = await probeWebGLRenderer(bridge);
    console.log(JSON.stringify(info, null, 2));
  } finally {
    await bridge.close();
  }
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
