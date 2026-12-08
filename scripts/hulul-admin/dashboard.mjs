const escape = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = n => Number(n || 0).toLocaleString('ar-SA');
const labels = {home:'الرئيسية',search:'البحث',noor:'نظام نور',madrasati:'منصة مدرستي',huduri:'تطبيق حضوري'};
const periods = new Map([[7,'٧ أيام'],[30,'٣٠ يومًا'],[90,'٩٠ يومًا'],[0,'كل الفترة']]);
const css = `
:root{color-scheme:dark;--bg:#091215;--surface:#132327;--top:#101c20;--hover:#1b3136;--border:#30464b;--ink:#f2f7f5;--muted:#b5c8c7;--teal:#83d3cd;--gold:#e0c77d;--mint:#b1d992}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,Tahoma,Arial,sans-serif;line-height:1.55}
.shell{width:min(1280px,100%);margin:auto;padding:clamp(12px,2.8vw,38px) clamp(12px,2.8vw,38px) max(24px,env(safe-area-inset-bottom))}
header,.panel,.kpi{border:1px solid var(--border);border-radius:16px;background:var(--surface)}
header{display:flex;gap:12px;align-items:center;background:linear-gradient(115deg,#172a2e,#102024 70%);padding:clamp(12px,2.4vw,22px);border-block-start-color:var(--gold)}
header img{width:50px;height:50px;object-fit:contain;border:1px solid var(--border);border-radius:13px;background:#0c181b;flex:none}header a{margin-inline-start:auto;flex:none}
h1,h2,h3,p{margin:0}h1{font-size:clamp(1.15rem,4vw,1.6rem);line-height:1.25}h2{font-size:clamp(1.12rem,3.7vw,1.42rem);line-height:1.3}h3{font-size:1.02rem}.eyebrow{display:block;color:var(--gold);font-size:.74rem;font-weight:750;margin-block-end:2px}.muted{color:var(--muted);font-size:.82rem}.muted:not(small){margin-block-start:5px}
a{color:inherit;text-decoration:none}a:focus-visible,.table-scroll:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
.button{display:inline-flex;justify-content:center;align-items:center;min-height:44px;padding:4px 10px;border-radius:9px;border:1px solid var(--border);color:var(--ink);background:var(--top);font-size:.78rem;font-weight:640;text-align:center}
.button:hover,.menu a:hover,.periods a:hover{background:var(--hover)}
.content{display:grid;gap:14px;margin-block-start:14px;grid-template-areas:"overview" "navigation" "reports"}
.overview{grid-area:overview;min-width:0;padding:clamp(12px,2vw,20px)}.toolbar{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-block-end:12px}.toolbar-text{flex:1 1 150px}
.actions{display:flex;gap:6px;flex-wrap:wrap}
.periods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;padding:3px;background:var(--top);border:1px solid var(--border);border-radius:11px}
.periods a{display:flex;align-items:center;justify-content:center;min-height:42px;padding:3px;text-align:center;border-radius:7px;font-size:.81rem;color:var(--muted)}
.periods [aria-current]{color:#071819;background:var(--teal);font-weight:780}
.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:12px 0 0}
.kpi{padding:8px;background:var(--top);min-width:0;display:flex;flex-direction:column;gap:4px;min-height:85px;justify-content:center;border-radius:11px}
.kpi dt{font-size:clamp(.67rem,2.75vw,.86rem);color:var(--muted);font-weight:625;line-height:1.4}.kpi dd{margin:0;color:var(--teal);font-size:clamp(1.5rem,6vw,2.2rem);font-weight:780;line-height:1.25;overflow-wrap:anywhere}
.kpi:nth-child(2) dd{color:var(--mint)}.kpi:nth-child(3) dd{color:var(--gold)}
.navigation{grid-area:navigation;min-width:0;padding:12px}.menu{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-block-start:10px}
.menu a{min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:5px;border:1px solid var(--border);background:var(--top);border-radius:9px;padding:6px 8px;font-size:.77rem;font-weight:640}
.menu a span:last-child{color:var(--gold);font-size:1rem}.menu a:nth-child(1){border-color:#72998d}.menu a:last-child:nth-child(odd){grid-column:1/-1}.reports{grid-area:reports;display:grid;gap:12px;min-width:0}.report{padding:12px;min-width:0}.table-scroll{overflow-x:auto;margin-block-start:8px}table{width:100%;border-collapse:collapse;font-size:.82rem}th,td{text-align:start;border-bottom:1px solid var(--border);padding:8px 4px}th{color:var(--muted);font-weight:670;font-size:.73rem}td:not(:first-child){white-space:nowrap}td:first-child{overflow-wrap:anywhere}tbody tr:last-child td{border:0}
meter{width:clamp(30px,10vw,88px);height:12px;accent-color:var(--teal)}meter::-webkit-meter-bar{background:#253d40;border:0;border-radius:5px}meter::-webkit-meter-optimum-value{background:var(--teal);border-radius:5px}
footer{padding:14px 2px 0;color:var(--muted);font-size:.76rem}
@media(min-width:760px){.content{gap:16px;grid-template-columns:220px minmax(0,1fr);grid-template-areas:"navigation overview" "navigation reports"} .menu{grid-template-columns:1fr}.navigation{align-self:start;padding:18px}.report{padding:16px}.kpi{padding:13px}.menu a{font-size:.85rem}}
@media(min-width:1110px){.reports{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}.shell{padding-block-start:28px}.metrics{gap:12px}}
@media(max-width:350px){header{gap:8px}header img{width:39px;height:39px}.button{font-size:.7rem}.kpi{padding:5px}.menu{gap:5px}table td,table th{padding-inline:3px}}
`;

function row(items) { return '<tr>'+items.map(i=>'<td>'+i+'</td>').join('')+'</tr>'; }
function table(name,heads,rows) {
 return '<div class="table-scroll" tabindex="0" role="region" aria-label="'+escape(name)+'"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+(rows||'<tr><td colspan="'+heads.length+'">لا توجد بيانات لهذه الفترة</td></tr>')+'</tbody></table></div>';
}
export function renderDashboard({days,stats,daily,pages,links,mayExport}) {
 const selected=periods.get(days), max=Math.max(1,...daily.map(r=>Number(r.views)||0));
 const visitRows=daily.map(r=>row(['<bdi>'+escape(r.day)+'</bdi>',number(r.views),number(r.sessions),'<meter min="0" max="'+max+'" value="'+(Number(r.views)||0)+'" aria-label="نشاط المشاهدات"></meter>'])).join('');
 const pageRows=pages.map(r=>row([escape(Object.hasOwn(labels,r.page)?labels[r.page]:/^article-\d+$/.test(r.page)?'مقال رقم '+r.page.slice(8):r.page),number(r.views),number(r.sessions)])).join('');
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#091215"><title>لوحة الإدارة | حلول الذات</title><style>${css}</style></head><body><div class="shell" data-view="hulul-admin-dashboard-v2">
 <header><img src="https://hulul.athat.app/icons/icon-512.png" alt="" width="50" height="50"><div><span class="eyebrow">حلول الذات</span><h1>لوحة الإدارة</h1></div><a class="button" href="https://hulul.athat.app/">عرض الموقع <span aria-hidden="true">↗︎</span></a></header>
 <main class="content">
 <section class="panel overview" aria-labelledby="overview-title"><div class="toolbar"><div class="toolbar-text"><h2 id="overview-title">نظرة عامة</h2><p class="muted">إحصاءات الاستخدام · ${selected}</p></div><div class="actions"><a class="button" href="/?days=${days}">تحديث</a>${mayExport?'<a class="button" href="/export.csv?days='+days+'">تصدير CSV</a>':''}</div></div>
 <nav class="periods" aria-label="الفترة الإحصائية">${Array.from(periods,([value,label])=>'<a href="/?days='+value+'"'+(days===value?' aria-current="page"':'')+'>'+label+'</a>').join('')}</nav>
 <dl class="metrics">${[['مشاهدات الصفحات',stats.views],['جلسات الزيارة',stats.sessions],['صفحات تمت زيارتها',stats.pages]].map(([label,value])=>'<div class="kpi"><dt>'+label+'</dt><dd>'+number(value)+'</dd></div>').join('')}</dl></section>
 <aside class="panel navigation"><h3>إدارة الموقع</h3><nav class="menu" aria-label="أدوات الإدارة">${links.map(([path,label])=>'<a href="'+escape(path)+'"><span>'+escape(label)+'</span><span aria-hidden="true">‹</span></a>').join('')}</nav></aside>
 <div class="reports"><section class="panel report" aria-labelledby="day-title"><h3 id="day-title">الزيارات حسب اليوم</h3>${table('الزيارات حسب اليوم',['التاريخ','المشاهدات','الجلسات','النشاط'],visitRows)}</section><section class="panel report" aria-labelledby="pages-title"><h3 id="pages-title">الصفحات الأكثر مشاهدة</h3>${table('الصفحات الأكثر مشاهدة',['الصفحة','المشاهدات','الجلسات'],pageRows)}</section></div></main>
 <footer>الجلسات لا تمثل عدد الأشخاص الفريدين. الإحصاءات منذ بدء التسجيل، بتوقيت السعودية.</footer></div></body></html>`;
}
