import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
const source = 'https://idabdulmohsin.wordpress.com/wp-content/uploads/2026/11/holool-athat.png';
await mkdir('icons',{recursive:true});
let original;
try { original=await readFile('icons/logo.png'); } catch(e) { if(e.code!=='ENOENT')throw e; const response=await fetch(source); if(!response.ok)throw Error('Logo download failed: '+response.status); original=Buffer.from(await response.arrayBuffer()); await sharp(original).metadata(); await writeFile('icons/logo.png',original); }
for(const size of [192,512])await sharp(original).resize(size,size,{fit:'contain',background:'#050d0f'}).png().toFile('icons/icon-'+size+'.png');
