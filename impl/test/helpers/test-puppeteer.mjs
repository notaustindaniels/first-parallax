import puppeteer from 'puppeteer';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
const userDataDir = path.join(os.tmpdir(), 'depthkit-test-' + crypto.randomUUID());
fs.mkdirSync(userDataDir, { recursive: true });
try {
  const b = await puppeteer.launch({
    headless: 'shell',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    userDataDir,
    timeout: 60000,
  });
  console.log('OK');
  await b.close();
} finally {
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
