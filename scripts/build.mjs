import { build } from 'esbuild';
import { mkdir,copyFile,writeFile,rm,readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
await rm('dist',{recursive:true,force:true});await mkdir('dist',{recursive:true});
await build({entryPoints:['src/app.jsx'],bundle:true,format:'iife',platform:'browser',minify:true,jsx:'automatic',outfile:'dist/app.js',define:{'process.env.NODE_ENV':'"production"'}});
await copyFile('src/style.css','dist/app.css');
const version=(await Promise.all(['dist/app.js','dist/app.css'].map(async p=>createHash('sha256').update(await readFile(p)).digest('hex').slice(0,12))));
await writeFile('dist/index.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#ffffff"><meta name="referrer" content="no-referrer"><title>Spending</title><link rel="stylesheet" href="./app.css?v=${version[1]}"></head><body><div id="root"></div><script src="./app.js?v=${version[0]}" defer></script></body></html>`);
await writeFile('dist/.nojekyll','');
