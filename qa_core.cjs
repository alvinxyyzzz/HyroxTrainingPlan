const assert=require('node:assert/strict'),fs=require('node:fs'),C=require('./coach-core.js');
const p=JSON.parse(fs.readFileSync('data/coach-dashboard.json')),plan=JSON.parse(fs.readFileSync('data/coach-season-science.json')),legacy=JSON.parse(fs.readFileSync('data/season-ui.json')),verified=JSON.parse(fs.readFileSync('data/verified-training-summary.json'));
assert(C.validData(p));assert(C.validPlan(plan));assert.equal(p.recent.length,verified.activitySummary.activityFiles);assert.equal(p.running.length,verified.activitySummary.runningFiles);assert.equal(C.runFacts(p).all.length,verified.activitySummary.runningFiles);assert(Math.abs(C.runFacts(p).totalKm-verified.activitySummary.dedicatedRunningKm)<.01);assert.equal(new Set(p.recent.map(r=>r[10])).size,p.recent.length);
const f=C.facts(p);assert.equal(f.now.n,verified.windows[1].files);assert.equal(f.prior.n,verified.windows[0].files);assert(Math.abs(f.now.km-verified.windows[1].runKm)<.001);assert(Math.abs(f.now.minutes-verified.windows[1].elapsedMin)<.2);assert.equal(f.now.loadCount,p.recent.filter(r=>C.between(r,verified.windows[1].start,verified.windows[1].end)&&C.ok(r[9])).length);assert.equal(C.facts({...p,recent:[['2026-12-25','running',10,2,null,null,null,null,null,null,'test']]}).now.load,null);
assert.equal(C.days('2026-12-25','2027-03-12'),77);assert.equal(C.sunday('2026-12-25'),'2026-12-20');assert(/202[6-9]-\d\d-\d\d/.test(C.today()));
assert.equal(plan.weeks.length,12);assert.equal(new Set(plan.weeks.flatMap(w=>w.days.map(d=>d.date))).size,84);assert(plan.weeks.every(w=>w.days.some(d=>d.kind==='rest')));assert(plan.weeks.at(-1).days.some(x=>x.date==='2027-03-12'&&x.kind==='race'));assert(plan.weeks.at(-1).days.some(x=>x.date==='2027-03-13'&&x.kind==='race'));
const rest=plan.weeks[0].days.find(x=>x.date==='2026-12-25');assert.equal(rest.kind,'rest');assert.equal(C.guard(p,rest,'2026-12-25').active,false);assert.equal(C.guard(p,{date:'2026-12-25',kind:'run',title:'品質跑'},'2026-12-25').active,true);
const weeks=C.weeksFor(p,legacy,plan);assert(weeks[0].start<=C.sunday(p.petra.map(z=>z[0]).sort()[0]));assert(weeks.some(w=>w.id==='W17'));assert.equal(C.weeklyRuns(p).reduce((a,b)=>a+b.n,0),p.running.length);
assert.equal(verified.interval.longNominalM,2000);assert(verified.interval.longGpsMeters.every(n=>n<2000));assert.equal(verified.wod.score,'1R+71');assert.equal(verified.activitySummary.runningFiles,p.running.length);const m=C.runFacts(p);assert.equal(m.a.n,m.steady.filter(r=>C.between(r,m.old,C.day(m.cut,-1))).length);assert.equal(m.b.n,m.steady.filter(r=>C.between(r,m.cut,m.end)).length);assert.equal(m.effChange,m.a.n>=3&&m.b.n>=3?C.delta(m.b.eff,m.a.eff):null);assert.equal(C.runFacts({...p,running:p.running.slice(-2)}).effChange,null);
console.log('Science plan, calendar history, race dates, actual data counts, nullable load, no-sample inference, WOD/interval GPS boundaries, recovery guard PASS');
// Release 158: honor fixed Petra classes, separate gym work, safe class-specific fallback.
const allDays=plan.weeks.flatMap(w=>w.days),on=d=>allDays.find(x=>x.date===d),words=d=>JSON.stringify(d),isPetra=d=>/^Petra(?:\b|$)/i.test(d?.venue||''),downgrade=/降階|縮量|低強度|取消|不參加|恢復|休息|Easy|減量/i;
const sat=on('2026-12-26');assert.match(sat.title,/Pull|背/i);assert.match(words(sat),/EMOM/i);assert.match(words(sat),/Row(?:Erg)?|划船/i);assert.match(words(sat),/Sled|雪橇/i);assert(!isPetra(sat));assert.match(words(sat),downgrade);
for(const w of plan.weeks.filter(w=>w.start>='2026-12-27'&&w.phase!=='race')){
 const wed=w.days[3],thu=w.days[4];
 assert(isPetra(wed),w.id+' Wednesday must be Petra class');assert.match(wed.title+' '+wed.sessionLabel,/WOD/i);
 assert(isPetra(thu),w.id+' Thursday must be Petra class');assert.match(thu.title+' '+thu.sessionLabel,/Interval|Threshold|間歇/i);
 assert(!['strength','legs','push','pull'].includes(wed.kind)&&!['strength','legs','push','pull'].includes(thu.kind),w.id+' no separate own-gym PPL on Petra dates');
 assert.match(words(wed),downgrade);assert.match(words(thu),downgrade);assert.match(wed.classPolicy,/不上World Gym/);assert.match(thu.classPolicy,/不上World Gym/);
 assert(!(w.hardDays.includes(wed.date)&&w.hardDays.includes(thu.date)),w.id+' no paired hard class prescription');
}
const taper=plan.weeks.find(w=>w.phase==='taper');for(const date of ['2027-03-03','2027-03-04']){const d=on(date);assert(isPetra(d)&&!taper.hardDays.includes(date),'taper class remains Petra but not hard '+date);assert.match(d.effort,date.endsWith('03')?/RPE 3–5/:/RPE 2–4/);assert.match(d.classPolicy,/低強度|縮量/);assert.match(d.classPolicy,/不上World Gym/);}for(const date of ['2027-03-10','2027-03-11']){const d=on(date);assert(d&&!isPetra(d)&&!plan.weeks.at(-1).hardDays.includes(date),'race-week class exception '+date);assert.match(d.title,/不參加Petra/);assert.match(words(d),/啟動|休息/i);}
const interval=on('2026-12-31'),priorHard={...p,through:'2026-12-30',recent:[...p.recent,['2026-12-30','hiit',25,0,null,null,null,4.1,2.7,55,'synthetic']]};
assert(isPetra(interval));assert(C.guard(priorHard,interval,'2026-12-31').active,'recorded high load before fixed class must trigger intensity downgrade');
console.log('Release 158 fixed Petra classes, gym separation, Saturday Pull/EMOM, taper/race exception, actual-load downgrade PASS');
// A normal foundation week includes a self-guided aerobic long run, never counted as actual.
const normalLong=on('2027-01-03');assert(normalLong&&normalLong.kind==='run');assert.match(words(normalLong),/Long|長跑|長距離/i);assert.match(words(normalLong),/(?:≥|至少)?\s*(?:1[0-9]|2[0-9])(?:\.\d+)?\s*(?:km|公里)/i);assert.match(words(normalLong),/RPE|配速|交談/i);assert(!isPetra(normalLong));
assert.match(JSON.stringify(plan),/3\s*[–—~～至-]\s*7\s*(?:km|公里)/i,'optional 3–7 km easy run explained');assert(!p.recent.some(z=>C.dkey(z[0])==='2027-01-03'),'future long run not a recorded result');
console.log('Release 158 normal-week long run and optional easy-run guidance PASS');


