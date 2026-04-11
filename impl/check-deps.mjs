import { createRequire } from 'module';
const require = createRequire(import.meta.url);
try { require('sharp'); console.log('sharp available'); } catch(e) { console.log('sharp not available'); }
try { require('pngjs'); console.log('pngjs available'); } catch(e) { console.log('pngjs not available'); }
