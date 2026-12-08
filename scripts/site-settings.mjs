const ADMIN_ORIGIN = 'https://admin.hulul.athat.app';
const ADMIN_PATH = '/settings';
const PUBLIC_ORIGIN = 'https://hulul.athat.app';
const PUBLIC_PATH = '/_settings';
const fields = Object.freeze({
  homeTitle: {label: 'عنوان الصفحة الرئيسية', max: 95, fallback: 'حلول تقنية تبدأ من هنا'},
  homeDescription: {label: 'وصف الصفحة الرئيسية', max: 180, fallback: 'للطلاب وأولياء الأمور والمعلمين • خطوات مبسطة للوصول إلى الحل'},
  siteDescription: {label: 'وصف الموقع لمحركات البحث', max: 220, fallback: 'حلول تقنية للطلاب وأولياء الأمور، أدلة نظام نور ومنصة مدرستي وتطبيق حضوري'},
  announcement: {label: 'إعلان مختصر في الصفحة الرئيسية (اختياري)', max: 240, fallback: ''},
});
const defaults = Object.freeze(Object.fromEntries(Object.entries(fields).map(([key, f]) => [key, f.fallback])));
const privateHeaders = {"cache-control":"private, no-store","x-content-type-options":"nosniff","x-frame-options":"DENY","referrer-policy":"no-referrer","x-robots-tag":"noindex, nofollow","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html = (body, status=200, head=false) => new Response(head ? null : body, {status,headers:{...privateHeaders,'content-type':'text/html; charset=utf-8'}});
const validEmail = s => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const validRevision = r => Number.isSafeInteger(r) && r >= 0 && r < Number.MAX_SAFE_INTEGER;
export function sanitizePublicSettings(input) {
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => {
    const value = typeof input?.[key] === 'string' ? input[key].trim().normalize('NFC') : '';
    return [key, value && value.length <= field.max && !/[\u0000-\u001f\u007f]/.test(value) ? value : field.fallback];
  }));
}
const table = 'hulul_site_settings_history';
async function latest(db) {
  const row = await db.prepare('SELECT revision, settings, changed_at FROM '+table+' ORDER BY revision DESC LIMIT 1').first();
  return row ? {revision:row.revision, values:sanitizePublicSettings(JSON.parse(row.settings)), changedAt:row.changed_at} : {revision:0,values:{...defaults},changedAt:null};
}
export async function readPublicSiteSettings(db) {
  try { return (await latest(db)).values; }
  catch { return {...defaults}; }
}
export async function routePublicSiteSettings(req, db) {
  const u=new URL(req.url);
  if (u.origin !== PUBLIC_ORIGIN || u.pathname !== PUBLIC_PATH) return null;
  if (!['GET','HEAD'].includes(req.method)) return new Response(null, {status:405,headers:{allow:'GET, HEAD'}});
  return new Response(req.method==='HEAD' ? null : JSON.stringify(await readPublicSiteSettings(db)), {headers:{"cache-control":"no-store","content-type":"application/json; charset=utf-8","x-content-type-options":"nosniff"}});
}
function page(current, notice='') {
  return '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>إعدادات الموقع | حلول الذات</title><style>*{box-sizing:border-box}body{margin:0;background:#050d0f;color:#eef7f5;font:16px system-ui;line-height:1.7}main{max-width:760px;margin:auto;padding:20px}nav{display:flex;gap:16px;flex-wrap:wrap}h1{color:#a4dc8d}a{color:#22c5d1}section{background:#102326;border:1px solid #285356;border-radius:16px;padding:18px;margin:16px 0}label{display:block;margin:12px 0}input:not([type=hidden]){display:block;width:100%;background:#0b191b;color:#eef7f5;border:1px solid #5b7a78;border-radius:8px;padding:10px;font:inherit}button{font:inherit;font-weight:700;min-height:44px;padding:6px 16px;border-radius:8px;border:0;color:#081515;background:#a4dc8d}small{color:#c2d2ce}</style><main><nav><a href="/">لوحة الإدارة</a><a href="https://hulul.athat.app/">الموقع العام</a></nav><h1>إعدادات الموقع العامة</h1><p>غيّر النصوص الظاهرة للزوار. لا تتغير المقالات أو روابطها.</p>'+ (notice ? '<p role="status">'+esc(notice)+'</p>' : '') + '<section><form method="post" action="/settings"><input type="hidden" name="revision" value="'+esc(current.revision)+'">'+Object.entries(fields).map(([key, f])=>'<label>'+esc(f.label)+'<input name="'+key+'" maxlength="'+f.max+'" value="'+esc(current.values[key])+'"'+(f.fallback?' required':'')+'></label>').join('')+'<button type="submit">حفظ ونشر الإعدادات</button></form>'+(current.changedAt?'<small>آخر تعديل: <time dir="ltr">'+esc(current.changedAt)+'</time></small>':'')+'</section></main></html>';
}
async function readFields(req) {
  if (!/^application\/x-www-form-urlencoded(?:;.*)?$/i.test(req.headers.get('content-type')??'')) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let n=0, value='';
  try { for (;;) { const read=await reader.read(); if (read.done) break; n+=read.value.length; if(n>12000){await reader.cancel();return null;} value+=decoder.decode(read.value,{stream:true}); } value+=decoder.decode(); }
  catch { return null; }
  finally { reader.releaseLock(); }
  const form=new URLSearchParams(value);
  const keys=['revision',...Object.keys(fields)];
  if ([...form.keys()].some(key=>!keys.includes(key)) || keys.some(key=>form.getAll(key).length!==1)) return null;
  const rev=form.get('revision');
  if (!/^(?:0|[1-9]\d{0,15})$/.test(rev) || !validRevision(Number(rev))) return null;
  const values={};
  for (const [key,f] of Object.entries(fields)) {
    const raw=form.get(key);const clean=raw.trim().normalize('NFC');
    if (clean.length>f.max || /[\u0000-\u001f\u007f]/.test(raw) || (!clean && f.fallback)) return null;
    values[key]=clean;
  }
  return {revision:Number(rev),values};
}
// Only pass isOwner=true after Cloudflare Access JWT verification and immutable owner-email comparison.
export async function routeSiteSettings(req, db, {isOwner,actorEmail}={}) {
  const u=new URL(req.url);
  if (u.origin!==ADMIN_ORIGIN || u.pathname!==ADMIN_PATH) return null;
  if (isOwner!==true || !validEmail(actorEmail)) return html('غير مصرح',403,req.method==='HEAD');
  if (!['GET','HEAD','POST'].includes(req.method)) return new Response(null,{status:405,headers:{...privateHeaders,allow:'GET, HEAD, POST'}});
  try {
    if (req.method==='HEAD') return html(null,200,true);
    if (req.method==='GET') return html(page(await latest(db),u.searchParams.has('saved')?'حُفظت إعدادات الموقع ونُشرت.':''));
    if (req.headers.get('Origin')!==ADMIN_ORIGIN) return html('تعذر التحقق من مصدر الطلب.',403);
    const form=await readFields(req);
    if (!form) return html(page(await latest(db),'لم يُحفظ شيء. راجع الحقول وحاول مرة ثانية.'),400);
    const result=await db.prepare('INSERT INTO '+table+'(revision,settings,changed_by) SELECT ?,?,? WHERE COALESCE((SELECT MAX(revision) FROM '+table+'),0)=? RETURNING revision').bind(form.revision+1,JSON.stringify(form.values),actorEmail.toLowerCase(),form.revision).first();
    if (!result) return html(page(await latest(db),'عُدّلت هذه الإعدادات من مكان آخر. هذه أحدث نسخة؛ راجعها قبل إعادة الحفظ.'),409);
    return new Response(null,{status:303,headers:{...privateHeaders,location:'/settings?saved=1'}});
  } catch { return html('تعذر الوصول لإعدادات الموقع. لم تتمكن الصفحة من تأكيد الحفظ.',503,req.method==='HEAD'); }
}
