import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { handleAdminLibrary,handlePublicLibrary,listActiveSections } from './cms-library.mjs';

function d1() {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../migrations/003-cms-library.sql',import.meta.url),'utf8'));
  return {sqlite, prepare(sql){const st=sqlite.prepare(sql);const make=(params)=>({
    bind(...args){return make(args.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v))},
    async first(){return st.get(...params)},
    async all(){return {results:st.all(...params)}},
    async run(){return {meta:st.run(...params)}},
  });return make([]);}};
}
const admin='https://admin.hulul.athat.app', pub='https://hulul.athat.app';
const allow=()=>true;
function post(path,form,origin=admin) {
  return new Request(admin+path,{method:'POST',headers:{Origin:origin},body:form instanceof FormData?form:new URLSearchParams(form)});
}
const pixel=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aArsAAAAASUVORK5CYII=','base64'));
test('sections require permission, keep stable route and restore disposition',async()=>{
  const db=d1();
  assert.deepEqual((await listActiveSections(db)).map(x=>x.slug),['noor','madrasati','huduri']);
  const payload={action:'create',slug:'teacher',title:'دليل المعلم',summary:'أدلة تعليمية',sort:'1'};
  assert.equal((await handleAdminLibrary(post('/sections',payload),db,()=>false)).status,403);
  assert.equal((await handleAdminLibrary(post('/sections',payload,pub),db,allow)).status,403);
  assert.equal((await handleAdminLibrary(post('/sections',{...payload,slug:'search'}),db,allow)).status,400);
  assert.equal((await handleAdminLibrary(post('/sections',payload),db,(_req,perm)=>perm==='manageSections')).status,303);
  assert.equal((await handleAdminLibrary(post('/sections',payload),db,allow)).status,409);
  const edit=post('/sections',{...payload,action:'edit',version:'1',title:'دليل المعلمين'});
  assert.equal((await handleAdminLibrary(edit,db,allow)).status,303);
  const pages=await (await handlePublicLibrary(new Request(pub+'/_sections'),db)).json();
  assert.equal(pages[0].title,'دليل المعلمين');
  assert.equal(pages[0].slug,'teacher');
  assert.equal((await handleAdminLibrary(post('/sections',{action:'archive',slug:'teacher',version:'1'}),db,allow)).status,409);
  assert.equal((await handleAdminLibrary(post('/sections',{action:'archive',slug:'teacher',version:'2'}),db,allow)).status,303);
  assert.equal((await listActiveSections(db)).some(x=>x.slug==='teacher'),false);
  assert.equal((await handleAdminLibrary(post('/sections',{action:'restore',slug:'teacher',version:'3'}),db,allow)).status,303);
  assert.equal((await listActiveSections(db))[0].slug,'teacher');
});
test('valid image upload stays private until published, can archive and restore without losing bytes',async()=>{
  const db=d1(), data=new FormData();
  data.set('action','upload'); data.set('label','إرشادات');data.set('alt','نص بديل');
  data.set('image',new Blob([pixel],{type:'image/png'}),'image.png');
  assert.equal((await handleAdminLibrary(post('/media',data),db,(_req,perm)=>perm==='manageMedia')).status,303);
  const {id}=db.sqlite.prepare('SELECT id FROM cms_media').get();
  const path='/media/'+id;
  assert.equal((await handleAdminLibrary(new Request(admin+path),db,()=>false)).status,403);
  assert.deepEqual(new Uint8Array(await (await handleAdminLibrary(new Request(admin+path),db,allow)).arrayBuffer()),pixel);
  assert.equal((await handlePublicLibrary(new Request(pub+path),db)).status,404);
  assert.equal((await handleAdminLibrary(post('/media',{id,version:'1',action:'publish'}),db,allow)).status,303);
  const publicImage=await handlePublicLibrary(new Request(pub+path),db);
  assert.equal(publicImage.headers.get('Content-Type'),'image/png');
  assert.equal(publicImage.headers.get('X-Content-Type-Options'),'nosniff');
  assert.deepEqual(new Uint8Array(await publicImage.arrayBuffer()),pixel);
  const head=await handlePublicLibrary(new Request(pub+path,{method:'HEAD'}),db);
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
  assert.equal((await handleAdminLibrary(post('/media',{id,version:'2',action:'archive'}),db,allow)).status,303);
  assert.equal((await handlePublicLibrary(new Request(pub+path),db)).status,404);
  assert.equal((await handleAdminLibrary(post('/media',{id,version:'3',action:'restore'}),db,allow)).status,303);
  assert.equal((await handlePublicLibrary(new Request(pub+path),db)).status,404);
  assert.deepEqual(new Uint8Array(await (await handleAdminLibrary(new Request(admin+path),db,allow)).arrayBuffer()),pixel);
});
test('non-images and oversize uploads are not stored',async()=>{
  const db=d1();
  function withFile(bytes,type){
    const data=new FormData();data.set('action','upload');data.set('label','Image');data.set('alt','');
    data.set('image',new Blob([bytes],{type}),'image.png');
    return post('/media',data);
  }
  assert.equal((await handleAdminLibrary(withFile(new Uint8Array(50),'image/png'),db,allow)).status,415);
  assert.equal((await handleAdminLibrary(withFile(new Uint8Array(350000),'image/png'),db,allow)).status,413);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS n FROM cms_media').get().n,0);
});
