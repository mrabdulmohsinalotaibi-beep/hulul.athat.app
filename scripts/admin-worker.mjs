import { renderDashboard } from './hulul-admin/dashboard.mjs';
import { routeSiteSettings } from './site-settings.mjs';
import { handleAdminLibrary,listActiveSections } from './cms-library.mjs';
import { membersPage } from './hulul-admin/members-page.mjs';
import { accessIdentityEmail } from './hulul-admin/access.mjs';
import { can, resolveActor, membersResponse, mayChangeArticle } from './hulul-admin/roles.mjs';
function controls(member){
 return (can(member,'sections:write')?'<a href="/sections">الأقسام</a>':'')+
  (can(member,'media:write')?'<a href="/media">الوسائط</a>':'')+
  (member.role==='owner'?'<a href="/settings">إعدادات الموقع</a><a href="/cms/members">المديرون والصلاحيات</a>':'');
}
export default {async fetch(req,env,ctx){
const u=new URL(req.url);const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src https://hulul.athat.app; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const adminOrigin='https://admin.hulul.athat.app';
const forbidden=()=>new Response('غير مصرح',{status:403,headers});
if(u.origin!==adminOrigin)return forbidden();
const email=await accessIdentityEmail(req,env,ctx);
const member=await resolveActor({db:env.TRAFFIC,ownerEmail:env.ADMIN_EMAIL,verifiedEmail:email});
if(!member)return forbidden();
const settings=await routeSiteSettings(req,env.TRAFFIC,{isOwner:member.role==='owner',actorEmail:member.email});
if(settings)return settings;
const library=await handleAdminLibrary(req,env.TRAFFIC,(_req,role)=>can(member,role==='manageMedia'?'media:write':'sections:write'));
if(library)return library;
if(u.pathname==='/cms/members')return membersPage(req,{actor:member,db:env.TRAFFIC,ownerEmail:env.ADMIN_EMAIL,trustedOrigin:adminOrigin});
if(u.pathname==='/api/admin/members')return membersResponse(req,{actor:member,db:env.TRAFFIC,ownerEmail:env.ADMIN_EMAIL,trustedOrigin:adminOrigin});
if(u.pathname==='/cms'||u.pathname.startsWith('/cms/')){try{return await cms(req,env,u,headers,member)}catch{return new Response('تعذر تنفيذ العملية',{status:503,headers})}}
if(!['GET','HEAD'].includes(req.method))return new Response('Method not allowed',{status:405,headers});
if(u.pathname!=='/'&&u.pathname!=='/export.csv')return new Response('Not found',{status:404,headers});
if(!can(member,u.pathname==='/export.csv'?'articles:backup':'dashboard:read'))return forbidden();
const days=[7,30,90,0].includes(Number(u.searchParams.get('days')))&&u.searchParams.has('days')?Number(u.searchParams.get('days')):30;
const cutoff=new Date(Date.now()+10800000-Math.max(0,days-1)*86400000).toISOString().slice(0,10);const where=days?' WHERE day >= ?':'';
const q=(sql)=>{const s=env.TRAFFIC.prepare(sql+where);return days?s.bind(cutoff):s};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Number(x||0).toLocaleString('ar-SA');
try {
const [tot,daily,pages]=await env.TRAFFIC.batch([q('SELECT SUM(views) views,SUM(sessions) sessions,COUNT(DISTINCT page) pages FROM traffic'),(days?env.TRAFFIC.prepare('SELECT day,SUM(views) views,SUM(sessions) sessions FROM traffic'+where+' GROUP BY day ORDER BY day DESC').bind(cutoff):env.TRAFFIC.prepare('SELECT day,SUM(views) views,SUM(sessions) sessions FROM traffic GROUP BY day ORDER BY day DESC')),(days?env.TRAFFIC.prepare('SELECT page,SUM(views) views,SUM(sessions) sessions FROM traffic'+where+' GROUP BY page ORDER BY views DESC').bind(cutoff):env.TRAFFIC.prepare('SELECT page,SUM(views) views,SUM(sessions) sessions FROM traffic GROUP BY page ORDER BY views DESC'))]);
if(u.pathname==='/export.csv'){const csv='\uFEFFdate,views,sessions\n'+daily.results.map(r=>[r.day,r.views,r.sessions].join(',')).join('\n');return new Response(req.method==='HEAD'?null:csv,{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="hulul-traffic.csv"'}})}
const links=[['/cms','إدارة المقالات']];
if(can(member,'sections:write'))links.push(['/sections','الأقسام']);
if(can(member,'media:write'))links.push(['/media','الوسائط']);
if(member.role==='owner')links.push(['/settings','إعدادات الموقع'],['/cms/members','المديرون والصلاحيات']);
const html=renderDashboard({days,stats:tot.results[0]||{},daily:daily.results,pages:pages.results,links,mayExport:can(member,'articles:backup')});
return new Response(req.method==='HEAD'?null:html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}catch(e){return new Response('تعذر قراءة الإحصاءات حاليًا',{status:503,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}})}
}}
async function cms(req,env,u,headers,member){
const db=env.TRAFFIC, actor=member.email;
const forbidden=()=>new Response('غير مصرح',{status:403,headers});
if(!can(member,'articles:read'))return forbidden();
if(u.pathname==='/cms/backup'&&!can(member,'articles:backup'))return forbidden();
if(u.pathname==='/cms/audit'&&!can(member,'activity:read'))return forbidden();
if(u.pathname==='/cms/edit'&&!can(member,'articles:write'))return forbidden();
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const states={published:'منشور',draft:'مسودة',paused:'موقوف',archived:'مؤرشف',trash:'سلة المهملات'};
const cats=Object.fromEntries((await listActiveSections(db)).map(s=>[s.slug,s.title]));
const response=(s,status=200)=>new Response(s,{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
const page=(body,status=200)=>response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>إدارة المحتوى | حلول الذات</title><style>:root{color-scheme:dark;--bg:#050d0f;--panel:#102326;--cyan:#22c5d1;--green:#a4dc8d;--yellow:#f8df55;--text:#f2f7f6;--muted:#b9d2cd;--border:#285356}*{box-sizing:border-box}body{background:var(--bg);color:var(--text);font:15px/1.7 Tahoma,Arial,sans-serif;margin:0}main{max-width:900px;margin:auto;padding:12px}header,section{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:14px;margin-bottom:12px}header{text-align:center;background:linear-gradient(125deg,#103339,#071719 55%,#30331c)}h1{font-size:1.4rem;color:var(--green)}h2{font-size:1.15rem;color:var(--cyan)}nav,.actions{display:flex;flex-wrap:wrap;gap:7px}a,button{display:inline-block;background:var(--panel);border:1px solid var(--border);border-radius:9px;padding:8px 12px;color:var(--text);font:inherit;text-decoration:none;cursor:pointer}.primary{background:var(--cyan);color:#061315;font-weight:bold}.danger{color:#ffb6b6;border-color:#915555}input,textarea,select{background:#071719;border:1px solid var(--border);border-radius:8px;color:var(--text);font:inherit;padding:9px;width:100%;margin:4px 0 10px}input[type=checkbox]{width:auto}label{display:block}textarea{min-height:220px}small{color:var(--muted)}.item{border-top:1px solid var(--border);padding:12px 0}.item h3{margin:0;font-size:1rem}.inline{display:inline}.filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--yellow)}@media(max-width:420px){main{padding:8px}section{padding:10px}}</style><main><header><img src="https://hulul.athat.app/icons/icon-512.png" width="64" height="64" alt="حلول الذات"><h1>حلول الذات | إدارة المحتوى</h1><nav><a href="/">الإحصاءات</a><a href="/cms">المقالات</a><a href="/cms?status=trash">المهملات</a>'+(can(member,'activity:read')?'<a href="/cms/audit">سجل النشاط</a>':'')+(can(member,'articles:backup')?'<a href="/cms/backup">نسخة احتياطية</a>':'')+(can(member,'articles:write')?'<a href="/cms/edit" class="primary">+ مقال جديد</a>':'')+controls(member)+'</nav></header>'+body+'</main></html>',status);
const redirect=()=>new Response(null,{status:303,headers:{...headers,Location:'/cms'}});
const id=Number(u.searchParams.get('id'));
if(req.method==='POST'){
if(u.pathname!=='/cms'||!can(member,'articles:write'))return forbidden();
if(req.headers.get('Origin')!==u.origin||!req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return response('Forbidden',403);
const len=Number(req.headers.get('Content-Length')||0);if(len>200000)return response('Too large',413);
const raw=await req.text();if(raw.length>200000)return response('Too large',413);
const f=new URLSearchParams(raw), action=f.get('action'), aid=Number(f.get('id')), rev=Number(f.get('revision'));
const old=aid?await db.prepare('SELECT * FROM cms_articles WHERE id=?').bind(aid).first():null;
if(action!=='save'&&!mayChangeArticle(member,{action,before:old?.status}))return forbidden();
if(aid&&(!old||old.revision!==rev))return page('<section>تغير المقال منذ فتحه. أعد فتحه قبل الحفظ. <a href="/cms">رجوع</a></section>',409);
if(action==='save'){
const title=(f.get('title')||'').trim(),body=(f.get('body')||'').trim(),categories=[...new Set([...f.getAll('category').filter(x=>Object.hasOwn(cats,x)),...(old?JSON.parse(old.categories).filter(x=>!Object.hasOwn(cats,x)):[])])],status=f.get('status');
if(!mayChangeArticle(member,{action,before:old?.status,after:status}))return forbidden();
if(!title||title.length>250||!body||body.length>60000||!categories.length||!['published','draft','paused','archived'].includes(status)||old?.status==='trash')return page('<section>تحقق من العنوان والمحتوى والقسم والحالة.</section>',400);
if(old){const result=await db.batch([db.prepare('INSERT INTO cms_audit(article_id,action,actor,snapshot) SELECT id,?, ?, ? FROM cms_articles WHERE id=? AND revision=?').bind('edit',actor,JSON.stringify(old),aid,rev),db.prepare('UPDATE cms_articles SET title=?,categories=?,body=?,status=?,updated_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=? AND revision=?').bind(title,JSON.stringify(categories),body,status,aid,rev)]);if(!result[1].meta.changes)return page('<section>تعارض تعديل.</section>',409)}
else {await db.batch([db.prepare('INSERT INTO cms_articles(title,categories,body,status) VALUES(?,?,?,?)').bind(title,JSON.stringify(categories),body,status),db.prepare("INSERT INTO cms_audit(article_id,action,actor) VALUES(last_insert_rowid(),'create',?)").bind(actor)])}
return redirect();
}
if(!old)return response('Not found',404);
let status=action==='restore'?(old.previous_status==='trash'?'draft':old.previous_status):action;
if(!Object.hasOwn(states,status)||action==='restore'&&old.status!=='trash'||old.status==='trash'&&action!=='restore')return response('Invalid action',400);
const result=await db.batch([db.prepare('INSERT INTO cms_audit(article_id,action,actor,snapshot) SELECT id,?,?,? FROM cms_articles WHERE id=? AND revision=?').bind(action,actor,JSON.stringify(old),aid,rev),db.prepare('UPDATE cms_articles SET status=?,previous_status=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?').bind(status,old.status,aid,rev)]);
return result[1].meta.changes?redirect():response('Conflict',409);
}
if(!['GET','HEAD'].includes(req.method))return response('Method not allowed',405);
if(u.pathname==='/cms/backup'){const rows=await db.prepare('SELECT * FROM cms_articles ORDER BY id').all();return new Response(JSON.stringify({version:1,exported_at:new Date().toISOString(),articles:rows.results}),{headers:{...headers,'Content-Type':'application/json','Content-Disposition':'attachment; filename="hulul-content-backup.json"'}})}
if(u.pathname==='/cms/audit'){const rows=await db.prepare('SELECT article_id,action,actor,created_at FROM cms_audit ORDER BY id DESC LIMIT 100').all();return page('<section><h2>سجل آخر 100 إجراء</h2>'+rows.results.map(r=>'<div class="item">'+e(r.action)+' | '+e(r.article_id)+' | '+e(r.created_at)+'<br><small>'+e(r.actor)+'</small></div>').join('')+'</section>')}
if(u.pathname==='/cms/edit'){const a=id?await db.prepare('SELECT * FROM cms_articles WHERE id=?').bind(id).first():{id:0,title:'',body:'',categories:'[]',status:'draft',revision:0};if(a&&!mayChangeArticle(member,{action:'save',before:a.status,after:a.status}))return forbidden();if(!a||a.status==='trash')return page('<section>المقال غير متاح للتحرير.</section>',404);return page('<section><h2>'+ (id?'تعديل المقال':'إضافة مقال')+'</h2><form method="post" action="/cms"><input type="hidden" name="action" value="save"><input type="hidden" name="id" value="'+a.id+'"><input type="hidden" name="revision" value="'+a.revision+'"><label>العنوان<input name="title" required maxlength="250" value="'+e(a.title)+'"></label><label>الأقسام</label>'+Object.entries(cats).map(([k,v])=>'<label><input type="checkbox" name="category" value="'+k+'" '+(JSON.parse(a.categories).includes(k)?'checked':'')+'> '+e(v)+'</label>').join('')+'<label>المحتوى (يدعم HTML المبسط؛ لإضافة صورة منشورة انسخ وسمها من صفحة الوسائط)<textarea name="body" required maxlength="60000">'+e(a.body)+'</textarea></label><label>حالة النشر<select name="status">'+Object.entries(states).filter(([k])=>k!=='trash'&&mayChangeArticle(member,{action:'save',before:id?a.status:undefined,after:k})).map(([k,v])=>'<option value="'+k+'" '+(a.status===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><button class="primary">حفظ المقال</button> <a href="/cms">إلغاء</a></form></section>')}
if(u.pathname!=='/cms')return response('Not found',404);
const search=(u.searchParams.get('q')||'').slice(0,150),status=u.searchParams.get('status')||'',category=u.searchParams.get('category')||'';
const cond=[],params=[];if(search){cond.push('instr(title,?)>0');params.push(search)}if(Object.hasOwn(states,status)){cond.push('status=?');params.push(status)}else cond.push("status<>'trash'");if(Object.hasOwn(cats,category)){cond.push('instr(categories,?)>0');params.push('"'+category+'"')}
const rows=await db.prepare('SELECT id,title,categories,status,revision,updated_at FROM cms_articles WHERE '+cond.join(' AND ')+' ORDER BY updated_at DESC,id DESC LIMIT 500').bind(...params).all();
const counts=await db.prepare('SELECT status,COUNT(*) n FROM cms_articles GROUP BY status').all();
const btn=(a,k,v)=>!mayChangeArticle(member,{action:k,before:a.status})?'':'<form class="inline" method="post" action="/cms"><input type="hidden" name="id" value="'+a.id+'"><input type="hidden" name="revision" value="'+a.revision+'"><button name="action" value="'+k+'" '+(k==='trash'?'class="danger"':'')+'>'+v+'</button></form>';
return page('<section><h2>المقالات والأدلة</h2><p>'+counts.results.map(r=>e(states[r.status])+': '+r.n).join(' | ')+'</p><form method="get" action="/cms"><input name="q" placeholder="ابحث عن مقال" value="'+e(search)+'"><div class="filters"><select name="status"><option value="">كل الحالات عدا المهملات</option>'+Object.entries(states).map(([k,v])=>'<option value="'+k+'" '+(status===k?'selected':'')+'>'+v+'</option>').join('')+'</select><select name="category"><option value="">كل الأقسام</option>'+Object.entries(cats).map(([k,v])=>'<option value="'+k+'" '+(category===k?'selected':'')+'>'+e(v)+'</option>').join('')+'</select></div><button>بحث وتصفية</button></form></section><section><small>'+rows.results.length+' نتيجة</small>'+rows.results.map(a=>'<div class="item"><h3>'+e(a.title)+'</h3><small>'+e(states[a.status])+' | '+JSON.parse(a.categories).map(x=>e(cats[x]||x)).join('، ')+'</small><div class="actions">'+(a.status==='trash'?btn(a,'restore','استعادة'):(mayChangeArticle(member,{action:'save',before:a.status,after:a.status})?'<a href="/cms/edit?id='+a.id+'">تعديل</a>':'')+ (a.status==='published'?'<a href="https://hulul.athat.app/#/article/'+a.id+'">عرض</a>'+btn(a,'paused','إيقاف'):btn(a,'published','تنشيط ونشر'))+btn(a,'archived','أرشفة')+btn(a,'trash','نقل للمهملات'))+'</div></div>').join('')+'</section>');
}

