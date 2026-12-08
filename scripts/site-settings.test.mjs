import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import {routeSiteSettings,routePublicSiteSettings,readPublicSiteSettings} from './site-settings.mjs';
const schema=readFileSync(new URL('../migrations/site-settings.sql', import.meta.url),'utf8');
const admin='https://admin.hulul.athat.app', site='https://hulul.athat.app';
const identity={isOwner:true,actorEmail:'OWNER@example.invalid'};
function fixture(){
  const s=new DatabaseSync(':memory:');
  s.exec(schema);
  const d={prepare(sql){ const stmt=s.prepare(sql); return {first:async()=>stmt.get(),bind:(...args)=>({first:async()=>stmt.get(...args)})}; }};
  return {s,d};
}
const req=(path='/settings', options)=>new Request(admin+path, options);
function save(version, changes={}, origin=admin){
  return req('/settings',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({revision:String(version),homeTitle:'العنوان التجريبي',homeDescription:'وصف الصفحة',siteDescription:'وصف للمحركات',announcement:'اختبار <وجديد>',...changes})});
}
test('logged-in owner gets form with existing home defaults; other visitors are refused', async()=>{
 const {d}=fixture();
 assert.equal((await routeSiteSettings(req(),d)).status,403);
 assert.equal((await routeSiteSettings(req(),d,{...identity,isOwner:false})).status,403);
 assert.equal((await routeSiteSettings(req(),d,{isOwner:true})).status,403);
 assert.equal(await routeSiteSettings(new Request(site+'/settings'),d,identity),null);
 const r=await routeSiteSettings(req(),d,identity);
 assert.equal(r.status,200);
 assert.match(await r.text(),/حلول تقنية تبدأ من هنا/);
 assert.match(r.headers.get('cache-control'),/no-store/);
});
test('owner form POST persists changes and public endpoint never leaks editor or revision', async()=>{
 const {d,s}=fixture();
 const r=await routeSiteSettings(save(0),d,identity);
 assert.equal(r.status,303);
 assert.equal(r.headers.get('location'),'/settings?saved=1');
 const adminPage=await (await routeSiteSettings(req(r.headers.get('location')),d,identity)).text();
 assert.match(adminPage,/اختبار &lt;وجديد&gt;/);
 assert.doesNotMatch(adminPage,/اختبار <وجديد>/);
 const publicResponse=await routePublicSiteSettings(new Request(site+'/_settings'),d);
 const values=await publicResponse.json();
 assert.deepEqual(values,{homeTitle:'العنوان التجريبي',homeDescription:'وصف الصفحة',siteDescription:'وصف للمحركات',announcement:'اختبار <وجديد>'});
 assert.equal(s.prepare('SELECT changed_by FROM hulul_site_settings_history').get().changed_by,'owner@example.invalid');
 assert.equal((await routePublicSiteSettings(new Request(site+'/_settings',{method:'POST'}),d)).status,405);
 assert.equal(await routePublicSiteSettings(req('/_settings'),d),null);
});
test('stale, invalid, untrusted origin and nonowner changes do not overwrite the current version', async()=>{
 const {d,s}=fixture();
 assert.equal((await routeSiteSettings(save(0),d,identity)).status,303);
 assert.equal((await routeSiteSettings(save(0,{announcement:'قديم'}),d,identity)).status,409);
 assert.equal((await routeSiteSettings(save(1,{unsafeKey:'غير معروف'}),d,identity)).status,400);
 assert.equal((await routeSiteSettings(save(1,{homeTitle:'x'.repeat(96)}),d,identity)).status,400);
 assert.equal((await routeSiteSettings(save(1,{},site),d,identity)).status,403);
 assert.equal((await routeSiteSettings(save(1),d,{...identity,isOwner:false})).status,403);
 assert.equal(s.prepare('SELECT COUNT(*) n FROM hulul_site_settings_history').get().n,1);
 assert.equal((await routeSiteSettings(save(1,{announcement:''}),d,identity)).status,303);
 assert.equal((await readPublicSiteSettings(d)).announcement,'');
 assert.equal(s.prepare('SELECT COUNT(*) n FROM hulul_site_settings_history').get().n,2);
});
test('missing public settings storage passes through bundled defaults', async()=>{
 const {d,s}=fixture();
 s.exec('DROP TABLE hulul_site_settings_history');
 assert.equal((await readPublicSiteSettings(d)).homeTitle,'حلول تقنية تبدأ من هنا');
 assert.equal((await routeSiteSettings(req(),d,identity)).status,503);
});
