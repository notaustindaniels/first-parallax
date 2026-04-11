const p = require('puppeteer');
p.launch({headless: true}).then(b => { console.log('Puppeteer OK'); b.close(); }).catch(e => console.log('FAIL:', e.message));
