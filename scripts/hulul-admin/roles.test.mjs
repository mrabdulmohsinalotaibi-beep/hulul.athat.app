import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, generateKeyPairSync, sign } from 'node:crypto';
import { can, mayChangeArticle, resolveActor } from './roles.mjs';
import worker from '../admin-worker.mjs';

globalThis.crypto ??= webcrypto;
const base='https://admin.hulul.athat.app';
const owner='owner@example.test';
const contributor='editor@example.test';
const issuer='https://testing-hulul.cloudflareaccess.com';
const audience='synthetic-audience';
const { publicKey, privateKey }=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'synthetic',alg:'RS256'};
const enc=value => Buffer.from(JSON.stringify(value)).toString('base64url');
function request(email,pathname, init={},claims={}) {
  const now=Math.floor(Date.now()/1000);
  const signed=enc({alg:'RS256',kid:jwk.kid})+'.'+enc({email,iss:issuer,aud:[audience],iat:now,exp:now+100,...claims});
  const headers=new Headers(init.headers);headers.set('Cf-Access-Jwt-Assertion',signed+'.'+sign('sha256',Buffer.from(signed),privateKey).toString('base64url'));
  return new Request(base+pathname,{...init,headers});
}
const members=new Map([[contributor,{role:'editor',active:1}]]);
const articles=[];
const db={async batch(batch){
  assert.equal(batch.length,2);
  assert.match(batch[0].statement,/INSERT INTO cms_articles/);
  assert.match(batch[1].statement,/INSERT INTO cms_audit/);
  articles.push(batch[0].params);
  return [{meta:{changes:1}},{meta:{changes:1}}];
},prepare(sql){if(sql.includes('FROM cms_sections'))return {async all(){return {results:[{slug:'noor',title:'نور'}]}}};return {bind(...params){return {
  statement:sql,params,
  async first(){
    assert.match(sql,/SELECT role FROM hulul_admin_members|SELECT \* FROM cms_articles/);
    if (/cms_articles/.test(sql))return {status:'published',revision:1,categories:'["noor"]'};
    const member=members.get(params[0]);return member?.active?member:null;
  },
  async all(){assert.match(sql,/FROM hulul_admin_members/);return {results:[...members].map(([email,m])=>({email,...m}))};},
  async run(){assert.match(sql,/INSERT INTO hulul_admin_members/);members.set(params[0],{role:params[1],active:params[2]});return {meta:{changes:1}};}
};}}}};
const env={ACCESS_ISSUER:issuer,ACCESS_AUD:audience,ADMIN_EMAIL:owner,TRAFFIC:db};
globalThis.fetch=async url=>{
  assert.equal(url,issuer+'/cdn-cgi/access/certs');
  return Response.json({keys:[jwk]});
};
function post(email,page,params) {
  return worker.fetch(request(email,page,{method:'POST',headers:{'Origin':base,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params)}),env);
}

test('owner sees members and can add and suspend without any invitation',async()=>{
  const get=await worker.fetch(request(owner,'/cms/members'),env);
  assert.equal(get.status,200);
  assert.match(await get.text(),/المالك \(محمي\)/);
  assert.equal((await post(owner,'/cms/members',{email:'EXAMPLE@example.test',role:'manager',active:'1'})).status,303);
  assert.equal((await resolveActor({db,ownerEmail:owner,verifiedEmail:'example@example.test'})).role,'manager');
  assert.equal((await post(owner,'/cms/members',{email:'example@example.test',role:'manager',active:'0'})).status,303);
  assert.equal(await resolveActor({db,ownerEmail:owner,verifiedEmail:'example@example.test'}),null);
});

test('only signed Access identity may enter; owner cannot be edited',async()=>{
  assert.equal((await worker.fetch(new Request(base+'/cms/members'),env)).status,403);
  assert.equal((await worker.fetch(request(owner,'/cms/members',{}, {aud:['other-app']}),env)).status,403);
  assert.equal((await worker.fetch(request(contributor,'/cms/members',{headers:{'Cf-Access-Authenticated-User-Email':owner}}),env)).status,403);
  assert.equal((await post(owner,'/cms/members',{email:owner.toUpperCase(),role:'reader',active:'0'})).status,403);
  assert.equal((await post(owner,'/cms/members',{email:'another@example.test',role:'owner',active:'1'})).status,400);
});

test('draft editor cannot publish, edit live content, back up or reach audit', async()=>{
  const form={action:'save',status:'published',title:'عنوان اختباري',category:'noor',body:'محتوى'};
  assert.equal((await post(contributor,'/cms',form)).status,403);
  assert.equal((await post(contributor,'/cms',{...form,id:'1',revision:'1',status:'draft'})).status,403);
  assert.equal((await worker.fetch(request(contributor,'/cms/audit'),env)).status,403);
  assert.equal((await worker.fetch(request(contributor,'/cms/backup'),env)).status,403);
  assert.equal((await post(contributor,'/cms',{...form,status:'draft'})).status,303);
  assert.equal(articles.at(-1)[3],'draft');
  assert.equal(mayChangeArticle({role:'editor'},{action:'save',before:'draft',after:'draft'}),true);
  assert.equal(can({role:'manager'},'roles:manage'),false);
  assert.equal(can({role:'owner'},'unknown:action'),false);
});

test('trusted platform context or a signed browser cookie can reach the unchanged owner route',async()=>{
  const descriptor={aud:audience,getIdentity:async()=>({email:owner})};
  const unsigned=new Request(base+'/cms/members',{headers:{'Cf-Access-Authenticated-User-Email':owner}});
  assert.equal((await worker.fetch(unsigned,env,{access:descriptor})).status,200);
  assert.equal((await worker.fetch(unsigned,env,{access:{...descriptor,aud:'different-app'}})).status,403);
  assert.equal((await worker.fetch(unsigned,env,{access:{...descriptor,getIdentity:async()=>({email:'unknown@example.test'})}})).status,403);
  const signed=request(owner,'/cms/members').headers.get('Cf-Access-Jwt-Assertion');
  const viaCookie=new Request(base+'/cms/members',{headers:{Cookie:'CF_Authorization='+signed}});
  assert.equal((await worker.fetch(viaCookie,env)).status,200);
  const invalidHeader=new Request(base+'/cms/members',{headers:{Cookie:'CF_Authorization='+signed,'Cf-Access-Jwt-Assertion':'not-valid'}});
  assert.equal((await worker.fetch(invalidHeader,env)).status,403);
});
