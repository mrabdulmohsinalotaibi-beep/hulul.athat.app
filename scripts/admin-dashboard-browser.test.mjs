import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import worker from './admin-worker.mjs';
const identity={access:{aud:'fixture-app',getIdentity:async()=>({email:'owner@example.test'})}};
const stats=[{results:[{views:75,sessions:39,pages:7}]},{results:[{day:'2026-12-08',views:15,sessions:13},{day:'2026-12-04',views:60,sessions:26}]},{results:[{page:'home',views:51,sessions:32},{page:'article-82',views:24,sessions:7}]}];
const env={ADMIN_EMAIL:'owner@example.test',ACCESS_AUD:'fixture-app',TRAFFIC:{prepare(){return {bind(){return this}}},async batch(){return stats}}};
const server=createServer(async(req,res)=>{
 const result=await worker.fetch(new Request('https://admin.hulul.athat.app'+req.url),env,identity);
 res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const url='http://127.0.0.1:'+server.address().port;
try{
 for(const engine of [chromium,webkit]){
  if(process.env.HULUL_CHROMIUM_ONLY==='1'&&engine===webkit)continue;
  const browser=await engine.launch(engine===chromium&&process.env.HULUL_CHROMIUM_PATH?{executablePath:process.env.HULUL_CHROMIUM_PATH}:{});
  try{
   for(const width of [320,390,820,1280]){
    const page=await browser.newPage({viewport:{width,height:900}});
    await page.route('https://hulul.athat.app/icons/icon-512.png',route=>route.fulfill({path:new URL('../icons/icon-512.png',import.meta.url).pathname}));
    await page.goto(url);
    await page.getByRole('heading',{name:'لوحة الإدارة',exact:true}).waitFor();
    assert.equal(await page.locator('.kpi').count(),3);
    assert.equal(await page.locator('.menu a').count(),5);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await page.locator('.periods [aria-current]').innerText(),'٣٠ يومًا');
    assert.equal(await page.locator('meter').count(),2);
    const positions=await page.evaluate(()=>{const o=document.querySelector('.overview').getBoundingClientRect(),n=document.querySelector('.navigation').getBoundingClientRect();return {oy:o.y,ob:o.bottom,ny:n.y,nx:n.x,ox:o.x}});
    assert(width>=760 ? positions.nx>positions.ox : positions.ny>positions.ob);
    if(process.env.HULUL_PREVIEW_DIR&&[390,1280].includes(width))await page.screenshot({path:process.env.HULUL_PREVIEW_DIR+'/hulul-dashboard-'+width+'.png',fullPage:true});
    await page.getByRole('link',{name:'٧ أيام',exact:true}).click();
    assert.equal(await page.locator('.periods [aria-current]').innerText(),'٧ أيام');
    assert.equal(await page.getByRole('link',{name:'تصدير CSV'}).getAttribute('href'),'/export.csv?days=7');
    const csv=await page.request.get(url+'/export.csv?days=7');
    assert.equal(csv.status(),200);
    assert((await csv.text()).includes('2026-12-08,15,13'));
    await page.close();
   }
  }finally{await browser.close()}
 }
 const anon=await worker.fetch(new Request('https://admin.hulul.athat.app/'),env);
 assert.equal(anon.status,403);
}finally{server.close()}
console.log('PASS: real admin route, responsive dashboard, filters, CSV, and authentication');
