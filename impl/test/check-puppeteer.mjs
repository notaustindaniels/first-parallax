#!/usr/bin/env node
import puppeteer from 'puppeteer';
try {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox'] });
  console.log('Browser launched successfully');
  const version = await browser.version();
  console.log('Version:', version);
  await browser.close();
} catch (e) {
  console.log('Launch failed:', e.message);
  // Try with explicit path
  try {
    const browser = await puppeteer.launch({
      headless: 'new',
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      args: ['--no-sandbox'],
    });
    console.log('Browser launched with explicit path');
    const version = await browser.version();
    console.log('Version:', version);
    await browser.close();
  } catch (e2) {
    console.log('Explicit path also failed:', e2.message);
  }
}
