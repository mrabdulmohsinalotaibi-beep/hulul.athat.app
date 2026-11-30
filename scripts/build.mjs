import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import {verifyContent} from './verify-content.mjs';
const paths=['index.html','styles.css','catalog.js','articles-a.js','articles-b.js','app.js','manifest.webmanifest','sw.js','icons/logo.svg','icons/icon-192.png','icons/icon-512.png'];
const files={};
for(const path of paths){const buf=await readFile(path);assert(buf.length>0,path);files['/'+path]=path.endsWith('.png')?{base64:buf.toString('base64')}:{text:buf.toString('utf8')};}
const ctx={window:{}};for(const p of ['catalog.js','articles-a.js','articles-b.js'])runInNewContext(files['/'+p].text,ctx);
const {CATALOG,ARTICLES}=ctx.window;assert.equal(CATALOG.length,19);assert.equal(new Set(CATALOG.map(a=>a.id)).size,19);assert.equal(Object.keys(ARTICLES).length,19);for(const a of CATALOG){assert(ARTICLES[a.id])}
await verifyContent(CATALOG,ARTICLES);
const manifest=JSON.parse(files['/manifest.webmanifest'].text);for(const icon of manifest.icons){const b=Buffer.from(files['/'+icon.src].base64,'base64');const [w,h]=icon.sizes.split('x').map(Number);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h)}
assert(!files['/index.html'].text.includes('wordpress.com/wp-content'));
const version=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,16);
files['/sw.js'].text=files['/sw.js'].text.replace(/hulul-v\d+/, 'hulul-'+version);
const handler="const types={html:\"text/html; charset=utf-8\",css:\"text/css; charset=utf-8\",js:\"application/javascript; charset=utf-8\",webmanifest:\"application/manifest+json\",png:\"image/png\",svg:\"image/svg+xml\"};export default {async fetch(req){const u=new URL(req.url);if(![\"GET\",\"HEAD\"].includes(req.method))return new Response(\"Method not allowed\",{status:405,headers:{Allow:\"GET, HEAD\"}});const p=u.pathname===\"/\"?\"/index.html\":u.pathname;const f=Object.hasOwn(files,p)?files[p]:null;if(!f)return new Response(\"Not found\",{status:404});const body=f.base64?Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0)):f.text;return new Response(req.method===\"HEAD\"?null:body,{headers:{\"Content-Type\":types[p.split(\".\").pop()]||\"text/plain\",\"Cache-Control\":\"no-cache\",\"X-Content-Type-Options\":\"nosniff\",\"Referrer-Policy\":\"strict-origin-when-cross-origin\",\"X-Frame-Options\":\"DENY\",\"Permissions-Policy\":\"camera=(), microphone=(), geolocation=()\",\"Content-Security-Policy\":\"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'\"}})}};";
await mkdir('dist',{recursive:true});await writeFile('dist/worker.mjs','const files='+JSON.stringify(files)+';\n'+handler);
const worker=(await import('../dist/worker.mjs')).default;for(const p of ['/',...Object.keys(files)]){const r=await worker.fetch(new Request('https://hulul.athat.app'+p));assert.equal(r.status,200,p);assert((await r.arrayBuffer()).byteLength>0,p)}assert.equal((await worker.fetch(new Request('https://hulul.athat.app/missing'))).status,404);
console.log('PASS: 19 articles, manifest, images, 12 HTTP routes, local assets and worker build');
