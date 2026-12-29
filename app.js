(()=>{const KEYS ={mode:"sa:mode",ids:"sa:ride_ids",prefix:"sa:ride:",bulk:"sa:rides_bulk",height:"sa:height_cm",weight:"sa:weight_kg",ftp:"sa:ftp_w",region:"sa:region",segPrefix:"sa:seg:",pdc:"sa:pdc",inbody:"sa:inbody",raceAlerts:"sa:race_alerts",raceResults:"sa:race_results",lthr:"sa:lthr",hrmax:"sa:hrmax",age:"sa:age",prefs:"sa:prefs",};function daysAgo(n){const d =new Date();d.setDate(d.getDate()-n);return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;}
const SAMPLE_RIDES =[
{id:"s1",date:daysAgo(1),name:"실내 로라 · 존2 60분",type:"indoor",distKm:28.4,movingMin:60,elevM:120,avgHr:136,avgW:192,maxHr:149,npW:198,source:"sample"},{id:"s2",date:daysAgo(3),name:"주말 업힐 인터벌",type:"road",distKm:34.2,movingMin:96,elevM:910,avgHr:156,avgW:226,maxHr:177,npW:244,maxW:612,source:"sample"},{id:"s3",date:daysAgo(6),name:"강변 리커버리 라이딩",type:"road",distKm:41.6,movingMin:102,elevM:210,avgHr:131,avgW:168,maxHr:146,source:"sample"},{id:"s4",date:daysAgo(9),name:"장거리 임도 라이딩",type:"road",distKm:58.4,movingMin:178,elevM:1380,avgHr:151,avgW:210,maxHr:174,source:"sample"},{id:"s5",date:daysAgo(12),name:"인도어 FTP 테스트 20분",type:"indoor",distKm:24.1,movingMin:50,elevM:75,avgHr:162,avgW:242,maxHr:181,npW:248,source:"sample"},{id:"s6",date:daysAgo(15),name:"가벼운 아침 조깅",type:"run",distKm:7.2,movingMin:42,elevM:45,avgHr:148,avgW:0,maxHr:163,source:"sample"},{id:"s7",date:daysAgo(19),name:"주말 장거리 로드",type:"road",distKm:86.5,movingMin:188,elevM:860,avgHr:145,avgW:204,maxHr:169,source:"sample"},{id:"s8",date:daysAgo(23),name:"로라 케이던스 드릴",type:"indoor",distKm:21.8,movingMin:48,elevM:35,avgHr:134,avgW:184,maxHr:148,source:"sample"},{id:"s9",date:daysAgo(27),name:"주말 E-Bike 투어",type:"other",distKm:44.0,movingMin:118,elevM:980,avgHr:122,avgW:0,maxHr:144,source:"sample"},{id:"s10",date:daysAgo(32),name:"아침 템포 라이딩",type:"road",distKm:51.2,movingMin:108,elevM:440,avgHr:148,avgW:209,maxHr:167,source:"sample"},{id:"s11",date:daysAgo(36),name:"고갯길 코스 답사",type:"road",distKm:43.8,movingMin:142,elevM:1290,avgHr:157,avgW:221,maxHr:179,source:"sample"},{id:"s12",date:daysAgo(41),name:"리커버리 산책 라이딩",type:"road",distKm:26.4,movingMin:72,elevM:190,avgHr:128,avgW:162,maxHr:142,source:"sample"},];const POPULAR_SEGMENTS=(()=>{try{return JSON.parse(localStorage.getItem("sa:pop_segs")||"[]");}catch{return[];}})();let activeFilter ="all";let detailRideId =null;let confirmCallback =null;let rankPeriod ="week";let rankMetric ="dist";let rankRegion ="전국";let editingSegId =null;let efUnit ="day";let distUnit ="week";let pwrUnit ="day";let pdcUnit ="w";let radarMode ="both";let zoneTab ="power";let uphillMode ="cycle";let runRegion ="전국";const RADAR_AXES =[{key:"ALLR",label:"올라운더"},{key:"CLMB",label:"클라이머"},{key:"TTST",label:"TT"},{key:"PCH",label:"펀처"},{key:"TSPT",label:"트랙스프린터"},{key:"RSPT",label:"로드스프린터"}];function computeLiveRadar(ridesArg){const{weight,ftp}=loadSettings();const manual =loadPdcManual();const excl =loadPdcExcl();const isExcl =(k,id)=>Array.isArray(excl[k])&&excl[k].includes(id);let all =Array.isArray(ridesArg)?ridesArg.slice():[];try{const r =loadRides();if(Array.isArray(r)&&r.length)all =r;}catch{}
const defs =[["5s",5,2.95],["30s",30,1.90],["1m",60,1.52],["5m",300,1.18],["20m",1200,1.05],["60m",3600,1.00]];const wkg ={};const used =[];defs.forEach(([k,sec,mult])=>{const altKey =k ==="60m"?"1h":k;let best =0,src ="";for(const r of all){if(!r ||isExcl(k,r.id))continue;const pw =r.peaks?Number(r.peaks[k]||r.peaks[altKey]||0):0;if(Number.isFinite(pw)&&pw >best){best =pw;src ="기록 최고";}}
if(k ==="5s" &&best <=0){for(const r of all){if(!r ||isExcl(k,r.id))continue;const mw =Number(r.maxW||0);if(Number.isFinite(mw)&&mw >best){best =mw;src ="기록 최대";}}}
if(sec >=600){const minReq =sec / 60;for(const r of all){if(!r ||isExcl(k,r.id))continue;if((r.movingMin ||0)>=minReq &&(r.avgW >0 ||r.npW >0)){const aw =Number(r.avgW ||0);if(Number.isFinite(aw)&&aw >best){best =aw;src ="평균 최대";}}}}
const mv =isExcl(k,"__manual__")?0:parseFloat(manual[k]);if(Number.isFinite(mv)&&mv >best){best =mv;src ="입력값";}
if(!(best >0)){best =ftp *mult;src ="FTP 추정";}wkg[k]=best / Math.max(1,weight);if(!used.includes(src))used.push(src);});
const clamp10 =(v)=>Math.max(1,Math.min(10,Math.round(v *10)/ 10));const p5s =wkg["5s"],p30s =wkg["30s"],p1m =wkg["1m"],p5m =wkg["5m"],p20m =wkg["20m"],p60m =wkg["60m"];const cap ={ALLR:clamp10((p5s / 18 +p1m / 9 +p5m / 6.2 +p20m / 5.4)*2.1),CLMB:clamp10((p20m / 5.6 +p5m / 6.4)*4.6),TTST:clamp10((p60m / 5.3 +p20m / 5.6)*4.7),PCH:clamp10((p1m / 9.2 +p5m / 6.2)*4.5),TSPT:clamp10((p5s / 19 +p30s / 11.5)*4.5),RSPT:clamp10((p5s / 18.5 +p1m / 9.4)*4.4),};const vals =Object.values(cap);const avg =vals.reduce((s,v)=>s +v,0)/ vals.length;const tend ={};Object.keys(cap).forEach((k)=>{tend[k]=clamp10(6.0 +(cap[k]-avg)*1.4);});return{capability:cap,tendency:tend,source:`내 기록 실시간 계산 · ${used.join("/")}`,kind:"live"};}
function loadRadarData(){return computeLiveRadar();}

const RUN_RADAR_AXES=[{key:"SPD",label:"스피드"},{key:"END",label:"지구력"},{key:"TRL",label:"트레일·업힐"},{key:"VOL",label:"볼륨"},{key:"CST",label:"꾸준함"},{key:"PST",label:"페이스 안정감"}];
let radarSport = (()=>{try{return localStorage.getItem("sa:radar_sport")==="run"?"run":"cycle";}catch(e){return "cycle";}})();
function computeLiveRunRadar(ridesArg){let all = Array.isArray(ridesArg) ? ridesArg.slice() : []; try { const r = loadRides(); if (Array.isArray(r) && r.length) all = r; } catch (e) {}
 const runs = all.filter((r)=>isRunAny(r)&&(r.distKm||0)>0&&(r.movingMin||0)>0);
 const clamp10 = (v)=>Math.max(1,Math.min(10,Math.round(v*10)/10));
 const emptyCap = {SPD:0,END:0,TRL:0,VOL:0,CST:0,PST:0};
 if(!runs.length) return {capability:emptyCap, tendency:emptyCap, source:"러닝 기록 없음", kind:"run-empty", empty:true, count:0, longest:0, badge:"-"};
 const paceOf = (r)=>(r.movingMin*60)/r.distKm;
 const fastCand = runs.filter((r)=>r.distKm>=2); const fastPool = fastCand.length ? fastCand : runs;
 const bestPace = Math.min.apply(null, fastPool.map(paceOf));
 const spd = clamp10(10 - ((bestPace - 210) / (720 - 210)) * 9);
 const maxKm = Math.max.apply(null, runs.map((r)=>r.distKm));
 const end = clamp10(1 + 9 * Math.log(maxKm / 3) / Math.log(42.2 / 3));
 const totalElev = runs.reduce((s,r)=>s + (Number(r.elevM) || 0), 0);
 const trailRatio = runs.filter((r)=>isTrailRun(r)).length / runs.length;
 const elevScore = clamp10(10 * Math.log10(1 + totalElev / 100) / Math.log10(1 + 4000 / 100));
 const trl = clamp10(0.6 * elevScore + 0.4 * trailRatio * 10);
 const totalKm = runs.reduce((s,r)=>s + (r.distKm || 0), 0);
 const vol = clamp10(10 * Math.log10(1 + totalKm / 10) / Math.log10(1 + 500 / 10));
 const dates = runs.map((r)=>String(r.date || "")).filter(Boolean).sort();
 let cst = 2;
 if(dates.length){ const t0 = new Date(dates[0] + "T00:00:00").getTime(), t1 = new Date(dates[dates.length - 1] + "T00:00:00").getTime(); const spanWeeks = Math.max(1, (t1 - t0) / 86400000 / 7); const rpw = runs.length / spanWeeks; cst = clamp10(1 + 9 * Math.pow(Math.min(1, rpw / 4), 0.7)); }
 const pacePool = fastCand.length >= 2 ? fastCand : runs;
 const ps = pacePool.map(paceOf); const mean = ps.reduce((a,b)=>a + b, 0) / ps.length; const sd = Math.sqrt(ps.reduce((a,b)=>a + (b - mean) * (b - mean), 0) / ps.length); const cv = mean > 0 ? sd / mean : 0;
 const pst = clamp10(10 - cv * 20);
 const cap = {SPD:spd, END:end, TRL:trl, VOL:vol, CST:cst, PST:pst};
 const vals = Object.values(cap); const avg = vals.reduce((a,b)=>a + b, 0) / vals.length;
 const tend = {}; Object.keys(cap).forEach((k)=>{ tend[k] = clamp10(6.0 + (cap[k] - avg) * 1.4); });
 const sorted = Object.keys(cap).sort((a,b)=>cap[b] - cap[a]);
 const labelMap = {SPD:"스피드 러너", END:"지구력 러너", TRL:"트레일 러너", VOL:"볼륨 러너", CST:"꾸준한 러너", PST:"페이스 메이커"};
 const badge = ((cap[sorted[0]] - cap[sorted[1]] < 0.4) ? "균형형 · " : "") + labelMap[sorted[0]];
 return {capability:cap, tendency:tend, source:`러닝 ${runs.length}회 · ${fmtNum(totalKm, 1)}km 실시간 계산`, kind:"run-live", empty:false, count:runs.length, longest:Math.round(maxKm * 10) / 10, badge};
}
function renderRadarChart(){const root = $("#radarChart"); if (!root) return; const isRun = radarSport === "run"; $$("#radarSportSeg .seg-btn").forEach((x)=>x.classList.toggle("active", x.dataset.rsport === radarSport)); const axes = isRun ? RUN_RADAR_AXES : RADAR_AXES; const data = isRun ? computeLiveRunRadar() : loadRadarData(); const titleEl = $("#radarTitleText") || $("#radarTitle"); if (titleEl) titleEl.textContent = isRun ? "러너 역량 & 성향" : "라이더 역량 & 성향"; const subEl = $("#radarSub"); const badgeEl = $("#radarBadge"); const statEl = $("#radarStats");
if (isRun && data.empty) { if (subEl) subEl.textContent = "러닝 기록 없음"; root.innerHTML = `<div class="empty" style="padding:22px 8px">아직 러닝 기록이 없어요. 러닝 기록이 들어오면 6각형 성향이 자동 계산돼요.</div>`; if (statEl) statEl.innerHTML = ""; if (badgeEl) { badgeEl.style.display = "none"; badgeEl.textContent = ""; } return; }
if (subEl) subEl.textContent = data.source; const cap = data.capability; const tend = data.tendency; const W = 320, H = 264, cx = W / 2, cy = H / 2 + 2, R = 86; const n = axes.length; const pt = (i, val) => { const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n; const r = (Math.max(0, Math.min(10, Number(val) || 0)) / 10) * R; return {x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang), ang}; }; let svg = ""; [2, 4, 6, 8, 10].forEach((lvl) => { const poly = axes.map((_, i) => { const p = pt(i, lvl); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" "); svg += `<polygon points="${poly}" fill="none" stroke="var(--line)" stroke-width="1"/>`; }); axes.forEach((ax, i) => { const edge = pt(i, 10); const lbl = pt(i, 12.1); svg += `<line x1="${cx}" y1="${cy}" x2="${edge.x.toFixed(1)}" y2="${edge.y.toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`; const anchor = Math.abs(Math.cos(lbl.ang)) < 0.25 ? "middle" : (Math.cos(lbl.ang) > 0 ? "start" : "end"); svg += `<text x="${lbl.x.toFixed(1)}" y="${(lbl.y + 4).toFixed(1)}" text-anchor="${anchor}" font-size="12" font-weight="700" fill="var(--text)">${escapeHtml(ax.label)}</text>`; });
if (radarMode === "both" || radarMode === "tend") { const tPoly = axes.map((ax, i) => { const p = pt(i, tend[ax.key]); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" "); svg += `<polygon points="${tPoly}" fill="var(--blue)" fill-opacity="0.16" stroke="var(--blue)" stroke-width="2" stroke-dasharray="4 3"/>`; axes.forEach((ax, i) => { const p = pt(i, tend[ax.key]); svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="var(--blue)"/>`; }); }
if (radarMode === "both" || radarMode === "cap") { const cPoly = axes.map((ax, i) => { const p = pt(i, cap[ax.key]); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" "); svg += `<polygon points="${cPoly}" fill="var(--accent)" fill-opacity="0.22" stroke="var(--accent)" stroke-width="2.4"/>`; axes.forEach((ax, i) => { const p = pt(i, cap[ax.key]); svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.6" fill="var(--accent)" stroke="var(--card)" stroke-width="1.2"/>`; }); }
[2, 4, 6, 8, 10].forEach((lvl) => { const p = pt(0, lvl); svg += `<text x="${(p.x + 5).toFixed(1)}" y="${(p.y + 3).toFixed(1)}" font-size="11" fill="var(--quiet)">${lvl}</text>`; });
root.innerHTML = `<svg class="chart-svg" style="max-width:340px" viewBox="0 0 ${W} ${H}" aria-label="${isRun ? "러너 역량 및 성향 6각형 차트" : "라이더 역량 및 성향 6각형 차트"}">${svg}</svg>`;
const topKey = axes.slice().sort((a, b) => (Number(cap[b.key]) || 0) - (Number(cap[a.key]) || 0))[0];
if (badgeEl) { if (isRun) { badgeEl.style.display = "block"; badgeEl.textContent = `대표 성향 · ${data.badge} (러닝 ${data.count}회 · 최장 ${data.longest}km)`; } else { badgeEl.style.display = "none"; badgeEl.textContent = ""; } }
if (statEl) statEl.innerHTML = axes.map((ax) => { const cVal = Number(cap[ax.key]); const tVal = Number(tend[ax.key]); const isTop = ax.key === topKey.key; const pct = Math.round((Number.isFinite(cVal) ? cVal : 0) * 10); const bar = isRun ? `<div class="bar-track" style="height:5px;margin-top:4px"><div class="bar-fill" style="width:${pct}%;background:var(--accent)"></div></div>` : ""; return `<div class="metric-tile" ${isTop ? 'style="border:1px solid var(--accent)"' : ""}><div class="k">${escapeHtml(ax.label)}${isTop ? " · 대표" : ""}</div><div class="v">${Number.isFinite(cVal) ? cVal.toFixed(1) : "-"}<span>성향 ${Number.isFinite(tVal) ? tVal.toFixed(1) : "-"}</span></div>${bar}</div>`; }).join("");}

function renderZones(rides){const{ftp}=loadSettings();const lthrRaw =parseFloat(localStorage.getItem(KEYS.lthr));const hrmaxRaw =parseFloat(localStorage.getItem(KEYS.hrmax));const lthr =Number.isFinite(lthrRaw)&&lthrRaw >=100?Math.round(lthrRaw):165;const hrmax =Number.isFinite(hrmaxRaw)&&hrmaxRaw >=120?Math.round(hrmaxRaw):190;if($("#lthrInput")&&document.activeElement !==$("#lthrInput"))$("#lthrInput").value =lthr;if($("#hrmaxInput")&&document.activeElement !==$("#hrmaxInput"))$("#hrmaxInput").value =hrmax;if($("#hrZoneInputs"))$("#hrZoneInputs").style.display =zoneTab ==="hr"?"grid":"none";let zones =[];let counts =[];let totalValid =0;if(zoneTab ==="power"){$("#zonesSub").textContent =`FTP ${Math.round(ftp)}W 기준`;$("#zonesNote").textContent ="Coggan 7존 기준이에요. FTP를 바꾸면 바로 다시 계산되고, 막대는 평균 파워가 있는 활동 수 분포예요.";zones =[
{code:"Z1",name:"회복",min:0,max:Math.round(ftp *0.55),range:`≤ ${Math.round(ftp * 0.55)}W`,pct:"< 55%",color:"var(--quiet)"},{code:"Z2",name:"지구력",min:Math.round(ftp *0.55)+1,max:Math.round(ftp *0.75),range:`${Math.round(ftp * 0.56)}–${Math.round(ftp * 0.75)}W`,pct:"56–75%",color:"var(--blue)"},{code:"Z3",name:"템포",min:Math.round(ftp *0.75)+1,max:Math.round(ftp *0.90),range:`${Math.round(ftp * 0.76)}–${Math.round(ftp * 0.90)}W`,pct:"76–90%",color:"var(--green)"},{code:"Z4",name:"역치",min:Math.round(ftp *0.90)+1,max:Math.round(ftp *1.05),range:`${Math.round(ftp * 0.91)}–${Math.round(ftp * 1.05)}W`,pct:"91–105%",color:"var(--amber)"},{code:"Z5",name:"VO₂max",min:Math.round(ftp *1.05)+1,max:Math.round(ftp *1.20),range:`${Math.round(ftp * 1.06)}–${Math.round(ftp * 1.20)}W`,pct:"106–120%",color:"var(--accent)"},{code:"Z6",name:"무산소",min:Math.round(ftp *1.20)+1,max:Math.round(ftp *1.50),range:`${Math.round(ftp * 1.21)}–${Math.round(ftp * 1.50)}W`,pct:"121–150%",color:"#e11d48"},{code:"Z7",name:"신경근",min:Math.round(ftp *1.50)+1,max:9999,range:`> ${Math.round(ftp * 1.50)}W`,pct:"> 150%",color:"#9333ea"},];const valid =rides.filter((r)=>r.avgW >0);totalValid =valid.length;counts =zones.map((z)=>valid.filter((r)=>r.avgW >=z.min &&r.avgW <=z.max).length);}else{$("#zonesSub").textContent =`LTHR ${lthr} · HRmax ${hrmax} bpm`;$("#zonesNote").textContent ="Friel LTHR 5존 기준이에요. 위 숫자를 바꾸면 바로 저장되고, 막대는 평균 심박이 있는 활동 수 분포예요.";zones =[
{code:"Z1",name:"회복",min:0,max:Math.round(lthr *0.81),range:`≤ ${Math.round(lthr * 0.81)} bpm`,pct:"< 81%",color:"var(--quiet)"},{code:"Z2",name:"유산소 지구력",min:Math.round(lthr *0.81)+1,max:Math.round(lthr *0.89),range:`${Math.round(lthr * 0.81)+1}–${Math.round(lthr * 0.89)} bpm`,pct:"81–89%",color:"var(--blue)"},{code:"Z3",name:"템포",min:Math.round(lthr *0.89)+1,max:Math.round(lthr *0.93),range:`${Math.round(lthr * 0.89)+1}–${Math.round(lthr * 0.93)} bpm`,pct:"90–93%",color:"var(--green)"},{code:"Z4",name:"역치 (LT)",min:Math.round(lthr *0.93)+1,max:Math.round(lthr *0.99),range:`${Math.round(lthr * 0.93)+1}–${Math.round(lthr * 0.99)} bpm`,pct:"94–99%",color:"var(--amber)"},{code:"Z5",name:"VO₂max·최대",min:Math.round(lthr *0.99)+1,max:Math.max(hrmax,250),range:`${Math.round(lthr * 1.00)}–${hrmax} bpm`,pct:"≥ 100%",color:"var(--accent)"},];const valid =rides.filter((r)=>r.avgHr >0);totalValid =valid.length;counts =zones.map((z)=>valid.filter((r)=>r.avgHr >=z.min &&r.avgHr <=z.max).length);}
$("#zonesList").innerHTML =zones.map((z,i)=>{const cnt =counts[i];const pct =totalValid >0?Math.round((cnt / totalValid)*100):0;return `<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:14px"><span><strong style="color:${z.color}">${z.code}</strong> ${escapeHtml(z.name)} <span style="color:var(--quiet);font-size:12.5px">(${z.pct})</span></span><span style="font-weight:700">${escapeHtml(z.range)} <span style="color:var(--quiet);font-size:12.5px;font-weight:600">· ${cnt}건</span></span></div><div style="height:8px;border-radius:999px;background:var(--line);overflow:hidden;margin-top:4px"><div style="height:100%;width:${totalValid > 0 ? Math.max(pct, cnt > 0 ? 4 : 0) : 0}%;border-radius:999px;background:${z.color}"></div></div></div>`;}).join("");}
function getLiveLoadGuide(allRidesArg){const{ftp}=loadSettings();const allRides =Array.isArray(allRidesArg)?allRidesArg:loadRides();const _maxHrSeen =allRides.reduce((m,x)=>Math.max(m,Number(x &&x.maxHr)||0),0);const hrMaxRef =_maxHrSeen >0 ?_maxHrSeen :190;const hrLthrRef =hrMaxRef *0.88;const _runP10 =allRides.filter((x)=>isRunAny(x) &&(Number(x.distKm)||0)>=3 &&(Number(x.movingMin)||0)>0).map((x)=>(Number(x.movingMin)*60)*Math.pow(10 /Number(x.distKm),1.06));const runThrPace =( _runP10.length ?Math.min.apply(null,_runP10) :3450)/10;const _swR =allRides.filter((x)=>x &&x.type ==="swim" &&(Number(x.distKm)||0)>0 &&(Number(x.movingMin)||0)>0);const _swD =_swR.reduce((s,x)=>s +Number(x.distKm),0);const _swM =_swR.reduce((s,x)=>s +Number(x.movingMin),0);const swimCssRef =(_swR.length &&_swD >0 &&_swM >0)?(_swM *60)/(_swD *10):120;const estLoadOfRide =(r)=>{const mins =Number(r.movingMin)||0;if(mins <=0)return 0;if(r.avgW >0 &&ftp >0){const iff =Math.min(1.4,(r.npW ||r.avgW)/ ftp);return Math.round(((mins *60)*(r.npW ||r.avgW)*iff)/(ftp *3600)*100);}if((Number(r.avgHr)||0) >0){const hrIf =Math.min(1.35,Math.max(0.4, Number(r.avgHr)/ hrLthrRef));return Math.round((mins /60) *hrIf *hrIf *100);}if(isRunAny(r) &&(Number(r.distKm)||0) >0){const actPace =(mins *60)/ Number(r.distKm);const runIf =Math.min(1.35,Math.max(0.4, runThrPace / actPace));return Math.round((mins /60) *runIf *runIf *100);}if(r.type ==="swim" &&(Number(r.distKm)||0) >0){const act100 =(mins *60)/(Number(r.distKm) *10);const swIf =Math.min(1.35,Math.max(0.4, swimCssRef / act100));return Math.round((mins /60) *swIf *swIf *100);}return Math.round(mins *0.55);};const now =new Date();const dayOfWeek =(now.getDay()+6)% 7;const thisMon =new Date(now.getFullYear(),now.getMonth(),now.getDate()-dayOfWeek);const weekly =[];for(let w =5;w >=0;w--){const start =new Date(thisMon);start.setDate(start.getDate()-w *7);const end =new Date(start);end.setDate(end.getDate()+7);const total =allRides.filter((r)=>{const d =new Date((r.date ||"")+"T00:00:00");return d >=start &&d <end;}).reduce((s,r)=>s +estLoadOfRide(r),0);weekly.push({label:w ===0?"이번주":(w ===1?"지난주":`${w}주전`),load:total});}const dayNames =["월","화","수","목","금","토","일"];const days =dayNames.map((dn,idx)=>{const dStart =new Date(thisMon);dStart.setDate(dStart.getDate()+idx);const key =`${dStart.getFullYear()}-${String(dStart.getMonth() + 1).padStart(2, "0")}-${String(dStart.getDate()).padStart(2, "0")}`;const load =allRides.filter((r)=>r.date ===key).reduce((s,r)=>s +estLoadOfRide(r),0);const tag =load ===0?"-":load <45?"RECV":load <90?"BAL":"HARD";return{day:dn,load,tag};});const thisWeekLoad =weekly[weekly.length -1]?.load ||0;const prevWeeks =weekly.slice(0,-1).map((x)=>x.load ||0);const avgPrev =prevWeeks.length?prevWeeks.reduce((a,b)=>a +b,0)/ prevWeeks.length:0;const ratio =avgPrev >0?thisWeekLoad / avgPrev:1;let statusText ="꾸준히 유지";if(avgPrev >0){if(ratio <0.7)statusText ="저부하 테이퍼링";else if(ratio <0.95)statusText ="꾸준히 유지";else if(ratio <1.1)statusText ="점진적인 향상";else if(ratio <1.25)statusText ="최상의 훈련";else if(ratio <1.45)statusText ="약간 무리한 훈련";else statusText ="오버트레이닝 주의";}const targetLoad =avgPrev >0?Math.round(avgPrev *1.05):thisWeekLoad;const desc =avgPrev >0?`이전 5주 평균 ${Math.round(avgPrev)} Load · 이번 주 누적 ${thisWeekLoad} Load`:`최근 5주 기록 없음 · 이번 주 누적 ${thisWeekLoad} Load`;return{weekly,days,thisWeekLoad,avgPrev,targetLoad,statusText,desc};}
function renderLoadGuide(allRides){const g =getLiveLoadGuide(allRides);const weekly =g.weekly;const days =g.days;const thisWeekLoad =g.thisWeekLoad;const avgPrev =g.avgPrev;const statusText =g.statusText;const targetLoad =g.targetLoad;$("#loadGuideSub").textContent ="내 기록 기반 주간 Load";$("#loadStatusLabel").textContent =statusText;$("#loadStatusDesc").textContent =g.desc;$("#loadTargetVal").textContent =targetLoad >0?`${targetLoad} Load`:"-";const tagColors ={RECV:"var(--green)",BAL:"var(--blue)",HARD:"var(--accent)","-":"var(--quiet)"};$("#loadDaysRow").innerHTML =days.map((d)=>{const col =tagColors[d.tag]||"var(--blue)";return `<div style="border:1px solid var(--line);border-radius:10px;padding:7px 2px;text-align:center;background:var(--card)"><div style="font-size:12.5px;font-weight:700;color:var(--quiet)">${escapeHtml(d.day)}</div><div style="font-size:14px;font-weight:800;margin-top:3px;color:var(--text)">${d.load > 0 ? d.load : "-"}</div><div style="font-size:12px;font-weight:800;margin-top:2px;color:${col}">${escapeHtml(d.tag || "-")}</div></div>`;}).join("");const W =320,H =166,padL =32,padR =12,padT =20,padB =26;const iw =W -padL -padR,ih =H -padT -padB;const maxL =Math.max(100,targetLoad *1.25,...weekly.map((x)=>x.load ||0))*1.12;const slotW =iw / weekly.length;const barW =Math.min(34,slotW *0.56);const yAt =(v)=>padT +(1 -v / maxL)*ih;let svg ="";if(targetLoad >0 &&targetLoad <=maxL){const ty =yAt(targetLoad).toFixed(1);svg +=`<line x1="${padL}" y1="${ty}" x2="${W - padR}" y2="${ty}" stroke="var(--amber)" stroke-width="1.5" stroke-dasharray="4 3"/>`;svg +=`<text x="${padL - 4}" y="${(parseFloat(ty) + 3.5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="var(--amber)">${targetLoad}</text>`;}
weekly.forEach((item,i)=>{const x =padL +i *slotW +(slotW -barW)/ 2;const h =Math.max(2,((item.load ||0)/ maxL)*ih);const y =padT +ih -h;const isCur =i ===weekly.length -1;const fill =isCur?"var(--accent)":"var(--blue)";svg +=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${fill}" fill-opacity="${isCur ? "0.95" : "0.65"}"/>`;svg +=`<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">${Math.round(item.load || 0)}</text>`;svg +=`<text x="${(x + barW / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" fill="var(--quiet)">${escapeHtml(item.label)}</text>`;});$("#loadWeeklyChart").innerHTML =`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" aria-label="최근 6주 주간 훈련부하">${svg}</svg>`;}
function getLiveMetabolism(ridesArg){const{ftp,weight}=loadSettings();const f =Math.max(1,Number(ftp)||240);const wKg =Math.max(1,Number(weight)||70);const all =Array.isArray(ridesArg)?ridesArg:loadRides();const manual =loadPdcManual();let bestP5 =0;for(const r of all){const p5 =r&&r.peaks?Number(r.peaks["5m"]||0):0;if(Number.isFinite(p5)&&p5 >bestP5)bestP5 =p5;}const m5 =parseFloat(manual["5m"]);if(Number.isFinite(m5)&&m5 >bestP5)bestP5 =m5;const mapW =bestP5 >0?Math.round(bestP5):Math.round(f *1.18);const fatmaxW =Math.round(f *0.67);const fatmaxPct =Math.round((fatmaxW / f)*100);const lt1W =Math.round(f *0.79);const lt2W =Math.round(f *0.92);const fatmaxRate =Math.round(wKg *0.8 *10)/ 10;const unitLabel ="g/h";const vInfo =getVo2Info(all.length?all:null);const vo2max =vInfo &&!vInfo.empty &&Number(vInfo.val)>0?Math.round(Number(vInfo.val)):null;const wMax =Math.round(f *1.25);const series =[];const sigma =Math.max(40,f *0.28);for(let i =0;i <=10;i++){const w =Math.round(wMax*(0.25 +(i *0.75)/ 10));const fat =Math.max(2,fatmaxRate *Math.exp(-Math.pow(w -fatmaxW,2)/(2 *sigma *sigma)));const carb =Math.max(5,Math.pow(w / f,2.1)*(fatmaxRate *2.2));series.push({w,fat:Math.round(fat *10)/ 10,carb:Math.round(carb *10)/ 10});}let crossoverW =null;for(let i =0;i <series.length -1;i++){const a =series[i],b =series[i +1];const da =a.fat -a.carb,db =b.fat -b.carb;if(da >=0 &&db <=0){const t =da / Math.max(1e-6,da -db);crossoverW =Math.round(a.w +(b.w - a.w)*t);break;}}if(crossoverW ===null)crossoverW =Math.round(f *0.72);const note ="파워가 올라갈수록 지방 연소 비중은 줄고 탄수화물 연소 비중이 커져요. 내 기록·FTP·체중으로 계산한 추정 곡선이에요.";return{fatmaxW,fatmaxPct,vo2max,mapW,lt1W,lt2W,crossoverW,fatmaxRate,unitLabel,series,note};}
function renderMetabolism(){const{ftp}=loadSettings();const m =getLiveMetabolism();const fatmaxW =m.fatmaxW;const fatmaxPct =m.fatmaxPct;const vo2max =m.vo2max;const mapW =m.mapW;const lt1W =m.lt1W;const lt2W =m.lt2W;const crossoverW =m.crossoverW;const fatmaxRate =m.fatmaxRate;const unitLabel =m.unitLabel;$("#metaSub").textContent =`내 기록 기반 추정 · FTP ${Math.round(ftp)}W`;const tiles =[`<div class="metric-tile"><div class="k">FATMAX</div><div class="v">${Math.round(fatmaxW)}<span>W (${fatmaxPct}%)</span></div></div>`,];if(vo2max)tiles.push(`<div class="metric-tile"><div class="k">VO₂max</div><div class="v">${vo2max}<span>ml/kg/min</span></div></div>`);tiles.push(`<div class="metric-tile"><div class="k">MAP</div><div class="v">${Math.round(mapW)}<span>W</span></div></div>`);tiles.push(`<div class="metric-tile"><div class="k">LT1 (유산소)</div><div class="v">${Math.round(lt1W)}<span>W</span></div></div>`);tiles.push(`<div class="metric-tile"><div class="k">LT2 (역치)</div><div class="v">${Math.round(lt2W)}<span>W</span></div></div>`);tiles.push(`<div class="metric-tile"><div class="k">교차점</div><div class="v">${Math.round(crossoverW)}<span>W</span></div></div>`);tiles.push(`<div class="metric-tile"><div class="k">최대 지방 연소</div><div class="v">${fatmaxRate}<span>${escapeHtml(unitLabel)}</span></div></div>`);
$("#metaStats").innerHTML =tiles.join("");const series =m.series;const W =320,H =186,padL =34,padR =14,padT =20,padB =26;const iw =W -padL -padR,ih =H -padT -padB;const wVals =series.map((p)=>p.w);const wMin =Math.min(...wVals),wMax =Math.max(...wVals);const yMax =Math.max(10,...series.flatMap((p)=>[p.fat ||0,p.carb ||0]))*1.15;const xAt =(w)=>padL +((w -wMin)/ Math.max(1,wMax -wMin))*iw;const yAt =(v)=>padT +(1 -v / yMax)*ih;let svg ="";for(let g =0;g <=2;g++){const gv =(yMax *g)/ 2;const gy =yAt(gv).toFixed(1);svg +=`<line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="var(--line)" stroke-width="1"/>`;svg +=`<text x="${padL - 5}" y="${(parseFloat(gy) + 3.5).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--quiet)">${Math.round(gv)}</text>`;}
[series[0],series[Math.floor(series.length / 2)],series[series.length -1]].forEach((p)=>{svg +=`<text x="${xAt(p.w).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" fill="var(--quiet)">${Math.round(p.w)}W</text>`;});if(fatmaxW >=wMin &&fatmaxW <=wMax){const fx =xAt(fatmaxW).toFixed(1);svg +=`<line x1="${fx}" y1="${padT}" x2="${fx}" y2="${padT + ih}" stroke="var(--amber)" stroke-width="1.8" stroke-dasharray="4 3"/>`;svg +=`<text x="${fx}" y="${padT - 5}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--amber)">FATMAX ${Math.round(fatmaxW)}W</text>`;}
const fatPath =series.map((p,i)=>`${i === 0 ? "M" : "L"}${xAt(p.w).toFixed(1)},${yAt(p.fat || 0).toFixed(1)}`).join(" ");const carbPath =series.map((p,i)=>`${i === 0 ? "M" : "L"}${xAt(p.w).toFixed(1)},${yAt(p.carb || 0).toFixed(1)}`).join(" ");svg +=`<path d="${fatPath}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;svg +=`<path d="${carbPath}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;$("#metaChart").innerHTML =`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" aria-label="메타볼리즘 지방 탄수화물 대사 곡선">${svg}</svg>`;$("#metaNote").textContent =m.note;}
const PDC_DURATIONS =[
{key:"1s",sec:1,label:"1초",mult:3.35},{key:"5s",sec:5,label:"5초",mult:2.95},{key:"15s",sec:15,label:"15초",mult:2.35},{key:"30s",sec:30,label:"30초",mult:1.90},{key:"1m",sec:60,label:"1분",mult:1.52},{key:"2m",sec:120,label:"2분",mult:1.32},{key:"3m",sec:180,label:"3분",mult:1.24},{key:"5m",sec:300,label:"5분",mult:1.18},{key:"10m",sec:600,label:"10분",mult:1.09},{key:"15m",sec:900,label:"15분",mult:1.07},{key:"20m",sec:1200,label:"20분",mult:1.05},{key:"30m",sec:1800,label:"30분",mult:1.02},{key:"45m",sec:2700,label:"45분",mult:1.01},{key:"60m",sec:3600,label:"60분",mult:1.00},];function loadPdcManual(){try{const obj =JSON.parse(localStorage.getItem(KEYS.pdc)||"{}");return obj &&typeof obj ==="object"?obj:{};}catch{return{};}
}
function loadPdcExcl(){try{const obj =JSON.parse(localStorage.getItem("sa:pdc_excl")||"{}");return obj &&typeof obj ==="object"?obj:{};}catch{return{};}}
function savePdcExcl(obj){try{localStorage.setItem("sa:pdc_excl",JSON.stringify(obj||{}));}catch{}}
function estimateCpModel(pts,ftp){const fitPts =pts.filter((p)=>p.valW !==null &&p.sec >=60 &&p.sec <=1800 &&(p.source ==="입력값" ||p.source ==="기록 최고"));if(fitPts.length >=2){let sx =0,sy =0,sxx =0,sxy =0;const n =fitPts.length;for(const p of fitPts){const x =1 / p.sec;const y =p.valW;sx +=x;sy +=y;sxx +=x *x;sxy +=x *y;}
const denom =n *sxx -sx *sx;if(Math.abs(denom)>1e-12){const wPrime =(n *sxy -sx *sy)/ denom;const cp =(sy -wPrime *sx)/ n;if(cp >50 &&wPrime >3000 &&wPrime <60000){return{cp:Math.round(cp),wPrime:Math.round(wPrime),fitted:true};}
}
}
const cp =Math.round(ftp *1.0);const wPrime =Math.round(ftp *65);return{cp,wPrime,fitted:false};}
function getLivePdcSummary(ridesArg){const{ftp}=loadSettings();const manual =loadPdcManual();const excl =loadPdcExcl();const allRidesForPdc =Array.isArray(ridesArg)?ridesArg:loadRides();const isExcl =(k,id)=>Array.isArray(excl[k])&&excl[k].includes(id);const maxWFromRides =allRidesForPdc.reduce((m,r)=>isExcl("5s",r.id)?m:Math.max(m,Number(r.maxW ||0)),0);const rawPts =PDC_DURATIONS.map((d)=>{const altKey =d.key ==="60m"?"1h":d.key;const peakBest =allRidesForPdc.reduce((m,r)=>{if(!r||isExcl(d.key,r.id))return m;const pw =r.peaks?Number(r.peaks[d.key]||r.peaks[altKey]||0):0;return pw >m?pw:m;},0);const mValRaw =isExcl(d.key,"__manual__")?0:parseFloat(manual[d.key]);const mVal =Number.isFinite(mValRaw)&&mValRaw >0?mValRaw:0;const minReq =d.sec /60;const durBest =d.sec >=600?allRidesForPdc.filter((r)=>!isExcl(d.key,r.id)&&(r.movingMin ||0)>=minReq &&(r.avgW >0 ||r.npW >0)).reduce((m,r)=>Math.max(m,Number(r.avgW ||0)),0):0;let best =0,source ="미도전";if(peakBest >best){best =peakBest;source ="기록 최고";}if(d.key ==="1s"){const mw1 =allRidesForPdc.reduce((m,r)=>isExcl("1s",r.id)?m:Math.max(m,Number(r.maxW ||0)),0);if(mw1 >best){best =mw1;source ="기록 최대";}}if(durBest >best){best =durBest;source ="평균 최대";}if(mVal >best){best =mVal;source ="입력값";}if(best ===0 &&d.key ==="5s" &&maxWFromRides >0){best =maxWFromRides;source ="기록 최대";}return{...d,valW:best >0?Math.round(best):null,source};});const model =estimateCpModel(rawPts,ftp);const pts =rawPts.map((p)=>{const effSec =p.sec <30?Math.max(12,p.sec *0.75 +10):p.sec;const cpEst =Math.round(model.cp +model.wPrime / effSec);const ftpEst =Math.round(ftp *p.mult);const potW =model.fitted?Math.max(cpEst,p.valW ||0):Math.max(ftpEst,p.valW ||0);const gapW =p.valW !==null?potW -p.valW:potW;const isUntried =p.valW ===null;const isUnder =p.valW !==null &&(potW -p.valW)>=Math.max(15,potW *0.05);return{...p,potW,gapW,isUntried,isUnder};});return{model,pts};}
function renderPowerCurve(rides){const{weight,ftp}=loadSettings();const manual =loadPdcManual();const excl =loadPdcExcl();const isExcl =(key,id)=>{const a =excl[key];return !!id &&Array.isArray(a)&&a.indexOf(String(id))>=0;};const allRidesForPdc =loadRides().length?loadRides():rides;let maxW1sFromRides =0,maxW1sId =null;allRidesForPdc.forEach((r)=>{if(r &&!isExcl("1s",r.id)){const mw =Number(r.maxW ||0);if(mw >maxW1sFromRides){maxW1sFromRides =mw;maxW1sId =r.id ||null;}}});const rawPts =PDC_DURATIONS.map((d)=>{const altKey =d.key ==="60m"?"1h":d.key;let peakBest =0,peakId =null;allRidesForPdc.forEach((r)=>{if(r &&r.peaks &&!isExcl(d.key,r.id)){const pw =Number(r.peaks[d.key]||r.peaks[altKey]||0);if(Number.isFinite(pw)&&pw >peakBest){peakBest =pw;peakId =r.id ||null;}}});const mVal =parseFloat(manual[d.key]);const manualW =Number.isFinite(mVal)&&mVal >0?Math.round(mVal):0;let valW =null,source ="미도전",srcId =null;const take =(w,s,id)=>{if(w >0 &&(valW ===null ||w >valW)){valW =w;source =s;srcId =id;} };if(peakBest >0)take(Math.round(peakBest),"기록 최고",peakId);if(manualW >0 &&!isExcl(d.key,"__manual__"))take(manualW,"입력값","__manual__");if(d.key ==="1s" &&maxW1sFromRides >0)take(Math.round(maxW1sFromRides),"기록 최대",maxW1sId);if(d.key ==="5s" &&peakBest <=0){let maxWBest =0,maxWId =null;allRidesForPdc.forEach((r)=>{if(r &&!isExcl("5s",r.id)){const mw =Number(r.maxW ||0);if(mw >maxWBest){maxWBest =mw;maxWId =r.id ||null;}}});if(maxWBest >0)take(Math.round(maxWBest),"기록 최대",maxWId);}const minReq =d.sec / 60;let durBest =0,durId =null;rides.forEach((r)=>{if(r &&(r.movingMin ||0)>=minReq &&(r.avgW >0 ||r.npW >0) &&!isExcl(d.key,r.id)){const aw =r.avgW ||0;if(aw >durBest){durBest =aw;durId =r.id ||null;}}});if(d.sec >=600 &&durBest >0)take(Math.round(durBest),"평균 최대",durId);return{...d,valW,source,srcId};});const model =estimateCpModel(rawPts,ftp);const pts =rawPts.map((p)=>{const effSec =p.sec <30?Math.max(12,p.sec *0.75 +10):p.sec;const cpEst =Math.round(model.cp +model.wPrime / effSec);const ftpEst =Math.round(ftp *p.mult);const potW =model.fitted?Math.max(cpEst,p.valW ||0):Math.max(ftpEst,p.valW ||0);const gapW =p.valW !==null?potW -p.valW:potW;const isUntried =p.valW ===null;const isUnder =p.valW !==null &&(potW -p.valW)>=Math.max(15,potW *0.05);return{...p,potW,gapW,isUntried,isUnder};});const recCandidate =pts
.filter((p)=>p.sec >=60 &&(p.isUntried ||p.isUnder))
.sort((a,b)=>(a.isUntried ===b.isUntried?b.gapW -a.gapW:a.isUntried?-1:1))[0];$("#pdcSub").textContent =model.fitted
?`실측 기반 CP 모델 · ${pdcUnit === "w" ? "W" : "W/kg"}`
:`FTP ${Math.round(ftp)}W 잠재 추정 · ${pdcUnit === "w" ? "W" : "W/kg"}`;$("#pdcModelStats").innerHTML =`<div class="metric-tile"><div class="k">추정 CP</div><div class="v">${model.cp}<span>W</span></div></div><div class="metric-tile"><div class="k">무산소 W'</div><div class="v">${(model.wPrime / 1000).toFixed(1)}<span>kJ</span></div></div><div class="metric-tile"><div class="k">도전 추천 구간</div><div class="v">${recCandidate ? recCandidate.label : "없음"}<span>${recCandidate ?`${recCandidate.potW}W 목표`: "달성!"}</span></div></div><div class="metric-tile"><div class="k">미도전 구간</div><div class="v">${pts.filter((p) => p.isUntried).length}<span>/ ${pts.length}개</span></div></div>`;const conv =(w)=>pdcUnit ==="w"?w:w / Math.max(1,weight);const fmtV =(v)=>pdcUnit ==="w"?`${Math.round(v)}`:v.toFixed(2);const allVals =pts.flatMap((p)=>[conv(p.potW),p.valW !==null?conv(p.valW):null]).filter((v)=>v !==null);const vMin =Math.min(...allVals)*0.85;const vMax =Math.max(...allVals)*1.1;const W =760,H =220,padL =48,padR =26,padT =28,padB =32;const iw =W -padL -padR,ih =H -padT -padB;const xAt =(idx)=>padL +((idx /(pts.length -1))*iw);const yAt =(v)=>padT +(1 -(v -vMin)/ Math.max(0.01,vMax -vMin))*ih;let svg ="";for(let g =0;g <=3;g++){const gv =vMin +((vMax -vMin)*g)/ 3;const gy =yAt(gv).toFixed(1);svg +=`<line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="var(--line)" stroke-width="1"/>`;svg +=`<text x="${padL - 7}" y="${(parseFloat(gy) + 3.8).toFixed(1)}" text-anchor="end" font-size="11.5" fill="var(--quiet)">${fmtV(gv)}</text>`;}
pts.forEach((p,i)=>{svg +=`<text x="${xAt(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="var(--quiet)">${p.label}</text>`;});const potPath =pts.map((p,i)=>`${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(conv(p.potW)).toFixed(1)}`).join(" ");svg +=`<path d="${potPath}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="5 3" stroke-linecap="round"/>`;pts.forEach((p,i)=>{if(!(p.isUntried ||p.isUnder))return;const cx =xAt(i).toFixed(1);const cy =yAt(conv(p.potW)).toFixed(1);svg +=`<circle cx="${cx}" cy="${cy}" r="3.4" fill="var(--card)" stroke="var(--blue)" stroke-width="1.8"/>`;if(["30s","1m","5m","20m"].includes(p.key)){svg +=`<text x="${cx}" y="${(parseFloat(cy) - 9).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--blue)">${fmtV(conv(p.potW))}</text>`;}
});const realPts =pts.filter((p)=>p.valW !==null);if(realPts.length >=2){const rPath =realPts.map((p,i)=>`${i === 0 ? "M" : "L"}${xAt(pts.indexOf(p)).toFixed(1)},${yAt(conv(p.valW)).toFixed(1)}`).join(" ");svg +=`<path d="${rPath}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;}
const findBestRideForPdc =(key,sec,targetW)=>{const altKey =key ==="60m"?"1h":key;let best =null,bestW =0,exact =false;allRidesForPdc.forEach((r)=>{if(r &&r.peaks &&!isExcl(key,r.id)){const pw =Number(r.peaks[key]||r.peaks[altKey]||0);if(pw >bestW){bestW =pw;best =r;exact =true;}
}
});if(best){const matched =!targetW ||Math.abs(bestW -targetW)<=3;if(matched || !(sec >=600 &&targetW))return{ride:best,w:bestW,exact,matched};}
if(sec >=600 &&targetW){let durBest =null,durW =0,durGap =Infinity;allRidesForPdc.forEach((r)=>{if(!r ||isExcl(key,r.id))return;if((r.movingMin ||0) <sec /60)return;const pw =Number(r.avgW ||r.npW ||0);if(pw <=0)return;const gap =Math.abs(pw -targetW);if(gap <durGap){durGap =gap;durBest =r;durW =pw;}});if(durBest &&durGap <=Math.max(3,targetW *0.02))return{ride:durBest,w:Math.round(durW),exact:false,matched:true};}
if(best)return{ride:best,w:bestW,exact,matched:false};
if(key ==="5s" ||key ==="1s"){allRidesForPdc.forEach((r)=>{if(!r ||isExcl(key,r.id))return;const mw =Number(r.maxW ||0);if(mw >bestW){bestW =mw;best =r;}
});if(best)return{ride:best,w:bestW,exact:false,matched:!targetW ||Math.abs(bestW -targetW)<=5};}
return null;};realPts.forEach((p)=>{const cx =xAt(pts.indexOf(p)).toFixed(1);const cy =yAt(conv(p.valW)).toFixed(1);const br =findBestRideForPdc(p.key,p.sec,p.valW);const hitAttr =(br &&br.matched)?` data-pdc-ride="${escapeAttr(br.ride.id)}" data-pdc-label="${escapeAttr(p.label)}" style="cursor:pointer"`:"";if(br &&br.matched)svg +=`<circle cx="${cx}" cy="${cy}" r="11" fill="transparent"${hitAttr}/>`;svg +=`<circle cx="${cx}" cy="${cy}" r="4.2" fill="var(--accent)" stroke="var(--card)" stroke-width="1.5"${hitAttr}/>`;const cyN =parseFloat(cy);const valBaseY =(cyN + 18 > H - 8 - 14) ? (cyN - 9) : (cyN + 18);svg +=`<text x="${cx}" y="${valBaseY.toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--text)"${hitAttr}>${fmtV(conv(p.valW))}</text>`;});const pdcEl =$("#pdcChart");pdcEl.innerHTML =`<div class="chart-scroll _c5"><svg class="chart-svg" style="width:${W}px;max-width:none;height:${H}px;display:block" viewBox="0 0 ${W} ${H}" aria-label="시간별 최대 파워 및 잠재 추정 곡선">${svg}</svg></div><input type="range" min="0" max="100" value="0" aria-label="파워 커브 그래프 가로 이동" class="chart-drag _c3">`;const pdcSc =pdcEl.querySelector(".chart-scroll");const pdcRng =pdcEl.querySelector(".chart-drag");if(pdcSc &&pdcRng){const syncPdcBar =()=>{const maxS =Math.max(1,pdcSc.scrollWidth -pdcSc.clientWidth);pdcRng.value =String(Math.round((pdcSc.scrollLeft / maxS)*100));};pdcRng.addEventListener("input",()=>{const maxS =Math.max(0,pdcSc.scrollWidth -pdcSc.clientWidth);pdcSc.scrollLeft =(parseFloat(pdcRng.value)/ 100)*maxS;});pdcSc.addEventListener("scroll",syncPdcBar,{passive:true});}const tableKeys =["1s","5s","15s","30s","1m","2m","3m","5m","10m","15m","20m","30m","45m","60m"];$("#pdcTableBody").innerHTML =pts.filter((p)=>tableKeys.includes(p.key)).map((p)=>{const br =findBestRideForPdc(p.key,p.sec,p.valW);const actualTxt =p.valW !==null
?(pdcUnit ==="w"?`${p.valW}W`:`${(p.valW / Math.max(1, weight)).toFixed(2)}`)
:"미도전";const delBtn =p.valW !==null &&p.srcId
?`<button type="button" data-pdc-del="${escapeAttr(p.key)}" data-pdc-del-id="${escapeAttr(p.srcId)}" data-pdc-del-label="${escapeAttr(p.label)}" aria-label="${escapeAttr(p.label)} 기록 제외" title="이 기록 제외" style="margin-left:5px;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;padding:0;border:1px solid var(--line);border-radius:5px;background:var(--card);color:var(--quiet);font-size:12.5px;line-height:1;cursor:pointer">×</button>`
:"";const potTxt =pdcUnit ==="w"?`${p.potW}W`:`${(p.potW / Math.max(1, weight)).toFixed(2)}`;let gapTxt ="달성";if(p.isUntried)gapTxt ="도전 추천";else if(p.potW >p.valW){gapTxt =pdcUnit ==="w"
?`+${p.potW - p.valW}W`
:`+${((p.potW - p.valW) / Math.max(1, weight)).toFixed(2)}`;}
const trAttr =(br &&br.matched)?` data-pdc-ride="${escapeAttr(br.ride.id)}" data-pdc-label="${escapeAttr(p.label)}" style="cursor:pointer"`:"";const linkMark =(br &&br.matched)
?`<span style="font-size:12px;color:var(--blue);font-weight:700;margin-left:3px">${br.ride.date.slice(5)}↗</span>`
:`<span style="font-size:12px;color:var(--quiet);font-weight:600;margin-left:3px">확인중</span>`;return `<tr class="${p.isUntried || p.isUnder ? "" : "cur"}"${trAttr}><td>${p.label}${linkMark}</td><td class="num">${actualTxt}${delBtn}</td><td class="num" style="color:var(--blue)">${potTxt}</td><td class="num" style="font-weight:700;color:${p.isUntried || p.isUnder ? "var(--accent)" : "var(--green)"}">${gapTxt}</td></tr>`;}).join("");const exclCount =Object.keys(excl).reduce((s,k)=>s +(Array.isArray(excl[k])?excl[k].length:0),0);if(exclCount >0)$("#pdcTableBody").innerHTML +=`<tr><td colspan="4" style="padding:8px 4px"><button type="button" id="pdcRestoreExclBtn" class="btn secondary" style="width:100%;min-height:34px;font-size:13px">제외한 피크 ${exclCount}건 · 모두 복원</button></td></tr>`;const pdcTbody =$("#pdcTableBody");if(pdcTbody){pdcTbody.querySelectorAll("[data-pdc-del]").forEach((el)=>{el.addEventListener("click",(e)=>{e.stopPropagation();const key =el.getAttribute("data-pdc-del");const id =el.getAttribute("data-pdc-del-id");const lbl =el.getAttribute("data-pdc-del-label")||key;if(!key ||!id)return;const cur =loadPdcExcl();const arr =Array.isArray(cur[key])?cur[key].slice():[];if(arr.indexOf(String(id))<0)arr.push(String(id));cur[key]=arr;savePdcExcl(cur);toast(`${lbl} 기록을 제외했어요`);renderPowerCurve(rides);renderRadarChart();});});}const restoreExclBtn =$("#pdcRestoreExclBtn");if(restoreExclBtn){restoreExclBtn.addEventListener("click",(e)=>{e.stopPropagation();savePdcExcl({});toast("제외한 피크를 모두 복원했어요");renderPowerCurve(rides);renderRadarChart();});}const bindPdcJump =(root)=>{if(!root)return;root.querySelectorAll("[data-pdc-ride]").forEach((el)=>{el.addEventListener("click",(e)=>{e.stopPropagation();const rid =el.getAttribute("data-pdc-ride");if(rid)openDetail(rid);});});};bindPdcJump($("#pdcChart"));bindPdcJump($("#pdcTableBody"));}
function openPdcModal(){const manual =loadPdcManual();$("#pdcInputsGrid").innerHTML =PDC_DURATIONS.map((d)=>`<div class="calc-field"><label for="pdc-in-${d.key}">${d.label} (W)</label><input id="pdc-in-${d.key}" type="number" inputmode="numeric" min="0" placeholder="예: ${Math.round(loadSettings().ftp * d.mult)}" value="${manual[d.key] || ""}"></div>`).join("");$("#pdcOverlay").classList.add("open");}
function closePdcModal(){$("#pdcOverlay").classList.remove("open");}
const BIKE_PRESETS ={"mtb-gravel":{crr:0.012,cda:0.44,loss:0.035,label:"MTB 임도"},"mtb-road":{crr:0.007,cda:0.42,loss:0.030,label:"MTB 포장"},"road":{crr:0.004,cda:0.32,loss:0.025,label:"로드"},};function solveClimbSpeed(watts,riderKg,bikeKg,grade,presetKey){const p =BIKE_PRESETS[presetKey]||BIKE_PRESETS["mtb-road"];const m =Math.max(30,riderKg +bikeKg);const g =9.80665;const rho =1.2;const theta =Math.atan(grade);const sinT =Math.sin(theta);const cosT =Math.cos(theta);const pWheel =Math.max(1,watts *(1 -p.loss));const powerForV =(v)=>{const fGrav =m *g *sinT;const fRoll =p.crr *m *g *cosT;const fAero =0.5 *rho *p.cda *v *v;return(fGrav +fRoll +fAero)*v;};let lo =0.1,hi =25;for(let i =0;i <60;i++){const mid =(lo +hi)/ 2;if(powerForV(mid)<pWheel)lo =mid;else hi =mid;}
return(lo +hi)/ 2;}
function fmtDurSec(sec){if(!Number.isFinite(sec)||sec <=0)return "--:--";const s =Math.round(sec);const h =Math.floor(s / 3600);const m =Math.floor((s % 3600)/ 60);const r =s % 60;if(h >0)return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;return `${m}:${String(r).padStart(2, "0")}`;}
function estimateFtpSegTime(seg){const{weight,ftp}=loadSettings();const riderKg =Math.max(35,Number(weight)||70);const baseFtp =Math.max(100,Number(ftp)||240);const isMtb =/임도|MTB/.test(`${seg.name} ${seg.ridesRef || ""}`);const presetKey =isMtb?"mtb-gravel":"road";const bikeKg =isMtb?10.5:7.8;const distM =Math.max(100,Number(seg.distKm ||1)*1000);const elevM =Math.max(0,Number(seg.elevM ||0));const grade =elevM / distM;const v =solveClimbSpeed(baseFtp,riderKg,bikeKg,grade,presetKey);const sec =distM / Math.max(0.1,v);return{sec,watts:Math.round(baseFtp),label:isMtb?"MTB":"로드",presetKey,bikeKg};}
const RUN_COURSES ={"서울":[["한강 반포한강공원(잠수교~반포대교)",4.5,"달빛무지개분수·한강 야경"],["여의도 한강공원 순환",8.0,"밤섬·63빌딩 뷰 평지"],["남산 북측순환로",7.5,"도심 전망·오르내림"],["올림픽공원 둘레길",6.5,"몽촌토성·평지 산책로"],["뚝섬한강공원 수변길",5.0,"뚝섬유원지·강변 평지"],["서울숲 순환코스",4.0,"성수 숲길·평지"],["청계천 산책로",5.8,"청계광장~고산자교 수변"],["월드컵공원~하늘공원",5.2,"망원·난지천 오르막"],["망원한강공원",4.0,"마포 강변 평지"],["북서울꿈의숲",4.5,"강북 숲속 순환"],["도봉산 둘레길",6.2,"도봉 구간 숲길"],["관악산 산림욕길",5.0,"서울대입구~오르막"],["광나루한강공원",6.0,"강동·평지 수변"],["중랑천 둔치",7.0,"장안교~월릉교 평지"],["안양천 산책로",8.0,"목동~구로 평지"],["탄천 산책로",6.0,"삼성~대치 평지"],["보라매공원",3.0,"관악 평지 공원"],["경의선숲길",6.3,"홍대~서울역 폐철길"],["응봉산~서울숲",4.5,"중랑천·전망"],["길동생태공원~천호",4.0,"강동 습지·평지"]],"경기·인천":[["인천 송도 센트럴파크",5.7,"호수·도심 순환"],["인천대공원 둘레길",7.0,"숲·호수"],["인천 청라호수공원",4.0,"호수 순환"],["인천 월미도 해안길",4.5,"월미산·바다"],["경인아라뱃길",10.0,"인천~김포 수변"],["인천 계양산 자락길",5.0,"숲길 오르막"],["인천 소래습지생태공원",4.0,"갯벌·탐방로"],["수원 광교호수공원",7.5,"호수·원천호수"],["수원 서호천 산책로",5.0,"도심 수변"],["성남 탄천 둔치",6.0,"평지 수변"],["성남 남한산성 도립공원",7.0,"산성길 오르막"],["분당 중앙공원",4.5,"잔디광장·숲"],["하남 미사경정공원~한강",5.0,"한강뷰 평지"],["고양 일산호수공원",5.2,"호수 순환"],["파주 평화누리길 1코스",8.0,"임진각·철책길"],["용인 이동저수지 둘레길",4.5,"저수지·숲"],["남양주 다산호수공원",3.5,"호수·평지"],["김포 한강신도시 중앙공원",4.0,"호수·숲"],["안양 평촌중앙공원",3.5,"도심 공원"],["화성 동탄호수공원",5.5,"호수·수변"]],"부산·경남":[["부산 광안리 해변~광안대교",5.0,"해변·야경"],["부산 온천천 시민공원",6.0,"도심 하천"],["부산 시민공원",4.0,"도심 공원 순환"],["부산 해운대~동백섬",4.5,"해변·등대"],["부산 이기대 해안산책로",5.0,"해안 절경"],["부산 다대포 해수욕장",4.0,"해변·낙조"],["부산 삼락생태공원",8.0,"낙동강 둔치"],["부산 황령산 산책로",6.5,"전망·오르내림"],["부산 금정산성 북문~동문",5.0,"산성길"],["부산 태종대 순환코스",5.0,"해안 절벽"],["부산 송도해수욕장~암남공원",3.5,"해변·공원"],["부산 화명수목원~낙동강",4.0,"숲·강변"],["부산 승학산 산책로",4.5,"숲길 전망"],["창원 용지호수공원",4.0,"호수 순환"],["창원 마산해양누리공원",4.0,"바다·수변"],["김해 연지공원",3.5,"호수·공원"],["김해 낙동강변 둔치",6.0,"강변 평지"],["양산 황산공원",5.0,"호수·수변"],["진주 남강변 둔치",5.0,"진주성·강변"],["밀양 밀양강 둔치",4.0,"영남루·강변"]],"대구·경북":[["대구 수성못 둘레길",2.8,"호수 순환"],["대구 신천 둔치",6.0,"도심 하천"],["대구 앞산 순환도로",8.0,"오르막·전망"],["대구 달성습지 생태탐방로",3.5,"습지·탐방로"],["대구 두류공원",3.5,"도심 공원"],["대구 금호강 바람길",5.0,"강변 평지"],["대구 동촌유원지~아양교",4.0,"금호강변"],["대구 팔공산 갓바위 코스",6.0,"오르막 산길"],["구미 낙동강 체육공원",6.0,"강변 둔치"],["구미 금오지 올레길",3.5,"저수지 순환"],["구미 동락공원",3.0,"금오산 자락"],["칠곡보 생태공원",5.0,"낙동강·보"],["경주 보문호 둘레길",7.5,"호수 순환"],["경주 첨성대~안압지",5.0,"역사 유적 산책"],["포항 영일대 해수욕장",4.0,"해변·등대"],["포항 환호공원~영일대",3.5,"도심 해변"],["안동 탈춤공원~낙동강",5.0,"강변 둔치"],["김천 직지천 산책로",4.0,"도심 하천"],["상주 경천섬 둔치",5.0,"낙동강·섬"],["영주 서천 둔치",4.0,"도심 수변"]],"강원":[["춘천 의암호 순환",9.0,"호수·자전거길"],["춘천 공지천 수변공원",4.0,"도심 하천"],["춘천 소양강 둔치",5.0,"강변 평지"],["원주 치악산 둘레길",6.0,"숲길"],["원주 간현유원지~소금산",4.0,"출렁다리·계곡"],["강릉 경포호 둘레길",4.3,"호수 순환"],["강릉 정동심곡 바다부채길",5.0,"해안 절벽길"],["강릉 남대천 둔치",5.0,"강변 평지"],["속초 영랑호 둘레길",7.8,"호수·습지"],["속초 청초호 호수공원",4.0,"호수 순환"],["양양 남대천 둔치",4.0,"강변 평지"],["동해 망상해변",4.0,"해변·모래톱"],["삼척 오십천 둔치",4.0,"죽서루·강변"],["태백 황지연못~태백산",5.0,"오르막·수변"],["정선 동강 둔치",5.0,"동강·절경"],["홍천강 둔치",5.0,"강변 평지"],["화천 붕어섬 생태공원",5.0,"호수·섬"],["양구 파로호 둘레길",6.0,"호수·숲"],["인제 원대리 자작나무숲",4.5,"숲길 오르막"],["철원 한탄강 주상절리길",5.0,"협곡·주상절리"]],"충청":[["청주 무심천 둔치",6.0,"도심 하천"],["청주 문암생태공원",3.5,"생태 습지"],["청주 운천저수지",3.0,"도심 호수"],["충주 탄금대 남한강 둔치",4.5,"강변·전망"],["충주 중앙탑공원~남한강",4.0,"역사·수변"],["제천 의림지 둘레길",4.0,"저수지 솔숲"],["단양 남한강 수변길",4.5,"강변 절경"],["대전 유성천 산책로",5.0,"도심 하천"],["대전 갑천 둔치",7.0,"강변 평지"],["대전 한밭수목원",4.0,"수목원 순환"],["대전 엑스포시민광장~갑천",3.5,"광장·수변"],["대전 식장산 산책로",5.0,"숲길 오르막"],["세종 중앙공원",5.0,"도심 공원"],["세종 고복저수지 둘레길",5.0,"저수지·숲"],["공주 금강신관공원",4.5,"금강변 평지"],["천안 봉서산 산책로",4.0,"도심 숲길"],["천안 독립기념관 겨레의길",5.0,"숲길 산책"],["아산 곡교천 은행나무길",4.0,"가로수·하천"],["논산 탑정호 수변길",5.0,"호수·출렁다리"],["보령 대천해수욕장",3.5,"해변·머드축제"]],"전라":[["광주천 산책로",6.0,"도심 하천"],["광주 푸른길공원",8.0,"폐철길 공원"],["광주 중외공원 산책로",3.5,"문화·숲길"],["무등산 둘레길",6.0,"산길 오르내림"],["전주천~삼천 둔치",5.5,"도심 하천"],["전주 덕진공원",4.0,"호수·정자"],["전주 완산칠봉 산책로",5.0,"전망·숲길"],["전주 남천교~한옥마을",2.5,"한옥·수변"],["군산 은파호수공원",5.0,"호수 순환"],["군산 월명공원 산책로",4.0,"숲길·전망"],["목포 유달산 순환로",5.0,"오르막·바다뷰"],["목포 평화광장 해변",3.0,"해변·분수"],["순천만국가정원 순환",5.0,"정원·수로"],["순천 동천 둔치",5.0,"도심 하천"],["여수 해양공원~오동도",4.0,"해안·등대"],["여수 웅천친수공원",4.0,"해변·공원"],["나주 영산강 둔치",5.0,"강변 평지"],["무안 회산백련지",3.5,"연꽃·호수"],["담양 메타세쿼이아길",4.0,"가로수 숲길"],["익산 중앙체육공원 둘레길",3.0,"도심 공원"]],"제주":[["한라수목원 둘레길",3.5,"수목원·산책"],["제주 사라봉~별도봉 해안길",5.0,"바다·등대"],["제주 용두암 해안 산책로",3.0,"해안 절경"],["제주 사려니숲길",7.0,"삼나무 숲길"],["제주 비자림길",5.0,"비자나무 숲"],["제주 절물자연휴양림 둘레길",4.5,"삼나무·숲"],["교래 곶자왈 숲길",4.0,"용암숲"],["제주 이호테우~도두봉",4.5,"해변·오름"],["제주 삼성혈~관덕정",2.5,"도심 역사길"],["서귀포 쇠소깍~효돈천",4.0,"계곡·현무암"],["서귀포 이중섭거리~천지연폭포",3.5,"도심·폭포"],["서귀포 외돌개 해안길",3.0,"해안 기암"],["서귀포 큰엉 해안경승지",3.5,"해안 절벽길"],["서귀포 주상절리대~중문색달해변",3.0,"주상절리·해변"],["성산일출봉 입구~광치기해변",3.0,"일출봉·해변"],["표선해수욕장~제주민속촌",4.0,"해변·민속촌"],["김녕성세기해변~만장굴",4.0,"해변·용암동굴"],["월정리 해변~행원풍력",4.5,"해변·풍차"],["애월 한담해안산책로",3.0,"해안 산책로"],["협재해변~금능해변",3.5,"해변·비양도뷰"]]};
function getRunPaceInfo(){const runs =loadRides().filter((r)=>isRunAny(r) &&(r.distKm ||0) >0 &&(r.movingMin ||0) >0);if(!runs.length)return{pace:360,label:"기본 6'00\"/km"};const d =runs.reduce((s,r)=>s +(r.distKm ||0),0);const m =runs.reduce((s,r)=>s +(r.movingMin ||0),0);const pace =d >0 &&m >0 ?(m *60)/ d :360;return{pace,label:`내 평균 ${fmtPacePer(pace)}/km`};}
function getRunCoursesAll(){const out =[];for(const reg of Object.keys(RUN_COURSES)){(RUN_COURSES[reg]||[]).forEach((c,i)=>out.push({id:`run-${reg}-${i}`,region:reg,name:c[0],distKm:c[1],feature:c[2] ||""}));}return out;}
const SEG_STRAVA_IDS={"seg-seoul-namsan":"4165852","seg-seoul-bukak":"25585955","seg-dg-palgong":"6026747","seg-dg-biseul":"8970635","seg-gw-daegwan":"13033489","seg-gw-misir":"20816060","seg-gw-guryong":"14739984","seg-cc-malti":"4985574","seg-cc-piban":"2012819","seg-jl-seongsam":"5484646","seg-jl-jeongryeong":"4714036","seg-jj-1100":"4316270"};
let swimRegion="전국",swimType="전체";
function getSwimPaceInfo(){const sw=loadRides().filter((r)=>r&&r.type==="swim"&&(r.distKm||0)>0&&(r.movingMin||0)>0);if(!sw.length)return{pace:120,label:"기본 2'00\"/100m"};const d=sw.reduce((s,r)=>s+(r.distKm||0),0);const m=sw.reduce((s,r)=>s+(r.movingMin||0),0);const pace=d>0&&m>0?(m*60)/(d*10):120;return{pace,label:`내 수영 평균 ${fmtPacePer(pace)}/100m`};}
function fmtSwimTime(sec){const t=Math.max(0,Math.round(sec||0));const h=Math.floor(t/3600),m=Math.floor((t%3600)/60),s=t%60;return h>0?`${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`:`${m}:${String(s).padStart(2,"0")}`;}
function segGoHref(segId,kind){const sid=SEG_STRAVA_IDS[segId];if(sid)return`https://www.strava.com/segments/${sid}`;const s=POPULAR_SEGMENTS.find((x)=>x.id===segId);return`https://www.strava.com/segments/explore?activity_type=${kind==="run"?"running":"riding"}&q=${encodeURIComponent((s&&s.name)||"")}`;}

function renderUphillMode(){$$("#uphillModeSeg .seg-btn").forEach((b)=>b.classList.toggle("active",b.dataset.umode===uphillMode));[["segSearchCard","segPopularCard"]].forEach((ids)=>ids.forEach((id)=>{const c=document.getElementById(id);if(c)c.style.display=uphillMode==="cycle"?"":"none";}));["runSegCard","runCourseCard"].forEach((id)=>{const c=document.getElementById(id);if(c)c.style.display=uphillMode==="run"?"":"none";});const swc=document.getElementById("swimCard");if(swc)swc.style.display=uphillMode==="swim"?"":"none";const tlc=document.getElementById("trailCard");if(tlc)tlc.style.display=uphillMode==="run"?"":"none";if(uphillMode==="run"){renderRunSegSearch();renderRunCourses();renderTrail();}else if(uphillMode==="swim"){renderSwim();}else{renderSegSearch();renderRankings(loadRides());}}
function renderRunSegSearch(){const el =$("#runSegResults");const sub =$("#runSegSub");if(!el)return;const q =($("#runSegInput")?.value ||"").trim().toLowerCase();const{pace,label}=getRunPaceInfo();const all =getRunCoursesAll();const list =q ?all.filter((c)=>`${c.name} ${c.region} ${c.feature}`.toLowerCase().includes(q)):all;if(sub)sub.textContent =`${label} · ${list.length}개`;const linkEl =$("#runSegExploreLink");const url ="https://www.strava.com/segments/explore?activity_type=running" +(q ?`&q=${encodeURIComponent(q)}`:"");if(linkEl){linkEl.setAttribute("href",url);linkEl.textContent =q ?`스트라바에서 "${q}" 러닝 구간 검색 ↗`:"스트라바 러닝 구간 탐색 ↗";}if($("#runSegLinkText"))$("#runSegLinkText").textContent =url;
if(!list.length){el.innerHTML =`<div class="empty" style="padding:16px 8px;font-size:13px">일치하는 러닝 코스가 없어요.<br>위 <b>스트라바 러닝 구간 탐색</b>에서 검색해 보세요.</div>`;return;}
el.innerHTML =list.map((c)=>{const t =(c.distKm *pace)/ 60;return `<button type="button" class="seg-item" data-run-course="${escapeAttr(c.id)}"><span style="font-size:12.5px;font-weight:800;color:var(--quiet)">${escapeHtml(c.region)}</span><div style="min-width:0"><div class="seg-title" style="font-size:14px">${escapeHtml(c.name)}</div><div class="seg-sub" style="font-size:12.5px">${fmtNum(c.distKm,1)}km · ${escapeHtml(c.feature)}</div></div><div class="seg-time"><span style="display:block;font-size:12px;font-weight:700;color:var(--quiet);line-height:1.1">예상시간</span><span style="color:var(--accent);font-weight:800">${fmtRunTime(t)}</span><span class="mine" style="font-size:12px;color:var(--quiet)">${fmtPacePer(pace)}/km</span></div></button>`;}).join("");
el.querySelectorAll("[data-run-course]").forEach((btn)=>{btn.addEventListener("click",()=>{const c =all.find((x)=>x.id ===btn.getAttribute("data-run-course"));if(!c)return;toast(`${c.name} · ${fmtNum(c.distKm,1)}km 예상 ${fmtRunTime((c.distKm *pace)/ 60)}`);});});}
function renderRunCourses(){const el=$("#runCourseList");if(!el)return;const{pace,label}=getRunPaceInfo();let shown=0;$$("#runCourseList .rr").forEach((row)=>{const vis=runRegion==="전국"||row.dataset.reg===runRegion;row.style.display=vis?"":"none";if(!vis)return;shown++;const c=(RUN_COURSES[row.dataset.reg]||[])[Number(row.dataset.i)]||null;const eta=row.querySelector(".t");if(eta&&c)eta.textContent=`예상 ${fmtRunTime((c[1]*pace)/60)}`;});if($("#runCourseSub"))$("#runCourseSub").textContent=`${runRegion} ${shown}곳 · ${String(label).replace("내 평균 ","")}`;$$("#runRegionChips .chip").forEach((x)=>x.classList.toggle("active",x.dataset.rrun===runRegion));}
function renderSwim(){const list=$("#swimList");if(!list)return;const q=($("#swimInput")?.value||"").trim().toLowerCase();const{pace,label}=getSwimPaceInfo();let shown=0;$$("#swimList .rr").forEach((row)=>{const regOk=swimRegion==="전국"||row.dataset.reg===swimRegion;const typeOk=swimType==="전체"||row.dataset.ty===swimType;const qOk=!q||(row.textContent||"").toLowerCase().includes(q);const vis=regOk&&typeOk&&qOk;row.style.display=vis?"":"none";if(!vis)return;shown++;const d=Number(row.dataset.d)||0;const eta=row.querySelector(".t");if(eta&&d>0)eta.textContent=`예상 ${fmtSwimTime((d/100)*pace)}`;});if($("#swimSub"))$("#swimSub").textContent=`${swimRegion} ${shown}곳 · ${swimType} · ${fmtPacePer(pace)}/100m`;$$("#swimRegionChips .chip").forEach((x)=>x.classList.toggle("active",x.dataset.sregion===swimRegion));$$("#swimTypeChips .chip").forEach((x)=>x.classList.toggle("active",x.dataset.stype===swimType));}
let trailRegion = "전국";
function renderTrail(){const list = $("#trailList"); if (!list) return; const q = ($("#trailInput")?.value || "").trim().toLowerCase(); const {pace, label} = getRunPaceInfo(); let shown = 0;
 $$("#trailList .rr").forEach((row) => { const regOk = trailRegion === "전국" || row.dataset.reg === trailRegion; const qOk = !q || (row.textContent || "").toLowerCase().includes(q); const vis = regOk && qOk; row.style.display = vis ? "" : "none"; if (!vis) return; shown++; const d = Number(row.dataset.d) || 0; const eta = row.querySelector(".t"); if (eta && d > 0) eta.textContent = `예상 ${fmtRunTime((d * pace) / 60)}`; });
 if ($("#trailSub")) $("#trailSub").textContent = `${trailRegion} ${shown}곳 · ${label}`;
 $$("#trailRegionChips .chip").forEach((x) => x.classList.toggle("active", x.dataset.tregion === trailRegion));}
function renderSegSearch(){const el =$("#segSearchResults");const sub =$("#segSearchSub");if(!el)return;const q =($("#segSearchInput")?.value ||"").trim().toLowerCase();const{weight,ftp}=loadSettings();const list =POPULAR_SEGMENTS.filter((s)=>{if(!q)return true;return `${s.name} ${s.region || ""} ${s.ridesRef || ""}`.toLowerCase().includes(q);});if(sub)sub.textContent =`FTP ${Math.round(ftp || 240)}W · ${list.length}개 구간`;if(!list.length){el.innerHTML =`<div class="empty" style="padding:16px 8px;font-size:13px">일치하는 구간이 없어요.<br>아래 <b>스트라바 구간 탐색</b>이나 <b>추가 요청</b>을 눌러 주세요.</div>`;return;}
el.innerHTML =list.map((s)=>{const ftpEst =estimateFtpSegTime(s);const grade =(s.distKm >0?((s.elevM ||0)/(s.distKm *1000))*100:0).toFixed(1);return `<button type="button" class="seg-item" data-pick-seg="${escapeAttr(s.id)}"><span style="font-size:12.5px;font-weight:800;color:var(--quiet)">${escapeHtml(s.region || "")}</span><div style="min-width:0"><div class="seg-title" style="font-size:14px">${escapeHtml(s.name)}</div><div class="seg-sub" style="font-size:12.5px">${Number(s.distKm || 0).toFixed(1)}km · +${Math.round(s.elevM || 0)}m · ${grade}% · ${ftpEst.label}</div></div><div class="seg-time"><span style="display:block;font-size:12px;font-weight:700;color:var(--quiet);line-height:1.1">예상시간</span><span style="color:var(--accent);font-weight:800">${fmtDurSec(ftpEst.sec)}</span><span class="mine" style="font-size:12px;color:var(--quiet)">FTP ${ftpEst.watts}W</span></div></button>`;}).join("");el.querySelectorAll("[data-pick-seg]").forEach((btn)=>{btn.addEventListener("click",()=>{const seg =POPULAR_SEGMENTS.find((x)=>x.id ===btn.getAttribute("data-pick-seg"));if(!seg)return;const est =estimateFtpSegTime(seg);toast(`${seg.name} · FTP 예상 ${fmtDurSec(est.sec)}`);});});}
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
function toast(msg) {
const el = $("#toast");
el.textContent = msg;
el.classList.add("show");
clearTimeout(toast._t);
toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}
function loadPrefs() {
const def = { lang: "ko", unit: "metric", country: "KR", tz: "auto" };
try {
const p = JSON.parse(localStorage.getItem(KEYS.prefs) || "null");
if (p && typeof p === "object") return { ...def, ...p };
} catch {}
return def;
}
function savePrefs(patch) {
const next = { ...loadPrefs(), ...patch };
localStorage.setItem(KEYS.prefs, JSON.stringify(next));
return next;
}
const I18N = {
ko: {
tabs: { overview: "요약", rides: "기록", rank: "순위", import: "불러오기" },
globalTitle: "언어 · 단위 · 국가 · 시간대",
globalSub: "글로벌 설정",
globalNote: "언어·단위를 바꾸면 화면과 거리·고도·속도 표시가 바로 바뀌어요.",
savedMsg: "글로벌 설정을 저장했어요!",
kpiDist: "총 거리", kpiElev: "획득고도", kpiSpeed: "평균 속도",
unitBadge: "미터법", impBadge: "야드파운드",
},
en: {
tabs: { overview: "Overview", rides: "Rides", rank: "Rankings", import: "Import" },
globalTitle: "Language · Units · Region · Timezone",
globalSub: "Global Settings",
globalNote: "Changes apply immediately to labels and distance/elevation/speed units.",
savedMsg: "Global settings saved!",
kpiDist: "Distance", kpiElev: "Elevation", kpiSpeed: "Avg Speed",
unitBadge: "Metric", impBadge: "Imperial",
},
ja: {
tabs: { overview: "サマリー", rides: "記録", rank: "ランキング", import: "取込" },
globalTitle: "言語・単位・国・タイムゾーン",
globalSub: "グローバル設定",
globalNote: "言語や単位を変更すると表示と距離・獲得標高・速度がすぐ切り替わります。",
savedMsg: "グローバル設定を保存しました！",
kpiDist: "総距離", kpiElev: "獲得標高", kpiSpeed: "平均速度",
unitBadge: "メートル法", impBadge: "ヤード・ポンド法",
},
};
function applyPrefsUI() {
const p = loadPrefs();
const t = I18N[p.lang] || I18N.ko;
document.documentElement.lang = p.lang || "ko";
if ($("#prefLang")) $("#prefLang").value = p.lang;
if ($("#prefUnit")) $("#prefUnit").value = p.unit;
if ($("#prefCountry")) $("#prefCountry").value = p.country;
if ($("#prefTz")) $("#prefTz").value = p.tz;
if ($("#globalTitle")) $("#globalTitle").textContent = t.globalTitle;
if ($("#globalSub")) $("#globalSub").textContent = `${t.globalSub} · ${p.country} · ${p.tz === "auto" ? "Auto TZ" : p.tz}`;
if ($("#globalNote")) $("#globalNote").textContent = t.globalNote;
["overview", "rides", "rank", "import"].forEach((k) => {
const btn = document.querySelector(`.tab[data-tab="${k}"] span`);
if (btn && t.tabs[k]) btn.textContent = t.tabs[k];
});
if (p.unit === "imperial") {
const dEl = $("#kpiDist");
if (dEl) {
const km = parseFloat((dEl.dataset.km || dEl.textContent || "0").replace(/,/g, ""));
if (!dEl.dataset.km && Number.isFinite(km)) dEl.dataset.km = String(km);
const baseKm = parseFloat(dEl.dataset.km || "0");
if (Number.isFinite(baseKm) && baseKm > 0) dEl.innerHTML = `${fmtNum(baseKm * 0.621371, 1)}<span>mi</span>`;
}
const eEl = $("#kpiElev");
if (eEl) {
const m = parseFloat((eEl.dataset.m || eEl.textContent || "0").replace(/,/g, ""));
if (!eEl.dataset.m && Number.isFinite(m)) eEl.dataset.m = String(m);
const baseM = parseFloat(eEl.dataset.m || "0");
if (Number.isFinite(baseM) && baseM >= 0) eEl.innerHTML = `${fmtNum(Math.round(baseM * 3.28084))}<span>ft</span>`;
}
}
}
function loadSettings() {
const a = parseInt(localStorage.getItem(KEYS.age), 10);
const h = parseFloat(localStorage.getItem(KEYS.height));
const w = parseFloat(localStorage.getItem(KEYS.weight));
const f = parseFloat(localStorage.getItem(KEYS.ftp));
return {
age: Number.isFinite(a) && a >= 12 && a <= 95 ? a : 0,
height: Number.isFinite(h) && h > 0 ? h : 0,
weight: Number.isFinite(w) && w > 0 ? w : 70,
ftp: Number.isFinite(f) && f > 0 ? f : 240,
};
}
function renderBodyMetrics(){const{height,weight,ftp}=loadSettings();const bmi =height >0?weight / Math.pow(height / 100,2):0;const ftpWkg =weight >0?ftp / weight:0;const sub =$("#bodySummarySub");if(sub)sub.textContent =height >0?`${height}cm · ${weight}kg · FTP ${Math.round(ftp)}W`:`${weight}kg · FTP ${Math.round(ftp)}W`;const box =$("#bodyMetrics");if(box){box.innerHTML =`<div class="metric-tile"><div class="k">BMI</div><div class="v">${bmi > 0 ? bmi.toFixed(1) : "-"}<span>${bmi > 0 ? "kg/m²" : "키 입력"}</span></div></div><div class="metric-tile"><div class="k">FTP W/kg</div><div class="v">${ftpWkg > 0 ? ftpWkg.toFixed(2) : "-"}<span>W/kg</span></div></div>`;}
}
function getMode(){const m =localStorage.getItem(KEYS.mode);return m ==="custom"?"custom":"sample";}
function loadRides(){if(getMode()==="sample"){return SAMPLE_RIDES.slice().sort((a,b)=>b.date.localeCompare(a.date));}
const list =[];const seen =new Set();const bulkKeys =[KEYS.bulk,"sa:rides_b0","sa:rides_b1","sa:rides_b2","sa:rides_b3","sa:rides_b4","sa:rides_b5"];for(const bk of bulkKeys){try{const bulk =JSON.parse(localStorage.getItem(bk)||"[]");if(Array.isArray(bulk)){for(const r of bulk){if(r &&r.id &&!seen.has(r.id)){seen.add(r.id);list.push(r);}
}
}
}catch{}
}
let ids =[];try{ids =JSON.parse(localStorage.getItem(KEYS.ids)||"[]");}catch{ids =[];}
if(Array.isArray(ids)){for(const id of ids){if(seen.has(id))continue;const raw =localStorage.getItem(KEYS.prefix +id);if(!raw)continue;try{const obj =JSON.parse(raw);if(obj &&obj.id){seen.add(obj.id);list.push(obj);}
}catch{}
}
}
return list.sort((a,b)=>(b.date ||"").localeCompare(a.date ||""));}
function saveCustomRides(newRides,replaceAll =false){let ids =[];if(!replaceAll &&getMode()==="custom"){try{ids =JSON.parse(localStorage.getItem(KEYS.ids)||"[]");}catch{ids =[];}
if(!Array.isArray(ids))ids =[];}else{clearStoredRidesOnly();ids =[];}
const existing =new Set(ids);let added =0;for(const r of newRides){if(!existing.has(r.id)){ids.push(r.id);existing.add(r.id);added++;}
localStorage.setItem(KEYS.prefix +r.id,JSON.stringify(r));}
localStorage.setItem(KEYS.ids,JSON.stringify(ids));localStorage.setItem(KEYS.mode,"custom");return added;}
function clearStoredRidesOnly(){let ids =[];try{ids =JSON.parse(localStorage.getItem(KEYS.ids)||"[]");}catch{ids =[];}
if(Array.isArray(ids)){for(const id of ids)localStorage.removeItem(KEYS.prefix +id);}
localStorage.removeItem(KEYS.ids);localStorage.removeItem(KEYS.bulk);for(let i =0;i <6;i++)localStorage.removeItem("sa:rides_b" +i);}
function deleteOneRide(id){if(getMode()==="sample"){const kept =SAMPLE_RIDES.filter((r)=>r.id !==id).map((r)=>({...r,source:"custom"}));saveCustomRides(kept,true);return;}
let ids =[];try{ids =JSON.parse(localStorage.getItem(KEYS.ids)||"[]");}catch{ids =[];}
ids =Array.isArray(ids)?ids.filter((x)=>x !==id):[];localStorage.removeItem(KEYS.prefix +id);localStorage.setItem(KEYS.ids,JSON.stringify(ids));}
function isTrailRun(r){if(!r)return false;if(r.type==="trailrun")return true;const st=String(r.stravaType||"");if(/trail/i.test(st))return true;if((r.type==="run"||/run/i.test(st))&&/트레일|trail/i.test(String(r.name||"")))return true;return false;}
function isRunAny(r){return !!r&&(r.type==="run"||r.type==="trailrun"||/run/i.test(String(r.stravaType||"")));}
function effType(r){return isRunAny(r)?"run":(r?r.type:"other");}
function filterRides(rides){const now =new Date();return rides.filter((r)=>{if(activeFilter ==="mtb")return r.type ==="mtb";if(activeFilter ==="road")return r.type ==="road";if(activeFilter ==="indoor")return r.type ==="indoor";if(activeFilter ==="other")return r.type ==="other";if(activeFilter ==="run")return isRunAny(r);if(activeFilter ==="trailrun")return isTrailRun(r);if(activeFilter ==="swim")return r.type ==="swim";if(activeFilter ==="7d" ||activeFilter ==="30d" ||activeFilter ==="365d"){const d =new Date(r.date +"T00:00:00");if(Number.isNaN(d.getTime()))return false;const diff =(now -d)/ 86400000;const lim =activeFilter ==="7d"?7:activeFilter ==="30d"?30:365;return diff <=lim;}
return true;});}
function fmtNum(n,d =0){if(!Number.isFinite(n))return "0";return n.toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});}
function fmtTime(min){const m =Math.max(0,Math.round(min ||0));const h =Math.floor(m / 60);const rem =m % 60;return h >0?`${h}h ${rem}m`:`${rem}m`;}
function fmtPacePer(sec){const t =Math.max(0,Math.round(sec ||0));return `${Math.floor(t / 60)}'${String(t % 60).padStart(2,"0")}"`;}
function typeLabel(t){if(t ==="mtb")return "MTB";if(t ==="road")return "라이딩";if(t ==="indoor")return "로라·실내";if(t ==="trailrun")return "트레일런";if(t ==="run")return "러닝";if(t ==="swim")return "수영";if(t ==="other")return "E-Bike";return "기타";}
function typeColor(t){if(t ==="mtb")return "var(--accent)";if(t ==="road")return "var(--accent)";if(t ==="indoor")return "var(--amber)";if(t ==="trailrun")return "#0F766E";if(t ==="run")return "var(--green)";if(t ==="swim")return "#0284c7";if(t ==="other")return "var(--blue)";return "var(--faint)";}
function getWeekKey(dateStr){const d =new Date(dateStr +"T00:00:00");if(Number.isNaN(d.getTime()))return "";const day =d.getDay()||7;d.setDate(d.getDate()-day +1);return `${d.getMonth() + 1}/${d.getDate()}`;}
function renderWeeklyChart(rides){const el =$("#weeklyChart");const src =loadRides().length?loadRides():rides;if(!src.length){el.innerHTML =`<div class="empty">표시할 기록이 없어요.</div>`;return;}
const map =new Map();for(const r of src){if(!r.date)continue;let k =r.date,label =r.date.slice(5);if(distUnit ==="week"){k =getWeekKey(r.date);label =k;}else if(distUnit ==="month"){k =r.date.slice(0,7);label =k.slice(2);}
if(!k)continue;const prev =map.get(k);map.set(k,{key:label,date:prev &&prev.date <r.date?prev.date:r.date,dist:(prev?.dist ||0)+(r.distKm ||0),elev:(prev?.elev ||0)+(r.elevM ||0),min:(prev?.min ||0)+(r.movingMin ||0),});}
const weeks =Array.from(map.values()).sort((a,b)=>a.date.localeCompare(b.date));const maxD =Math.max(10,...weeks.map((w)=>w.dist));const H =176,padB =40,padT =22,padX =14;const step =44;const W =Math.max(320,padX *2 +weeks.length *step);const barW =Math.min(28,step *0.6);const bars =weeks.map((w,i)=>{const h =Math.max(4,((w.dist / maxD)*(H -padB -padT)));const x =padX +i *step +(step -barW)/ 2;const y =H -padB -h;const isLast =i ===weeks.length -1;const hrsTxt =w.min >0?`${(w.min / 60).toFixed(1)}h`:"-";return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${isLast ? "var(--accent)" : "var(--fill)"}"></rect><text x="${(x + barW / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--text)">${Math.round(w.dist)}</text><text x="${(x + barW / 2).toFixed(1)}" y="${H - 21}" text-anchor="middle" font-size="11" fill="var(--quiet)">${w.key}</text><text x="${(x + barW / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--blue)">${hrsTxt}</text>`;}).join("");el.innerHTML =`<div class="chart-scroll _c5"><svg class="chart-svg" style="width:${W}px;max-width:none;height:${H}px;display:block" viewBox="0 0 ${W} ${H}" aria-label="거리 막대 그래프">${bars}</svg></div>${weeks.length > 6 ?`<input type="range" min="0" max="100" value="100" aria-label="거리 그래프 가로 이동" class="chart-drag _c3">` : ""}`;const sc =el.querySelector(".chart-scroll");const rng =el.querySelector(".chart-drag");if(sc){sc.scrollLeft =sc.scrollWidth;if(rng){const syncToBar =()=>{const maxS =Math.max(1,sc.scrollWidth -sc.clientWidth);rng.value =String(Math.round((sc.scrollLeft / maxS)*100));};rng.addEventListener("input",()=>{const maxS =Math.max(0,sc.scrollWidth -sc.clientWidth);sc.scrollLeft =(parseFloat(rng.value)/ 100)*maxS;});sc.addEventListener("scroll",syncToBar,{passive:true});}
}
const uLbl =distUnit ==="day"?"일":distUnit ==="week"?"주":"개월";$("#weeklySub").textContent =`전체 ${weeks.length}${uLbl} · km / 시간(h)`;}

function getVo2Info(rides){const s=loadSettings();const w=Number(s.weight)>0?Number(s.weight):65;const ftp=Number(s.ftp)>0?Number(s.ftp):220;if(Array.isArray(rides)){const emptyInfo={val:0,isReal:false,wkg:0,w,ftp,empty:true};if(!rides.length)return emptyInfo;let bestP5=0,bestP20=0,bestNp=0;for(const r of rides){if(!r)continue;if(r.peaks){const p5=Number(r.peaks["5m"]);if(Number.isFinite(p5)&&p5>bestP5)bestP5=p5;const p20=Number(r.peaks["20m"]);if(Number.isFinite(p20)&&p20>bestP20)bestP20=p20;}const np=Number(r.npW||r.avgW||0);if(Number.isFinite(np)&&np>bestNp)bestNp=np;}if(activeFilter==="run"&&bestP5<=0&&bestP20<=0&&bestNp<=0)return emptyInfo;if(bestP5>0||bestP20>0||bestNp>0){const mapEst=bestP5>0?bestP5:(bestNp*1.25);const vo2=Math.round(10.8*(mapEst/w)+7);const wkg=bestP20>0?(bestP20/w):(bestNp>0?(bestNp/w):(ftp/w));return {val:vo2,isReal:bestP5>0,wkg,w,ftp};}return emptyInfo;}let pdc=null;try{pdc=JSON.parse(localStorage.getItem("sa:pdc")||"null");}catch{}const p5=pdc&&Number(pdc["5m"])>0?Number(pdc["5m"]):null;const estVo2=p5?Math.round(10.8*(p5/w)+7):Math.round(10.8*(ftp/w)+7);return {val:estVo2,isReal:false,wkg:ftp/w,w,ftp};}
function renderVo2Chart(rides){const el=$("#vo2Chart"),stats=$("#vo2Stats"),sub=$("#vo2Sub"),note=$("#vo2Note");if(!el)return;const src=loadRides().length?loadRides():rides;const info=getVo2Info(src);const valid=src.filter(r=>r.avgW>0&&r.date);if(!valid.length){if(sub)sub.textContent="파워 기록 필요";if(stats)stats.innerHTML="";el.innerHTML='<div class="empty">파워가 기록된 활동이 있으면 월별 VO₂max 추정 변화가 표시돼요.</div>';return;}const bm=new Map();for(const r of valid){const k=r.date.slice(0,7);const p5=r.peaks&&Number(r.peaks["5m"])>0?Number(r.peaks["5m"]):0;const np=Number(r.npW||r.avgW||0);if(!bm.has(k))bm.set(k,{k,label:k.slice(2),p5:0,np:0,n:0});const b=bm.get(k);b.n++;if(p5>b.p5)b.p5=p5;if(np>b.np)b.np=np;}const pts=Array.from(bm.values()).sort((a,b)=>a.k.localeCompare(b.k)).map(b=>{const usedP5=b.p5>0;const mapEst=usedP5?b.p5:(b.np*1.25);const vo2=Math.round((10.8*(mapEst/info.w)+7)*10)/10;return {...b,vo2,usedP5};});const vals=pts.map(p=>p.vo2).concat([info.val]);const minV=Math.floor(Math.min(...vals)-4),maxV=Math.ceil(Math.max(...vals)+4);const span=Math.max(4,maxV-minV);const step=46,padL=34,padR=20,padT=20,padB=26,H=146,ch=H-padT-padB;const W=Math.max(300,padL+padR+Math.max(1,pts.length-1)*step);const yOf=v=>padT+ch-((v-minV)/span)*ch;const xOf=i=>pts.length===1?padL+(W-padL-padR)/2:padL+i*step;const lineD=pts.map((p,i)=>`${i?"L":"M"}${xOf(i).toFixed(1)},${yOf(p.vo2).toFixed(1)}`).join(" ");const refY=yOf(info.val).toFixed(1);const avgV=(pts.reduce((s,p)=>s+p.vo2,0)/pts.length).toFixed(1);const peakP=pts.reduce((a,b)=>b.vo2>a.vo2?b:a,pts[0]);if(sub)sub.textContent=`전체 ${pts.length}개월 · ml/kg/min`;if(stats)stats.innerHTML=`<div class="metric-tile"><div class="k">${info.isReal?"현재 (실측)":"현재 (추정)"}</div><div class="v">${info.val}<span>ml/kg</span></div></div><div class="metric-tile"><div class="k">월간 최고</div><div class="v">${peakP.vo2}<span>${escapeHtml(peakP.label)}</span></div></div><div class="metric-tile"><div class="k">월간 평균</div><div class="v">${avgV}<span>ml/kg</span></div></div>`;let ticks="";for(let t=0;t<=2;t++){const tv=minV+(span*t/2);const ty=yOf(tv).toFixed(1);ticks+=`<line x1="${padL}" y1="${ty}" x2="${W-padR}" y2="${ty}" stroke="var(--line)" stroke-width="1"/><text x="${padL-6}" y="${(+ty+3).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--quiet)">${Math.round(tv)}</text>`;}const dots=pts.map((p,i)=>{const cx=xOf(i).toFixed(1),cy=yOf(p.vo2).toFixed(1);const col=p.usedP5?"#FC4C02":"#0EA5E9";return `<circle cx="${cx}" cy="${cy}" r="3.5" fill="${col}" stroke="#fff" stroke-width="1.2"/><text x="${cx}" y="${(+cy-7).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${p.vo2.toFixed(0)}</text><text x="${cx}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--quiet)">${escapeHtml(p.label)}</text>`;}).join("");const needScroll=W>310;el.innerHTML=`<div class="vo2-chart-scroll"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block">${ticks}<line x1="${padL}" y1="${refY}" x2="${W-padR}" y2="${refY}" stroke="#16A34A" stroke-width="1.2" stroke-dasharray="4 3"/><text x="${W-padR}" y="${(+refY-4).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#16A34A">현재 ${info.val}</text><path d="${lineD}" fill="none" stroke="#FC4C02" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg></div>${needScroll?'<input type="range" class="vo2-chart-drag" min="0" max="100" value="100" aria-label="VO2max 차트 가로 이동">':""}`;const sc=el.querySelector(".vo2-chart-scroll"),rg=el.querySelector(".vo2-chart-drag");if(sc){sc.scrollLeft=sc.scrollWidth;if(rg){rg.addEventListener("input",()=>{const mx=sc.scrollWidth-sc.clientWidth;if(mx>0)sc.scrollLeft=(rg.value/100)*mx;});sc.addEventListener("scroll",()=>{const mx=sc.scrollWidth-sc.clientWidth;if(mx>0)rg.value=Math.round((sc.scrollLeft/mx)*100);},{passive:true});}}if(note)note.textContent=`주황 점: 실측 5분 피크 기반 · 파랑 점: 최고 NP×1.25 추정 · 초록 점선: 현재 ${info.isReal?"실측 5분 피크 기준":"FTP 추정 기준"} ${info.val} ml/kg/min`;}
function renderEfficiencyChart(rides){const el =$("#efChart");const statsEl =$("#efStats");const subEl =$("#efSub");const srcRides =loadRides().length?loadRides():rides;const valid =srcRides.filter((r)=>r.avgW >0 &&r.avgHr >0 &&r.date);if(!valid.length){subEl.textContent ="파워·심박 동시 기록 필요";statsEl.innerHTML ="";el.innerHTML =`<div class="empty">파워와 심박이 모두 기록된 활동이 있으면 심박 대비 파워(W/bpm) 그래프가 보여요.</div>`;return;}
const buckets =new Map();for(const r of valid){let key =r.date;let label =r.date.slice(5);if(efUnit ==="week"){key =getWeekKey(r.date)||r.date;label =key;}else if(efUnit ==="month"){key =r.date.slice(0,7);label =key.slice(2);}
const ef =r.avgW / r.avgHr;if(!buckets.has(key))buckets.set(key,{key,label,sum:0,sumW:0,sumHr:0,count:0});const b =buckets.get(key);b.sum +=ef;b.sumW +=r.avgW;b.sumHr +=r.avgHr;b.count +=1;}
const unitKr =efUnit ==="day"?"일별":efUnit ==="week"?"주간 평균":"월간 평균";const pts =Array.from(buckets.values())
.sort((a,b)=>a.key.localeCompare(b.key))
.map((b)=>({key:b.key,label:b.label,val:b.sum / b.count,avgW:Math.round(b.sumW / b.count),avgHr:Math.round(b.sumHr / b.count),count:b.count,}));const vals =pts.map((p)=>p.val);const latest =vals[vals.length -1];const avg =vals.reduce((s,v)=>s +v,0)/ vals.length;const best =Math.max(...vals);const prev =vals.length >=2?vals[vals.length -2]:null;const diff =prev !==null?latest -prev:null;subEl.textContent =`${unitKr} · ${valid.length}건 집계`;statsEl.innerHTML =`<div class="metric-tile"><div class="k">최근</div><div class="v">${latest.toFixed(2)}<span>W/bpm</span></div></div><div class="metric-tile"><div class="k">평균</div><div class="v">${avg.toFixed(2)}<span>W/bpm</span></div></div><div class="metric-tile"><div class="k">최고</div><div class="v">${best.toFixed(2)}<span>W/bpm</span></div></div><div class="metric-tile"><div class="k">직전 대비</div><div class="v">${diff === null ? "-" : (diff >= 0 ? "+" : "") + diff.toFixed(2)}<span>${diff === null ? "" : "W/bpm"}</span></div></div>`;const H =170,padX =24,padT =24,padB =26;const W =Math.max(300,padX *2 +Math.max(0,pts.length -1)*48);const iw =W -padX *2,ih =H -padT -padB;const vMin =Math.min(...vals);const vMax =Math.max(...vals);const span =Math.max(0.15,vMax -vMin);const yMin =Math.max(0,vMin -span *0.25);const yMax =vMax +span *0.25;const xAt =(i)=>pts.length ===1?padX +iw / 2:padL_ef +(i /(pts.length -1))*iw;const padL_ef =padX;const yAt =(v)=>padT +(1 -(v -yMin)/ Math.max(0.01,yMax -yMin))*ih;let svg ="";let yAxisSvg ="";for(let g =0;g <=2;g++){const gv =yMin +((yMax -yMin)*g)/ 2;const gy =yAt(gv).toFixed(1);svg +=`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="var(--line)" stroke-width="1"/>`;yAxisSvg +=`<text x="34" y="${(parseFloat(gy) + 3.5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="var(--quiet)">${gv.toFixed(2)}</text>`;}
if(pts.length >=2){const lineD =pts.map((p,i)=>`${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(p.val).toFixed(1)}`).join(" ");const areaD =`${lineD} L${xAt(pts.length - 1).toFixed(1)},${(padT + ih).toFixed(1)} L${xAt(0).toFixed(1)},${(padT + ih).toFixed(1)} Z`;svg +=`<path d="${areaD}" fill="var(--green)" fill-opacity="0.14"/>`;svg +=`<path d="${lineD}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;}
pts.forEach((p,i)=>{const cx =xAt(i).toFixed(1);const cy =yAt(p.val).toFixed(1);svg +=`<circle cx="${cx}" cy="${cy}" r="4" fill="var(--green)" stroke="var(--card)" stroke-width="1.5"/>`;svg +=`<text x="${cx}" y="${(parseFloat(cy) - 8).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)">${p.val.toFixed(2)}</text>`;svg +=`<text x="${cx}" y="${H - 7}" text-anchor="middle" font-size="11" fill="var(--quiet)">${escapeHtml(p.label)}</text>`;});const yCol =`<svg style="width:38px;flex-shrink:0;height:${H}px;display:block" viewBox="0 0 38 ${H}" aria-hidden="true">${yAxisSvg}</svg>`;const showChartDrag =pts.length >6;el.innerHTML =`<div style="display:flex;align-items:flex-start"> ${yCol} <div class="ef-chart-scroll _c5"><svg class="chart-svg" style="width:${W}px;max-width:none;height:${H}px;display:block" viewBox="0 0 ${W} ${H}" aria-label="심박 대비 파워 그래프">${svg}</svg></div></div> ${showChartDrag ?`<input type="range" class="ef-chart-drag" min="0" max="100" value="100" aria-label="심박 대비 파워 그래프 가로 이동" style="width:100%;margin-top:4px;accent-color:var(--green);cursor:pointer">`: ""}`;const cSc =el.querySelector(".ef-chart-scroll");const cBar =el.querySelector(".ef-chart-drag");if(cSc){cSc.scrollLeft =cSc.scrollWidth;if(cBar){const syncC =()=>{const max =Math.max(1,cSc.scrollWidth -cSc.clientWidth);cBar.value =String(Math.round((cSc.scrollLeft / max)*100));};cBar.addEventListener("input",()=>{const max =Math.max(0,cSc.scrollWidth -cSc.clientWidth);cSc.scrollLeft =(Number(cBar.value)/ 100)*max;});cSc.addEventListener("scroll",syncC,{passive:true});}
}
}
function renderPowerChart(rides){const el =$("#powerChart");const src =loadRides().length?loadRides():rides;const validSrc =src.filter((r)=>r.date &&(r.avgW >0 ||r.avgHr >0));let pts =[];if(pwrUnit ==="day"){pts =validSrc.slice().sort((a,b)=>a.date.localeCompare(b.date)).map((r)=>({label:r.date.slice(5),date:r.date,avgW:r.avgW ||0,avgHr:r.avgHr ||0}));}else{const bMap =new Map();for(const r of validSrc){const k =pwrUnit ==="week"?getWeekKey(r.date):r.date.slice(0,7);if(!k)continue;const label =pwrUnit ==="week"?k:k.slice(2);if(!bMap.has(k))bMap.set(k,{label,date:r.date,wSum:0,wCnt:0,hSum:0,hCnt:0});const b =bMap.get(k);if(r.date <b.date)b.date =r.date;if(r.avgW >0){b.wSum +=r.avgW;b.wCnt +=1;}if(r.avgHr >0){b.hSum +=r.avgHr;b.hCnt +=1;}}pts =Array.from(bMap.values()).sort((a,b)=>a.date.localeCompare(b.date)).map((b)=>({label:b.label,date:b.date,avgW:b.wCnt?b.wSum / b.wCnt:0,avgHr:b.hCnt?b.hSum / b.hCnt:0}));}
if(pts.length <2){el.innerHTML =`<div class="empty">파워·심박 데이터가 있는 기록이 2건 이상이면 추이선이 보여요.</div>`;return;}
const H =164,padX =24,padT =22,padB =26;const W =Math.max(320,padX *2 +(pts.length -1)*44);const iw =W -padX *2,ih =H -padT -padB;const xAt =(i)=>padX +(i /(pts.length -1))*iw;const wVals =pts.map((p)=>p.avgW).filter((v)=>v >0);const hVals =pts.map((p)=>p.avgHr).filter((v)=>v >0);let out ="";let yAxisSvg ="";if(wVals.length >=2){const wMin =Math.floor((Math.min(...wVals)-15)/ 10)*10;const wMax =Math.ceil((Math.max(...wVals)+15)/ 10)*10;const yW =(v)=>padT +(1 -(v -wMin)/ Math.max(1,wMax -wMin))*ih;for(let g =0;g <=3;g++){const gv =Math.round(wMin +((wMax -wMin)*g)/ 3);const gy =yW(gv).toFixed(1);out +=`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 2"/>`;yAxisSvg +=`<text x="38" y="${(parseFloat(gy) + 3.5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="var(--accent)">${gv}W</text>`;}
const valid =pts.map((p,i)=>p.avgW >0?{x:xAt(i),y:yW(p.avgW),v:Math.round(p.avgW)}:null).filter(Boolean);const d =valid.map((p,i)=>`${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");out +=`<path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;out +=valid.map((p)=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="var(--accent)"/><text x="${p.x.toFixed(1)}" y="${(p.y - 7).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="var(--accent)">${p.v}</text>`).join("");}
if(hVals.length >=2){const hMin =Math.min(...hVals)-8,hMax =Math.max(...hVals)+8;const yH =(v)=>padT +(1 -(v -hMin)/ Math.max(1,hMax -hMin))*ih;const valid =pts.map((p,i)=>p.avgHr >0?{x:xAt(i),y:yH(p.avgHr),v:Math.round(p.avgHr)}:null).filter(Boolean);const d =valid.map((p,i)=>`${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");out +=`<path d="${d}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round"/>`;out +=valid.map((p)=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="var(--blue)"/>`).join("");}
pts.forEach((p,i)=>{if(pts.length <=10 ||i ===0 ||i ===pts.length -1 ||i % 2 ===0){out +=`<text x="${xAt(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--quiet)">${escapeHtml(p.label)}</text>`;}
});const yCol =yAxisSvg?`<svg style="width:42px;flex-shrink:0;height:${H}px;display:block" viewBox="0 0 42 ${H}" aria-hidden="true">${yAxisSvg}</svg>`:"";el.innerHTML =`<div style="display:flex;align-items:flex-start">${yCol}<div class="chart-scroll _c5"><svg class="chart-svg" style="width:${W}px;max-width:none;height:${H}px;display:block" viewBox="0 0 ${W} ${H}" aria-label="파워 심박 추이">${out}</svg></div></div>${pts.length > 7 ?`<input type="range" min="0" max="100" value="100" aria-label="파워 심박 추이 가로 이동" class="chart-drag _c3">` : ""}`;const sc =el.querySelector(".chart-scroll");const rng =el.querySelector(".chart-drag");if(sc){sc.scrollLeft =sc.scrollWidth;if(rng){const syncToBar =()=>{const maxS =Math.max(1,sc.scrollWidth -sc.clientWidth);rng.value =String(Math.round((sc.scrollLeft / maxS)*100));};rng.addEventListener("input",()=>{const maxS =Math.max(0,sc.scrollWidth -sc.clientWidth);sc.scrollLeft =(parseFloat(rng.value)/ 100)*maxS;});sc.addEventListener("scroll",syncToBar,{passive:true});}
}
}
function renderTypes(rides){const el =$("#typeBars");if(!rides.length){el.innerHTML =`<div class="empty">기록이 없어요.</div>`;return;}
const total =rides.reduce((s,r)=>s +(r.distKm ||0),0)||1;const map ={};for(const r of rides){const _tk=effType(r);map[_tk]=(map[_tk]||0)+(r.distKm ||0);}const items =Object.entries(map).sort((a,b)=>b[1]-a[1]);el.innerHTML =items.map(([k,v])=>{const pct =Math.round((v / total)*100);return `<div class="bar-row"><div style="font-weight:600">${typeLabel(k)}</div><div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${typeColor(k)}"></div></div><div class="bar-val">${k ==="swim" ?fmtNum(v, 1):fmtNum(v, 0)}km · ${pct}%</div></div>`;}).join("");}
function fmtRunTime(min){const t =Math.max(0,Math.round(min *60));const h =Math.floor(t / 3600),m =Math.floor((t % 3600)/ 60),s =t % 60;return h >0?`${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`:`${m}:${String(s).padStart(2,"0")}`;}
function renderRunPace(rides){
const el =$("#runPaceBody");if(!el)return;const sub =$("#runPaceSub");
const isRun =(r)=>r &&(r.type ==="run" || /run/i.test(String(r.stravaType ||"")));
const runs =(rides ||[]).filter((r)=>isRun(r) &&(r.distKm ||0) >0 &&(r.movingMin ||0) >0);
if(!runs.length){if(sub)sub.textContent ="러닝 기록 없음";el.innerHTML =`<div class="empty" style="padding:16px 10px;font-size:13px;line-height:1.5">아직 스트라바 러닝 기록이 없어요. 러닝 기록을 불러오면 페이스·예상 기록·페이스 존이 자동 계산돼요.</div>`;return;}
const totalDist =runs.reduce((s,r)=>s +(r.distKm ||0),0);const totalMin =runs.reduce((s,r)=>s +(r.movingMin ||0),0);const avgPace =totalDist >0 ?(totalMin *60)/ totalDist :0;
const px =runs.map((r)=>({r,sec:(r.movingMin *60)/ r.distKm}));const best =px.reduce((m,x)=>x.sec <m.sec ?x:m,px[0]);
const hrRuns =runs.filter((r)=>(r.avgHr ||0) >0);const avgHr =hrRuns.length ?Math.round(hrRuns.reduce((s,r)=>s +r.avgHr,0)/ hrRuns.length):0;
if(sub)sub.textContent =`${runs.length}건 · 실시간 계산`;
const tiles =`<div class="metric-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:6px"><div class="metric-tile"><div class="k">총 거리</div><div class="v">${fmtNum(totalDist,1)}<span>km</span></div></div><div class="metric-tile"><div class="k">러닝 횟수</div><div class="v">${runs.length}<span>회</span></div></div><div class="metric-tile"><div class="k">평균 페이스</div><div class="v">${fmtPacePer(avgPace)}<span>/km</span></div></div><div class="metric-tile"><div class="k">최고 페이스</div><div class="v">${fmtPacePer(best.sec)}<span>/km</span></div></div></div>${avgHr >0 ?`<div style="font-size:12.5px;color:var(--quiet);margin-top:5px">평균 심박 <strong style="color:var(--text)">${avgHr}bpm</strong> (심박 있는 러닝 ${hrRuns.length}건 기준)</div>`:""}`;
const ge3 =px.filter((x)=>x.r.distKm >=3);
const base =ge3.length ?ge3.reduce((m,x)=>x.sec <m.sec ?x:m,ge3[0]) :px.slice().sort((a,b)=>(b.r.distKm -a.r.distKm) ||String(b.r.date ||"").localeCompare(String(a.r.date ||"")))[0];
const t1 =base.r.movingMin;const d1 =base.r.distKm;
const targets =[["5K",5],["10K",10],["하프",21.0975],["풀",42.195]];
const preds =targets.map(([label,d])=>{const t =t1 *Math.pow(d / d1,1.06);return{label,d,t,pace:(t *60)/ d};});
const predHtml =`<div class="metric-grid" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:8px">${preds.map((p)=>`<div class="metric-tile"><div class="k">${p.label} 예상</div><div class="v">${fmtRunTime(p.t)}</div><div style="font-size:12px;color:var(--quiet);margin-top:1px">${fmtPacePer(p.pace)}/km</div></div>`).join("")}</div>`;
const thr =preds[1].pace;
const zones =[["Z1","회복 / 이지",1.25,1.40,"var(--quiet)"],["Z2","마라톤",1.12,1.22,"var(--blue)"],["Z3","역치 / 템포",1.00,1.06,"var(--green)"],["Z4","인터벌",0.92,0.97,"var(--amber)"],["Z5","스피드",0.82,0.90,"var(--accent)"]];
const recent =runs.slice().sort((a,b)=>String(b.date ||"").localeCompare(String(a.date ||""))).slice(0,5);
const recentHtml =recent.map((r)=>{const pace =(r.movingMin *60)/ r.distKm;const dt =String(r.date ||"").slice(5).replace("-","/");const hr =Number(r.avgHr)||0;return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 3px;border-bottom:1px solid var(--line)"><div style="min-width:0;flex:1"><div style="font-size:13px;font-weight:800;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(r.name || "러닝")}</div><div style="font-size:12px;color:var(--quiet);margin-top:1px">${escapeHtml(dt || "-")} · ${fmtNum(r.distKm,2)} km</div></div><div style="text-align:right;flex-shrink:0"><div style="font-size:13px;font-weight:800;color:var(--text)">${fmtPacePer(pace)}/km</div><div style="font-size:12px;color:var(--quiet);margin-top:1px">심박 ${hr >0 ?`${Math.round(hr)} bpm`:"-"}</div></div></div>`;}).join("");
el.innerHTML =`${tiles}<div class="_c6" style="margin-top:10px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><span style="font-size:14px;font-weight:800;color:var(--text)">예상 기록 (Riegel)</span><span style="font-size:12px;color:var(--quiet)">T₂ = T₁ × (D₂/D₁)^1.06</span></div>${predHtml}<div class="note" style="margin-top:5px">기준 기록: ${escapeHtml(String(base.r.date ||"").slice(5) || "-")} · ${fmtNum(d1,2)}km · ${fmtPacePer(base.sec)}/km${ge3.length ?" (3km 이상 중 최고 페이스)" :" (3km 이상 기록 없음 → 최장 기록 기준)"}</div></div><div class="_c6"><div style="font-size:14px;font-weight:800;color:var(--text);margin-bottom:4px">페이스 존 가이드 <span style="font-size:12px;font-weight:500;color:var(--quiet)">역치 근사 ${fmtPacePer(thr)}/km (10K 예상 기준)</span></div>${zones.map(([z,nm,lo,hi,col])=>`<div style="display:flex;align-items:center;gap:8px;padding:4px 2px;border-bottom:1px solid var(--line)"><span style="width:24px;flex-shrink:0;font-size:12.5px;font-weight:800;color:${col}">${z}</span><span style="flex:1;font-size:13px;font-weight:800;color:var(--text)">${nm}</span><span style="font-size:12.5px;font-weight:800;color:${col};white-space:nowrap">${fmtPacePer(thr *lo)}~${fmtPacePer(thr *hi)}/km</span></div>`).join("")}</div><div class="_c6"><div style="font-size:14px;font-weight:800;color:var(--text);margin-bottom:4px">최근 러닝 ${recent.length}건</div>${recentHtml}</div>`;
}
function renderRideList(rides){const _rIsRide =["road","indoor","other"].includes(activeFilter);const _rTitle =_rIsRide ?"라이딩 기록":activeFilter ==="run" ?"러닝 기록":activeFilter ==="swim" ?"수영 기록":"전체 활동 기록";if($("#ridesTitle"))$("#ridesTitle").textContent =_rTitle;$$("#rideTypeChips .chip").forEach((x)=>{const _k =x.dataset.rfilter;const _on =_k ==="all" ?!["road","indoor","other","run","swim"].includes(activeFilter) :(_k ==="road" ?_rIsRide :_k ===activeFilter);x.classList.toggle("active", _on);});const q =($("#searchInput").value ||"").trim().toLowerCase();const list =q?rides.filter((r)=>(r.name ||"").toLowerCase().includes(q)||typeLabel(r.type).toLowerCase().includes(q)):rides;$("#ridesCount").textContent =`${list.length}건`;const el =$("#rideList");if(!list.length){el.innerHTML =`<div class="empty">조건에 맞는 기록이 없어요.<br>불러오기 탭에서 CSV나 GPX 파일을 올려 보세요.</div>`;return;}
el.innerHTML =list.map((r)=>{const _isSwim =r.type ==="swim";const _isRun =isRunAny(r);const _distTxt =_isSwim &&r.distKm <10 ?`${fmtNum(r.distKm *1000)} m`:`${fmtNum(r.distKm, 1)} km`;const _paceTxt =(_isSwim ||_isRun) &&r.distKm >0 &&r.movingMin >0 ?(_isSwim ?`100m ${fmtPacePer((r.movingMin *60)/(r.distKm *10))}`:`페이스 ${fmtPacePer((r.movingMin *60)/ r.distKm)}/km`):"";const _subTxt =_paceTxt ?_paceTxt:`+${fmtNum(r.elevM)} m`;const _tcol =typeColor(r.type);return `<button class="ride-row" type="button" data-id="${escapeAttr(r.id)}"><div class="ride-left"><div class="ride-name">${escapeHtml(r.name || "이름 없는 라이딩")}</div><div class="ride-meta"><span>${escapeHtml(r.date || "")}</span><span style="color:${_tcol};font-weight:800">· ${typeLabel(r.type)}</span> ${r.avgW > 0 ?`<span>· ${Math.round(r.avgW)}W</span>` : ""}
${r.avgHr > 0 ? `<span>· ${Math.round(r.avgHr)}bpm</span>`: ""} </div></div><div class="ride-right"><div class="ride-dist">${_distTxt}</div><div class="ride-elev">${_subTxt}</div></div></button>`;}).join("");$$(".ride-row").forEach((btn)=>{btn.addEventListener("click",()=>openDetail(btn.dataset.id));});}
function renderInbodyCoach(){const out =$("#inbodyResult");if(!out)return;let ib ={};try{ib =JSON.parse(localStorage.getItem(KEYS.inbody)||"{}")||{};}catch{}
const w =parseFloat(localStorage.getItem(KEYS.weight))||66;const h =parseFloat(localStorage.getItem(KEYS.height))||175;const ftp =parseFloat(localStorage.getItem(KEYS.ftp))||240;const _vi =getVo2Info(loadRides());
const vo2 =_vi &&!_vi.empty &&Number(_vi.val)>0?Number(_vi.val):null;if($("#ibAge")&&!$("#ibAge").matches(":focus"))$("#ibAge").value =ib.age??"";if($("#ibSex")&&ib.sex)$("#ibSex").value =ib.sex;if($("#ibSmm")&&!$("#ibSmm").matches(":focus"))$("#ibSmm").value =ib.smm??"";if($("#ibPbf")&&!$("#ibPbf").matches(":focus"))$("#ibPbf").value =ib.pbf??"";if($("#ibVf")&&!$("#ibVf").matches(":focus"))$("#ibVf").value =ib.vf??"";const savedAge =Number(localStorage.getItem(KEYS.age)||0);const effAge =Number(ib.age)>=15?Number(ib.age):(savedAge >=15?savedAge:NaN);if($("#ibAge")&&!$("#ibAge").matches(":focus"))$("#ibAge").value =Number.isFinite(effAge)?effAge:"";if($("#ibBmr")&&!$("#ibBmr").matches(":focus"))$("#ibBmr").value =ib.bmr??"";if($("#ibBmi")&&!$("#ibBmi").matches(":focus"))$("#ibBmi").value =ib.bmi??"";if($("#ibScore")&&!$("#ibScore").matches(":focus"))$("#ibScore").value =ib.score??"";const age =effAge;const sex =ib.sex ==="F"?"F":"M";const smm =Number(ib.smm);const pbf =Number(ib.pbf);const vf =Number(ib.vf);if(!Number.isFinite(age)||age <15 ||!Number.isFinite(pbf)||pbf <=0){out.innerHTML =`<div style="padding:11px 12px;border-radius:10px;border:1px solid var(--line);font-size:13px;line-height:1.5;color:var(--quiet)"><strong>만 나이</strong>와 <strong>체지방률(%)</strong>을 먼저 넣고 저장하시면, 체중(${w}kg)·FTP(${Math.round(ftp)}W)${vo2 ?`·VO₂max(${vo2})`: ""}까지 묶어 <strong>건강 지수 · 추정 신체나이 · 맞춤 식단/운동</strong>을 바로 계산해 드려요. </div>`;return;}
const estBmr =Number.isFinite(Number(ib.bmr))&&Number(ib.bmr)>800
?Math.round(Number(ib.bmr))
:Math.round(sex ==="M"?(10 *w +6.25 *h -5 *age +5):(10 *w +6.25 *h -5 *age -161));const smmRatio =Number.isFinite(smm)&&smm >0?(smm / w)*100:null;const pbfIdeal =sex ==="M"?13:21;const smmIdeal =sex ==="M"?45:37;const isScoreEst =!(Number.isFinite(Number(ib.score))&&Number(ib.score)>=30);let healthScore =!isScoreEst
?Math.round(Number(ib.score))
:Math.round(Math.max(40,Math.min(99,82
-Math.max(0,Math.abs(pbf -pbfIdeal)*1.4)
+(smmRatio !==null?Math.max(-10,Math.min(12,(smmRatio -smmIdeal)*1.2)):0)
-(Number.isFinite(vf)&&vf >5?(vf -5)*1.8:0)
+(vo2 &&vo2 >=50?Math.min(8,(vo2 -50)*0.35):0)
)));if($("#ibScore")&&isScoreEst)$("#ibScore").placeholder =`자동 추정 ${healthScore}점`;let bioDelta =0;bioDelta +=(pbf -(sex ==="M"?15:23))*0.45;if(smmRatio !==null)bioDelta -=(smmRatio -(sex ==="M"?44:36))*0.35;if(Number.isFinite(vf)&&vf >0)bioDelta +=(vf -6)*0.7;if(vo2 &&vo2 >=40)bioDelta -=Math.min(10,(vo2 -42)*0.28);if(ftp / w >=4.0)bioDelta -=Math.min(4,(ftp / w -3.5)*1.5);const bioAge =Math.max(18,Math.min(85,Math.round(age +bioDelta)));const ageDiff =bioAge -age;const ageLabel =ageDiff <0?`실제보다 ${Math.abs(ageDiff)}세 젊음`:(ageDiff ===0?"실제 나이와 동일":`실제보다 ${ageDiff}세 높음`);const now =Date.now();const last30 =loadRides().filter((r)=>{const t =Date.parse(r.date);return Number.isFinite(t)&&(now -t)<=30 *86400000;});const avgRideKcal =Math.round(last30.reduce((s,r)=>s +(r.avgW >0?(r.avgW *r.movingMin *60)/ 1000:(r.movingMin / 60)*450),0)/ 30);const mode =pbf >(sex ==="M"?16:24)?"cut":(smmRatio !==null &&smmRatio <(sex ==="M"?42:34)?"build":"maintain");const modeLabel =mode ==="cut"?"체지방 감량·유지":(mode ==="build"?"근력·제지방 보강":"퍼포먼스 유지");const tdee =Math.round(estBmr *1.35 +avgRideKcal);const targetKcal =Math.max(estBmr +150,tdee +(mode ==="cut"?-300:mode ==="build"?150:0));const protG =Math.round(w *(mode ==="cut"?2.0:mode ==="build"?1.9:1.7));const fatG =Math.round((targetKcal *0.25)/ 9);const carbG =Math.max(120,Math.round((targetKcal -protG *4 -fatG *9)/ 4));const dietTips =[];if(mode ==="cut"){dietTips.push(`<strong>아침·저녁</strong> 단백질 ${Math.round(protG / 3)}g 이상(계란·닭가슴살·그릭요거트) + 채소로 포만감 유지`);dietTips.push(`<strong>라이딩 전·후</strong> 탄수화물 ${Math.round(carbG * 0.4)}g을 운동 전후에 집중 배치해 근손실 방지`);}else if(mode ==="build"){dietTips.push(`<strong>운동 직후 1시간 내</strong> 단백질 25~35g + 빠른 탄수(바나나·우유·밥) 조합으로 회복 가속`);dietTips.push(`<strong>수면 전</strong> 카제인/두부/그릭요거트로 야간 근합성 보조`);}else{dietTips.push(`<strong>평일 기본</strong> 탄수 ${carbG}g · 단백질 ${protG}g · 지방 ${fatG}g 균형 유지`);dietTips.push(`<strong>고강도·장거리 날</strong> 시간당 탄수 60~80g 보급으로 글리코겐 고갈 예방`);}
if(Number.isFinite(vf)&&vf >=8){dietTips.push(`<strong>내장지방 관리</strong> 액상과당·야식·정제 탄수화물(흰빵·면)을 주 5회 이상 줄여 주세요`);}
const exTips =[];if(mode ==="cut" ||(Number.isFinite(vf)&&vf >=8)){exTips.push(`<strong>유산소 (주 3~4회)</strong> FATMAX·Z2 강도로 60~90분 지속 라이딩/러닝 (지방 연소 효율 극대화)`);}else{exTips.push(`<strong>유산소 (주 2~3회)</strong> Z2 베이스 유지 + 주 1회 Sweet Spot(88~94% FTP) 2×15~20분`);}
if(smmRatio !==null &&smmRatio <(sex ==="M"?45:37)){exTips.push(`<strong>하체·코어 웨이트 (주 2회)</strong> 불가리안 스플릿 스쿼트 · 루마니안 데드리프트 · 플랭크 (3세트 × 8~12회)`);}else{exTips.push(`<strong>근력 유지 (주 1~2회)</strong> 싱글레그 스쿼트 · 힙 쓰러스트 · 코어 안정화로 페달링 효율 보강`);}
exTips.push(`<strong>회복·가동성</strong> 주 1회 완전 휴식 + 고관절·햄스트링 스트레칭 10분 (신체나이·부상 예방 핵심)`);const autoBmi =(h >100 &&w >0)?w / Math.pow(h / 100,2):null;const bmiVal =Number.isFinite(Number(ib.bmi))&&Number(ib.bmi)>=10?Number(ib.bmi):autoBmi;const bmiTag =bmiVal ===null?"-":bmiVal <18.5?"저체중":bmiVal <23?"정상":bmiVal <25?"과체중":"비만";out.innerHTML =`<div class="metric-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><div class="metric-tile"><div class="k">건강 지수 (${ib.score ? "입력" : "추정"})</div><div class="v" style="color:var(--green)">${healthScore}<span>/ 100</span></div></div><div class="metric-tile"><div class="k">추정 신체나이</div><div class="v" style="color:${ageDiff <= 0 ? "var(--green)" : "var(--accent)"}">${bioAge}세<span>${ageLabel}</span></div></div><div class="metric-tile"><div class="k">BMI (${ib.bmi ? "입력" : "자동"})</div><div class="v">${bmiVal !== null ? bmiVal.toFixed(1) : "-"}<span>${bmiTag}</span></div></div><div class="metric-tile"><div class="k">기초대사량 · 추정 TDEE</div><div class="v">${fmtNum(estBmr)}<span>/ ${fmtNum(tdee)} kcal</span></div></div><div class="metric-tile" style="grid-column:1 / -1"><div class="k">골격근 비율 · 목표 전략</div><div class="v">${smmRatio !== null ?`${smmRatio.toFixed(1)}%`: "-"}<span>${modeLabel}</span></div></div></div><div class="_c6"><div class="_c7"><span class="_c1">🥗 하루 맞춤 식단 목표</span><span style="font-size:14px;font-weight:800;color:var(--accent)">${fmtNum(targetKcal)} kcal</span></div><div style="font-size:13px;font-weight:700;color:var(--text);margin-bottom:8px"> 탄수화물 ${carbG}g · 단백질 ${protG}g · 지방 ${fatG}g <span style="color:var(--quiet);font-weight:500">(최근 30일 라이딩 일평균 ${avgRideKcal}kcal 반영)</span></div><ul class="_c8"> ${dietTips.map((t) =>`<li style="margin-bottom:4px">${t}</li>`).join("")} </ul></div><div class="_c6"><div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:6px">🏋️ 신체나이 개선 운동 추천</div><ul class="_c8"> ${exTips.map((t) =>`<li style="margin-bottom:4px">${t}</li>`).join("")} </ul></div>`;}
function renderTrainingPlan(){const listEl =$("#planWeekList");const focusEl =$("#planFocusBox");if(!listEl ||!focusEl)return;const sport =localStorage.getItem("sa:plan_sport")||"cycle";$$("#planSportSeg .seg-btn").forEach((b)=>b.classList.toggle("active",b.dataset.psport ===sport));const _modeSeg =$("#planModeSeg");if(_modeSeg)_modeSeg.style.display =sport ==="cycle"?"":"none";if(sport !=="cycle"){renderSportTrainingPlan(sport,listEl,focusEl);return;}const mode =localStorage.getItem("sa:plan_mode")||"balanced";$$("#planModeSeg .seg-btn").forEach((b)=>b.classList.toggle("active",b.dataset.pmode ===mode));const ftp =parseFloat(localStorage.getItem(KEYS.ftp))||240;const lthrR =parseFloat(localStorage.getItem(KEYS.lthr));const lthr =Number.isFinite(lthrR)&&lthrR >=100?Math.round(lthrR):163;const allRidesForPlan =loadRides();const met =getLiveMetabolism(allRidesForPlan);const lg =getLiveLoadGuide(allRidesForPlan);const pdcLive =getLivePdcSummary(allRidesForPlan);const fatmaxW =met.fatmaxW;const lt1W =met.lt1W;const lt2W =met.lt2W;const targetLoadBase =lg.targetLoad >50?Math.round(lg.targetLoad):280;const vo2Info =getVo2Info(allRidesForPlan.length?allRidesForPlan:null);const vo2Tag =vo2Info &&!vo2Info.empty &&Number(vo2Info.val)>0?` · VO₂max ${vo2Info.val}`:"";let weakNote ="";{const checkKeys =[["5s","5초 스프린트"],["15s","15초 어택"],["30s","30초 펀치"],["1m","1분 무산소"],["5m","5분 VO₂max"],["20m","20분 FTP"],["60m","60분 지구력"]];let bestGap =0,bestLbl ="";for(const [k,lbl] of checkKeys){const pt =pdcLive.pts.find((x)=>x.key ===k);if(!pt)continue;const a =pt.valW,p =pt.potW;if(a >0 &&p >a){const pct =(p -a)/ p;if(pct >bestGap){bestGap =pct;bestLbl =`${lbl} (+${Math.round(p - a)}W 여유)`;}}}if(bestLbl)weakNote =`잠재 대비 보강 추천: <strong>${bestLbl}</strong>`;}
const rW =(pct)=>Math.round(ftp *pct);const plans ={balanced:{name:"균형 (올라운드)",loadScale:1.0,focus:`FTP ${Math.round(ftp)}W · FATMAX ${fatmaxW}W · LT2 ${lt2W}W 균형 배분`,days:[
{d:"월",title:"완전 휴식 / 스트레칭",zone:"회복",color:"var(--quiet)",detail:"하체 가동성 15분 · 수면 보강",min:0,load:0},{d:"화",title:"VO₂max 인터벌",zone:"Z5",color:"var(--accent)",detail:`워밍업 15분 + 4분×4회 (${rW(1.06)}~${rW(1.16)}W, 휴식 4분)`,min:65,load:68},{d:"수",title:"FATMAX 유산소",zone:"Z2",color:"var(--blue)",detail:`${fatmaxW - 10}~${fatmaxW + 10}W 지속 · 심박 ${Math.round(lthr * 0.78)}~${Math.round(lthr * 0.85)}bpm`,min:75,load:52},{d:"목",title:"Sweet Spot / LT2 지속",zone:"Z3~Z4",color:"var(--amber)",detail:`2×18분 (${lt2W - 15}~${lt2W}W, 휴식 6분)`,min:70,load:64},{d:"금",title:"가벼운 리커버리",zone:"Z1",color:"var(--quiet)",detail:`${rW(0.45)}~${rW(0.55)}W · 높은 케이던스 90+rpm`,min:40,load:18},{d:"토",title:"장거리 지구력 + 템포",zone:"Z2~Z3",color:"var(--green)",detail:`${fatmaxW}~${lt1W}W 베이스 · 업힐만 ${lt2W}W 이내`,min:135,load:105},{d:"일",title:"가벼운 그룹·회복",zone:"Z1~Z2",color:"var(--blue)",detail:`${rW(0.50)}~${rW(0.68)}W · 피로 누적 금지`,min:60,load:35},],},climb:{name:"업힐 · FTP 특화",loadScale:1.05,focus:`장거리 업힐 지속력 + LT2(${lt2W}W) ~ FTP(${Math.round(ftp)}W) 끌어올리기`,days:[
{d:"월",title:"휴식 & 코어 안정화",zone:"회복",color:"var(--quiet)",detail:"플랭크 · 힙 브리지 · 햄스트링 스트레칭 20분",min:0,load:0},{d:"화",title:"언더-오버 역치",zone:"Z4",color:"var(--amber)",detail:`3×12분 (${rW(0.92)}W 2분 ↔ ${rW(1.04)}W 1분 반복)`,min:70,load:74},{d:"수",title:"저강도 베이스",zone:"Z2",color:"var(--blue)",detail:`${fatmaxW - 15}~${fatmaxW + 5}W · 케이던스 85~90rpm`,min:65,load:45},{d:"목",title:"힐클라임 VO₂max",zone:"Z5",color:"var(--accent)",detail:`실내/실외 3분×5회 (${rW(1.08)}~${rW(1.18)}W, 휴식 3분)`,min:65,load:70},{d:"금",title:"완전 휴식",zone:"휴식",color:"var(--quiet)",detail:"토요일 실전 업힐 전 글리코겐 충전",min:0,load:0},{d:"토",title:"실전 업힐 롱 라이드",zone:"Z3~Z4",color:"var(--green)",detail:`고도 중심 · 주요 업힐 ${lt1W}~${lt2W}W 일정 페이스`,min:150,load:120},{d:"일",title:"액티브 리커버리",zone:"Z1",color:"var(--quiet)",detail:`${rW(0.45)}~${rW(0.55)}W 평지 회복 45분`,min:45,load:20},],},fatmax:{name:"FATMAX · 지방연소",loadScale:0.9,focus:`지방 연소 최대 구간(${fatmaxW}W ±10W) 볼륨 극대화`,days:[
{d:"월",title:"휴식 / 가벼운 걷기",zone:"회복",color:"var(--quiet)",detail:"걷기 30분 + 폼롤러",min:0,load:0},{d:"화",title:"FATMAX 지속 라이딩",zone:"Z2",color:"var(--green)",detail:`${fatmaxW - 10}~${fatmaxW + 10}W 고정 · 공복 아닌 소량 탄수 보급`,min:90,load:62},{d:"수",title:"하체 근력 + 짧은 Z2",zone:"Z2",color:"var(--blue)",detail:`웨이트 30분 + 쿨다운 라이딩 (${rW(0.60)}W)`,min:45,load:30},{d:"목",title:"FATMAX + 템포 블록",zone:"Z2~Z3",color:"var(--green)",detail:`Z2 50분 + LT1(${lt1W}W) 2×12분`,min:80,load:60},{d:"금",title:"리커버리 스핀",zone:"Z1",color:"var(--quiet)",detail:`${rW(0.45)}~${rW(0.55)}W 가볍게 돌리기`,min:40,load:18},{d:"토",title:"롱 FATMAX 베이스",zone:"Z2",color:"var(--blue)",detail:`${fatmaxW - 15}~${fatmaxW + 5}W · 시간당 탄수 40~50g 보급`,min:150,load:100},{d:"일",title:"회복 산책 / 휴식",zone:"휴식",color:"var(--quiet)",detail:"단백질 중심 식사 · 수분 보충",min:0,load:0},],},taper:{name:"대회 피킹 (테이퍼)",loadScale:0.65,focus:`볼륨 35~45% 축소 · 강도 터치 유지로 최상 컨디션 확보`,days:[
{d:"월",title:"완전 휴식",zone:"휴식",color:"var(--quiet)",detail:"충분한 수면 · 컨디션 체크",min:0,load:0},{d:"화",title:"레이스 페이스 오프너",zone:"Z4~Z5",color:"var(--accent)",detail:`Z2 25분 + ${rW(1.0)}W 4분×2 + 15초 스퍼트×3`,min:50,load:42},{d:"수",title:"가벼운 Z2 유지",zone:"Z2",color:"var(--blue)",detail:`${rW(0.60)}~${rW(0.68)}W 피로 없이 돌리기`,min:45,load:26},{d:"목",title:"짧은 역치 터치",zone:"Z4",color:"var(--amber)",detail:`${lt2W}~${Math.round(ftp)}W 3분×3회 (충분한 휴식)`,min:45,load:34},{d:"금",title:"휴식 / 장비 점검",zone:"휴식",color:"var(--quiet)",detail:"타이어·변속·체결 점검 · 탄수 로딩 시작",min:0,load:0},{d:"토",title:"전날 오프너(Activation)",zone:"Z1~Z5",color:"var(--green)",detail:`Z2 20분 + ${rW(1.05)}W 1분×2 + 10초 스프린트×2`,min:30,load:20},{d:"일",title:"🏁 대회 / 레이스 데이",zone:"레이스",color:"var(--accent)",detail:`초반 ${lt2W}W 과페이싱 금지 · 후반부 집중!`,min:0,load:0},],},};const p =plans[mode]||plans.balanced;let ibAgeFallback =0;try{const ibObj =JSON.parse(localStorage.getItem(KEYS.inbody)||"{}");ibAgeFallback =parseInt(ibObj.age,10)||0;}catch{}
const ageVal =(parseInt(localStorage.getItem(KEYS.age),10)||ibAgeFallback ||0);let ageProfile ={label:"나이 미입력",factor:1.0,tip:"불러오기 → 내 신체·FTP 설정에서 만 나이를 넣으면 회복 간격과 고강도 강도가 자동 조절돼요.",color:"var(--quiet)"};const adjDays =p.days.map((d)=>({...d}));if(ageVal >=55){ageProfile ={label:`${ageVal}세 · 시니어 맞춤`,factor:0.80,tip:"회복 72시간 확보 · 고강도 주 1회 · 워밍업 15~20분 & 관절·균형 보강 권장",color:"var(--green)"};if(mode !=="taper" &&adjDays[3]){adjDays[3]={...adjDays[3],title:"가벼운 Z2 유산소 + 가동성",zone:"Z2",color:"var(--blue)",detail:`${fatmaxW - 15}~${fatmaxW}W 지속 · 어깨·고관절 스트레칭 15분`,min:55,load:36};}
if(mode !=="taper" &&adjDays[4]){adjDays[4]={...adjDays[4],title:"완전 휴식 / 스트레칭",zone:"회복",color:"var(--quiet)",detail:"근육·관절 회복 우선 · 가벼운 걷기 20분",min:0,load:0};}
}else if(ageVal >=45){ageProfile ={label:`${ageVal}세 · 마스터즈 맞춤`,factor:0.90,tip:"회복 48~72시간 확보 · 고강도 주 1~2회 · 워밍업 15분+ & 하체·코어 근력 유지 권장",color:"var(--blue)"};if(mode !=="taper" &&adjDays[4]){adjDays[4]={...adjDays[4],title:"하체·코어 근력 + Z1 회복",zone:"근력·Z1",color:"var(--green)",detail:"스쿼트·런지·플랭크 25분 + 가벼운 스핀 20분 (근감소·관절 보호)",min:45,load:24};}
}else if(ageVal >=35){ageProfile ={label:`${ageVal}세 · 35+ 맞춤`,factor:0.97,tip:"고강도 세션 사이 최소 48시간 회복 · 수면·코어 보강 병행 권장",color:"var(--blue)"};}else if(ageVal >=12){ageProfile ={label:`${ageVal}세 · 일반 맞춤`,factor:1.0,tip:"회복력이 좋아 주 2회 고강도 소화 가능 · 피로 누적 시 수면 우선",color:"var(--accent)"};}
const rawSum =adjDays.reduce((s,x)=>s +x.load,0);const baseScale =mode ==="taper"?1:(rawSum >0?Math.max(0.7,Math.min(1.25,targetLoadBase / rawSum)):1);const scale =baseScale *ageProfile.factor;const totLoad =adjDays.reduce((s,x)=>s +Math.round(x.load *scale),0);const totMin =adjDays.reduce((s,x)=>s +(x.min >0?Math.max(20,Math.round(x.min *(mode ==="taper"?1:(ageVal >=55?0.85:ageVal >=45?0.95:1)))):0),0);$("#planSub").textContent =`주간 약 ${totLoad} Load · ${(totMin / 60).toFixed(1)}h`;focusEl.innerHTML =`<div style="padding:7px 10px;border-radius:9px;border:1px solid var(--line);font-size:12.5px;line-height:1.3;color:var(--text)"><strong>${p.name}</strong> · ${p.focus}${vo2Tag} <div style="margin-top:2px;font-size:12.5px;color:${ageProfile.color};font-weight:700">${ageProfile.label} · ${ageProfile.tip}</div> ${weakNote ?`<div style="margin-top:2px;color:var(--accent)">${weakNote}</div>`: ""} </div>`;listEl.innerHTML =adjDays.map((day)=>{const ld =Math.round(day.load *scale);const mins =day.min >0?Math.max(20,Math.round(day.min *(mode ==="taper"?1:(ageVal >=55?0.85:ageVal >=45?0.95:1)))):0;return `<div style="display:flex;align-items:flex-start;gap:8px;padding:5px 3px;border-bottom:1px solid var(--line)"><span style="width:20px;flex-shrink:0;font-size:13px;font-weight:800;color:var(--quiet);padding-top:1px">${day.d}</span><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:13px;font-weight:800;color:var(--text)">${day.title}</span><span style="font-size:12px;font-weight:800;padding:1px 6px;border-radius:999px;background:color-mix(in srgb,${day.color} 15%,transparent);color:${day.color};flex-shrink:0">${day.zone}</span></div><div style="font-size:12.5px;color:var(--quiet);margin-top:1px;line-height:1.25">${day.detail}</div> ${mins > 0 ?`<div style="font-size:12px;font-weight:700;color:var(--text);margin-top:1px">${mins}분 · 예상 ${ld}Load</div>`: ""} </div></div>`;}).join("");}

function renderSportTrainingPlan(sport,listEl,focusEl){
const all =loadRides();const nowMs =Date.now();
const inLast =(r,days)=>{const t =Date.parse(String(r.date ||"") +"T00:00:00");return Number.isFinite(t) &&(nowMs -t) <=days *86400000;};
const swims =all.filter((r)=>r.type ==="swim").sort((a,b)=>String(b.date ||"").localeCompare(String(a.date ||"")));
const runs =all.filter((r)=>isRunAny(r)).sort((a,b)=>String(b.date ||"").localeCompare(String(a.date ||"")));
const swRec =swims.filter((r)=>inLast(r,28));const swDist =swRec.reduce((s,r)=>s +(r.distKm ||0),0);const swMin =swRec.reduce((s,r)=>s +(r.movingMin ||0),0);const swPaceVal =swDist >0 &&swMin >0 ?(swMin *60)/(swDist *10):0;const swBase =swPaceVal >0 ?swPaceVal :120;
const runRec =runs.filter((r)=>inLast(r,28));const runDist =runRec.reduce((s,r)=>s +(r.distKm ||0),0);const runMin =runRec.reduce((s,r)=>s +(r.movingMin ||0),0);const runPaceVal =runDist >0 &&runMin >0 ?(runMin *60)/ runDist :330;
const swP =(off)=>fmtPacePer(swBase +off);const rnP =(off)=>fmtPacePer(runPaceVal +off);
const ftp =parseFloat(localStorage.getItem(KEYS.ftp))||240;const met =getLiveMetabolism(all);const fatmaxW =met &&met.fatmaxW ?met.fatmaxW :Math.round(ftp *0.68);const lt1W =met &&met.lt1W ?met.lt1W :Math.round(ftp *0.85);const lt2W =met &&met.lt2W ?met.lt2W :Math.round(ftp *0.95);const rW =(pct)=>Math.round(ftp *pct);
const swStats =swRec.length ?`최근 4주 수영 <strong>${swRec.length}회 · ${fmtNum(swDist,1)}km</strong>${swPaceVal >0 ?` · 평균 ${swP(0)}/100m`:""} <span style="color:var(--quiet)">(최근: ${escapeHtml(swims[0].name || "수영")} · ${escapeHtml(String(swims[0].date || "").slice(0,10))})</span>` :`최근 4주 수영 기록이 없어요. 첫 수영을 불러오면 내 페이스 기준으로 세트를 조절해 드려요 (기본 ${swP(0)}/100m 기준).`;
const rnStats =runRec.length ?`최근 4주 러닝 <strong>${runRec.length}회 · ${fmtNum(runDist,1)}km</strong> · 평균 ${rnP(0)}/km <span style="color:var(--quiet)">(최근: ${escapeHtml(runs[0].name || "러닝")} · ${escapeHtml(String(runs[0].date || "").slice(0,10))})</span>` :`최근 4주 러닝 기록이 없어요. 첫 러닝을 불러오면 내 페이스 기준으로 세트를 조절해 드려요 (기본 ${rnP(0)}/km 기준).`;
let focusHtml ="",days =[],tips =[],subTxt ="",tipTitle ="";
if(sport ==="swim"){
focusHtml =`<strong>수영 · 주 4회 (기술 → 역치 → 지구력 → 롱스윔)</strong> · CSS/역치 페이스 기준 ${swP(0)}/100m <div style="margin-top:3px;font-size:12.5px;color:var(--text)">${swStats}</div><div style="margin-top:2px;font-size:12px;color:var(--quiet)">워밍업·드릴·메인·쿨다운 구성을 그대로 따라 하면 돼요. 컨디션이 나쁘면 메인 세트를 20% 줄이세요.</div>`;
subTxt =`수영 · 주 4회`;
tipTitle ="수영";
days =[
["월","완전 휴식 · 어깨 가동성","회복","var(--quiet)","밴드 풀·월 슬라이드·가슴 열기 스트레칭 15분",""],
["화","기술 드릴 + 유산소","기술","var(--blue)",`워밍업 300m → 드릴 4×50m (캐치업·핑거드래그·사이드킥·양측 호흡) → 6×100m 여유 지속 (${swP(10)}~${swP(15)}) → 쿨다운 200m`,"총 1,500m · 약 45분"],
["수","CSS 역치 인터벌","Z4~5","var(--accent)",`워밍업 400m → 8×100m CSS (${swP(0)}~${swP(3)}, 휴식 20초) → 4×50m 빠르게 (휴식 15초) → 쿨다운 200m`,"총 1,900m · 약 50분"],
["목","휴식 / 가벼운 스켈링","회복","var(--quiet)","물속 스트림라인 글라이드 연습 또는 20분 이완 스트레칭",""],
["금","지구력 지속주","Z2","var(--green)",`워밍업 300m → 1,500m 지속 (${swP(12)}~${swP(18)}, 중간 정지 최소화) → 4×50m 드릴 → 쿨다운 200m`,"총 2,200m · 약 60분"],
["토","롱 스윔 · 오픈워터 대비","Z2~3","var(--green)",`워밍업 400m → 2,500~3,000m 지속 (또는 오픈워터 1.5~2km, 풀부이·손목 GPS) → 쿨다운 200m`,"총 3,100~3,600m · 70~90분"],
["일","회복 · 호흡 훈련","회복","var(--quiet)","물밖 호흡 연습 5분 (4초 들숨·6초 날숨) + 어깨·종아리 폼롤러",""],
];
tips =[
"<strong>호흡</strong>: 양측 호흡(3스트로크 1호흡)으로 연습하고, 물속에서는 코로 계속 날숨을 내보내요",
"<strong>드릴</strong>: 50m마다 10~15초 쉬고 천천히. 캐치업·핑거드래그는 팔 동작에 집중",
"<strong>CSS(임계 속도)</strong>: 100m를 20~30분 지속할 수 있는 페이스. 세트마다 ±3초 안에 유지",
"<strong>어깨 통증</strong>이 있으면 스트로크 길이를 줄이고 풀부이 위주로 훈련",
"<strong>오픈워터</strong>: 웻수트 착용, 목표물 보며 양측 브리딩으로 시야 확보 연습",
];
}else if(sport ==="run"){
focusHtml =`<strong>러닝 · 주 3~4회 (인터벌 → 존2 → 템포 → 롱런)</strong> · 이지 페이스 기준 ${rnP(45)}/km <div style="margin-top:3px;font-size:12.5px;color:var(--text)">${rnStats}</div><div style="margin-top:2px;font-size:12px;color:var(--quiet)">대화가 가능한 페이스가 존2예요. 트레일은 업힐을 걷고 내리막은 보폭을 짧게.</div>`;
subTxt =`러닝 · 주 3~4회`;
tipTitle ="러닝";
days =[
["월","완전 휴식 / 걷기","회복","var(--quiet)","20분 가벼운 걷기 + 폼롤러 (종아리·햄스트링)",""],
["화","인터벌 · 트랙","Z5","var(--accent)",`워밍업 15분 조깅 + 드릴 → 400m×8회 (${rnP(15)}~${rnP(20)}/km, 1:1 회복) → 쿨다운 10분`,"총 50분 · 약 8km"],
["수","존2 이지런","Z2","var(--blue)",`45~50분 대화 가능한 페이스 (${rnP(45)}~${rnP(60)}/km · 심박 LTHR 72~80%) · 케이던스 175~180`,"총 45~50분 · 약 7km"],
["목","하체·코어 근력 (선택)","회복","var(--green)","스쿼트·런지·힙 브리지·플랭크 3세트 × 10회 25분","25분"],
["금","템포(역치)런","Z4","var(--amber)",`워밍업 15분 → 템포 20분 (${rnP(8)}~${rnP(15)}/km · LTHR 88~92%) → 쿨다운 10분`,"총 45분 · 약 8.5km"],
["토","롱런","Z2~3","var(--green)",`90~120분 지속 (${rnP(35)}~${rnP(50)}/km) · 후반 15분은 페이스 업 · 주간 거리 +10% 이내`,"총 90~120분 · 15~20km"],
["일","브릭런 또는 완전 휴식","Z2~3","var(--accent)",`자전거 90~120분 후 전환 런 15~20분 (${rnP(20)}~${rnP(30)}/km, 짧고 빠른 발 바꾸기) · 대회 1~2주 전이면 완전 휴식`,"전환 런 15~20분"],
];
tips =[
"<strong>케이던스 175~180</strong> spm: 보폭을 줄이고 발이 몸 아래에 착지하게",
"<strong>주간 거리 증가는 10% 이내</strong> · 4주마다 회복 주로 볼륨 20% 축소",
"<strong>트레일 러닝</strong>: 업힐은 걸어도 좋고 내리막은 짧은 보폭으로 충격 줄이기",
"<strong>부상 예방</strong>: 발목·종아리·둔근 강화, 러닝화 500~700km마다 교체",
"<strong>브릭런</strong>: 사이클 직후 15~20분 전환 런으로 다리 전환을 미리 적응",
];
}else{
const triStats =`최근 4주: ${swRec.length ?`수영 ${swRec.length}회 ${fmtNum(swDist,1)}km`:"수영 기록 없음"} · ${runRec.length ?`러닝 ${runRec.length}회 ${fmtNum(runDist,1)}km`:"러닝 기록 없음"} · FTP ${Math.round(ftp)}W 기준 사이클 세트 적용`;
focusHtml =`<strong>트라이애슬론 · 주 7일 균형 (수영 3 · 사이클 2 · 러닝 2 + 브릭 1)</strong> · 시간 비중 수영:사이클:러닝 ≈ 3:4:3 <div style="margin-top:3px;font-size:12.5px;color:var(--text)">${triStats}</div><div style="margin-top:2px;font-size:12px;color:var(--quiet)">토요일 롱라이드 뒤 전환 런(브릭)이 대회 적응의 핵심이에요. 주 1회는 완전 휴식으로 회복하세요.</div>`;
subTxt =`트라이애슬론 · 주 7일`;
tipTitle ="트라이애슬론";
days =[
["월","완전 휴식 / 가동성","회복","var(--quiet)","스트레칭 15분 + (선택) 가벼운 수영 20분",""],
["화","수영 역치 + 코어","Z4~5","var(--accent)",`워밍업 400m → 8×100m CSS (${swP(0)}~${swP(3)}, 휴식 20초) → 쿨다운 200m + 코어 15분`,"총 1,900m · 약 50분"],
["수","사이클 VO₂max / 역치","Z4~Z5","var(--amber)",`워밍업 15분 → 4분×4회 (${rW(1.06)}~${rW(1.16)}W, 휴식 4분) → 쿨다운 10분 (FTP ${Math.round(ftp)}W 기준)`,"총 65분"],
["목","러닝 인터벌 / 템포","Z4~5","var(--accent)",`워밍업 15분 → 400m×8회 (${rnP(15)}~${rnP(20)}/km, 1:1 회복) 또는 템포 20분 (${rnP(8)}~${rnP(15)}/km) → 쿨다운 10분`,"총 50분 · 약 8km"],
["금","수영 지구력 / 회복 사이클","Z2","var(--green)",`워밍업 300m → 1,500m 지속 (${swP(12)}~${swP(18)}) → 쿨다운 200m`,"총 2,000m · 약 55분"],
["토","롱라이드 + 브릭런","Z2~3","var(--green)",`사이클 90~150분 (FATMAX ${fatmaxW}W ~ LT1 ${lt1W}W) → 전환 런 15~20분 (${rnP(20)}~${rnP(30)}/km, 짧고 빠른 발 바꾸기)`,"약 2~3시간 · 브릭"],
["일","롱런","Z2","var(--blue)",`60~90분 지속 (${rnP(35)}~${rnP(50)}/km) · 컨디션에 따라 30~90분 조절`,"총 60~90분 · 10~15km"],
];
tips =[
"<strong>브릭런</strong>: 사이클 직후 15~20분 전환 런. 다리가 무거워도 케이던스를 180 가까이 올려 적응",
"<strong>수영</strong>은 주 3회 중 1회 이상 기술 드릴 10분 포함 (캐치업·핑거드래그·양측 호흡)",
"<strong>사이클 강도</strong>는 전주 훈련량 대비 10% 이상 늘리지 않기",
"<strong>대회 2주 전</strong>부터 각 종목 볼륨 30~40% 축소, 강도는 짧게 유지",
"<strong>회복</strong>: 훈련 후 30분 내 단백질 25g + 탄수 보급, 수면 7~8시간",
];
}
const row =(x)=>`<div style="display:flex;align-items:flex-start;gap:8px;padding:5px 3px;border-bottom:1px solid var(--line)"><span style="width:20px;flex-shrink:0;font-size:13px;font-weight:800;color:var(--quiet);padding-top:1px">${x[0]}</span><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span style="font-size:13px;font-weight:800;color:var(--text)">${x[1]}</span><span style="font-size:12px;font-weight:800;padding:1px 6px;border-radius:999px;background:color-mix(in srgb,${x[3]} 15%,transparent);color:${x[3]};flex-shrink:0">${x[2]}</span></div><div style="font-size:12.5px;color:var(--quiet);margin-top:1px;line-height:1.3">${x[4]}</div>${x[5] ?`<div style="font-size:12px;font-weight:700;color:var(--text);margin-top:1px">${x[5]}</div>` :""} </div></div>`;
$("#planSub").textContent =subTxt;
focusEl.innerHTML =`<div style="padding:7px 10px;border-radius:9px;border:1px solid var(--line);font-size:12.5px;line-height:1.3;color:var(--text)">${focusHtml}</div>`;
listEl.innerHTML =days.map(row).join("") +`<div class="_c6" style="margin-top:10px"><div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:4px">${tipTitle} 팁</div><ul class="_c8">${tips.map((t)=>`<li style="margin-bottom:4px">${t}</li>`).join("")}</ul></div>`;
}

const RACE_CALENDAR=(()=>{const merge=(base)=>{const out={};const defs =window.SA_RACE_NEW_2027||[];const defs26 =window.SA_RACE_NEW_2026||[];for(const y of ["2027","2026"]){const cur =Array.isArray(base&&base[y])?base[y].slice():[];const seen =new Set(cur.map((r)=>`${r.date}|${r.name}`));const _fill=["url","gpx","courseUrl","fee","reg","dist","loc","official"];const _dict=new Map((y ==="2027"?defs:defs26).map((r)=>[`${r.date}|${r.name}`,r]));for(const r of cur){const _e=_dict.get(`${r.date}|${r.name}`);if(_e){for(const k of _fill){if((r[k]===undefined||r[k]===""||r[k]==="-"||r[k]==="확인필요") && _e[k]!==undefined && _e[k]!=="") r[k]=_e[k];}}}const add =(y ==="2027"?defs:defs26).filter((r)=>!seen.has(`${r.date}|${r.name}`));out[y]=cur.concat(add).sort((a,b)=>String(a.date||"").localeCompare(String(b.date||"")));}return out;};try{return merge(JSON.parse(localStorage.getItem("sa:race_cal")||"{}"));}catch{return merge({});}})();let raceCalYear ="2027";let raceCalType ="all";let openRaceGpx =null;function getRaceAlerts(){try{const arr =JSON.parse(localStorage.getItem(KEYS.raceAlerts)||"[]");return Array.isArray(arr)?arr:[];}catch{return[];}
}
function saveRaceAlerts(arr){localStorage.setItem(KEYS.raceAlerts,JSON.stringify(arr));}
function renderRaceCalendar(){const el =$("#raceCalList");if(!el)return;const alerts =getRaceAlerts();const alertBar =$("#raceAlertBar");const alertCnt =$("#raceAlertCnt");if(alertBar &&alertCnt){alertCnt.textContent =String(alerts.length);alertBar.style.display =(raceCalYear ==="2027" &&alerts.length >0)?"block":"none";}
const items =(RACE_CALENDAR[raceCalYear]||[]).filter((r)=>{if(raceCalType ==="all")return true;if(raceCalType ==="mtb")return r.type ==="mtb";if(raceCalType ==="road")return r.type ==="gran" ||r.type ==="road";if(raceCalType ==="tri")return r.type ==="tri";if(raceCalType ==="du")return r.type ==="du";if(raceCalType ==="run")return r.type ==="run" ||r.type ==="trail";if(raceCalType ==="swim")return r.type ==="swim";return r.type ===raceCalType;});const todayMs =new Date().setHours(0,0,0,0);$("#raceCalSub").textContent =`${raceCalYear}년 · ${items.length}개 대회`;if(!items.length){el.innerHTML =`<div style="padding:12px 0;text-align:center;font-size:13px;color:var(--quiet)">조건에 맞는 대회가 없어요.</div>`;return;}
const bikeMeta ={both:{label:"로드+MTB",col:"var(--accent)"},mtb:{label:"MTB",col:"var(--green)"},road:{label:"로드",col:"var(--blue)"},gran:{label:"그란폰도",col:"var(--blue)"},check:{label:"차종 확인",col:"var(--quiet)"},tri:{label:"트라이애슬론",col:"#0D9488"},du:{label:"듀애슬론",col:"#7C3AED"},run:{label:"러닝대회",col:"#BE185D"},trail:{label:"트레일런",col:"#0F766E"},swim:{label:"수영대회",col:"#0369A1"},};el.innerHTML =items.map((r)=>{const _dm =String(r.date ||"").match(/\d{4}-\d{2}-\d{2}/);const _dstr =_dm ?_dm[0] :"";const _ym =String(r.date ||"").match(/^\d{4}-(\d{2})/);const mmdd =_dstr ?_dstr.slice(5).replace("-","/") :(_ym ?`${_ym[1]}월`:String(r.date ||"-"));const dMs =_dstr ?Date.parse(_dstr +"T00:00:00"):NaN;const dDiff =Number.isFinite(dMs)?Math.round((dMs -todayMs)/ 86400000):NaN;const bm =bikeMeta[r.bikes ||(["tri","du","run","trail","swim"].includes(r.type)?r.type:(r.type ==="mtb"?"mtb":"check"))];const dBadge =raceCalYear ==="2027" &&dDiff >=0
?`D-${dDiff}`
:bm.label;const tagCol =bm.col;const rid =`${r.date}|${r.name}`;const on =alerts.includes(rid);const isOpen =openRaceGpx ===rid;const myResMap =getMyRaceResultsMap();const myRes =myResMap.get(r.date)||null;const bellBtn =raceCalYear ==="2027"?`<button type="button" data-race-alert="${escapeAttr(rid)}" style="flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;min-height:32px;height:32px;padding:0 9px;border-radius:999px;border:1px solid ${on ? "var(--accent)" : "var(--line)"};background:${on ? "var(--accent-soft)" : "transparent"};color:${on ? "var(--accent)" : "var(--quiet)"};font-size:12.5px;font-weight:800;white-space:nowrap;cursor:pointer"> ${on ? "알림 ON" : "알림"} </button>`:"";const detailGpx =r.gpx?`<div style="margin-top:8px;padding:7px 9px;border-radius:8px;background:var(--card);border:1px solid color-mix(in srgb,var(--blue) 35%,var(--line))"><div style="display:flex;align-items:center;gap:5px;font-weight:800;color:var(--blue);font-size:12.5px;margin-bottom:3px"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> 코스 파일(GPX) </div>${/^https?:\/\//i.test(String(r.gpx))?`<a class="btn accent" style="margin-top:5px;min-height:32px" href="${escapeAttr(r.gpx)}" target="_blank" rel="noopener noreferrer">GPX ↗</a>`:""}<div class="_c9" style="margin-top:5px">${escapeHtml(r.gpx)}</div></div>`:"";const detailCourse =r.courseUrl?`<div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:var(--card);border:1px solid color-mix(in srgb,var(--green, #16a34a) 35%,var(--line))"><div style="display:flex;align-items:center;gap:5px;font-weight:800;color:var(--text);font-size:12.5px;margin-bottom:3px">코스 안내 </div><a class="btn accent" style="margin-top:5px;min-height:32px" href="${escapeAttr(r.courseUrl)}" target="_blank" rel="noopener noreferrer">코스 안내 ↗</a><div class="_c9" style="margin-top:5px">${escapeHtml(r.courseUrl)}</div></div>`:"";const detailUrl =(r.url &&r.url !==r.gpx)?`<div style="margin-top:6px;padding:7px 9px;border-radius:8px;background:var(--card);border:1px solid color-mix(in srgb,var(--accent) 35%,var(--line))"><div style="display:flex;align-items:center;gap:5px;font-weight:800;color:var(--accent);font-size:12.5px;margin-bottom:3px"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg> ${r.official?"요강 · 접수":"대회 안내 · 출처"} </div>${/^https?:\/\//i.test(String(r.url))?`<a class="btn accent" style="margin-top:5px;min-height:32px" href="${escapeAttr(r.url)}" target="_blank" rel="noopener noreferrer">${r.official?"요강 · 접수":"대회 안내 · 출처"} 열기 ↗</a>`:""}<div class="_c9" style="margin-top:5px">${escapeHtml(r.url)}</div></div>`:"";const detailBox =isOpen?`<div style="margin-top:8px;padding:9px 10px;border-radius:10px;background:var(--fill);border:1px solid var(--line);font-size:12.5px;line-height:1.45;color:var(--text)"><div style="font-weight:800;margin-bottom:4px">대회 요강</div><div><b>일정:</b> ${escapeHtml(r.date)} (${raceCalYear === "2027" && dDiff >= 0 ?`D-${dDiff}`: escapeHtml(raceCalYear)})</div><div><b>장소:</b> ${escapeHtml(r.loc || "-")}</div><div><b>${["tri","du","run","trail","swim"].includes(r.type) ? "분류" : "차종"}:</b> ${escapeHtml(bm.label)}</div><div><b>코스/거리:</b> ${escapeHtml(r.dist || "-")}</div>${r.fee ?`<div><b>참가비:</b> ${escapeHtml(r.fee)}</div>` : ""}<div><b>접수:</b> ${escapeHtml(r.reg || "-")}</div> ${detailGpx} ${detailCourse} ${detailUrl} ${(!r.gpx && !r.courseUrl && (!r.url || r.url === r.gpx)) ?`<div style="margin-top:6px;font-size:12px;color:var(--quiet)">별도 GPX/공지 링크가 아직 등록되지 않았어요.</div>`: ""} </div>`:"";return `<div style="padding:9px ${myRes ? "8px" : "2px"};margin:${myRes ? "4px 0" : "0"};border-radius:${myRes ? "11px" : "0"};border:${myRes ? "1.5px solid var(--accent)" : "0"};border-bottom:${myRes ? "1.5px solid var(--accent)" : "1px solid var(--line)"};background:${myRes ? "var(--accent-soft)" : "transparent"}"><div style="display:flex;align-items:center;gap:8px"><div data-race-toggle="${escapeAttr(rid)}" style="width:46px;flex-shrink:0;text-align:center;cursor:pointer"><div style="font-size:13px;font-weight:800;color:${myRes ? "var(--accent)" : "var(--text)"}">${mmdd}</div><div style="font-size:12px;font-weight:800;color:${myRes || raceCalYear === "2027" ? "var(--accent)" : tagCol};margin-top:2px">${myRes ?`★ ${myRes.rank}위`: dBadge}</div></div><div data-race-toggle="${escapeAttr(rid)}" style="flex:1;min-width:0;cursor:pointer"><div style="display:flex;align-items:flex-start;gap:5px;flex-wrap:wrap"><span style="font-size:12px;font-weight:800;padding:1px 6px;margin-top:1px;border-radius:999px;background:color-mix(in srgb,${tagCol} 15%,transparent);color:${tagCol};flex-shrink:0">${bm.label}</span> ${myRes ?`<span style="font-size:12px;font-weight:800;padding:1px 6px;margin-top:1px;border-radius:999px;background:var(--accent);color:#fff;flex-shrink:0">★ 참가 · ${myRes.rank}위</span>`: ""} <span style="font-size:14px;font-weight:${myRes ? "800" : "700"};color:var(--text);line-height:1.35;word-break:keep-all">${escapeHtml(r.name)}<span class="_c4">${isOpen ? "▴" : "▾"}</span></span></div><div style="font-size:12.5px;color:var(--quiet);margin-top:3px;line-height:1.3;word-break:keep-all">${escapeHtml(r.loc)} · ${escapeHtml(r.dist)} · ${escapeHtml(r.reg)}${myRes ?` · <span style="color:var(--accent);font-weight:700">${escapeHtml(myRes.time)}</span>` : ""}${r.gpx ? ` · <span style="color:var(--blue);font-weight:700">GPX</span>`: ""}</div></div> ${bellBtn} </div> ${detailBox} </div>`;}).join("");el.querySelectorAll("[data-race-alert]").forEach((btn)=>btn.addEventListener("click",(e)=>{e.stopPropagation();const id =btn.getAttribute("data-race-alert");const cur =getRaceAlerts();const idx =cur.indexOf(id);if(idx >=0)cur.splice(idx,1);else cur.push(id);saveRaceAlerts(cur);renderRaceCalendar();}));el.querySelectorAll("[data-race-toggle]").forEach((node)=>node.addEventListener("click",()=>{const id =node.getAttribute("data-race-toggle");openRaceGpx =(openRaceGpx ===id)?null:id;renderRaceCalendar();}));}
let rrTypeFilter ="all";
function classifyRaceType(rc){const nm =String(rc &&rc.name ||"");const dt =String(rc &&rc.date ||"");const allCal =[];for(const y of Object.keys(RACE_CALENDAR)){if(Array.isArray(RACE_CALENDAR[y]))allCal.push(...RACE_CALENDAR[y]);}
const norm =(s)=>String(s ||"").replace(/\s+/g,"");const cands =allCal.filter((r)=>r.date ===dt);if(cands.length){const key =norm(nm);const hit =cands.find((r)=>{const rn =norm(r.name);return rn.includes(key.slice(0,6)) ||key.includes(rn.slice(0,6));}) ||cands[0];const t =hit.type === "gran" ||hit.type === "road" ?"road" :hit.type;if(["mtb","road","tri","du","run","trail","swim"].includes(t))return t;}
if(/철인|트라이애슬론|triathlon/i.test(nm))return "tri";if(/듀애슬론|duathlon/i.test(nm))return "du";if(/트레일|trail/i.test(nm))return "trail";if(/수영|swim/i.test(nm))return "swim";if(/마라톤|러닝|marathon|하프/i.test(nm))return "run";if(/산악|mtb|xc|숲길|랠리|힐클라임|다운힐/i.test(nm))return "mtb";if(/그란폰도|메디오폰도|granfondo|로드/i.test(nm))return "road";return "mtb";}
let rrRaceIdx =0;let rrCatIdx =0;const isMyRaceRow =(name)=>{const q =(localStorage.getItem("sa:my_name")||"").trim().toLowerCase();return q?String(name ||"").toLowerCase().includes(q):false;};function getCatAgeLabel(catName){const s =String(catName ||"");const mExplicit =s.match(/\d{2}\s*[~\-–]\s*\d{2}\s*세|\d{2}\s*세\s*(?:이하|이상)/);if(mExplicit)return mExplicit[0].replace(/\s+/g,"");if(/주니어/.test(s))return "~19세";if(/중등부/.test(s))return "중학생";if(/시니어/.test(s))return "통상 ~29세";if(/베테랑/.test(s))return "통상 30대";if(/슈퍼그랜드/.test(s))return "통상 60세+";if(/그랜드마스터\s*2|그랜드\s*2/.test(s))return "통상 55~59세";if(/그랜드마스터\s*1|그랜드\s*1|그랜드/.test(s))return "통상 50~54세";if(/마스터\s*2/.test(s))return "통상 45~49세";if(/마스터\s*1/.test(s))return "통상 40~44세";if(/마스터/.test(s))return "통상 40대";return "";}
function loadStoredRacesForResults(){let races =[];for(let i =0;i <16;i++){const v =localStorage.getItem(`sa:rr_${i}`);if(!v)continue;try{const obj =JSON.parse(v);if(obj &&Array.isArray(obj.c)){races.push({date:obj.date ||"",name:obj.name ||"대회",categories:obj.c.map((ct)=>({name:ct.n ||"전체",rows:(ct.r ||[]).map((a)=>({rank:a[0],name:a[1],club:a[2],time:a[3]})),})),});}
}catch{}
}
if(!races.length){let raw =null;try{raw =JSON.parse(localStorage.getItem(KEYS.raceResults)||"null");}catch{}
races =raw &&Array.isArray(raw.races)?raw.races:[];}
return races;}
function getMyRaceResultsMap(){const map =new Map();loadStoredRacesForResults().forEach((rc)=>{if(!rc.date)return;for(const ct of(rc.categories ||[])){const row =(ct.rows ||[]).find((x)=>isMyRaceRow(x.name));if(row){map.set(rc.date,{rank:row.rank,time:row.time ||"",cat:ct.name ||"",raceName:rc.name ||""});break;}
}
});return map;}
function renderRaceResults(){const card =$("#raceResultsCard");if(!card)return;const nameInp =$("#rrNameInput");if(nameInp &&document.activeElement !==nameInp){const sv =localStorage.getItem("sa:my_name")||"";if(nameInp.value !==sv)nameInp.value =sv;}const selWrap =$("#rrSelectWrap");const saveBtn =$("#rrSaveNameBtn");const _allRaces =loadStoredRacesForResults();const _rrCats ={mtb:"MTB",road:"로드",tri:"트라이애슬론",du:"듀애슬론",run:"러닝대회",trail:"트레일런",swim:"수영대회"};$$("#rrTypeChips .chip").forEach((x)=>x.classList.toggle("active",x.dataset.rrtype ===rrTypeFilter));const races =rrTypeFilter ==="all"?_allRaces:_allRaces.filter((rc)=>{const _t=classifyRaceType(rc);return rrTypeFilter ==="run" ?(_t ==="run" ||_t ==="trail"):_t ===rrTypeFilter;});card.style.display ="";if(!races.length){if(selWrap)selWrap.style.display ="none";if(_allRaces.length){if(saveBtn)saveBtn.textContent ="대회 기록 표시";$("#raceResultsSub").textContent =`${_rrCats[rrTypeFilter] || rrTypeFilter} · 0개 대회`;$("#raceResultsList").innerHTML =`<div style="padding:12px 10px;text-align:center;font-size:13px;line-height:1.55;color:var(--quiet);border:1px dashed var(--line);border-radius:10px">아직 등록된 ${(_rrCats[rrTypeFilter] || rrTypeFilter).replace(/대회$/,"")} 대회 기록이 없어요.<br>이름을 저장한 뒤 피클 미니앱의 <strong>대회 기록 불러오기</strong>로 기록을 채우면 여기에 표시돼요.</div>`;return;}if(saveBtn)saveBtn.textContent ="대회 기록 표시";$("#raceResultsSub").textContent ="이름으로 내 기록 강조";$("#raceResultsList").innerHTML =`<div style="padding:12px 10px;text-align:center;font-size:13px;line-height:1.55;color:var(--quiet);border:1px dashed var(--line);border-radius:10px">이름을 저장해 두면 백업 JSON 복원 시 내 기록이 자동으로 강조돼요.<br>(공식 대회 순위 자동 검색은 피클 미니앱의 '대회 기록 불러오기' 버튼으로 가능해요.)<br><a href="https://pickle.com/s/c0asHgEU7MbPUv_uSS95Ew" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;color:var(--accent);font-weight:800;text-decoration:underline">피클 미니앱에서 대회 기록 불러오기 ↗</a></div>`;return;}
if(selWrap)selWrap.style.display ="grid";if(saveBtn)saveBtn.textContent ="내 이름 저장";if(rrRaceIdx >=races.length)rrRaceIdx =0;const findMyInRace =(rc)=>{const cs =rc.categories ||[];for(let ci =0;ci <cs.length;ci++){const mr =(cs[ci].rows ||[]).find((x)=>isMyRaceRow(x.name));if(mr)return{catIdx:ci,catName:cs[ci].name ||"",row:mr};}
return null;};const raceSel =$("#rrRaceSelect");if(raceSel){raceSel.innerHTML =races.map((rc,i)=>{const mr =findMyInRace(rc);const star =mr?`★ ${mr.row.rank}위 · `:"";return `<option value="${i}" ${i === rrRaceIdx ? "selected" : ""}>${star}${escapeHtml(rc.date ?`${rc.date.slice(5)}· `: "")}${escapeHtml(rc.name || "대회")}</option>`;}).join("");}
const race =races[rrRaceIdx];const cats =Array.isArray(race.categories)?race.categories:[];if(rrCatIdx >=cats.length)rrCatIdx =0;const catSel =$("#rrCatSelect");if(catSel){catSel.innerHTML =cats.map((ct,i)=>{const hasMe =(ct.rows ||[]).find((x)=>isMyRaceRow(x.name));const age =getCatAgeLabel(ct.name);const ageTxt =age &&!String(ct.name ||"").includes(age.replace("통상 ",""))?` · ${age}`:"";const prefix =hasMe?`★ ${hasMe.rank}위 · `:"";return `<option value="${i}" ${i === rrCatIdx ? "selected" : ""}>${prefix}${escapeHtml(ct.name || "전체")}${ageTxt} (${(ct.rows || []).length}명)</option>`;}).join("");}
const cat =cats[rrCatIdx];const rows =cat &&Array.isArray(cat.rows)?cat.rows:[];const myInRace =findMyInRace(race);const catAge =cat?getCatAgeLabel(cat.name):"";$("#raceResultsSub").textContent =`${rrTypeFilter ==="all" ?"" :(_rrCats[rrTypeFilter] + " · ")}${races.length}개 대회 · 전원 ${rows.length}명${catAge ? ` · ${catAge}` : ""}`;const myBanner =myInRace?`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;margin-bottom:8px;border-radius:10px;border:1.5px solid var(--accent);background:var(--accent-soft);font-size:13px"><div style="min-width:0"><div style="font-weight:800;color:var(--accent)">★ 내가 참가한 대회 · ${myInRace.row.rank}위 (${escapeHtml(myInRace.row.time || "-")})</div><div style="font-size:12.5px;color:var(--text);margin-top:1px">${escapeHtml(myInRace.catName)}${getCatAgeLabel(myInRace.catName) ?` · ${getCatAgeLabel(myInRace.catName)}`: ""}</div></div> ${rrCatIdx !== myInRace.catIdx ?`<button type="button" id="rrJumpMyCat" style="flex-shrink:0;padding:4px 9px;border-radius:999px;border:0;background:var(--accent);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer">내 부문</button>`: ""} </div>`:"";if(!rows.length){$("#raceResultsList").innerHTML =`${myBanner}<div style="padding:10px 0;text-align:center;font-size:13px;color:var(--quiet)">기록 데이터가 없어요.</div>`;}else{$("#raceResultsList").innerHTML =myBanner +rows.map((row)=>{const isMe =isMyRaceRow(row.name);return `<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;margin-bottom:5px;border-radius:10px;border:1px solid ${isMe ? "var(--accent)" : "var(--line)"};background:${isMe ? "var(--accent-soft)" : "transparent"}"><span style="width:24px;flex-shrink:0;text-align:center;font-size:14px;font-weight:800;color:${Number(row.rank) <= 3 ? "var(--accent)" : "var(--quiet)"}">${row.rank ?? "-"}</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:${isMe ? "800" : "700"};color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(row.name || "-")}${isMe ? " ★ (나)" : ""}</div> ${row.club ?`<div style="font-size:12.5px;color:var(--quiet);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(row.club)}</div>`: ""} </div><span style="font-size:13px;font-weight:800;color:${isMe ? "var(--accent)" : "var(--text)"};flex-shrink:0;white-space:nowrap;font-variant-numeric:tabular-nums">${escapeHtml(row.time || "-")}</span></div>`;}).join("");}
const jumpBtn =$("#rrJumpMyCat");if(jumpBtn &&myInRace){jumpBtn.addEventListener("click",()=>{rrCatIdx =myInRace.catIdx;renderRaceResults();});}
}

function renderSyncCard(){const sum = $("#syncSummary"); if (!sum) return; const rides = loadRides(); let latest = ""; for (const r of rides) { if (r && r.date && String(r.date) > latest) latest = String(r.date); } const cnt = rides.length; let last = ""; try { last = localStorage.getItem("sa:sync_last") || ""; } catch (e) {} if ($("#syncSub")) $("#syncSub").textContent = cnt ? `기록 ${cnt}건 · 최근 기록 ${latest || "-"}` : "저장된 기록 없음"; sum.innerHTML = `<div class="metric-tile"><div class="k">저장된 내 기록</div><div class="v">${cnt}<span>건</span></div></div><div class="metric-tile"><div class="k">최근 기록 날짜</div><div class="v" style="font-size:14px">${escapeHtml(latest || "-")}</div></div><div class="metric-tile"><div class="k">최근 동기화 병합</div><div class="v" style="font-size:13px">${escapeHtml(last ? last.replace("T", " ").slice(0, 16) : "없음")}</div></div>`;}
function mergeBackupText(text){let obj; try { obj = JSON.parse(text); } catch (e) { toast("JSON 파일을 읽을 수 없어요."); return; } let data = null; if (obj && typeof obj === "object") { if (obj.data && typeof obj.data === "object") data = obj.data; else if (typeof obj["sa:mode"] === "string" || typeof obj["sa:ride_ids"] === "string" || typeof obj["sa:rides_b0"] === "string") data = obj; } if (!data) { toast("스트라바 분석기 백업 파일이 아니에요."); return; }
 const incoming = []; const seenIn = new Set(); const pushR = (r) => { if (r && r.id && !seenIn.has(r.id)) { seenIn.add(r.id); incoming.push(r); } };
 for (const k of Object.keys(data)) { if (/^sa:rides_b/.test(k) || k === "sa:rides_bulk") { try { const arr = JSON.parse(data[k]); if (Array.isArray(arr)) arr.forEach(pushR); } catch (e) {} } }
 for (const k of Object.keys(data)) { if (k.indexOf("sa:ride:") === 0) { try { pushR(JSON.parse(data[k])); } catch (e) {} } }
 const existing = loadRides(); const have = new Set(existing.map((r) => r.id)); let added = 0; const merged = existing.slice(); for (const r of incoming) { if (!have.has(r.id)) { have.add(r.id); merged.push(r); added += 1; } }
 if (added > 0) { try { let i = 0; while (localStorage.getItem("sa:rides_b" + i) !== null) { localStorage.removeItem("sa:rides_b" + i); i += 1; } localStorage.removeItem("sa:rides_bulk"); const delKeys = []; for (let j = 0; j < localStorage.length; j++) { const k = localStorage.key(j); if (k && k.indexOf("sa:ride:") === 0) delKeys.push(k); } delKeys.forEach((k) => localStorage.removeItem(k)); localStorage.removeItem("sa:ride_ids"); const sorted = merged.slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))); const chunks = []; let cur = []; let curLen = 2; for (const r of sorted) { const s = JSON.stringify(r); if (cur.length && curLen + s.length + 1 > 42000) { chunks.push(cur); cur = []; curLen = 2; } cur.push(r); curLen += s.length + 1; } if (cur.length) chunks.push(cur); chunks.forEach((c, idx) => localStorage.setItem("sa:rides_b" + idx, JSON.stringify(c))); localStorage.setItem("sa:ride_ids", JSON.stringify(sorted.map((r) => r.id))); localStorage.setItem("sa:mode", "custom"); } catch (e) { toast("병합 저장 중 문제가 생겼어요."); return; } }
 let setAdded = 0; for (const k of Object.keys(data)) { if (k.indexOf("sa:") !== 0 || k === "sa:strava_auth" || /^sa:rides_b/.test(k) || k === "sa:rides_bulk" || k.indexOf("sa:ride:") === 0 || k === "sa:ride_ids" || k === "sa:mode") continue; if (typeof data[k] === "string" && localStorage.getItem(k) === null) { localStorage.setItem(k, data[k]); setAdded += 1; } }
 try { localStorage.setItem("sa:sync_last", new Date().toISOString()); } catch (e) {}
 try { renderAll(); } catch (e) {}
 renderSyncCard();
 toast(added > 0 ? `동기화 완료: 새 기록 ${added}건 추가 · 총 ${loadRides().length}건` + (setAdded ? ` · 설정 ${setAdded}개 채움` : "") : `새로 추가된 기록은 없어요 · 현재 ${loadRides().length}건` + (setAdded ? ` · 설정 ${setAdded}개 채움` : ""));
}
function renderAll(){renderInbodyCoach();renderTrainingPlan();renderRaceCalendar();renderRaceResults();renderSyncCard();const mode =getMode();const badge =$("#dataBadge");if(mode ==="sample"){badge.textContent ="예시 데이터";badge.className ="badge";}else{badge.textContent ="내 데이터";badge.className ="badge real";}
const allRides =loadRides();const rides =filterRides(allRides);const periodLabels ={all:"전체 기간 누적","365d":"최근 1년 누적","30d":"월간 누적","7d":"주간 누적",mtb:"MTB 누적",road:"라이딩 누적",indoor:"로라·실내 누적",other:"E-Bike 누적",run:"러닝 누적",trailrun:"트레일런 누적",swim:"수영 누적"};$("#heroPeriodLabel").textContent =periodLabels[activeFilter]||"기간 누적";const totalDist =rides.reduce((s,r)=>s +(r.distKm ||0),0);const totalElev =rides.reduce((s,r)=>s +(r.elevM ||0),0);const totalMin =rides.reduce((s,r)=>s +(r.movingMin ||0),0);const avgSpeed =totalMin >0?totalDist /(totalMin / 60):0;$("#heroCount").textContent =`${rides.length}회`;$("#heroDist").textContent =fmtNum(totalDist,1);$("#heroElev").textContent =`${fmtNum(totalElev)} m`;$("#heroTime").textContent =fmtTime(totalMin);if(activeFilter ==="swim" ||activeFilter ==="run" ||activeFilter ==="trailrun"){const _pSec =totalDist >0 &&totalMin >0 ?(totalMin *60)/(activeFilter ==="swim"?totalDist *10:totalDist):0;const _psT =Math.round(_pSec);if($("#heroSpeedLabel"))$("#heroSpeedLabel").textContent ="평균 페이스";$("#heroSpeed").textContent =_pSec >0 ?`${Math.floor(_psT / 60)}'${String(_psT % 60).padStart(2,"0")}"${activeFilter ==="swim"?"/100m":"/km"}`:"-";}else{if($("#heroSpeedLabel"))$("#heroSpeedLabel").textContent ="평균 속도";$("#heroSpeed").textContent =`${fmtNum(avgSpeed, 1)} km/h`;}const maxHrVal =rides.reduce((m,r)=>Math.max(m,Number(r.maxHr)||0),0);$("#heroMaxHr").textContent =maxHrVal >0?`${Math.round(maxHrVal)} bpm`:"-";const _vi=getVo2Info(rides);if($("#heroVo2"))$("#heroVo2").textContent=_vi.empty?"-":`${_vi.val}`;if($("#heroWkg"))$("#heroWkg").textContent=_vi.empty?"-":`${_vi.wkg.toFixed(2)}`;renderWeeklyChart(rides);renderPowerChart(rides);renderEfficiencyChart(rides);renderVo2Chart(rides);renderPowerCurve(rides);renderRadarChart();renderMetabolism();renderLoadGuide(allRides);renderZones(rides);renderSegSearch();renderBodyMetrics();applyPrefsUI();renderTypes(rides);renderRunPace(rides);renderRideList(rides);renderRankings(allRides);$("#storageNote").textContent =mode ==="sample"
?"지금은 화면 확인용 예시 데이터예요. CSV나 GPX 파일을 올리면 내 데이터로 전환돼요."
:`총 ${allRides.length}건이 기기에 저장되어 있어요.`;}
function openDetail(id){const r =loadRides().find((x)=>x.id ===id);if(!r)return;detailRideId =id;const{weight,ftp}=loadSettings();const speed =r.movingMin >0?r.distKm /(r.movingMin / 60):0;const wkg =r.avgW >0 &&weight >0?r.avgW / weight:0;const iff =r.avgW >0 &&ftp >0?r.avgW / ftp:0;const tss =iff >0 &&r.movingMin >0?Math.round(((r.movingMin *60)*r.avgW *iff)/(ftp *3600)*100):0;$("#detailTitle").textContent =r.name ||"라이딩 상세";$("#detailMeta").textContent =`${r.date || ""} · ${r.stravaType || typeLabel(r.type)}${r.source === "gpx" ? " · GPX" : ""}`;const npVal =r.npW ||0;const pForCalc =npVal >0?npVal:r.avgW;const iff2 =pForCalc >0 &&ftp >0?pForCalc / ftp:0;const tss2 =iff2 >0 &&r.movingMin >0?Math.round(((r.movingMin *60)*pForCalc *iff2)/(ftp *3600)*100):0;const avgGrade =r.distKm >0?(r.elevM /(r.distKm *1000))*100:0;const vam =r.movingMin >0?r.elevM /(r.movingMin / 60):0;const estLoad =tss2 >0?tss2:Math.round((r.movingMin ||0)*0.55);const hasDetail =r.avgW >0 ||r.avgHr >0 ||npVal >0 ||r.maxW >0;const tiles =[
`<div class="metric-tile"><div class="k">거리</div><div class="v">${fmtNum(r.distKm, 2)}<span>km</span></div></div>`,`<div class="metric-tile"><div class="k">획득고도</div><div class="v">${fmtNum(r.elevM)}<span>m</span></div></div>`,`<div class="metric-tile"><div class="k">이동 시간</div><div class="v">${fmtTime(r.movingMin)}</div></div>`,`<div class="metric-tile"><div class="k">평균 속도</div><div class="v">${fmtNum(speed, 1)}<span>km/h</span></div></div>`,`<div class="metric-tile"><div class="k">평균 경사도</div><div class="v">${avgGrade.toFixed(1)}<span>%</span></div></div>`,`<div class="metric-tile"><div class="k">VAM (상승/시)</div><div class="v">${fmtNum(Math.round(vam))}<span>m/h</span></div></div>`,];if(r.avgW >0)tiles.push(`<div class="metric-tile"><div class="k">평균 파워</div><div class="v">${Math.round(r.avgW)}<span>W</span></div></div>`);if(wkg >0)tiles.push(`<div class="metric-tile"><div class="k">W/kg</div><div class="v">${wkg.toFixed(2)}<span>W/kg</span></div></div>`);if(npVal >0)tiles.push(`<div class="metric-tile"><div class="k">가중파워(NP)</div><div class="v">${Math.round(npVal)}<span>W</span></div></div>`);if(r.maxW >0)tiles.push(`<div class="metric-tile"><div class="k">최대 파워</div><div class="v">${Math.round(r.maxW)}<span>W</span></div></div>`);if(r.avgHr >0)tiles.push(`<div class="metric-tile"><div class="k">평균 심박</div><div class="v">${Math.round(r.avgHr)}<span>bpm</span></div></div>`);if(r.maxHr >0)tiles.push(`<div class="metric-tile"><div class="k">최대 심박</div><div class="v">${Math.round(r.maxHr)}<span>bpm</span></div></div>`);if(r.avgW >0 &&r.avgHr >0)tiles.push(`<div class="metric-tile"><div class="k">효율 (W/bpm)</div><div class="v">${(r.avgW / r.avgHr).toFixed(2)}<span>W/bpm</span></div></div>`);if(tss2 >0){tiles.push(`<div class="metric-tile"><div class="k">추정 TSS</div><div class="v">${tss2}<span>(IF ${iff2.toFixed(2)})</span></div></div>`);}else if(estLoad >0){tiles.push(`<div class="metric-tile"><div class="k">추정 Load</div><div class="v">${estLoad}<span>시간 기준</span></div></div>`);}
const hours =Math.max(0,(r.movingMin ||0)/ 60);const hasPow =r.avgW >0;const totalKcal =hasPow
?Math.round((r.avgW *(r.movingMin *60))/ 1000)
:Math.round(hours *450);let fatG =0,carbG =0,fatPct =50,carbPct =50;const metaObj =getLiveMetabolism();
const wRef =hasPow?r.avgW:Math.round(ftp *0.58);if(metaObj &&Array.isArray(metaObj.series)&&metaObj.series.length >=2){const s =metaObj.series.slice().sort((a,b)=>a.w -b.w);let fatR =s[0].fat ||0,carbR =s[0].carb ||0;if(wRef >=s[s.length -1].w){fatR =s[s.length -1].fat ||0;carbR =s[s.length -1].carb ||0;}else if(wRef >s[0].w){for(let i =0;i <s.length -1;i++){if(wRef >=s[i].w &&wRef <=s[i +1].w){const t =(wRef -s[i].w)/ Math.max(1e-6,s[i +1].w -s[i].w);fatR =(s[i].fat ||0)*(1 -t)+(s[i +1].fat ||0)*t;carbR =(s[i].carb ||0)*(1 -t)+(s[i +1].carb ||0)*t;break;}
}
}
const fk =Math.max(0,fatR *9),ck =Math.max(0,carbR *4);const sumK =fk +ck;if(sumK >0){fatPct =Math.round((fk / sumK)*100);carbPct =100 -fatPct;}
fatG =Math.round((totalKcal *(fatPct / 100))/ 9);carbG =Math.round((totalKcal *(carbPct / 100))/ 4);}else{const rel =ftp >0?wRef / ftp:0.65;fatPct =Math.max(8,Math.min(72,Math.round(72 -Math.max(0,rel -0.4)*115)));carbPct =100 -fatPct;fatG =Math.round((totalKcal *(fatPct / 100))/ 9);carbG =Math.round((totalKcal *(carbPct / 100))/ 4);}
const energyBlock =totalKcal >0?`<div class="_c2"><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px"><span class="_c1">에너지 대사 ${hasPow ? "" : "(시간 추정)"}</span><span style="font-size:15px;font-weight:800;color:var(--accent)">${fmtNum(totalKcal)} kcal</span></div><div style="display:flex;height:10px;border-radius:999px;overflow:hidden;background:var(--line)"><div style="width:${fatPct}%;background:var(--green)"></div><div style="width:${carbPct}%;background:var(--accent)"></div></div><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-top:7px"><span style="color:var(--green)">지방 ${fatG}g (${fatPct}%)</span><span style="color:var(--accent)">탄수화물 ${carbG}g (${carbPct}%)</span></div></div>`:"";const lthrR =parseFloat(localStorage.getItem(KEYS.lthr));const lthr =Number.isFinite(lthrR)&&lthrR >=100?Math.round(lthrR):165;const pZoneOf =(w)=>{if(!w ||w <=0 ||!ftp)return null;const pct =w / ftp;if(pct <=0.55)return{z:"Z1",n:"회복",c:"var(--quiet)"};if(pct <=0.75)return{z:"Z2",n:"지구력",c:"var(--blue)"};if(pct <=0.90)return{z:"Z3",n:"템포",c:"var(--green)"};if(pct <=1.05)return{z:"Z4",n:"역치",c:"var(--amber)"};if(pct <=1.20)return{z:"Z5",n:"VO₂max",c:"var(--accent)"};if(pct <=1.50)return{z:"Z6",n:"무산소",c:"#e11d48"};return{z:"Z7",n:"신경근",c:"#9333ea"};};const hZoneOf =(hr)=>{if(!hr ||hr <=0 ||!lthr)return null;const pct =hr / lthr;if(pct <=0.81)return{z:"Z1",n:"회복",c:"var(--quiet)"};if(pct <=0.89)return{z:"Z2",n:"유산소",c:"var(--blue)"};if(pct <=0.93)return{z:"Z3",n:"템포",c:"var(--green)"};if(pct <=0.99)return{z:"Z4",n:"역치",c:"var(--amber)"};return{z:"Z5",n:"최대",c:"var(--accent)"};};const pzAvg =pZoneOf(r.avgW),pzNp =pZoneOf(npVal),pzMax =pZoneOf(r.maxW);const hzAvg =hZoneOf(r.avgHr),hzMax =hZoneOf(r.maxHr);const pill =(lbl,val,zObj)=>zObj?`<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;font-size:12.5px;font-weight:700;background:color-mix(in srgb,${zObj.c} 15%,transparent);color:${zObj.c};border:1px solid color-mix(in srgb,${zObj.c} 32%,var(--line))"> ${lbl} ${val} · ${zObj.z} ${zObj.n} </span>`:"";const zoneBlock =(pzAvg ||hzAvg)?`<div class="_c2"><div style="font-size:13px;font-weight:800;color:var(--text);margin-bottom:8px">파워존 · 심박존 위치</div><div style="display:flex;flex-wrap:wrap;gap:6px"> ${pill("평균",`${Math.round(r.avgW)}W`, pzAvg)}
${pill("NP", `${Math.round(npVal)}W`, pzNp)}
${pill("최대", `${Math.round(r.maxW)}W`, pzMax)}
${pill("평균", `${Math.round(r.avgHr)}bpm`, hzAvg)}
${pill("최대", `${Math.round(r.maxHr)}bpm`, hzMax)} </div><div style="font-size:12.5px;color:var(--quiet);margin-top:7px">요약 데이터는 초단위 스트림이 없어 평균·NP·최대값의 해당 존(FTP ${Math.round(ftp)}W / LTHR ${lthr}bpm)으로 보여 드려요.</div></div>`:"";const peakBlock =(r.peaks &&typeof r.peaks ==="object" &&Object.keys(r.peaks).length)?(()=>{const order =[["5s","5초"],["15s","15초"],["30s","30초"],["1m","1분"],["5m","5분"],["20m","20분"]];const cells =order.filter(([k])=>r.peaks[k]>0);if(!cells.length)return "";return `<div class="_c2"><div class="_c7"><span class="_c1">시간별 피크 파워 (실측)</span><span style="font-size:12.5px;color:var(--quiet)">스트림 기반</span></div><div style="display:grid;grid-template-columns:repeat(${Math.min(5, cells.length)},minmax(0,1fr));gap:5px;text-align:center"> ${cells.map(([k, lbl]) =>`
<div style="padding:7px 2px;border-radius:9px;border:1px solid var(--line)">
<div style="font-size:12px;font-weight:700;color:var(--quiet)">${lbl}</div>
<div style="font-size:13px;font-weight:800;color:var(--accent);margin-top:2px">${Math.round(r.peaks[k])}W</div>
</div>
`).join("")} </div></div>`;})():"";$("#detailMetrics").innerHTML =tiles.join("")+energyBlock +zoneBlock +peakBlock +(hasDetail?"":`<div style="grid-column:1 / -1;padding:10px 12px;border-radius:10px;border:1px solid var(--line);font-size:13px;line-height:1.45;color:var(--quiet)"> 이 활동은 아직 요약 표(거리·고도·시간)만 수집돼 파워·심박이 비어 있어요. <strong>불러오기</strong> 탭에 스트라바 <code>activities.csv</code>를 올리시면 전체 기록이 한 번에 채워져요! </div>`);const linkWrap =$("#detailLinkWrap");const activityUrl =getActivityUrl(r);if(activityUrl){linkWrap.style.display ="block";$("#detailLinkUrl").textContent =activityUrl;const openLink =$("#detailOpenLink");if(openLink)openLink.href =activityUrl;}else{linkWrap.style.display ="none";$("#detailLinkUrl").textContent ="";const openLink =$("#detailOpenLink");if(openLink)openLink.removeAttribute("href");}
const profWrap =$("#detailProfileWrap");if(Array.isArray(r.profile)&&r.profile.length >=2){profWrap.style.display ="block";const eles =r.profile.map((p)=>p.e);const minE =Math.min(...eles),maxE =Math.max(...eles);const maxD =r.profile[r.profile.length -1].d ||1;const W =320,H =132,px =10,pt =14,pb =22;const iw =W -px *2,ih =H -pt -pb;const pts =r.profile.map((p)=>{const x =px +(p.d / maxD)*iw;const y =pt +(1 -(p.e -minE)/ Math.max(1,maxE -minE))*ih;return `${x.toFixed(1)},${y.toFixed(1)}`;});const area =`${px},${H - pb} ` +pts.join(" ")+` ${W - px},${H - pb}`;$("#detailGrade").textContent =`${Math.round(minE)}m ~ ${Math.round(maxE)}m`;$("#detailProfile").innerHTML =`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" aria-label="고도 프로파일"><polygon points="${area}" fill="var(--accent-soft)"/><polyline points="${pts.join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round"/><text x="${px}" y="${H - 5}" font-size="11" fill="var(--quiet)">0 km</text><text x="${W - px}" y="${H - 5}" text-anchor="end" font-size="11" fill="var(--quiet)">${fmtNum(maxD, 1)} km</text></svg>`;}else{profWrap.style.display ="none";}
$("#detailOverlay").classList.add("open");}
function closeDetail(){$("#detailOverlay").classList.remove("open");detailRideId =null;}
function askConfirm(title,text,onOk){$("#confirmTitle").textContent =title;$("#confirmText").textContent =text;confirmCallback =onOk;$("#confirmOverlay").classList.add("open");}
function closeConfirm(){$("#confirmOverlay").classList.remove("open");confirmCallback =null;}
function getActivityUrl(r){if(!r)return "";if(r.url &&/^https?:\/\//i.test(String(r.url)))return String(r.url);const m =String(r.id ||"").match(/^(?:csv_|strava_)(\d+)$/);return m ?"https://www.strava.com/activities/" + m[1]:"";}
function escapeHtml(s){return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }
function parseCsvRows(text) {
const rows = [];
let row = [], field = "", inQ = false;
for (let i = 0; i < text.length; i++) {
const ch = text[i];
if (inQ) {
if (ch === '"') {
if (text[i + 1] === '"') { field += '"'; i++; }
else inQ = false;
} else field += ch;
} else {
if (ch === '"') inQ = true;
else if (ch === ',') { row.push(field); field = ""; }
else if (ch === '\n' || ch === '\r') {
if (ch === '\r' && text[i + 1] === '\n') i++;
row.push(field); field = "";
if (row.some((c) => c !== "")) rows.push(row);
row = [];
} else field += ch;
}
}
if (field !== "" || row.length) {
row.push(field);
if (row.some((c) => c !== "")) rows.push(row);
}
return rows;
}
function normalizeType(raw) {
const s = String(raw || "").toLowerCase();
if (s.includes("swim") || s.includes("수영") || s.includes("오픈워터") || s.includes("open water")) return "swim";
if (s.includes("virtual") || s.includes("indoor") || s.includes("실내") || s.includes("트레이너")) return "indoor";
if (s.includes("mountain") || s.includes("mtb") || s.includes("gravel") || s.includes("산악")) return "mtb";
if (s.includes("run") || s.includes("달리기") || s.includes("러닝")) return "run";
if (s.includes("ride") || s.includes("bike") || s.includes("라이딩") || s.includes("자전거")) return "road";
return "mtb";
}
function parseStravaDate(raw) {
const s = String(raw || "").trim();
const iso = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
const d = new Date(s);
if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
return new Date().toISOString().slice(0, 10);
}
function parseCsvActivities(text) {
const rows = parseCsvRows(text.replace(/^\uFEFF/, ""));
if (rows.length < 2) return [];
const header = rows[0].map((h) => h.trim().toLowerCase());
const idx = (...names) => {
for (const n of names) {
const i = header.findIndex((h) => h === n || h.includes(n));
if (i >= 0) return i;
}
return -1;
};
const iId = idx("activity id", "활동 id");
const iDate = idx("activity date", "활동 날짜");
const iName = idx("activity name", "활동 이름");
const iType = idx("activity type", "활동 유형");
const iDist = idx("distance", "거리");
const iMove = idx("moving time", "이동 시간");
const iElev = idx("elevation gain", "고도 상승", "획득 고도");
const iHr = idx("average heart rate", "평균 심박수");
const iMaxHr = idx("max heart rate", "최대 심박수");
const iW = idx("average watts", "weighted average power", "평균 와트");
const num = (v) => {
const n = parseFloat(String(v || "").replace(/,/g, ""));
return Number.isFinite(n) ? n : 0;
};
const out = [];
for (let r = 1; r < rows.length; r++) {
const row = rows[r];
const name = iName >= 0 ? row[iName] : "라이딩";
const date = iDate >= 0 ? parseStravaDate(row[iDate]) : new Date().toISOString().slice(0, 10);
const rawDist = iDist >= 0 ? num(row[iDist]) : 0;
const distKm = rawDist > 400 ? rawDist / 1000 : rawDist;
const rawMove = iMove >= 0 ? num(row[iMove]) : 0;
const movingMin = rawMove > 100 ? rawMove / 60 : rawMove;
const elevM = iElev >= 0 ? num(row[iElev]) : 0;
if (distKm <= 0 && movingMin <= 0) continue;
const id = iId >= 0 && row[iId] ? `csv_${row[iId]}` : `csv_${date}_${r}_${Math.round(distKm * 10)}`;
out.push({
id,
date,
name: name || "라이딩",
type: normalizeType(iType >= 0 ? row[iType] : name),
distKm: Math.round(distKm * 100) / 100,
movingMin: Math.round(movingMin * 10) / 10,
elevM: Math.round(elevM),
avgHr: iHr >= 0 ? Math.round(num(row[iHr])) : 0,
maxHr: iMaxHr >= 0 ? Math.round(num(row[iMaxHr])) : 0,
avgW: iW >= 0 ? Math.round(num(row[iW])) : 0,
source: "csv",
});
}
return out;
}
function haversineKm(lat1, lon1, lat2, lon2) {
const R = 6371;
const toRad = (d) => (d * Math.PI) / 180;
const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function parseGpxActivity(text, filename) {
const doc = new DOMParser().parseFromString(text, "application/xml");
const trkpts = Array.from(doc.getElementsByTagName("trkpt"));
if (!trkpts.length) return null;
const nameEl = doc.getElementsByTagName("name")[0];
const name = (nameEl?.textContent || filename.replace(/\.gpx$/i, "") || "GPX 라이딩").trim();
const typeEl = doc.getElementsByTagName("type")[0];
let distKm = 0, elevM = 0, firstT = null, lastT = null;
let hrSum = 0, hrCnt = 0, hrMax = 0, wSum = 0, wCnt = 0;
let prevLat = null, prevLon = null, prevEle = null;
const rawProfile = [];
for (const pt of trkpts) {
const lat = parseFloat(pt.getAttribute("lat"));
const lon = parseFloat(pt.getAttribute("lon"));
if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
if (prevLat !== null) distKm += haversineKm(prevLat, prevLon, lat, lon);
prevLat = lat; prevLon = lon;
const eleEl = pt.getElementsByTagName("ele")[0];
const ele = eleEl ? parseFloat(eleEl.textContent) : NaN;
if (Number.isFinite(ele)) {
if (prevEle !== null && ele - prevEle > 0.3) elevM += (ele - prevEle);
prevEle = ele;
rawProfile.push({ d: distKm, e: ele });
}
const timeEl = pt.getElementsByTagName("time")[0];
if (timeEl) {
const ms = Date.parse(timeEl.textContent);
if (Number.isFinite(ms)) {
if (firstT === null) firstT = ms;
lastT = ms;
}
}
const hrEl = pt.getElementsByTagNameNS("*", "hr")[0];
if (hrEl) {
const v = parseFloat(hrEl.textContent);
if (Number.isFinite(v) && v > 30) { hrSum += v; hrCnt++; if (v > hrMax) hrMax = v; }
}
const wEl = pt.getElementsByTagNameNS("*", "power")[0];
if (wEl) {
const v = parseFloat(wEl.textContent);
if (Number.isFinite(v) && v > 0) { wSum += v; wCnt++; }
}
}
const step = Math.max(1, Math.floor(rawProfile.length / 60));
const profile = rawProfile.filter((_, i) => i % step === 0 || i === rawProfile.length - 1);
const movingMin = firstT !== null && lastT !== null && lastT > firstT ? (lastT - firstT) / 60000 : 0;
const date = firstT !== null ? new Date(firstT).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
return {
id: `gpx_${date}_${Math.round(distKm * 100)}_${name.slice(0, 10).replace(/\s+/g, "_")}`,
date,
name,
type: normalizeType(typeEl?.textContent || name),
distKm: Math.round(distKm * 100) / 100,
movingMin: Math.round(movingMin * 10) / 10,
elevM: Math.round(elevM),
avgHr: hrCnt ? Math.round(hrSum / hrCnt) : 0,
maxHr: Math.round(hrMax),
avgW: wCnt ? Math.round(wSum / wCnt) : 0,
profile,
source: "gpx",
};
}
async function handleFiles(fileList) {
const files = Array.from(fileList || []);
if (!files.length) return;
const parsed = [];
for (const f of files) {
try {
const text = await f.text();
if (f.name.toLowerCase().endsWith(".csv")) {
parsed.push(...parseCsvActivities(text));
} else if (f.name.toLowerCase().endsWith(".gpx")) {
const item = parseGpxActivity(text, f.name);
if (item) parsed.push(item);
}
} catch (e) {
console.error(e);
}
}
if (!parsed.length) {
toast("인식할 수 있는 CSV·GPX 기록이 없어요.");
return;
}
const replace = getMode() === "sample";
saveCustomRides(parsed, replace);
toast(`${parsed.length}건 불러와서 분석했어요!`);
switchTab("overview");
renderAll();
}
function estimateSegTime(seg) {
const { weight, ftp } = loadSettings();
const riderKg = Math.max(35, Number(weight) || 70);
const baseFtp = Math.max(100, Number(ftp) || 240);
const pdcLive = getLivePdcSummary();
const cpModel = pdcLive.model;
const isMtb = /임도|MTB/.test(`${seg.name} ${seg.ridesRef || ""}`);
const presetKey = isMtb ? "mtb-gravel" : "road";
const bikeKg = isMtb ? 10.5 : 7.8;
const distM = Math.max(100, Number(seg.distKm || 1) * 1000);
const elevM = Math.max(0, Number(seg.elevM || 0));
const grade = elevM / distM;
const pickWattsForSec = (sec) => {
if (cpModel && cpModel.fitted) {
const est = cpModel.cp + cpModel.wPrime / Math.max(1, sec);
return Math.round(Math.max(baseFtp * 0.8, Math.min(baseFtp * 1.6, est)));
}
if (sec <= 360) return Math.round(baseFtp * 1.12);
if (sec <= 900) return Math.round(baseFtp * 1.02);
if (sec <= 1800) return Math.round(baseFtp * 0.96);
return Math.round(baseFtp * 0.88);
};
let watts = Math.round(baseFtp * 0.95);
let sec = distM / Math.max(0.1, solveClimbSpeed(watts, riderKg, bikeKg, grade, presetKey));
for (let k = 0; k < 2; k++) {
watts = pickWattsForSec(sec);
sec = distM / Math.max(0.1, solveClimbSpeed(watts, riderKg, bikeKg, grade, presetKey));
}
return { sec, watts, isMtb };
}
function renderRankings(allRides){
let shown=0;
$$("#segList .seg-row").forEach((row)=>{
const vis=rankRegion==="전국"||row.dataset.reg===rankRegion;row.style.display=vis?"":"none";if(!vis)return;shown++;
const sid=row.dataset.seg;const seg=POPULAR_SEGMENTS.find((x)=>x.id===sid)||null;
const num=row.querySelector(".rank-num");if(num){num.textContent=String(shown);num.className="rank-num"+(shown<=3?" top"+shown:"");}
const estEl=row.querySelector(".seg-est");if(estEl&&seg){const est=estimateSegTime(seg);estEl.textContent=`추정 ${est.watts}W(${est.isMtb?"MTB":"로드"}) · ${fmtDurSec(est.sec)} · 참고 ${seg.refTime||"--:--"}`;}
const mineEl=row.querySelector(".mine");if(mineEl){const mine=localStorage.getItem(KEYS.segPrefix+sid)||"";mineEl.textContent=mine?`내 기록 ${mine}`:"기록 입력";}
});
if($("#segRegionSub"))$("#segRegionSub").textContent=`${rankRegion} ${shown}곳 · 추정파워 예상시간`;
$$("#segList .seg-main").forEach((btn)=>{if(!btn._segBound){btn._segBound=1;btn.addEventListener("click",()=>openSegModal(btn.dataset.segId));}});
}
function openSegModal(segId) {
const seg = POPULAR_SEGMENTS.find((s) => s.id === segId);
if (!seg) return;
editingSegId = segId;
$("#segModalTitle").textContent = seg.name;
$("#segModalMeta").textContent = `${seg.region} · ${seg.distKm}km · +${seg.elevM}m · 평균 ${seg.gradePct}% (참고 ${seg.refTime})`;
$("#segTimeInput").value = localStorage.getItem(KEYS.segPrefix + segId) || "";
$("#segOverlay").classList.add("open");
}
function closeSegModal() {
$("#segOverlay").classList.remove("open");
editingSegId = null;
}
function switchTab(name) {
$$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
$$(".panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${name}`));
const ob = document.getElementById("cardOrderBtn");
if (ob) ob.style.display = name === "board" ? "none" : "";
window.scrollTo({ top: 0, behavior: "instant" });
}
$$(".tab").forEach((t) => t.addEventListener("click", () => switchTab(t.dataset.tab)));
$$("#zoneTabSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
zoneTab = b.dataset.ztab;
$$("#zoneTabSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderZones(filterRides(loadRides()));
}));
$("#lthrInput")?.addEventListener("change", (e) => {
const v = parseFloat(e.target.value);
if (Number.isFinite(v) && v >= 100 && v <= 220) {
localStorage.setItem(KEYS.lthr, String(Math.round(v)));
renderZones(filterRides(loadRides()));
toast(`LTHR ${Math.round(v)} bpm 기준으로 다시 계산했어요.`);
}
});
$("#hrmaxInput")?.addEventListener("change", (e) => {
const v = parseFloat(e.target.value);
if (Number.isFinite(v) && v >= 120 && v <= 240) {
localStorage.setItem(KEYS.hrmax, String(Math.round(v)));
renderZones(filterRides(loadRides()));
toast(`HRmax ${Math.round(v)} bpm 저장했어요.`);
}
});

$$("#radarToggleSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
radarMode = b.dataset.rmode;
$$("#radarToggleSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderRadarChart();
}));
$$("#radarSportSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
radarSport = b.dataset.rsport === "run" ? "run" : "cycle";
try { localStorage.setItem("sa:radar_sport", radarSport); } catch (e) {}
$$("#radarSportSeg .seg-btn").forEach((x) => x.classList.toggle("active", x.dataset.rsport === radarSport));
renderRadarChart();
}));
$$("#pdcUnitSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
pdcUnit = b.dataset.pdcunit;
$$("#pdcUnitSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderPowerCurve(filterRides(loadRides()));renderRadarChart();
}));
$("#pdcEditBtn").addEventListener("click", openPdcModal);
$("#pdcClose").addEventListener("click", closePdcModal);
$("#pdcCancelBtn").addEventListener("click", closePdcModal);
$("#pdcOverlay").addEventListener("click", (e) => { if (e.target.id === "pdcOverlay") closePdcModal(); });
$("#pdcSaveBtn").addEventListener("click", () => {
const next = {};
PDC_DURATIONS.forEach((d) => {
const v = parseFloat($("#pdc-in-" + d.key)?.value);
if (Number.isFinite(v) && v > 0) next[d.key] = Math.round(v);
});
localStorage.setItem(KEYS.pdc, JSON.stringify(next));
closePdcModal();
renderPowerCurve(filterRides(loadRides()));renderRadarChart();
toast("시간별 최대 파워를 저장했어요!");
});
$("#pdcResetBtn").addEventListener("click", () => {
localStorage.removeItem(KEYS.pdc);
renderPowerCurve(filterRides(loadRides()));renderRadarChart();
toast("직접 입력값을 초기화했어요.");
});
$$("#distUnitSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
distUnit = b.dataset.distunit;
$$("#distUnitSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderWeeklyChart(filterRides(loadRides()));
}));
$$("#pwrUnitSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
pwrUnit = b.dataset.pwrunit;
$$("#pwrUnitSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderPowerChart(filterRides(loadRides()));
}));
$$("#efUnitSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
efUnit = b.dataset.efunit;
$$("#efUnitSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderEfficiencyChart(filterRides(loadRides()));
}));
$$("#rankRegionChips .chip").forEach((c) => c.addEventListener("click", () => {
rankRegion = c.dataset.rregion;
$$("#rankRegionChips .chip").forEach((x) => x.classList.toggle("active", x === c));
renderRankings(loadRides());
}));
$$("#uphillModeSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
uphillMode = b.dataset.umode;
renderUphillMode();
}));
$$("#runRegionChips .chip").forEach((c) => c.addEventListener("click", () => {
runRegion = c.dataset.rrun;
renderRunCourses();
}));
$("#runSegInput")?.addEventListener("input", renderRunSegSearch);
$("#segClose").addEventListener("click", closeSegModal);
$("#segOverlay").addEventListener("click", (e) => { if (e.target.id === "segOverlay") closeSegModal(); });
$$("#swimRegionChips .chip").forEach((c)=>c.addEventListener("click",()=>{swimRegion=c.dataset.sregion;renderSwim();}));
$$("#swimTypeChips .chip").forEach((c)=>c.addEventListener("click",()=>{swimType=c.dataset.stype;renderSwim();}));
$("#swimInput")?.addEventListener("input", renderSwim);
$$("#trailRegionChips .chip").forEach((c)=>c.addEventListener("click",()=>{trailRegion=c.dataset.tregion;renderTrail();}));
$("#trailInput")?.addEventListener("input", renderTrail);
$("#segSaveBtn").addEventListener("click", () => {
if (!editingSegId) return;
const val = ($("#segTimeInput").value || "").trim();
if (!val) { toast("기록을 입력해 주세요.(예:24:15)"); return; }
localStorage.setItem(KEYS.segPrefix + editingSegId, val);
closeSegModal();
renderRankings(loadRides());
toast("내 구간 기록을 저장했어요!");
});
$("#segClearBtn").addEventListener("click", () => {
if (!editingSegId) return;
localStorage.removeItem(KEYS.segPrefix + editingSegId);
closeSegModal();
renderRankings(loadRides());
toast("구간 기록을 삭제했어요.");
});
$$("nav.chips:not(#rankRegionChips):not(#runRegionChips):not(#raceTypeChips):not(#rrTypeChips):not(#rideTypeChips) .chip").forEach((c) => {
c.addEventListener("click", () => {
activeFilter = c.dataset.filter;
$$("nav.chips:not(#rankRegionChips):not(#runRegionChips):not(#raceTypeChips):not(#rrTypeChips):not(#rideTypeChips) .chip").forEach((x) => x.classList.toggle("active", x === c));
renderAll();
});
});
$$("#rideTypeChips .chip").forEach((c)=>c.addEventListener("click",()=>{activeFilter = c.dataset.rfilter || "all"; $$("nav.chips:not(#rankRegionChips):not(#runRegionChips):not(#raceTypeChips):not(#rrTypeChips):not(#rideTypeChips) .chip").forEach((x)=>x.classList.toggle("active", x.dataset.filter === activeFilter)); renderAll(); }));
$("#searchInput").addEventListener("input", () => renderRideList(filterRides(loadRides())));
$("#segSearchInput")?.addEventListener("input", renderSegSearch);
$("#fileInput").addEventListener("change", (e) => {
handleFiles(e.target.files);
e.target.value = "";
});
const { age, height, weight, ftp } = loadSettings();
if ($("#ageInput")) $("#ageInput").value = age > 0 ? age : "";
if ($("#heightInput")) $("#heightInput").value = height > 0 ? height : "";
$("#weightInput").value = weight;
$("#ftpInput").value = ftp;
const applyBodySettings = (showToast = false) => {
const av = parseInt($("#ageInput")?.value, 10);
const hv = parseFloat($("#heightInput")?.value);
const wv = parseFloat($("#weightInput")?.value);
const fv = parseFloat($("#ftpInput")?.value);
if (Number.isFinite(av) && av >= 12 && av <= 95) localStorage.setItem(KEYS.age, String(av));
if (Number.isFinite(hv) && hv >= 100 && hv <= 230) localStorage.setItem(KEYS.height, String(Math.round(hv * 10) / 10));
if (Number.isFinite(wv) && wv >= 30 && wv <= 180) localStorage.setItem(KEYS.weight, String(Math.round(wv * 10) / 10));
if (Number.isFinite(fv) && fv >= 50 && fv <= 600) localStorage.setItem(KEYS.ftp, String(Math.round(fv)));

renderAll();
if (showToast) toast("신체 · 나이 · FTP 기준값을 저장했어요!");
};
["prefLang", "prefUnit", "prefCountry", "prefTz"].forEach((id) => {
$("#" + id)?.addEventListener("change", () => {
const lang = $("#prefLang")?.value || "ko";
const unit = $("#prefUnit")?.value || "metric";
const country = $("#prefCountry")?.value || "KR";
const tz = $("#prefTz")?.value || "auto";
savePrefs({ lang, unit, country, tz });
if ($("#kpiDist")) delete $("#kpiDist").dataset.km;
if ($("#kpiElev")) delete $("#kpiElev").dataset.m;
renderAll();
toast((I18N[lang] || I18N.ko).savedMsg);
});
});
const saveRrName = () => {
const v = ($("#rrNameInput")?.value || "").trim();
try {
if (v) localStorage.setItem("sa:my_name", v);
else localStorage.removeItem("sa:my_name");
} catch {}
return v;
};
$("#rrNameInput")?.addEventListener("input", () => {
saveRrName();
renderRaceResults();
});
$("#rrSaveNameBtn")?.addEventListener("click", () => {
const v = saveRrName();
renderRaceResults();
if (!v) { toast("선수 이름을 먼저 입력해 주세요."); return; }
if (loadStoredRacesForResults().length) toast(`'${v}' 저장했어요. 대회 순위에서 내 기록을 ★ (나)로 강조해 드려요.`);
else toast(`'${v}' 이름을 저장했어요. 대회 기록을 불러오면 내 기록이 자동으로 강조돼요.`);
});
$("#rrRaceSelect")?.addEventListener("change", (e) => {
rrRaceIdx = parseInt(e.target.value, 10) || 0;
rrCatIdx = 0;
renderRaceResults();
});
$("#rrCatSelect")?.addEventListener("change", (e) => {
rrCatIdx = parseInt(e.target.value, 10) || 0;
renderRaceResults();
});
$$("#rrTypeChips .chip").forEach((c) => c.addEventListener("click", () => {
rrTypeFilter = c.dataset.rrtype || "all";
$$("#rrTypeChips .chip").forEach((x) => x.classList.toggle("active", x === c));
rrRaceIdx = 0;
rrCatIdx = 0;
renderRaceResults();
}));
$$("#raceYearSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
raceCalYear = b.dataset.ryear;
$$("#raceYearSeg .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
renderRaceCalendar();
}));
$$("#raceTypeChips .chip").forEach((c) => c.addEventListener("click", () => {
raceCalType = c.dataset.rtype;
$$("#raceTypeChips .chip").forEach((x) => x.classList.toggle("active", x === c));
renderRaceCalendar();
}));
$$("#planModeSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
localStorage.setItem("sa:plan_mode", b.dataset.pmode);
renderTrainingPlan();
}));
$$("#planSportSeg .seg-btn").forEach((b) => b.addEventListener("click", () => {
localStorage.setItem("sa:plan_sport", b.dataset.psport);
renderTrainingPlan();
}));
$("#saveBodyBtn")?.addEventListener("click", () => applyBodySettings(true));
$("#saveInbodyBtn")?.addEventListener("click", () => {
const num = (id) => { const v = parseFloat($(id)?.value); return Number.isFinite(v) ? v : null; };
const obj = {
age: num("#ibAge"),
sex: $("#ibSex")?.value === "F" ? "F" : "M",
smm: num("#ibSmm"),
pbf: num("#ibPbf"),
vf: num("#ibVf"),
bmr: num("#ibBmr"),
bmi: num("#ibBmi"),
score: num("#ibScore"),
updated_at: new Date().toISOString().slice(0, 10),
};
const effAgeSave = obj.age && obj.age >= 12 && obj.age <= 95
? Math.round(obj.age)
: (Number(localStorage.getItem(KEYS.age) || 0) >= 12 ? Math.round(Number(localStorage.getItem(KEYS.age))) : null);
if (effAgeSave) {
obj.age = effAgeSave;
localStorage.setItem(KEYS.age, String(effAgeSave));
if ($("#ageInput")) $("#ageInput").value = String(effAgeSave);
}
localStorage.setItem(KEYS.inbody, JSON.stringify(obj));
renderInbodyCoach();
renderTrainingPlan();
toast("인바디 정보 저장 · 식단/운동 분석 완료!");
});
$("#ageInput")?.addEventListener("change", () => applyBodySettings(false));
$("#heightInput")?.addEventListener("change", () => applyBodySettings(false));
$("#weightInput").addEventListener("change", () => applyBodySettings(false));
$("#ftpInput").addEventListener("change", () => applyBodySettings(false));
$("#loadSampleBtn").addEventListener("click", () => {
askConfirm("예시 데이터 불러오기", "현재 저장된 기록을 지우고 화면 확인용 예시 데이터 12건으로 바꿀까요?", () => {
clearStoredRidesOnly();
localStorage.setItem(KEYS.mode, "sample");
renderAll();
toast("예시 데이터를 불러왔어요.");
});
});
$("#clearAllBtn").addEventListener("click", () => {
askConfirm("기록 모두 비우기", "저장된 라이딩 기록을 전부 삭제할까요?되돌릴 수 없어요.", () => {
clearStoredRidesOnly();
localStorage.setItem(KEYS.mode, "custom");
renderAll();
toast("모든 기록을 비웠어요.");
});
});
$("#detailClose").addEventListener("click", closeDetail);
$("#detailOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeDetail(); });
$("#detailDelete").addEventListener("click", () => {
if (!detailRideId) return;
const id = detailRideId;
closeDetail();
askConfirm("기록 삭제", "이 라이딩 기록을 삭제할까요?", () => {
deleteOneRide(id);
renderAll();
toast("기록을 삭제했어요.");
});
});
$("#confirmClose").addEventListener("click", closeConfirm);
$("#confirmCancel").addEventListener("click", closeConfirm);
$("#confirmOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeConfirm(); });
$("#confirmOk").addEventListener("click", () => {
const fn = confirmCallback;
closeConfirm();
if (fn) fn();
});

// ==== 웹(PWA) 데이터 백업 · 복원 (localStorage의 sa:* 항목 전체) ====
function collectBackupData(){
const data ={};
try{for(let i =0;i <localStorage.length;i++){const k =localStorage.key(i);if(k &&k.indexOf("sa:")===0 &&k !== "sa:strava_auth"){const v =localStorage.getItem(k);if(typeof v === "string")data[k]=v;}}}catch{}
return{app:"strava-analyzer-web",version:1,exportedAt:new Date().toISOString(),data};
}
function downloadBackup(){
let payload;
try{payload =collectBackupData();}catch(e){toast("백업 데이터를 읽지 못했어요.");return;}
const n =Object.keys(payload.data).length;
if(!n){toast("저장된 데이터가 없어요.");return;}
const blob =new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
const url =URL.createObjectURL(blob);
const d =new Date();
const stamp =`${d.getFullYear()}${String(d.getMonth() +1).padStart(2,"0")}${String(d.getDate()).padStart(2,"0")}-${String(d.getHours()).padStart(2,"0")}${String(d.getMinutes()).padStart(2,"0")}`;
const a =document.createElement("a");
a.href =url;a.download =`strava-analyzer-backup-${stamp}.json`;
document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>{try{URL.revokeObjectURL(url);}catch{}},1500);
toast(`백업 파일을 내려받았어요 (${n}개 항목)`);
}
function restoreBackupText(text){
let obj;
try{obj =JSON.parse(text);}catch{toast("JSON 파일을 읽을 수 없어요.");return;}
let data =null;
if(obj &&typeof obj === "object"){
if(obj.data &&typeof obj.data === "object")data =obj.data;
else if(typeof obj["sa:mode"] === "string" ||typeof obj["sa:ride_ids"] === "string")data =obj;
}
if(!data){toast("스트라바 분석기 백업 파일이 아니에요.");return;}
const keys =Object.keys(data).filter((k)=>k.indexOf("sa:")===0 &&k !== "sa:strava_auth" &&typeof data[k] === "string");
if(!keys.length){toast("복원할 데이터가 비어 있어요.");return;}
askConfirm("백업 복원",`이 브라우저에 저장된 데이터를 모두 지우고 백업 파일의 ${keys.length}개 항목으로 되돌릴까요?`,()=>{
try{
const del =[];
for(let i =0;i <localStorage.length;i++){const k =localStorage.key(i);if(k &&k.indexOf("sa:")===0 &&k !== "sa:strava_auth")del.push(k);}
del.forEach((k)=>localStorage.removeItem(k));
keys.forEach((k)=>localStorage.setItem(k,data[k]));
toast("백업을 복원했어요. 화면을 새로고침합니다.");
setTimeout(()=>location.reload(),700);
}catch(e){toast("복원 중 문제가 생겼어요.");}
});
}
$("#backupDownloadBtn")?.addEventListener("click", downloadBackup);
$("#syncExportBtn")?.addEventListener("click", downloadBackup);
$("#syncImportBtn")?.addEventListener("click", () => { const inp = $("#syncFileInput"); if (inp) { inp.value = ""; inp.click(); } });
$("#syncFileInput")?.addEventListener("change", (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const reader = new FileReader(); reader.onload = () => { mergeBackupText(String(reader.result || "")); }; reader.readAsText(f); e.target.value = ""; });

$("#syncStravaBtn")?.addEventListener("click",()=>{ try { const card = $("#stravaOauthCard"); if(card) card.scrollIntoView({block:"start"}); const btn = [...document.querySelectorAll("#stravaOauthBody button, #stravaOauthCard button")].find((b)=>/새 기록/.test(b.textContent || "")); if(btn){ btn.click(); toast("스트라바 새 기록 동기화를 시작했어요."); } else { toast("스트라바 자동 연동 카드에서 먼저 연결해 주세요."); } } catch(e){ toast("스트라바 동기화를 시작하지 못했어요."); } });

$("#backupRestoreBtn")?.addEventListener("click", ()=>{const inp =$("#backupFileInput");if(inp){inp.value ="";inp.click();}});
$("#backupFileInput")?.addEventListener("change", (e)=>{
const f =e.target.files &&e.target.files[0];
if(!f)return;
const reader =new FileReader();
reader.onload =()=>{restoreBackupText(String(reader.result ||""));};
reader.onerror =()=>{toast("파일을 읽지 못했어요.");};
reader.readAsText(f);
});

// ==== 스트라바 OAuth 자동 연동(strava-oauth.js)용 연결 고리 · 청크 저장 ====
// 기존 기록을 읽어 병합한 뒤 sa:rides_b0..b5 청크로 다시 저장한다. 실패하면 원래 상태로 되돌린다.
function replaceAllStoredRides(rides){
const list =Array.isArray(rides)?rides:[];
const totalLen =list.reduce((s,r)=>s +JSON.stringify(r).length +1,0);
const cap =Math.max(30000,Math.ceil(totalLen / 5) +1000);
const chunks =[];let cur =[],len =2;
for(const r of list){const str =JSON.stringify(r);if(cur.length &&len +str.length +1 >cap){chunks.push(cur);cur =[];len =2;}
cur.push(r);len +=str.length +1;}
if(cur.length)chunks.push(cur);
while(chunks.length >6){const extra =chunks.pop();chunks[chunks.length -1] =chunks[chunks.length -1].concat(extra);}
const out =chunks.map((c)=>JSON.stringify(c));
const snapshot ={};const snapKeys =[];
const snap =(k)=>{const v =localStorage.getItem(k);if(v !==null){snapshot[k]=v;snapKeys.push(k);}};
snap(KEYS.mode);snap(KEYS.ids);snap(KEYS.bulk);for(let i =0;i <10;i++)snap("sa:rides_b" +i);
let oldIds =[];try{oldIds =JSON.parse(localStorage.getItem(KEYS.ids)||"[]");}catch{oldIds =[];}
if(Array.isArray(oldIds))for(const id of oldIds)snap(KEYS.prefix +id);
try{
clearStoredRidesOnly();
for(let i =6;i <10;i++)localStorage.removeItem("sa:rides_b" +i);
out.forEach((s,i)=>localStorage.setItem("sa:rides_b" +i,s));
localStorage.setItem(KEYS.mode,"custom");
}catch(e){
for(let i =0;i <12;i++)localStorage.removeItem("sa:rides_b" +i);
localStorage.removeItem(KEYS.bulk);localStorage.removeItem(KEYS.ids);localStorage.removeItem(KEYS.mode);
snapKeys.forEach((k)=>{try{localStorage.setItem(k,snapshot[k]);}catch{}});
throw e;
}
return list.length;
}
window.StravaApp ={loadRides,getMode,replaceAllRides:replaceAllStoredRides,renderAll,switchTab,toast,askConfirm,normalizeType};
renderAll();
})();
// ==== 그래프 가로 이동: 슬라이더(range) → 버튼 페이저(◀ 이전 · 진행 바 · 다음 ▶) ====
// 폰에서 슬라이더를 옆으로 밀면 앱 사이드 메뉴가 열리는 문제를 막기 위해
// 모든 차트 이동 슬라이더를 숨기고, 바로 뒤에 붙는 페이저(이전 · 진행 바 · 다음)를 자동 생성한다.
// 진행 바는 포인터 드래그(setPointerCapture + requestAnimationFrame 스로틀)와 클릭 점프·키보드 조작을 모두 지원한다.
(function upgradeChartPagers() {
  const INPUT_SEL = 'input[type="range"].chart-drag, input[type="range"].vo2-chart-drag, input[type="range"].ef-chart-drag';
  const SCROLL_SEL = '.chart-scroll, .vo2-chart-scroll, .ef-chart-scroll';
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;

  function raf(fn) {
    return typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16);
  }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function fireInput(input) {
    let ev;
    try { ev = new Event('input', { bubbles: true }); }
    catch (e) {
      try { ev = document.createEvent('Event'); ev.initEvent('input', true, false); }
      catch (e2) { return; }
    }
    input.dispatchEvent(ev);
  }
  function findScroller(input) {
    let sib = input.previousElementSibling;
    while (sib) {
      if (sib.matches && sib.matches(SCROLL_SEL)) return sib;
      if (sib.querySelector) {
        const inner = sib.querySelector(SCROLL_SEL);
        if (inner) return inner;
      }
      sib = sib.previousElementSibling;
    }
    const parent = input.parentElement;
    return parent && parent.querySelector ? parent.querySelector(SCROLL_SEL) : null;
  }
  // 기존 range 슬라이더는 어떤 경로로든 즉시 숨긴다 (styles.css의 !important 규칙과 이중 안전장치)
  function hideInput(input) {
    input.style.display = 'none';
    input.style.visibility = 'hidden';
    input.style.height = '0';
    input.style.margin = '0';
    input.style.padding = '0';
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;
    if (input.dataset) input.dataset.cpUpgraded = '1';
  }

  // 살아 있는 페이저의 표시 상태를 한꺼번에 다시 계산 (탭 전환·화면 회전·리사이즈·늦은 레이아웃 대응)
  const controllers = [];
  let refreshPending = false;
  let refreshTimer = 0;
  function refreshAll() {
    for (let i = controllers.length - 1; i >= 0; i--) {
      const c = controllers[i];
      if (!c.pager || !c.pager.parentNode) { controllers.splice(i, 1); continue; }
      try { c.update(); } catch (e) {}
    }
  }
  function scheduleRefresh() {
    if (refreshPending) return;
    refreshPending = true;
    raf(function () {
      refreshPending = false;
      refreshAll();
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshAll, 120);
    });
  }

  // 같은 host에 중복 페이저가 남지 않도록 정리하고, 주인 input이 사라진 페이저는 제거
  function cleanupPagers() {
    const all = document.querySelectorAll('.chart-pager');
    for (let i = all.length - 1; i >= 0; i--) {
      const p = all[i];
      const inp = p._cpInput;
      if (!inp || inp.parentNode !== p.parentNode) {
        if (p.parentNode) p.parentNode.removeChild(p);
        continue;
      }
      for (let j = i - 1; j >= 0; j--) {
        const q = all[j];
        if (q._cpInput === inp && q.parentNode === p.parentNode) {
          if (q.parentNode) q.parentNode.removeChild(q);
        }
      }
    }
  }

  function upgradeInput(input) {
    if (!input || !input.parentNode) return;
    const host = input.parentNode;
    // 1) 기존 range 슬라이더는 페이저 유무와 관계없이 항상 숨긴다
    hideInput(input);
    // 2) 같은 host에 이 input의 페이저가 이미 있으면 그대로 두고 끝낸다 (중복은 cleanupPagers가 정리)
    const siblings = host.querySelectorAll('.chart-pager');
    for (let i = 0; i < siblings.length; i++) {
      if (siblings[i]._cpInput === input) return;
    }
    const sc = findScroller(input);
    if (!sc) return;

    const label = input.getAttribute('aria-label') || '그래프 가로 이동';
    const pager = document.createElement('div');
    pager.className = 'chart-pager';
    if (/(^|\s)ef-chart-drag(\s|$)/.test(input.className || '')) pager.setAttribute('data-tone', 'green');
    pager.setAttribute('role', 'group');
    pager.setAttribute('aria-label', label);

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'cp-btn cp-prev';
    prevBtn.textContent = '◀ 이전';
    prevBtn.setAttribute('aria-label', label + ' 이전');

    const track = document.createElement('div');
    track.className = 'cp-track';
    track.setAttribute('role', 'slider');
    track.setAttribute('tabindex', '0');
    track.setAttribute('aria-label', label);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', '0');
    const fill = document.createElement('div');
    fill.className = 'cp-fill';
    track.appendChild(fill);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'cp-btn cp-next';
    nextBtn.textContent = '다음 ▶';
    nextBtn.setAttribute('aria-label', label + ' 다음');

    pager.appendChild(prevBtn);
    pager.appendChild(track);
    pager.appendChild(nextBtn);
    pager._cpInput = input;
    input.parentNode.insertBefore(pager, input.nextSibling);

    const maxScroll = () => Math.max(0, sc.scrollWidth - sc.clientWidth);
    const paint = (pct) => {
      const pctInt = Math.round(clamp(pct, 0, 100));
      fill.style.width = pctInt + '%';
      track.setAttribute('aria-valuenow', String(pctInt));
    };
    const update = () => {
      const max = maxScroll();
      const hasOverflow = max > 1;
      pager.style.display = hasOverflow ? '' : 'none';
      const pct = hasOverflow ? clamp(sc.scrollLeft / max, 0, 1) : 0;
      paint(pct * 100);
      prevBtn.disabled = !hasOverflow || sc.scrollLeft <= 1;
      nextBtn.disabled = !hasOverflow || sc.scrollLeft >= max - 1;
    };
    const goToPct = (pct) => {
      const max = maxScroll();
      if (max <= 0) return;
      input.value = String(clamp(Math.round(pct), 0, 100));
      fireInput(input);
      update();
    };
    const page = (dir) => {
      const max = maxScroll();
      if (max <= 0) return;
      const step = Math.max(48, sc.clientWidth * 0.8);
      const target = clamp(sc.scrollLeft + dir * step, 0, max);
      goToPct((target / max) * 100);
    };

    prevBtn.addEventListener('click', () => page(-1));
    nextBtn.addEventListener('click', () => page(1));

    // ---- 포인터 드래그 (setPointerCapture + rAF 스로틀, 60fps) ----
    // 터치 전용 이벤트는 따로 붙이지 않는다 — Pointer Events 하나로 마우스·터치·펜을 모두 처리한다.
    let dragId = null;
    let dragRect = null;
    let dragMax = 0;
    let dragX = null;
    let dragRaf = 0;
    let pointerTs = 0;

    const applyDrag = () => {
      if (dragX === null || !dragRect || !dragRect.width) return;
      const pct = clamp(((dragX - dragRect.left) / dragRect.width) * 100, 0, 100);
      if (dragMax > 0) {
        const target = (pct / 100) * dragMax;
        sc.scrollLeft = target;
        prevBtn.disabled = target <= 1;
        nextBtn.disabled = target >= dragMax - 1;
      }
      paint(pct);
    };
    const runDragFrame = () => {
      dragRaf = 0;
      if (dragId === null) return;
      applyDrag();
    };
    const scheduleDrag = () => {
      if (!dragRaf) dragRaf = raf(runDragFrame);
    };
    const endDrag = (e) => {
      if (dragId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== dragId) return;
      const id = dragId;
      if (dragRaf) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(dragRaf);
        clearTimeout(dragRaf);
        dragRaf = 0;
        applyDrag();
      }
      dragId = null;
      dragX = null;
      try {
        if (track.releasePointerCapture && track.hasPointerCapture && track.hasPointerCapture(id)) track.releasePointerCapture(id);
      } catch (err) {}
      track.classList.remove('cp-dragging');
      update();
    };

    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (dragId !== null) return;
      pointerTs = Date.now ? Date.now() : new Date().getTime();
      dragRect = track.getBoundingClientRect();
      dragMax = maxScroll();
      if (dragMax <= 0 || !dragRect.width) return;
      dragId = e.pointerId;
      dragX = e.clientX;
      try { if (track.setPointerCapture) track.setPointerCapture(e.pointerId); } catch (err) {}
      track.classList.add('cp-dragging');
      scheduleDrag();
    });
    track.addEventListener('pointermove', (e) => {
      if (dragId === null || e.pointerId !== dragId) return;
      dragX = e.clientX;
      scheduleDrag();
    });
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('lostpointercapture', endDrag);

    // 클릭(키보드·보조기기·합성 클릭 포함)은 클릭 위치로 점프. 실제 포인터 클릭은 pointerdown에서 이미 이동했다.
    track.addEventListener('click', (e) => {
      const now = Date.now ? Date.now() : new Date().getTime();
      if (now - pointerTs < 700) { pointerTs = 0; return; }
      const rect = track.getBoundingClientRect();
      if (!rect || !rect.width) return;
      goToPct(((e.clientX - rect.left) / rect.width) * 100);
    });
    track.addEventListener('keydown', (e) => {
      const cur = parseFloat(input.value) || 0;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToPct(cur - 10); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goToPct(cur + 10); }
      else if (e.key === 'Home') { e.preventDefault(); goToPct(0); }
      else if (e.key === 'End') { e.preventDefault(); goToPct(100); }
    });
    sc.addEventListener('scroll', update, { passive: true });
    if (typeof ResizeObserver === 'function') {
      try { new ResizeObserver(update).observe(sc); } catch (e) {}
    } else if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('resize', update, { passive: true });
    }
    if (typeof IntersectionObserver === 'function') {
      try {
        new IntersectionObserver((entries) => {
          for (let i = 0; i < entries.length; i++) if (entries[i].isIntersecting) scheduleRefresh();
        }).observe(sc);
      } catch (e) {}
    }
    controllers.push({ pager: pager, update: update });
    raf(update);
    setTimeout(update, 60);
    setTimeout(update, 250);
    setTimeout(update, 600);
  }

  function upgradeAll() {
    cleanupPagers();
    const inputs = document.querySelectorAll(INPUT_SEL);
    for (let i = 0; i < inputs.length; i++) upgradeInput(inputs[i]);
    cleanupPagers();
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    raf(() => { scheduled = false; upgradeAll(); });
  }

  if (typeof MutationObserver === 'function' && document.body) {
    try {
      new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  upgradeAll();
  schedule();
  if (typeof document.addEventListener === 'function') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule);
    else document.addEventListener('DOMContentLoaded', schedule, { once: true });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) scheduleRefresh(); });
    document.addEventListener('click', scheduleRefresh, true);
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('load', schedule, { once: true });
    window.addEventListener('pageshow', scheduleRefresh);
    window.addEventListener('resize', scheduleRefresh, { passive: true });
    window.addEventListener('orientationchange', scheduleRefresh, { passive: true });
  }
})();

/* 카드 번호·순서 */
(function(){var K="sa:card_order",TN={overview:"요약",rides:"기록",races:"대회일정",uphill:"구간검색기",import:"불러오기",board:"게시판"},P=Array.prototype.slice.call(document.querySelectorAll(".panel")).filter(function(p){return p.id!=="panel-board"}),D={},U={},tt=0,cp=null;if(!P.length)return;
function eh(s){return String(s).replace(/[&<>"]/g,function(m){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]})}
function ttl(c){var t=c.querySelector(".card-title"),b=t?t.querySelector(".card-num"):null,s=t?t.textContent:"";if(b)s=s.replace(b.textContent,"");try{s=s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu,"")}catch(e){}s=s.replace(/\s+/g," ").trim();return s||"카드"}
function pn(p){return p.id.replace("panel-","")}
function cs(p){return Array.prototype.slice.call(p.querySelectorAll(".card"))}
function slug(s){return s.replace(/[^0-9A-Za-z가-힣]+/g,"-").replace(/^-+|-+$/g,"")}
P.forEach(function(p){D[pn(p)]=cs(p).map(function(c){var v=c.getAttribute("data-card-id");if(v){U[v]=1;return v}var b=c.id||pn(p)+"-"+slug(ttl(c)),n=1;v=b;if(!c.id){while(U[v]){n++;v=b+"-"+n}}U[v]=1;c.setAttribute("data-card-id",v);return v})});
function lo(){try{var o=JSON.parse(localStorage.getItem(K)||"{}");return o&&typeof o==="object"&&!Array.isArray(o)?o:{}}catch(e){return{}}}
function so(o){try{localStorage.setItem(K,JSON.stringify(o||{}))}catch(e){}}
function ap(p,st){var n=pn(p),C=cs(p);if(!C.length)return[];var H={},S={},F=[];C.forEach(function(c){H[c.getAttribute("data-card-id")]=c});var W=st&&Array.isArray(st[n])?st[n]:[];W.concat(D[n]).forEach(function(id){if(H[id]&&!S[id]){S[id]=1;F.push(id)}});var pa=C[0].parentElement;if(pa&&C.every(function(c){return c.parentElement===pa})&&pa.children.length===C.length)F.forEach(function(id){pa.appendChild(H[id])});F.forEach(function(id,i){var c=H[id],t=c.querySelector(".card-title");c.setAttribute("data-order",String(i+1));if(!t)return;var b=t.querySelector(".card-num");if(!b){b=document.createElement("span");b.className="card-num";t.insertBefore(b,t.firstChild)}b.textContent=String(i+1)});return F}
function aa(st){P.forEach(function(p){ap(p,st)})}
aa(lo());
var OV=document.getElementById("cardOrderOverlay"),L=document.getElementById("cardOrderList"),TL=document.getElementById("cardOrderTabName");
function cur(){return document.querySelector(".panel.active")||P[0]}
function rl(p){if(!L||!p)return;var C=cs(p);L.innerHTML=C.map(function(c,i){var id=c.getAttribute("data-card-id"),t=eh(ttl(c));return'<li class="co-item" data-card-id="'+id+'"><span class="card-num">'+(i+1)+'</span><span class="co-title">'+t+'</span><span class="co-btns"><button type="button" class="co-move" data-dir="-1" aria-label="'+t+' 위로"'+(i===0?" disabled":"")+'>▲</button><button type="button" class="co-move" data-dir="1" aria-label="'+t+' 아래로"'+(i===C.length-1?" disabled":"")+'>▼</button></span></li>'}).join("")}
function ts(m){var el=document.getElementById("toast");if(!el)return;el.textContent=m;el.classList.add("show");clearTimeout(tt);tt=setTimeout(function(){el.classList.remove("show")},2200)}
function op(){if(!OV)return;var a=document.querySelector(".panel.active");if(a&&a.id==="panel-board"){ts("게시판 탭은 안내 화면이라 카드 순서를 바꿀 수 없어요.");return}cp=cur();var n=pn(cp);if(TL)TL.textContent=(TN[n]||n)+" 탭";rl(cp);OV.classList.add("open")}
function cl(){if(OV)OV.classList.remove("open")}
var ob=document.getElementById("cardOrderBtn");if(ob)ob.addEventListener("click",op);
var cb=document.getElementById("cardOrderClose");if(cb)cb.addEventListener("click",cl);
var db=document.getElementById("cardOrderDone");if(db)db.addEventListener("click",cl);
if(OV)OV.addEventListener("click",function(e){if(e.target===OV)cl()});
if(L)L.addEventListener("click",function(e){var b=e.target&&e.target.closest?e.target.closest(".co-move"):null;if(!b||b.disabled)return;var r=b.closest(".co-item");if(!r)return;var p=cp||cur(),o=cs(p).map(function(c){return c.getAttribute("data-card-id")}),id=r.getAttribute("data-card-id"),i=o.indexOf(id),j=i+parseInt(b.getAttribute("data-dir"),10);if(i<0||j<0||j>=o.length)return;o[i]=o[j];o[j]=id;var st=lo();st[pn(p)]=o;so(st);ap(p,st);rl(p);var nr=L.querySelector('[data-card-id="'+id+'"]');if(nr){nr.classList.add("moved");try{nr.scrollIntoView({block:"nearest"})}catch(x){}}});
var rb=document.getElementById("cardOrderReset");if(rb)rb.addEventListener("click",function(){try{localStorage.removeItem(K)}catch(e){}aa({});if(cp)rl(cp);ts("카드 순서를 기본 순서로 되돌렸어요.")});
})();
