const p = require('puppeteer/package.json');
console.log('puppeteer version:', p.version);
const puppeteer = require('puppeteer');
console.log('executablePath:', puppeteer.executablePath());
