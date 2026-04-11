import puppeteer from 'puppeteer';
console.log('executablePath:', puppeteer.executablePath());
try {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  console.log('Browser launched OK');
  const version = await browser.version();
  console.log('Version:', version);
  await browser.close();
  console.log('Browser closed OK');
} catch(e) {
  console.error('Launch failed:', e.message);
}
