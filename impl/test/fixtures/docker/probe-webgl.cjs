// Probe WebGL renderer inside the container
const puppeteer = require('puppeteer');

async function main() {
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--use-gl=swiftshader',
    ],
  });

  const page = await browser.newPage();
  await page.goto('about:blank');

  const info = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { error: 'No WebGL context' };

    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugExt ? gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) : null;
    const vendor = debugExt ? gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL) : null;
    const version = gl.getParameter(gl.VERSION);
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxViewportDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);

    return {
      renderer,
      vendor,
      version,
      maxTextureSize,
      maxViewportDims: [maxViewportDims[0], maxViewportDims[1]],
    };
  });

  console.log(JSON.stringify(info, null, 2));
  await browser.close();
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
