import { membersResponse } from './roles.mjs';

const label = Object.freeze({owner:'المالك',manager:'مدير المحتوى',editor:'محرر المسودات',reader:'اطلاع فقط'});
const esc = x => String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options = selected => ['manager','editor','reader'].map(k=>'<option value="'+k+'"'+(selected===k?' selected':'')+'>'+label[k]+'</option>').join('');
const safe = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};

export async function membersPage(request, config) {
  if (config.actor?.role !== 'owner') return new Response('غير مصرح',{status:403,headers:safe});
  if (request.method === 'POST') {
    const origin = request.headers.get('Origin');
    if (origin !== config.trustedOrigin || new URL(request.url).origin !== config.trustedOrigin) return new Response('غير مصرح',{status:403,headers:safe});
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/x-www-form-urlencoded') return new Response('صيغة غير مدعومة',{status:415,headers:safe});
    const reader = request.body?.getReader();
    if (!reader) return new Response('طلب غير صالح',{status:400,headers:safe});
    const decoder = new TextDecoder();
    let bytes=0, text='';
    try {
      while(true){
        const {done,value}=await reader.read();
        if(done) break;
        if((bytes+=value.byteLength)>2048){await reader.cancel();return new Response('الطلب أكبر من المسموح',{status:413,headers:safe});}
        text+=decoder.decode(value,{stream:true});
      }
      text+=decoder.decode();
    } finally {reader.releaseLock();}
    const form=new URLSearchParams(text);
    const active = form.get('active');
    if (!['1','0'].includes(active)) return new Response('حالة غير صالحة',{status:400,headers:safe});
    const result = await membersResponse(new Request(request.url,{method:'POST',headers:{'Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({email:form.get('email'),role:form.get('role'),active:active==='1'})}),config);
    if (!result.ok) return new Response((await result.json()).error,{status:result.status,headers:{...safe,'Content-Type':'text/plain; charset=utf-8'}});
    return new Response(null,{status:303,headers:{...safe,Location:'/cms/members'}});
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('الطريقة غير مسموحة',{status:405,headers:safe});
  const result=await membersResponse(new Request(request.url),config);
  if (!result.ok) return new Response((await result.json()).error,{status:result.status,headers:safe});
  const {members}=await result.json();
  const list=members.map(m=>m.role==='owner'?
    '<p><strong>المالك (محمي)</strong> <bdi>'+esc(m.email)+'</bdi></p>':
    '<form method="post" action="/cms/members"><bdi>'+esc(m.email)+'</bdi><input type="hidden" name="email" value="'+esc(m.email)+'"><label>الصلاحية<select name="role">'+options(m.role)+'</select></label><label>الحالة<select name="active"><option value="1"'+(m.active?' selected':'')+'>نشط</option><option value="0"'+(!m.active?' selected':'')+'>موقوف</option></select></label><button>حفظ</button></form>').join('');
  const html='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>المديرون والصلاحيات | حلول الذات</title><style>*{box-sizing:border-box}body{background:#050d0f;color:#f2f7f6;font:16px/1.6 Tahoma,sans-serif;margin:0}main{max-width:820px;margin:auto;padding:16px}section{border:1px solid #285356;background:#102326;border-radius:16px;padding:16px;margin:14px 0}form{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin:12px 0}.new{align-items:end}label{display:grid;gap:4px}input,select,button{font:inherit;padding:8px;border:1px solid #285356;border-radius:8px;background:#050d0f;color:#f2f7f6;max-width:100%}button{background:#22c5d1;color:#050d0f;font-weight:bold}a{color:#22c5d1}bdi{overflow-wrap:anywhere}</style><main><a href="/cms">رجوع إلى إدارة المقالات</a><h1>المديرون والصلاحيات</h1><section><h2>الحسابات المسجّلة</h2>'+list+'</section><section><h2>إضافة صلاحية</h2><p>يلزم السماح للبريد نفسه في بوابة الدخول. لا ترسل هذه الصفحة دعوة أو رسالة تلقائيًا.</p><form class="new" method="post" action="/cms/members"><label>البريد الإلكتروني<input name="email" dir="ltr" type="email" maxlength="254" required></label><label>الصلاحية<select name="role">'+options('reader')+'</select></label><input type="hidden" name="active" value="1"><button>إضافة</button></form></section></main></html>';
  return new Response(request.method==='HEAD'?null:html,{headers:safe});
}
