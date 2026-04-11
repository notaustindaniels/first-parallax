const p = require('puppeteer');
p.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--allow-file-access-from-files'],
  timeout: 30000
}).then(b => { console.log('OK'); return b.close(); }).catch(e => console.log('FAIL:', e.message));
