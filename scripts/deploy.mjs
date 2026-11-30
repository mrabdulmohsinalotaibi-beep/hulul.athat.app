import {readFile} from 'node:fs/promises';
const token=process.env.CLOUDFLARE_API_TOKEN,account=process.env.CLOUDFLARE_ACCOUNT_ID;
if(!token||!account)throw Error('Cloudflare deployment credentials are required');
const f=new FormData();f.append('metadata',new Blob([JSON.stringify({main_module:'worker.mjs',compatibility_date:'2026-11-30',bindings:[{name:'TRAFFIC',type:'d1',id:'a683c9e3-bc8a-4a4f-9571-4788f3a563c0'}]})],{type:'application/json'}));f.append('worker.mjs',new Blob([await readFile('dist/worker.mjs')],{type:'application/javascript+module'}),'worker.mjs');
const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/scripts/hulul-athat',{method:'PUT',headers:{Authorization:'Bearer '+token},body:f});const j=await r.json();if(!r.ok||!j.success)throw Error(JSON.stringify(j.errors));console.log('Deployed',j.result.deployment_id);
