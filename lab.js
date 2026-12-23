/* Public UI code, no personal records or secrets. */
(function(){
"use strict";
const types={running:"跑步",strength_training:"力量",hiit:"HIIT／WOD",indoor_rowing:"RowErg",cross_country_indoor_skiing:"SkiErg",cycling:"單車",road_biking:"單車",mobility:"活動度",walking:"步行"};
const shift=(d,n)=>{const t=new Date(d+"T00:00:00Z");t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const dateOK=v=>typeof v==="string"&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const med=a=>{const q=a.filter(Number.isFinite).sort((x,y)=>x-y),i=q.length>>1;return q.length?(q.length%2?q[i]:(q[i-1]+q[i])/2):null};
const sum=a=>a.reduce((x,y)=>x+y,0);
const diff=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>0?100*(a/b-1):null;
const fmt=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):"—";
const signed=x=>Number.isFinite(x)?(x>0?"+":"")+x.toFixed(1)+"%":"—";
const pace=v=>Number.isFinite(v)?Math.floor(Math.round(v)/60)+":"+String(Math.round(v)%60).padStart(2,"0"):"—";
const esc=v=>String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const cleanId=v=>typeof v==="string"&&/^\d{5,20}$/.test(v);
const key="hyrox_device_activity_delta_v1";
function validDelta(o){
 return o?.schema==="hyrox-local-activity-1"&&dateOK(o.from)&&dateOK(o.through)&&o.from<=o.through&&shift(o.from,31)>=o.through&&Array.isArray(o.activities)&&o.activities.length<=150&&new Set(o.activities.map(a=>a?.id)).size===o.activities.length&&o.activities.every(a=>a&&cleanId(a.id)&&dateOK(a.date)&&a.date>=o.from&&a.date<=o.through&&typeof a.type==="string"&&/^[a-z_]{2,50}$/.test(a.type)&&num(a.seconds)&&a.seconds>0&&a.seconds<86400&&["km","moving","avg","max","cadence","aerobic","anaerobic","load"].every(k=>a[k]===null||a[k]===undefined||num(a[k])));
}
function read(){try{const d=JSON.parse(localStorage.getItem(key));return validDelta(d)?d:null}catch{return null}}
function saveDelta(raw){if(!validDelta(raw))throw new Error("資料格式或日期範圍不符");const old=read();if(old&&raw.through<old.through)throw Error("不能覆蓋較新的本機資料");localStorage.setItem(key,JSON.stringify(raw));}
function merge(p){
 const d=read();if(!p||!d||d.through<p.through)return p;
 const a=new Map((p.recent||[]).map(x=>[String(x[10]),x])),r=new Map((p.running||[]).map(x=>[String(x[10]),x]));
 for(const x of d.activities){
  a.set(x.id,[x.date,x.type,x.seconds/60,x.km??null,x.km>0?x.seconds/x.km:null,x.avg??null,x.max??null,x.aerobic??null,x.anaerobic??null,x.load??null,x.id]);
  if(x.type==="running"&&x.km>0)r.set(x.id,[x.date,x.km,x.seconds,x.moving??null,x.avg??null,x.max??null,x.cadence??null,x.aerobic??null,x.anaerobic??null,x.load??null,x.id]);
 }
 const sort=(x,y)=>String(x[0]).localeCompare(String(y[0]));
 return {...p,through:d.through,recent:[...a.values()].sort(sort),running:[...r.values()].sort(sort),deviceThrough:d.through};
}
function facts(p){
 const end=p.through, curr=shift(end,-6), prior=shift(end,-13), acts=(p.recent||[]).filter(x=>dateOK(String(x[0]).slice(0,10))),measure=rows=>{const withLoad=rows.filter(z=>num(z[9])),k=(rows.filter(z=>z[1]==="running"&&num(z[3])).map(z=>z[3])); return {n:rows.length,min:sum(rows.filter(z=>num(z[2])).map(z=>z[2])),runKm:sum(k),load:withLoad.length?sum(withLoad.map(z=>z[9])):null,known:withLoad.length};};
 const day=(z)=>String(z[0]).slice(0,10),pick=(a,b)=>acts.filter(z=>day(z)>=a&&day(z)<=b),week=pick(curr,end),prev=pick(prior,shift(curr,-1));
 return {end,curr,prior, week:measure(week),prev:measure(prev),day:measure(pick(end,end)),series:Array.from({length:14},(_,i)=>{const date=shift(prior,i);return {date,...measure(pick(date,date))}}),mix:Object.entries(week.reduce((m,z)=>{const t=types[z[1]]||"其他";m[t]=(m[t]||0)+(num(z[2])?z[2]:0);return m},{})).filter(z=>z[1]>0).sort((x,y)=>y[1]-x[1])};
}
function runFacts(p){
 const end=p.through,cut=shift(end,-27),old=shift(end,-55),filter=z=>num(z[1])&&z[1]>=4&&z[1]<=8&&num(z[2])&&z[2]>0&&num(z[3])&&z[3]/z[2]>=.95&&num(z[4])&&z[4]>=135&&z[4]<=150&&num(z[5])&&z[5]<175&&num(z[8])&&z[8]<1.5;
 const all=(p.running||[]).filter(filter),date=z=>String(z[0]).slice(0,10);
 const pack=a=>({n:a.length,pace:med(a.map(z=>z[2]/z[1])),hr:med(a.map(z=>z[4])),eff:med(a.map(z=>1000*z[1]*60/z[2]/z[4]))});
 const a=pack(all.filter(z=>date(z)>=old&&date(z)<cut)),b=pack(all.filter(z=>date(z)>=cut&&date(z)<=end));return {a,b,cut,old,change:a.n>=3&&b.n>=3?diff(b.eff,a.eff):null};
}
const stat=(title,v,sub)=>'<div class="labStat"><span>'+esc(title)+'</span><strong>'+esc(v)+'</strong><small>'+esc(sub)+'</small></div>';
function runPanel(p){
 const {a,b,cut,change}=runFacts(p);const summary=change===null?"樣本不足，不判定進步或退步":Math.abs(change)<2?"前後期接近；小幅變動不宜過度解讀":change>0?"近期每一心跳對應的距離較高":"近期每一心跳對應的距離較低";
 const line=(name,z)=>'<tr><th scope="row">'+name+'</th><td>'+z.n+'</td><td>'+pace(z.pace)+'</td><td>'+fmt(z.hr,0)+'</td><td>'+fmt(z.eff,2)+'</td></tr>';
 return '<section class="labStudio" aria-label="跑步可比樣本"><small>PACE × HEART RATE</small><h2>有氧效率拆解</h2><p>'+esc(summary)+'</p><div class="labStats">'+stat("效率前後期差",signed(change),"每心跳移動距離")+stat("近 28 日可比跑",b.n+" 筆","從 "+cut+" 起")+stat("近期中位配速",pace(b.pace),"分／公里")+'</div><details><summary>樣本與比較口徑</summary><div class="labTable"><table><thead><tr><th>期間</th><th>筆數</th><th>配速</th><th>心率</th><th>m／心跳</th></tr></thead><tbody>'+line("前 28 日",a)+line("近 28 日",b)+'</tbody></table></div><p>篩選 4–8 km、平均 HR 135–150、最高 HR &lt; 175、移動／總時間 ≥ 95%、無氧 TE &lt; 1.5。每期至少 3 筆才顯示變化。路線、天氣與疲勞未控制，不是生理閾值或因果結論。</p></details></section>';
}
function loadPanel(p){
 const f=facts(p),{week:w,prev,day}=f, max=Math.max(1,...f.series.map(z=>z.min)), pct=diff(w.min,prev.min);
 const bars=f.series.map((z,i)=>'<li class="'+(i===13?"isLast":"")+'"><span class="labBarTrack" aria-hidden="true"><i style="height:'+((100*z.min/max).toFixed(1))+'%"></i></span><span class="labBarLabel" aria-hidden="true">'+(i%2===0||i===13?esc(z.date.slice(8)):"")+'</span><span class="labScreen">'+esc(z.date+" "+fmt(z.min,0)+" 分鐘，"+z.n+" 筆")+'</span></li>').join("");
 return '<section class="labStudio" aria-label="訓練時間與負荷分析"><small>TRAINING LOAD LAB</small><h2>近 14 日訓練拆解</h2><p>截至 '+esc(f.end)+(p.deviceThrough?" · 此裝置的 Garmin 資料":" · 已發布資料快照")+'</p><div class="labStats">'+stat("資料末日",day.n+" 筆",fmt(day.min,0)+" 分鐘"+(day.known?" · Load "+fmt(day.load):""))+stat("近 7 日訓練",fmt(w.min,0)+" 分鐘",Number.isFinite(pct)?signed(pct)+" vs 前 7 日":"前 7 日比較不足")+stat("近 7 日跑量",fmt(w.runKm,1)+" km","不含划船與滑雪機")+stat("Garmin 活動負荷",fmt(w.load,0),w.known+"/"+w.n+" 筆有負荷值")+'</div><div class="labBarLegend"><span><i></i>前 7 日</span><span><i></i>近 7 日</span><small>最高 '+fmt(max,0)+' 分鐘</small></div><ol class="labBars" aria-label="依日列出訓練時間：前七日與近七日">'+bars+'</ol><details open><summary>資料末日 · 各次活動</summary><div class="labTable"><table><thead><tr><th>活動</th><th>分鐘</th><th>距離</th><th>平均 HR</th><th>Load</th></tr></thead><tbody>'+(p.recent||[]).filter(z=>String(z[0]).slice(0,10)===f.end).map(z=>'<tr><th scope="row">'+esc(types[z[1]]||"其他")+'</th><td>'+fmt(z[2])+'</td><td>'+(z[3]>0?fmt(z[3],3)+" km":"—")+'</td><td>'+fmt(z[5],0)+'</td><td>'+fmt(z[9])+'</td></tr>').join("")+'</tbody></table></div><p>心率與 Load 是手錶估計；不同項目的 Load 不代表同樣的局部肌肉疲勞，也不等於力量訓練量。</p></details><details><summary>類型分配與資料完整度</summary><div class="labTable"><table><thead><tr><th>類型</th><th>近 7 日分鐘</th><th>時間佔比</th></tr></thead><tbody>'+f.mix.map(([t,v])=>'<tr><th scope="row">'+esc(t)+'</th><td>'+fmt(v,0)+'</td><td>'+fmt(100*v/w.min,0)+'%</td></tr>').join("")+'</tbody></table></div><p>前 7 日 '+fmt(prev.min,0)+' 分鐘、'+prev.n+' 筆；兩個窗口皆以資料末日回推。Garmin Load 只加總有值的活動，不把缺值補零；沒有上傳紀錄不等於休息。</p></details></section>';
}
function importBox(){
 const d=read();return '<details class="deviceData"><summary>本機 Garmin 資料'+(d?' · '+esc(d.through):'')+'</summary><p>載入私下取得的 Garmin 更新檔。只存這個瀏覽器，不會上傳到 GitHub，也不會同步到其他裝置。</p><label>選擇 Garmin 更新檔<input type="file" accept=".json,application/json" data-local-garmin></label><p role="status" data-local-status></p></details>';
}
window.HyroxLab={read,saveDelta,merge,facts,runFacts,runPanel,loadPanel,importBox,validDelta};
})();
