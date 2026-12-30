/* ============================================================================
   던전 슬래시 — 공유 HD 아트 모듈 (ds_art.js)
   게임 미니앱의 실제 렌더러(h_art.js · x_items.js · p4b_render.js · p5_ui.js · x_icons.js)를
   웹(hof.html · auction.html)에서 그대로 재사용해, 게임 안과 100% 같은 7.2등신 HD 캐릭터 ·
   주무기/보조무기 스프라이트 · +5강 티어 오라 · 48px 장비 아이콘을 그린다.
   (work/auction/gen_ds_art.py 가 work/pixel-diablo/build/* 에서 자동 추출 — 게임 빌드와 같은 원본)
   웹 전역: drawPaperdoll(canvas, p) · iconCanvas(key) · itemIconKey(item) · hartChar · evoCodeOf … */
'use strict';
/* ---- 웹 실행용 최소 심(shim): 게임 전역 중 렌더링에 필요한 것만 ---- */
var G = { time: 0, p: null };
var SPR = {};
var WMETA = {};
function clamp(v,a,b){ return v<a?a:v>b?b:v; }
function r1(v){ return Math.round(v*10)/10; }
function iconCanvas(n){ return null; }
var DS_ART = { ready: false, error: '' };

/* ================= x_items.js (장비 정의·등급·강화 계산) ================= */
/* ---------- 장비: 모든 수치 완전 랜덤 ---------- */
const RARITY=[
 {n:'일반',c:'#e6e0d4',cls:'r0',mult:1,affix:1,val:1},
 {n:'마법',c:'#6fa8ff',cls:'r1',mult:1.25,affix:2,val:1.3},
 {n:'희귀',c:'#ffd84a',cls:'r2',mult:1.6,affix:3,val:1.7},
 {n:'전설',c:'#ff9636',cls:'r3',mult:2.1,affix:4,val:2.2}
];
const AF={
 atk:{n:'공격력',u:'',v:(f,m)=>Math.max(1,Math.round(rnd(1,3.2+f*0.8)*m)),pre:['피에 굶주린','날카로운','잔혹한','파괴의'],suf:'분노'},
 hp:{n:'최대 체력',u:'',v:(f,m)=>Math.max(3,Math.round(rnd(6,16+f*4.2)*m)),pre:['거인의','강인한','불굴의'],suf:'곰'},
 crit:{n:'치명타 확률',u:'%',v:(f,m)=>Math.max(.5,r1(rnd(1,3.4)*m)),pre:['번개 같은','예리한','매서운'],suf:'매'},
 critd:{n:'치명타 피해',u:'%',v:(f,m)=>Math.round(rnd(5,14)*m),pre:['파멸의','맹렬한'],suf:'재앙'},
 leech:{n:'생명력 흡수',u:'%',v:(f,m)=>Math.max(.2,r1(rnd(.4,1.9)*m)),pre:['핏빛의','피의'],suf:'생명력 흡수'},
 ml:{n:'마나 흡수',u:'%',v:(f,m)=>Math.max(.2,r1(rnd(.3,1.8)*m)),pre:['비전의','푸른','마력의'],suf:'마나 흡수'},
 aspd:{n:'공격속도',u:'%',v:(f,m)=>Math.max(.5,r1(rnd(2,5.5)*m)),pre:['광속의','재빠른'],suf:'광풍'},
 mspd:{n:'이동속도',u:'%',v:(f,m)=>Math.max(.5,r1(rnd(1,3.6)*m)),pre:['바람의','날렵한'],suf:'질풍'},
 cdr:{n:'쿨타임 감소',u:'%',v:(f,m)=>Math.max(.5,r1(rnd(1,3.8)*m)),pre:['현자의','고대의'],suf:'지혜'},
 def:{n:'방어력',u:'',v:(f,m)=>Math.max(1,Math.round(rnd(1,3.4+f*0.6)*m)),pre:['철벽의','묵직한'],suf:'수호'},
 gold:{n:'골드 획득',u:'%',v:(f,m)=>Math.round(rnd(4,13)*m),pre:['탐욕스러운','황금의'],suf:'탐욕'},
 kb:{n:'넉백',u:'',v:(f,m)=>Math.max(3,Math.round((rnd(6,11)+f*1.3)*m)),pre:['묵직한','강타의','질풍의'],suf:'충격'}
};
const AFKEYS=Object.keys(AF);
/* 부위별 접사 가중치: 이동속도(mspd)·쿨타임 감소(cdr)는 신발·목걸이·반지·무기 쪽에서 더 잘 나온다 */
const AFF_WEIGHT={boots:{mspd:3},amulet:{mspd:2,cdr:2,ml:2},ring:{mspd:2,cdr:2,ml:2},main:{cdr:2,kb:2,ml:2},offhand:{cdr:2,ml:2},helm:{cdr:2,ml:1},chest:{cdr:1},pants:{mspd:1}};
function affPool(slot,exclude){
  let pool=AFKEYS.filter(k=>!exclude||!(k in exclude));
  if(slot!=='main') pool=pool.filter(k=>k!=='kb');   // 넉백은 주무기 전용 옵션
  const w=AFF_WEIGHT[slot]||{};
  for(const k in w){ if(pool.indexOf(k)>=0){ for(let i=1;i<w[k];i++) pool.push(k); } }
  return pool;
}
function affPick(pool){ return pool.splice((Math.random()*pool.length)|0,1)[0]; }
const SLOTS={
 helm:{n:'머리',icon:'helm',mats:['가죽','철제','룬빛','고대의','낡은'],
   names:['투구','카울','서클릿','모자'],
   base:f=>({def:r1(rnd(1+f*0.3,2.5+f*0.7)),hp:Math.round(rnd(5+f*2,13+f*4))}),
   legend:['왕의 철관','망자의 투구','불꽃의 서클릿']},
 chest:{n:'가슴',icon:'chest',mats:['가죽','사슬','판금','용비늘','낡은'],
   names:['흉갑','갑옷','로브','경갑'],
   base:f=>({def:r1(rnd(1.5+f*0.5,3.5+f*1.0)),hp:Math.round(rnd(8+f*3,20+f*5.5))}),
   legend:['영원한 수의','용비늘 갑주','고대 왕의 판금','피로 벼려낸 판금']},
 main:{n:'주무기',icon:'main',mats:['녹슨','강철','흑요석','룬빛','은빛','고대의'],
   /* 직업군(전사/마법사/궁수) 1:1:1 균등 드롭 — makeItem이 직업군을 먼저 1/3로 뽑고 그 풀 안에서만 이름을 고른다 */
   namesByClass:{
     warrior:['검','대검','도끼','단검','창','철퇴','망치','할버드'],
     mage:['지팡이','완드','대지팡이','룬 지팡이','스태프','수정 지팡이'],
     archer:['활','장궁','단궁','복합궁','곡궁','사냥 활']
   },
   base:f=>({atk:r1(rnd(3+f*0.9,6.5+f*1.5))}),
   legendByClass:{
     warrior:['아라크노스의 송곳니','불꽃심장 대검','망자의 왕검','황혼의 비수','심연을 가른 검','폭풍의 도끼','천벌의 철퇴','심연의 창'],
     mage:['별빛 지팡이','공허의 대지팡이','태양불꽃 완드','서리왕관 지팡이','비전의 현자 지팡이','천상의 룬 스태프'],
     archer:['달의 장궁','폭풍매 장궁','그림자 사냥활','여명의 신궁','천둥시위 활','유성의 복합궁']
   }},
 offhand:{n:'보조무기',icon:'offhand',mats:['나무','철제','룬빛','고대의','낡은','별빛','수정'],
   /* 직업군 1:1:1 균등 드롭 — 전사: 방패·단검 / 마법사: 마법서·보주 / 궁수: 화살통·화살 */
   namesByClass:{
     warrior:['방패','소형 방패','수호 방패','단검','비수','원형 방패'],
     mage:['마법서','고서','보주','오브','마도서','주문서'],
     archer:['화살통','화살','장궁 화살통','쿼버','깃털 화살']
   },
   base:f=>({def:r1(rnd(1+f*0.4,3+f*0.8)),atk:r1(rnd(0.4,1.6+f*0.3))}),
   legendByClass:{
     warrior:['성벽의 방패','고대 서약의 방패','침묵의 단검','그림자 비수','불굴의 수호 방패','용맹의 방패'],
     mage:['룬 수호자','별빛 보주','불꽃의 고서','현자의 마법서','폭풍의 마도서','태양의 보주'],
     archer:['바람의 화살통','달빛 화살','전설 화살통','폭풍의 화살','폭풍매의 화살통','여명의 화살']
   }},
 amulet:{n:'목걸이',icon:'amulet',mats:['구리','은','룬','별빛','핏빛'],
   names:['목걸이','부적','펜던트','성물'],
   base:f=>({hp:Math.round(rnd(5+f*2,14+f*3.5)),def:r1(rnd(0.5,1.8+f*0.4))}),
   legend:['저주받은 성물','별의 눈','왕의 서약','영혼을 묶은 목걸이']},
 ring:{n:'반지',icon:'ring',mats:['구리','은','룬','수호','핏빛','별빛'],
   names:['반지','인장 반지','가락지','고리','수호 반지'],
   base:f=>({atk:r1(rnd(0.5+f*0.25,2.5+f*0.55)),hp:Math.round(rnd(4+f*1.5,12+f*3))}),
   legend:['저주받은 인장','태양의 고리','망각의 반지','천둥의 인장','왕의 마지막 인장']},
 pants:{n:'바지',icon:'pants',mats:['가죽','사슬','판금','낡은'],
   names:['바지','각반','다리갑옷'],
   base:f=>({def:r1(rnd(1+f*0.35,2.5+f*0.8)),hp:Math.round(rnd(5+f*2,14+f*4))}),
   legend:['무쇠 각반','그림자 다리갑옷','산왕의 각반']},
 boots:{n:'신발',icon:'boots',mats:['가죽','철제','룬빛','낡은'],
   names:['부츠','장화','각화','신발'],
   base:f=>({def:r1(rnd(0.6,2+f*0.5)),hp:Math.round(rnd(3+f*1.5,10+f*3)),mspd:r1(rnd(0.8,2.4))}),
   legend:['바람의 장화','그림자 발걸음','질풍의 각화']}
};
const SLOTKEYS=['helm','chest','main','offhand','amulet','ring','pants','boots'];
const EQKEYS=['helm','chest','main','offhand','amulet','ringL','ringR','pants','boots'];
const EQNAME={helm:'머리',chest:'가슴',main:'주무기',offhand:'보조무기',amulet:'목걸이',ringL:'반지(좌)',ringR:'반지(우)',pants:'바지',boots:'신발'};
const EQTYPE={helm:'helm',chest:'chest',main:'main',offhand:'offhand',amulet:'amulet',ringL:'ring',ringR:'ring',pants:'pants',boots:'boots'};
function rollRarity(floor,luck){
  const r=Math.random()*100 - (floor*0.8) - (luck||0);
  if(r<4) return 3; if(r<14) return 2; if(r<38) return 1; return 0;
}
let ITEMID=1;
function makeItem(slot,floor,rarity){
  const S=SLOTS[slot], R=RARITY[rarity];
  const it={id:'i'+(ITEMID++),slot:slot,rar:rarity,base:{},aff:{},name:'',enh:0};
  const baseVal=S.base(floor);
  Object.keys(baseVal).forEach(k=>{ it.base[k]= k==='hp'||k==='def'?Math.max(1,Math.round(baseVal[k]*rnd(0.8,1.35)*R.mult)):r1(baseVal[k]*rnd(0.8,1.35)*R.mult); });
  const cnt=R.affix+(rarity===3&&Math.random()<0.5?1:0);
  let pool=affPool(slot,it.aff), chosen=[];
  for(let i=0;i<cnt&&pool.length;i++){
    const k=affPick(pool); pool=pool.filter(q=>q!==k);
    chosen.push(k); it.aff[k]=AF[k].v(floor,R.val*rnd(0.85,1.2));
  }
  /* 주무기·보조무기는 직업군(전사/마법사/궁수)을 먼저 1/3 균등 추첨 → 그 직업군 풀 안에서만 이름·전설을 고른다 (등급별 드롭 비율 1:1:1) */
  const clsPool=S.namesByClass?pick(['warrior','mage','archer']):null;
  if(rarity===3){
    const legPool=(clsPool&&S.legendByClass&&S.legendByClass[clsPool])||S.legend;
    it.name=pick(legPool)+' <'+pick(['왕관','심장','인장','잔영'])+'>';
  }else{
    const top=chosen.slice().sort((a,b)=>affScore(it,b)-affScore(it,a))[0];
    const pre=top?pick(AF[top].pre):'';
    const mat=rarity===0?pick(S.mats.slice(0,2)):pick(S.mats);
    const namePool=(clsPool&&S.namesByClass[clsPool])||S.names;
    it.name=(pre?pre+' ':'')+mat+' '+pick(namePool)+(rarity>=2&&top?' ['+AF[top].suf+']':'');
  }
  if(slot==='main') it.weaponKind=weaponKindFromName(it.name);
  if(slot==='offhand') it.offhandKind=offhandKindOf(it);
  return it;
}
function weaponKindFromName(name){
  const n=''+(name||'');
  if(/지팡이|완드|스태프/.test(n)) return 'staff';
  if(/활|궁/.test(n)) return 'bow';   // 장궁·단궁·곡궁·복합궁·신궁·사냥 활 등 궁수 활 계열 전부
  if(/대검/.test(n)) return 'greatsword';
  if(/도끼/.test(n)) return 'axe';
  if(/철퇴|망치|해머/.test(n)) return 'mace';
  if(/창|할버드/.test(n)) return 'spear';
  return 'sword';
}
function weaponKindOf(it){
  if(!it||it.slot!=='main') return null;
  return it.weaponKind||weaponKindFromName(it.name);
}
/* 보조무기 종류 추론 (shield 방패 · tome 마법서 · orb 오브 · quiver 화살통 · dagger 단검) */
function offhandKindOf(it){
  if(!it) return null;
  if(it.offhandKind) return it.offhandKind;
  const n=''+(it.name||'');
  if(/화살통|화살|전리품|쿼버/.test(n)) return 'quiver';
  if(/마법서|주문서|마도서|고서|책/.test(n)) return 'tome';
  if(/오브|보주|수정구|룬 수호자/.test(n)) return 'orb';
  if(/방패|성벽|서약/.test(n)) return 'shield';
  if(/단검|비수|침묵/.test(n)) return 'dagger';
  return 'shield';
}
const OFFHAND_KIND_NAME={shield:'방패',tome:'마법서',orb:'보주',quiver:'화살통',dagger:'단검'};
/* ---------- 직업 전용 무기/보조무기 제한 ---------- */
const WCLASS_NAME={warrior:'전사 전용',mage:'마법사 전용',archer:'궁수 전용'};
function weaponClassOf(it){
  if(!it) return null;
  if(it.slot==='main'){
    const k=weaponKindOf(it);
    return k==='bow'?'archer':(k==='staff'?'mage':'warrior');   // 활/장궁=궁수 · 지팡이/완드=마법사 · 검/대검/도끼/단검/창/철퇴/망치/할버드=전사
  }
  if(it.slot==='offhand'){
    const k=offhandKindOf(it);
    return (k==='orb'||k==='tome')?'mage':(k==='quiver'?'archer':'warrior');   // 방패·단검=전사 · 보주/마법서=마법사 · 화살통/화살=궁수
  }
  return null;
}
function weaponClassOk(it, cls){ const wc=weaponClassOf(it); return !wc || wc===(cls||(G.p&&G.p.cls)||'warrior'); }
function weaponClassBadge(it, cls){ const wc=weaponClassOf(it); if(!wc) return ''; const c=(cls||(G.p&&G.p.cls)||'warrior');
  return '<span class="wcls'+(wc===c?' self':' wrong')+'">'+WCLASS_NAME[wc]+'</span>'; }
function weaponClassBlockToast(it, cls){ const wc=weaponClassOf(it); if(!wc) return false; const c=(cls||(G.p&&G.p.cls)||'warrior');
  if(wc===c) return false; toast('이 무기는 '+(WCLASS_NAME[wc]||wc)+'이에요!','red',1700); return true; }
/* 주무기 등급 승급 (rar 0→1 마법 / 1→2 희귀 / 2→3 전설). enh(+N)는 그대로 유지! */
function upgradeGradeItem(it){
  const r=it.rar|0; if(r>=3) return null;
  const oldR=RARITY[r], newR=RARITY[r+1];
  const ratio=newR.mult/oldR.mult;
  Object.keys(it.base||{}).forEach(k=>{
    const v=it.base[k];
    it.base[k]=(k==='hp'||k==='def')?Math.max(1,Math.round(v*ratio)):r1(v*ratio);
  });
  Object.keys(it.aff||{}).forEach(k=>{ it.aff[k]=r1((it.aff[k]||0)*ratio); });
  let pool=affPool(it.slot,it.aff||{});
  const addN=Math.min(AFKEYS.length-Object.keys(it.aff||{}).length, 1+(Math.random()<0.5?1:0));
  const fl=Math.max(1,curTier());
  for(let i=0;i<addN&&pool.length;i++){
    const k=affPick(pool); pool=pool.filter(q=>q!==k);
    it.aff[k]=AF[k].v(fl,newR.val*rnd(0.85,1.2));
  }
  if(it.slot==='main'&&!it.weaponKind) it.weaponKind=weaponKindFromName(it.name);
  if(it.slot==='offhand'&&!it.offhandKind) it.offhandKind=offhandKindOf(it);
  it.rar=r+1;
  if(it.rar===3){
    const S=SLOTS[it.slot];
    if(S){
      /* 직업 전용 무기/보조무기는 승급해도 같은 직업군의 전설 이름만 뽑는다 (직업 뒤바뀜 방지) */
      const wcls=weaponClassOf(it);
      const pool=(S.legendByClass&&wcls&&S.legendByClass[wcls])||S.legend;
      if(pool&&pool.length) it.name=pick(pool)+' <'+pick(['왕관','심장','인장','잔영'])+'>';
      if(it.slot==='main') it.weaponKind=weaponKindFromName(it.name);
      if(it.slot==='offhand'){ it.offhandKind=offhandKindOf({name:it.name,slot:'offhand'}); }
    }
  }
  return it;
}
function defaultWeaponKind(cls){ return cls==='mage'?'staff':cls==='archer'?'bow':'sword'; }
function affScore(it,k){ const v=it.aff[k]||0; return k==='hp'?v*0.06:k==='gold'?v*0.2:k==='critd'?v*0.4:k==='ml'?v*3:v; }
/* 주무기·보조무기 = 강화실(+0~+100) · 그 외 부위 = +0~+10 */
function isWeaponSlot(it){ return !!it&&(it.slot==='main'||it.slot==='offhand'); }
function enhMax(it){ return isWeaponSlot(it)?100:10; }
function enhOf(it){ return (it&&it.enh)?clamp(Math.round(it.enh),0,enhMax(it)):0; }
/* ---------- 무기 강화 5단계 티어 (총 20단계 · +5마다 외형/이펙트 진화) ---------- */
const WTIER_N=['기본','은빛','블루','에메랄드','사파이어','라벤더','퍼플 번개','마젠타','로즈골드','엠버 불티','골드','태양 별','진홍 화염','용암 회전','전격 시안','홀로 광륜','백금 빛줄기','성운 바이올렛','프리즘 마법진','초월 성광','신화 무지개'];
const WTIER_RGB=[[207,226,245],[232,242,255],[111,180,255],[63,224,160],[63,124,255],[200,168,255],[160,92,255],[255,92,224],[255,154,176],[255,154,60],[255,216,74],[255,233,138],[255,74,42],[255,106,26],[79,232,255],[159,255,232],[255,246,200],[143,92,255],[255,159,224],[255,242,176],[255,255,255]];
function weaponTierOf(it){ const e=(it&&it.enh)?enhOf(it):0; return Math.min(20, Math.floor(e/5)); }
function tierRGB(tier,t){
  if((tier|0)>=20&&t!=null){ const arr=[[255,90,90],[255,200,80],[120,240,140],[90,200,255],[150,120,255],[255,120,220]]; return arr[Math.floor(((t*0.35)%1)*6+6)%6]; }
  return WTIER_RGB[Math.max(0,Math.min(20,tier|0))];
}
function tierCol(tier,a,t){ const c=tierRGB(tier,t); return 'rgba('+c[0]+','+c[1]+','+c[2]+','+(a==null?1:a)+')'; }
function enhMul(it){ return 1+enhOf(it)*(isWeaponSlot(it)?0.02:0.10); }
/* 강화 통계(시도·성공·파괴·최고) — 주무기/보조무기 분리 저장. 구버전 평평한 {tries,wins,breaks,best}는 main으로 이관 */
function enhStatsOf(p, slot){ const k=(slot==='offhand')?'offhand':'main';
  if(!p) return {tries:0,wins:0,breaks:0,best:0};
  let s=p.enhStats;
  if(!s||typeof s!=='object') s=p.enhStats={};
  if(s.tries!=null||s.wins!=null||s.breaks!=null||s.best!=null){
    const old={tries:s.tries||0,wins:s.wins||0,breaks:s.breaks||0,best:s.best||0};
    p.enhStats={main:old, offhand: (s.offhand&&typeof s.offhand==='object')?s.offhand:{tries:0,wins:0,breaks:0,best:0}};
    s=p.enhStats;
  }
  if(!s.main||typeof s.main!=='object') s.main={tries:0,wins:0,breaks:0,best:0};
  if(!s.offhand||typeof s.offhand!=='object') s.offhand={tries:0,wins:0,breaks:0,best:0};
  const o=s[k];
  o.tries=Math.max(0,Math.round(Number(o.tries)||0)); o.wins=Math.max(0,Math.round(Number(o.wins)||0));
  o.breaks=Math.max(0,Math.round(Number(o.breaks)||0)); o.best=Math.max(0,Math.round(Number(o.best)||0));
  return o;
}
function itemStatsAt(it, m){
  const s={atk:0,hp:0,def:0,crit:0,critd:0,leech:0,ml:0,aspd:0,mspd:0,cdr:0,gold:0,kb:0};
  if(!it) return s;
  Object.keys(it.base||{}).forEach(k=>{ s[k]=(s[k]||0)+it.base[k]*m; });
  Object.keys(it.aff||{}).forEach(k=>{ s[k]=(s[k]||0)+it.aff[k]*m; });
  return s;
}
function itemStats(it){ return itemStatsAt(it, enhMul(it)); }
function scoreOfStats(s){
  return Math.round(s.atk*2.2+s.hp*0.16+s.def*1.1+s.crit*3.4+s.critd*0.35+s.leech*5+s.ml*2.6+s.aspd*1.6+s.mspd*1.2+s.cdr*1.8+s.kb*0.35+s.gold*0.12);
}
function itemScore(it){ return scoreOfStats(itemStats(it)); }
/* 강화 전(+0) 초기 점수 — itemScore({...it, enh:0}) 와 동일 (기본 수치·옵션에 배율 1 적용) */
function itemBaseScore(it){ return scoreOfStats(itemStatsAt(it, 1)); }
function sellPrice(it,floor){ return Math.round((8+floor*3)*RARITY[it.rar].mult*(1+itemScore(it)/90)); }
function statLabel(k,v){
  const a=AF[k]; if(!a) return k+' +'+v;
  return a.n+' +'+(k==='hp'||k==='atk'||k==='def'||k==='critd'||k==='gold'?Math.round(v):r1(v))+a.u;
}
function itemLines(it){
  const out=[];
  Object.keys(it.base).forEach(k=>{ if(k==='atk') out.push({k:k,txt:'기본 공격력 +'+r1(it.base[k])}); if(k==='def') out.push({k:k,txt:'기본 방어력 +'+r1(it.base[k])}); if(k==='hp') out.push({k:k,txt:'기본 체력 +'+Math.round(it.base[k])}); });
  Object.keys(it.aff||{}).forEach(k=>out.push({k:k,txt:statLabel(k,it.aff[k])}));
  return out;
}

/* ---------- 저장 (최대 10개 독립 캐릭터 슬롯: pd:slot_0 ~ pd:slot_9 · 같은 직업 여러 명 허용) ---------- */
const SAVE={version:1,currentAct:'act1',clearedActs:[]};
const SLOT_CLASSES=['warrior','mage','archer'];
const SLOT_MIGRATED_KEY='pd:slot_migrated';   // 구버전(1회): 단일 pd:save → pd:slot_<cls>
const SLOT_MAX=10;                             // 캐릭터 최대 10명 (중복 직업 허용 · 하드코어 포함)
const SLOT_V2_KEY='pd:slots_v2';               // 신버전(1회): 직업별 1슬롯 → pd:slot_0..9 이관 완료 표시
function slotKeyAt(i){ return 'pd:slot_'+i; }
function legacySlotKeyOf(cls,hc){ return 'pd:slot_'+(hc?'hc_':'')+(cls||'warrior'); }
function normSave(d){ if(!d||typeof d!=='object') return null; d.version=d.version||1; d.currentAct=d.currentAct||'act1'; d.clearedActs=d.clearedActs||[]; return d; }
function rawSlotAt(i){ i=+i; if(!(i>=0&&i<SLOT_MAX)) return null; try{ return localStorage.getItem(slotKeyAt(i)); }catch(e){ return null; } }
function loadSlotAt(i){ const raw=rawSlotAt(i); if(raw==null) return null; try{ return normSave(JSON.parse(raw)); }catch(e){ return null; } }
function writeSlotAt(i,d){ i=+i; if(!(i>=0&&i<SLOT_MAX)) return false; try{ localStorage.setItem(slotKeyAt(i), JSON.stringify(d)); return true; }catch(e){ return false; } }
function removeSlotAt(i){ i=+i; if(!(i>=0&&i<SLOT_MAX)) return; try{ localStorage.removeItem(slotKeyAt(i)); }catch(e){} }
function loadLegacySave(){ try{ const raw=localStorage.getItem(SAVE_KEY); if(!raw) return null; return normSave(JSON.parse(raw)); }catch(e){ return null; } }
function migrateLegacySave(){
  // 최초 실행 1회: 기존 단일 pd:save → 해당 직업(모드) 슬롯으로 원문 그대로 무손실 복사 (pd:save는 백업으로 남김)
  try{
    if(localStorage.getItem(SLOT_MIGRATED_KEY)) return false;
    const raw=localStorage.getItem(SAVE_KEY); let moved=false;
    if(raw){
      let d=null; try{ d=JSON.parse(raw); }catch(e){}
      if(d&&typeof d==='object'){
        const cls=SLOT_CLASSES.indexOf(d.cls)>=0?d.cls:'warrior', hc=!!d.hc, k=legacySlotKeyOf(cls,hc);
        if(localStorage.getItem(k)==null){ localStorage.setItem(k, raw); moved=true; }
      }
    }
    localStorage.setItem(SLOT_MIGRATED_KEY,'1');
    return moved;
  }catch(e){ return false; }
}
function migrateSlotsV2(){
  // 최초 실행 1회: 직업별 1슬롯(pd:slot_warrior/mage/archer · pd:slot_hc_*)을 앞쪽 빈 캐릭터 슬롯(pd:slot_0..9)으로
  // 원문(raw) 그대로 100% 무손실 이관. 구버전 키는 백업으로 지우지 않고 남긴다. 이미 이관된 uid는 건너뛴다(중복 방지).
  try{
    if(localStorage.getItem(SLOT_V2_KEY)) return false;
    const legacy=[];
    SLOT_CLASSES.forEach(c=>{ [false,true].forEach(h=>{ const raw=localStorage.getItem(legacySlotKeyOf(c,h)); if(raw) legacy.push(raw); }); });
    const have={}; for(let i=0;i<SLOT_MAX;i++){ const s=loadSlotAt(i); if(s&&s.uid) have[s.uid]=1; }
    let next=0, moved=false;
    legacy.forEach(raw=>{
      let uid=''; try{ const o=JSON.parse(raw); uid=(o&&o.uid)||''; }catch(e){}
      if(uid&&have[uid]) return;
      while(next<SLOT_MAX&&rawSlotAt(next)!=null) next++;
      if(next>=SLOT_MAX) return;
      try{ localStorage.setItem(slotKeyAt(next), raw); }catch(e){ return; }
      if(uid) have[uid]=1;
      next++; moved=true;
    });
    localStorage.setItem(SLOT_V2_KEY,'1');
    return moved;
  }catch(e){ return false; }
}
function listSlots(){ const out=[]; for(let i=0;i<SLOT_MAX;i++){ const s=loadSlotAt(i); if(s) out.push({id:i,cls:(SLOT_CLASSES.indexOf(s.cls)>=0?s.cls:'warrior'),hc:!!s.hc,s:s}); } return out; }
function slotSaves(){ return listSlots(); }
function latestSlotSave(){ let best=null; listSlots().forEach(x=>{ if(!best||(x.s.t||0)>(best.s.t||0)) best=x; }); return best; }
function firstFreeSlot(){ for(let i=0;i<SLOT_MAX;i++){ if(rawSlotAt(i)==null) return i; } return -1; }
function slotCount(){ let n=0; for(let i=0;i<SLOT_MAX;i++) if(rawSlotAt(i)!=null) n++; return n; }

/* ---------- 계정 공유 골드 (pd:shared_gold · 일반 캐릭터 전용, 하드코어는 절대 건드리지 않음) ---------- */
const SHARED_GOLD_KEY='pd:shared_gold';
function sharedGoldGet(){ try{ const raw=localStorage.getItem(SHARED_GOLD_KEY); if(raw==null) return null; const n=Math.round(Number(raw)); return isFinite(n)?Math.max(0,n):null; }catch(e){ return null; } }
function sharedGoldSet(v){ try{ localStorage.setItem(SHARED_GOLD_KEY, String(Math.max(0,Math.round(Number(v)||0)))); }catch(e){} }
function initSharedGold(){
  const cur=sharedGoldGet(); if(cur!=null) return cur;
  // 최초 1회: 기존 일반 슬롯들의 골드를 무손실 합산 이관
  let sum=0;
  listSlots().forEach(x=>{ const s=x.s; if(s&&!s.hc) sum+=Math.max(0,Math.round(Number(s.gold)||0)); });
  sharedGoldSet(sum); return sum;
}
function sharedGoldNow(cur){
  const g=sharedGoldGet(); if(g!=null) return g;
  const v=Math.max(0,Math.round(Number(cur)||0)); sharedGoldSet(v); return v;
}
function bindSharedGold(p){
  // 일반 캐릭터의 p.gold 를 접근자로 묶어, 모든 지출/획득이 즉시 pd:shared_gold 에 반영되게 한다
  if(!p||p.__goldBound) return;
  let v=Math.max(0,Math.round(Number(p.gold)||0));
  try{
    Object.defineProperty(p,'gold',{
      enumerable:true, configurable:true,
      get(){ return v; },
      set(nv){ v=Math.max(0,Math.round(Number(nv)||0)); if(!(p.hc||G.hc)) sharedGoldSet(v); }
    });
    p.__goldBound=true;
  }catch(e){}
}

/* ---------- 명예의 전당 (로컬 pd:hof) ---------- */
function loadHof(){
  try{ const raw=localStorage.getItem(HOF_KEY); const a=raw?JSON.parse(raw):[]; return Array.isArray(a)?a:[]; }catch(e){ return []; }
}
function saveHof(a){
  try{ a.sort(hofCmp); localStorage.setItem(HOF_KEY,JSON.stringify(a.slice(0,80))); return true; }catch(e){ return false; }
}
function loadNick(){ try{ return localStorage.getItem(NICK_KEY)||''; }catch(e){ return ''; } }
function saveNick(v){ try{ localStorage.setItem(NICK_KEY,String(v||'').slice(0,16)); }catch(e){} }
function hofScore(rec){
  const db=rec.diff==='hell'?800:rec.diff==='nm'?300:0;
  return Math.round((rec.level||1)*100+db+(rec.hc?200:0)+(rec.alive?50:0));
}
function hofCmp(a,b){
  const la=a.level||0, lb=b.level||0; if(lb!==la) return lb-la;
  const dr=diffRank(b.diff)-diffRank(a.diff); if(dr) return dr;
  if(!!b.hc!==!!a.hc) return b.hc?1:-1;
  return (a.createdAt||0)-(b.createdAt||0);
}
function hofSameChar(a,b){ return String(a&&a.nickname||'').trim().toLowerCase()===String(b&&b.nickname||'').trim().toLowerCase() && a.cls===b.cls && !!a.hc===!!b.hc; }
function hofUpsert(rec){
  rec.score=hofScore(rec);
  // 같은 닉네임 + 직업 + 하드코어(또는 같은 id)의 내 이전 기록은 지우고 최신 1건으로 덮어쓴다
  const a=loadHof().filter(x=>x.id!==rec.id&&!hofSameChar(x,rec));
  a.push(rec);
  saveHof(a); return rec;
}
/* ---------- 명예의 전당 기록 코드 서명 (DSHOF1.<payload>.<sig>) ----------
   변조 방지: payload + 솔트로 5라운드 다중 혼합 해시 2개(64비트 hex)를 만들어 뒤에 붙인다.
   hof.html · Apps Script(Code.gs)가 같은 함수로 검증한다. */
const HOF_SALT='DUNGEON-SLASH-HOF-v1:7f3a9c1e:salty#2026!';
function hofImul(a,b){ a=a|0; b=b|0; const ah=(a>>>16)&0xffff, al=a&0xffff, bh=(b>>>16)&0xffff, bl=b&0xffff; return (al*bl + ((((ah*bl + al*bh)<<16)>>>0)))|0; }
function hofHash(str,seed){
  let h1=((0x811c9dc5 ^ seed)>>>0), h2=((0x9e3779b9 + seed)>>>0);
  for(let round=0; round<5; round++){
    for(let i=0;i<str.length;i++){
      const c=(str.charCodeAt(i)+round*131+i*7)>>>0;
      h1=((h1 ^ c)>>>0); h1=hofImul(h1,0x01000193)>>>0;
      h1=(((h1<<13)|(h1>>>19))>>>0);
      h2=((h2 + hofImul(c ^ (h1>>>7), 0x85ebca6b))>>>0);
      h2=(((h2<<7)|(h2>>>25))>>>0);
    }
    h1=(h1 ^ hofImul(h2,0xc2b2ae35))>>>0;
    h2=(h2 ^ hofImul(h1,0x27d4eb2f))>>>0;
  }
  return [h1>>>0, h2>>>0];
}
function hofHex8(n){ return ('00000000'+(n>>>0).toString(16)).slice(-8); }
function hofSignPayload(b64){
  const A=hofHash(HOF_SALT+'|'+b64+'|'+HOF_SALT, 0x51ed270b);
  const B=hofHash(b64+'#'+HOF_SALT, 0x1b873593);
  return hofHex8(A[0])+hofHex8(B[0]);
}
/* ---------- 명예의 전당: 무기 요약(주무기 · 보조무기) ----------
   코드·온라인 랭킹·hof.html 이 함께 쓰는 형태 → hof.html·Code.gs와 키 이름을 똑같이 맞춘다.
   { name, rarity, enh, score, base, atk, def, kind, opts:[[key,value],...] } · 없으면 null(미등록) */
function hofWeaponOpts(it){
  const out=[];
  const af=(it&&it.aff)||{};
  Object.keys(af).forEach(k=>{
    const v=af[k];
    out.push([k,(k==='hp'||k==='atk'||k==='def'||k==='critd'||k==='gold')?Math.round(v):r1(v)]);
  });
  return out;
}
function hofWeaponSummary(it){
  if(!it||typeof it!=='object') return null;
  const isMain=it.slot==='main';
  const st=itemStats(it);
  return { name:String(it.name||'').slice(0,40), rarity:(it.rar|0), enh:enhOf(it), score:itemScore(it),
    base:r1(isMain?(it.base&&it.base.atk)||0:(it.base&&it.base.def)||0),
    atk:r1(st.atk||0), def:r1(st.def||0),
    kind:isMain?weaponKindOf(it):offhandKindOf(it), opts:hofWeaponOpts(it),
    evo:(function(){ const t=Math.min(20,Math.floor(enhOf(it)/5)); return t>0?evoCodeOf(it,t):0; })() };
}
/* ---------- 명예의 전당: 착용 외형 요약(look) · 최고 강화 무기 선택 ----------
   look = 장착 방어구 외형 [[slotIdx, rarity, enh], ...] · slotIdx 0..6 = helm,chest,pants,boots,amulet,ringL,ringR */
const HOF_LOOK_SLOTS=['helm','chest','pants','boots','amulet','ringL','ringR'];
function hofLookOf(p){
  if(!p||!p.equipped) return null;
  const out=[];
  HOF_LOOK_SLOTS.forEach((k,i)=>{ const it=p.equipped[k]; if(it) out.push([i, Math.max(0,Math.min(3,it.rar|0)), Math.max(0,Math.min(10,enhOf(it)))]); });
  return out.length?out:null;
}
/* 장착 + 가방(SC 공유 가방 포함 / HC 전용 가방) 전체에서 최고 강화 무기 선택
   강화(en)↑ → 본인 직업 사용 가능 우선 → 무기 점수(itemScore)↑ → 장착 중 우선 */
function hofBestWeapon(p, slot){
  if(!p) return null;
  const cands=[];
  const eq=p.equipped&&p.equipped[slot]; if(eq) cands.push({it:eq, from:'equip'});
  (p.bag||[]).forEach(it=>{ if(it&&it.slot===slot) cands.push({it:it, from:'bag'}); });
  if(!cands.length) return null;
  cands.sort((a,b)=>{
    const ea=enhOf(a.it), eb=enhOf(b.it); if(eb!==ea) return eb-ea;
    const ca=weaponClassOk(a.it,p.cls)?1:0, cb=weaponClassOk(b.it,p.cls)?1:0; if(cb!==ca) return cb-ca;
    const sa=itemScore(a.it), sb=itemScore(b.it); if(sb!==sa) return sb-sa;
    return (b.from==='equip'?1:0)-(a.from==='equip'?1:0);
  });
  return cands[0];
}
/* 코드용 압축 표현 (키 1글자) · 해독된 기록은 위의 넓은 이름으로 되돌린다 */
function hofPackWpn(w){
  if(!w||!w.name) return null;
  const o=[],op=(w.opts||[]).slice(0,6);
  for(const kv of op){ if(kv&&kv[0]) o.push([String(kv[0]).slice(0,8), Number(kv[1])||0]); }
  return {n:String(w.name).slice(0,40), r:Math.max(0,Math.min(3,w.rarity|0)), e:Math.max(0,Math.min(100,w.enh|0)), s:Math.round(w.score||0), b:Number(w.base)||0, a:Number(w.atk)||0, d:Number(w.def)||0, k:String(w.kind||'sword').slice(0,12), o:o, v:Math.max(0,Math.min(36,w.evo|0))};
}
function hofCodeOf(rec){
  try{
    const sc=(rec.score!=null)?rec.score:hofScore(rec);
    const o={v:1,i:rec.id||'',n:rec.nickname||'',c:rec.cls,l:rec.level,d:rec.diff,h:rec.hc?1:0,a:rec.alive?1:0,z:rec.zone||'',s:sc,t:rec.createdAt||Date.now(),
      cn:String(rec.charName||'').slice(0,14),
      k:Math.max(0,Math.min(100000000,Math.round(Number(rec.totalKills)||0))),
      cb:Math.max(0,Math.min(10000000,Math.round(Number(rec.bestComboKills)||0))),
      md:Math.max(0,Math.min(1000000000,Math.round(Number(rec.maxHitDmg)||0)))};
    const mw=hofPackWpn(rec.mainWeapon); if(mw) o.w=mw;
    const ow=hofPackWpn(rec.offhand); if(ow) o.o=ow;
    if(rec.mainFromBag) o.wb=1;   // 가방에서 뽑은 최고 강화 주무기
    if(rec.offFromBag) o.ob=1;    // 가방에서 뽑은 최고 강화 보조무기
    if(Array.isArray(rec.look)&&rec.look.length) o.lk=rec.look.slice(0,7);   // 착용 외형 요약
    const b64=btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
    return 'DSHOF1.'+b64+'.'+hofSignPayload(b64);
  }catch(e){ return ''; }
}


/* ================= h_art.js (HD 캐릭터·무기·보조무기·장비 아이콘) ================= */
/* ============================================================================
   HART — 하데스 스타일 HD 아트 (캐릭터 7.2등신 · 주무기 · 보조무기 · 장비 아이콘)
   · 모든 도형은 비율 좌표(0~1)로 그린 뒤 원하는 해상도 캔버스에 렌더 → 어떤 크기에서도 선명
   · 실루엣(검정 외곽선) → 채색 → 명암/하이라이트 3패스로 굵은 다크 아웃라인 + 메탈릭 음영
   ============================================================================ */
const HART={cv:{},icon:{},wpn:{},off:{}};

function _hcv(w,h){
  const c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w)); c.height=Math.max(1,Math.round(h));
  return c;
}
function _shade(hex,f){
  const n=parseInt(hex.slice(1),16); let r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  r=Math.max(0,Math.min(255,Math.round(r*f))); g=Math.max(0,Math.min(255,Math.round(g*f))); b=Math.max(0,Math.min(255,Math.round(b*f)));
  return 'rgb('+r+','+g+','+b+')';
}
function _mix(a,b,t){
  const na=parseInt(a.slice(1),16), nb=parseInt(b.slice(1),16);
  const r=Math.round(((na>>16)&255)*(1-t)+((nb>>16)&255)*t);
  const g=Math.round(((na>>8)&255)*(1-t)+((nb>>8)&255)*t);
  const bl=Math.round((na&255)*(1-t)+(nb&255)*t);
  return 'rgb('+r+','+g+','+bl+')';
}
const HOUT='#0a0813';

function _hPartPath(g,pt){
  const p=pt.p;
  if(pt.k==='poly'){
    g.beginPath(); g.moveTo(p[0][0],p[0][1]);
    for(let i=1;i<p.length;i++) g.lineTo(p[i][0],p[i][1]);
    g.closePath();
  } else if(pt.k==='limb'){
    g.beginPath(); g.moveTo(p[0][0],p[0][1]);
    for(let i=1;i<p.length;i++) g.lineTo(p[i][0],p[i][1]);
  } else if(pt.k==='curve'){
    g.beginPath(); g.moveTo(p[0][0],p[0][1]);
    for(let i=1;i<p.length-1;i++){
      const mx=(p[i][0]+p[i+1][0])/2, my=(p[i][1]+p[i+1][1])/2;
      g.quadraticCurveTo(p[i][0],p[i][1],mx,my);
    }
    g.lineTo(p[p.length-1][0],p[p.length-1][1]);
  } else if(pt.k==='ell'){
    g.beginPath(); g.ellipse(pt.x,pt.y,pt.rx,pt.ry,pt.rot||0,0,6.2832);
  } else if(pt.k==='circ'){
    g.beginPath(); g.arc(pt.x,pt.y,pt.r,0,6.2832);
  }
}
function _hOutline(g,pt){
  g.fillStyle=HOUT; g.strokeStyle=HOUT; g.lineJoin='round'; g.lineCap='round';
  if(pt.k==='limb'||pt.k==='curve'){ g.lineWidth=pt.w+ (pt.ol||0); _hPartPath(g,pt); g.stroke(); }
  else if(pt.k==='poly'){ g.lineWidth=(pt.ol||0); _hPartPath(g,pt); g.fill(); if(pt.ol) g.stroke(); }
  else if(pt.k==='ell'){ g.lineWidth=(pt.ol||0); _hPartPath(g,pt); g.fill(); if(pt.ol) g.stroke(); }
  else { g.lineWidth=(pt.ol||0); _hPartPath(g,pt); g.fill(); if(pt.ol) g.stroke(); }
}
function _hFill(g,pt){
  if(!pt.c) return;
  if(pt.k==='limb'||pt.k==='curve'){ g.strokeStyle=pt.c; g.lineWidth=pt.w; g.lineCap='round'; g.lineJoin='round'; _hPartPath(g,pt); g.stroke(); }
  else { g.fillStyle=pt.c; _hPartPath(g,pt); g.fill(); }
}
function _hFillA(g,pt){   // 알파 채색(명암 오버레이)
  g.save(); g.globalAlpha=pt.a==null?0.3:pt.a;
  if(pt.k==='limb'||pt.k==='curve'){ g.strokeStyle=pt.c; g.lineWidth=pt.w; g.lineCap='round'; g.lineJoin='round'; _hPartPath(g,pt); g.stroke(); }
  else { g.fillStyle=pt.c; _hPartPath(g,pt); g.fill(); }
  g.restore();
}

/* =========================================================== 캐릭터 팔레트 */
/* 전사: 적갈색 짧은 머리 · 은빛 판금 갑옷 · 한쪽 큰 비대칭 어깨갑주 · 올리브/카키 망토 · 다크 올리브 팬츠 · 은빛 정강이 부츠 */
/* 궁수: 금발 웨이브 + 골드 서클릿 엘프 궁수 · 다크그린+골드 경갑 바디슈트 · 에메랄드 포인트 · 짙은 녹색 망토 */
/* 마법사: 백은발 · 자줏빛 뾰족 마녀모자(구술·금 버클) · 회흑 퍼 목장식 · 플럼 튜닉 코트 · 보라 망토 · 어두운 스타킹 */
const HCH_PAL={
 warrior:{steel:'#b6c2d2', steelL:'#e6eef8', steelH:'#ffffff', steelD:'#71808f', steelD2:'#3d4756',
   gold:'#c9933a', goldL:'#ffe6a0', goldD:'#7d5a1e',
   cloth:'#6f6b3e', clothL:'#96905a', clothD:'#454226',
   pants:'#3a3626', pantsL:'#4e4832', hair:'#b5562c', hairL:'#dd8548', hairD:'#7a3a1b',
   skin:'#edb98d', skinD:'#bb8253', skinS:'#8e5f3a', leather:'#5c4a2a', leatherD:'#372c18',
   eye:'#dff3ff'},
 mage:{steel:'#3a2a5e', steelL:'#6a4ea8', steelH:'#cbb6ff', steelD:'#241a40', steelD2:'#150f28',
   gold:'#e8b450', goldL:'#fff0b0', goldD:'#8f621c',
   cloth:'#5a2a63', clothL:'#8a4a96', clothD:'#2f1436',
   fur:'#2a2a33', furL:'#4c4c5a', hair:'#e9ecf5', hairL:'#ffffff', hairD:'#a9b0c8', legs:'#1a1a22', legsL:'#2e2e3c',
   skin:'#f0c4a0', skinD:'#bd8e66', skinS:'#8e6444', leather:'#2a2233', leatherD:'#17121f',
   eye:'#9b6be8'},
 archer:{steel:'#274a35', steelL:'#3f6e52', steelH:'#8fd6a6', steelD:'#16301f', steelD2:'#0d1d13',
   gold:'#d8b04c', goldL:'#ffe9a8', goldD:'#8a6820',
   cloth:'#1f3a2b', clothL:'#31563f', clothD:'#12241a',
   gem:'#3fe0a0', gemL:'#b0ffe0', hair:'#e8c25a', hairL:'#fff0a8', hairD:'#a9822e',
   skin:'#f3c7a0', skinD:'#c08c62', skinS:'#93653f', leather:'#3a4a2c', leatherD:'#1e2916',
   eye:'#3fe0a0'}
};

/* --------------------------------------------------------- 캐릭터 포즈 계산 */
function _hPose(fr){
  const walk=(fr>=0&&fr<6);
  const ph=walk?(fr/6)*6.28318:0;
  const sw=walk?Math.sin(ph):0;
  return {sw:sw,ph:ph,walk:walk};
}
function _hLeg(H,hip,thighAng,shinAng){
  const hipP=[hip[0]*H,hip[1]*H];
  const thL=(0.700-0.462)*H*1.02, shL=(0.945-0.700)*H*1.04;
  const knee=[hipP[0]+Math.sin(thighAng)*thL, hipP[1]+Math.cos(thighAng)*thL];
  const ank=[knee[0]+Math.sin(thighAng+shinAng)*shL, knee[1]+Math.cos(thighAng+shinAng)*shL];
  return {hip:hipP,knee:knee,ank:ank,th:thL,sh:shL,sa:thighAng+shinAng};
}

/* ---------------------------------------------------- 캐릭터 파트 생성 */
function _hBuild(cls,fr,H){
  const C=HCH_PAL[cls]||HCH_PAL.warrior;
  const pose=_hPose(fr), sw=pose.sw;
  const X=v=>v*H, Y=v=>v*H;
  const FINE=H>40;
  const parts=[];
  const push=o=>{ if(o.fine&&!FINE) return o; parts.push(o); return o; };
  const shY=0.206, waistY=0.396, hipY=0.462;
  const shW=0.143, waistW=0.076, hipW=0.104;
  const isMage=cls==='mage', isArch=cls==='archer';
  const thF=0.30*sw+0.015, thB=-0.285*sw+0.015;
  const shinF=(sw>0? -0.10-Math.abs(sw)*0.30 : -0.06);
  const shinB=(sw<0? 0.10+Math.abs(sw)*0.36 : -0.04);
  const lf=_hLeg(H,[0.058,hipY],thF,shinF), lb=_hLeg(H,[-0.060,hipY],thB,shinB);
  const OL=Math.max(1.0,H*0.030);

  /* =============== 0. 망토/로브 (뒤) =============== */
  if(cls==='warrior'){
    const f1=Math.sin(pose.ph)*0.016, f2=Math.cos(pose.ph)*0.012;
    push({k:'poly',c:C.clothD,ol:OL,p:[[X(-0.118),Y(shY+0.004)],[X(-0.178-f1),Y(0.34)],[X(-0.205-f1*1.6),Y(0.58)],[X(-0.185-f1*2),Y(0.80+f2)],[X(-0.060-f1),Y(0.855+f2)],[X(0.014),Y(0.72)],[X(0.024),Y(0.40)]]});
    push({k:'poly',c:C.cloth,ol:0,p:[[X(-0.104),Y(shY+0.014)],[X(-0.156-f1),Y(0.34)],[X(-0.180-f1*1.6),Y(0.57)],[X(-0.160-f1*2),Y(0.775+f2)],[X(-0.064-f1),Y(0.822+f2)],[X(-0.004),Y(0.70)],[X(0.006),Y(0.41)]]});
    push({k:'poly',c:C.clothL,ol:0,p:[[X(-0.096),Y(shY+0.022)],[X(-0.132-f1*0.8),Y(0.36)],[X(-0.148-f1*1.2),Y(0.55)],[X(-0.128-f1*1.4),Y(0.70)],[X(-0.080-f1*0.8),Y(0.64)],[X(-0.066),Y(0.40)]]});
    push({fine:1,k:'poly',c:'#8a2a22',ol:0,p:[[X(-0.150-f1*1.5),Y(0.62)],[X(-0.120-f1*1.6),Y(0.66)],[X(-0.152-f1*1.8),Y(0.74)],[X(-0.176-f1*1.8),Y(0.70)]]});
  } else if(isMage){
    const fl=Math.sin(pose.ph+0.5)*0.022;
    push({k:'poly',c:C.clothD,ol:OL,p:[[X(-0.108),Y(hipY-0.02)],[X(0.108),Y(hipY-0.02)],[X(0.132+fl),Y(0.66)],[X(0.158+fl*1.8),Y(0.845+fl)],[X(0.040),Y(0.878+fl*1.6)],[X(-0.128-fl*1.6),Y(0.838+fl)],[X(-0.128),Y(0.66)]]});
    push({k:'poly',c:C.cloth,ol:0,p:[[X(-0.092),Y(hipY-0.015)],[X(0.092),Y(hipY-0.015)],[X(0.112+fl*0.8),Y(0.65)],[X(0.134+fl*1.4),Y(0.815+fl)],[X(0.034),Y(0.848+fl*1.2)],[X(-0.108-fl*1.2),Y(0.815+fl)],[X(-0.110),Y(0.65)]]});
    push({k:'poly',c:C.clothL,ol:0,p:[[X(-0.010),Y(hipY+0.01)],[X(0.038),Y(hipY+0.01)],[X(0.054+fl*0.8),Y(0.66)],[X(0.062+fl*1.2),Y(0.80+fl)],[X(0.018),Y(0.812+fl)],[X(-0.008),Y(0.66)]]});
    push({k:'poly',c:C.clothD,ol:0,p:[[X(-0.080),Y(hipY+0.02)],[X(-0.052),Y(hipY+0.02)],[X(-0.066-fl*0.6),Y(0.66)],[X(-0.078-fl),Y(0.80+fl)],[X(-0.102-fl),Y(0.79+fl)],[X(-0.094),Y(0.66)]]});
    push({k:'poly',c:C.gold,ol:0,p:[[X(-0.110-fl*1.2),Y(0.828+fl)],[X(0.034),Y(0.862+fl*1.2)],[X(0.136+fl*1.4),Y(0.828+fl)],[X(0.132+fl*1.4),Y(0.850+fl)],[X(0.034),Y(0.882+fl*1.2)],[X(-0.112-fl*1.2),Y(0.848+fl)]]});
  } else {
    const f1=Math.sin(pose.ph)*0.014;
    push({k:'poly',c:C.clothD,ol:OL,p:[[X(-0.110),Y(shY+0.006)],[X(-0.156-f1),Y(0.34)],[X(-0.162-f1*1.7),Y(0.56)],[X(-0.122-f1*2.2),Y(0.70+f1)],[X(-0.038),Y(0.745+f1)],[X(-0.004),Y(0.52)],[X(0.006),Y(0.34)]]});
    push({k:'poly',c:C.cloth,ol:0,p:[[X(-0.096),Y(shY+0.016)],[X(-0.136-f1),Y(0.35)],[X(-0.140-f1*1.5),Y(0.55)],[X(-0.106-f1*1.9),Y(0.678+f1)],[X(-0.046),Y(0.708+f1)],[X(-0.018),Y(0.50)],[X(-0.010),Y(0.35)]]});
  }

  /* =============== 1. 뒤쪽 다리 =============== */
  const bootOf=(L,col)=>{
    const bx=L.ank[0], by=L.ank[1];
    const dx=Math.cos(L.sa)*H*0.030;
    push({k:'poly',c:col||C.leatherD,ol:OL*0.9,p:[[bx-H*0.038+dx,by-H*0.024],[bx+H*0.026+dx,by-H*0.024],[bx+H*0.052+dx*1.6,by+H*0.030],[bx+H*0.038+dx*1.6,by+H*0.054],[bx-H*0.042+dx,by+H*0.054]]});
  };
  push({k:'limb',c:isArch?C.leatherD:(cls==='warrior'?C.pants:_shade(C.steelD2,1.05)),p:[lb.hip,lb.knee],w:H*0.070,ol:OL*0.8});
  push({k:'limb',c:isArch?C.leatherD:(cls==='warrior'?C.steelD2:C.steelD2),p:[lb.knee,lb.ank],w:H*0.055,ol:OL*0.8});
  bootOf(lb, cls==='warrior'?C.steelD2:C.leatherD);

  /* =============== 2. 뒤쪽 팔 (보조무기 손) =============== */
  const shB=[X(-0.122),Y(shY+0.014)], elB=[X(-0.172),Y(0.316)], haB=[X(-0.170),Y(0.406)];
  push({k:'limb',c:_shade(C.steelD,0.92),p:[shB,elB],w:H*0.052,ol:OL*0.8});
  push({k:'limb',c:_shade(C.steelD,1.0),p:[elB,haB],w:H*0.045,ol:OL*0.8});
  push({k:'circ',c:C.skinD,x:haB[0],y:haB[1],r:H*0.027,ol:OL*0.7});

  /* =============== 3. 몸통 =============== */
  const torso=[[-shW,shY],[shW,shY],[shW*0.90,0.272],[waistW+0.008,waistY],[-(waistW+0.008),waistY],[-shW*0.90,0.272]];
  push({k:'poly',c:isArch?C.steel:(isMage?C.cloth:C.steel),ol:OL,p:torso.map(p=>[X(p[0]),Y(p[1])])});
  push({k:'poly',c:isArch?C.steelL:(isMage?C.clothL:C.steelL),ol:0,p:[[X(-0.076),Y(shY+0.010)],[X(0.030),Y(shY+0.010)],[X(0.006),Y(0.296)],[X(-0.068),Y(0.294)]]});
  if(!isMage) push({k:'poly',c:isArch?C.steelD:C.steelD,ol:0,p:[[X(0.034),Y(shY+0.012)],[X(shW*0.90),Y(0.252)],[X(waistW+0.010),Y(waistY)],[X(0.008),Y(0.294)]]});
  if(!isMage) push({fine:1,k:'poly',c:C.steelH,ol:0,p:[[X(-0.076),Y(shY+0.010)],[X(-0.044),Y(shY+0.010)],[X(-0.040),Y(0.280)],[X(-0.066),Y(0.278)]]});
  if(isMage){
    push({k:'poly',c:C.gold,ol:0,p:[[X(-0.012),Y(shY+0.004)],[X(0.012),Y(shY+0.004)],[X(0.006),Y(0.312)],[X(-0.006),Y(0.312)]]});
    push({k:'poly',c:C.goldL,ol:0,p:[[X(-0.038),Y(shY+0.002)],[X(0.038),Y(shY+0.002)],[X(0.032),Y(shY+0.022)],[X(-0.032),Y(shY+0.022)]]});
    push({k:'circ',c:C.eye,x:X(0),y:Y(shY+0.036),r:H*0.011,ol:1});
  } else if(cls==='archer'){
    push({k:'poly',c:C.leather,ol:0,p:[[X(-0.080),Y(0.252)],[X(0.062),Y(0.252)],[X(0.050),Y(0.392)],[X(-0.068),Y(0.392)]]});
    push({k:'limb',c:C.leatherD,p:[[X(-0.076),Y(0.234)],[X(0.064),Y(0.332)]],w:H*0.030});
    push({k:'circ',c:C.gold,x:X(0.038),y:Y(0.292),r:H*0.012});
  }
  // 허리 벨트
  push({k:'poly',c:C.leather,ol:OL*0.85,p:[[X(-(waistW+0.006)),Y(waistY-0.006)],[X(waistW+0.006),Y(waistY-0.006)],[X(hipW*0.96),Y(hipY+0.004)],[X(-hipW*0.96),Y(hipY+0.004)]]});
  push({k:'poly',c:C.gold,ol:0,p:[[X(-0.022),Y(waistY+0.001)],[X(0.022),Y(waistY+0.001)],[X(0.019),Y(waistY+0.028)],[X(-0.019),Y(waistY+0.028)]]});
  push({k:'circ',c:C.goldL,x:X(0),y:Y(waistY+0.014),r:H*0.008});

  /* =============== 4. 앞쪽 다리 =============== */
  push({k:'limb',c:isArch?C.leather:(isMage?C.leather:(cls==='warrior'?C.pants:C.steelD)),p:[lf.hip,lf.knee],w:H*0.075,ol:OL*0.8});
  push({k:'limb',c:isArch?C.leatherD:(isMage?C.leather:C.steel),p:[lf.knee,lf.ank],w:H*0.060,ol:OL*0.8});
  if(!isMage) push({k:'circ',c:isArch?C.gold:C.steelL,x:lf.knee[0],y:lf.knee[1],r:H*0.026,ol:OL*0.5});
  bootOf(lf, cls==='warrior'?C.steel:C.leatherD);
  push({fine:1,k:'limb',c:isArch?C.gold:_shade(C.steelH,0.92),p:[[lf.knee[0]-H*0.016,lf.knee[1]+H*0.012],[lf.ank[0]-H*0.014,lf.ank[1]-H*0.014]],w:H*0.012});

  /* =============== 5. 어깨 갑주 =============== */
  if(cls==='warrior'){
    // 전사: 왼쪽(뒤쪽) 비대칭 큰 은빛 어깨갑주(겹판+뾰족 리지), 앞쪽은 작은 어깨판
    push({k:'ell',c:C.steelD,ol:OL,x:X(-shW*1.02),y:Y(shY+0.012),rx:H*0.080,ry:H*0.066});
    push({k:'ell',c:C.steel,ol:OL*0.8,x:X(-shW*1.02),y:Y(shY+0.008),rx:H*0.069,ry:H*0.054});
    push({k:'ell',c:C.steelL,ol:0,x:X(-shW*1.02-0.006),y:Y(shY-0.004),rx:H*0.050,ry:H*0.032});
    push({k:'poly',c:C.steel,ol:OL*0.8,p:[[X(-shW*1.02-0.052),Y(shY+0.042)],[X(-shW*1.02+0.032),Y(shY+0.046)],[X(-shW*1.02+0.026),Y(shY+0.090)],[X(-shW*1.02-0.042),Y(shY+0.076)]]});
    push({k:'poly',c:C.steelH,ol:0,p:[[X(-shW*1.02-0.042),Y(shY+0.050)],[X(-shW*1.02-0.008),Y(shY+0.052)],[X(-shW*1.02-0.014),Y(shY+0.064)],[X(-shW*1.02-0.038),Y(shY+0.062)]]});
    push({k:'poly',c:C.steelH,ol:OL*0.6,p:[[X(-shW*1.02-0.060),Y(shY-0.006)],[X(-shW*1.02-0.086),Y(shY-0.030)],[X(-shW*1.02-0.048),Y(shY-0.020)]]});
    push({k:'ell',c:C.steelD,ol:OL*0.85,x:X(shW*0.94),y:Y(shY+0.012),rx:H*0.046,ry:H*0.036});
    push({k:'ell',c:C.steel,ol:0,x:X(shW*0.94),y:Y(shY+0.008),rx:H*0.038,ry:H*0.026});
  } else if(isArch){
    // 궁수: 골드+에메랄드 경갑 어깨(양쪽) + 에메랄드 보석
    push({k:'ell',c:C.steelD,ol:OL*0.9,x:X(-shW*0.96),y:Y(shY+0.014),rx:H*0.058,ry:H*0.046});
    push({k:'ell',c:C.steel,ol:OL*0.8,x:X(-shW*0.96),y:Y(shY+0.010),rx:H*0.048,ry:H*0.036});
    push({k:'ell',c:C.gold,ol:0,x:X(-shW*0.96-0.004),y:Y(shY+0.002),rx:H*0.034,ry:H*0.022});
    push({k:'ell',c:C.steelD,ol:OL*0.9,x:X(shW*0.94),y:Y(shY+0.014),rx:H*0.052,ry:H*0.042});
    push({k:'ell',c:C.steel,ol:OL*0.8,x:X(shW*0.94),y:Y(shY+0.010),rx:H*0.042,ry:H*0.032});
    push({k:'ell',c:C.gold,ol:0,x:X(shW*0.94-0.004),y:Y(shY+0.002),rx:H*0.030,ry:H*0.020});
    push({k:'poly',c:C.gem,ol:OL*0.5,p:[[X(0.036),Y(shY+0.006)],[X(0.048),Y(shY+0.020)],[X(0.038),Y(shY+0.036)],[X(0.026),Y(shY+0.022)]]});
    push({fine:1,k:'circ',c:C.gemL,ol:0,x:X(0.036),y:Y(shY+0.019),r:H*0.007});
  } else {
    // 마법사: 자줏빛 어깨 소매(퍼 목장식은 머리 구역에서 위에 겹쳐 그린다)
    push({k:'ell',c:C.clothL,ol:OL*0.9,x:X(-0.112),y:Y(shY+0.040),rx:H*0.054,ry:H*0.044});
    push({k:'ell',c:C.cloth,ol:OL*0.9,x:X(0.112),y:Y(shY+0.024),rx:H*0.054,ry:H*0.044});
    push({k:'ell',c:C.gold,ol:0,x:X(-0.112),y:Y(shY+0.024),rx:H*0.040,ry:H*0.028});
    push({k:'ell',c:C.clothL,ol:0,x:X(0.112),y:Y(shY+0.008),rx:H*0.040,ry:H*0.028});
  }

  /* =============== 6. 머리 =============== */
  const headCY=0.078, headRY=0.068, headRX=0.062;
  push({k:'poly',c:C.skinD,ol:OL*0.7,p:[[X(-0.026),Y(0.126)],[X(0.028),Y(0.126)],[X(0.032),Y(0.174)],[X(-0.032),Y(0.174)]]});
  push({k:'ell',c:C.skin,ol:OL*0.9,x:X(0.006),y:Y(headCY),rx:H*headRX,ry:H*headRY});
  push({k:'ell',c:C.skinD,ol:0,x:X(-0.014),y:Y(headCY+0.020),rx:H*0.050,ry:H*0.030});
  push({k:'circ',c:C.skinS,x:X(-0.034),y:Y(headCY+0.032),r:H*0.018});

  if(cls==='warrior'){
    // 적갈색(구릿빛 오렌지-브라운) 짧은 머리 — 맨얼굴
    push({k:'poly',c:C.hairD,ol:OL,p:[[X(-0.068),Y(0.086)],[X(-0.062),Y(0.036)],[X(-0.020),Y(0.010)],[X(0.038),Y(0.008)],[X(0.070),Y(0.030)],[X(0.074),Y(0.058)],[X(0.046),Y(0.044)],[X(-0.030),Y(0.048)]]});
    push({k:'poly',c:C.hair,ol:0,p:[[X(-0.056),Y(0.070)],[X(-0.050),Y(0.038)],[X(-0.016),Y(0.020)],[X(0.030),Y(0.018)],[X(0.056),Y(0.034)],[X(0.060),Y(0.050)],[X(0.030),Y(0.040)],[X(-0.024),Y(0.044)]]});
    push({k:'poly',c:C.hairL,ol:0,p:[[X(0.010),Y(0.022)],[X(0.030),Y(0.016)],[X(0.050),Y(0.030)],[X(0.028),Y(0.036)],[X(0.020),Y(0.052)]]});
    push({k:'poly',c:C.hair,ol:0,p:[[X(-0.030),Y(0.030)],[X(-0.006),Y(0.022)],[X(0.004),Y(0.044)],[X(-0.016),Y(0.050)]]});
    push({k:'poly',c:C.hairD,ol:0,p:[[X(-0.066),Y(0.060)],[X(-0.048),Y(0.056)],[X(-0.046),Y(0.104)],[X(-0.062),Y(0.096)]]});
    push({k:'circ',c:'#231a14',x:X(0.026),y:Y(0.078),r:H*0.009});
    push({k:'circ',c:C.hairD,ol:0,x:X(0.026),y:Y(0.063),r:H*0.0085});
    push({fine:1,k:'poly',c:'#6b2a1c',ol:0,p:[[X(0.020),Y(0.104)],[X(0.048),Y(0.101)],[X(0.042),Y(0.109)],[X(0.018),Y(0.110)]]});
    // 어깨에 얹힌 올리브/카키 망토 깃
    push({k:'poly',c:C.cloth,ol:OL*0.8,p:[[X(-0.124),Y(0.196)],[X(-0.020),Y(0.204)],[X(0.052),Y(0.190)],[X(0.042),Y(0.226)],[X(-0.116),Y(0.234)]]});
    push({fine:1,k:'poly',c:C.clothL,ol:0,p:[[X(-0.110),Y(0.204)],[X(-0.020),Y(0.210)],[X(0.030),Y(0.200)],[X(0.028),Y(0.210)],[X(-0.108),Y(0.218)]]});
  } else if(cls==='mage'){
    // 백은발 긴 머리 + 자줏빛 뾰족 마녀모자(구술·금 버클) + 짙은 회흑 퍼 목장식
    push({k:'poly',c:C.hairD,ol:OL*0.8,p:[[X(-0.082),Y(0.120)],[X(-0.092),Y(0.180)],[X(-0.108),Y(0.262)],[X(-0.080),Y(0.250)],[X(-0.064),Y(0.150)]]});
    push({k:'poly',c:C.hair,ol:OL*0.8,p:[[X(-0.072),Y(0.066)],[X(0.070),Y(0.060)],[X(0.074),Y(0.118)],[X(0.046),Y(0.152)],[X(0.020),Y(0.108)],[X(-0.020),Y(0.118)],[X(-0.056),Y(0.158)]]});
    push({k:'poly',c:C.hairL,ol:0,p:[[X(-0.052),Y(0.076)],[X(0.050),Y(0.072)],[X(0.050),Y(0.100)],[X(0.020),Y(0.094)],[X(-0.020),Y(0.102)],[X(-0.050),Y(0.116)]]});
    push({k:'circ',c:'#2a1a3a',x:X(0.030),y:Y(0.086),r:H*0.010});
    push({k:'circ',c:C.eye,ol:0,x:X(0.032),y:Y(0.086),r:H*0.0075});
    push({k:'circ',c:'#ffffff',ol:0,x:X(0.035),y:Y(0.083),r:H*0.0032});
    // 뾰족 마녀모자: 넓은 챙 + 구부러진 끝 + 구술 + 금 버클 밴드
    push({k:'ell',c:C.clothD,ol:OL,x:X(0.006),y:Y(0.040),rx:H*0.152,ry:H*0.036});
    push({k:'ell',c:C.cloth,ol:0,x:X(0.006),y:Y(0.036),rx:H*0.142,ry:H*0.028});
    push({k:'poly',c:C.clothD,ol:OL,p:[[X(-0.058),Y(0.038)],[X(-0.030),Y(-0.030)],[X(0.008),Y(-0.086)],[X(0.058),Y(-0.108)],[X(0.020),Y(-0.060)],[X(0.040),Y(-0.008)],[X(0.070),Y(0.034)]]});
    push({k:'poly',c:C.cloth,ol:0,p:[[X(-0.040),Y(0.032)],[X(-0.018),Y(-0.024)],[X(0.012),Y(-0.070)],[X(0.042),Y(-0.088)],[X(0.014),Y(-0.046)],[X(0.026),Y(-0.004)],[X(0.048),Y(0.030)]]});
    push({k:'poly',c:C.clothL,ol:0,p:[[X(-0.030),Y(0.022)],[X(-0.010),Y(-0.020)],[X(0.010),Y(-0.036)],[X(0.000),Y(0.004)],[X(0.008),Y(0.024)]]});
    push({k:'poly',c:C.gold,ol:OL*0.6,p:[[X(-0.050),Y(0.020)],[X(0.056),Y(0.010)],[X(0.060),Y(0.028)],[X(-0.046),Y(0.038)]]});
    push({k:'poly',c:C.goldL,ol:0,p:[[X(-0.030),Y(0.024)],[X(-0.006),Y(0.021)],[X(-0.004),Y(0.033)],[X(-0.028),Y(0.036)]]});
    push({k:'circ',c:'#8a52d8',ol:1,x:X(0.052),y:Y(-0.106),r:H*0.018});
    push({k:'circ',c:'#d8b8ff',ol:0,x:X(0.048),y:Y(-0.112),r:H*0.008});
    push({k:'poly',c:C.gold,ol:0,p:[[X(0.058),Y(-0.092)],[X(0.072),Y(-0.082)],[X(0.068),Y(-0.062)],[X(0.056),Y(-0.074)]]});
    // 회흑 퍼 목장식
    push({k:'poly',c:C.fur,ol:OL,p:[[X(-0.116),Y(0.148)],[X(-0.050),Y(0.130)],[X(0.030),Y(0.132)],[X(0.100),Y(0.150)],[X(0.108),Y(0.192)],[X(0.060),Y(0.206)],[X(-0.040),Y(0.208)],[X(-0.106),Y(0.190)]]});
    for(let i=0;i<5;i++){ const fx=-0.086+i*0.044; push({fine:1,k:'circ',c:C.furL,ol:0,x:X(fx),y:Y(0.166+(i%2?0.006:0)),r:H*0.020}); }
    push({k:'circ',c:C.gold,ol:1,x:X(0.006),y:Y(0.176),r:H*0.016});
    push({fine:1,k:'circ',c:'#b487e8',ol:0,x:X(0.006),y:Y(0.176),r:H*0.008});
  } else {
    // 궁수: 금발 웨이브 + 골드 서클릿(에메랄드) 엘프
    push({k:'poly',c:C.hairD,ol:OL,p:[[X(-0.090),Y(0.110)],[X(-0.086),Y(0.044)],[X(-0.038),Y(0.012)],[X(0.030),Y(0.012)],[X(0.076),Y(0.046)],[X(0.082),Y(0.104)],[X(0.050),Y(0.070)],[X(-0.040),Y(0.074)]]});
    push({k:'poly',c:C.hair,ol:0,p:[[X(-0.072),Y(0.070)],[X(-0.064),Y(0.034)],[X(-0.028),Y(0.020)],[X(0.026),Y(0.020)],[X(0.060),Y(0.044)],[X(0.062),Y(0.064)],[X(0.030),Y(0.048)],[X(-0.030),Y(0.052)]]});
    push({k:'poly',c:C.hairL,ol:0,p:[[X(0.004),Y(0.026)],[X(0.030),Y(0.020)],[X(0.054),Y(0.042)],[X(0.030),Y(0.050)],[X(0.022),Y(0.062)]]});
    push({k:'poly',c:C.hair,ol:0,p:[[X(-0.034),Y(0.034)],[X(-0.008),Y(0.024)],[X(0.000),Y(0.050)],[X(-0.022),Y(0.060)]]});
    push({k:'poly',c:C.hairD,ol:OL*0.7,p:[[X(-0.086),Y(0.094)],[X(-0.070),Y(0.086)],[X(-0.062),Y(0.140)],[X(-0.080),Y(0.156)],[X(-0.098),Y(0.128)]]});
    push({k:'poly',c:C.hair,ol:0,p:[[X(-0.078),Y(0.100)],[X(-0.068),Y(0.096)],[X(-0.064),Y(0.134)],[X(-0.080),Y(0.144)]]});
    // 뾰족한 엘프 귀
    push({k:'poly',c:C.skin,ol:OL*0.6,p:[[X(-0.054),Y(0.086)],[X(-0.104),Y(0.056)],[X(-0.058),Y(0.104)]]});
    // 골드 서클릿 + 에메랄드
    push({k:'poly',c:C.gold,ol:OL*0.5,p:[[X(-0.066),Y(0.052)],[X(0.066),Y(0.044)],[X(0.068),Y(0.056)],[X(-0.064),Y(0.064)]]});
    push({fine:1,k:'poly',c:C.goldL,ol:0,p:[[X(-0.030),Y(0.049)],[X(0.030),Y(0.045)],[X(0.030),Y(0.052)],[X(-0.030),Y(0.056)]]});
    push({k:'poly',c:C.gem,ol:OL*0.5,p:[[X(0.036),Y(0.034)],[X(0.050),Y(0.048)],[X(0.040),Y(0.062)],[X(0.026),Y(0.048)]]});
    push({fine:1,k:'circ',c:C.gemL,ol:0,x:X(0.038),y:Y(0.048),r:H*0.006});
    push({k:'circ',c:'#2a3a1c',x:X(0.030),y:Y(0.080),r:H*0.009});
    push({k:'circ',c:C.eye,ol:0,x:X(0.032),y:Y(0.080),r:H*0.0065});
    push({fine:1,k:'poly',c:'#a44a4a',ol:0,p:[[X(0.022),Y(0.106)],[X(0.046),Y(0.103)],[X(0.040),Y(0.110)],[X(0.020),Y(0.111)]]});
  }
  /* =============== 7. 앞쪽 팔 (주무기 손) =============== */
  let shF,elF,haF;
  if(isMage){ shF=[X(0.124),Y(shY+0.016)]; elF=[X(0.186),Y(0.312)]; haF=[X(0.190),Y(0.396)]; }
  else if(isArch){ shF=[X(0.124),Y(shY+0.016)]; elF=[X(0.190),Y(0.300)]; haF=[X(0.202),Y(0.376)]; }
  else { shF=[X(0.124),Y(shY+0.016)]; elF=[X(0.174),Y(0.312)]; haF=[X(0.180),Y(0.402)]; }
  push({k:'limb',c:C.steelD,p:[shF,elF],w:H*0.052,ol:OL*0.85});
  push({k:'limb',c:C.steel,p:[elF,haF],w:H*0.045,ol:OL*0.85});
  push({fine:1,k:'limb',c:C.steelL,p:[[elF[0]-H*0.010,elF[1]+H*0.008],[haF[0]-H*0.008,haF[1]-H*0.010]],w:H*0.016});
  push({k:'circ',c:cls==='warrior'?C.steelL:C.skin,x:haF[0],y:haF[1],r:H*0.028,ol:OL*0.7});
  push({fine:1,k:'circ',c:cls==='warrior'?C.steelL:C.skinD,x:haF[0]-H*0.007,y:haF[1]-H*0.007,r:H*0.015});

  return {parts:parts, meta:{
    handMain:[(isArch?0.202:(isMage?0.190:0.180)), (isArch?0.376:(isMage?0.396:0.402))],
    handOff:[-0.170,0.406],
    headTop:0.005, headCY:0.078, width:0.86 }};
}

/* 캐릭터 렌더 (artH 픽셀 = 캐릭터 키) — 캐시. 위쪽 여유는 모자·볏 공간 */
const HCH_TOP=0.16, HCH_BOT=0.03;
function hartChar(cls,fr,artH,crisp){
  artH=Math.round(artH||64); fr=fr|0;
  if(fr>5) fr=5; if(fr< -1) fr=-1;
  const key=cls+'|'+fr+'|'+artH+(crisp?'c':'');
  if(HART.cv[key]) return HART.cv[key];
  const H=artH, W=Math.ceil(H*0.86);
  const b=_hBuild(cls,fr,H);
  const mtop=H*HCH_TOP, mbot=H*HCH_BOT;
  const ox=W*0.50, oy=mtop;
  const c=_hcv(W,H+mtop+mbot), g=c.getContext('2d');
  g.save(); g.translate(ox,oy);
  for(const pt of b.parts) _hOutline(g,pt);
  for(const pt of b.parts) _hFill(g,pt);
  g.restore();
  if(crisp) _hCrisp(c);
  const wc=_hcv(c.width,c.height), wg=wc.getContext('2d');
  wg.drawImage(c,0,0); wg.globalCompositeOperation='source-in'; wg.fillStyle='#fff'; wg.fillRect(0,0,wc.width,wc.height);
  const flip=_hcv(c.width,c.height), fg=flip.getContext('2d');
  fg.translate(c.width,0); fg.scale(-1,1); fg.drawImage(c,0,0);
  const flipW=_hcv(c.width,c.height), fwg=flipW.getContext('2d');
  fwg.translate(c.width,0); fwg.scale(-1,1); fwg.drawImage(wc,0,0);
  const out={c:c,l:flip,wm:wc,wml:flipW,w:c.width,h:c.height,artH:H,fy:mtop+H,meta:b.meta};
  HART.cv[key]=out; return out;
}
/* 안티앨리어싱 제거 → 네이티브 픽셀아트(작은 표시 크기에서 선명) */
function _hCrisp(c){
  const g=c.getContext('2d'); const im=g.getImageData(0,0,c.width,c.height); const d=im.data;
  for(let i=0;i<d.length;i+=4){ if(d[i+3]<120){ d[i+3]=0; } else { d[i+3]=255; } }
  g.putImageData(im,0,0);
}
/* 손 위치(아트 px, 발 기준) */
function hartAnchors(d){
  const H=d.artH;
  if(d._an) return d._an;
  const m=d.meta;
  d._an={main:[m.handMain[0]*H, -(1.0-m.handMain[1])*H],
         off:[m.handOff[0]*H, -(1.0-m.handOff[1])*H]};
  return d._an;
}

/* ============================================================================
   무기 · 보조무기 HD 아트 (기존 픽셀 스프라이트의 2배 해상도 · 벡터 렌더)
   ============================================================================ */
function _hRenderParts(parts,W,H,pad){
  pad=pad||2;
  const c=_hcv(W+pad*2,H+pad*2), g=c.getContext('2d');
  g.save(); g.translate(pad,pad);
  for(const pt of parts) _hOutline(g,pt);
  for(const pt of parts) _hFill(g,pt);
  g.restore();
  return c;
}
function _hMakeSpr(c){
  const wc=_hcv(c.width,c.height), wg=wc.getContext('2d');
  wg.drawImage(c,0,0); wg.globalCompositeOperation='source-in'; wg.fillStyle='#fff'; wg.fillRect(0,0,wc.width,wc.height);
  const l=_hcv(c.width,c.height), lg=l.getContext('2d');
  lg.translate(c.width,0); lg.scale(-1,1); lg.drawImage(c,0,0);
  const wl=_hcv(c.width,c.height), wlg=wl.getContext('2d');
  wlg.translate(c.width,0); wlg.scale(-1,1); wlg.drawImage(wc,0,0);
  // bbox
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let x0=c.width,y0=c.height,x1=-1,y1=-1;
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){ if(d[(y*c.width+x)*4+3]>12){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } }
  if(x1<0){ x0=0;y0=0;x1=c.width-1;y1=c.height-1; }
  return {w:c.width,h:c.height,c:c,l:l,wm:wc,wml:wl,bb:{x0:x0,y0:y0,x1:x1,y1:y1}};
}
const HMAT={steel:'#9fb6cd',steelL:'#e2eefc',steelH:'#ffffff',steelD:'#5a7593',steelD2:'#33465c',
  gold:'#e8b450',goldL:'#fff0b0',goldD:'#8f621c',
  wood:'#6b4526',woodL:'#9a6a3c',woodD:'#3d2512',
  leather:'#5e3d1e',leatherL:'#8a5c2c',leatherD:'#33200f',
  gem:'#7cc4ff',gemL:'#d8f0ff'};
const HWART={};
function _hW(kind){
  if(HWART[kind]) return HWART[kind];
  const M=HMAT, O=1.6;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  let W=40,H=20,grip=[8,10],reach=30,orb=null;
  if(kind==='sword'){ W=68;H=26; grip=[9,13];
    poly([[9,13],[14,9],[52,9],[62,13],[52,17],[14,17]],M.steelD2);
    poly([[14,10],[50,10],[59,13],[50,16],[14,16]],M.steel);
    poly([[14,10],[50,10],[58,13],[50,13],[14,13]],M.steelL);
    poly([[16,11],[48,11],[54,12.6],[46,12.6],[16,12.6]],M.steelH);
    poly([[18,13.4],[46,13.4],[46,14.6],[18,14.6]],M.steelD);
    poly([[11,6],[15,6],[15,20],[11,20]],M.gold);
    poly([[11.4,6.4],[13,6.4],[13,19.6],[11.4,19.6]],M.goldL);
    poly([[9,12],[12,12],[12,14],[9,14]],M.goldD);
    limb([[9,13],[4,13]],4.4,M.leather);
    circ(3.6,13,2.6,M.gold); circ(3.2,12.6,1.3,M.goldL);
    reach=60; }
  else if(kind==='greatsword'){ W=90;H=34; grip=[10,17];
    poly([[10,17],[16,11],[66,11],[80,17],[66,23],[16,23]],M.steelD2);
    poly([[16,12],[64,12],[76,17],[64,22],[16,22]],M.steel);
    poly([[16,12],[64,12],[74,17],[64,17],[16,17]],M.steelL);
    poly([[18,13],[60,13],[68,16],[58,16],[18,16]],M.steelH);
    poly([[20,18],[60,18],[60,20],[20,20]],M.steelD);
    poly([[12,8],[17,8],[17,26],[12,26]],M.gold);
    poly([[12.5,8.5],[14.5,8.5],[14.5,25.5],[12.5,25.5]],M.goldL);
    limb([[12,17],[6,17]],4.6,M.leather);
    limb([[6.6,11],[6.6,23]],1.2,M.leatherL);
    circ(4.4,17,2.9,M.gold); circ(4,16.5,1.4,M.goldL);
    reach=78; }
  else if(kind==='axe'){ W=64;H=42; grip=[9,21];
    limb([[8,21],[44,21]],5,M.wood);
    limb([[8,20],[42,20]],1.4,M.woodL,0);
    poly([[40,6],[52,10],[58,16],[58,26],[52,32],[40,36],[44,28],[44,14]],M.steel);
    poly([[42,8],[50,11],[55,16],[55,20],[44,18],[44,12]],M.steelL);
    poly([[41,10],[46,12],[46,30],[41,32]],M.steelD);
    poly([[38,12],[44,12],[44,30],[38,30]],M.gold);
    poly([[38.5,13],[41,13],[41,29],[38.5,29]],M.goldL,0);
    limb([[9,21],[4,21]],5,M.leather,0);
    circ(4,21,2.6,M.steelD);
    reach=52; }
  else if(kind==='mace'){ W=52;H=38; grip=[9,19];
    limb([[8,19],[30,19]],4.6,M.wood);
    limb([[8,18],[28,18]],1.2,M.woodL,0);
    circ(36,19,11,M.steelD2);
    circ(36,19,9.4,M.steel);
    circ(34,17,6.2,M.steelL);
    circ(32.6,15.4,2.6,M.steelH,0);
    poly([[36,4],[39,6],[36,10],[33,6]],M.steelL);
    poly([[36,34],[39,32],[36,28],[33,32]],M.steelL);
    poly([[20,19],[26,16],[26,22]],M.steelL);
    poly([[47,7],[51,5],[49,10]],M.steelL);
    poly([[47,31],[51,33],[49,28]],M.steelL);
    limb([[9,19],[4,19]],4.4,M.leather,0);
    circ(4,19,2.4,M.gold);
    reach=44; }
  else if(kind==='spear'){ W=92;H=22; grip=[16,11];
    limb([[6,11],[80,11]],3.6,M.wood);
    limb([[6,10],[80,10]],1.2,M.woodL,0);
    poly([[72,11],[80,5],[90,11],[80,17]],M.steel);
    poly([[74,11],[80,6.4],[87,11],[80,10]],M.steelL);
    poly([[74,11],[80,15.6],[87,11],[80,12]],M.steelD);
    limb([[70,6],[70,16]],3,M.gold);
    limb([[66,7],[66,15]],2,M.goldD);
    limb([[8,11],[12,11]],4,M.leather,0);
    reach=86; }
  else if(kind==='staff'){ W=76;H=30; grip=[16,15]; orb=[64,15];
    limb([[6,15],[56,15]],3.4,M.wood);
    limb([[6,14],[56,14]],1.1,M.woodL,0);
    limb([[24,11],[24,19]],2.2,M.gold,0);
    limb([[44,11],[44,19]],2.2,M.gold,0);
    poly([[52,10],[60,6],[62,15],[60,24],[52,20],[56,15]],M.gold);
    circ(64,15,8,M.steelD2,0);
    circ(64,15,6.6,'#5b3fa8',0);
    circ(64,15,4.6,'#8b6ede',0);
    circ(62.6,13.4,2,'#e8dcff',0);
    reach=62; }
  else if(kind==='bow'){ W=50;H=66; grip=[30,33];
    pts.push({k:'curve',p:[[22,4],[46,16],[46,50],[22,62]],w:3.4,c:M.wood,ol:1.8});
    pts.push({k:'curve',p:[[22,4],[43,16],[43,50],[22,62]],w:1.2,c:M.woodL,ol:0});
    limb([[30,33],[34,33]],6,M.leather);
    limb([[30,27],[30,39]],3.4,M.leatherD,0);
    limb([[22,4],[24,33],[22,62]],0.9,'#e8f0ff',0);
    poly([[22,2],[25,6],[19,6]],M.gold);
    poly([[22,64],[25,60],[19,60]],M.gold);
    reach=26; }
  else return null;
  const c=_hRenderParts(pts,W,H,2);
  const spr=_hMakeSpr(c);
  const res={spr:spr,parts:pts,W:W,H:H,grip:[grip[0]+2,grip[1]+2],reach:reach,orb:orb?[orb[0]+2,orb[1]+2]:null};
  HWART[kind]=res; return res;
}
function _hO(kind){
  if(HWART['o_'+kind]) return HWART['o_'+kind];
  if(kind==='tome'){ const r=_hTomeRes(0); HWART['o_tome']=r; return r; }   // 마법서는 입체 사선 양장 책 전용 렌더러
  const M=HMAT, O=1.6;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  let W=34,H=34,grip=[17,17],reach=16,orb=null;
  if(kind==='shield'){ W=34;H=34; grip=[17,15];
    poly([[2,4],[32,4],[32,16],[17,32],[2,16]],M.gold);
    poly([[4,6],[30,6],[30,16],[17,29.5],[4,16]],M.wood);
    poly([[6,8],[28,8],[28,15],[17,26.6],[6,15]],M.woodL);
    poly([[17,8],[22,15],[17,26],[12,15]],'#b3352f');
    poly([[17,10],[20,15],[17,23],[14,15]],'#e0574a',0);
    circ(17,15,3.4,M.gold); circ(17,15,1.6,M.goldL,0);
    poly([[2,3],[32,3],[32,6],[2,6]],M.goldL,0);
    for(let i=0;i<3;i++) circ(6+i*11,4.5,1.1,M.goldD,0);
    reach=15; }
  else if(kind==='tome'){ W=26;H=30; grip=[13,15];
    poly([[2,3],[22,2],[24,27],[4,28]],M.leatherD);
    poly([[4,4],[21,3.4],[22.6,26],[5.4,26.6]],'#2e4c8a');
    poly([[4,4],[21,3.4],[21,7],[4,7.6]],'#3f66b4',0);
    limb([[8,8],[8,26]],1.4,M.leatherL,0);
    poly([[11,10],[19,10],[19,22],[11,22]],'#e8ddc8');
    limb([[12.4,12],[17.6,12]],0.9,'#b3a488',0);
    limb([[12.4,15],[17.6,15]],0.9,'#b3a488',0);
    limb([[12.4,18],[17.6,18]],0.9,'#b3a488',0);
    circ(15,24,3.2,M.gold); circ(15,24,1.5,M.gem);
    reach=14; }
  else if(kind==='orb'){ W=26;H=26; grip=[13,13]; orb=[13,13];
    circ(13,13,10,'#2a1f4a',0);
    circ(13,13,8.6,'#4a3390');
    circ(13,13,6.6,'#7b58c8',0);
    circ(13,13,4.6,'#b487e8',0);
    circ(11.6,11.6,2.2,'#f0e6ff',0);
    pts.push({k:'curve',p:[[3,19],[13,23],[23,19]],w:1.3,c:M.gold,ol:0});
    pts.push({k:'curve',p:[[3,7],[13,3],[23,7]],w:1.3,c:M.gold,ol:0});
    reach=12; }
  else if(kind==='quiver'){ W=26;H=38; grip=[13,19];
    poly([[4,10],[22,10],[20,34],[6,34]],M.leatherD);
    poly([[6,11],[20,11],[18.6,32],[7.4,32]],M.leather);
    limb([[7,16],[19,16]],1.6,M.goldD,0);
    limb([[7.4,26],[18.6,26]],1.6,M.goldD,0);
    poly([[4,8],[22,8],[22,12],[4,12]],M.gold);
    poly([[5,9],[21,9],[21,10.6],[5,10.6]],M.goldL,0);
    // 화살
    limb([[8,10],[6,2]],1.4,M.wood);
    limb([[13,10],[13,0.6]],1.4,M.wood);
    limb([[18,10],[20,2]],1.4,M.wood);
    poly([[13,0],[15.4,3.4],[10.6,3.4]],M.steelL,0);
    poly([[6,2],[8.2,5],[3.8,5]],M.steelL,0);
    poly([[20,2],[22.2,5],[17.8,5]],M.steelL,0);
    reach=18; }
  else if(kind==='dagger'){ W=40;H=18; grip=[8,9];
    poly([[8,9],[12,6.6],[30,6.6],[36,9],[30,11.4],[12,11.4]],M.steelD2);
    poly([[12,7.4],[29,7.4],[34,9],[29,10.6],[12,10.6]],M.steel);
    poly([[12,7.4],[29,7.4],[33,9],[29,9],[12,9]],M.steelL);
    poly([[10,5],[12.6,5],[12.6,13],[10,13]],M.gold);
    poly([[10.3,5.3],[11.4,5.3],[11.4,12.7],[10.3,12.7]],M.goldL,0);
    limb([[10,9],[5,9]],3.6,M.leather);
    circ(4,9,2.2,M.gold);
    reach=34; }
  else return null;
  const c=_hRenderParts(pts,W,H,2);
  const spr=_hMakeSpr(c);
  const res={spr:spr,parts:pts,W:W,H:H,grip:[grip[0]+2,grip[1]+2],reach:reach,orb:orb?[orb[0]+2,orb[1]+2]:null};
  HWART['o_'+kind]=res; return res;
}

/* ============================================================================
   장비 아이콘 HD (48x48) — 9부위 + 주무기 7종 + 보조무기 5종
   ============================================================================ */
const HDICON={};
function _hIconCanvas(key){
  if(HDICON[key]) return HDICON[key];
  const M=HMAT, O=1.8, S=48;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  let built=true;
  if(key==='helm'){
    poly([[8,20],[10,10],[18,5],[30,5],[38,10],[40,20],[36,18],[12,18]],M.steel);
    poly([[12,12],[19,7],[29,7],[36,12],[34,17],[14,17]],M.steelL);
    poly([[16,9],[24,7],[24,16],[16,16]],M.steelH,0);
    poly([[8,20],[40,20],[40,27],[36,25],[12,25]],M.steelD);
    poly([[18,22],[30,22],[30,26],[18,26]],'#141020',0);
    poly([[21,22],[27,22],[27,25],[21,25]],'#9fe8ff',0);
    poly([[22,26],[26,26],[26,38],[22,38]],M.steel);
    poly([[22.4,26.4],[24.6,26.4],[24.6,37.6],[22.4,37.6]],M.steelL,0);
    poly([[30,26],[34,26],[33,36],[30,34]],M.steelD,0);
    poly([[14,26],[18,26],[17,34],[14,35]],M.steelD,0);
    poly([[22,12],[26,12],[26,15],[22,15]],M.gold,0);
  } else if(key==='chest'){
    poly([[10,10],[38,10],[40,18],[38,40],[24,44],[10,40],[8,18]],M.steelD);
    poly([[12,12],[36,12],[37.6,18],[36,38],[24,41.6],[12,38],[10.4,18]],M.steel);
    poly([[14,14],[23,14],[22,36],[14,36],[12.5,19]],M.steelL);
    poly([[15,15],[21,15],[20.4,30],[15,30]],M.steelH,0);
    poly([[25,14],[34,14],[35.5,19],[34,36],[25,36]],M.steelD2,0);
    // 가슴 문장
    poly([[19,20],[24,17],[29,20],[29,26],[24,30],[19,26]],M.gold);
    poly([[21,21],[24,19.4],[27,21],[27,25],[24,27.6],[21,25]],'#b3352f',0);
    // 어깨/벨트
    poly([[6,16],[12,14],[12,22],[6,24]],M.steelD2,1.4);
    poly([[42,16],[36,14],[36,22],[42,24]],M.steelD2,1.4);
    poly([[12,34],[36,34],[36,38],[12,38]],M.leather);
    poly([[22,34],[26,34],[26,38],[22,38]],M.gold,0);
    limb([[13,16],[20,32]],1.1,M.leatherL,0);
  } else if(key==='pants'){
    poly([[10,6],[38,6],[38,16],[36,16],[35,42],[26,42],[24,22],[22,22],[21,42],[12,42],[11,16],[10,16]],M.steelD);
    poly([[12,8],[36,8],[36,16],[34,16],[33,40],[27.5,40],[25.6,20],[22.4,20],[20.5,40],[14,40],[13,16],[12,16]],M.steel);
    poly([[13,9],[22,9],[21,20],[14,20],[13.4,15]],M.steelL,0);
    poly([[26,9],[35,9],[35,15],[34,20],[27,20]],M.steelD2,0);
    poly([[10,6],[38,6],[38,11],[10,11]],M.leather);
    poly([[22,6],[26,6],[26,11],[22,11]],M.gold,0);
    poly([[12,36],[21,36],[21,40],[12,40]],M.steelD2,0);
    poly([[27,36],[34,36],[34,40],[27,40]],M.steelD2,0);
  } else if(key==='boots'){
    poly([[11,6],[21,6],[21,30],[20,34],[8,38],[6,32],[11,30]],M.leather);
    poly([[27,6],[37,6],[37,30],[40,32],[40,38],[28,34],[27,30]],M.leather);
    poly([[12,7],[19,7],[19,28],[12,29]],M.leatherL,0);
    poly([[28,7],[36,7],[36,29],[28,29]],M.leatherL,0);
    poly([[7,32],[20,30],[21,34],[9,38]],M.leatherD);
    poly([[28,30],[41,32],[39,38],[27,34]],M.leatherD);
    poly([[11,12],[21,12],[21,16],[11,16]],M.gold,0);
    poly([[27,12],[37,12],[37,16],[27,16]],M.gold,0);
    poly([[10,4],[21,4],[21,8],[10,8]],M.steelD,1.4);
    poly([[27,4],[38,4],[38,8],[27,8]],M.steelD,1.4);
  } else if(key==='amulet'){
    limb([[14,8],[24,20],[34,8]],2.4,M.gold);
    limb([[15,9],[24,19],[33,9]],1,M.goldL,0);
    poly([[24,20],[30,26],[24,38],[18,26]],M.gold);
    poly([[24,22],[28,26.6],[24,35],[20,26.6]],'#7b58c8',0);
    poly([[24,24],[26.6,26.6],[24,31],[21.4,26.6]],'#b487e8',0);
    circ(24,26,2.2,'#e8dcff',0);
    poly([[10,6],[14,6],[14,10],[10,10]],M.goldD,0);
    poly([[34,6],[38,6],[38,10],[34,10]],M.goldD,0);
  } else if(key==='ring'){
    circ(24,27,11,M.gold,1.6);
    circ(24,27,8.4,'#141020',1.6);
    circ(24,27,7.2,'#0a0812',0);
    circ(24,27,10,0,0);
    pts.push({k:'curve',p:[[14,22],[16,16],[24,14],[32,16],[34,22]],w:2.6,c:M.gold,ol:1.4});
    poly([[24,10],[29,15],[24,21],[19,15]],M.gold);
    poly([[24,12],[27,15.4],[24,19],[21,15.4]],'#7b58c8',0);
    circ(24,15.4,1.6,'#e8dcff',0);
    poly([[15,34],[20,36],[18,40]],M.goldD,0);
  } else if(key==='main'){
    return _hIconCanvas('w_sword');
  } else if(key==='offhand'){
    return _hIconCanvas('o_shield');
  } else if(key.slice(0,2)==='w_'||key.slice(0,2)==='o_'){
    // 키에 '@티어e진화코드'가 붙으면 그 외형(진화·티어 색조 포함)으로 48×48 아이콘을 만든다
    const at=key.indexOf('@');
    const base=at>0?key.slice(0,at):key;
    const pfx=base.slice(0,1), kd=base.slice(2);   // (웹 포팅 수정: 'w'/'o' 1글자)
    const rk=(pfx==='w')?_hW(kd):_hO(kd); if(!rk) return null;
    let src=rk.spr.c, bb=rk.spr.bb;
    if(at>0){
      const m=/^(\d+)e(\d+)$/.exec(key.slice(at+1));
      if(m){
        const tier=+m[1], evo=+m[2];
        const tc=(pfx==='w')?tierWeaponSpr(kd,tier,evo):tierOffhandSpr(kd,tier,evo);
        if(tc){ src=tc; const er=evoWeaponRes(pfx,kd,evo,tier); if(er&&er.spr&&er.spr.bb) bb=er.spr.bb; }
      }
    }
    const c=_hRotCanvas(src,bb); HDICON[key]=c; return c;
  } else { built=false; }
  if(!built) return null;
  const c=_hRenderParts(pts,S,S,0);
  const out=_hcv(S,S), g=out.getContext('2d');
  g.drawImage(c,(S-c.width)/2,(S-c.height)/2);
  HDICON[key]=out; return out;
}
/* 무기/보조무기 캔버스 → 48x48 아이콘 (45° 회전 · 캔버스에 꽉 차게) */
function _hRotCanvas(src, bb){
  const S=48, c=_hcv(S,S), g=c.getContext('2d');
  const cx=(bb.x0+bb.x1+1)/2, cy=(bb.y0+bb.y1+1)/2;
  const bw=bb.x1-bb.x0+1, bh=bb.y1-bb.y0+1;
  const diag=(bw+bh)/Math.SQRT2;
  const sc=Math.min((S-8)/diag,(S-8)/diag);
  g.save(); g.translate(S/2,S/2); g.rotate(-Math.PI/4); g.scale(sc,sc); g.translate(-cx,-cy);
  g.drawImage(src,0,0);
  g.restore();
  return c;
}
/* 무기/보조무기 아트 → 48x48 아이콘 (45° 회전 · 캔버스에 꽉 차게) */
function _hRotIcon(r){ return _hRotCanvas(r.spr.c, r.spr.bb); }

/* ============================================================================
   게임 연결 — 캐릭터/무기/아이콘 설치 + 그리기 헬퍼
   ============================================================================ */
const HCH_ART_H=18;        // 캐릭터 아트 해상도 = 인게임 표시 픽셀 높이(네이티브 픽셀아트)
const HCH_DISP_H=18;       // 인게임 표시 높이(게임 픽셀) — 7.2등신(사람 비율) 캐릭터, 기존 28px의 약 0.64배
const HW_SC=0.25;          // 주무기 표시 배율(2배 아트 기준 → 기존 대비 0.50배)
const HW_SC_OFF=0.20;      // 보조무기 표시 배율(몸을 가리지 않게 조금 작게)
function hartScale(disp){ return disp/HCH_ART_H; }
function hartDraw(ctx,cls,frame,x,footY,face,disp,alpha,white){
  const crisp=disp<=30;
  const d=hartChar(cls,frame,crisp?Math.round(disp):HCH_ART_H,crisp); if(!d) return;
  const k=crisp?1:disp/d.artH, w=d.w*k, h=d.h*k;
  const top=footY-d.fy*k;
  const sm=ctx.imageSmoothingEnabled;
  if(crisp) ctx.imageSmoothingEnabled=false;
  ctx.globalAlpha=alpha==null?1:alpha;
  const src=white?(face<0?d.wml:d.wm):(face<0?d.l:d.c);
  ctx.drawImage(src, Math.round(x-w/2), Math.round(top), Math.round(w), Math.round(h));
  ctx.globalAlpha=1;
  ctx.imageSmoothingEnabled=sm;
  return d;
}
/* 손 위치(게임 px) — 클래스별 */
const _hartHandCache={};
function hartHand(cls,which,disp){
  const key=cls+'|'+which+'|'+disp;
  if(_hartHandCache[key]) return _hartHandCache[key];
  const d=hartChar(cls,0,HCH_ART_H), a=hartAnchors(d), k=disp/d.artH;
  const p=(which==='main')?a.main:a.off;
  const out=[p[0]*k, p[1]*k];
  _hartHandCache[key]=out; return out;
}
/* 하데스풍 사선 그림자 */
function hartShadow(g,x,y,w){
  g.save(); g.translate(x,y); g.rotate(-0.26);
  const grd=g.createLinearGradient(-w*1.05,0,w*0.75,0);
  grd.addColorStop(0,'rgba(0,0,0,.52)'); grd.addColorStop(0.55,'rgba(0,0,0,.34)'); grd.addColorStop(1,'rgba(0,0,0,.06)');
  g.fillStyle=grd; g.beginPath(); g.ellipse(-w*0.12,0,w,w*0.32,0,0,6.2832); g.fill(); g.restore();
}

/* 캐릭터 + 손에 든 무기/보조무기 (PV·페이퍼돌·시작 화면 공용) */
function hartDrawHero(g,x,GY,cls,opt){
  opt=opt||{};
  const disp=opt.disp||30;
  const bob=opt.bob||0;
  const p=G.p;
  const wkind=opt.wkind||((p&&p.equipped&&p.equipped.main)?weaponKindOf(p.equipped.main):defaultWeaponKind(cls));
  const oks=opt.oks||((p&&p.equipped&&p.equipped.offhand)?offhandKindOf(p.equipped.offhand):(cls==='warrior'?'shield':cls==='mage'?'orb':'quiver'));
  const rar=opt.rar!=null?opt.rar:((p&&p.equipped&&p.equipped.main)?p.equipped.main.rar:-1);
  const enh=opt.enh!=null?opt.enh:((p&&p.equipped&&p.equipped.main)?enhOf(p.equipped.main):0);
  const tier=Math.min(20,Math.floor((enh||0)/5));
  const sc=disp/HCH_ART_H;                 // 아트→표시 배율
  const ws=sc*(typeof HW_SC==='number'?HW_SC:0.25);   // 무기·보조무기 표시 배율 = 인게임 필드와 동일 비율(몸·무기 비례가 필드와 같다)
  if(!opt.noShadow) hartShadow(g,Math.round(x),GY+1,disp*0.42);
  g.save();
  if(opt.lean){ g.translate(Math.round(x),GY); g.transform(1,0,opt.lean,1,0,0); g.translate(-Math.round(x),-GY); }
  hartDraw(g,cls,-1,x,GY+bob,false,disp,opt.alpha==null?1:opt.alpha);
  // 손 위치
  const cd=hartChar(cls,0,HCH_ART_H), a=hartAnchors(cd);
  const hmP=[a.main[0]*sc,a.main[1]*sc];
  const hoP=[a.off[0]*sc,a.off[1]*sc];
  // 보조무기
  if(!opt.hideOff){
    const os=SPR['o_'+oks]||SPR.o_shield, om=WMETA['o_'+oks]||WMETA.o_shield;
    if(os){
      const ow=os.w*ws, oh=os.h*ws;
      const ox=x+hoP[0], oy=GY+bob+hoP[1];
      const oitem=(p&&p.equipped&&p.equipped.offhand)||null;
      let osrc=os.c;
      if(oitem&&typeof tierOffhandSpr==='function'){
        const ot=Math.min(20,Math.floor(enhOf(oitem)/5));
        osrc=tierOffhandSpr(oks,ot,(typeof evoCodeOf==='function')?evoCodeOf(oitem,ot):0)||os.c;
      }
      if(opt.offAng!=null){ g.save(); g.translate(ox,oy); g.rotate(opt.offAng); g.drawImage(osrc,-ow/2,-oh/2,ow,oh); g.restore(); }
      else g.drawImage(osrc,ox-ow/2,oy-oh/2,ow,oh);
    }
  }
  // 주무기
  const wsp=SPR['w_'+wkind]||SPR.w_sword, wm=WMETA['w_'+wkind]||WMETA.w_sword;
  if(wsp){
    const ang=opt.wAng!=null?opt.wAng:-0.5+Math.sin(G.time*3)*0.04;
    const gx=x+hmP[0]+(opt.wx||0), gy=GY+bob+hmP[1]+(opt.wy||0);
    let wsrc=wsp.c;
    const witem=(p&&p.equipped&&p.equipped.main)||null;
    if(witem&&typeof tierWeaponSpr==='function'){
      const wt=Math.min(20,Math.floor(enhOf(witem)/5));
      wsrc=tierWeaponSpr(wkind,wt,(typeof evoCodeOf==='function')?evoCodeOf(witem,wt):0)||wsp.c;
    }
    g.save(); g.translate(gx,gy); g.rotate(ang);
    g.drawImage(wsrc,-wm.grip[0]*ws,-wm.grip[1]*ws,wsp.w*ws,wsp.h*ws);
    if(wkind==='staff'){
      const oc=rar===3?'#ff9636':rar===2?'#ffd84a':rar===1?'#6fa8ff':(cls==='mage'?'#b487e8':'#9fd0ff');
      const ox=(wm.orb[0]-wm.grip[0])*ws, oy=(wm.orb[1]-wm.grip[1])*ws;
      if(opt.orbGlow){ g.fillStyle=opt.orbGlow; g.beginPath(); g.arc(ox,oy,5,0,6.2832); g.fill(); }
      g.fillStyle=oc; g.beginPath(); g.arc(ox,oy,2.4,0,6.2832); g.fill();
      g.fillStyle='#ffffff'; g.beginPath(); g.arc(ox-0.8,oy-0.9,1,0,6.2832); g.fill();
    }
    if(tier>0) weaponTierFx(g, 0,0, 0, wm.reach*ws, tier, G.time);
    g.restore();
  }
  g.restore();
  return {sc:sc,ws:ws,hm:hmP,ho:hoP};
}

/* ============================================================================
   설치 — 무기/보조무기 HD 스프라이트 & 장비 아이콘을 게임 SPR/ICON 에 연결
   ============================================================================ */
function hartInstall(){
  ['sword','greatsword','axe','mace','spear','staff','bow'].forEach(k=>{
    const r=_hW(k); if(!r) return;
    SPR['w_'+k]=r.spr;
    WMETA['w_'+k]={grip:r.grip,reach:r.reach,orb:r.orb||null,art:2};
  });
  ['shield','tome','orb','quiver','dagger'].forEach(k=>{
    const r=_hO(k); if(!r) return;
    SPR['o_'+k]=r.spr;
    WMETA['o_'+k]={grip:r.grip,reach:r.reach,orb:r.orb||null,art:2};
  });
  if(typeof iconCanvas==='function' && !window.HART_ICON_HOOKED){
    const oldIcon=iconCanvas;
    iconCanvas=function(n){ const c=_hIconCanvas(n); if(c) return c; return oldIcon(n); };
    window.HART_ICON_HOOKED=true;
  }
}

/* 인게임 손에 드는 무기 = 아트의 1/4 해상도(표시 크기 그대로)로 미리 축소 → 1:1 픽셀아트 */
const _hSmall={};
function hartSmall(prefix,kind,tier,evo){
  const key=prefix+'_'+kind+'|'+(tier||0)+'|'+(evo||0);
  if(_hSmall[key]) return _hSmall[key];
  const full=(prefix==='w')?tierWeaponSpr(kind,tier||0,evo||0):tierOffhandSpr(kind,tier||0,evo||0);
  const sp=SPR[prefix+'_'+kind]; if(!full||!sp) return null;
  const w=Math.max(3,Math.round(sp.w*HW_SC)), h=Math.max(3,Math.round(sp.h*HW_SC));
  const c=_hcv(w,h), g=c.getContext('2d');
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.drawImage(full,0,0,w,h);
  const out={c:c,w:w,h:h};
  _hSmall[key]=out; return out;
}

/* ============================================================================
   대장장이 망치 HD 아트 (제련 연출용) — 손잡이 끝이 회전 축
   ============================================================================ */
function hartHammer(){
  if(HWART.smithHammer) return HWART.smithHammer;
  const M=HMAT, O=1.7;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  // 손잡이 (아래 → 위)
  limb([[32,62],[32,26]],7,M.wood);
  limb([[30.4,62],[30.4,28]],2,M.woodL,0);
  limb([[30,40],[34,40]],3,M.leatherD,0);
  limb([[30,48],[34,48]],3,M.leatherD,0);
  limb([[30,54],[34,54]],3,M.leatherD,0);
  circ(32,63,4.2,M.leather);
  // 망치 머리
  poly([[14,8],[50,8],[52,14],[50,26],[14,26],[12,14]],M.steelD2);
  poly([[16,10],[48,10],[49.6,15],[48,24],[16,24],[14.4,15]],M.steel);
  poly([[17,11],[30,11],[29,22],[17,22]],M.steelL);
  poly([[18,12],[26,12],[25.4,17],[18,17]],M.steelH,0);
  poly([[36,11],[47,11],[48.2,15],[47,22],[36,22]],M.steelD,0);
  poly([[51,9],[56,12],[56,22],[51,25]],M.steelD);
  poly([[52,11],[55,13],[55,21],[52,23]],M.steelL,0);
  poly([[8,9],[13,12],[13,22],[8,25]],M.steelD);
  poly([[9,11],[12,13],[12,21],[9,23]],M.steelL,0);
  poly([[20,26],[44,26],[42,30],[22,30]],M.gold,0);
  poly([[21,26.6],[43,26.6],[42,28.4],[22,28.4]],M.goldL,0);
  const c=_hRenderParts(pts,64,68,2);
  HWART.smithHammer={c:c,pivot:[34,67],len:36};
  return HWART.smithHammer;
}

/* ============================================================================
   무기·보조무기 외형 진화 (+5강 단계마다 — 아이템 id 시드로 결정적)
   다크 판타지/고딕 메탈 톤: 흑철·건메탈·브론즈 + 보석/룬 포인트(오리지널 절차적 아트)
   ============================================================================ */
const EVO_ACC=[['#9c2820','#ff6a52'],['#5f32a8','#c39cff'],['#1e7f55','#6ef0b4'],['#b9832a','#ffe6a0'],['#2b58a8','#9fc8ff'],['#96305c','#ff8ac0']];
const EVO_METAL={dark:'#1d2430',steel:'#7c8ba2',light:'#dbe7f5',bronze:'#8a6428',gold:'#e0ae4e',wood:'#4a2f1a'};
/* 아이템 고유 시드 — id(없으면 이름·등급·부위) 기반 해시라 저장 데이터를 건드리지 않고 항상 같은 외형이 나온다 */
function evoSeedOf(it){
  if(!it) return 1;
  const s=(it.id||'')+'|'+(it.name||'')+'|'+(it.rar||0)+'|'+(it.slot||'');
  let h=2166136261;
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); }
  return (h>>>0)||1;
}
function evoHash(a,b){ let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263))|0; h=Math.imul(h^(h>>>13),1274126177); h^=h>>>16; return h>>>0; }
/* 강화 티어(5강 단위 1~20)별 외형 코드: 스타일 6종 × 포인트 색 6종 (0=기본) — 하락 후 다시 올라와도 같은 모습 */
function evoCodeOf(it, tier){
  if(!it||!(tier>0)) return 0;
  if(it.__evo>0) return it.__evo|0;   // 기록/경매 코드에 담긴 진화 외형 코드 우선
  const h=evoHash((evoSeedOf(it)^Math.imul(tier,2654435761))>>>0, tier*97+13);
  return 1+(h%6)*6+((h>>>8)%6);   // 1..36
}
function evoStyleAcc(code){ code=code|0; if(code<=0) return null; return {style:(code-1)%6, acc:Math.floor((code-1)/6)%6}; }
const EVO_FRAME={
 sword:{x0:15,x1:62,yc:13,h:4.5,gx:11,kind:'blade'},
 greatsword:{x0:17,x1:80,yc:17,h:6.5,gx:13,kind:'blade'},
 axe:{x0:38,x1:58,yc:21,h:14,gx:12,kind:'axe'},
 mace:{x0:25,x1:47,yc:19,h:11,gx:19,kind:'mace'},
 spear:{x0:72,x1:89,yc:11,h:5.2,gx:70,kind:'blade'},
 staff:{x0:52,x1:66,yc:15,h:8,gx:56,kind:'staff'},
 bow:{x0:22,x1:46,yc:33,h:27,gx:34,kind:'bow'},
 shield:{x0:2,x1:32,yc:16,h:13,gx:17,kind:'shield'},
 tome:{x0:2,x1:24,yc:15,h:13,gx:13,kind:'tome'},
 orb:{x0:3,x1:23,yc:13,h:10,gx:13,kind:'orb'},
 quiver:{x0:4,x1:22,yc:20,h:16,gx:13,kind:'quiver'},
 dagger:{x0:11,x1:35,yc:9,h:3,gx:8,kind:'blade'}
};
/* 스타일별 장식 파트(원 화면 밖으로 넘치지 않게 아트 좌표 0..W, 0..H 안에서만) */
function _hEvoParts(kind, style, acc){
  const fr=EVO_FRAME[kind]; if(!fr) return [];
  const A=EVO_ACC[((acc%EVO_ACC.length)+EVO_ACC.length)%EVO_ACC.length], M=EVO_METAL;
  const out=[];
  const poly=(p,c,ol)=>out.push({k:'poly',p:p,c:c,ol:ol==null?1.1:ol});
  const circ=(x,y,r,c,ol)=>out.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?1.1:ol});
  const limb=(p,w,c,ol)=>out.push({k:'limb',p:p,w:w,c:c,ol:ol==null?1.0:ol});
  const curve=(p,w,c,ol)=>out.push({k:'curve',p:p,w:w,c:c,ol:ol==null?1.0:ol});
  const P=(u,v)=>[fr.x0+(fr.x1-fr.x0)*u, fr.yc+(v||0)*fr.h];
  const T=fr.kind, g=fr.gx;
  if(T==='blade'){
    if(style===0){    // 풀러(피 홈) + 가드 보석 — 클레이모어풍
      poly([P(0.08,-0.30),P(0.84,-0.22),P(0.90,0),P(0.84,0.22),P(0.08,0.30)],M.dark,0);
      poly([P(0.06,-0.95),P(0.92,-0.80),P(0.92,-0.62),P(0.06,-0.72)],M.light,0);
      poly([P(0.06,0.72),P(0.92,0.62),P(0.92,0.80),P(0.06,0.95)],M.dark,0);
      circ(g,fr.yc,2.5,A[0]); circ(g,fr.yc,1.3,A[1],0);
    } else if(style===1){  // 톱날/가시 날 — 날 가장자리 톱니
      for(let i=0;i<5;i++){ const u=0.10+i*0.165;
        poly([P(u,-0.95),P(u+0.085,-0.95),P(u+0.042,-1.8)],M.steel);
        poly([P(u+0.02,-1.12),P(u+0.062,-1.12),P(u+0.042,-1.62)],M.light,0);
      }
      poly([[g-1,fr.yc-1.6],[g-6,fr.yc-6],[g+3,fr.yc-2.4]],M.bronze);
      poly([[g-1,fr.yc+1.6],[g-6,fr.yc+6],[g+3,fr.yc+2.4]],M.bronze);
      circ(g,fr.yc,1.9,A[0],0.8);
    } else if(style===2){  // 날개/뿔 가드
      poly([[g+1,fr.yc-1.5],[g-5,fr.yc-5],[g-10,fr.yc-10],[g-2,fr.yc-6],[g+4,fr.yc-2.2]],A[0]);
      poly([[g+1,fr.yc+1.5],[g-5,fr.yc+5],[g-10,fr.yc+10],[g-2,fr.yc+6],[g+4,fr.yc+2.2]],A[0]);
      poly([[g-6,fr.yc-6],[g-10,fr.yc-9.4],[g-5,fr.yc-5]],A[1],0);
      poly([[g-6,fr.yc+6],[g-10,fr.yc+9.4],[g-5,fr.yc+5]],A[1],0);
      circ(g-10.5,fr.yc,1.8,M.gold);
      poly([P(0.30,0),P(0.35,-0.5),P(0.40,0),P(0.35,0.5)],A[0],0.8);
    } else if(style===3){  // 룬 각인 + 에너지 날
      for(let i=0;i<3;i++){ const u=0.22+i*0.22, q=P(u+0.05,0);
        poly([P(u,0),P(u+0.05,-0.45),P(u+0.10,0),P(u+0.05,0.45)],A[1],0);
        circ(q[0],q[1],0.85,'#fff',0);
      }
      poly([P(0.04,-0.92),P(0.95,-0.84),P(0.95,-0.66),P(0.04,-0.74)],A[0],0);
      poly([P(0.04,0.92),P(0.95,0.84),P(0.95,0.66),P(0.04,0.74)],A[1],0);
    } else if(style===4){  // 십자 가드 + 폼멜 보석
      poly([[g-7,fr.yc-2.2],[g+9,fr.yc-1.4],[g+9,fr.yc+1.4],[g-7,fr.yc+2.2]],M.gold);
      poly([[g-6,fr.yc-1.5],[g+8,fr.yc-0.9],[g+8,fr.yc-0.2],[g-6,fr.yc-0.8]],M.light,0);
      circ(g,fr.yc,2.2,A[0]); circ(g,fr.yc,1.1,A[1],0);
      poly([[g-9,fr.yc-1.6],[g-13,fr.yc],[g-9,fr.yc+1.6]],M.bronze);
    } else {               // 흑철 밴드 + 흉철 폼멜
      for(const u of [0.28,0.60]){
        poly([P(u,-0.96),P(u+0.07,-0.96),P(u+0.07,0.96),P(u,0.96)],M.dark);
        poly([P(u+0.015,-0.9),P(u+0.035,-0.9),P(u+0.035,0.9),P(u+0.015,0.9)],M.steel,0);
      }
      poly([P(0,-0.92),P(0.055,-0.84),P(0.055,0.84),P(0,0.92)],M.steel);
      poly([[g-10,fr.yc-2.4],[g-14,fr.yc],[g-10,fr.yc+2.4],[g-6,fr.yc],[g-10,fr.yc-2.4]],M.dark);
      circ(g-10,fr.yc,1.1,A[1],0);
    }
  } else if(T==='axe'){
    const yc=fr.yc;
    if(style===0){   // 역날(양날 배틀액스)
      poly([[42,yc],[28,yc-11],[34,yc],[28,yc+11]],M.steel);
      poly([[41,yc],[30,yc-7],[34,yc]],M.light,0);
      poly([[41,yc],[30,yc+7],[34,yc]],M.dark,0);
      circ(48,yc,2.6,A[0]); circ(48,yc,1.3,A[1],0);
    } else if(style===1){ // 가시 달린 초승달
      for(let i=0;i<3;i++){ const yy=yc-10+i*10;
        poly([[56,yy-2.2],[63,yy],[56,yy+2.2]],M.steel);
        poly([[57,yy-0.8],[61,yy],[57,yy+0.8]],M.light,0);
      }
      poly([[50,yc-9.6],[54,yc-14.4],[54,yc-7]],M.light,0);
    } else if(style===2){ // 야수 뿔
      poly([[38,yc-8],[30,yc-16],[35,yc-20],[44,yc-10]],M.bronze);
      poly([[38,yc+8],[30,yc+16],[35,yc+20],[44,yc+10]],M.bronze);
      poly([[32.4,yc-15.4],[35,yc-19.4],[35.4,yc-14]],A[1],0);
      poly([[32.4,yc+15.4],[35,yc+19.4],[35.4,yc+14]],A[1],0);
    } else if(style===3){ // 룬 보석 + 룬
      poly([[48,yc],[52,yc-5],[56,yc],[52,yc+5]],A[0]);
      poly([[48,yc],[52,yc-5],[52,yc]],A[1],0);
      circ(52,yc+0.6,1.4,'#fff',0);
      poly([[40,yc-3],[44,yc-3],[44,yc+3],[40,yc+3]],M.dark,0);
    } else if(style===4){ // 십자 문양 + 사슬
      circ(44,yc,5.4,M.gold); circ(44,yc,3.6,M.dark,0);
      limb([[44,yc-4],[44,yc+4]],1.4,M.gold,0);
      limb([[40,yc],[48,yc]],1.4,M.gold,0);
      circ(22,yc,2,M.bronze); circ(18,yc+3,2,M.bronze); circ(15,yc+7,1.8,M.bronze);
    } else {           // 흑철 보강 + 가시
      poly([[38,yc-13],[42,yc-13],[42,yc+13],[38,yc+13]],M.dark);
      poly([[40,yc-12],[41,yc-12],[41,yc+12],[40,yc+12]],M.steel,0);
      poly([[57,yc-1.5],[63,yc],[57,yc+1.5]],M.light);
      poly([[52,yc-14],[55,yc-18],[58,yc-11]],M.steel);
      poly([[52,yc+14],[55,yc+18],[58,yc+11]],M.steel);
    }
  } else if(T==='mace'){
    const cx=36, cy=fr.yc, r=fr.h;
    if(style===0){ // 정상 가시
      poly([[cx-2,cy-r],[cx,cy-r-6],[cx+2,cy-r]],M.steel);
      poly([[cx-0.9,cy-r-1],[cx,cy-r-5.4],[cx+0.9,cy-r-1]],M.light,0);
      circ(cx,cy,3.4,A[0],0.8); circ(cx,cy,1.6,A[1],0);
    } else if(style===1){ // 별/스파이크 플랜지
      for(let i=0;i<4;i++){ const a=Math.PI/4+i*Math.PI/2;
        const x1=cx+Math.cos(a)*r*0.9, y1=cy+Math.sin(a)*r*0.9, x2=cx+Math.cos(a)*(r+3.4), y2=cy+Math.sin(a)*(r+3.4);
        const px=Math.cos(a+Math.PI/2), py=Math.sin(a+Math.PI/2);
        poly([[x1+px*3,y1+py*3],[x2,y2],[x1-px*3,y1-py*3]],M.steel);
        poly([[x1+px*1.2,y1+py*1.2],[x2,y2],[x1-px*1.2,y1-py*1.2]],M.light,0);
      }
      circ(cx,cy,3,A[0]); circ(cx,cy,1.5,A[1],0);
    } else if(style===2){ // 사슬
      circ(20,cy+6,2.2,M.bronze); circ(17.4,cy+10,2.2,M.bronze); circ(15,cy+14,2,M.bronze);
      circ(cx,cy,3.2,A[0],0.8); circ(cx,cy,1.4,A[1],0);
    } else if(style===3){ // 보석 박힌 헤드
      poly([[cx,cy-6],[cx+4.5,cy],[cx,cy+6],[cx-4.5,cy]],A[0]);
      poly([[cx,cy-6],[cx+4.5,cy],[cx,cy]],A[1],0);
      poly([[cx-1.2,cy-2.6],[cx+0.6,cy-3.6],[cx-0.4,cy-0.6]],'#fff',0);
      for(let i=0;i<4;i++){ const a=Math.PI/4+i*Math.PI/2; poly([[cx+Math.cos(a)*r,cy+Math.sin(a)*r],[cx+Math.cos(a)*(r+3),cy+Math.sin(a)*(r+3)],[cx+Math.cos(a+0.45)*r,cy+Math.sin(a+0.45)*r]],M.steel); }
    } else if(style===4){ // 십자 문양 헤드
      poly([[cx-1.6,cy-r-0.6],[cx+1.6,cy-r-0.6],[cx+1.6,cy+r+0.6],[cx-1.6,cy+r+0.6]],M.gold);
      poly([[cx-r-0.6,cy-1.6],[cx+r+0.6,cy-1.6],[cx+r+0.6,cy+1.6],[cx-r-0.6,cy+1.6]],M.gold);
      poly([[cx-0.6,cy-r+1],[cx+0.6,cy-r+1],[cx+0.6,cy+r-1],[cx-0.6,cy+r-1]],M.light,0);
    } else { // 흑철 링 + 가시
      circ(cx,cy,r+1.4,M.dark,1.0); circ(cx,cy,r-0.8,M.steel,0.8);
      for(let i=0;i<8;i++){ const a=i*Math.PI/4;
        poly([[cx+Math.cos(a)*r*0.95,cy+Math.sin(a)*r*0.95],[cx+Math.cos(a)*(r+3.6),cy+Math.sin(a)*(r+3.6)],[cx+Math.cos(a+0.4)*r*0.95,cy+Math.sin(a+0.4)*r*0.95]],M.steel);
      }
      circ(cx,cy,2.4,A[1],0);
    }
  } else if(T==='staff'){
    const ox=64, oy=15, r=8;
    if(style===0){ circ(ox,oy,r+1.8,M.gold,1.2); poly([[ox-1.2,oy-r-1],[ox,oy-r-7],[ox+1.2,oy-r-1]],M.steel); }
    else if(style===1){ curve([[ox-9,oy-6],[ox-1,oy-11],[ox+7,oy-7]],2.6,A[0],0.8); curve([[ox-9,oy+6],[ox-1,oy+11],[ox+7,oy+7]],2.6,A[0],0.8); circ(ox,oy,3.2,A[1]); }
    else if(style===2){ for(let i=0;i<7;i++){ const a=-Math.PI*0.9+i*Math.PI*0.3; poly([[ox+Math.cos(a)*r,oy+Math.sin(a)*r],[ox+Math.cos(a)*(r+4.6),oy+Math.sin(a)*(r+4.6)],[ox+Math.cos(a+0.28)*r,oy+Math.sin(a+0.28)*r]],M.gold); } circ(ox,oy,5.2,A[0]); circ(ox,oy,3.2,A[1],0); }
    else if(style===3){ poly([[ox,oy-7],[ox+4,oy],[ox,oy+7],[ox-4,oy]],A[0]); poly([[ox-1.2,oy-2.6],[ox+0.6,oy-3.6],[ox-0.6,oy-0.4]],'#fff',0); for(let i=0;i<3;i++){ poly([[30+i*8,13],[32+i*8,11],[34+i*8,13],[32+i*8,15]],M.gold,0.8); } }
    else if(style===4){ poly([[ox-6,oy-7],[ox-16,oy-13],[ox-8,oy-4]],A[0]); poly([[ox-6,oy+7],[ox-16,oy+13],[ox-8,oy+4]],A[0]); circ(ox,oy,5,M.gold); circ(ox,oy,3.2,A[1],0); }
    else { limb([[ox-10,oy-r+1],[ox-10,oy+r-1]],2.4,M.dark,0.8); limb([[ox-15,oy-r+1.5],[ox-15,oy+r-1.5]],2.0,M.dark,0.8); limb([[ox,oy-r-5],[ox,oy-r+1]],3,M.steel,0.8); circ(ox,oy,4,M.dark,1.0); circ(ox,oy,2.4,A[1],0); }
  } else if(T==='bow'){
    if(style===0){ // 가시 림
      poly([[24,9],[15,8],[22,12]],M.steel);
      poly([[24,57],[15,58],[22,54]],M.steel);
      poly([[45,26],[51,33],[45,40]],M.steel); poly([[46,29],[49,33],[46,37]],M.light,0);
    } else if(style===1){ // 날개형 림
      poly([[43,13],[50,4],[39,11]],A[0]); poly([[43,53],[50,62],[39,55]],A[0]);
      poly([[42,20],[49,15],[39,18]],M.steel); poly([[42,46],[49,51],[39,48]],M.steel);
    } else if(style===2){ // 뼈 장식 복합궁
      for(let i=0;i<4;i++){ const yy=15+i*10; poly([[46,yy],[51,yy+3],[46,yy+6]],M.bronze); }
      circ(48,33,2.6,A[0]); circ(48,33,1.3,A[1],0);
    } else if(style===3){ // 보석 라이저
      poly([[45,33],[51,27],[49,33],[51,39]],A[0]); poly([[46,33],[50,29],[48,33]],A[1],0);
      circ(29,33,1.8,A[1],0.8);
    } else if(style===4){ // 룬 밴드
      limb([[39,8],[31,14]],2.4,M.gold,0.8); limb([[39,58],[31,52]],2.4,M.gold,0.8);
      for(let i=0;i<3;i++){ poly([[44,26+i*7],[47,28+i*7],[44,30+i*7],[41,28+i*7]],A[1],0.7); }
    } else { // 흑철 보강
      limb([[40,12],[40,54]],4.0,M.dark,1.0); limb([[40,14],[40,52]],2.0,M.steel,0);
      poly([[42,3],[48,7],[42,11]],M.steel); poly([[42,63],[48,59],[42,55]],M.steel);
    }
  } else if(T==='shield'){
    const cx=17, cy=15;
    if(style===0){ // 보스 + 리벳
      circ(cx,cy,5.4,M.steel); circ(cx,cy,4.2,M.dark,0); circ(cx-1,cy-1,2.2,M.light,0);
      [[6,9],[28,9],[6,21],[28,21]].forEach(q=>{ circ(q[0],q[1],1.3,M.light,0.6); });
    } else if(style===1){ // 십자 문장
      poly([[cx-1.6,4],[cx+1.6,4],[cx+1.6,27],[cx-1.6,27]],M.gold);
      poly([[5,cy-1.6],[29,cy-1.6],[29,cy+1.6],[5,cy+1.6]],M.gold);
      poly([[cx-0.6,6],[cx+0.6,6],[cx+0.6,25],[cx-0.6,25]],M.light,0);
    } else if(style===2){ // 뿔
      poly([[3,8],[2,1],[9,5]],M.bronze); poly([[31,8],[32,1],[25,5]],M.bronze);
      poly([[3,17],[8,15],[3,13]],A[0]); poly([[31,17],[26,15],[31,13]],A[0]);
    } else if(style===3){ // 태양/별 문장
      for(let i=0;i<8;i++){ const a=i*Math.PI/4; poly([[cx+Math.cos(a)*4,cy+Math.sin(a)*4],[cx+Math.cos(a)*9.4,cy+Math.sin(a)*9.4],[cx+Math.cos(a+0.32)*4,cy+Math.sin(a+0.32)*4]],M.gold); }
      circ(cx,cy,4.2,A[0]); circ(cx,cy,2.4,A[1],0);
    } else if(style===4){ // 룬 보석
      poly([[cx,cy-6],[cx+5,cy],[cx,cy+7],[cx-5,cy]],A[0]);
      poly([[cx,cy-6],[cx+5,cy],[cx,cy]],A[1],0);
      poly([[cx-1.4,cy-2.4],[cx+0.4,cy-3.6],[cx-0.8,cy-0.4]],'#fff',0);
    } else { // 가시 테두리
      poly([[4,5],[9,8],[2,10]],M.steel); poly([[30,5],[25,8],[32,10]],M.steel);
      poly([[4,25],[9,22],[4,30]],M.steel); poly([[30,25],[25,22],[30,30]],M.steel);
      circ(cx,cy,4.4,M.dark,0.9); circ(cx,cy,2.6,A[1],0);
    }
  } else if(T==='tome'){
    if(style===0){ // 철제 버클
      poly([[2,3],[7,3],[7,6],[2,6]],M.gold); poly([[19,3],[24,3],[24,6],[19,6]],M.gold);
      poly([[2,24],[7,24],[7,27],[2,27]],M.gold); poly([[19,24],[24,24],[24,27],[19,27]],M.gold);
    } else if(style===1){ // 십자 문장
      poly([[12,9],[14,9],[14,22],[12,22]],M.gold); poly([[8,14],[18,14],[18,16],[8,16]],M.gold);
    } else if(style===2){ // 눈 문장
      poly([[8,15],[13,11],[18,15],[13,19]],M.light); circ(13,15,2.2,A[0],0.7); circ(13,15,1.1,M.dark,0);
    } else if(style===3){ // 룬 보석
      poly([[13,10],[17,15],[13,20],[9,15]],A[0]); poly([[13,10],[17,15],[13,15]],A[1],0);
      circ(13,15.6,1,'#fff',0);
    } else if(style===4){ // 철제 끈
      limb([[4,7],[22,23]],2.2,M.dark,0.8); limb([[4,8],[22,24]],1.0,M.steel,0);
      circ(13,15,2.4,M.gold,0.8);
    } else { // 오망성 문장
      const pts=[]; for(let i=0;i<5;i++){ const a=-Math.PI/2+i*Math.PI*2/5; pts.push([13+Math.cos(a)*6.4,15+Math.sin(a)*6.4]); }
      const star=[pts[0],pts[2],pts[4],pts[1],pts[3]];
      for(let i=0;i<5;i++){ limb([star[i],star[(i+1)%5]],1.1,A[1],0.5); }
      circ(13,15,1.6,A[0],0.6);
    }
  } else if(T==='orb'){
    const cx=13, cy=13;
    if(style===0){ circ(cx,cy,11.4,M.gold,1.2); }
    else if(style===1){ curve([[3,17],[8,23],[17,23],[23,17]],2.2,A[0],0.8); }
    else if(style===2){ for(let i=0;i<6;i++){ const a=i*Math.PI/3; poly([[cx+Math.cos(a)*9,cy+Math.sin(a)*9],[cx+Math.cos(a)*12.4,cy+Math.sin(a)*12.4],[cx+Math.cos(a+0.4)*9,cy+Math.sin(a+0.4)*9]],M.gold); } }
    else if(style===3){ circ(cx,cy,5.4,A[0],0.8); circ(cx,cy,3.2,A[1],0); circ(cx-1.3,cy-1.4,1.2,'#fff',0); }
    else if(style===4){ poly([[3,10],[1,4],[8,7]],A[0]); poly([[23,10],[25,4],[18,7]],A[0]); circ(cx,cy,3,A[1],0.6); }
    else { for(let i=0;i<4;i++){ const a=i*Math.PI/2+Math.PI/4; poly([[cx+Math.cos(a)*10,cy+Math.sin(a)*10],[cx+Math.cos(a)*12.6,cy+Math.sin(a)*12.6],[cx+Math.cos(a+0.5)*10,cy+Math.sin(a+0.5)*10]],M.steel); } }
  } else if(T==='quiver'){
    if(style===0){ poly([[4,9],[22,9],[22,12],[4,12]],M.gold); circ(13,20,2.2,A[0],0.8); }
    else if(style===1){ limb([[6,14],[20,28]],2.2,M.bronze,0.8); }
    else if(style===2){ poly([[4,8],[2,2],[9,7]],M.bronze); poly([[22,8],[24,2],[17,7]],M.bronze); }
    else if(style===3){ poly([[13,15],[17,21],[13,27],[9,21]],A[0]); poly([[13,15],[17,21],[13,21]],A[1],0); }
    else if(style===4){ limb([[7,19],[19,19]],1.8,M.gold,0.7); limb([[7,24],[19,24]],1.8,M.gold,0.7); }
    else { poly([[4,30],[22,30],[20,35],[6,35]],M.dark); poly([[6,31],[20,31],[19,34],[7,34]],M.steel,0); circ(13,13,1.8,A[1],0.6); }
  }
  return out;
}
const _hWVarCache={};
/* 티어가 올라갈수록 장식이 한 겹씩 더해진다 (+30 보석 → +60 날개/뿔 → +80 정점 보옥) — 실루엣 자체가 발전 */
function _hEvoTierParts(kind, tier, acc){
  const fr=EVO_FRAME[kind]; if(!fr||!(tier>=6)) return [];
  const A=EVO_ACC[((acc%EVO_ACC.length)+EVO_ACC.length)%EVO_ACC.length], M=EVO_METAL;
  const out=[];
  const poly=(p,c,ol)=>out.push({k:'poly',p:p,c:c,ol:ol==null?1.0:ol});
  const circ=(x,y,r,c,ol)=>out.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?0.8:ol});
  const limb=(p,w,c,ol)=>out.push({k:'limb',p:p,w:w,c:c,ol:ol==null?0.7:ol});
  const K=fr.kind, yc=fr.yc, P=(u,v)=>[fr.x0+(fr.x1-fr.x0)*u, yc+(v||0)*fr.h];
  if(tier>=6){
    if(K==='blade'){ const c0=P(0.46,0); poly([P(0.46,-0.20),P(0.52,0),P(0.46,0.20),P(0.40,0)],A[0],0.6); circ(c0[0],c0[1],0.9,A[1],0); }
    else if(K==='staff'){ circ(64,15,2.4,A[1],0.5); }
    else if(K==='bow'){ circ(47,33,1.5,A[1],0.5); }
    else if(K==='axe'){ circ(46,yc,1.9,A[1],0.5); }
    else if(K==='mace'){ circ(36,yc,1.5,A[1],0.5); }
  }
  if(tier>=12){
    if(K==='blade'){ poly([P(0.62,-0.9),P(0.86,-1.65),P(0.72,-0.75)],M.steel); poly([P(0.62,0.9),P(0.86,1.65),P(0.72,0.75)],M.steel); }
    else if(K==='staff'){ limb([[52,7],[46,2]],1.5,M.gold,0.5); limb([[52,23],[46,28]],1.5,M.gold,0.5); }
    else if(K==='bow'){ poly([[41,11],[47,3],[45,12]],A[0]); poly([[41,55],[47,63],[45,54]],A[0]); }
    else if(K==='axe'){ poly([[44,yc-12],[40,yc-17],[40,yc-8]],M.steel); poly([[44,yc+12],[40,yc+17],[40,yc+8]],M.steel); }
    else if(K==='mace'){ poly([[31,yc-7],[27,yc-10],[32,yc-2]],M.steel); poly([[41,yc+7],[45,yc+10],[40,yc+2]],M.steel); }
  }
  if(tier>=16){
    if(K==='blade'){ const t0=P(0.95,0); circ(t0[0],t0[1],1.5,A[1],0.5); }
    else if(K==='staff'){ circ(64,15,3.4,A[0],0.5); }
    else if(K==='bow'){ circ(47,33,2.2,A[0],0.5); }
    else if(K==='axe'||K==='mace'){ circ(42,yc,1.8,A[0],0.5); }
  }
  return out;
}
/* 변형(진화) 주무기 스프라이트 — 기본 스프라이트와 같은 캔버스 크기·손잡이(grip) 기준을 유지한다 */
function _hWVar(kind, style, acc, tier){
  const key=kind+'|'+style+'|'+acc+'|'+(tier||0);
  if(_hWVarCache[key]) return _hWVarCache[key];
  const r=_hW(kind); if(!r){ return null; }
  const extra=_hEvoParts(kind, style, acc).concat(_hEvoTierParts(kind, tier||0, acc));
  if(!extra.length){ _hWVarCache[key]=r; return r; }
  const c=_hRenderParts(r.parts.concat(extra), r.W, r.H, 2);
  const sp=_hMakeSpr(c);
  const res={spr:sp,parts:r.parts,W:r.W,H:r.H,grip:r.grip,reach:r.reach,orb:r.orb,art:r.art};
  _hWVarCache[key]=res; return res;
}
const _hOVarCache={};
function _hOVar(kind, style, acc, tier){
  if(kind==='tome') return _hTomeRes(style);
  const key=kind+'|'+style+'|'+acc+'|'+(tier||0);
  if(_hOVarCache[key]) return _hOVarCache[key];
  const r=_hO(kind); if(!r){ return null; }
  const extra=_hEvoParts(kind, style, acc).concat(_hEvoTierParts(kind, tier||0, acc));
  if(!extra.length){ _hOVarCache[key]=r; return r; }
  const c=_hRenderParts(r.parts.concat(extra), r.W, r.H, 2);
  const sp=_hMakeSpr(c);
  const res={spr:sp,parts:r.parts,W:r.W,H:r.H,grip:r.grip,reach:r.reach,orb:r.orb,art:r.art};
  _hOVarCache[key]=res; return res;
}
/* 진화 코드가 있으면 변형 스프라이트, 없으면 기본 스프라이트 */
function evoWeaponRes(prefix, kind, evoCode, tier){
  const sa=evoStyleAcc(evoCode);
  if(!sa) return (prefix==='w')?_hW(kind):_hO(kind);
  return (prefix==='w')?_hWVar(kind, sa.style, sa.acc, tier):_hOVar(kind, sa.style, sa.acc, tier);
}

/* ============================================================================
   마법서(보조무기) — 입체 사선(3/4) 두꺼운 양장 마법서 (오리지널 절차적 아트)
   +5강 진화 테마 6종: 아케인 네이비 · 문라이트 블루 · 크림슨 그라모어 · 에인션트 고서 · 바이올렛 마도서 · 엘드리치 포레스트
   ============================================================================ */
const TOME_THEMES=[
 {name:'아케인 네이비',   cover:'#22376e', dark:'#131d3c', light:'#3a56a0', trim:'#c9a24a', trimL:'#f0d488', gem:'#8fd8ff', gemL:'#ffffff', ribbon:'#3a6fd0', emblem:'burst'},
 {name:'문라이트 블루',   cover:'#2b6ab0', dark:'#173f6e', light:'#4a90d8', trim:'#e0b850', trimL:'#fff0b0', gem:'#fff2a8', gemL:'#ffffff', ribbon:'#e0b850', emblem:'moon'},
 {name:'크림슨 그라모어', cover:'#7a1f22', dark:'#4a1013', light:'#a83034', trim:'#9a8c7a', trimL:'#d8cbb8', gem:'#4fd0e8', gemL:'#e8fcff', ribbon:'#d8cbb8', emblem:'diamond'},
 {name:'에인션트 고서',   cover:'#4a2f1c', dark:'#2a1a0e', light:'#6e4828', trim:'#d0a04a', trimL:'#ffe6a0', gem:'#cfe6ff', gemL:'#ffffff', ribbon:'#8a5a2a', emblem:'circle'},
 {name:'바이올렛 마도서', cover:'#4a2a78', dark:'#2a164a', light:'#6e46a8', trim:'#e0b040', trimL:'#fff0b0', gem:'#d8a8ff', gemL:'#ffffff', ribbon:'#c09030', emblem:'crest'},
 {name:'엘드리치 포레스트', cover:'#1f3a26', dark:'#102218', light:'#335c3e', trim:'#8a6a2a', trimL:'#d8b45a', gem:'#8fffa8', gemL:'#e8ffe8', ribbon:'#3a5c2a', emblem:'eye'}
];
const _hTomeCache={};
function _hTomeRes(theme){
  theme=(((theme|0)%6)+6)%6;
  if(_hTomeCache[theme]) return _hTomeCache[theme];
  const T=TOME_THEMES[theme];
  const W=30, H=30;
  const pts=[];
  const poly=(p,c,ol)=>pts.push({k:'poly',p:p,c:c,ol:ol==null?1.0:ol});
  const limb=(p,w,c,ol)=>pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?0.6:ol});
  const circ=(x,y,r,c,ol)=>pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?0.6:ol});
  const O=[4.2,21.4], U=[11.2,4.2], V=[7.2,-15.0];    // 앞표지: 좌하단 O, 가로 U, 세로 V (3/4 사선)
  const PT=(u,v)=>[O[0]+U[0]*u+V[0]*v, O[1]+U[1]*u+V[1]*v];
  const off=(p,d)=>[p[0]+d[0],p[1]+d[1]];
  const WT=[2.7,1.45], WB=[3.1,1.7];
  // 뒤표지(두께)
  poly([off(PT(0,0),WB),off(PT(1,0),WB),off(PT(1,1),WB),off(PT(0,1),WB)],T.dark,1.0);
  // 페이지 단면(오른쪽 옆면·아랫면) — 두꺼운 크림색 + 페이지 줄 질감
  poly([PT(1,0),PT(1,1),off(PT(1,1),WT),off(PT(1,0),WT)],'#e8dcc0',0.9);
  poly([off(PT(1,0),WT),off(PT(1,1),WT),off(PT(1,1),WB),off(PT(1,0),WB)],'#b9a37c',0.8);
  poly([PT(0,0),PT(1,0),off(PT(1,0),WT),off(PT(0,0),WT)],'#dbd0b4',0.9);
  for(let i=1;i<=2;i++){ const k=i/3;
    const a=PT(1,0), b=PT(1,1);
    limb([[a[0]+WT[0]*k, a[1]+WT[1]*k],[b[0]+WT[0]*k, b[1]+WT[1]*k]],0.5,'#b09a72',0);
  }
  // 책등(스파인) — 왼쪽 두꺼운 띠 + 금 밴드
  const SP=[-1.9,0.55];
  poly([off(PT(0,0),SP),PT(0,0),PT(0,1),off(PT(0,1),SP)],T.dark,1.0);
  poly([off(PT(0,0.08),SP),PT(0,0.08),PT(0,0.24),off(PT(0,0.24),SP)],T.trim,0.4);
  poly([off(PT(0,0.76),SP),PT(0,0.76),PT(0,0.92),off(PT(0,0.92),SP)],T.trim,0.4);
  // 앞표지 + 윗변 하이라이트
  poly([PT(0,0),PT(1,0),PT(1,1),PT(0,1)],T.cover,1.1);
  poly([PT(0,0.90),PT(1,0.90),PT(1,1),PT(0,1)],T.light,0);
  // 표지 안쪽 테두리
  limb([PT(0.08,0.08),PT(0.92,0.08)],0.7,T.trim,0);
  limb([PT(0.92,0.08),PT(0.92,0.92)],0.7,T.trim,0);
  limb([PT(0.92,0.92),PT(0.08,0.92)],0.7,T.trim,0);
  limb([PT(0.08,0.92),PT(0.08,0.08)],0.7,T.trim,0);
  // 금장 코너 브래킷
  poly([PT(0.08,0.08),PT(0.24,0.08),PT(0.08,0.24)],T.trim,0.4);
  poly([PT(0.92,0.08),PT(0.76,0.08),PT(0.92,0.24)],T.trim,0.4);
  poly([PT(0.92,0.92),PT(0.76,0.92),PT(0.92,0.76)],T.trim,0.4);
  poly([PT(0.08,0.92),PT(0.24,0.92),PT(0.08,0.76)],T.trim,0.4);
  // 중앙 엠블럼 (테마별)
  const C=PT(0.5,0.5);
  const E=T.emblem;
  if(E==='burst'){
    for(let i=0;i<8;i++){ const a=i*Math.PI/4; const dx=Math.cos(a)*0.25, dy=Math.sin(a)*0.25;
      limb([PT(0.5+dx*0.28,0.5+dy*0.28),PT(0.5+dx,0.5+dy)], i%2?1.3:0.9, T.gem, 0);
    }
    circ(C[0],C[1],2.6,T.gem); circ(C[0]-0.6,C[1]-0.6,1.5,T.gemL,0);
    poly([PT(0.30,0.50),PT(0.5,0.32),PT(0.70,0.50),PT(0.5,0.68)],T.gemL,0.5);
    circ(C[0],C[1],1.3,'#ffffff',0);
  } else if(E==='moon'){
    circ(C[0],C[1],2.8,T.gem,0.6);
    circ(C[0]+1.15,C[1]-0.15,2.35,T.cover,0);
    circ(C[0]+1.7,C[1]+0.7,0.7,T.trimL,0); circ(C[0]+1.9,C[1]-1.1,0.55,T.trimL,0); circ(C[0]+2.2,C[1]+0.1,0.4,T.trimL,0);
    poly([PT(0.24,0.30),PT(0.27,0.24),PT(0.30,0.30),PT(0.27,0.36)],T.trimL,0);
    poly([PT(0.74,0.70),PT(0.77,0.64),PT(0.80,0.70),PT(0.77,0.76)],T.trimL,0);
  } else if(E==='diamond'){
    poly([PT(0.5,0.28),PT(0.72,0.5),PT(0.5,0.72),PT(0.28,0.5)],T.gem,0.8);
    poly([PT(0.5,0.36),PT(0.64,0.5),PT(0.5,0.64),PT(0.36,0.5)],T.dark,0);
    poly([PT(0.5,0.40),PT(0.60,0.5),PT(0.5,0.60),PT(0.40,0.5)],T.gemL,0);
    limb([PT(0.28,0.5),PT(0.14,0.5)],0.7,T.trim,0); limb([PT(0.72,0.5),PT(0.86,0.5)],0.7,T.trim,0);
  } else if(E==='circle'){
    circ(C[0],C[1],3.4,T.trim,0.8);
    circ(C[0],C[1],2.4,T.trimL,0.5);
    for(let i=0;i<6;i++){ const a=i*Math.PI/3; const x=C[0]+Math.cos(a)*2.9, y=C[1]+Math.sin(a)*2.2;
      limb([[x,y],[x+Math.cos(a)*0.8,y+Math.sin(a)*0.6]],0.8,T.trim,0); }
    circ(C[0],C[1],1.5,T.gem); circ(C[0]-0.4,C[1]-0.4,0.7,T.gemL,0);
  } else if(E==='crest'){
    poly([PT(0.5,0.26),PT(0.70,0.34),PT(0.70,0.54),PT(0.5,0.74),PT(0.30,0.54),PT(0.30,0.34)],T.dark,0.8);
    poly([PT(0.5,0.31),PT(0.66,0.38),PT(0.66,0.52),PT(0.5,0.67),PT(0.34,0.52),PT(0.34,0.38)],T.trim,0.5);
    poly([PT(0.5,0.38),PT(0.60,0.50),PT(0.5,0.62),PT(0.40,0.50)],T.gem,0.5);
    circ(C[0],C[1],0.9,T.gemL,0);
  } else {
    poly([PT(0.26,0.50),PT(0.5,0.36),PT(0.74,0.50),PT(0.5,0.64)],T.gemL,0.8);
    circ(C[0],C[1],1.7,T.gem); circ(C[0],C[1],0.9,'#10281a',0);
    circ(C[0]-0.5,C[1]-0.5,0.4,T.gemL,0);
    limb([PT(0.30,0.26),PT(0.42,0.42)],0.9,T.trim,0); limb([PT(0.70,0.26),PT(0.58,0.42)],0.9,T.trim,0);
  }
  // 가죽/철제 버클(오른쪽 가장자리 잠금장치)
  const M0=PT(0.92,0.5), M1=off(PT(1.02,0.5),WT);
  poly([PT(0.86,0.44),PT(1.02,0.44),PT(1.02,0.56),PT(0.86,0.56)],T.dark,0.6);
  poly([PT(0.88,0.46),PT(1.0,0.46),PT(1.0,0.54),PT(0.88,0.54)],T.trim,0.5);
  circ(PT(0.94,0.50)[0],PT(0.94,0.50)[1],1.0,T.gemL,0.5);
  // 책갈피 리본
  const RB=PT(0.68,0.0);
  poly([RB,[RB[0]+1.2,RB[1]+0.45],[RB[0]+1.5,RB[1]+4.6],[RB[0]+0.3,RB[1]+4.1]],T.ribbon,0.7);
  const c=_hRenderParts(pts,W,H,2);
  const spr=_hMakeSpr(c);
  const res={spr:spr,parts:pts,W:W,H:H,grip:[W/2+2,H*0.5+2],reach:14,orb:null,art:2,theme:theme};
  _hTomeCache[theme]=res; return res;
}

/* ================= p4b_render.js (강화 티어 스프라이트·오라 이펙트) ================= */
const _oTint={};
function tierOffhandSpr(kind,tier,evo){
  const sp=SPR['o_'+kind]||SPR.o_shield; if(!sp) return null;
  const ev=evo|0;
  const er=(ev>0&&typeof evoWeaponRes==='function')?evoWeaponRes('o',kind,ev,tier||0):null;
  const src=(er&&er.spr)?er.spr:sp;
  const tint=(tier>0)&&(tier<20);
  if(!ev&&!tint) return sp.c;   // 0 기본 · 20 무지개는 원본 + FX
  const key=kind+'|'+tier+'|'+ev; if(_oTint[key]) return _oTint[key];
  try{
    const c=document.createElement('canvas'); c.width=src.w; c.height=src.h;
    const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
    g.drawImage(src.c,0,0);
    if(tint){
      g.globalCompositeOperation='source-atop';
      g.globalAlpha=0.32; g.fillStyle='rgb('+WTIER_RGB[tier].join(',')+')'; g.fillRect(0,0,src.w,src.h);
      g.globalAlpha=1; g.globalCompositeOperation='source-over';
    }
    _oTint[key]=c; return c;
  }catch(e){ return src.c; }
}
const _wTint={};
function tierWeaponSpr(kind,tier,evo){
  const sp=SPR['w_'+kind]||SPR.w_sword; if(!sp) return null;
  const ev=evo|0;
  const er=(ev>0&&typeof evoWeaponRes==='function')?evoWeaponRes('w',kind,ev,tier||0):null;
  const src=(er&&er.spr)?er.spr:sp;
  const tint=(tier>0)&&(tier<20);
  if(!ev&&!tint) return sp.c;   // 0 기본 · 20 무지개는 원본 + FX
  const key=kind+'|'+tier+'|'+ev; if(_wTint[key]) return _wTint[key];
  try{
    const c=document.createElement('canvas'); c.width=src.w; c.height=src.h;
    const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
    g.drawImage(src.c,0,0);
    if(tint){
      g.globalCompositeOperation='source-atop';
      g.globalAlpha=0.32; g.fillStyle='rgb('+WTIER_RGB[tier].join(',')+')'; g.fillRect(0,0,src.w,src.h);
      g.globalAlpha=1; g.globalCompositeOperation='source-over';
    }
    _wTint[key]=c; return c;
  }catch(e){ return src.c; }
}
/* (g, 손잡이 x, 손잡이 y, 무기 각도, 도달거리, 티어 0~20, 시간) — 인게임 무기·페이퍼돌·대장간 전시대 공용 */
function weaponTierFx(g,pvx,pvy,ang,reach,tier,t){
  if(!(tier>0)) return;
  const cs=Math.cos(ang), sn=Math.sin(ang);
  const bx=pvx+cs*reach*0.58, by=pvy+sn*reach*0.58;
  const tx=pvx+cs*reach*0.96, ty=pvy+sn*reach*0.96;
  const tw=0.5+0.5*Math.sin(t*7);
  const c1=tierCol(tier,1,t), cA=(a)=>tierCol(tier,a,t);
  const glow=(x,y,r,a,col)=>{ const gr=g.createRadialGradient(x,y,Math.max(0.1,r*0.1),x,y,r);
    gr.addColorStop(0,col); gr.addColorStop(0.55,col); gr.addColorStop(1,'rgba(0,0,0,0)');
    g.save(); g.globalAlpha=a; g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill(); g.restore(); };
  // 1) 기본 빛무리 (모든 티어) — 작아진 무기·캐릭터에 맞춰 크기·농도 축소
  glow(bx,by,reach*0.52,0.18+0.10*tw,cA(0.45));
  glow(tx,ty,Math.max(3,reach*0.20),0.20+0.14*tw,cA(0.5));
  // 2) 반짝이 별 (티어 2+)
  if(tier>=2){ const n=Math.min(8,2+Math.floor(tier/3));
    g.save(); g.fillStyle=c1;
    for(let i=0;i<n;i++){ const a=t*1.6+i*2.399, rr=reach*0.34+4*Math.sin(t*4+i*1.3);
      const px=bx+Math.cos(a)*rr*0.7+cs*(i%2?6:-6), py=by+Math.sin(a)*rr*0.55+sn*(i%2?6:-6);
      g.globalAlpha=0.5+0.5*Math.sin(t*6+i); g.fillRect(Math.round(px),Math.round(py),1.5,1.5); }
    g.restore(); }
  // 3) 전격 아크 (티어 6+ / 14+ 강화)
  if(tier>=6){ const n=tier>=14?4:(tier>=9?3:2);
    g.save(); g.strokeStyle=c1; g.lineWidth=1; g.globalAlpha=0.5+0.4*Math.sin(t*13);
    for(let i=0;i<n;i++){ const u=(i+1)/(n+1), ox=pvx+cs*reach*u, oy=pvy+sn*reach*u;
      const a0=Math.atan2(sn,cs)+(i%2?1:-1)*1.2, L=5+3*Math.sin(t*9+i);
      g.beginPath(); g.moveTo(ox,oy); g.lineTo(ox+Math.cos(a0)*L*0.5+2, oy+Math.sin(a0)*L*0.5-1); g.lineTo(ox+Math.cos(a0)*L, oy+Math.sin(a0)*L); g.stroke(); }
    g.restore(); }
  // 4) 불티·불꽃 (티어 9+ / 12+ 진홍 화염)
  if(tier>=9){ const n=tier>=12?7:5;
    g.save();
    for(let i=0;i<n;i++){ const ph=(t*1.6+i*0.37)%1, a=t*0.8+i*1.1;
      g.globalAlpha=(1-ph)*0.85; g.fillStyle=(tier>=12)?(i%2?'rgba(255,210,110,1)':c1):c1;
      g.fillRect(Math.round(bx+Math.cos(a)*(reach*0.3+ph*8)+cs*(i-n/2)*2), Math.round(by+Math.sin(a)*(reach*0.22+ph*7)-ph*10), 1.8,1.8); }
    g.restore(); }
  // 5) 회전 룬 마법진 (티어 13+ / 18+ 이중)
  if(tier>=13){
    g.save(); g.translate(bx,by); g.rotate(t*0.9); g.strokeStyle=cA(0.75); g.lineWidth=1;
    const rr=reach*0.55;
    for(let i=0;i<8;i++){ g.beginPath(); g.arc(0,0,rr,i*0.785,i*0.785+0.42); g.stroke(); }
    if(tier>=18){ g.rotate(-t*1.7); g.strokeStyle=cA(0.5);
      for(let i=0;i<6;i++){ g.beginPath(); g.arc(0,0,rr*0.72,i*1.047,i*1.047+0.52); g.stroke(); } }
    g.restore(); }
  // 6) 빛줄기 (티어 15+ / 16+ 이중)
  if(tier>=15){
    g.save(); g.globalAlpha=0.45+0.25*tw; g.fillStyle=cA(0.8);
    const wdt=tier>=16?2:1.5;
    g.fillRect(Math.round(tx-wdt/2), Math.round(ty-reach*0.9), wdt, Math.round(reach*0.9));
    if(tier>=16) g.fillRect(Math.round(bx-wdt/2), Math.round(by-reach*0.7), wdt, Math.round(reach*0.7));
    g.restore(); }
  // 7) 홀로 광륜 (티어 15+)
  if(tier>=15){ g.save(); g.translate(tx,ty); g.rotate(t*1.4);
    g.strokeStyle=cA(0.7); g.lineWidth=1.4; g.beginPath(); g.ellipse(0,0,reach*0.36,reach*0.16,0,0,6.2832); g.stroke();
    g.restore(); }
  // 8) 초월 성광 별폭주 (티어 19+)
  if(tier>=19){ g.save(); g.fillStyle=c1; const n=tier>=20?12:8;
    for(let i=0;i<n;i++){ const a=-t*1.8+i*6.2832/n, rr=reach*(0.45+0.15*Math.sin(t*3+i));
      g.globalAlpha=0.55+0.45*Math.sin(t*7+i*1.7); const px=Math.round(tx+Math.cos(a)*rr), py=Math.round(ty+Math.sin(a)*rr*0.8);
      g.fillRect(px,py,2,2); g.fillRect(px-1,py,1,1); g.fillRect(px,py-1,1,1); g.fillRect(px+1,py,1,1); g.fillRect(px,py+1,1,1); }
    g.restore(); }
  // 9) 신화 무지개 후광 (티어 20)
  if(tier>=20){ g.save(); g.translate(bx,by); g.rotate(-t*2.1);
    const cols=[[255,90,90],[255,200,80],[120,240,140],[90,200,255],[150,120,255],[255,120,220]];
    for(let i=0;i<6;i++){ g.strokeStyle='rgba('+cols[i].join(',')+',0.85)'; g.lineWidth=2;
      g.beginPath(); g.arc(0,0,reach*0.68,i*1.047,i*1.047+0.72); g.stroke(); }
    g.restore(); }
}
/* ---------- 주무기 HD 도트 스프라이트 (검·대검·도끼·망치·창·지팡이·활 · 휘두름 모션) ---------- */
function equippedWeaponKind(p){
  const it=p.equipped.main;
  if(it) return {kind:weaponKindOf(it), rar:it.rar, has:true, enh:enhOf(it)};
  return {kind:defaultWeaponKind(p.cls), rar:-1, has:false, enh:0};
}
/* ================= p5_ui.js (drawPaperdoll — 7.2등신 HD 페이퍼돌) ================= */
/* ---------- 페이퍼돌 HD 피규어 (하데스 비율 7.2등신 · 64x96 아트 · 128x192 표시) ---------- */
function pdAura(g,x,y,r,tier){
  const tw=0.5+0.5*Math.sin(G.time*7+x);
  const c=tier===0?'#cfe6ff':tier===1?'#3fe0c0':tier===2?'#b487e8':tier===3?'#ffd84a':tier===4?'#ff5a2a':'#fff6c8';
  const gr=g.createRadialGradient(x,y,1,x,y,r);
  gr.addColorStop(0,c); gr.addColorStop(0.5,c); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.globalAlpha=0.5+0.22*tw;
  g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill(); g.globalAlpha=1;
  g.fillStyle=tier>=4?'#ffd84a':'#ffffff';
  for(let i=0;i<3;i++){ const a=G.time*1.6+i*2.1, rr=r*0.55; g.fillRect(Math.round(x+Math.cos(a)*rr),Math.round(y+Math.sin(a)*rr),1,1); }
}
function pdEnhTier(enh){ if(enh<=0) return -1; if(enh>=100) return 5; if(enh>=80) return 4; if(enh>=60) return 3; if(enh>=40) return 2; if(enh>=20) return 1; return 0; }
const PD_ANG={sword:-78,greatsword:-72,axe:-66,mace:-64,spear:-74,staff:-96,bow:-90};
function drawPaperdoll(cv,p){
  const W=128,H=192; if(cv.width!==W) cv.width=W; if(cv.height!==H) cv.height=H;
  const g=cv.getContext('2d'); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.clearRect(0,0,W,H);
  const cls=p.cls;
  const tint=cls==='mage'?'rgba(150,110,240,':cls==='archer'?'rgba(90,190,110,':'rgba(110,150,220,';
  const grd=g.createRadialGradient(64,100,3,64,100,80);
  grd.addColorStop(0,tint+'0.34)'); grd.addColorStop(.55,tint+'0.12)'); grd.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=grd; g.fillRect(0,0,W,H);
  for(let y=170;y<H;y++) for(let x=0;x<W;x++){
    const dx=(x+0.5-64)/44, dy=(y+0.5-186)/9.2, d=Math.sqrt(dx*dx+dy*dy);
    if(d>0.74&&d<1.05){ g.fillStyle='rgba(190,150,80,'+(d>0.88?0.14:0.34)+')'; g.fillRect(x,y,1,1); }
    else if(d>0.5&&d<0.56){ g.fillStyle='rgba(190,150,80,0.20)'; g.fillRect(x,y,1,1); }
  }
  const PD_H=100, GY=174, disp=134, k=disp/PD_H, ws=disp*0.0104;
  const d=hartChar(cls,-1,PD_H,false);
  const an=hartAnchors(d);
  const hm=[64+an.main[0]*k, GY+an.main[1]*k];
  const ho=[64+an.off[0]*k-6, GY+an.off[1]*k];
  g.fillStyle='rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(60,GY+2,30,7,-0.16,0,6.2832); g.fill();
  const w=equippedWeaponKind(p);
  const wTier=Math.min(20,Math.floor((w.enh||0)/5));
  const wEvo=(p.equipped.main&&typeof evoCodeOf==='function')?evoCodeOf(p.equipped.main,wTier):0;
  const wT=pdEnhTier(w.enh||0);
  const ang=(PD_ANG[w.kind]!=null?PD_ANG[w.kind]:-78)*Math.PI/180;
  const ax=hm[0]+Math.cos(ang)*48, ay=hm[1]+Math.sin(ang)*48;
  if(wT>=0) pdAura(g,ax,ay,wT>=4?22:18,wT);
  else if(w.rar===3) pdAura(g,ax,ay,16,3);
  const oh=p.equipped.offhand;
  if(oh){ const ot=pdEnhTier(enhOf(oh)); if(ot>=0) pdAura(g,ho[0],ho[1]-6,ot>=4?20:15,ot); }
  if(w.kind==='bow'){
    const sp=SPR.w_bow, m=WMETA.w_bow;
    g.save(); g.translate(66,GY-disp*0.62); g.rotate(-0.16);
    g.drawImage(tierWeaponSpr('bow',wTier,wEvo)||sp.c,-sp.w*ws*0.5,-sp.h*ws*0.5,sp.w*ws,sp.h*ws);
    g.restore();
    if(wTier>0) weaponTierFx(g, 66, GY-disp*0.62, -0.16, m.reach*ws, wTier, G.time);
  }
  g.drawImage(d.c, Math.round(64-d.w*k/2), Math.round(GY-d.fy*k), Math.round(d.w*k), Math.round(d.h*k));
  if(oh){
    const ks=offhandKindOf(oh), os=SPR['o_'+ks]||SPR.o_shield, omm=WMETA['o_'+ks]||WMETA.o_shield;
    const ow=os.w*ws, ohh=os.h*ws;
    const ohTier=Math.min(20,Math.floor(enhOf(oh)/5));
    const ospr=tierOffhandSpr(ks,ohTier,evoCodeOf(oh,ohTier))||os.c;
    if(ks==='dagger'){
      g.save(); g.translate(ho[0],ho[1]); g.rotate(-0.75);
      g.drawImage(ospr,-omm.grip[0]*ws,-omm.grip[1]*ws,ow,ohh);
      if(ohTier>0) weaponTierFx(g,0,0,0,omm.reach*ws,ohTier,G.time);
      g.restore();
    } else if(ks==='quiver'){
      g.save(); g.translate(ho[0]-2,ho[1]-10); g.rotate(0.30);
      g.drawImage(ospr,-ow/2,-ohh/2,ow,ohh);
      if(ohTier>0) weaponTierFx(g,0,ohh*0.15,0.30,omm.reach*ws,ohTier,G.time);
      g.restore();
    } else {
      g.drawImage(ospr,ho[0]-ow/2,ho[1]-ohh/2,ow,ohh);
      if(ohTier>0) weaponTierFx(g,ho[0],ho[1],-Math.PI/2,omm.reach*ws,ohTier,G.time);
    }
    if(oh.rar>=2){ g.fillStyle=RARITY[oh.rar].c; g.fillRect(ho[0]-22,ho[1]-14,3,3); g.fillRect(ho[0]-28,ho[1]+8,2,2); }
  }
  if(w.kind!=='bow'){
    const wsp=SPR['w_'+w.kind]||SPR.w_sword, wm=WMETA['w_'+w.kind]||WMETA.w_sword;
    g.save(); g.translate(hm[0],hm[1]); g.rotate(ang);
    g.drawImage(tierWeaponSpr(w.kind,wTier,wEvo)||wsp.c,-wm.grip[0]*ws,-wm.grip[1]*ws,wsp.w*ws,wsp.h*ws);
    if(w.kind==='staff'){
      const oc=w.rar===3?'#ff9636':w.rar===2?'#ffd84a':w.rar===1?'#6fa8ff':(cls==='mage'?'#b487e8':'#9fd0ff');
      const ox=(wm.orb[0]-wm.grip[0])*ws, oy=(wm.orb[1]-wm.grip[1])*ws;
      g.fillStyle=oc; g.beginPath(); g.arc(ox,oy,7,0,6.2832); g.fill();
      g.fillStyle='#ffffff'; g.beginPath(); g.arc(ox-2.4,oy-2.8,3,0,6.2832); g.fill();
    }
    if(wTier>0) weaponTierFx(g,0,0,0,wm.reach*ws,wTier,G.time);
    g.restore();
  }
  if(w.rar>=0){
    const tw=0.5+0.5*Math.sin(G.time*6+p.x);
    const tx=hm[0]+Math.cos(ang)*disp*0.44, ty=hm[1]+Math.sin(ang)*disp*0.44;
    g.globalAlpha=0.5+0.45*tw; g.fillStyle=RARITY[w.rar].c; g.fillRect(tx-1.5,ty-1.5,3,3);
    if(w.rar>=2){ g.fillRect(tx-8+tw*12,ty-6,2,2); g.fillRect(tx+5,ty+4-tw*9,2,2); }
    g.globalAlpha=1;
    if(wT>=0){ g.fillStyle=wT===0?'#e8f2ff':wT===1?'#9ff6e2':wT===2?'#e0c8ff':wT===3?'#fff2b0':wT===4?'#ffd84a':'#ffffff'; g.fillRect(tx-1.5,ty-1.5,3,3); }
  }
}

/* ================= x_icons.js (itemIconKey) ================= */
function itemIconKey(it){
  if(!it) return 'main';
  if(it.slot==='main'||it.slot==='offhand'){
    const k=(it.slot==='main'?'w_':'o_')+(it.slot==='main'?(weaponKindOf(it)||'sword'):(offhandKindOf(it)||'shield'));
    if(typeof weaponTierOf==='function'&&typeof evoCodeOf==='function'){
      const t=weaponTierOf(it), ev=evoCodeOf(it,t);
      if(t>0&&ev>0) return k+'@'+t+'e'+ev;   // 진화·티어 색조가 반영된 아이콘 키
    }
    return k;
  }
  return (typeof SLOTS!=='undefined'&&SLOTS[it.slot])?SLOTS[it.slot].icon:'atk';
}
function itemIconCanvas(it){ return iconCanvas(itemIconKey(it)); }
/* ---- 웹 전용 보정: 기록/경매 코드의 진화 외형 코드(__evo 1..36) 우선 사용 · HD 아트 설치 ---- */
(function(){
  try{
    hartInstall();
    DS_ART.ready = true;
  }catch(e){ DS_ART.error = String(e && e.message || e); }
})();
