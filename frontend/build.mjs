import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../app/web/dist');
fs.mkdirSync(distDir, { recursive: true });

const minify = !process.argv.includes('--no-minify');
const t0 = Date.now();
await Promise.all([
  esbuild.build({
    entryPoints: [path.resolve(__dirname, 'src/main.ts')],
    outfile: path.join(distDir, 'app.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['chrome110', 'edge110'],
    minify,
    sourcemap: false,
    charset: 'utf8',
    logLevel: 'info',
  }),
  esbuild.build({
    entryPoints: [path.resolve(__dirname, 'src/styles/index.css')],
    outfile: path.join(distDir, 'app.css'),
    bundle: true,
    minify,
    sourcemap: false,
    charset: 'utf8',
    logLevel: 'info',
  }),
]);

const jsSize = fs.statSync(path.join(distDir, 'app.js')).size;
const cssSize = fs.statSync(path.join(distDir, 'app.css')).size;
console.log(`Built dist/app.js (${(jsSize / 1024).toFixed(1)} KB) and dist/app.css (${(cssSize / 1024).toFixed(1)} KB) in ${Date.now() - t0} ms`);
