import puppeteer from 'puppeteer';

try {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
    timeout: 60000,
  });
  console.log('Browser launched OK');
  const page = await browser.newPage();
  const ua = await page.evaluate(() => navigator.userAgent);
  console.log('UA:', ua.slice(0, 60));
  await browser.close();
  console.log('Done');
} catch (e) {
  console.error('Error:', e.message);
}
