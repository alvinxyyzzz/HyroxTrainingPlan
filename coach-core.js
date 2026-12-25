/* Date-only calculations, Garmin summary interpretation and phase navigation. No personal data. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HyroxCore=api})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const types={running:'跑步',strength_training:'力量',hiit:'HIIT／WOD',indoor_rowing:'RowErg',cross_country_indoor_skiing:'SkiErg',cycling:'單車',road_biking:'單車',mobility:'活動度',walking:'步行',surfing:'衝浪',treadmill_running:'跑步機',indoor_cycling:'室內單車',fitness_equipment:'健身器材'};
const fmt=(n,p=1)=>Number.isFinite(n)?n.toFixed(p):'—';
const med=arr=>{const a=arr.filter(Number.isFinite).sort((a,b)=>a-b),m=a.length>>1;return a.length?(a.length%2?a[m]:(a[m-1]+a[m])/2):null};
const sum=a=>a.reduce((s,x)=>s+x,0);
const ok=(v)=>typeof v==='number'&&Number.isFinite(v);
const dkey=d=>String(d||'').slice(0,10);
const day=(d,n=0)=>{const x=new Date(dkey(d)+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const days=(a,b)=>Math.round((Date.parse(dkey(b)+'T00:00:00Z')-Date.parse(dkey(a)+'T00:00:00Z'))/864e5);
const sunday=d=>day(d,-new Date(dkey(d)+'T00:00:00Z').getUTCDay());
const today=()=>{const o=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return o.year+'-'+o.month+'-'+o.day};
const md=d=>dkey(d).slice(5).replace('-','/');
const pace=s=>ok(s)&&s>0?Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0'):'—';
const duration=s=>ok(s)&&s>=0?Math.floor(Math.round(s)/3600)>0?Math.floor(Math.round(s)/3600)+':'+String(Math.floor(Math.round(s)%3600/60)).padStart(2,'0')+':'+String(Math.round(s)%60).padStart(2,'0'):Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0'):'—';
const delta=(a,b)=>ok(a)&&ok(b)&&b>0?100*(a/b-1):null;
const percent=n=>ok(n)?(n>0?'+':'')+fmt(n,1)+'%':'—';
const validDate=d=>/^20\d{2}-\d{2}-\d{2}$/.test(dkey(d))&&!Number.isNaN(Date.parse(dkey(d)));
const validData=p=>!!(p&&validDate(p.through)&&Array.isArray(p.recent)&&Array.isArray(p.running)&&p.recent.every(z=>Array.isArray(z)&&validDate(z[0]))&&p.running.every(z=>Array.isArray(z)&&validDate(z[0])));
const validPlan=p=>!!(p?.schema===1&&Array.isArray(p.weeks)&&p.weeks.length&&p.weeks.every(w=>validDate(w.start)&&validDate(w.end)&&Array.isArray(w.days)&&w.days.length===7&&w.days.every((d,i)=>d.date===day(w.start,i)&&typeof d.title==='string')));
const between=(r,start,end)=>dkey(r[0])>=start&&dkey(r[0])<=end;
function activityStats(rows){
 const withLoad=rows.filter(z=>ok(z[9])),runs=rows.filter(z=>z[1]==='running'&&ok(z[3]));
 return {n:rows.length,minutes:sum(rows.filter(z=>ok(z[2])).map(z=>z[2])),km:sum(runs.map(z=>z[3])),runs:runs.length,days:new Set(rows.map(z=>dkey(z[0]))).size,load:withLoad.length?sum(withLoad.map(z=>z[9])):null,loadCount:withLoad.length,hardDays:new Set(rows.filter(z=>(ok(z[7])&&z[7]>=3.5)||(ok(z[8])&&z[8]>=2.5)).map(z=>dkey(z[0]))).size};
}
function facts(p,range=14){const end=p.through, cur=day(end,-6),prev=day(end,-13),recent=p.recent||[],last=recent.filter(z=>between(z,cur,end)),before=recent.filter(z=>between(z,prev,day(cur,-1)));return {now:activityStats(last),prior:activityStats(before),series:Array.from({length:range},(_,i)=>{const d=day(end,1-range+i);return {date:d,...activityStats(recent.filter(z=>dkey(z[0])===d))}}),mix:Object.entries(last.reduce((m,r)=>{const k=types[r[1]]||'其他';m[k]=(m[k]||0)+(ok(r[2])?r[2]:0);return m},{})).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1])};}
function runFacts(p){const end=p.through,cut=day(end,-27),old=day(end,-55),all=(p.running||[]).filter(z=>ok(z[1])&&z[1]>0&&ok(z[2])&&z[2]>0).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
 const steady=all.filter(z=>z[1]>=4&&z[1]<=8&&ok(z[3])&&z[3]/z[2]>=.95&&ok(z[4])&&z[4]>=135&&z[4]<=150&&ok(z[5])&&z[5]<175&&ok(z[8])&&z[8]<1.5);
 const pack=a=>({n:a.length,pace:med(a.map(z=>z[2]/z[1])),hr:med(a.map(z=>z[4])),eff:med(a.map(z=>1000*z[1]*60/z[2]/z[4]))});
 const a=pack(steady.filter(z=>between(z,old,day(cut,-1)))),b=pack(steady.filter(z=>between(z,cut,end)));
 return {all,steady,a,b,cut,old,end,effChange:a.n>=3&&b.n>=3?delta(b.eff,a.eff):null,totalKm:sum(all.map(z=>z[1])),recentKm:sum(all.filter(z=>between(z,cut,end)).map(z=>z[1])),latest:all.at(-1),longest:[...all].sort((a,b)=>b[1]-a[1])[0]};
}
function weeklyRuns(p){const a=(p.running||[]).filter(z=>z[1]>0&&z[2]>0),first=sunday(a.map(z=>dkey(z[0])).sort()[0]||p.through),last=sunday(p.through),out=[];for(let d=first;d<=last;d=day(d,7)){const rows=a.filter(z=>between(z,d,day(d,6)));out.push({date:d,km:sum(rows.map(z=>z[1])),n:rows.length,partial:day(d,6)>p.through})}return out}
function weeksFor(p,legacy,plan){const start=sunday([...(p?.recent||[]).map(z=>dkey(z[0])),...(p?.petra||[]).map(z=>dkey(z[0])),...Object.keys(p?.journal||{}),legacy?.[0]?.start,plan?.weeks?.[0]?.start].filter(validDate).sort()[0]||today()),end=sunday([p?.through,legacy?.at(-1)?.end,plan?.weeks?.at(-1)?.end,today()].filter(Boolean).sort().at(-1)),by=new Map((legacy||[]).map(w=>[w.start,w]));for(const w of plan?.weeks||[])by.set(w.start,{...by.get(w.start),...w});const out=[];for(let d=start;d<=end;d=day(d,7))out.push({...by.get(d),start:d,end:day(d,6)});return out}
function hardRecord(p,date){const rows=(p?.recent||[]).filter(z=>dkey(z[0])===date);return rows.some(z=>(ok(z[7])&&z[7]>=3.5)||(ok(z[8])&&z[8]>=2.5))}
function guard(p,dayPlan,todayDate){if(!dayPlan||dayPlan.date!==todayDate||!p||p.through<day(todayDate,-1))return {active:false,stale:!!(dayPlan&&dayPlan.date===todayDate&&p?.through<day(todayDate,-1))};const hard=hardRecord(p,day(todayDate,-1)),two=hard&&hardRecord(p,day(todayDate,-2));const isHard=!['rest','recovery'].includes(dayPlan.kind)&&(['hybrid','interval','rehearsal','race'].includes(dayPlan.kind)||dayPlan.kind==='run'&&/間歇|threshold|interval|品質/i.test(dayPlan.title||'')||/^Petra(?:\b|$)/i.test(dayPlan.venue||'')&&/WOD|間歇|threshold|interval/i.test((dayPlan.sessionLabel||'')+' '+dayPlan.title));return {active:(hard&&isHard&&dayPlan.kind!=='race')||(two&&!['rest','recovery','race'].includes(dayPlan.kind)),two,hard,stale:false,reason:two?'連續兩天有高強度活動候選；先保留恢復時間。':'昨天已有高強度活動候選；今天不再疊加品質課。'}}
return {types,fmt,med,sum,ok,dkey,day,days,sunday,today,md,pace,duration,delta,percent,validData,validPlan,between,activityStats,facts,runFacts,weeklyRuns,weeksFor,hardRecord,guard};
});
