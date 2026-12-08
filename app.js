"use strict";
const catalog=[];
const bodies=Object.create(null);
let contentReady=false;
const main=document.getElementById("main");
const sections={noor:{name:"نظام نور",icon:"🎓",accent:"#f8df55",surface:"#242d1c",desc:"التسجيل والنقل • النتائج والشهادات • الحسابات",groups:[["التسجيل والنقل",[87,84,262]],["بيانات الطلاب والنتائج",[83,85]],["الحسابات والدعم",[82,86,75,260,261]]]},madrasati:{name:"منصة مدرستي",icon:"📚",accent:"#22c5d1",surface:"#102c32",desc:"الدروس والواجبات • الفصول الافتراضية • الدخول",groups:[["الحسابات والأمان",[7,259,6,261]],["الدروس والواجبات",[26,73,263]],["الفصول الافتراضية والدعم",[28,71,8,75,260]]]}};
sections.huduri={name:"تطبيق حضوري",icon:"◷",accent:"#8ce1b0",surface:"#183329",desc:"الحضور والانصراف • الموقع • الدعم للمعلمين",groups:window.HUDURI_GROUPS};
for(const key of ['noor','madrasati'])sections[key].groups.push(...window.EDUCATION_GROUPS[key]);
const defaultSections=Object.fromEntries(Object.entries(sections));
let siteSettings={};
function applySections(records){
 if(!Array.isArray(records)||records.length>100||records.some(x=>!x||!/^[a-z][a-z0-9-]{0,39}$/.test(x.slug)||['admin','article','search','media','home','constructor','prototype'].includes(x.slug)||typeof x.title!=='string'||typeof x.summary!=='string'))return;
 const nav=document.querySelector('nav[aria-label="التنقل الرئيسي"]');
 for(const item of nav?.querySelectorAll('a[href^="#/"]')||[])if(item.getAttribute('href')!=='#/')item.remove();
 for(const key of Object.keys(sections))delete sections[key];
 for(const [i,row] of records.entries()){
  const base=Object.hasOwn(defaultSections,row.slug)?defaultSections[row.slug]:{icon:"▤",accent:"#a4dc8d",surface:"#19312b",groups:[]};
  sections[row.slug]={...base,name:row.title,desc:row.summary};
  if(nav&&i<6)nav.append(link(({noor:"نور",madrasati:"مدرستي",huduri:"حضوري"})[row.slug]&&row.title===base.name?({noor:"نور",madrasati:"مدرستي",huduri:"حضوري"})[row.slug]:row.title,"#/"+row.slug));
 }
}
const icons={82:"🔑",7:"🔐",87:"👤",85:"▣",73:"📎",260:"◉",84:"⇄",262:"🚌",83:"👥",86:"◷",75:"🔔",261:"🛡",259:"👤",6:"🛡",26:"▤",263:"▣",28:"🎥",71:"◉",8:"◷"};
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function link(text,href,cls){const el=node("a",cls,text);el.href=href;return el}
function grid(parent){const g=node("div","grid");parent.append(g);return g}
function card(id,label){const a=catalog.find(x=>x.id===id);if(!a)return null;const l=link("","#/article/"+id,"guide");l.append(node("span","icon",icons[id]||"▤"));const b=node("div");b.append(node("strong","",a.title||label),node("small","","عرض خطوات الحل"));l.append(b,node("span","arrow","‹"));return l}
function searchBox(parent,value=""){const form=node("form","search");const input=node("input");input.type="search";input.placeholder="اكتب مشكلتك هنا…";input.setAttribute("aria-label","ابحث عن حل");input.value=value;const b=node("button","","بحث");b.type="submit";form.append(input,b);form.addEventListener("submit",e=>{e.preventDefault();location.hash="#/search/"+encodeURIComponent(input.value.trim())});parent.append(form)}
function home(){const hero=node("section","hero");hero.append(node("h1","",siteSettings.homeTitle||"حلول تقنية تبدأ من هنا"),node("p","",siteSettings.homeDescription||"للطلاب وأولياء الأمور والمعلمين • خطوات مبسطة للوصول إلى الحل"));searchBox(hero);main.append(hero);if(siteSettings.announcement)main.append(node("p","notice",siteSettings.announcement));const g=grid(main);g.classList.add("home-platforms");for(const [key,s] of Object.entries(sections)){const p=link("","#/"+key,"platform");p.style.setProperty("--accent",s.accent);p.style.setProperty("--surface",s.surface);p.append(node("span","icon",s.icon),node("h2","",s.name),node("p","muted",s.desc),node("small","muted",catalog.filter(a=>a.categories.includes(key)).length+" دليلًا وحلًا"),node("span","cta","استعرض الحلول ←"));g.append(p)}const quick=node("section","home-quick");quick.append(node("h2","","وصول سريع للحلول"));const q=grid(quick);for(const [id,t] of [[82,"كلمة مرور نور"],[7,"حساب مدرستي"],[87,"تسجيل طالب مستجد"],[85,"طباعة الشهادات"],[73,"رفع الواجبات"],[260,"طلب الدعم الفني"]]){const c=card(id,t);if(c)q.append(c)};main.append(quick);const n=node("p","notice","لا تشارك كلمة المرور أو رموز التحقق مع أي شخص.");main.append(n)}
function section(key){const s=sections[key];const hero=node("section","hero");hero.style.borderColor=s.accent;hero.append(node("h1","",s.icon+" "+s.name),node("p","",s.desc));main.append(hero);if(key==='huduri')huduriTools(hero);const placed=new Set(s.groups.flatMap(([,ids])=>ids));const extra=catalog.filter(a=>a.categories.includes(key)&&!placed.has(a.id)).map(a=>a.id);for(const [title,ids] of [...s.groups,...(extra.length?[["أدلة إضافية",extra]]:[])]){const cards=ids.filter(id=>catalog.some(a=>a.id===id&&a.categories.includes(key))).map(id=>card(id));if(!cards.length)continue;const group=node("section","group");group.style.setProperty("--accent",s.accent);group.append(node("h2","",title));const g=grid(group);g.append(...cards);main.append(group)}}
function androidEdgeAdvice(body){const originals=[...body.querySelectorAll('a[href]')].filter(a=>{try{return new URL(a.href).hostname==="schools.madrasati.sa"}catch{return false}});if(!originals.length)return;const notice=node("aside","android-edge-advice");notice.setAttribute("aria-label","حل إضافي لمستخدمي أندرويد");notice.append(node("h3","","إذا لم يفتح الرابط"),node("p","","إذا لم يفتح رابط منصة مدرستي أو استعادة كلمة المرور على جهاز أندرويد أو التابلت، أو ظهرت رسالة «اتصالك غير خاص» في المتصفح الحالي، جرّب فتح الرابط نفسه باستخدام متصفح Microsoft Edge (مايكروسوفت إيدج)."),node("p","","إذا استمر تحذير الأمان في Edge، فلا تتجاوزه ولا تدخل بياناتك الشخصية."));const original=originals[0];const p=original.closest("p");if(p)p.after(notice);else original.after(notice)}
function article(id){const a=catalog.find(x=>x.id===id);if(!a||!bodies[id])return missing();const el=node("article","article");el.append(node("p","muted","دليل الحلول التقنية"),node("h1","",a.title),node("div","byline author-identity"));el.querySelector(".byline").append(node("span","","إعداد: أ. عبدالمحسن العتيبي"),node("small","author-role","الموجّه الطلابي بمتوسطة العلاء بن الحضرمي بمكة المكرمة"));const body=node("div","article-body");const doc=new DOMParser().parseFromString(bodies[id],"text/html");const allowed=new Set(["IMG","P","H2","H3","H4","OL","UL","LI","A","STRONG","B","EM","I","BR","SPAN"]);function copy(src,dest){for(const child of src.childNodes){if(child.nodeType===3){dest.append(document.createTextNode(child.textContent));continue}if(child.nodeType!==1)continue;if(!allowed.has(child.tagName)){if(!["SCRIPT","STYLE","IFRAME","OBJECT","SVG"].includes(child.tagName))copy(child,dest);continue}const x=document.createElement(child.tagName.toLowerCase());if(child.tagName==="IMG"){try{const image=new URL(child.getAttribute("src"),location.origin);if(image.origin!==location.origin||!/^\/media\/[a-f0-9]{32}$/.test(image.pathname)||image.search||image.hash)continue;x.src=image.pathname;x.alt=(child.getAttribute("alt")||"").slice(0,220);x.loading="lazy";x.style.maxWidth="100%";x.style.height="auto"}catch{continue}}if(child.tagName==="A"){try{const u=new URL(child.getAttribute("href"));if(u.protocol==="https:"){x.href=u.href;x.target="_blank";x.rel="noopener noreferrer"}}catch{}}copy(child,x);dest.append(x)}}copy(doc.body,body);androidEdgeAdvice(body);el.append(body);main.append(el);document.title=a.title+" | حلول الذات"}
function norm(s){return s.toLowerCase().normalize("NFKD").replace(/[\u064b-\u065f\u0670]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")}
function search(q){main.append(node("h1","","نتائج البحث"));searchBox(main,q);const terms=norm(q).split(/\s+/).filter(Boolean);const results=catalog.filter(a=>terms.every(t=>norm(a.title+" "+(bodies[a.id]||"")).includes(t)));main.append(node("p","muted",results.length+" نتيجة"));const g=grid(main);results.forEach(a=>g.append(card(a.id)));if(!results.length)main.append(node("p","","لم نجد نتائج. جرّب كلمات أخرى."))}
function missing(){main.append(node("h1","","الصفحة غير موجودة"),link("العودة للرئيسية","#/","cta"))}
function render(){main.replaceChildren();document.title="حلول الذات | منصة المعرفة والدعم التقني التعليمي";let path=location.hash.slice(2).split("/");document.body.classList.toggle("home-page",!path[0]);if(!contentReady){const notice=node("p","notice","تعذر تحميل الأدلة الآن. تحقق من اتصالك ثم أعد المحاولة.");const retry=node("button","cta","إعادة المحاولة");retry.onclick=renderAndRecord;main.append(notice,retry);return}if(!path[0])home();else if(Object.hasOwn(sections,path[0]))section(path[0]);else if(path[0]==="article")article(Number(path[1]));else if(path[0]==="search"){let q="";try{q=decodeURIComponent(path.slice(1).join("/"))}catch{}search(q)}else missing();window.scrollTo(0,0)}
function recordView(){if(!location.protocol.startsWith("https")||location.hostname!=="hulul.athat.app")return;const route=location.hash.slice(2).split("/");let page=!route[0]?"home":route[0]==="search"?"search":route[0]==="article"&&catalog.some(a=>String(a.id)===route[1])?"article-"+route[1]:Object.hasOwn(sections,route[0])?route[0]:null;if(!page)return;let first=0;try{const day=new Date(Date.now()+10800000).toISOString().slice(0,10);if(sessionStorage.getItem("hulul-visit-day")!==day){first=1;sessionStorage.setItem("hulul-visit-day",day)}}catch{}fetch("/_visit",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",keepalive:true,body:JSON.stringify({page,first})}).catch(()=>{})}
let refreshGeneration=0;
async function renderAndRecord(record=true){
 const generation=++refreshGeneration;
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const opts={cache:'no-store',signal:controller.signal};
  const optional=async(path)=>{try{const r=await fetch(path,opts);return r.ok?await r.json():null}catch{return null}};
  const [r,managed,labels]=await Promise.all([fetch('/_content',opts),optional('/_sections'),optional('/_settings')]);
  if(!r.ok)throw Error('content unavailable');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.some(a=>!Number.isSafeInteger(a?.id)||a.id<1||typeof a.title!=="string"||!Array.isArray(a.categories)||typeof a.body!=="string"))throw Error('invalid content');
  if(generation!==refreshGeneration)return;
  catalog.splice(0,catalog.length,...rows.map(({id,title,categories})=>({id,title,categories})));
  for(const id of Object.keys(bodies))delete bodies[id];
  for(const a of rows)bodies[a.id]=a.body;
  applySections(managed);
  if(labels&&typeof labels==='object'){
   siteSettings=Object.fromEntries(['homeTitle','homeDescription','siteDescription','announcement'].filter(k=>typeof labels[k]==='string').map(k=>[k,labels[k].slice(0,240)]));
   const meta=document.querySelector('meta[name="description"]');
   if(meta&&siteSettings.siteDescription)meta.content=siteSettings.siteDescription;
  }
  contentReady=true;
 }catch{
  if(generation!==refreshGeneration)return;
  contentReady=false;catalog.length=0;
  for(const id of Object.keys(bodies))delete bodies[id];
 }finally{clearTimeout(timeout)}
 render();if(record&&contentReady)recordView();
}
window.addEventListener("hashchange",()=>renderAndRecord());
window.addEventListener("online",()=>renderAndRecord(false));
window.addEventListener("offline",()=>{refreshGeneration++;contentReady=false;catalog.length=0;for(const id of Object.keys(bodies))delete bodies[id];render()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")renderAndRecord(false)});
main.append(node("p","notice","جارٍ تحميل الأدلة…"));
renderAndRecord();


if("serviceWorker" in navigator && window.isSecureContext){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Offline setup unavailable",err)));}

function huduriTools(parent){
 const tools=node("section","group");tools.append(node("h2","","أدوات حضوري"),node("p","muted","تعمل داخل الجهاز دون إرسال المدخلات. أدوات إرشادية مستقلة وليست جزءًا من تطبيق الوزارة."));
 const g=grid(tools);
 function panel(title){const d=node("div","guide");d.style.display="block";d.append(node("h3","",title));g.append(d);return d}
 function select(d,label,options){const l=node("label","",label),s=node("select");options.forEach(([v,t])=>{const o=node("option","",t);o.value=v;s.append(o)});s.style.maxWidth="100%";l.append(s);d.append(l);return s}
 function field(d,label,type){const l=node("label","",label),i=node("input");i.type=type;i.style.maxWidth="100%";l.append(i);d.append(l);return i}
 function button(d,label,fn){const b=node("button","cta",label);b.type="button";b.onclick=fn;d.append(b);return b}
 const search=panel("الباحث عن رسالة الخطأ");searchBox(search);
 const diag=panel("مشخّص الأعطال الإرشادي");const group=select(diag,"نوع المشكلة ",window.HUDURI_GROUPS.map(([t,ids],i)=>[String(i),t]));const os=select(diag,"جهازك ",[["ios","آيفون"],["android","أندرويد"]]);const result=node("div");diag.append(result);button(diag,"عرض الحلول",()=>{result.replaceChildren(node("p","",os.value==="ios"?"راجع الإعدادات ← الخصوصية والأمن.":"راجع الإعدادات ← التطبيقات ← حضوري ← الأذونات."));for(const id of window.HUDURI_GROUPS[Number(group.value)][1]){const c=card(id);if(c)result.append(c)}});
 const calc=panel("حاسبة التأخر والانصراف المبكر");const start=field(calc,"بداية الدوام ","time"),arrival=field(calc,"وقت الحضور ","time"),end=field(calc,"نهاية الدوام ","time"),leave=field(calc,"وقت الانصراف ","time");const total=node("p");calc.append(total);button(calc,"احسب",()=>{const times=[start,arrival,end,leave].map(i=>i.value);if(times.some(v=>!v)){total.textContent="أدخل الأوقات الأربعة.";return}const [a,b,c,d]=times.map(v=>{const [h,m]=v.split(":").map(Number);return h*60+m});total.textContent=c<a||d<b?"هذه الحاسبة للدوام في اليوم نفسه. تحقق من ترتيب الأوقات.":"التأخر: "+Math.max(0,b-a)+" دقيقة، الانصراف المبكر: "+Math.max(0,c-d)+" دقيقة. لا يمثل احتسابًا رسميًا."});
 for(const title of ["مولّد البلاغ الفني","مولّد الاعتراض الإداري"]){const d=panel(title);const issue=field(d,"المشكلة ","text"),date=field(d,"التاريخ ","date"),time=field(d,"وقت المشكلة ","time");const output=node("textarea");output.rows=5;output.style.width="100%";output.setAttribute("aria-label","النص الناتج");d.append(output);button(d,"إنشاء النص",()=>{output.value=issue.value.trim()?"السلام عليكم ورحمة الله وبركاته، أطلب "+(title.includes("الاعتراض")?"مراجعة سجل الدوام":"معالجة مشكلة تطبيق حضوري")+"؛ المشكلة: "+issue.value+"، التاريخ: "+(date.value||"غير محدد")+"، الوقت: "+(time.value||"غير محدد")+". آمل التحقق وفق الشواهد والإجراء المعتمد. شكرًا.":"أدخل وصف المشكلة أولًا."});button(d,"نسخ النص",async()=>{if(!output.value)return;try{await navigator.clipboard.writeText(output.value)}catch{output.focus();output.select()}})}
 const ready=panel("فحص جاهزية الجوال");for(const t of ["التطبيق الرسمي محدّث","الموقع الدقيق مفعّل","الكاميرا مسموحة","الميكروفون مسموح","الاتصال يعمل","الوقت تلقائي"]){const l=node("label","",t),c=node("input");c.type="checkbox";l.prepend(c);l.style.display="block";ready.append(l)}ready.append(node("p","muted","قائمة يدوية؛ لا تفحص الأذونات تلقائيًا."));
 parent.after(tools);
}
