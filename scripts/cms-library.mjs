const ADMIN = 'https://admin.hulul.athat.app';
const PUBLIC = 'https://hulul.athat.app';
const MAX_IMAGE = 320 * 1024;
const MAX_FORM = MAX_IMAGE + 16 * 1024;
const MAX_ITEMS = 100;
const slugPattern = /^[a-z][a-z0-9-]{0,39}$/;
const idPattern = /^[a-f0-9]{32}$/;
const reserved = new Set(['admin','article','search','media','_sections','home','constructor','prototype']);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const common = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const privateHeaders = {...common, 'X-Robots-Tag':'noindex, nofollow','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
const plain = (text,status=400) => new Response(text,{status,headers:{...privateHeaders,'Content-Type':'text/plain; charset=utf-8'}});
const redirect = (where) => new Response(null,{status:303,headers:{...privateHeaders,Location:where}});
const html = (req,title,body) => new Response(req.method==='HEAD'?null:'<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>*{box-sizing:border-box}body{background:#050d0f;color:#eef7f5;font:16px system-ui,sans-serif;line-height:1.7;margin:0}main{max-width:870px;margin:auto;padding:18px}h1,h2{color:#a4dc8d}a{color:#55dce5}section{background:#102326;border:1px solid #285356;border-radius:16px;margin-block:14px;padding:15px}form,label{display:block}label{margin-block:8px}input,textarea,button{max-width:100%;font:inherit;padding:6px 10px;border-radius:8px}input:not([type=file]),textarea{width:min(100%,38rem);display:block}nav{display:flex;gap:12px;flex-wrap:wrap}code{overflow-wrap:anywhere}img{display:block;max-width:min(100%,300px);max-height:220px}</style><main><nav><a href="/">لوحة الإدارة</a><a href="/sections">الأقسام</a><a href="/media">الوسائط</a></nav><h1>'+esc(title)+'</h1>'+body+'</main></html>',{headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8'}});
const labels = {draft:'مسودة خاصة',published:'منشور',archived:'مؤرشف',active:'ظاهر'};
const input = (label,name,value,max) => '<label>'+label+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(value)+'"></label>';
const hidden = (name,value) => '<input type="hidden" name="'+name+'" value="'+esc(value)+'">';
const btn = (v,title) => '<button name="action" value="'+v+'">'+title+'</button>';
function checkedText(form,name,max,required=false) {
  const raw = form.get(name);
  if (typeof raw!=='string') return null;
  const val = raw.trim();
  return val.length<=max && (!required || val.length>0) && !/[\u0000-\u001f\u007f]/.test(val) ? val : null;
}
async function readForm(req,limit,multipart) {
  const type = req.headers.get('Content-Type')||'';
  const suppliedLength = Number(req.headers.get('Content-Length')||0);
  if ((multipart ? !type.startsWith('multipart/form-data;') : !/^application\/x-www-form-urlencoded(?:;|$)/i.test(type)) || suppliedLength>limit || !req.body) return null;
  const r = req.body.getReader();
  const parts=[]; let count=0;
  try {
    while (true) {
      const {done,value}=await r.read();
      if(done) break;
      count+=value.byteLength;
      if(count>limit){ await r.cancel(); return null; }
      parts.push(value);
    }
    const all = new Uint8Array(count); let p=0;
    for (const bytes of parts){all.set(bytes,p);p+=bytes.byteLength;}
    return await new Response(all,{headers:{'Content-Type':type}}).formData();
  } catch { return null; }
}
export function supportedImage(bytes,claimed) {
  if (!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>MAX_IMAGE) return null;
  const equal = (sig,offset=0) => sig.every((v,i)=>bytes[i+offset]===v);
  if(claimed==='image/png' && equal([137,80,78,71,13,10,26,10]) && bytes.length>=33 && equal([0,0,0,13,73,72,68,82],8)) return claimed;
  if(claimed==='image/jpeg' && equal([255,216,255]) && equal([255,217],bytes.length-2)) return claimed;
  if(claimed==='image/webp' && equal([82,73,70,70]) && equal([87,69,66,80],8) && bytes.length>=20 &&
     new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true)+8===bytes.byteLength &&
     (equal([86,80,56,32],12)||equal([86,80,56,76],12)||equal([86,80,56,88],12)))return claimed;
  return null;
}
async function sectionsPage(req,db) {
  const rows=(await db.prepare('SELECT slug,title,summary,sort_order,status,version FROM cms_sections ORDER BY sort_order,slug LIMIT 100').all()).results;
  return html(req,'إدارة الأقسام','<p>معرّف القسم ثابت بعد الإنشاء حتى تبقى الروابط كما هي. الأرشفة تخفي القسم من التنقل ولا تحذف المقالات.</p><section><h2>قسم جديد</h2><form method="post">'+input('المعرّف بالإنجليزية','slug','',40)+input('الاسم','title','',100)+input('الوصف المختصر','summary','',220)+input('ترتيب العرض','sort','100',3)+btn('create','إضافة القسم')+'</form></section>'+rows.map(x=>'<section><h2>'+esc(x.title)+'</h2><p>'+esc(labels[x.status])+' · <code>'+esc(x.slug)+'</code></p><form method="post">'+hidden('slug',x.slug)+hidden('version',x.version)+input('الاسم','title',x.title,100)+input('الوصف المختصر','summary',x.summary,220)+input('ترتيب العرض','sort',x.sort_order,3)+btn('edit','حفظ التعديل')+' '+(x.status==='active'?btn('archive','أرشفة القسم'):btn('restore','إعادة إظهار القسم'))+'</form></section>').join(''));
}
const changed = (result) => result?.meta?.changes === 1;
async function updateSection(req,db) {
  const f=await readForm(req,8192,false);
  if(!f)return plain('تعذر قراءة بيانات القسم.');
  const action=f.get('action'),slug=checkedText(f,'slug',40,true),version=Number(f.get('version')),now=Date.now();
  if(!slug||!slugPattern.test(slug)||reserved.has(slug))return plain('اكتب معرّفًا صالحًا للقسم.');
  if(action==='create'||action==='edit'){
    const title=checkedText(f,'title',100,true),summary=checkedText(f,'summary',220),rawOrder=f.get('sort');
    if(title===null||summary===null||typeof rawOrder!=='string'||!/^\d{1,3}$/.test(rawOrder))return plain('راجع الاسم والوصف وترتيب العرض.');
    const sort=Number(rawOrder);
    if(action==='create'){
      const result=await db.prepare("INSERT OR IGNORE INTO cms_sections(slug,title,summary,sort_order,updated_at) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM cms_sections) < 100").bind(slug,title,summary,sort,now).run();
      return changed(result)?redirect('/sections'):plain('المعرّف موجود أو بلغت الحد الأقصى للأقسام.',409);
    }
    if(!Number.isSafeInteger(version)||version<1)return plain('بيانات الإصدار غير صالحة.');
    const result=await db.prepare('UPDATE cms_sections SET title=?,summary=?,sort_order=?,updated_at=?,version=version+1 WHERE slug=? AND version=?').bind(title,summary,sort,now,slug,version).run();
    return changed(result)?redirect('/sections'):plain('تغير القسم منذ فتحه. حدّث الصفحة وأعد المحاولة.',409);
  }
  if(!Number.isSafeInteger(version)||version<1||!['archive','restore'].includes(action))return plain('الإجراء غير معروف.');
  const from=action==='archive'?'active':'archived',to=action==='archive'?'archived':'active';
  const result=await db.prepare('UPDATE cms_sections SET status=?,updated_at=?,version=version+1 WHERE slug=? AND version=? AND status=?').bind(to,now,slug,version,from).run();
  return changed(result)?redirect('/sections'):plain('تغير القسم منذ فتحه. حدّث الصفحة وأعد المحاولة.',409);
}
async function mediaPage(req,db) {
  const rows=(await db.prepare('SELECT id,label,alt_text,mime,byte_length,status,version FROM cms_media ORDER BY updated_at DESC LIMIT 100').all()).results;
  return html(req,'إدارة الوسائط','<p>ملفات PNG أو JPEG أو WebP، حتى ٣٢٠ كيلوبايت للصورة. لا يصبح الرابط عامًا إلا عند النشر. بعد النشر يمكن لأي شخص يعرف الرابط مشاهدة الصورة؛ لا ترفع صورًا خاصة.</p><section><h2>رفع صورة</h2><form method="post" enctype="multipart/form-data">'+input('اسم الصورة','label','',150)+input('النص البديل','alt','',220)+'<label>الصورة <input required type="file" name="image" accept="image/png,image/jpeg,image/webp"></label>'+btn('upload','حفظ كمسودة')+'</form></section>'+rows.map(x=>'<section><h2>'+esc(x.label)+'</h2><img loading="lazy" src="/media/'+esc(x.id)+'" alt="'+esc(x.alt_text)+'"><p>'+esc(labels[x.status])+' · '+Math.ceil(x.byte_length/1024)+' كيلوبايت</p>'+(x.status==='published'?'<p>رابط الصورة: <a href="'+PUBLIC+'/media/'+esc(x.id)+'"><code>'+PUBLIC+'/media/'+esc(x.id)+'</code></a></p><p>وسم الصورة للمقال: <code>'+esc('<img src="/media/'+x.id+'" alt="'+esc(x.alt_text)+'">')+'</code></p>':'')+'<form method="post">'+hidden('id',x.id)+hidden('version',x.version)+input('اسم الصورة','label',x.label,150)+input('النص البديل','alt',x.alt_text,220)+btn('edit','حفظ التعديل')+' '+(x.status==='draft'?btn('publish','نشر الصورة')+' '+btn('archive','أرشفة الصورة'):x.status==='published'?btn('archive','إيقاف النشر والأرشفة'):btn('restore','استعادة كمسودة'))+'</form></section>').join(''));
}
async function updateMedia(req,db) {
  const multipart=(req.headers.get('Content-Type')||'').startsWith('multipart/form-data;');
  const f=await readForm(req,multipart?MAX_FORM:8192,multipart);
  if(!f)return plain('تعذر قراءة الطلب أو تجاوز الحد للحجم.',413);
  const action=f.get('action'),now=Date.now();
  if(multipart){
    const label=checkedText(f,'label',150,true),alt=checkedText(f,'alt',220),file=f.get('image');
    if(action!=='upload'||label===null||alt===null||typeof file?.arrayBuffer!=='function')return plain('راجع الاسم والصورة والنص البديل.');
    const data=new Uint8Array(await file.arrayBuffer()),mime=supportedImage(data,file.type);
    if(!mime)return plain('الصورة ليست من نوع مدعوم أو تجاوزت حجم ٣٢٠ كيلوبايت.',415);
    const id=crypto.randomUUID().replaceAll('-','');
    const result=await db.prepare('INSERT INTO cms_media(id,label,alt_text,mime,data,byte_length,updated_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM cms_media) < ?').bind(id,label,alt,mime,data.buffer,data.byteLength,now,MAX_ITEMS).run();
    return changed(result)?redirect('/media'):plain('بلغت الحد الأقصى للمكتبة (١٠٠ صورة شاملة المؤرشف).',409);
  }
  const id=f.get('id'),version=Number(f.get('version'));
  if(typeof id!=='string'||!idPattern.test(id)||!Number.isSafeInteger(version)||version<1)return plain('بيانات الصورة غير صالحة.');
  if(action==='edit'){
    const label=checkedText(f,'label',150,true),alt=checkedText(f,'alt',220);
    if(label===null||alt===null)return plain('راجع الاسم والنص البديل.');
    const result=await db.prepare('UPDATE cms_media SET label=?,alt_text=?,updated_at=?,version=version+1 WHERE id=? AND version=?').bind(label,alt,now,id,version).run();
    return changed(result)?redirect('/media'):plain('تغيرت الصورة منذ فتحها. حدّث الصفحة وأعد المحاولة.',409);
  }
  const transitions={publish:['published','draft','draft'],archive:['archived','draft','published'],restore:['draft','archived','archived']};
  if(typeof action!=='string'||!Object.hasOwn(transitions,action))return plain('الإجراء غير معروف.');
  const [to,fromA,fromB]=transitions[action];
  const result=await db.prepare('UPDATE cms_media SET status=?,updated_at=?,version=version+1 WHERE id=? AND version=? AND status IN (?,?)').bind(to,now,id,version,fromA,fromB).run();
  return changed(result)?redirect('/media'):plain('تغيرت الصورة منذ فتحها. حدّث الصفحة وأعد المحاولة.',409);
}
async function serveMedia(req,db,id,publicOnly) {
  if(!['GET','HEAD'].includes(req.method))return plain('غير متاح.',405);
  const fields=req.method==='HEAD'?'mime,byte_length':'mime,data,byte_length';
  const row=await db.prepare('SELECT '+fields+' FROM cms_media WHERE id=?'+(publicOnly?" AND status='published'":"")).bind(id).first();
  if(!row || !['image/png','image/jpeg','image/webp'].includes(row.mime))return plain('الصورة غير متاحة.',404);
  return new Response(req.method==='HEAD'?null:new Uint8Array(row.data),{headers:{...common,'Content-Type':row.mime,'Content-Length':String(row.byte_length),'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin',...(publicOnly?{}:{'X-Robots-Tag':'noindex, nofollow'})}});
}
export async function listActiveSections(db) {
  return (await db.prepare("SELECT slug,title,summary,sort_order FROM cms_sections WHERE status='active' ORDER BY sort_order,slug LIMIT 100").all()).results;
}
// Call directly from the public Worker. Returns null when route is unrelated.
export async function handlePublicLibrary(req,db) {
  const u=new URL(req.url),id=u.pathname.startsWith('/media/')?u.pathname.slice(7):'';
  if(u.origin!==PUBLIC || (u.pathname!=='/_sections'&&!idPattern.test(id)))return null;
  try {
    if(!['GET','HEAD'].includes(req.method))return plain('غير متاح.',405);
    if(id)return await serveMedia(req,db,id,true);
    return new Response(req.method==='HEAD'?null:JSON.stringify(await listActiveSections(db)),{headers:{...common,'Content-Type':'application/json; charset=utf-8'}});
  } catch { return plain('غير متاح مؤقتًا.',503); }
}
// The authorization callback must verify Access and the actor's library permission.
export async function handleAdminLibrary(req,db,authorize) {
  const u=new URL(req.url),id=u.pathname.startsWith('/media/')?u.pathname.slice(7):'';
  if(u.origin!==ADMIN || (!['/sections','/media'].includes(u.pathname)&&!idPattern.test(id)))return null;
  try {
    const mayManage=await authorize(req,u.pathname.startsWith('/media')?'manageMedia':'manageSections');
    if(!mayManage)return plain('الوصول غير مصرح به.',403);
    if(req.method==='POST' && req.headers.get('Origin')!==ADMIN)return plain('مصدر الطلب غير مصرح به.',403);
    if(id)return await serveMedia(req,db,id,false);
    if(req.method==='POST')return u.pathname==='/sections'?await updateSection(req,db):await updateMedia(req,db);
    if(!['GET','HEAD'].includes(req.method))return plain('غير متاح.',405);
    return u.pathname==='/sections'?await sectionsPage(req,db):await mediaPage(req,db);
  } catch { return plain('غير متاح مؤقتًا.',503); }
}
