import { formatRenderResult, formatValidationSuccess, formatValidationErrors } from '../../dist/cli/format.js';

const mockResult = {
  outputPath: '/tmp/test.mp4',
  totalFrames: 100,
  renderDurationMs: 5000,
  totalDurationMs: 6000,
  averageFrameMs: 50,
  videoDurationSeconds: 10,
  captureStats: { totalCaptures: 100, averageCaptureMs: 10, strategy: 'viewport-png' },
  encoderResult: { outputPath: '/tmp/test.mp4', frameCount: 100, durationMs: 5000, ffmpegLog: '' },
  audioResult: null,
  rendererInfo: { renderer: 'test', vendor: 'test', version: 'test', canvasSize: [320, 240] },
  warnings: [],
};

const renderOutput = formatRenderResult(mockResult, { fileSizeBytes: 1024 });
console.log('formatRenderResult output:');
console.log(renderOutput);
console.log('Contains "Rendered":', renderOutput.includes('Rendered'));

console.log('\nformatValidationSuccess output:');
const valSuccess = formatValidationSuccess({ sceneCount: 3, totalDuration: 10, geometryTypes: ['stage'], cameraTypes: ['static'], warnings: [] });
console.log(valSuccess);
console.log('Contains "valid":', valSuccess.toLowerCase().includes('valid'));

console.log('\nformatValidationErrors output:');
const valErrors = formatValidationErrors([{ path: 'test', message: 'error', code: 'TEST', severity: 'error' }]);
console.log(valErrors);
console.log('Contains "failed":', valErrors.toLowerCase().includes('failed'));
