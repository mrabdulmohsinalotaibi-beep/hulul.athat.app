import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createCmsFixture} from './cms-fixture.mjs';
import admin from './admin-worker.mjs';
import publicWorker from '../dist/worker.mjs';

const adminOrigin='https://admin.hulul.athat.app',publicOrigin='https://hulul.athat.app';
const issuer='https://hulul-fixture.cloudflareaccess.com',audience='test-cms-admin';
const owner='owner@example.test',editor='editor@example.test';
const key=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...key.publicKey.export({format:'jwk'}),kid:'fixture',alg:'RS256'};
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function token(email){
 const now=Math.floor(Date.now()/1000);
 const prefix=enc({alg:'RS256',kid:'fixture'})+'.'+enc({iss:issuer,aud:[audience],iat:now,exp:now+300,email});
 return prefix+'.'+sign('sha256',Buffer.from(prefix),key.privateKey).toString('base64url');
}
test('a verified admin can save, publish, pause, restore and see public content without exposing drafts',async()=>{
 const {sqlite,env:db}=await createCmsFixture();
 for(const file of ['0001_hulul_admin_members.sql','003-cms-library.sql','site-settings.sql'])
  sqlite.exec(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8'));
 const env={...db,ADMIN_EMAIL:owner,ACCESS_ISSUER:issuer,ACCESS_AUD:audience};
 const oldFetch=globalThis.fetch;
 globalThis.fetch=async url=>{assert.equal(url,issuer+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]})};
 const route=(path,form,email=owner)=>admin.fetch(new Request(adminOrigin+path,{method:form?'POST':'GET',headers:{'Cf-Access-Jwt-Assertion':token(email),...(form?{Origin:adminOrigin,'Content-Type':'application/x-www-form-urlencoded'}:{})},body:form?new URLSearchParams(form):undefined}),env);
 const live=async(path='/_content')=>(await publicWorker.fetch(new Request(publicOrigin+path),env)).json();
 try{
  assert.equal((await live()).length,105);
  const form={action:'save',title:'مقال تجريبي',body:'<p>تجريبي</p>',status:'draft',category:'noor',id:'0',revision:'0'};
  assert.equal((await route('/cms',form)).status,303);
  const id=String(sqlite.prepare('SELECT MAX(id) AS id FROM cms_articles').get().id);
  assert(!(await live()).some(x=>String(x.id)===id));
  assert.equal((await route('/cms',{...form,id,revision:'1',status:'published'})).status,303);
  assert.equal((await live()).find(x=>String(x.id)===id)?.title,'مقال تجريبي');
  assert.equal((await route('/cms',{...form,id,revision:'1',status:'draft'})).status,409);
  assert.equal((await route('/cms',{id,revision:'2',action:'paused'})).status,303);
  assert(!(await live()).some(x=>String(x.id)===id));
  assert.equal((await route('/cms',{id,revision:'3',action:'published'})).status,303);
  assert.equal((await route('/cms',{id,revision:'4',action:'trash'})).status,303);
  assert(!(await live()).some(x=>String(x.id)===id));
  assert.equal((await route('/cms',{id,revision:'5',action:'restore'})).status,303);
  assert((await live()).some(x=>String(x.id)===id));
  const audit=sqlite.prepare('SELECT action FROM cms_audit WHERE article_id=?').all(id).map(x=>x.action);
  assert.deepEqual(audit,['create','edit','paused','published','trash','restore']);
  assert.equal((await route('/settings',{revision:'0',homeTitle:'عنوان اختبار',homeDescription:'وصف اختبار',siteDescription:'وصف محركات البحث',announcement:'إعلان اختباري'})).status,303);
  assert.equal((await live('/_settings')).announcement,'إعلان اختباري');
  assert.equal((await route('/sections',{action:'create',slug:'support',title:'الدعم',summary:'قسم تجريبي',sort:'40'})).status,303);
  assert((await live('/_sections')).some(x=>x.slug==='support'));
  assert.equal((await route('/cms/members',{email:editor,role:'editor',active:'1'})).status,303);
  assert.equal((await route('/settings',null,editor)).status,403);
  assert.equal((await route('/media',null,editor)).status,403);
  assert.equal((await route('/sections',null,editor)).status,403);
  assert.equal((await route('/cms/edit',null,editor)).status,200);
 }finally{globalThis.fetch=oldFetch;sqlite.close()}
});
