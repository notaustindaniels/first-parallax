const p = require('puppeteer');
p.launch({
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
}).then(b => { console.log('Puppeteer OK'); b.close(); }).catch(e => console.log('FAIL:', e.message));
