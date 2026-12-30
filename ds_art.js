/* ============================================================================
   던전 슬래시 — 공유 HD 아트 모듈 (ds_art.js)
   게임 미니앱의 실제 렌더러(h_art.js · x_items.js · p4b_render.js · p5_ui.js · x_icons.js)를
   웹(hof.html · auction.html)에서 그대로 재사용해, 게임 안과 100% 같은 7.2등신 HD 캐릭터 ·
   주무기/보조무기 스프라이트(아이템별 5가지 외형 변형 포함) · +5강 티어 오라 · 48px 장비 아이콘을 그린다.
   (work/auction/gen_ds_art.py 가 work/pixel-diablo/build/* 에서 자동 추출 — 게임 빌드와 같은 원본)
   웹 전역: drawPaperdoll(canvas, p) · iconCanvas(key) · itemIconKey(item) · iconVariantFor(slot,kind,name) · hartChar · evoCodeOf … */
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
 {n:'일반',c:'#8a90a2',cls:'r0',mult:1,affix:1,val:1},
 {n:'마법',c:'#4ea0ff',cls:'r1',mult:1.25,affix:2,val:1.3},
 {n:'희귀',c:'#f4d03f',cls:'r2',mult:1.6,affix:3,val:1.7},
 {n:'전설',c:'#ff8c24',cls:'r3',mult:2.1,affix:4,val:2.2}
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
/* ⚔️ 쌍수 전사: 전사(cls==='warrior')는 보조무기 칸에도 '전사 주무기(slot==='main')'를 장착할 수 있다 */
function isWarriorMainWeapon(it){ return !!(it && it.slot==='main' && weaponClassOf(it)==='warrior'); }
function canEquipInKey(it, cls, key){
  if(!it) return false;
  const wc=weaponClassOf(it); if(wc && wc!==(cls||'warrior')) return false;
  if(it.slot==='ring') return key==='ringL'||key==='ringR';
  if(key==='offhand' && it.slot==='main') return (cls||'warrior')==='warrior' && wc==='warrior';
  return it.slot===key;
}
/* 쌍수 활성: 전사가 주무기 칸에 무기를 들고 있고, 보조무기 칸에도 전사 주무기(주무기 아이템)를 낀 상태 */
function isDualWield(u){ return !!(u && u.cls==='warrior' && u.equipped && u.equipped.main && u.equipped.offhand && u.equipped.offhand.slot==='main'); }
function isDualWieldArmed(u){ return !!(u && u.cls==='warrior' && u.equipped && u.equipped.offhand && u.equipped.offhand.slot==='main'); }
const DUAL_DEF_MUL=0.5, DUAL_ASPD_MUL=1.5, DUAL_MSPD_MUL=1.2;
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
  o.great=Math.max(0,Math.round(Number(o.great)||0));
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
/* 🎯 착용 9부위 아이템 점수 합산 (장비 합산 점수 · 명예의 전당 7번째 순위 · 업적) */
function gearScoreOf(p){ if(!p||!p.equipped) return 0; let s=0; for(const k of EQKEYS){ const it=p.equipped[k]; if(it) s+=itemScore(it); } return Math.round(s); }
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
/* ---------- 명예의 전당: 9부위 착용 장비 요약(gear) ----------
   HOF_GEAR_SLOTS 순서 그대로 9칸(미착용은 null) · 각 칸 {slot, name, rar, enh, score, kind, evo, stats, opts} */
const HOF_GEAR_SLOTS=['helm','chest','main','offhand','amulet','ringL','ringR','pants','boots'];
function hofGearSummary(it, key){
  if(!it||typeof it!=='object') return null;
  const st=itemStats(it), stats={};
  ['atk','def','hp','crit','critd','leech','ml','aspd','mspd','cdr','gold','kb'].forEach(k=>{ if(st[k]) stats[k]=r1(st[k]); });
  const enh=enhOf(it), slot=key||it.slot;
  const isMain=(slot==='main'), isOff=(slot==='offhand');
  let kind='';
  try{ kind=isMain?(weaponKindOf(Object.assign({},it,{slot:'main'}))||'sword'):(isOff?(offhandKindOf(it)||'shield'):''); }catch(e){ kind=''; }
  const tier=Math.min(20,Math.floor(enh/5));
  return { slot:slot, name:String(it.name||'').slice(0,40), rar:Math.max(0,Math.min(3,it.rar|0)), enh:enh, score:itemScore(it),
    kind:kind, evo:((isMain||isOff)&&tier>0)?(evoCodeOf(Object.assign({},it,{__evo:it.__evo||0}),tier)||0):0,
    stats:stats, opts:hofWeaponOpts(it) };
}
function hofGearOf(p){
  if(!p||!p.equipped) return null;
  const out=[];
  HOF_GEAR_SLOTS.forEach(k=>{ out.push(hofGearSummary(p.equipped[k], k)); });
  return out.some(Boolean)?out:null;
}
/* 코드용 압축 표현: [slotIdx, name, rar, enh, score, kind, evo, opts, [atk,def,hp]] — 미착용 칸은 생략 */
function hofPackGear(gear){
  if(!Array.isArray(gear)) return null;
  const out=[];
  gear.forEach((g,si)=>{
    if(!g||!g.name) return;
    const st=g.stats||{};
    const o=[]; (g.opts||[]).slice(0,6).forEach(kv=>{ if(kv&&kv[0]) o.push([String(kv[0]).slice(0,8), Number(kv[1])||0]); });
    const arr=[si, String(g.name).slice(0,40), Math.max(0,Math.min(3,g.rar|0)), Math.max(0,Math.min(100,g.enh|0)), Math.round(g.score||0)];
    if(g.kind) arr.push(String(g.kind).slice(0,12)); else arr.push('');
    arr.push(Math.max(0,Math.min(36,g.evo|0)));
    arr.push(o);
    arr.push([r1(st.atk||0), r1(st.def||0), Math.round(st.hp||0)]);
    out.push(arr);
  });
  return out.length?out:null;
}
function hofCodeOf(rec){
  try{
    const sc=(rec.score!=null)?rec.score:hofScore(rec);
    const o={v:1,i:rec.id||'',n:rec.nickname||'',c:rec.cls,l:rec.level,d:rec.diff,h:rec.hc?1:0,a:rec.alive?1:0,z:rec.zone||'',s:sc,t:rec.createdAt||Date.now(),
      cn:String(rec.charName||'').slice(0,14),
      k:Math.max(0,Math.min(100000000,Math.round(Number(rec.totalKills)||0))),
      cb:Math.max(0,Math.min(10000000,Math.round(Number(rec.bestComboKills)||0))),
      md:Math.max(0,Math.min(1000000000,Math.round(Number(rec.maxHitDmg)||0))),
      gs:Math.max(0,Math.min(100000000,Math.round(Number(rec.gearScore!=null?rec.gearScore:rec.bestGearScore)||0)))};
    const mw=hofPackWpn(rec.mainWeapon); if(mw) o.w=mw;
    const ow=hofPackWpn(rec.offhand); if(ow) o.o=ow;
    if(rec.mainFromBag) o.wb=1;   // 가방에서 뽑은 최고 강화 주무기
    if(rec.offFromBag) o.ob=1;    // 가방에서 뽑은 최고 강화 보조무기
    if(Array.isArray(rec.look)&&rec.look.length) o.lk=rec.look.slice(0,7);   // 착용 외형 요약
    const pg=hofPackGear(rec.gear); if(pg) o.g=pg;   // 9부위 착용 장비 요약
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

  /* =============== 8. 초고해상도 디테일 패스 (페이퍼돌·초상화용 H≥120) =============== */
  if(H>=120){
    try{ const ex=_hCharFine(cls,H,{lf:lf,lb:lb,shF:shF,elF:elF,haF:haF,shB:shB,elB:elB,haB:haB,C:C}); for(let i=0;i<ex.length;i++) parts.push(ex[i]); }catch(e){}
  }

  return {parts:parts, meta:{
    handMain:[(isArch?0.202:(isMage?0.190:0.180)), (isArch?0.376:(isMage?0.396:0.402))],
    handOff:[-0.170,0.406],
    headTop:0.005, headCY:0.078, width:0.86 }};
}

/* ============================================================================
   캐릭터 초고해상도 디테일 패스 — 머리카락 가닥·눈썹/속눈썹/홍채 반사·얼굴 음영, 판금 경계·리벳·금장,
   망토/치마 주름, 벨트 버클, 장갑/부츠 스트랩. H>=120(페이퍼돌 268px·초상화 240px)에서만 사용.
   ============================================================================ */
function _hCharFine(cls,H,G){
  const C=G.C, lf=G.lf, lb=G.lb, elF=G.elF, haF=G.haF, elB=G.elB, haB=G.haB;
  const out=[];
  const L=(p,w,c)=>out.push({k:'limb',c:c,p:p.map(q=>[q[0]*H,q[1]*H]),w:w*H});
  const Q=(p,w,c)=>out.push({k:'curve',c:c,p:p.map(q=>[q[0]*H,q[1]*H]),w:w*H});
  const P=(p,c)=>out.push({k:'poly',c:c,ol:0,p:p.map(q=>[q[0]*H,q[1]*H])});
  const D=(x,y,r,c)=>out.push({k:'circ',c:c,ol:0,x:x*H,y:y*H,r:r*H});
  const E=(x,y,rx,ry,c)=>out.push({k:'ell',c:c,ol:0,x:x*H,y:y*H,rx:rx*H,ry:ry*H});
  const LP=(p,w,c)=>out.push({k:'limb',c:c,p:p,w:w});
  const DP=(x,y,r,c)=>out.push({k:'circ',c:c,ol:0,x:x,y:y,r:r});
  const SH='rgba(14,12,24,.48)', SH2='rgba(14,12,24,.56)', LW2='rgba(255,255,255,.32)';
  /* 장갑 소매 끝 밴드 (팔꿈치→손 방향 t 지점, 팔과 수직) */
  const cuff=(el,ha,col,colL,t)=>{
    t=t||0.60;
    const mx=el[0]+(ha[0]-el[0])*t, my=el[1]+(ha[1]-el[1])*t;
    const dx=ha[0]-el[0], dy=ha[1]-el[1], ln=Math.hypot(dx,dy)||1, nx=-dy/ln, ny=dx/ln, hw=0.034*H;
    LP([[mx-nx*hw,my-ny*hw],[mx+nx*hw,my+ny*hw]], 0.016*H, col);
    LP([[mx-nx*hw*0.88,my-ny*hw*0.88],[mx+nx*hw*0.88,my+ny*hw*0.88]], 0.007*H, colL);
    DP(mx+nx*hw*0.45, my+ny*hw*0.45, 0.006*H, colL);
  };
  /* 부츠 스트랩·버클·발끝 하이라이트 */
  const bootD=(Lg,buck,toe)=>{
    const ax=Lg.ank[0], ay=Lg.ank[1], dx=Math.cos(Lg.sa)*0.030*H;
    LP([[ax-0.045*H+dx, ay-0.002*H],[ax+0.050*H+dx, ay-0.006*H]], 0.011*H, 'rgba(18,14,9,.55)');
    LP([[ax-0.042*H+dx, ay+0.017*H],[ax+0.052*H+dx, ay+0.013*H]], 0.008*H, 'rgba(18,14,9,.5)');
    DP(ax+0.004*H+dx, ay+0.006*H, 0.009*H, buck); DP(ax+0.002*H+dx, ay+0.004*H, 0.004*H, toe);
    LP([[ax-0.022*H+dx, ay+0.032*H],[ax+0.036*H+dx*1.4, ay+0.026*H]], 0.005*H, 'rgba(255,255,255,.38)');
  };
  if(cls==='warrior'){
    /* --- 머리카락 가닥·하이라이트 --- */
    Q([[-0.048,0.048],[-0.022,0.028],[0.020,0.020]], .013, C.hairL);
    Q([[-0.018,0.032],[0.020,0.024],[0.052,0.038]], .010, C.hairL);
    Q([[0.030,0.026],[0.048,0.032],[0.062,0.050]], .008, 'rgba(255,214,150,.6)');
    Q([[-0.058,0.058],[-0.030,0.048],[0.006,0.044]], .012, C.hairD);
    Q([[0.010,0.042],[0.034,0.042],[0.052,0.046]], .008, 'rgba(80,36,16,.5)');
    Q([[-0.064,0.070],[-0.050,0.096],[-0.046,0.114]], .016, C.hairD);
    /* --- 눈썹·속눈썹·홍채·입술·코·턱 음영 --- */
    L([[0.012,0.064],[0.026,0.060],[0.042,0.062]], .0058, '#6e2f18');
    L([[0.013,0.074],[0.028,0.070],[0.042,0.073]], .0046, '#39200f');
    D(0.0235,0.0762,0.0036, 'rgba(255,255,255,.95)');
    D(0.0300,0.0805,0.0032, '#c97a4a');
    L([[0.030,0.106],[0.044,0.104]], .0036, '#7a3826');
    L([[0.038,0.084],[0.044,0.096]], .0036, C.skinS);
    Q([[0.058,0.106],[0.046,0.126],[0.022,0.136]], .0045, 'rgba(142,95,58,.30)');
    D(-0.056,0.090,0.006, C.skinS);
    /* --- 흉갑 판금 경계·리벳·금장 --- */
    Q([[-0.070,0.222],[0.000,0.244],[0.062,0.228]], .005, SH);
    Q([[-0.066,0.230],[0.000,0.252],[0.058,0.236]], .0032, LW2);
    Q([[-0.060,0.290],[0.002,0.304],[0.056,0.292]], .0046, SH);
    Q([[-0.060,0.298],[0.002,0.312],[0.056,0.300]], .0028, LW2);
    Q([[-0.054,0.330],[0.000,0.342],[0.050,0.332]], .004, SH);
    Q([[-0.054,0.356],[0.000,0.366],[0.048,0.356]], .004, SH);
    Q([[-0.046,0.363],[0.000,0.373],[0.042,0.363]], .0024, LW2);
    D(0.038,0.230,0.0058, C.gold); D(0.038,0.230,0.0026, C.goldL);
    D(-0.050,0.238,0.0056, C.gold); D(-0.050,0.238,0.0024, C.goldL);
    D(0.052,0.236,0.0048, C.gold); D(0.052,0.236,0.0021, C.goldL);
    /* --- 큰 어깨갑주 겹판·리벳·하이라이트 --- */
    Q([[-0.216,0.228],[-0.150,0.256],[-0.086,0.236]], .006, SH2);
    Q([[-0.210,0.238],[-0.150,0.264],[-0.092,0.246]], .003, LW2);
    Q([[-0.204,0.262],[-0.150,0.284],[-0.100,0.268]], .005, SH);
    Q([[-0.194,0.204],[-0.146,0.194],[-0.100,0.206]], .0035, 'rgba(255,255,255,.55)');
    D(-0.190,0.224,0.0058, C.gold); D(-0.190,0.224,0.0025, C.goldL);
    D(-0.148,0.212,0.006, C.gold); D(-0.148,0.212,0.0026, C.goldL);
    D(-0.108,0.224,0.0058, C.gold); D(-0.108,0.224,0.0025, C.goldL);
    /* --- 앞쪽 작은 어깨판 --- */
    Q([[0.096,0.206],[0.134,0.198],[0.170,0.208]], .0035, 'rgba(255,255,255,.55)');
    Q([[0.100,0.228],[0.134,0.244],[0.168,0.228]], .0045, SH);
    D(0.134,0.212,0.005, C.gold); D(0.134,0.212,0.0022, C.goldL);
    /* --- 망토 주름·안감 그림자·배지 --- */
    Q([[-0.086,0.252],[-0.126,0.420],[-0.150,0.600],[-0.144,0.760]], .006, 'rgba(18,20,9,.5)');
    Q([[-0.100,0.258],[-0.140,0.420],[-0.162,0.590],[-0.156,0.730]], .004, 'rgba(190,190,120,.4)');
    Q([[-0.072,0.300],[-0.104,0.470],[-0.120,0.640],[-0.110,0.790]], .005, 'rgba(18,20,9,.42)');
    Q([[-0.124,0.340],[-0.166,0.520],[-0.176,0.700]], .004, 'rgba(18,20,9,.45)');
    Q([[-0.160,0.300],[-0.190,0.460],[-0.194,0.560]], .0035, 'rgba(190,190,120,.32)');
    D(-0.140,0.690,0.012, '#8a2a22'); D(-0.140,0.690,0.006, '#e0574a'); D(-0.142,0.688,0.0025, '#ffd0b0');
    /* --- 벨트 버클·스터드 --- */
    P([[-0.012,0.404],[0.012,0.404],[0.011,0.420],[-0.011,0.420]], C.goldD);
    D(0.000,0.412,0.0046, C.goldL);
    D(-0.050,0.412,0.0062, C.gold); D(-0.038,0.412,0.0026, C.goldL);
    D(0.050,0.412,0.0062, C.gold); D(0.038,0.412,0.0026, C.goldL);
    /* --- 다리·무릎·정강이·부츠 --- */
    LP([[lf.hip[0]-0.016*H, lf.hip[1]+0.034*H],[lf.knee[0]-0.016*H, lf.knee[1]-0.040*H]], 0.007*H, 'rgba(255,240,200,.22)');
    DP(lf.knee[0]+0.004*H, lf.knee[1]+0.004*H, 0.011*H, C.steelD);
    DP(lf.knee[0]-0.002*H, lf.knee[1]-0.002*H, 0.0062*H, C.goldL);
    LP([[lf.knee[0]+0.011*H, lf.knee[1]+0.032*H],[lf.ank[0]+0.013*H, lf.ank[1]-0.032*H]], 0.008*H, 'rgba(20,26,40,.45)');
    LP([[lb.knee[0]+0.008*H, lb.knee[1]+0.020*H],[lb.ank[0]+0.010*H, lb.ank[1]-0.030*H]], 0.007*H, 'rgba(255,255,255,.22)');
    bootD(lf, C.gold, C.goldL); bootD(lb, C.goldD, C.gold);
    /* --- 장갑 소매 밴드 --- */
    cuff(elF,haF,C.goldD,C.goldL,0.60); cuff(elB,haB,C.goldD,C.gold,0.60);
    LP([[elB[0]-0.008*H, elB[1]+0.012*H],[haB[0]-0.006*H, haB[1]-0.012*H]], 0.006*H, 'rgba(255,255,255,.3)');
  } else if(cls==='mage'){
    /* --- 백은발 가닥·그림자 --- */
    Q([[-0.064,0.074],[-0.054,0.094],[-0.048,0.116]], .009, C.hairL);
    Q([[-0.040,0.066],[-0.012,0.062],[0.024,0.064]], .008, 'rgba(255,255,255,.8)');
    Q([[0.034,0.070],[0.054,0.086],[0.062,0.106]], .007, C.hairL);
    Q([[-0.052,0.120],[-0.044,0.142],[-0.038,0.156]], .007, 'rgba(255,255,255,.6)');
    Q([[-0.080,0.130],[-0.094,0.190],[-0.104,0.250]], .012, C.hairD);
    Q([[-0.074,0.130],[-0.084,0.190],[-0.090,0.246]], .007, 'rgba(255,255,255,.62)');
    Q([[-0.062,0.126],[-0.070,0.186],[-0.074,0.240]], .006, 'rgba(255,255,255,.45)');
    Q([[0.000,0.082],[0.030,0.078],[0.062,0.080]], .010, C.hairD);
    /* --- 눈썹·속눈썹·홍채·입술·턱 음영 --- */
    L([[0.014,0.070],[0.028,0.066],[0.044,0.070]], .005, '#b6bcd4');
    L([[0.016,0.082],[0.030,0.078],[0.044,0.081]], .0044, '#2a1a3a');
    D(0.0345,0.0835,0.0028, 'rgba(255,255,255,.95)');
    D(0.030,0.0885,0.0026, '#c99be8');
    L([[0.028,0.106],[0.042,0.104]], .0034, '#8a4a6a');
    Q([[0.058,0.106],[0.046,0.126],[0.022,0.136]], .0045, 'rgba(142,100,68,.28)');
    D(-0.054,0.090,0.006, C.skinS);
    /* --- 마녀모자 주름·챙 하이라이트·버클·구술 --- */
    Q([[-0.040,0.030],[-0.020,-0.026],[0.006,-0.070]], .012, 'rgba(18,8,28,.5)');
    Q([[-0.032,0.026],[-0.010,-0.022],[0.012,-0.052]], .008, 'rgba(203,182,255,.55)');
    Q([[0.040,0.028],[0.022,-0.012],[0.036,-0.062]], .010, 'rgba(18,8,28,.45)');
    Q([[0.010,-0.030],[0.030,-0.066],[0.050,-0.086]], .008, 'rgba(203,182,255,.5)');
    Q([[-0.108,0.040],[-0.050,0.024],[0.030,0.022],[0.110,0.034]], .010, 'rgba(203,182,255,.52)');
    Q([[-0.050,0.020],[-0.020,0.014],[0.020,0.012]], .005, 'rgba(18,8,28,.5)');
    D(-0.018,0.029,0.0036, C.goldL); D(0.006,0.028,0.006, C.goldD); D(0.006,0.026,0.0036, C.goldL);
    D(0.050,-0.112,0.0058, 'rgba(255,255,255,.92)'); D(0.066,-0.094,0.0038, 'rgba(255,255,255,.7)');
    /* --- 퍼 목장식 결 --- */
    for(let i=0;i<6;i++){ const fx=-0.086+i*0.038; Q([[fx-0.012,0.168],[fx,0.176+(i%2?0.006:0)],[fx+0.012,0.168]], .012, 'rgba(16,16,26,.55)'); }
    for(let i=0;i<5;i++){ const fx=-0.068+i*0.040; Q([[fx-0.008,0.160],[fx,0.166],[fx+0.008,0.160]], .008, 'rgba(160,160,190,.5)'); }
    /* --- 코트 깃 금장·보석·사슬 --- */
    Q([[-0.012,0.212],[-0.030,0.300],[-0.020,0.394]], .010, C.gold);
    Q([[0.012,0.212],[0.030,0.300],[0.022,0.394]], .010, C.gold);
    Q([[-0.012,0.222],[-0.026,0.300],[-0.016,0.388]], .0056, C.goldL);
    D(0.000,0.262,0.008, C.gold); D(0.000,0.262,0.004, C.eye); D(-0.002,0.260,0.0016, '#ffffff');
    D(0.000,0.330,0.007, C.gold); D(0.000,0.330,0.0035, C.eye);
    Q([[-0.050,0.408],[0.000,0.425],[0.050,0.408]], .012, C.gold);
    D(-0.028,0.416,0.005, C.goldL); D(0.028,0.416,0.005, C.goldL);
    /* --- 치마 주름·밑단 금장 룬 --- */
    Q([[-0.070,0.470],[-0.086,0.650],[-0.108,0.812]], .014, 'rgba(18,8,26,.5)');
    Q([[0.082,0.470],[0.100,0.652],[0.124,0.810]], .014, 'rgba(18,8,26,.45)');
    Q([[0.030,0.470],[0.042,0.650],[0.050,0.800]], .012, 'rgba(138,74,150,.55)');
    Q([[-0.020,0.470],[-0.030,0.650],[-0.040,0.800]], .010, 'rgba(18,8,26,.4)');
    Q([[-0.086,0.600],[-0.096,0.700],[-0.104,0.790]], .007, 'rgba(203,182,255,.35)');
    for(let i=0;i<5;i++){ const rx=-0.090+i*0.048, ry=0.842+(i%2?0.006:0); L([[rx,ry],[rx+0.012,ry+0.008]], .0042, C.goldL); }
    /* --- 소매 끝 금장·다리 하이라이트 --- */
    cuff(elF,haF,C.goldD,C.goldL,0.58); cuff(elB,haB,C.goldD,C.gold,0.58);
    LP([[lf.hip[0]-0.012*H, lf.hip[1]+0.040*H],[lf.knee[0]-0.012*H, lf.knee[1]-0.040*H]], 0.006*H, 'rgba(200,180,240,.22)');
    bootD(lf, C.gold, C.goldL); bootD(lb, C.goldD, C.gold);
  } else {
    /* --- 금발 웨이브 가닥·그림자 --- */
    Q([[-0.064,0.074],[-0.030,0.030],[0.024,0.026]], .012, 'rgba(255,240,168,.78)');
    Q([[-0.056,0.086],[-0.020,0.050],[0.034,0.038]], .010, 'rgba(255,240,168,.62)');
    Q([[0.010,0.030],[0.040,0.030],[0.070,0.052]], .010, 'rgba(255,255,210,.68)');
    Q([[0.036,0.056],[0.058,0.064],[0.074,0.080]], .008, C.hairD);
    Q([[-0.082,0.106],[-0.074,0.130],[-0.082,0.148]], .012, C.hairD);
    Q([[-0.076,0.104],[-0.070,0.126],[-0.078,0.140]], .007, 'rgba(255,255,210,.62)');
    Q([[-0.046,0.100],[-0.040,0.124],[-0.048,0.146]], .006, 'rgba(255,240,168,.5)');
    /* --- 눈썹·속눈썹·홍채·입술·귀 안쪽·서클릿 --- */
    L([[0.012,0.068],[0.028,0.064],[0.044,0.068]], .005, '#a9822e');
    L([[0.014,0.076],[0.030,0.071],[0.044,0.075]], .0044, '#2a3a1c');
    D(0.0332,0.0772,0.0027, 'rgba(255,255,255,.95)');
    D(0.0295,0.0805,0.0027, C.eye);
    L([[0.022,0.106],[0.040,0.104]], .0034, '#a44a4a');
    Q([[0.058,0.106],[0.046,0.126],[0.022,0.136]], .0045, 'rgba(147,101,63,.28)');
    L([[-0.098,0.064],[-0.078,0.072]], .004, 'rgba(147,101,63,.6)');
    D(0.0395,0.045,0.0036, 'rgba(255,255,255,.95)');
    Q([[-0.060,0.052],[0.000,0.046],[0.062,0.043]], .003, 'rgba(255,255,220,.62)');
    D(-0.054,0.088,0.006, C.skinS);
    /* --- 가죽 흉갑 끈·에메랄드·판금 경계 --- */
    L([[-0.064,0.242],[0.052,0.342]], .010, C.gold);
    L([[-0.062,0.238],[0.054,0.338]], .0052, C.goldL);
    for(let i=0;i<4;i++){ const t=0.18+i*0.22; D(-0.064+t*0.116, 0.242+t*0.100, 0.005, C.leatherD); }
    D(0.038,0.292,0.012, C.gold); D(0.038,0.292,0.0075, C.gem); D(0.035,0.289,0.003, C.gemL);
    Q([[-0.070,0.262],[0.000,0.280],[0.062,0.262]], .009, SH);
    Q([[0.000,0.280],[0.000,0.390]], .008, SH);
    Q([[0.004,0.284],[0.004,0.386]], .005, LW2);
    D(-0.062,0.270,0.0045, C.gold); D(0.058,0.270,0.0045, C.gold);
    /* --- 어깨 경갑 금장·보석 --- */
    Q([[-0.184,0.226],[-0.140,0.246],[-0.096,0.228]], .010, SH);
    Q([[-0.178,0.216],[-0.138,0.202],[-0.100,0.216]], .0064, 'rgba(255,255,255,.55)');
    D(-0.140,0.212,0.005, C.gemL); D(-0.170,0.226,0.004, C.goldL); D(-0.110,0.228,0.004, C.goldL);
    Q([[0.100,0.228],[0.134,0.244],[0.170,0.226]], .010, SH);
    Q([[0.104,0.214],[0.134,0.202],[0.164,0.214]], .006, 'rgba(255,255,255,.55)');
    D(0.134,0.210,0.0045, C.gemL); D(0.154,0.222,0.0036, C.goldL);
    /* --- 망토 주름 --- */
    Q([[-0.096,0.252],[-0.140,0.420],[-0.146,0.560],[-0.108,0.680]], .012, 'rgba(4,14,8,.5)');
    Q([[-0.108,0.260],[-0.148,0.420],[-0.152,0.540]], .008, 'rgba(120,190,140,.4)');
    Q([[-0.070,0.300],[-0.100,0.480],[-0.070,0.660]], .010, 'rgba(4,14,8,.42)');
    Q([[-0.130,0.340],[-0.156,0.500],[-0.140,0.620]], .007, 'rgba(120,190,140,.32)');
    /* --- 힙 타셋 판금 경계·리벳·벨트 --- */
    Q([[-0.086,0.480],[0.000,0.502],[0.086,0.478]], .010, SH);
    Q([[-0.080,0.521],[0.000,0.541],[0.082,0.519]], .008, SH);
    Q([[-0.076,0.527],[0.000,0.547],[0.078,0.525]], .005, LW2);
    D(-0.060,0.496,0.005, C.goldL); D(0.060,0.496,0.005, C.goldL); D(0.000,0.510,0.0045, C.gem);
    P([[-0.011,0.404],[0.011,0.404],[0.010,0.420],[-0.010,0.420]], C.goldD);
    D(0.000,0.412,0.0042, C.goldL);
    /* --- 다리 가죽 끈·무릎 보호대·부츠 --- */
    LP([[lf.hip[0]-0.014*H, lf.hip[1]+0.040*H],[lf.knee[0]-0.014*H, lf.knee[1]-0.040*H]], 0.006*H, 'rgba(255,240,200,.2)');
    DP(lf.knee[0]+0.003*H, lf.knee[1]+0.003*H, 0.009*H, C.steelD); DP(lf.knee[0]-0.002*H, lf.knee[1]-0.002*H, 0.0055*H, C.gemL);
    LP([[lf.knee[0]+0.010*H, lf.knee[1]+0.030*H],[lf.ank[0]+0.012*H, lf.ank[1]-0.030*H]], 0.007*H, 'rgba(10,20,12,.4)');
    LP([[lb.knee[0]+0.007*H, lb.knee[1]+0.020*H],[lb.ank[0]+0.009*H, lb.ank[1]-0.030*H]], 0.006*H, 'rgba(255,255,255,.22)');
    bootD(lf, C.gold, C.goldL); bootD(lb, C.goldD, C.gold);
    /* --- 팔 보호대 금장 --- */
    cuff(elF,haF,C.steelD,C.goldL,0.60); cuff(elB,haB,C.steelD,C.gold,0.60);
  }
  return out;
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
function _hRenderParts(parts,W,H,pad,ss){
  pad=pad||2; ss=ss||1;
  const c=_hcv((W+pad*2)*ss,(H+pad*2)*ss), g=c.getContext('2d');
  g.save(); g.scale(ss,ss); g.translate(pad,pad);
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
function _hW0(kind){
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
/* ============================================================================
   아이템 아이콘·무기 외형 변형 (0~4, 종류별 5가지 실루엣)
   — variant는 저장값을 건드리지 않고 아이템 이름·부위·종류에서 결정론적 해시로 고른다
     (같은 아이템이면 가방·장착·비교·경매장·명예의 전당 어디서 봐도 같은 모양).
   ============================================================================ */
const ICON_VARIANTS=5;
function iconVariantHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0); }
function iconVariantFor(slot, kind, name){ return iconVariantHash(String(slot||'')+'|'+String(kind||'')+'|'+String(name||''))%ICON_VARIANTS; }
function itemVariantOf(it, kind){
  if(!it) return 0;
  let k=kind||'';
  if(!k){ try{ k=(it.slot==='main')?(it.weaponKind||it.kind||weaponKindFromName(it.name)||''):(it.slot==='offhand')?(it.offhandKind||it.kind||offhandKindOf(it)||''):''; }catch(e){ k=''; } }
  return iconVariantFor(it.slot, k, it.name);
}
function _hVNorm(v){ v=(v|0)%ICON_VARIANTS; return v<0?v+ICON_VARIANTS:v; }
/* 주무기 변형 스프라이트 (v=1..4) — 기본 v0(_hW0)과 같은 캔버스 좌표계·grip·reach 규약을 지킨다 */
function _hWAlt(kind, v){
  v=_hVNorm(v); if(!v) return null;
  const M=HMAT, O=1.6;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  const curve=(p,w,c,ol)=>{pts.push({k:'curve',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const qpts=(p0,pc,p1,n)=>{ const o=[]; for(let i=0;i<=n;i++){ const t=i/n, u=1-t; o.push([u*u*p0[0]+2*u*t*pc[0]+t*t*p1[0], u*u*p0[1]+2*u*t*pc[1]+t*t*p1[1]]); } return o; };
  let W=40,H=20,grip=[8,10],reach=30,orb=null;
  if(kind==='sword'){
    if(v===1){         // 브로드소드/팔치온 — 넓은 외날 도끼날형 참격검
      W=68;H=26;grip=[9,13];reach=56;
      poly([[13,9],[52,7],[64,13],[61,20],[13,19]],M.steelD2);
      poly([[15,10.4],[51,8.8],[60.2,13.2],[58,18.4],[15,17.4]],M.steel);
      poly([[16,11.4],[50,9.8],[57,12.6],[16,14.4]],M.steelL,0);
      poly([[17,13.6],[55.6,13.2],[56,14.4],[17,15]],M.steelH,0);
      poly([[16,16.2],[58,17],[57.4,17.8],[16,17.2]],M.steelD,0);
      poly([[10,5],[15,5],[15,21],[10,21]],M.gold); poly([[11.2,6],[13.2,6],[13.2,20],[11.2,20]],M.goldL,0);
      limb([[10,13],[4.6,13]],4.4,M.leather); limb([[6.5,9.5],[6.5,16.5]],1,M.leatherL,0);
      circ(3.8,13,2.7,M.gold); circ(3.3,12.5,1.3,M.goldL,0);
    } else if(v===2){  // 커브 세이버 — 휘어진 외날 검
      W=68;H=26;grip=[9,13];reach=62;
      const s1=qpts([15,13],[40,19],[66,5],8);
      const s2=s1.map((q,i)=>[q[0], q[1]+5.6-0.34*i]);
      poly(s1.concat(s2.slice().reverse()),M.steelD2);
      const s3=s1.map(q=>[q[0],q[1]+0.9]), s4=s2.map(q=>[q[0],q[1]-1.2]);
      poly(s3.concat(s4.slice().reverse()),M.steel,0);
      const s5=s1.map(q=>[q[0],q[1]+1.7]), s6=s1.map(q=>[q[0],q[1]+3.1]);
      poly(s5.concat(s6.slice().reverse()),M.steelL,0);
      const s7=s2.map(q=>[q[0],q[1]-1.5]), s8=s2.map(q=>[q[0],q[1]-0.4]);
      poly(s7.concat(s8.slice().reverse()),M.steelH,0);
      circ(14,13,6,M.gold); circ(14,13,4.1,M.goldD,0);
      limb([[13,13],[4.6,13]],4,M.leather);
      for(let i=0;i<3;i++) limb([[10.4-i*2,10.4],[10.4-i*2,15.6]],1,M.leatherD,0);
      circ(3.8,13,2.4,M.goldL);
    } else if(v===3){  // 레이피어 — 가는 침형 검 + 컵 가드
      W=68;H=26;grip=[9,13];reach=64;
      poly([[16,11.6],[66,12.6],[16,14.4]],M.steelD2,1.4);
      poly([[16,12.4],[63,12.9],[16,13.8]],M.steelL,0);
      limb([[17,13.1],[60,13.1]],0.7,M.steelH,0);
      circ(14,13,6,M.gold); circ(14,13,4.2,'#8f621c',0);
      circ(12.8,11.8,1.8,M.goldL,0);
      curve([[8.4,7.4],[13.4,13],[8.4,18.6]],1.8,M.goldL,1);
      limb([[10.2,7],[10.2,19]],1.3,M.goldL,0);
      limb([[9,13],[4.4,13]],3.4,M.leather); limb([[5.6,11],[5.6,15]],1,M.leatherL,0);
      circ(3.4,13,2,M.goldL); circ(3.4,13,0.9,M.steelD,0);
    } else {           // 룬 크리스탈 블레이드 — 갈라진 수정 검
      W=68;H=26;grip=[9,13];reach=56;
      poly([[14,10],[32,7],[44,2.6],[41,10.4],[64,13],[41,15.6],[44,23.4],[32,19],[14,16]],M.steelD2);
      poly([[16,10.8],[32,8.4],[40.6,6],[39,11],[57,13],[39,15],[40.6,20],[32,17.6],[16,15.2]],'#7cc4ff',0);
      poly([[17,11.6],[30,9.6],[36.6,8.4],[34,11.6],[17,13.4]],'#d8f0ff',0);
      poly([[17,13.6],[36,13.2],[48,13],[36,13.6],[17,14.6]],'#ffffff',0);
      poly([[30,17.6],[40,20.4],[41.6,21.4],[32,18.8],[17,15.8]],'#4a8ad0',0);
      poly([[10,6],[15,6],[15,20],[10,20]],M.gold); poly([[11.2,7],[13.2,7],[13.2,19],[11.2,19]],M.goldL,0);
      limb([[10,13],[4.4,13]],4.2,M.leather); circ(3.6,13,2.5,M.gold); circ(3.2,12.6,1.2,M.goldL,0);
      circ(33,13,1.6,'#ffffff',0);
    }
  } else if(kind==='greatsword'){
    if(v===1){         // 광폭 참수검 — 넓은 사각 대형 칼날
      W=90;H=34;grip=[10,17];reach=80;
      poly([[14,8],[80,6],[89,15],[89,26],[14,26]],M.steelD2);
      poly([[16,9.6],[78,7.8],[86.8,15.2],[86.8,24],[16,24]],M.steel);
      poly([[17,10.8],[74,9.2],[17,16.6]],M.steelL,0);
      poly([[17,13.6],[44,12.8],[17,15.4]],M.steelH,0);
      poly([[16,22],[86.8,22],[86.4,24.2],[16,24.2]],M.steelH,0);
      poly([[16,18.4],[86.8,18.4],[86.8,20.6],[16,20.6]],M.steelD,0);
      for(let i=0;i<3;i++){ circ(30+i*18,15.6,2,M.gold,0); circ(30+i*18,15.6,0.9,M.goldL,0); }
      poly([[11,5.4],[16,5.4],[16,28.6],[11,28.6]],M.gold); poly([[12.2,6.6],[14.2,6.6],[14.2,27.4],[12.2,27.4]],M.goldL,0);
      limb([[11,17],[5,17]],4.8,M.leather); limb([[7.6,10],[7.6,24]],1.2,M.leatherL,0);
      circ(3.8,17,3,M.gold); circ(3.3,16.4,1.4,M.goldL,0);
    } else if(v===2){  // 곡도 오다치 — 길게 휘어진 장검
      W=90;H=34;grip=[10,17];reach=84;
      const g1=qpts([17,17],[48,23],[88,5],12);
      const g2=g1.map((q,i)=>[q[0], q[1]+6.2-0.42*i]);
      poly(g1.concat(g2.slice().reverse()),M.steelD2);
      const g3=g1.map(q=>[q[0],q[1]+0.9]), g4=g2.map(q=>[q[0],q[1]-1.2]);
      poly(g3.concat(g4.slice().reverse()),M.steel,0);
      const g5=g1.map(q=>[q[0],q[1]+1.7]), g6=g1.map(q=>[q[0],q[1]+3.1]);
      poly(g5.concat(g6.slice().reverse()),M.steelL,0);
      const g7=g2.map(q=>[q[0],q[1]-1.6]), g8=g2.map(q=>[q[0],q[1]-0.4]);
      poly(g7.concat(g8.slice().reverse()),M.steelH,0);
      circ(15,17,6.4,M.gold); circ(15,17,4.2,M.goldD,0);
      limb([[14,17],[4,17]],4.6,M.leather);
      for(let i=0;i<4;i++) limb([[11-i*2,13.8],[11-i*2,20.2]],1.1,M.leatherD,0);
      circ(3.4,17,2.6,M.goldL);
    } else if(v===3){  // 쌍갈래 대검 — 두 갈래로 갈라진 검날
      W=90;H=34;grip=[10,17];reach=78;
      poly([[16,10],[54,10],[78,2],[86,4],[60,15],[56,17],[60,19],[86,30],[78,32],[54,24],[16,24]],M.steelD2);
      poly([[18,11.6],[52,11.6],[76,4],[80,5],[56,16.4],[18,16.4]],M.steel);
      poly([[18,17.6],[56,17.6],[80,29],[76,30],[52,22.4],[18,22.4]],M.steel);
      poly([[20,12.8],[50,12.8],[70,7.2],[20,15]],M.steelL,0);
      poly([[20,18.8],[50,18.8],[70,26.8],[20,20.8]],M.steelL,0);
      circ(62,17,2.2,'#b487e8',0); circ(62,17,1.1,'#ffffff',0); limb([[52,17],[76,17]],1.2,'#8b6ede',0);
      poly([[11,6],[16,6],[16,28],[11,28]],M.gold); poly([[12.2,7.2],[14.2,7.2],[14.2,26.8],[12.2,26.8]],M.goldL,0);
      limb([[11,17],[5,17]],4.8,M.leather); limb([[7.6,11],[7.6,23]],1.2,M.leatherL,0);
      circ(3.8,17,2.9,M.gold); circ(3.3,16.5,1.4,M.goldL,0);
    } else {           // 고대 룬 대검 — 톱니 등날 + 룬 각인
      W=90;H=34;grip=[10,17];reach=82;
      poly([[16,11],[68,11],[85,17],[68,23],[16,23]],M.steelD2);
      poly([[18,12.6],[66,12.6],[79,17],[66,21.4],[18,21.4]],M.steel);
      poly([[19,13.6],[62,13.6],[19,16.2]],M.steelL,0);
      poly([[19,19.6],[64,19.6],[68,18.4],[19,18.4]],M.steelH,0);
      for(let i=0;i<4;i++){ const x=25+i*11; poly([[x,11],[x+5,6.4],[x+8,11]],M.steel); poly([[x,23],[x+5,27.6],[x+8,23]],M.steel); }
      for(let i=0;i<3;i++){ const x=30+i*13; limb([[x,15.4],[x+3,18.6]],1.3,'#9fe8ff',0); limb([[x+3,15.4],[x,18.6]],1.3,'#b487e8',0); }
      circ(79,17,1.8,'#cfe6ff',0);
      poly([[8,8],[16,8],[16,26],[8,26]],M.gold); poly([[9.4,9.4],[13.6,9.4],[13.6,24.6],[9.4,24.6]],M.goldL,0);
      poly([[14,8],[16,2.4],[12,7]],M.gold); poly([[14,26],[16,31.6],[12,27]],M.gold);
      limb([[9,17],[4,17]],4.6,M.leather); circ(3.4,17,2.8,M.gold); circ(3,16.6,1.3,M.goldL,0);
    }
  } else if(kind==='axe'){
    if(v===1){         // 양날 전투도끼 — 위아래 두 날
      W=64;H=42;grip=[9,21];reach=44;
      limb([[8,21],[52,21]],4.6,M.wood); limb([[8,20],[50,20]],1.2,M.woodL,0);
      poly([[36,19],[42,7],[52,2],[60,4],[56,10],[54,17],[54,19]],M.steel);
      poly([[38,17],[43,8],[51,4.4],[56,5.6],[53,10],[52,17]],M.steelL,0);
      poly([[36,23],[42,35],[52,40],[60,38],[56,32],[54,25],[54,23]],M.steel);
      poly([[38,25],[43,34],[51,37.6],[56,36.4],[53,32],[52,25]],M.steelL,0);
      poly([[38,15],[46,15],[46,27],[38,27]],M.gold); poly([[39.2,16.2],[44.8,16.2],[44.8,25.8],[39.2,25.8]],M.goldL,0);
      circ(42,21,2,'#b3352f',0); circ(42,21,0.8,'#ff9a8a',0);
      limb([[9,21],[4,21]],4.4,M.leather); circ(4,21,2.6,M.steelD);
    } else if(v===2){  // 할버드 — 초승달 날 + 끝 창날 + 뒤 갈고리
      W=64;H=42;grip=[9,21];reach=54;
      limb([[6,21],[56,21]],4,M.wood); limb([[6,20],[54,20]],1.2,M.woodL,0);
      poly([[34,19],[42,9],[52,3],[57,4],[50,11],[48,19]],M.steel);
      poly([[36,17],[43,10],[51,5.6],[53,6],[48,11],[46,17]],M.steelL,0);
      poly([[40,23],[48,30],[42,34],[36,28],[38,23]],M.steel);
      poly([[40,24.4],[45,29],[42,31.4],[39,27]],M.steelL,0);
      poly([[54,21],[64,14],[60,21],[64,28]],M.steel);
      poly([[56,21],[62,17],[59.4,21],[62,25]],M.steelL,0);
      limb([[51,15],[51,27]],2.6,M.gold); limb([[48,16],[48,26]],1.6,M.goldD,0);
      limb([[9,21],[4,21]],4,M.leather);
    } else if(v===3){  // 비수형 수염 도끼 — 짧은 자루 + 길게 늘어진 날
      W=64;H=42;grip=[9,21];reach=38;
      limb([[7,21],[40,21]],4.4,M.wood); limb([[7,20],[38,20]],1.2,M.woodL,0);
      poly([[34,16],[44,6],[56,4],[58,12],[54,24],[46,32],[36,36],[40,28],[42,22],[36,20],[30,21]],M.steel);
      poly([[36,15.4],[45,7.6],[54,6],[55.6,12],[52,23],[45,30],[40,32.6],[44,26],[46,20],[38,18],[34,19]],M.steelL,0);
      poly([[34,15],[40,15],[40,27],[34,27]],M.gold); poly([[35.2,16.2],[38.8,16.2],[38.8,25.8],[35.2,25.8]],M.goldL,0);
      circ(37,21,1.4,M.steelD,0);
      limb([[8,21],[4,21]],4.2,M.leather); circ(4,21,2.4,M.steelD);
    } else {           // 극형 전투도끼 — 큰 날 + 뒤 가시
      W=64;H=42;grip=[9,21];reach=50;
      limb([[8,21],[48,21]],5,M.wood); limb([[8,20],[46,20]],1.4,M.woodL,0);
      poly([[40,21],[46,9],[54,3],[62,5],[57,11],[54,21],[57,31],[62,37],[54,39],[46,33]],M.steel);
      poly([[42,19],[47,11],[53,6],[57,7],[53,12],[51,21],[53,30],[57,35],[53,36],[47,31]],M.steelL,0);
      poly([[39,15],[45,15],[45,27],[39,27]],M.gold); poly([[40.2,16.2],[43.8,16.2],[43.8,25.8],[40.2,25.8]],M.goldL,0);
      poly([[36,17],[24,11],[31,21],[24,31],[36,25],[40,21]],M.steel);
      poly([[35,18.4],[28,15],[31,21],[28,27],[35,24]],M.steelL,0);
      circ(39,21,1.8,'#b3352f',0);
      limb([[9,21],[4,21]],4.4,M.leather); circ(4,21,2.6,M.steelD);
    }
  } else if(kind==='mace'){
    if(v===1){         // 전투망치 — 사각 대형 망치 머리
      W=52;H=38;grip=[9,19];reach=44;
      limb([[8,19],[32,19]],4.4,M.wood); limb([[8,18],[30,18]],1.2,M.woodL,0);
      poly([[28,6],[48,9],[50,19],[48,29],[28,32]],M.steelD2);
      poly([[31,8.4],[46.4,10.8],[48,19],[46.4,27.2],[31,29.6]],M.steel);
      poly([[32,9.8],[41,11.2],[40,26.8],[32,28]],M.steelL,0);
      poly([[33,11.4],[38.6,12.2],[38,18.6],[33,18.6]],M.steelH,0);
      poly([[28,13],[50,15.4],[50,19.2],[28,19.2]],M.gold,0.8); poly([[28,18.8],[50,22.6],[50,26.4],[28,24]],M.gold,0.8);
      poly([[28,6],[33,2.6],[38,6]],M.steelD,0.9);
      limb([[9,19],[4,19]],4.2,M.leather); circ(4,19,2.4,M.gold);
    } else if(v===2){  // 플랜지 철퇴 — 날개판 네 장이 달린 원통 머리
      W=52;H=38;grip=[9,19];reach=42;
      limb([[8,19],[28,19]],4.2,M.wood); limb([[8,18],[26,18]],1.1,M.woodL,0);
      circ(38,19,8,M.steelD2); circ(38,19,6.4,M.steel);
      poly([[35,3],[41,3],[40,19],[36,19]],M.steel); poly([[36,4.4],[39.6,4.4],[39,17.6],[37,17.6]],M.steelL,0);
      poly([[35,35],[41,35],[40,19],[36,19]],M.steel); poly([[36,33.6],[39.6,33.6],[39,20.4],[37,20.4]],M.steelL,0);
      poly([[28,15.6],[36,16.6],[36,21.4],[28,22.4]],M.steel); poly([[40,16.6],[48,15.6],[48,22.4],[40,21.4]],M.steel);
      poly([[29,16.8],[35,17.4],[35,20.6],[29,21.2]],M.steelL,0); poly([[41,17.4],[47,16.8],[47,21.2],[41,20.6]],M.steelL,0);
      circ(38,19,2.2,M.gold); circ(38,19,1,M.goldL,0);
      limb([[9,19],[4,19]],4,M.leather); circ(4,19,2.4,M.gold);
    } else if(v===3){  // 연쇄 철퇴 — 사슬 끝 가시 구체
      W=52;H=38;grip=[9,19];reach=44;
      limb([[7,19],[20,19]],4.6,M.wood); limb([[7,18],[18,18]],1.2,M.woodL,0);
      poly([[18,15],[22,15],[22,23],[18,23]],M.gold,0.9);
      for(let i=0;i<4;i++){ const x=25+i*4.2, y=19+(i%2?1.6:-1.6)+i*0.8; circ(x,y,2.4,M.steelD,1); circ(x,y,1.1,'#1a1c24',0); }
      circ(41,25,8.2,M.steelD2); circ(41,25,6.8,M.steel); circ(40,24,3.2,M.steelL,0); circ(39,23,1.2,M.steelH,0);
      poly([[41,13],[44.4,16.4],[41,17.6],[37.6,16.4]],M.steelL,0);
      poly([[41,37],[44.4,33.6],[41,32.4],[37.6,33.6]],M.steelL,0);
      poly([[30,25],[33.4,21.6],[34.6,25],[33.4,28.4]],M.steelL,0);
      poly([[51,25],[47.6,21.6],[46.4,25],[47.6,28.4]],M.steelL,0);
      limb([[8,19],[4,19]],4.2,M.leather); circ(4,19,2.4,M.gold);
    } else {           // 수정 홀 — 금 장식 사이에 박힌 큰 수정
      W=52;H=38;grip=[9,19];reach=44;
      limb([[8,19],[30,19]],4.4,M.wood); limb([[8,18],[28,18]],1.2,M.woodL,0);
      poly([[28,13],[34,13],[38,19],[34,25],[28,25]],M.gold);
      poly([[29.4,14.4],[33,14.4],[36,19],[33,23.6],[29.4,23.6]],M.goldL,0);
      poly([[32,6.6],[40,4.6],[46,10.6]],M.gold); poly([[32,31.4],[40,33.4],[46,27.4]],M.gold);
      poly([[40,2.6],[47.6,19],[40,35.4],[32.4,19]],'#4b3390');
      poly([[40,5.4],[45.2,19],[40,32.6],[34.8,19]],'#8b6ede',0);
      poly([[40,7.6],[43.2,19],[40,30.4],[36.8,19]],'#b487e8',0);
      poly([[40,11.4],[42,19],[40,26.6],[38,19]],'#e8dcff',0);
      circ(39,14,1.4,'#ffffff',0);
      limb([[25,15],[25,23]],2,M.gold,0);
      limb([[9,19],[4,19]],4,M.leather); circ(4,19,2.4,M.gold);
    }
  } else if(kind==='spear'){
    if(v===1){         // 할버드창 — 창끝 + 초승달 날 + 갈고리
      W=92;H=22;grip=[16,11];reach=86;
      limb([[6,11],[80,11]],3.6,M.wood); limb([[6,10],[78,10]],1.2,M.woodL,0);
      poly([[56,10],[64,3],[74,1.6],[78,3],[70,6],[68,10]],M.steel);
      poly([[58,9],[65,4.4],[73,3.2],[74.6,4],[69,6.4],[67,9]],M.steelL,0);
      poly([[60,12],[66,17],[64,20],[58,15],[59,12]],M.steel);
      poly([[61,12.8],[64.6,16.4],[63.2,18.2],[60.4,15]],M.steelL,0);
      poly([[80,11],[90,4],[86,11],[90,18]],M.steel);
      poly([[82,11],[87,7],[84.6,11],[87,15]],M.steelL,0);
      limb([[76,5],[76,17]],2.4,M.gold); limb([[73,6],[73,16]],1.6,M.goldD,0);
      limb([[16,11],[20,11]],4,M.leather,0);
    } else if(v===2){  // 삼지창 — 가운데 창 + 위아래 갈래
      W=92;H=24;grip=[16,12];reach=86;
      limb([[6,12],[72,12]],3.6,M.wood); limb([[6,11],[70,11]],1.2,M.woodL,0);
      poly([[72,10],[90,12],[72,14]],M.steel); poly([[74,11.2],[85,12],[74,12.8]],M.steelL,0);
      curve([[72,11],[80,4.4],[88,2.6]],2.2,M.steel,1.3); poly([[86,1],[91,2.6],[86,4.6]],M.steelL,0.7);
      curve([[72,13],[80,19.6],[88,21.4]],2.2,M.steel,1.3); poly([[86,23],[91,21.4],[86,19.4]],M.steelL,0.7);
      limb([[72,6],[72,18]],2.8,M.gold); limb([[68,7],[68,17]],1.8,M.goldD,0);
      limb([[16,12],[20,12]],4,M.leather,0);
    } else if(v===3){  // 랜스 — 두꺼운 원뿔 창대 + 손받침 방패
      W=92;H=22;grip=[16,11];reach=88;
      limb([[20,11],[50,11]],4,M.wood); limb([[20,10],[48,10]],1.2,M.woodL,0);
      poly([[44,6.6],[90,10],[92,11],[90,12],[44,15.4]],M.steelD2);
      poly([[46,8],[86,10.6],[46,10.6]],M.steelL,0);
      poly([[46,11.4],[88,11.2],[46,14]],M.steelD,0);
      limb([[42,5],[42,17]],2.2,M.gold); limb([[50,7],[50,15]],1.7,M.goldD,0);
      circ(33,11,8,M.gold); circ(33,11,6,'#8f621c',0); circ(33,11,3.2,M.goldL,0);
      limb([[16,11],[20,11]],4,M.leather,0);
    } else {           // 월도 — 큰 초승달 칼날
      W=92;H=28;grip=[16,14];reach=86;
      limb([[6,14],[68,14]],3.6,M.wood); limb([[6,13],[66,13]],1.2,M.woodL,0);
      poly([[64,14],[68,4],[78,1.6],[90,2.6],[91,6.4],[82,8.4],[74,12.4],[70,14]],M.steel);
      poly([[66,13],[70,5.4],[78,3.2],[86,4],[86,5.6],[80,7.4],[73,11.4],[69,13.4]],M.steelL,0);
      poly([[64,14],[68,21],[76,25.6],[82,26.6],[80,27.4],[72,25.6],[64,17]],M.steelD,0);
      poly([[62,11],[52,5],[58,14],[52,23],[62,17]],M.gold,0.9);
      limb([[66,7],[66,21]],2.4,M.gold); limb([[63,8],[63,20]],1.6,M.goldD,0);
      limb([[16,14],[20,14]],4,M.leather,0);
    }
  } else if(kind==='staff'){
    if(v===1){         // 초승달 지팡이 — 초승달 발톱이 보주를 감싼다
      W=78;H=30;grip=[16,15];orb=[64,15];reach=62;
      limb([[6,15],[52,15]],3.4,M.wood); limb([[6,14],[50,14]],1.1,M.woodL,0);
      limb([[26,11],[26,19]],2.2,M.gold,0); limb([[42,11],[42,19]],2.2,M.gold,0);
      const cres=[]; for(let i=0;i<=12;i++){ const a=(112+i*(136/12))*Math.PI/180; cres.push([64+Math.cos(a)*13,15+Math.sin(a)*13]); }
      for(let i=12;i>=0;i--){ const a=(112+i*(136/12))*Math.PI/180; cres.push([68+Math.cos(a)*10,15+Math.sin(a)*10]); }
      poly(cres,M.gold,1.5);
      circ(64,15,7.4,M.steelD2,0); circ(64,15,6,'#5b3fa8',0); circ(64,15,4.2,'#8b6ede',0); circ(62.8,13.6,1.8,'#e8dcff',0);
      poly([[72,4.6],[73.2,6.8],[75.6,7],[73.6,8.8],[74.2,11.2],[72,9.8],[69.8,11.2],[70.4,8.8],[68.4,7],[70.8,6.8]],M.goldL,0);
    } else if(v===2){  // 해골 토템 지팡이 — 깃털과 해골 머리
      W=78;H=30;grip=[16,15];orb=[64,15];reach=62;
      limb([[6,15],[54,15]],3.6,M.wood); limb([[6,14],[52,14]],1.1,M.woodL,0);
      limb([[24,11],[24,19]],2.2,M.leatherD,0); limb([[40,11],[40,19]],2.2,M.leatherD,0);
      poly([[20,11],[16,4],[24,10]],'#b3352f',0.8); poly([[34,12],[32,4],[38,11]],'#b3352f',0.8);
      circ(62,15,8.6,'#b3a488',1.8); circ(62,14.4,7.6,'#e8ddc8',0);
      poly([[54,17],[70,17],[68,25.6],[62,28.6],[56,25.6]],'#e8ddc8',1.6);
      poly([[57,25.4],[59,25.4],[59,26.8],[57,26.8]],'#6b5a44',0); poly([[65,25.4],[67,25.4],[67,26.8],[65,26.8]],'#6b5a44',0);
      circ(58.4,14.6,2.4,'#141020',0); circ(65.6,14.6,2.4,'#141020',0); circ(58.4,14.6,0.9,'#b487e8',0); circ(65.6,14.6,0.9,'#b487e8',0);
      poly([[62,17],[64.2,20.4],[59.8,20.4]],'#141020',0);
      poly([[54,9],[48,4],[56,8]],M.leatherD,0.8); poly([[70,9],[76,4],[68,8]],M.leatherD,0.8);
      circ(62,12,1.3,'#9fe8ff',0);
    } else if(v===3){  // 쌍갈래 뿌리 지팡이 — 두 가지 사이에 수정
      W=80;H=30;grip=[16,15];orb=[66,15];reach=62;
      limb([[6,15],[46,15]],3.4,M.wood); limb([[6,14],[44,14]],1.1,M.woodL,0);
      curve([[44,15],[54,5.6],[70,2.6]],3,M.wood,1.4); curve([[44,15],[54,24.4],[70,27.4]],3,M.wood,1.4);
      curve([[46,14],[55,7.6],[68,4.6]],1,'#9a6a3c',0); curve([[46,16],[55,22.4],[68,25.4]],1,'#9a6a3c',0);
      limb([[40,11],[40,19]],2.2,M.gold,0);
      poly([[68,6],[75.4,15],[68,24],[60.6,15]],'#4a3390');
      poly([[68,8.6],[73.4,15],[68,21.4],[62.6,15]],'#8b6ede',0);
      poly([[68,11],[70.8,15],[68,19],[65.2,15]],'#b487e8',0); circ(67.4,14.2,1.4,'#e8dcff',0);
      limb([[62,10.4],[62,19.6]],1.6,M.wood,0.8);
    } else {           // 수정 홀 — 금 장식 홀에 박힌 큰 수정
      W=78;H=30;grip=[16,15];orb=[64,15];reach=62;
      limb([[6,15],[50,15]],3.6,M.gold); limb([[6,14],[48,14]],1.2,M.goldL,0);
      limb([[22,11],[22,19]],2.2,'#8f621c',0); limb([[38,11],[38,19]],2.2,'#8f621c',0);
      poly([[48,15],[56,5.4],[62,7.4],[56,15],[62,22.6],[56,24.6]],M.gold);
      poly([[64,1.4],[74,15],[64,28.6],[54,15]],'#4b3390');
      poly([[64,4.4],[71,15],[64,25.6],[57,15]],'#8b6ede',0);
      poly([[64,7],[68.6,15],[64,23],[59.4,15]],'#b487e8',0);
      poly([[64,10.4],[66.4,15],[64,19.6],[61.6,15]],'#e8dcff',0);
      circ(62.8,12.6,1.4,'#ffffff',0);
    }
  } else if(kind==='bow'){
    if(v===1){         // 장궁 — 길고 매끈하게 좁은 D자 활
      W=50;H=66;grip=[28,33];reach=28;
      curve([[20,2],[34,16],[36,33],[34,50],[20,64]],2.8,M.wood,1.8); curve([[21.2,4],[32,17],[34,33],[32,49],[21.2,62]],1,M.woodL,0);
      limb([[20,2],[22,33],[20,64]],0.9,'#e8f0ff',0);
      limb([[28,33],[34,33]],5.4,M.leather); limb([[28,27],[28,39]],3,M.leatherD,0);
      limb([[30,28],[30,38]],1,M.gold,0); limb([[32,29],[32,37]],1,M.gold,0);
      poly([[20,0.8],[23.4,4.4],[17.4,4.4]],M.gold); poly([[20,65.2],[23.4,61.6],[17.4,61.6]],M.gold);
    } else if(v===2){  // 복합궁 — 도르래(캠)와 금속 각진 활
      W=50;H=66;grip=[30,33];reach=24;
      poly([[20,4],[34,8],[44,20],[46,33],[44,46],[34,58],[20,62],[26,54],[36,44],[38,33],[36,22],[26,12]],M.steelD);
      poly([[22,7],[33,10],[41,21],[43,33],[41,45],[33,56],[24,59],[32,49],[38,41],[40,33],[38,25],[32,17]],M.steel);
      poly([[23,10],[32,13],[38,23],[40,33],[38,43],[32,53],[26,56],[35,46],[40,33],[35,20]],M.steelL,0);
      circ(22,5.4,3.4,M.gold); circ(22,5.4,1.4,M.steelD,0); circ(22,60.6,3.4,M.gold); circ(22,60.6,1.4,M.steelD,0);
      limb([[22,5.4],[24,33],[22,60.6]],0.9,'#e8f0ff',0);
      limb([[30,33],[36,33]],6,M.leatherD); limb([[30,27],[30,39]],3,M.wood,0);
      circ(36,33,2.2,'#b3352f',0);
    } else if(v===3){  // 뿔 활 — 끝이 말려 올라간 각궁
      W=52;H=66;grip=[30,33];reach=26;
      curve([[24,5],[47,18],[47,48],[24,61]],3.4,M.wood,1.8); curve([[25.4,7],[44.6,19],[44.6,47],[25.4,59]],1.2,M.woodL,0);
      curve([[24,5],[18,7],[20,12]],2.4,M.gold,1.2); curve([[24,61],[18,59],[20,54]],2.4,M.gold,1.2);
      limb([[24,5],[27,33],[24,61]],0.9,'#e8f0ff',0);
      poly([[20.6,3.6],[26,4.4],[22,8]],M.goldL); poly([[20.6,62.4],[26,61.6],[22,58]],M.goldL);
      limb([[30,33],[37,33]],6,M.leather); limb([[30,26],[30,40]],3.4,M.leatherD,0);
      limb([[28,28],[28,38]],1.2,M.gold,0); limb([[32,28],[32,38]],1.2,M.gold,0); limb([[35,29],[35,37]],1.2,M.gold,0);
      circ(47,33,2.2,'#7b58c8',0.8);
    } else {           // 흑요석 가시활 — 각진 흑철 활 + 가시
      W=52;H=66;grip=[30,33];reach=26;
      poly([[22,2],[34,6],[46,18],[44,22],[48,30],[46,33],[48,36],[44,44],[46,48],[34,60],[22,64],[28,56],[38,48],[40,40],[36,33],[40,26],[38,18],[28,10]],M.steelD2);
      poly([[24,5],[33,9],[43,19],[41,22],[45,30],[42,33],[45,36],[41,44],[43,47],[33,57],[25,60],[34,52],[42,43],[39,35],[39,31],[42,23],[33,15]],'#3a3348',0);
      poly([[25,8],[32,12],[39,20],[40,33],[39,46],[32,54],[26,57],[36,48],[42,33],[36,18]],'#8a7ab8',0);
      poly([[46,24],[52,26],[47,29]],M.steel); poly([[46,42],[52,40],[47,37]],M.steel);
      poly([[28,8],[24,3],[32,7]],M.steel); poly([[28,58],[24,63],[32,59]],M.steel);
      limb([[22,2],[24,33],[22,64]],0.9,'#d8c8ff',0);
      limb([[30,33],[36,33]],6,'#241a34'); limb([[30,27],[30,39]],3,'#5b4a86',0);
      circ(38,33,2.2,'#b487e8',0); circ(38,33,0.9,'#ffffff',0);
    }
  } else return null;
  const c=_hRenderParts(pts,W,H,2);
  const spr=_hMakeSpr(c);
  return {spr:spr,parts:pts,W:W,H:H,grip:[grip[0]+2,grip[1]+2],reach:reach,orb:orb?[orb[0]+2,orb[1]+2]:null};
}
/* 주무기 스프라이트 조회 — v는 0..4 (0=기존 기본 외형) */
function _hW(kind, v){
  v=_hVNorm(v);
  if(!v) return _hW0(kind);
  const ck=kind+'#'+v;
  if(HWART[ck]) return HWART[ck];
  const r=_hWAlt(kind, v);
  if(r) HWART[ck]=r;
  return r;
}
/* 보조무기 변형 스프라이트 (v=1..4) */
function _hOAlt(kind, v){
  v=_hVNorm(v); if(!v) return null;
  const M=HMAT, O=1.6;
  const pts=[];
  const poly=(p,c,ol)=>{pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});};
  const limb=(p,w,c,ol)=>{pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});};
  const circ=(x,y,r,c,ol)=>{pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});};
  const curve=(p,w,c,ol)=>{pts.push({k:'curve',p:p,w:w,c:c,ol:ol==null?O:ol});};
  let W=34,H=34,grip=[17,17],reach=16,orb=null;
  if(kind==='shield'){
    if(v===1){         // 원형 방패(버클러) — 원형 철판 + 중앙 보스
      W=34;H=34;grip=[17,16];reach=15;
      circ(17,16,14.4,M.gold,1.8); circ(17,16,12.4,M.wood,0); circ(17,16,10,M.woodL,0);
      circ(17,16,4.2,M.steelD2,1.4); circ(17,16,3.2,M.steel); circ(16,15,1.4,M.steelH,0);
      for(let i=0;i<8;i++){ const a=i*Math.PI/4; circ(17+Math.cos(a)*11.2,16+Math.sin(a)*11.2,1,M.gold,0.6); }
      limb([[10,16],[24,16]],1,'#6b4526',0); limb([[17,9],[17,23]],1,'#6b4526',0);
    } else if(v===2){  // 철제 카이트 방패 — 뾰족한 아래끝 + 십자 문장
      W=34;H=34;grip=[17,15];reach=15;
      poly([[3,3],[31,3],[31,14],[17,31],[3,14]],M.steelD2);
      poly([[5,5],[29,5],[29,14],[17,28.4],[5,14]],M.steel);
      poly([[7,7],[16,7],[16,25.4],[7,14]],M.steelL,0);
      poly([[18,7],[27,7],[27,14],[18,22]],M.steelD,0);
      poly([[15.6,6],[18.4,6],[18.4,25],[15.6,25]],M.gold,0.8); poly([[6,12.8],[28,12.8],[28,15.6],[6,15.6]],M.gold,0.8);
      circ(17,13.4,1.8,'#b3352f',0); circ(17,13.4,0.8,'#ff9a8a',0);
    } else if(v===3){  // 타워 방패(파비스) — 길쭉한 사각 기둥 방패
      W=34;H=34;grip=[17,17];reach=15;
      poly([[8,2],[26,2],[27,29],[17,33],[7,29]],M.woodD);
      poly([[9.4,3.4],[24.6,3.4],[25.6,28.4],[17,31.6],[8.4,28.4]],M.wood);
      poly([[11,5],[16,5],[16,29.6],[10.4,28]],M.woodL,0);
      poly([[18,5],[23,5],[24,28],[18,29.6]],M.leather,0);
      limb([[8.6,9],[25.4,9]],2.4,M.gold,0.9); limb([[8.2,24],[25.8,24]],2.4,M.gold,0.9);
      circ(17,9,1.4,M.steelL,0.5); circ(17,24,1.4,M.steelL,0.5);
      poly([[14,14],[20,14],[20,20],[14,20]],M.steelD,0.8); poly([[15.4,15.4],[18.6,15.4],[18.6,18.6],[15.4,18.6]],M.steelL,0);
    } else {           // 용비늘 다이아 방패 — 마름모 방패 + 네 모서리 가시
      W=34;H=34;grip=[17,17];reach=14;
      poly([[17,1.6],[32.4,17],[17,32.4],[1.6,17]],M.gold,1.8);
      poly([[17,4.6],[29.4,17],[17,29.4],[4.6,17]],'#7a1f22',0);
      poly([[17,7],[26.4,17],[17,27],[7.6,17]],'#b3352f',0);
      poly([[17,9.6],[23.4,17],[17,24.4],[10.6,17]],'#e0574a',0);
      for(let i=0;i<4;i++){ const a=i*Math.PI/2; circ(17+Math.cos(a)*12.4,17+Math.sin(a)*12.4,2.4,M.goldL,1); }
      circ(17,17,3,M.gold,1); circ(17,17,1.6,'#ffe48a',0);
      poly([[17,2.4],[19.4,5.4],[17,7],[14.6,5.4]],M.steelL,0.7); poly([[17,31.6],[19.4,28.6],[17,27],[14.6,28.6]],M.steelL,0.7);
    }
  } else if(kind==='orb'){
    if(v===1){         // 수정구 — 금 받침 위의 수정 구슬
      W=26;H=26;grip=[13,13];orb=[13,10];reach=12;
      circ(13,10.6,8.6,'#2a1f4a',0); circ(13,10.6,7.4,'#4a3390',1.4); circ(13,10.6,5.6,'#7b58c8',0); circ(13,10.6,3.6,'#b487e8',0); circ(11.8,9.2,1.8,'#f0e6ff',0);
      poly([[15.6,10],[16.4,11.6],[18,12],[16.4,12.6],[15.6,14],[14.8,12.6],[13.2,12],[14.8,11.6]],M.goldL,0);
      poly([[6,19],[20,19],[18,24],[8,24]],M.gold,1.2); poly([[7.6,20.2],[18.4,20.2],[17.2,22.8],[8.8,22.8]],M.goldL,0);
      poly([[9,24],[17,24],[19,26],[7,26]],M.goldD,1);
    } else if(v===2){  // 화염 보주 — 불꽃이 타오르는 보주
      W=26;H=26;grip=[13,13];orb=[13,14];reach=12;
      circ(13,14,8,'#2a1010',0); circ(13,14,7,'#8a1c1c',1.4); circ(13,14,5.6,'#e0574a',0); circ(13,14,3.8,'#ffb45a',0); circ(11.6,12.4,1.8,'#fff3a8',0);
      poly([[13,1.4],[16.4,7],[18.6,6],[17.4,11],[9.6,10.6],[8.6,5.6],[10.6,7.4]],'#ff8c24',1.2);
      poly([[13,3.6],[15.2,7.4],[13,10.6],[10.8,7.6]],'#ffd84a',0);
      circ(5,8,1.6,'#ff8c24',0); circ(21,9,1.4,'#ff8c24',0); circ(20,5,1,'#ffd84a',0);
      curve([[2,18],[13,22.6],[24,18]],1.4,M.gold,0);
    } else if(v===3){  // 사악한 눈 보주 — 어둠 속에 떠 있는 눈
      W=26;H=26;grip=[13,13];orb=[13,13];reach=12;
      circ(13,13,9.4,'#0a0812',1.6); circ(13,13,8,'#241a40',1.4); circ(13,13,6.4,'#4a3390',0);
      poly([[4.6,13],[9.6,9],[13,8.6],[16.4,9],[21.4,13],[16.4,17],[13,17.4],[9.6,17]],'#cfe6ff',1.2);
      circ(13,13,3.2,'#7cc4ff',0); circ(13,13,1.8,'#141020',0); circ(12.4,12.4,0.8,'#ffffff',0);
      poly([[4,7],[1,2],[7,5]],'#4a3390',0.9); poly([[22,7],[25,2],[19,5]],'#4a3390',0.9);
      poly([[4,19],[1,24],[7,21]],'#4a3390',0.9); poly([[22,19],[25,24],[19,21]],'#4a3390',0.9);
    } else {           // 빙결 다이아 보주 — 마름모 얼음 결정
      W=26;H=26;grip=[13,13];orb=[13,13];reach=12;
      poly([[13,1.4],[21.6,13],[13,24.6],[4.4,13]],'#2b5a8a',1.5);
      poly([[13,3.8],[19.4,13],[13,22.2],[6.6,13]],'#6fd0ff',0);
      poly([[13,6],[16.8,13],[13,13],[9.2,13]],'#cfe6ff',0);
      poly([[13,20],[16.8,13],[13,13],[9.2,13]],'#9fe8ff',0);
      poly([[13,8.6],[15.6,13],[13,17.6],[10.4,13]],'#ffffff',0);
      circ(11.4,9.6,1,'#ffffff',0); circ(18.6,7,1.1,'#d8f6ff',0); circ(21,18,0.9,'#d8f6ff',0); circ(5,19,0.9,'#d8f6ff',0);
      curve([[5,21],[13,25],[21,21]],1.4,M.gold,0);
    }
  } else if(kind==='quiver'){
    if(v===1){         // 원통 가죽 화살통 — 둥근 밑동
      W=26;H=38;grip=[13,19];reach=18;
      poly([[6,12],[20,12],[19.6,32],[17,36],[9,36],[6.4,32]],M.leatherD,1.4);
      poly([[7.4,13],[18.6,13],[18.2,31],[16.2,34.6],[9.8,34.6],[7.8,31]],M.leather,0);
      poly([[8,20],[18,20],[17.8,22],[8.2,22]],M.goldD,0); poly([[8,28],[18,28],[17.8,30],[8.2,30]],M.goldD,0);
      poly([[5.6,10],[20.4,10],[20.4,14],[5.6,14]],M.gold,1.2); poly([[7,11],[19,11],[19,12.6],[7,12.6]],M.goldL,0);
      limb([[10,11],[8,2]],1.4,M.wood); limb([[16,11],[18,2]],1.4,M.wood);
      poly([[8,1],[10.6,4.8],[5.4,4.8]],M.steelL,0); poly([[18,1],[20.6,4.8],[15.4,4.8]],M.steelL,0);
    } else if(v===2){  // 부채꼴 전장 화살통 — 화살 다섯 자루가 부채처럼
      W=26;H=38;grip=[13,19];reach=18;
      poly([[4,14],[22,14],[20,32],[19,36],[7,36],[6,32]],M.leatherD,1.4);
      poly([[5.4,15],[20.6,15],[19,31],[18,34.6],[8,34.6],[7,31]],M.leatherL,0);
      poly([[3.6,12],[22.4,12],[22.4,16.4],[3.6,16.4]],M.gold,1.2); poly([[5,13.2],[21,13.2],[21,15],[5,15]],M.goldL,0);
      circ(13,21,2.2,M.goldD,0.8);
      const axs=[8,10.6,13,15.4,18], txs=[5,8,13,18,21];
      for(let i=0;i<5;i++){ const ty=(i===2)?0.8:1.8; limb([[axs[i],13],[txs[i],ty+2]],1.2,M.wood,0); poly([[txs[i],ty-0.2],[txs[i]+1.8,ty+3],[txs[i]-1.8,ty+3]],M.steelL,0); }
    } else if(v===3){  // 왕실 금장 화살통 — 붉은 벨벳 + 금 장식
      W=26;H=38;grip=[13,19];reach=18;
      poly([[6,11],[20,11],[19,33],[13,36.6],[7,33]],'#7a1f22',1.4);
      poly([[7.4,12],[18.6,12],[17.8,32],[13,34.8],[8.2,32]],'#a83034',0);
      poly([[6,11],[20,11],[20,16],[6,16]],M.gold,1.2); poly([[7.2,12.2],[18.8,12.2],[18.8,14.8],[7.2,14.8]],M.goldL,0);
      limb([[8,22],[18,22]],2.2,M.gold,0.9); limb([[8.4,28],[17.6,28]],1.8,M.gold,0.8);
      circ(13,22,1.8,M.gem,0.6);
      const axs=[8,11.3,14.7,18], txs=[5.4,9.6,16.4,20.6];
      for(let i=0;i<4;i++){ limb([[axs[i],11],[txs[i],3.4]],1.3,M.wood,0); limb([[txs[i],5.8],[txs[i]+1.8,3.4]],1.1,M.gold,0); poly([[txs[i],1.2],[txs[i]+1.8,3.8],[txs[i]-1.8,3.8]],M.goldL,0); }
    } else {           // 뼈/뿔 화살통 — 뼈로 굽은 통
      W=26;H=38;grip=[13,19];reach=18;
      poly([[5,9],[14,7],[21,13],[20,28],[14,36],[8,30],[11,21],[9,14]],'#b3a488',1.5);
      poly([[7,10.6],[14,9],[19,14],[18.2,27],[14,33.4],[9.6,29],[12.6,21],[10.6,14.6]],'#e8ddc8',0);
      limb([[9,17],[19,15]],1.6,M.leatherD,0.8); limb([[10,26],[19,24]],1.6,M.leatherD,0.8);
      limb([[12,9],[9,1.4]],1.4,M.wood); limb([[16,10],[17.6,1.4]],1.4,M.wood);
      poly([[9,0.4],[11.6,4],[6.4,4]],M.steelL,0); poly([[17.6,0.4],[20.2,4],[15,4]],M.steelL,0);
      circ(14.4,20,1.8,'#141020',0);
    }
  } else if(kind==='dagger'){
    if(v===1){         // 물결 크리스 — 지그재그로 굽은 칼날
      W=40;H=18;grip=[8,9];reach=34;
      poly([[11,9],[14,6.8],[17,6.2],[21,7.5],[25,6],[29,7.5],[36,9],[29,10.5],[25,12],[21,10.5],[17,11.8],[14,11.2]],M.steelD2,1.4);
      poly([[13,8.8],[15,7.6],[17,7.2],[21,8.5],[25,7],[28,8.2],[32,9],[28,9.6],[25,10.4],[21,9.4],[17,10.6],[15,10.2]],M.steelL,0);
      poly([[10,5.4],[12.4,5.4],[12.4,12.6],[10,12.6]],M.gold,1); poly([[10.4,5.8],[11.4,5.8],[11.4,12.2],[10.4,12.2]],M.goldL,0);
      limb([[10,9],[5,9]],3.4,M.leather); circ(4.2,9,2.2,M.gold); circ(4.2,9,1,'#7b58c8',0);
    } else if(v===2){  // 쿠크리 — 배가 불룩한 사냥용 곡도
      W=40;H=18;grip=[8,9];reach=34;
      poly([[11,9],[15,5.6],[24,4.4],[34,7.4],[36.6,10.4],[30,13.6],[20,13.4],[14,11.4]],M.steelD2,1.5);
      poly([[13,8.8],[16,6.6],[24,5.4],[32.6,8],[34.4,10],[29,12.4],[21,12.2],[15.4,10.6]],M.steel,0);
      poly([[15,7.4],[23,6.2],[30,8],[22,8.4],[15,9.6]],M.steelL,0);
      poly([[21,12.4],[29,12.6],[33.6,10.4],[34,11.2],[29,13.2],[21,13.2]],M.steelH,0);
      poly([[10,5.4],[12.6,5.4],[12.6,12.6],[10,12.6]],M.gold,1); poly([[10.4,5.8],[11.6,5.8],[11.6,12.2],[10.4,12.2]],M.goldL,0);
      limb([[10,9],[5,9]],3.4,M.leather); circ(4.2,9,2.2,M.wood); circ(4.2,9,1,'#8a5c2c',0);
    } else if(v===3){  // 패링 단검 — 크게 휘어진 가드 + 링
      W=40;H=18;grip=[8,9];reach=32;
      poly([[13,9],[16,7.4],[30,7.4],[35,9],[30,10.6],[16,10.6]],M.steelD2,1.3);
      poly([[16,8.2],[29,8.2],[33.4,9],[29,9.8],[16,9.8]],M.steelL,0);
      curve([[13,2.6],[11,9],[13,15.4]],2.2,M.gold,1.3);
      limb([[11,3.4],[17,6.4]],1.8,M.gold,0.8); limb([[11,14.6],[17,11.6]],1.8,M.gold,0.8);
      circ(16,9,2.6,M.gold,1); circ(16,9,1.2,'#141020',0);
      limb([[12,9],[5,9]],3.6,M.leather); limb([[7.6,7.4],[7.6,10.6]],1,M.leatherL,0);
      circ(4,9,2.4,M.gold); circ(4,9,1.1,'#7b58c8',0);
    } else {           // 스틸레토 — 바늘처럼 가는 단검
      W=40;H=18;grip=[8,9];reach=36;
      poly([[12,8.6],[36,9],[12,9.8]],M.steelD2,1.2);
      poly([[13,8.9],[33,9.05],[13,9.4]],M.steelL,0);
      limb([[14,9.1],[32,9.1]],0.6,M.steelH,0);
      poly([[10,5.4],[12,5.4],[12,12.6],[10,12.6]],M.gold,1); poly([[10.4,5.8],[11.4,5.8],[11.4,12.2],[10.4,12.2]],M.goldL,0);
      limb([[10,9],[5.4,9]],2.8,M.leather);
      circ(4.2,9,2.2,M.gold); circ(4.2,9,1,'#9fe8ff',0);
    }
  } else return null;
  const c=_hRenderParts(pts,W,H,2);
  const spr=_hMakeSpr(c);
  return {spr:spr,parts:pts,W:W,H:H,grip:[grip[0]+2,grip[1]+2],reach:reach,orb:orb?[orb[0]+2,orb[1]+2]:null};
}
/* 보조무기 스프라이트 조회 — v는 0..4 (0=기본, 마법서는 _hTomeRes(theme, v)) */
function _hO(kind, v){
  v=_hVNorm(v);
  if(kind==='tome') return _hTomeRes(0, v);
  if(!v) return _hO0(kind);
  const ck='o_'+kind+'#'+v;
  if(HWART[ck]) return HWART[ck];
  const r=_hOAlt(kind, v);
  if(r) HWART[ck]=r;
  return r;
}
function _hO0(kind){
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
/* ---------- 부위별 5가지 HD 장비 아이콘(48×48 벡터, variant 0..4) ---------- */
function _hSlotIconParts(key, v, O){
  const M=HMAT;
  const pts=[];
  const poly=(p,c,ol)=>pts.push({k:'poly',p:p,c:c,ol:ol==null?O:ol});
  const limb=(p,w,c,ol)=>pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?O:ol});
  const circ=(x,y,r,c,ol)=>pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?O:ol});
  const curve=(p,w,c,ol)=>pts.push({k:'curve',p:p,w:w,c:c,ol:ol==null?O:ol});
  const G=M.gold, GL=M.goldL, GD=M.goldD;
  const ST=M.steel, STL=M.steelL, STH=M.steelH, STD=M.steelD, STD2=M.steelD2;
  const LE=M.leather, LEL=M.leatherL, LED=M.leatherD;
  const PUR='#4b3390', PURL='#7b58c8', PURH='#b487e8', PURLT='#e8d4ff';
  const BONE='#e8ddc8', BONED='#b3a488';
  const GEM=M.gem, GEML=M.gemL;
  v=_hVNorm(v);

  if(key==='helm'){
    if(v===0){        // 풀헬름 — 기사 투구
      poly([[8,20],[10,10],[18,5],[30,5],[38,10],[40,20],[36,18],[12,18]],ST);
      poly([[12,12],[19,7],[29,7],[36,12],[34,17],[14,17]],STL);
      poly([[16,9],[24,7],[24,16],[16,16]],STH,0);
      poly([[8,20],[40,20],[40,27],[36,25],[12,25]],STD);
      poly([[18,22],[30,22],[30,26],[18,26]],'#141020',0);
      poly([[21,22],[27,22],[27,25],[21,25]],'#9fe8ff',0);
      poly([[22,26],[26,26],[26,38],[22,38]],ST);
      poly([[22.4,26.4],[24.6,26.4],[24.6,37.6],[22.4,37.6]],STL,0);
      poly([[30,26],[34,26],[33,36],[30,34]],STD,0);
      poly([[14,26],[18,26],[17,34],[14,35]],STD,0);
      poly([[22,12],[26,12],[26,15],[22,15]],G,0);
    } else if(v===1){ // 뿔 투구 — 바이킹 뿔 헬름
      poly([[12,16],[4,15],[0.5,10],[1,5],[4,9],[9,11],[13,11]],BONE);
      poly([[36,16],[44,15],[47.5,10],[47,5],[44,9],[39,11],[35,11]],BONE);
      poly([[4,15],[1,5],[4,9]],BONED,0); poly([[44,15],[47,5],[44,9]],BONED,0);
      poly([[11,22],[13,12],[19,7],[29,7],[35,12],[37,22]],STD);
      poly([[13,21],[15,13],[20,9],[28,9],[33,13],[35,21]],ST);
      poly([[16,13],[24,9],[24,19],[16,19]],STL,0);
      poly([[17,12],[21,10],[20,14],[17,14]],STH,0);
      poly([[14,21],[34,21],[33,28],[15,28]],STD2,1.4);
      poly([[16,22],[22,22],[22,25],[16,25]],'#10101c',0);
      poly([[26,22],[32,22],[32,25],[26,25]],'#10101c',0);
      poly([[22.5,20],[25.5,20],[25.5,28],[22.5,28]],ST,0.8);
      poly([[13,27],[17,27],[18,38],[14,36]],STD,1.4);
      poly([[31,27],[35,27],[34,36],[30,38]],STD,1.4);
      poly([[11,19],[37,19],[37,22],[11,22]],G,0.8); circ(24,20.5,1.2,GL,0);
    } else if(v===2){ // 서클릿/왕관 — 뾰족 장식의 금 왕관
      poly([[8,26],[13,26],[10,15]],G); poly([[16,26],[22,26],[19,9]],G);
      poly([[22,26],[27,26],[24.5,4]],G); poly([[27,26],[33,26],[30,9]],G); poly([[35,26],[40,26],[38,15]],G);
      poly([[9.4,25],[11,25],[10,17]],GL,0); poly([[17.6,25],[20.4,25],[19,11.4]],GL,0); poly([[23,25],[25.4,25],[24.5,7]],GL,0);
      poly([[28.6,25],[31.4,25],[30,11.4]],GL,0); poly([[36.4,25],[38,25],[38,17]],GL,0);
      poly([[6,26],[42,26],[40,32],[8,32]],GD);
      poly([[7,27],[41,27],[39.4,30.4],[8.6,30.4]],G);
      poly([[8,27.4],[40,27.4],[40,28.8],[8,28.8]],GL,0);
      circ(24.5,22.6,2.6,GEM,1); circ(24.5,22.6,1.2,GEML,0);
      circ(10,14.4,1.5,'#b3352f',0.7); circ(19,8.4,1.5,'#b3352f',0.7); circ(30,8.4,1.5,'#b3352f',0.7); circ(38,14.4,1.5,'#b3352f',0.7);
      circ(24.5,4.6,1.7,GEML,0.7);
      circ(6,34,1.4,G,0); circ(42,34,1.4,G,0);
    } else if(v===3){ // 마법사 고깔 — 꼭대기가 굽은 뾰족 모자
      poly([[5,29],[43,29],[39,34],[9,34]],PUR);
      poly([[7,30],[41,30],[40,31.6],[8,31.6]],PURL,0);
      poly([[13,29],[19,16],[26,8],[20,3],[27,7],[35,29]],PUR);
      poly([[15,28],[20,17],[26,9],[24,12],[19,24]],PURL,0);
      poly([[31,14],[35,29],[28,29]],'#3a2578',0);
      poly([[14,26],[34,26],[35,29],[13,29]],'#7b58c8',0.8);
      poly([[22,25.5],[26,25.5],[26,29.5],[22,29.5]],G,0.8); circ(24,27.5,1.1,GD,0);
      poly([[31,20],[32.2,22],[34,22.2],[32.6,23.6],[33,25.6],[31,24.2],[29,25.6],[29.4,23.6],[28,22.2],[29.8,22]],GL,0);
      circ(19,14,1,PURLT,0); circ(15,24,0.9,PURLT,0);
      poly([[18,34],[30,34],[28,40],[20,40]],'#141020',1.2);
      poly([[21,35],[27,35],[25,38],[23,38]],'#0a0812',0);
    } else {          // 가죽 두건/바이저 — 후드와 가죽 마스크
      poly([[7,30],[9,16],[16,7],[26,4],[35,7],[40,18],[41,30],[37,26],[11,26]],LE);
      poly([[11,27],[13,17],[18,10],[26,8],[33,10],[37,19],[38,27]],LEL);
      poly([[14,19],[19,11],[26,10],[26,22],[14,22]],LE,0);
      poly([[17,20],[31,20],[30,34],[24,39],[18,34]],'#2a1c10');
      poly([[19,22],[29,22],[28,32],[24,36],[20,32]],'#6b4a2c',0);
      poly([[20,24],[23,24],[23,26],[20,26]],'#120c18',0);
      poly([[25,24],[28,24],[28,26],[25,26]],'#120c18',0);
      limb([[24,27],[24,34]],0.9,LED,0);
      limb([[20,31],[28,31]],0.9,LED,0);
      poly([[16,20],[18,20],[18,25],[16,25]],GD,0.6); poly([[30,20],[32,20],[32,25],[30,25]],GD,0.6);
      curve([[36,24],[41,30],[40,36]],2,LED,1.2);
    }
  } else if(key==='chest'){
    if(v===0){        // 판금 흉갑
      poly([[10,10],[38,10],[40,18],[38,40],[24,44],[10,40],[8,18]],STD);
      poly([[12,12],[36,12],[37.6,18],[36,38],[24,41.6],[12,38],[10.4,18]],ST);
      poly([[14,14],[23,14],[22,36],[14,36],[12.5,19]],STL);
      poly([[15,15],[21,15],[20.4,30],[15,30]],STH,0);
      poly([[25,14],[34,14],[35.5,19],[34,36],[25,36]],STD2,0);
      poly([[19,20],[24,17],[29,20],[29,26],[24,30],[19,26]],G);
      poly([[21,21],[24,19.4],[27,21],[27,25],[24,27.6],[21,25]],'#b3352f',0);
      poly([[6,16],[12,14],[12,22],[6,24]],STD2,1.4);
      poly([[42,16],[36,14],[36,22],[42,24]],STD2,1.4);
      poly([[12,34],[36,34],[36,38],[12,38]],LE);
      poly([[22,34],[26,34],[26,38],[22,38]],G,0);
      limb([[13,16],[20,32]],1.1,LEL,0);
    } else if(v===1){ // 사슬 갑옷 — 고리 고리를 두른 쇠사슬 갑옷
      poly([[14,8],[34,8],[40,14],[44,24],[38,27],[36,22],[37,44],[11,44],[12,22],[10,27],[4,24],[8,14]],STD);
      poly([[15,10],[33,10],[38,15],[41,23],[37,25],[35,21],[35.5,42],[12.5,42],[13,21],[11,25],[7,23],[10,15]],ST);
      poly([[19,9],[29,9],[24,17]],'#141020',0.8);
      poly([[20,10],[28,10],[24,15]],STD2,0);
      for(let y=16;y<=38;y+=4) for(let x=14+(y%8?0:2);x<=34;x+=4) circ(x,y,1.05,STL,0);
      poly([[12,40],[36,40],[36,43],[12,43]],STD2,0.8);
      poly([[13,32],[35,32],[35,36],[13,36]],LE,0.8); poly([[22,32],[26,32],[26,36],[22,36]],G,0);
      poly([[4,22],[10,25],[12,29],[7,27]],STD,0.8); poly([[44,22],[38,25],[36,29],[41,27]],STD,0.8);
    } else if(v===2){ // 룬 로브 — 룬이 빛나는 마법사 로브
      poly([[18,8],[30,8],[36,14],[42,26],[44,44],[4,44],[6,26],[12,14]],PUR);
      poly([[19,10],[29,10],[34,15],[39,26],[41,42],[7,42],[9,26],[14,15]],PURL);
      poly([[16,8],[24,4],[32,8],[30,13],[24,10],[18,13]],'#3a2578',1.2);
      poly([[12,15],[6,24],[10,28],[16,20]],PURL,0.9);
      poly([[36,15],[42,24],[38,28],[32,20]],PURL,0.9);
      limb([[24,10],[24,42]],1.2,GD,0); limb([[12,30],[14,42]],0.9,GD,0); limb([[36,30],[34,42]],0.9,GD,0);
      poly([[24,18],[28,23],[24,28],[20,23]],PURH,0); circ(24,23,1.6,PURLT,0);
      limb([[19,32],[29,32]],1.4,'#9fe8ff',0); limb([[24,30],[24,37]],1.4,'#9fe8ff',0);
      limb([[18,38],[30,38]],1,'#cfe6ff',0);
      poly([[4,42],[44,42],[44,45],[4,45]],G,1);
    } else if(v===3){ // 가죽 튜닉 — 끈을 꿴 가죽 조끼
      poly([[13,8],[35,8],[40,15],[42,26],[38,26],[37,44],[11,44],[10,26],[6,26],[8,15]],LED);
      poly([[14,10],[34,10],[38,16],[40,25],[37,25],[36,42],[12,42],[11,25],[8,25],[10,16]],LE);
      poly([[12,10],[24,13],[36,10],[36,15],[24,18],[12,15]],LEL,0.9);
      for(let i=0;i<5;i++){ const y=18+i*4.4; limb([[22,y],[26,y+3]],1.1,LEL,0); limb([[26,y],[22,y+3]],1.1,LEL,0); }
      poly([[19,8],[29,8],[24,13]],LED,0.8);
      poly([[12,33],[36,33],[36,37],[12,37]],LED,1); poly([[22,33],[26,33],[26,37],[22,37]],G,0.6);
      poly([[30,35],[36,35],[36,41],[31,40]],LEL,0.8);
      limb([[13,39],[19,39]],0.8,BONED,0);
    } else {          // 어깨장식 코트/케이프 갑주 — 거대한 어깨갑주와 망토
      poly([[12,10],[4,18],[2,36],[8,44],[14,40],[10,24]],'#7a1f22');
      poly([[36,10],[44,18],[46,36],[40,44],[34,40],[38,24]],'#7a1f22');
      poly([[6,20],[4,36],[8,41],[8,24]],'#a83034',0);
      poly([[42,20],[44,36],[40,41],[40,24]],'#a83034',0);
      poly([[14,12],[34,12],[36,22],[34,40],[24,44],[14,40],[12,22]],STD);
      poly([[16,14],[32,14],[33.4,22],[32,38],[24,41.4],[16,38],[14.6,22]],ST);
      poly([[18,16],[23,16],[22,34],[18,34],[16,22]],STL,0);
      poly([[25,16],[30,16],[31,22],[30,34],[25,34]],STD2,0);
      poly([[4,14],[14,6],[20,10],[18,18],[8,20]],G);
      poly([[6,14],[14,8],[18,11],[16,16],[9,18]],STL);
      poly([[44,14],[34,6],[28,10],[30,18],[40,20]],G);
      poly([[42,14],[34,8],[30,11],[32,16],[39,18]],STL);
      poly([[18,8],[24,3],[30,8],[28,13],[24,10],[20,13]],'#3a2578',1.2);
      limb([[15,22],[17,38]],1,GL,0); limb([[33,22],[31,38]],1,GL,0);
      circ(24,26,2.2,G); circ(24,26,1,GEM,0);
    }
  } else if(key==='pants'){
    if(v===0){        // 판금 각반
      poly([[10,6],[38,6],[38,16],[36,16],[35,42],[26,42],[24,22],[22,22],[21,42],[12,42],[11,16],[10,16]],STD);
      poly([[12,8],[36,8],[36,16],[34,16],[33,40],[27.5,40],[25.6,20],[22.4,20],[20.5,40],[14,40],[13,16],[12,16]],ST);
      poly([[13,9],[22,9],[21,20],[14,20],[13.4,15]],STL,0);
      poly([[26,9],[35,9],[35,15],[34,20],[27,20]],STD2,0);
      poly([[10,6],[38,6],[38,11],[10,11]],LE);
      poly([[22,6],[26,6],[26,11],[22,11]],G,0);
      poly([[12,36],[21,36],[21,40],[12,40]],STD2,0);
      poly([[27,36],[34,36],[34,40],[27,40]],STD2,0);
    } else if(v===1){ // 사슬 레깅스 — 쇠사슬 다리 갑옷
      poly([[13,6],[35,6],[34,16],[33,44],[26,44],[24,22],[22,22],[20,44],[13,44],[12,16]],STD);
      poly([[15,8],[33,8],[32,17],[31.5,42],[27.5,42],[25.6,20],[22.4,20],[20.5,42],[14.5,42],[14,17]],ST);
      for(let y=14;y<=40;y+=3.6){ for(let x=16;x<=21;x+=2.6) circ(x,y,0.9,STL,0); for(let x=27;x<=32;x+=2.6) circ(x,y,0.9,STL,0); }
      poly([[12,6],[36,6],[36,11],[12,11]],LE,0.8); poly([[22,6],[26,6],[26,11],[22,11]],G,0);
      poly([[15,24],[21,24],[21,29],[15,29]],STD2,0.8); poly([[27,24],[33,24],[33,29],[27,29]],STD2,0.8);
    } else if(v===2){ // 비단 바지/치마로브 — 긴 비단 치마 로브
      poly([[16,6],[32,6],[34,16],[42,44],[6,44],[14,16]],PUR);
      poly([[18,8],[30,8],[32,17],[39,42],[9,42],[16,17]],PURL);
      limb([[24,16],[24,42]],1.2,'#3a2578',0); limb([[19,18],[15,42]],1,'#3a2578',0); limb([[29,18],[33,42]],1,'#3a2578',0);
      poly([[15,11],[33,11],[34,16],[14,16]],G,0.9);
      poly([[22,14],[26,14],[26,26],[22,28]],'#b3352f',0.7); limb([[20,15],[17,27]],1.6,'#e0574a',0.6); limb([[28,15],[31,25]],1.6,'#e0574a',0.6);
      poly([[6,41],[42,41],[42,45],[6,45]],G,1);
      limb([[13,37],[35,37]],1,'#9fe8ff',0);
      circ(24,13.5,1.5,PURLT,0);
    } else if(v===3){ // 가죽 각반 — 무릎받이를 댄 가죽 바지
      poly([[12,6],[36,6],[36,15],[34,15],[34,42],[26,42],[24,22],[22,22],[20,42],[12,42],[12,15],[10,15]],LED);
      poly([[14,8],[34,8],[34,15],[32.5,15],[32.5,40],[27,40],[25.4,20],[22.6,20],[21,40],[15.5,40],[15.5,15],[14,15]],LE);
      poly([[12,6],[36,6],[36,11],[12,11]],LED,0.9); poly([[22,6],[26,6],[26,11],[22,11]],GD,0);
      poly([[14,22],[22,22],[22,30],[18,32],[14,30]],LEL,1.1); poly([[26,22],[34,22],[34,30],[30,32],[26,30]],LEL,1.1);
      circ(18,26,1.4,GD,0); circ(30,26,1.4,GD,0);
      limb([[14,15],[22,15]],1.2,GD,0); limb([[26,15],[34,15]],1.2,GD,0);
      limb([[15,36],[21,36]],1.2,LEL,0); limb([[27,36],[33,36]],1.2,LEL,0);
    } else {          // 띠장식 전투 바지 — 큰 허리띠와 늘어진 띠
      poly([[8,8],[14,8],[12,30],[9,42],[6,40],[9,28]],'#b3352f');
      poly([[34,8],[40,8],[39,28],[42,40],[39,42],[36,30]],'#b3352f');
      poly([[15,6],[33,6],[34,18],[33,44],[25,44],[24,22],[22,22],[21,44],[13,44],[14,18]],STD2);
      poly([[16,8],[32,8],[33,18],[32,42],[26,42],[25,20],[23,20],[22,42],[14.5,42],[15,18]],ST);
      poly([[17,10],[23,10],[22,20],[17,20]],STL,0);
      poly([[25,10],[31,10],[31,20],[26,20]],STD,0);
      poly([[12,16],[36,16],[36,23],[12,23]],G,1.1);
      poly([[13.5,17.5],[34.5,17.5],[34.5,21.5],[13.5,21.5]],GL,0);
      poly([[21,16.5],[27,16.5],[27,22.5],[21,22.5]],GD,0.8); circ(24,19.5,1.6,'#b3352f',0);
      poly([[15,30],[21,30],[21,35],[15,35]],STD2,0.8); poly([[27,30],[33,30],[33,35],[27,35]],STD2,0.8);
    }
  } else if(key==='boots'){
    if(v===0){        // 철갑 그리브 — 철제 정강이 받이
      poly([[11,6],[21,6],[21,30],[20,34],[8,38],[6,32],[11,30]],LE);
      poly([[27,6],[37,6],[37,30],[40,32],[40,38],[28,34],[27,30]],LE);
      poly([[12,7],[19,7],[19,28],[12,29]],LEL,0);
      poly([[28,7],[36,7],[36,29],[28,29]],LEL,0);
      poly([[7,32],[20,30],[21,34],[9,38]],LED);
      poly([[28,30],[41,32],[39,38],[27,34]],LED);
      poly([[11,12],[21,12],[21,16],[11,16]],G,0);
      poly([[27,12],[37,12],[37,16],[27,16]],G,0);
      poly([[10,4],[21,4],[21,8],[10,8]],STD,1.4);
      poly([[27,4],[38,4],[38,8],[27,8]],STD,1.4);
    } else if(v===1){ // 날개 부츠 — 발목에 깃털 날개
      poly([[13,22],[6,18],[2,10],[8,13],[13,17]],'#e8f2ff',1.2); poly([[10,24],[4,24],[1,20],[6,20]],'#cfe2f5',1.2);
      poly([[35,22],[42,18],[46,10],[40,13],[35,17]],'#e8f2ff',1.2); poly([[38,24],[44,24],[47,20],[42,20]],'#cfe2f5',1.2);
      poly([[12,12],[22,12],[22,32],[24,36],[12,40],[12,32]],LE);
      poly([[28,12],[38,12],[38,32],[42,36],[30,40],[28,32]],LE);
      poly([[13.5,13],[20.5,13],[20.5,30],[13.5,31]],LEL,0);
      poly([[29.5,13],[36.5,13],[36.5,31],[29.5,30]],LEL,0);
      poly([[12,34],[24,34],[25,38],[12,41]],LED); poly([[28,34],[42,34],[42,38],[28,41]],LED);
      poly([[12,14],[22,14],[22,18],[12,18]],G,0); poly([[28,14],[38,14],[38,18],[28,18]],G,0);
      circ(17,26,1.6,STL,0); circ(33,26,1.6,STL,0);
    } else if(v===2){ // 하이 부츠 — 무릎까지 오는 긴 부츠
      poly([[13,4],[22,4],[22,26],[23,34],[9,40],[8,32],[13,28]],LE);
      poly([[28,4],[37,4],[37,28],[42,32],[41,40],[29,34],[28,26]],LE);
      poly([[14.5,6],[20.5,6],[20.5,26],[14.5,28]],LEL,0);
      poly([[29.5,6],[35.5,6],[35.5,28],[29.5,26]],LEL,0);
      poly([[12,3],[23,3],[23,8],[12,8]],LEL,1.2); poly([[27,3],[38,3],[38,8],[27,8]],LEL,1.2);
      poly([[12,10],[22,10],[22,12],[12,12]],GD,0); poly([[28,10],[38,10],[38,12],[28,12]],GD,0);
      poly([[15,15],[19,15],[19,19],[15,19]],G,0.7); poly([[31,15],[35,15],[35,19],[31,19]],G,0.7);
      poly([[15,22],[19,22],[19,26],[15,26]],G,0.7); poly([[31,22],[35,22],[35,26],[31,26]],G,0.7);
      poly([[8,34],[23,32],[24,36],[9,40]],LED); poly([[28,32],[42,34],[41,40],[29,36]],LED);
    } else if(v===3){ // 룬 슬리퍼/천화 — 룬이 빛나는 천 신발
      poly([[5,26],[14,18],[22,20],[22,34],[8,38],[4,34]],PUR);
      poly([[24,20],[32,18],[42,26],[43,34],[38,38],[24,34]],PUR);
      poly([[7,27],[14,21],[20,22],[20,32],[9,35],[6,33]],PURL,0);
      poly([[26,22],[32,21],[39,27],[40,33],[37,35],[26,32]],PURL,0);
      limb([[12,25],[12,31]],1.2,'#9fe8ff',0); limb([[10,28],[14,28]],1.2,'#9fe8ff',0);
      limb([[31,25],[31,31]],1.2,'#9fe8ff',0); limb([[29,28],[33,28]],1.2,'#9fe8ff',0);
      poly([[13,13],[22,14],[22,21],[13,20]],'#3a2578',1); poly([[24,14],[33,13],[33,20],[24,21]],'#3a2578',1);
      limb([[10,17],[21,17]],1.2,G,0); limb([[25,17],[38,17]],1.2,G,0);
      circ(14,15,2.6,PURLT,0.8); circ(18,15,2.4,PURLT,0.8); circ(30,15,2.6,PURLT,0.8); circ(34,15,2.4,PURLT,0.8);
      poly([[4,34],[22,32],[22,36],[8,39],[4,37]],'#2a1f4a',0.8); poly([[24,32],[43,34],[43,37],[38,39],[24,36]],'#2a1f4a',0.8);
    } else {          // 가죽 장화 — 끈 조인 두꺼운 가죽 장화
      poly([[12,8],[22,8],[22,30],[24,34],[9,40],[7,34],[12,31]],LE);
      poly([[28,8],[38,8],[38,31],[41,34],[40,40],[29,34],[28,30]],LE);
      poly([[13.5,9],[20.5,9],[20.5,28],[13.5,29]],LEL,0);
      poly([[29.5,9],[36.5,9],[36.5,29],[29.5,28]],LEL,0);
      poly([[11,6],[23,6],[23,11],[11,11]],LED,1.1); poly([[27,6],[39,6],[39,11],[27,11]],LED,1.1);
      for(let i=0;i<3;i++){ const y=13+i*4; limb([[16,y],[20,y+2]],1,GD,0); limb([[20,y],[16,y+2]],1,GD,0); limb([[30,y],[34,y+2]],1,GD,0); limb([[34,y],[30,y+2]],1,GD,0); }
      poly([[7,34],[22,31],[24,36],[9,41]],'#2a1c10'); poly([[28,31],[41,34],[40,41],[28,36]],'#2a1c10');
      circ(10,36,1.4,GD,0); circ(38,36,1.4,GD,0);
    }
  } else if(key==='amulet'){
    if(v===0){        // 보석 펜던트 — 보라 보석이 박힌 금 목걸이
      limb([[14,8],[24,20],[34,8]],2.4,G); limb([[15,9],[24,19],[33,9]],1,GL,0);
      poly([[24,20],[30,26],[24,38],[18,26]],G);
      poly([[24,22],[28,26.6],[24,35],[20,26.6]],'#7b58c8',0);
      poly([[24,24],[26.6,26.6],[24,31],[21.4,26.6]],PURH,0);
      circ(24,26,2.2,PURLT,0);
      poly([[10,6],[14,6],[14,10],[10,10]],GD,0); poly([[34,6],[38,6],[38,10],[34,10]],GD,0);
    } else if(v===1){ // 태양 메달리온 — 광선이 뻗친 금 태양
      for(let i=0;i<12;i++){ const a=i*Math.PI/6, x1=24+Math.cos(a-0.14)*10, y1=26+Math.sin(a-0.14)*10, x2=24+Math.cos(a+0.14)*10, y2=26+Math.sin(a+0.14)*10, tx=24+Math.cos(a)*(i%2?15:17), ty=26+Math.sin(a)*(i%2?15:17); poly([[x1,y1],[tx,ty],[x2,y2]], i%2?G:GL,0.8); }
      circ(24,26,10,GD,1.4); circ(24,26,8.4,G); circ(24,26,6,'#ff8c24',0); circ(24,26,3.6,GL,0);
      circ(24,10,2.6,G); circ(24,10,1.2,'#141020',0);
      limb([[16,7],[24,12],[32,7]],1.6,G,0.8); limb([[17,7.4],[24,11.4],[31,7.4]],0.8,GL,0);
    } else if(v===2){ // 해골/룬 부적 — 밧줄에 매단 해골
      limb([[15,5],[21,14],[27,14],[33,5]],2,'#8a6a3a'); limb([[16,6],[21.5,13.2],[26.5,13.2],[32,6]],1,'#c19a5a',0);
      circ(24,21,8.5,BONED,1.6); circ(24,20,7.6,BONE,0);
      poly([[18,22],[30,22],[29,34],[24,37],[19,34]],BONE,1.4);
      circ(20.6,21.5,2.3,'#141020',0); circ(27.4,21.5,2.3,'#141020',0); circ(20.6,21.5,0.8,PURH,0); circ(27.4,21.5,0.8,PURH,0);
      poly([[24,24],[26,27],[22,27]],'#141020',0);
      limb([[20,30],[28,30]],0.9,'#6b5a44',0); limb([[22,30],[22,35]],0.8,'#6b5a44',0); limb([[26,30],[26,35]],0.8,'#6b5a44',0);
      limb([[24,15],[24,18]],1.1,'#9fe8ff',0); limb([[22,16.5],[26,16.5]],1.1,'#9fe8ff',0);
      circ(12,9,1.6,GD,0); circ(36,9,1.6,GD,0); circ(9,5,1.4,GD,0); circ(39,5,1.4,GD,0);
    } else if(v===3){ // 초승달 아뮬렛 — 은빛 초승달과 별
      limb([[14,7],[20,15],[24,17],[28,15],[34,7]],1.8,'#cfe2f5'); limb([[15,8],[24,16.5],[33,8]],0.8,STH,0);
      const cres=[];
      for(let i=0;i<=20;i++){ const a=(-50+i*(280/20))*Math.PI/180; cres.push([24+Math.cos(a)*11.4,27+Math.sin(a)*11.4]); }
      for(let i=20;i>=0;i--){ const a=(-50+i*(280/20))*Math.PI/180; cres.push([21+Math.cos(a)*8.8,25.6+Math.sin(a)*8.8]); }
      poly(cres,'#cfe2f5',1.6);
      circ(27.4,26.4,1.4,'#ffffff',0); circ(23,33,1.2,'#9fc0ff',0);
      poly([[33,14],[34.4,16.6],[37.4,17],[35,19],[35.8,22],[33,20.4],[30.2,22],[31,19],[28.6,17],[31.6,16.6]],GL,0.8);
    } else {          // 십자/성물 목걸이 — 구슬 사슬에 매단 성물 십자
      for(let i=0;i<7;i++){ const t=i/6; circ(12+t*12,5+t*11,1.5,GD,0.5); circ(36-t*12,5+t*11,1.5,GD,0.5); }
      poly([[21,14],[27,14],[27,24],[36,24],[36,30],[27,30],[27,43],[21,43],[21,30],[12,30],[12,24],[21,24]],GD,1.6);
      poly([[22,15.5],[26,15.5],[26,25.2],[35,25.2],[35,28.8],[26,28.8],[26,41.5],[22,41.5],[22,28.8],[13,28.8],[13,25.2],[22,25.2]],G,0);
      poly([[23,17],[25,17],[25,25.5],[23,25.5]],GL,0);
      circ(24,27,2.6,'#b3352f',0.8); circ(24,27,1.2,'#ff8c9a',0); circ(24,15,1.4,GEM,0);
      poly([[24,36],[26,39],[24,42],[22,39]],GEM,0.6);
    }
  } else if(key==='ring'){
    if(v===0){        // 보석 반지 — 보라 보석 왕관 링
      circ(24,27,11,G,1.6);
      circ(24,27,8.4,'#141020',1.6);
      circ(24,27,7.2,'#0a0812',0);
      circ(24,27,10,0,0);
      pts.push({k:'curve',p:[[14,22],[16,16],[24,14],[32,16],[34,22]],w:2.6,c:G,ol:1.4});
      poly([[24,10],[29,15],[24,21],[19,15]],G);
      poly([[24,12],[27,15.4],[24,19],[21,15.4]],'#7b58c8',0);
      circ(24,15.4,1.6,PURLT,0);
      poly([[15,34],[20,36],[18,40]],GD,0);
    } else if(v===1){ // 인장 반지 — 문장이 새겨진 둥근 인장면
      pts.push({k:'ell',x:24,y:30,rx:12,ry:11,c:GD,ol:1.8});
      pts.push({k:'ell',x:24,y:30,rx:9.2,ry:8.2,c:'#141020',ol:1.6});
      circ(24,30,7,'#0a0812',0);
      circ(24,15,8.2,GD,1.8); circ(24,15,6.6,G,0); circ(24,15,5.2,'#8f621c',0);
      poly([[24,9.5],[28,12.5],[28,17],[24,20],[20,17],[20,12.5]],GL,0);
      poly([[24,11.5],[26,13.5],[26,16],[24,18],[22,16],[22,13.5]],'#b3352f',0);
      circ(24,15,1,'#ffe48a',0);
      poly([[13,20],[18,18],[18,26],[13,28]],G,0.8); poly([[35,20],[30,18],[30,26],[35,28]],G,0.8);
    } else if(v===2){ // 뱀/용 감김 링 — 반지를 감고 오른 뱀
      pts.push({k:'ell',x:24,y:29,rx:11,ry:10,c:'#2a3346',ol:1.8});
      pts.push({k:'ell',x:24,y:29,rx:8.4,ry:7.6,c:'#141020',ol:1.4});
      circ(24,29,6.4,'#0a0812',0);
      curve([[10,26],[12,38],[24,43],[36,38],[38,26]],5,'#1e7f55',1.6);
      curve([[11,26],[13,37],[24,41.6],[35,37],[37,26]],2.2,'#3fbf85',0);
      circ(14,34,1.1,'#6ef0b4',0); circ(19,39,1.1,'#6ef0b4',0); circ(24,41,1.1,'#6ef0b4',0); circ(29,39,1.1,'#6ef0b4',0); circ(34,34,1.1,'#6ef0b4',0);
      poly([[16,20],[20,12],[26,10],[30,14],[26,17],[22,16],[18,22]],'#1e7f55');
      poly([[19,17],[21,13],[25,12],[27,14],[24,15.5],[21,16]],'#3fbf85',0);
      circ(24.2,14.2,1.4,'#ffe066',0); circ(24.6,14.2,0.6,'#141020',0);
      poly([[29,13],[33,11],[31,14]],'#e0574a',0);
      poly([[21,10],[20,6],[23,9]],GL,0);
    } else if(v===3){ // 룬 각인 밴드 — 룬이 빛나는 넓은 흑철 반지
      pts.push({k:'ell',x:24,y:27,rx:12,ry:12,c:'#1d2430',ol:1.9});
      pts.push({k:'ell',x:24,y:27,rx:9.2,ry:9.2,c:'#141020',ol:1.4});
      circ(24,27,7.8,'#0a0812',0);
      curve([[13,21],[24,13],[35,21]],3.2,'#3a4a66',1.2);
      for(let i=0;i<5;i++){ const a=Math.PI*(1.15+i*0.18); const x=24+Math.cos(a)*10.6, y=27+Math.sin(a)*10.6;
        limb([[x-1.2,y-1.6],[x+1.2,y+1.6]],1.1,(i%2?'#9fe8ff':'#b487e8'),0); limb([[x+1.2,y-1.6],[x-1.2,y+1.6]],1.1,(i%2?'#9fe8ff':'#b487e8'),0); }
      poly([[24,14],[27,17],[24,20],[21,17]],'#9fe8ff',0); circ(24,17,1.1,'#ffffff',0);
      limb([[16,36],[19,40]],1.3,'#b487e8',0); limb([[19,36],[16,40]],1.3,'#b487e8',0);
      limb([[29,36],[32,40]],1.3,'#9fe8ff',0); limb([[32,36],[29,40]],1.3,'#9fe8ff',0);
    } else {          // 날개/쌍보석 링 — 양쪽 날개와 두 보석
      poly([[12,20],[4,14],[2,8],[7,12],[11,16]],'#e8f2ff',1.2); poly([[8,24],[2,22],[1.5,17],[5,20]],'#cfe2f5',1.2);
      poly([[36,20],[44,14],[46,8],[41,12],[37,16]],'#e8f2ff',1.2); poly([[40,24],[46,22],[46.5,17],[43,20]],'#cfe2f5',1.2);
      pts.push({k:'ell',x:24,y:29,rx:10.5,ry:10,c:G,ol:1.7});
      pts.push({k:'ell',x:24,y:29,rx:7.8,ry:7.4,c:'#141020',ol:1.5});
      circ(24,29,6.2,'#0a0812',0);
      poly([[17,20],[21,15],[25,20],[21,25]],G); poly([[21,17.6],[23.4,20],[21,22.4],[18.6,20]],'#b3352f',0);
      poly([[23,20],[27,15],[31,20],[27,25]],G); poly([[27,17.6],[29.4,20],[27,22.4],[24.6,20]],GEM,0);
      circ(21,20,1.2,'#ffe48a',0); circ(27,20,1.2,'#e8f6ff',0);
      circ(12,31,2,G,1); circ(36,31,2,G,1);
    }
  }
  return pts;
}
/* ============================================================================
   초고해상도 아이콘 파이프라인 (HD2) — 48→96×96 슈퍼샘플 + 디테일 패스
   · 벡터 파츠를 2× 해상도로 렌더(실제 디테일) → 종류별 디테일 오버레이 → 금속 광택/림라이트 → 45° 회전
   · _hWpnHi: 게임 스프라이트의 2× 고해상도 판본(아이콘·페이퍼돌·대장장이·인게임 무기 공용)
   ============================================================================ */
const HICON_S=96;      // 아이콘 내부 해상도 (48→96, 2×)
const HICON_SS=2;      // 슬롯 아이콘 벡터 슈퍼샘플 배율 (48 단위 × 2 = 96px)
function _hAlphaBB(c){
  const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let x0=c.width,y0=c.height,x1=-1,y1=-1;
  for(let y=0;y<c.height;y++) for(let x=0;x<c.width;x++){ if(d[(y*c.width+x)*4+3]>12){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } }
  if(x1<0){ x0=0;y0=0;x1=c.width-1;y1=c.height-1; }
  return {x0:x0,y0:y0,x1:x1,y1:y1};
}
/* 금속 버프 패스 — 대각선 그라데이션 음영 + 왼쪽 위 림라이트/오른쪽 아래 그림자 림 + 미세 스크래치(실루엣 안쪽만) */
function _hIconPolish(c, seed){
  try{
    const W=c.width, H=c.height, g=c.getContext('2d');
    g.save(); g.globalCompositeOperation='source-atop';
    const gr=g.createLinearGradient(0,0,W,H);
    gr.addColorStop(0,'rgba(255,255,255,.17)'); gr.addColorStop(.42,'rgba(255,255,255,0)');
    gr.addColorStop(.58,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(0,0,10,.30)');
    g.fillStyle=gr; g.fillRect(0,0,W,H);
    g.restore();
    const d=Math.max(1,Math.round(W/48));
    const rim=(dx,dy,col,al)=>{
      const t=_hcv(W,H), tg=t.getContext('2d');
      tg.drawImage(c,0,0); tg.globalCompositeOperation='destination-out'; tg.drawImage(c,dx,dy);
      tg.globalCompositeOperation='source-in'; tg.fillStyle=col; tg.fillRect(0,0,W,H);
      g.save(); g.globalCompositeOperation='source-atop'; g.globalAlpha=al; g.drawImage(t,0,0); g.restore();
    };
    rim(d,d,'#ffffff',0.55);
    rim(-d,-d,'#05060f',0.42);
    let sd=(seed|0)||7; const rnd=()=>{ sd=(Math.imul(sd,1664525)+1013904223)|0; return ((sd>>>8)&0xffff)/65536; };
    g.save(); g.globalCompositeOperation='source-atop'; g.lineCap='round';
    const n=8, len=W*0.085, lw=Math.max(0.7,W/120);
    for(let i=0;i<n;i++){
      const x=rnd()*W, y=rnd()*H, a=(rnd()<0.55?-0.7:1.1)+(rnd()-0.5)*0.5, l=len*(0.4+rnd()*0.7);
      g.strokeStyle='rgba(255,255,255,'+(0.20+rnd()*0.24)+')'; g.lineWidth=lw;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); g.stroke();
    }
    g.restore();
  }catch(e){}
}
/* 무기·보조무기 종류별 디테일 패스 (아트 좌표계 · 실루엣 안쪽으로만 합성) */
function _hWpnDetail(c, kind, v, W, H, pad, ss, tier){
  const fr=(typeof EVO_FRAME!=='undefined')?EVO_FRAME[kind]:null; if(!fr) return;
  const t=_hcv(c.width,c.height), g=t.getContext('2d');
  g.save(); g.scale(ss||1,ss||1); g.translate(pad||0,pad||0); g.lineCap='round'; g.lineJoin='round';
  const line=(p,w,col)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(p[0][0],p[0][1]); for(let i=1;i<p.length;i++) g.lineTo(p[i][0],p[i][1]); g.stroke(); };
  const dot=(x,y,r,col)=>{ g.fillStyle=col; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill(); };
  const glint=(x,y,r,col)=>{ g.fillStyle=col||'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(x,y-r); g.quadraticCurveTo(x,y,x+r,y); g.quadraticCurveTo(x,y,x,y+r); g.quadraticCurveTo(x,y,x-r,y); g.quadraticCurveTo(x,y,x,y-r); g.fill(); };
  const arc=(x,y,r,a0,a1,w,col)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.arc(x,y,r,a0,a1); g.stroke(); };
  const T=fr.kind, x0=fr.x0, x1=fr.x1, yc=fr.yc, h=fr.h, gx=fr.gx, L=x1-x0;
  const STAR_D='rgba(14,20,34,.55)', STAR_L='rgba(255,255,255,.58)', STAR_LL='rgba(255,255,255,.88)', STAR_D2='rgba(255,255,255,.30)';
  if(T==='blade'){
    line([[x0+L*0.10,yc+0.15],[x1-L*0.16,yc+0.15]], Math.max(0.5,h*0.12), STAR_D);
    line([[x0+L*0.10,yc-0.30],[x1-L*0.16,yc-0.30]], Math.max(0.35,h*0.065), STAR_L);
    line([[x0+L*0.20,yc-h*0.58],[x0+L*0.84,yc-h*0.58]], Math.max(0.45,h*0.10), STAR_L);
    line([[x0+L*0.16,yc+h*0.60],[x0+L*0.86,yc+h*0.60]], Math.max(0.5,h*0.12), 'rgba(6,10,22,.45)');
    if(L>16){ for(let i=0;i<3;i++){ const x=x0+L*(0.34+i*0.14); line([[x-0.4,yc-h*0.22],[x+h*0.12,yc+h*0.22]], Math.max(0.4,h*0.085), (i%2?'rgba(190,170,255,.7)':'rgba(170,225,255,.7)')); } }
    glint(x1-L*0.05, yc, Math.max(1.2,h*0.30));
    dot(gx+1.5, yc-h*0.22, Math.max(0.55,h*0.09), STAR_LL); dot(gx+1.5, yc+h*0.22, Math.max(0.55,h*0.09), STAR_LL);
  } else if(T==='axe'){
    line([[x1-3.2,yc-h*0.52],[x1-1.0,yc-h*0.2],[x1-1.0,yc+h*0.2],[x1-3.2,yc+h*0.52]], 0.7, STAR_L);
    line([[x0+4.4,yc-h*0.40],[x0+2.8,yc],[x0+4.4,yc+h*0.40]], 0.85, STAR_D);
    line([[x0+5.2,yc-h*0.36],[x0+3.7,yc],[x0+5.2,yc+h*0.36]], 0.4, STAR_D2);
    dot(x0+1.6,yc-h*0.30,0.85,STAR_LL); dot(x0+1.6,yc,0.85,STAR_LL); dot(x0+1.6,yc+h*0.30,0.85,STAR_LL);
    line([[8,yc-0.7],[x0-2.5,yc-0.7]], 0.4, 'rgba(255,230,180,.35)');
    glint(x0+9, yc-h*0.42, 1.3);
  } else if(T==='mace'){
    const cx=36, cy=yc;
    arc(cx,cy,h*0.60,-2.55,-1.35,1.2,STAR_L);
    for(let i=0;i<6;i++){ const a=i*Math.PI/3+0.3; dot(cx+Math.cos(a)*h*0.46, cy+Math.sin(a)*h*0.46, 0.85, STAR_LL); }
    line([[cx,cy-h*0.72],[cx,cy+h*0.72]], 0.8, 'rgba(10,14,28,.42)');
    line([[8,yc-0.7],[26,yc-0.7]], 0.4, 'rgba(255,230,180,.35)');
    glint(cx-h*0.34, cy-h*0.42, 1.5);
  } else if(T==='staff'){
    line([[8,14.6],[48,14.6]], 0.4, 'rgba(255,225,170,.38)');
    line([[10,15.6],[46,15.6]], 0.5, 'rgba(20,10,4,.35)');
    dot(18,15.3,0.55,'rgba(20,10,4,.45)'); dot(33,14.5,0.55,'rgba(20,10,4,.45)');
    line([[24,11.6],[24,18.4]], 0.55, STAR_LL); line([[44,11.6],[44,18.4]], 0.55, STAR_LL);
    try{ const rg=g.createRadialGradient(64,15,0.4,64,15,6.2); rg.addColorStop(0,'rgba(255,255,255,.6)'); rg.addColorStop(0.5,'rgba(220,200,255,.22)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.beginPath(); g.arc(64,15,6.2,0,6.2832); g.fill(); }catch(e){}
    for(let i=0;i<3;i++){ const a=i*Math.PI/3+0.5; line([[64-Math.cos(a)*5.2,15-Math.sin(a)*5.2],[64+Math.cos(a)*5.2,15+Math.sin(a)*5.2]], 0.4, 'rgba(255,255,255,.34)'); }
    dot(61.8,12.6,1.35,'rgba(255,255,255,.92)'); dot(66.2,17.6,0.6,'rgba(255,255,255,.6)');
  } else if(T==='bow'){
    line([[22.6,5.2],[23.4,33],[22.6,60.8]], 0.38, 'rgba(232,240,255,.68)');
    line([[24.5,9],[33,17],[35.5,33],[33,49],[24.5,57]], 0.5, 'rgba(255,225,170,.30)');
    for(let i=0;i<5;i++){ const y=yc-5.5+i*2.6; line([[29.5,y-0.6],[36.5,y+0.7]], 0.7, 'rgba(20,14,10,.48)'); }
    glint(22,4.2,1.5); glint(22,61.8,1.5);
    glint(46.4,33,1.2,'rgba(255,255,255,.75)');
  } else if(T==='shield'){
    const cx=17, cy=15.6;
    g.fillStyle='rgba(255,220,120,.85)'; g.beginPath(); g.moveTo(cx,cy-3.4); g.lineTo(cx+3.2,cy); g.lineTo(cx,cy+3.4); g.lineTo(cx-3.2,cy); g.closePath(); g.fill();
    g.fillStyle='rgba(255,250,220,.92)'; g.beginPath(); g.moveTo(cx,cy-1.7); g.lineTo(cx+1.6,cy); g.lineTo(cx,cy+1.7); g.lineTo(cx-1.6,cy); g.closePath(); g.fill();
    dot(cx,cy,0.7,'rgba(60,30,10,.75)');
    line([[cx-2.2,cy-7],[cx+2.2,cy-7]],0.7,'rgba(255,230,150,.8)'); line([[cx-2.2,cy+7],[cx+2.2,cy+7]],0.7,'rgba(255,230,150,.8)');
    for(let i=0;i<8;i++){ const a=i*Math.PI/4+0.39; dot(cx+Math.cos(a)*11.4, cy+Math.sin(a)*11.4, 0.85, 'rgba(255,240,190,.78)'); }
    arc(cx,cy,12.8,-2.75,-1.55,0.85,STAR_L);
    arc(cx,cy,12.8,0.35,1.55,0.7,'rgba(6,10,22,.4)');
  } else if(T==='tome'){
    const PT=(u,v)=>[4.2+11.2*u+7.2*v, 21.4+4.2*u-15*v];
    for(let i=1;i<=2;i++){ const k=i*0.72; line([[15.4+k,25.6+k*0.54],[22.6+k,10.6+k*0.54]], 0.36, 'rgba(255,250,230,.5)'); }
    line([[PT(1,0.05)[0]+0.5,PT(1,0.05)[1]+0.25],[PT(1,0.95)[0]+0.5,PT(1,0.95)[1]+0.25]], 0.4, 'rgba(255,255,255,.48)');
    [[0,0],[1,0],[0,1],[1,1]].forEach(q=>{ const p=PT(q[0],q[1]); dot(p[0],p[1],0.95,'rgba(255,238,180,.88)'); });
    line([PT(0,0.30),PT(0,0.70)], 0.5, 'rgba(255,238,180,.55)');
    { const c0=PT(0.5,0.5); glint(c0[0],c0[1],2.2); }
  } else if(T==='orb'){
    const cx=13, cy=13;
    try{ const rg=g.createRadialGradient(12.4,12.6,0.3,12.4,12.6,5.2); rg.addColorStop(0,'rgba(255,255,255,.62)'); rg.addColorStop(0.55,'rgba(230,215,255,.20)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.beginPath(); g.arc(12.4,12.6,5.2,0,6.2832); g.fill(); }catch(e){}
    line([[6.4,cy],[19.6,cy]], 0.4, 'rgba(255,255,255,.32)'); line([[cx,6.6],[cx,19.4]], 0.4, 'rgba(255,255,255,.30)');
    line([[8,8.2],[18,17.8]], 0.35, 'rgba(255,255,255,.24)'); line([[18,8.2],[8,17.8]], 0.35, 'rgba(255,255,255,.24)');
    dot(10.2,10.0,1.6,'rgba(255,255,255,.92)'); dot(11.8,8.6,0.7,'rgba(255,255,255,.7)');
    arc(cx,cy,8.4,-2.7,-1.55,0.75,'rgba(255,255,255,.55)');
  } else if(T==='quiver'){
    line([[11.4,13.6],[10.6,29]], 0.55, 'rgba(255,230,190,.30)'); line([[17.6,13.6],[17,29]], 0.55, 'rgba(10,8,4,.38)');
    dot(8,12.6,0.72,'rgba(255,244,200,.85)'); dot(18,12.6,0.72,'rgba(255,244,200,.85)');
    dot(8.4,22,0.62,'rgba(255,244,200,.8)'); dot(17.6,22,0.62,'rgba(255,244,200,.8)');
    line([[10,8.4],[12,5.4]],0.4,'rgba(255,255,255,.42)'); line([[14,8.4],[16,5.4]],0.4,'rgba(255,255,255,.42)');
    glint(13,1.6,1.25); glint(6.4,1.4,1.05); glint(19.6,1.4,1.05);
  } else if(T==='dagger'){
    line([[14,9],[32.5,9]], 0.5, STAR_D); line([[14.5,8.5],[31.5,8.5]], 0.35, STAR_L);
    line([[15.5,7.7],[30.5,7.7]], 0.34, STAR_L); line([[15,10.3],[31,10.3]], 0.4, 'rgba(6,10,22,.45)');
    dot(11.2,9,0.8,'rgba(255,244,200,.88)'); glint(34.6,9,1.05);
    line([[21.4,8.2],[22.4,9.8]], 0.4, 'rgba(190,220,255,.7)');
  }
  g.restore();
  const cg=c.getContext('2d'); cg.save(); cg.globalCompositeOperation='source-atop'; cg.drawImage(t,0,0); cg.restore();
}
/* 방어구·장신구 슬롯 아이콘 디테일 (48 단위 좌표계, 실루엣 안쪽만) */
function _hSlotDetail(c, key, v, ss){
  const t=_hcv(c.width,c.height), g=t.getContext('2d');
  g.save(); g.scale(ss||1,ss||1); g.lineCap='round'; g.lineJoin='round';
  const line=(p,w,col)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(p[0][0],p[0][1]); for(let i=1;i<p.length;i++) g.lineTo(p[i][0],p[i][1]); g.stroke(); };
  const dot=(x,y,r,col)=>{ g.fillStyle=col; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill(); };
  const glint=(x,y,r,col)=>{ g.fillStyle=col||'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(x,y-r); g.quadraticCurveTo(x,y,x+r,y); g.quadraticCurveTo(x,y,x,y+r); g.quadraticCurveTo(x,y,x-r,y); g.quadraticCurveTo(x,y,x,y-r); g.fill(); };
  const arc=(x,y,r,a0,a1,w,col)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.arc(x,y,r,a0,a1); g.stroke(); };
  const LV='rgba(255,255,255,.52)', LD='rgba(10,14,28,.42)', GD='rgba(255,240,190,.82)', GD2='rgba(255,244,200,.9)';
  if(key==='helm'){
    arc(24,13,8.4,-2.45,-0.85,1.1,LV);
    line([[17,23.4],[31,23.4]],0.75,'rgba(190,235,255,.42)');
    line([[23.4,10],[23.4,24]],0.6,LD);
    dot(15,30,1.05,GD); dot(33,30,1.05,GD); dot(13,12,0.85,GD); dot(35,12,0.85,GD);
    glint(24,15,1.8);
  } else if(key==='chest'){
    line([[24,12],[24,42]],0.7,LD); line([[23.2,12],[23.2,42]],0.42,'rgba(255,255,255,.28)');
    line([[14,30],[34,30]],0.65,LD); line([[14,34],[34,34]],0.6,LD); line([[14,29.2],[34,29.2]],0.35,'rgba(255,255,255,.26)');
    line([[17,13],[24,16],[31,13]],0.55,LD);
    dot(13,13,1.05,GD); dot(35,13,1.05,GD); dot(13,37,1.0,GD); dot(35,37,1.0,GD); dot(17,20,0.8,GD); dot(31,20,0.8,GD);
    glint(24,23,2.3); arc(24,23,4.6,-2.6,-1.2,0.8,GD);
  } else if(key==='pants'){
    line([[24,12],[24,20]],0.65,LD); line([[14,16],[21,16]],0.5,LD); line([[27,16],[34,16]],0.5,LD);
    line([[15.6,30],[16.6,40]],0.5,'rgba(255,255,255,.34)'); line([[30,30],[31,40]],0.5,'rgba(255,255,255,.28)');
    dot(18,26,1.15,GD); dot(30,26,1.15,GD); glint(24,8.4,1.5);
    line([[12,36],[21,36]],0.5,'rgba(255,255,255,.3)'); line([[27,36],[34,36]],0.5,'rgba(255,255,255,.3)');
  } else if(key==='boots'){
    line([[12,18],[22,18]],0.65,LD); line([[28,18],[38,18]],0.65,LD);
    line([[13,8.2],[21,8.2]],0.55,'rgba(255,255,255,.42)'); line([[29,8.2],[37,8.2]],0.55,'rgba(255,255,255,.42)');
    dot(16.5,14.5,1.05,GD2); dot(32.5,14.5,1.05,GD2);
    line([[10,36.4],[19,34.2]],0.55,'rgba(255,255,255,.32)'); line([[29,34.2],[39,36.4]],0.55,'rgba(255,255,255,.32)');
    line([[14,22],[14,32]],0.45,'rgba(255,255,255,.24)'); line([[30,22],[30,32]],0.45,'rgba(255,255,255,.24)');
  } else if(key==='amulet'){
    [[14,8],[19,14.4],[24,20],[29,14.4],[34,8]].forEach(q=>{ dot(q[0],q[1],0.85,'rgba(255,250,220,.72)'); });
    dot(24,20.4,0.9,'rgba(255,250,220,.85)'); glint(24,26.5,2.4);
    line([[20,26],[24,32],[28,26]],0.55,'rgba(255,255,255,.42)');
  } else if(key==='ring'){
    arc(24,27,10,-2.65,-1.30,1.1,LV); arc(24,27,8.2,0.45,2.15,0.9,'rgba(6,10,22,.42)');
    glint(24,15.4,2.2); dot(19.4,15.4,1.0,GD); dot(28.6,15.4,1.0,GD);
    dot(18.6,17.6,0.7,'rgba(255,255,255,.7)'); dot(29.4,17.6,0.7,'rgba(255,255,255,.6)');
  }
  g.restore();
  const cg=c.getContext('2d'); cg.save(); cg.globalCompositeOperation='source-atop'; cg.drawImage(t,0,0); cg.restore();
}
/* 무기·보조무기 2× 고해상도 스프라이트(파츠 재렌더 + 진화 + 디테일 + 광택) — 아이콘·페이퍼돌·대장간·인게임 공용 */
const _hHiCache={};
function _hWpnHi(pfx, kind, tier, evo, v){
  v=_hVNorm(v); tier=tier|0; evo=evo|0;
  const key=pfx+'_'+kind+'|'+tier+'|'+evo+'|'+v;
  if(_hHiCache[key]) return _hHiCache[key];
  const sa=(typeof evoStyleAcc==='function')?evoStyleAcc(evo):null;
  let base=null, parts=null, W=0, H=0, grip=null, reach=0, orb=null;
  try{
    if(pfx==='o'&&kind==='tome'){
      base=_hTomeRes(sa?sa.style:0, v);
      parts=base.parts; W=base.W; H=base.H; grip=base.grip; reach=base.reach; orb=base.orb;
    } else {
      base=(pfx==='w')?_hW(kind,v):_hO(kind,v);
      if(!base) return null;
      parts=base.parts;
      if(sa) parts=parts.concat(_hEvoParts(kind,sa.style,sa.acc,v)).concat(_hEvoTierParts(kind,tier,sa.acc,v));
      W=base.W; H=base.H; grip=base.grip; reach=base.reach; orb=base.orb;
    }
  }catch(e){ return null; }
  const pad=2;
  const c=_hRenderParts(parts,W,H,pad,2);
  if(tier>0&&tier<20&&typeof WTIER_RGB!=='undefined'){
    const g=c.getContext('2d'); g.save(); g.globalCompositeOperation='source-atop';
    g.globalAlpha=0.32; g.fillStyle='rgb('+WTIER_RGB[Math.min(20,tier)].join(',')+')'; g.fillRect(0,0,c.width,c.height); g.restore();
  }
  try{ _hWpnDetail(c, kind, v, W, H, pad, 2, tier); }catch(e){}
  _hIconPolish(c, iconVariantHash(kind+'#'+v+(tier?('@'+tier+'e'+evo):'')));
  const res={c:c, bb:_hAlphaBB(c), k:2, W:W, H:H, grip:grip, reach:reach, orb:orb};
  _hHiCache[key]=res; return res;
}
function _hIconCanvas(key){
  if(HDICON[key]) return HDICON[key];
  const M=HMAT, O=1.8, S=48;
  // 키 문법: base[#variant][@tier e evo]  (예: helm#2 · w_sword#3@5e12 · o_shield#1)
  const at=key.indexOf('@');
  const noAt=at>0?key.slice(0,at):key;
  const hh=noAt.indexOf('#');
  const base=hh>0?noAt.slice(0,hh):noAt;
  let v=0; if(hh>0){ v=parseInt(noAt.slice(hh+1),10); if(!(v>=0&&v<ICON_VARIANTS)) v=0; }
  const vsuf=v?('#'+v):'';
  if(base==='main') return _hIconCanvas('w_sword'+vsuf);
  if(base==='offhand') return _hIconCanvas('o_shield'+vsuf);
  const isSlot=(base==='helm'||base==='chest'||base==='pants'||base==='boots'||base==='amulet'||base==='ring');
  if(isSlot){
    // 48 단위 벡터 → 2× 슈퍼샘플(96×96) → 디테일 + 금속 광택
    const pts=_hSlotIconParts(base, v, O);
    const c=_hRenderParts(pts,S,S,0,HICON_SS);
    try{ _hSlotDetail(c, base, v, HICON_SS); }catch(e){}
    _hIconPolish(c, iconVariantHash(base+'#'+v));
    const out=_hcv(HICON_S,HICON_S), g=out.getContext('2d');
    g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
    g.drawImage(c,Math.round((HICON_S-c.width)/2),Math.round((HICON_S-c.height)/2));
    HDICON[key]=out; return out;
  }
  if(base.slice(0,2)==='w_'||base.slice(0,2)==='o_'){
    // 키에 '#변형'·'@티어e진화코드'가 붙으면 그 외형(실루엣 변형·진화·티어 색조 포함)을 2× 로 렌더해 96×96 아이콘으로
    const pfx=base.slice(0,1), kd=base.slice(2);
    let tier=0, evo=0;
    if(at>0){ const m=/^(\d+)e(\d+)$/.exec(key.slice(at+1)); if(m){ tier=+m[1]; evo=+m[2]; } }
    const hi=_hWpnHi(pfx, kd, tier, evo, v); if(!hi) return null;
    const c=_hRotCanvas(hi.c, hi.bb, HICON_S); HDICON[key]=c; return c;
  }
  return null;
}
/* 무기/보조무기 캔버스 → S×S 아이콘 (45° 회전 · 캔버스에 꽉 차게) */
function _hRotCanvas(src, bb, S){
  S=S||HICON_S;
  const c=_hcv(S,S), g=c.getContext('2d');
  const cx=(bb.x0+bb.x1+1)/2, cy=(bb.y0+bb.y1+1)/2;
  const bw=bb.x1-bb.x0+1, bh=bb.y1-bb.y0+1;
  const diag=(bw+bh)/Math.SQRT2;
  const mg=S/6;                       // 여백 (96 → 16px, 48 → 8px)
  const sc=(S-mg*2)/diag;
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.save(); g.translate(S/2,S/2); g.rotate(-Math.PI/4); g.scale(sc,sc); g.translate(-cx,-cy);
  g.drawImage(src,0,0);
  g.restore();
  return c;
}
/* 무기/보조무기 아트 → 96×96 아이콘 (45° 회전 · 캔버스에 꽉 차게) */
function _hRotIcon(r){ return _hRotCanvas(r.spr.c, r.spr.bb); }

/* ============================================================================
   게임 연결 — 캐릭터/무기/아이콘 설치 + 그리기 헬퍼
   ============================================================================ */
const HCH_ART_H=18;        // 캐릭터 아트 해상도 = 인게임 표시 픽셀 높이(네이티브 픽셀아트)
const HCH_DISP_H=18;       // 인게임 표시 높이(게임 픽셀) — 7.2등신(사람 비율) 캐릭터, 기존 28px의 약 0.64배
const HW_SC=0.25;          // 주무기 표시 배율(2배 아트 기준 → 기존 대비 0.50배)
const HW_SC_OFF=0.20;      // 보조무기 표시 배율(몸을 가리지 않게 조금 작게)
const HCH_SS=3;            // 인게임 캐릭터 슈퍼샘플링 배율(내부 3× 아트 → 고품질 축소 렌더)
function hartScale(disp){ return disp/HCH_ART_H; }
function hartDraw(ctx,cls,frame,x,footY,face,disp,alpha,white){
  // 🎨 3직업 컨셉 일러스트(HA3) 우선 — 로딩 전/실패 시 아래 HD 도트 스프라이트로 자동 폴백
  if(typeof ha3Ready==='function'&&ha3Ready(cls)){
    ha3Draw(ctx,cls,x,footY,face,disp,alpha,white);
    const mm=ha3Meta(cls);
    return {artH:disp, w:disp*mm.aspect, h:disp, fy:disp, ha3:true};
  }
  // 표시 크기(disp)는 그대로 두고 내부 스프라이트만 3× 슈퍼샘플(예: 18px → 54px 아트) 후 부드럽게 축소
  const artH=Math.max(24,Math.min(420,Math.round(disp*HCH_SS)));
  const d=hartChar(cls,frame,artH,false); if(!d) return;
  const k=disp/d.artH, w=d.w*k, h=d.h*k;
  const top=footY-d.fy*k;
  const sm=ctx.imageSmoothingEnabled, sq=ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality='high';
  ctx.globalAlpha=alpha==null?1:alpha;
  const src=white?(face<0?d.wml:d.wm):(face<0?d.l:d.c);
  ctx.drawImage(src, Math.round((x-w/2)*100)/100, Math.round(top*100)/100, w, h);
  ctx.globalAlpha=1;
  ctx.imageSmoothingEnabled=sm; ctx.imageSmoothingQuality=sq;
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
  // 🎨 일러스트(HA3)는 무기·방패까지 그림에 포함 → 별도 무기 스프라이트 합성 생략
  if(typeof ha3Ready==='function'&&ha3Ready(cls)){ g.restore(); return {sc:1,ws:0,hm:[0,0],ho:[0,0],ha3:true}; }
  // 손 위치
  const cd=hartChar(cls,0,HCH_ART_H), a=hartAnchors(cd);
  const hmP=[a.main[0]*sc,a.main[1]*sc];
  const hoP=[a.off[0]*sc,a.off[1]*sc];
  // 보조무기 (2× 고해상도 판본으로 선명하게 합성)
  if(!opt.hideOff){
    const os=SPR['o_'+oks]||SPR.o_shield, om=WMETA['o_'+oks]||WMETA.o_shield;
    const oitem0=(p&&p.equipped&&p.equipped.offhand)||null;
    const ov=(oitem0&&typeof itemVariantOf==='function')?itemVariantOf(oitem0, oks):0;
    const ors=(ov&&typeof _hO==='function')?_hO(oks, ov):null;
    const ot=(oitem0&&typeof enhOf==='function')?Math.min(20,Math.floor(enhOf(oitem0)/5)):0;
    const oev=(oitem0&&typeof evoCodeOf==='function')?evoCodeOf(oitem0,ot):0;
    const ohi=(typeof _hWpnHi==='function')?_hWpnHi('o',oks,ot,oev,ov):null;
    if(os||ors||ohi){
      const osp=ohi?null:(ors?ors.spr:os);
      const uw=ohi?(ohi.c.width/ohi.k):(osp?osp.w:0), uh=ohi?(ohi.c.height/ohi.k):(osp?osp.h:0);
      const ow=uw*ws, oh=uh*ws;
      const ox=x+hoP[0], oy=GY+bob+hoP[1];
      const osrc=ohi?ohi.c:((oitem0&&typeof tierOffhandSpr==='function')?tierOffhandSpr(oks,ot,oev,ov)||osp.c:osp.c);
      const sm0=g.imageSmoothingEnabled, sq0=g.imageSmoothingQuality; g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
      if(opt.offAng!=null){ g.save(); g.translate(ox,oy); g.rotate(opt.offAng); g.drawImage(osrc,-ow/2,-oh/2,ow,oh); g.restore(); }
      else g.drawImage(osrc,ox-ow/2,oy-oh/2,ow,oh);
      g.imageSmoothingEnabled=sm0; g.imageSmoothingQuality=sq0;
    }
  }
  // 주무기 (2× 고해상도 판본 + 변형·진화·+5강 티어)
  const wsp0=SPR['w_'+wkind]||SPR.w_sword, wm0=WMETA['w_'+wkind]||WMETA.w_sword;
  const witem0=(p&&p.equipped&&p.equipped.main)||null;
  const wv=(witem0&&typeof itemVariantOf==='function')?itemVariantOf(witem0, wkind):0;
  const wrs=(wv&&typeof _hW==='function')?_hW(wkind, wv):null;
  const wsp=wrs?wrs.spr:wsp0, wm=wrs?{grip:wrs.grip,reach:wrs.reach,orb:wrs.orb}:wm0;
  if(wsp){
    const ang=opt.wAng!=null?opt.wAng:-0.5+Math.sin(G.time*3)*0.04;
    const gx=x+hmP[0]+(opt.wx||0), gy=GY+bob+hmP[1]+(opt.wy||0);
    const whi=(witem0&&typeof _hWpnHi==='function')?_hWpnHi('w',wkind,tier,evoCodeOf(witem0,tier),wv):null;
    const wsrc=whi?whi.c:((witem0&&typeof tierWeaponSpr==='function')?tierWeaponSpr(wkind,tier,evoCodeOf(witem0,tier),wv)||wsp.c:wsp.c);
    const uw=whi?(whi.c.width/whi.k):wsp.w, uh=whi?(whi.c.height/whi.k):wsp.h;
    const sm0=g.imageSmoothingEnabled, sq0=g.imageSmoothingQuality; g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
    g.save(); g.translate(gx,gy); g.rotate(ang);
    g.drawImage(wsrc,-wm.grip[0]*ws,-wm.grip[1]*ws,uw*ws,uh*ws);
    if(wkind==='staff'){
      const oc=rar===3?'#ff9636':rar===2?'#ffd84a':rar===1?'#6fa8ff':(cls==='mage'?'#b487e8':'#9fd0ff');
      const ox=(wm.orb[0]-wm.grip[0])*ws, oy=(wm.orb[1]-wm.grip[1])*ws;
      if(opt.orbGlow){ g.fillStyle=opt.orbGlow; g.beginPath(); g.arc(ox,oy,5,0,6.2832); g.fill(); }
      g.fillStyle=oc; g.beginPath(); g.arc(ox,oy,2.4,0,6.2832); g.fill();
      g.fillStyle='#ffffff'; g.beginPath(); g.arc(ox-0.8,oy-0.9,1,0,6.2832); g.fill();
    }
    if(tier>0) weaponTierFx(g, 0,0, 0, wm.reach*ws, tier, G.time);
    g.restore();
    g.imageSmoothingEnabled=sm0; g.imageSmoothingQuality=sq0;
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

/* 인게임 손에 드는 무기 = 2× 고해상도 판본을 표시 크기(1/4)로 미리 축소 → 작은 크기에서도 선명 */
const _hSmall={};
function hartSmall(prefix,kind,tier,evo,v){
  v=_hVNorm(v);
  const key=prefix+'_'+kind+'|'+(tier||0)+'|'+(evo||0)+'|'+v;
  if(_hSmall[key]) return _hSmall[key];
  const hi=(typeof _hWpnHi==='function')?_hWpnHi(prefix,kind,tier||0,evo||0,v):null;
  const sp=SPR[prefix+'_'+kind]; if(!sp) return null;
  if(hi){
    const w=Math.max(3,Math.round((hi.c.width/hi.k)*HW_SC)), h=Math.max(3,Math.round((hi.c.height/hi.k)*HW_SC));
    const c=_hcv(w,h), g=c.getContext('2d');
    g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
    g.drawImage(hi.c,0,0,w,h);
    const out={c:c,w:w,h:h};
    _hSmall[key]=out; return out;
  }
  const full=(prefix==='w')?tierWeaponSpr(kind,tier||0,evo||0,v):tierOffhandSpr(kind,tier||0,evo||0,v);
  const base=(typeof _hW==='function')?((prefix==='w')?_hW(kind,v):_hO(kind,v)):null;
  if(!full) return null;
  const bw=(base&&base.spr)?base.spr.w:sp.w, bh=(base&&base.spr)?base.spr.h:sp.h;
  const w=Math.max(3,Math.round(bw*HW_SC)), h=Math.max(3,Math.round(bh*HW_SC));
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
function _hEvoParts(kind, style, acc, v){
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
function _hEvoTierParts(kind, tier, acc, v){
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
function _hWVar(kind, style, acc, tier, v){
  v=_hVNorm(v);
  const key=kind+'|'+style+'|'+acc+'|'+(tier||0)+'|'+v;
  if(_hWVarCache[key]) return _hWVarCache[key];
  const r=_hW(kind, v); if(!r){ return null; }
  const extra=_hEvoParts(kind, style, acc, v).concat(_hEvoTierParts(kind, tier||0, acc, v));
  if(!extra.length){ _hWVarCache[key]=r; return r; }
  const c=_hRenderParts(r.parts.concat(extra), r.W, r.H, 2);
  const sp=_hMakeSpr(c);
  const res={spr:sp,parts:r.parts,W:r.W,H:r.H,grip:r.grip,reach:r.reach,orb:r.orb,art:r.art};
  _hWVarCache[key]=res; return res;
}
const _hOVarCache={};
function _hOVar(kind, style, acc, tier, v){
  v=_hVNorm(v);
  if(kind==='tome') return _hTomeRes(style, v);
  const key=kind+'|'+style+'|'+acc+'|'+(tier||0)+'|'+v;
  if(_hOVarCache[key]) return _hOVarCache[key];
  const r=_hO(kind, v); if(!r){ return null; }
  const extra=_hEvoParts(kind, style, acc, v).concat(_hEvoTierParts(kind, tier||0, acc, v));
  if(!extra.length){ _hOVarCache[key]=r; return r; }
  const c=_hRenderParts(r.parts.concat(extra), r.W, r.H, 2);
  const sp=_hMakeSpr(c);
  const res={spr:sp,parts:r.parts,W:r.W,H:r.H,grip:r.grip,reach:r.reach,orb:r.orb,art:r.art};
  _hOVarCache[key]=res; return res;
}
/* 진화 코드가 있으면 변형 스프라이트, 없으면 기본 스프라이트 */
function evoWeaponRes(prefix, kind, evoCode, tier, v){
  const sa=evoStyleAcc(evoCode);
  if(!sa) return (prefix==='w')?_hW(kind, v):_hO(kind, v);
  return (prefix==='w')?_hWVar(kind, sa.style, sa.acc, tier, v):_hOVar(kind, sa.style, sa.acc, tier, v);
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
function _hTomeRes(theme, v){
  theme=(((theme|0)%6)+6)%6;
  v=_hVNorm(v);
  const _tk=theme+(v?'#'+v:'');
  if(_hTomeCache[_tk]) return _hTomeCache[_tk];
  const T=TOME_THEMES[theme];
  const M=HMAT;
  const W=30, H=30;
  const pts=[];
  const poly=(p,c,ol)=>pts.push({k:'poly',p:p,c:c,ol:ol==null?1.0:ol});
  const limb=(p,w,c,ol)=>pts.push({k:'limb',p:p,w:w,c:c,ol:ol==null?0.6:ol});
  const circ=(x,y,r,c,ol)=>pts.push({k:'circ',x:x,y:y,r:r,c:c,ol:ol==null?0.6:ol});
  if(v>0){
    // 마법서 외형 변형 4종 (테마 색은 evo 스타일 그대로 유지)
    if(v===1){        // 펼친 마법서 — 양쪽 페이지가 펼쳐진 책
      poly([[2,10],[24,8],[27,24],[5,26]],T.dark,1.1);
      poly([[3,8],[13,9.6],[14,24],[4,23]],'#efe4c8',1.1);
      poly([[13,9.6],[25,7],[27,21.6],[14,24]],'#e2d4b0',1.1);
      for(let i=0;i<4;i++){ limb([[5.6,11.4+i*2.6],[11.6,12.2+i*2.6]],0.7,'#b3a488',0); limb([[15.6,11.8+i*2.4],[23.4,9.6+i*2.2]],0.7,'#a8946e',0); }
      circ(8.6,17.6,1.6,T.gem,0.5); circ(19.6,16,1.6,T.gem,0.5);
      limb([[13,9.6],[14,24]],1.4,T.trim,0.6);
      poly([[17,24],[19,24],[19.6,29],[18,27.6],[16.6,29]],T.ribbon,0.6);
      circ(13.4,10,1.2,T.trimL,0);
    } else if(v===2){ // 두루마리 — 위아래 나무 막대가 달린 양피지
      limb([[3,5],[27,5]],3,M.wood); limb([[3,4],[27,4]],1,M.woodL,0);
      limb([[4,25],[28,25]],3,M.wood); limb([[4,24],[28,24]],1,M.woodL,0);
      circ(2.4,5,2,T.trim,0.8); circ(27.6,5,2,T.trim,0.8); circ(3.4,25,2,T.trim,0.8); circ(28.6,25,2,T.trim,0.8);
      poly([[5,6],[25,6],[26,24],[6,24]],'#efe4c8',1.2);
      poly([[7,8],[23,8],[23.6,22],[7.4,22]],'#e2d4b0',0);
      for(let i=0;i<5;i++) limb([[9,10+i*2.6],[21,10+i*2.6]],0.7,'#a8946e',0);
      circ(15,15,3.2,T.gem,0.7); circ(15,15,1.4,T.gemL,0);
      poly([[18.6,20.4],[22,20.8],[21.6,24.6]],T.ribbon,0.5);
      poly([[5,6],[7,8],[5.6,10]],'#d8c9a6',0); poly([[25,6],[23.6,8],[25.4,10]],'#d8c9a6',0);
    } else if(v===3){ // 강철 마법서 — 모서리 철판과 잠금쇠가 달린 두꺼운 책
      poly([[3,3],[23,2],[25,27],[5,28]],M.steelD2,1.1);
      poly([[4.6,4.6],[21.6,3.8],[23,25.6],[6,26.4]],T.cover,1.0);
      poly([[4.6,4.6],[10,4.4],[4.8,10]],M.steel,0.8); poly([[21.6,3.8],[16.4,4],[21.4,9.2]],M.steel,0.8);
      poly([[6,26.4],[11,26.2],[6.4,20.6]],M.steel,0.8); poly([[23,25.6],[18,25.8],[22.6,20]],M.steel,0.8);
      poly([[13.4,9],[17.6,14.4],[13.4,20],[9.2,14.4]],T.trim,0.8); poly([[13.4,11],[16,14.4],[13.4,18],[10.8,14.4]],T.gem,0); circ(13.4,14.4,1.1,T.gemL,0);
      limb([[22.4,9],[26,9]],2,M.gold,0.8); limb([[22.8,20],[26.4,20]],2,M.gold,0.8);
      circ(26.2,9,1.2,T.gemL,0.5); circ(26.4,20,1.2,T.gemL,0.5);
      limb([[8,6.6],[8,25]],1.2,M.dark,0);
      poly([[19.6,26.4],[21.4,26.4],[21.8,29.4],[20.4,28.2],[19.2,29.4]],T.ribbon,0.5);
    } else {          // 룬 석판 — 룬이 빛나는 돌 서판
      poly([[5,3],[23,2],[26,5],[25,26],[8,28],[4,24]],'#3a3f52',1.3);
      poly([[6.6,4.8],[21.8,3.8],[24,6],[23.2,24.6],[8.8,26.2],[5.8,23.4]],'#4c546c',0);
      poly([[8,6],[20.6,5.2],[22,7],[21.2,23.4],[9.8,24.6],[7.6,22.4]],'#5d6783',0);
      limb([[11,9],[11,15]],1.4,T.gemL,0); limb([[14.6,8.4],[18,11],[14.6,14],[18,16.6]],1.4,T.gem,0);
      limb([[11,18],[16,18]],1.4,T.gem,0); limb([[13.6,18],[13.6,22.4]],1.4,T.gemL,0); limb([[16.6,19.6],[19.6,18.4]],1.2,T.gem,0); limb([[16.6,19.6],[17.4,22]],1.2,T.gem,0);
      circ(15,12.4,1.4,T.gemL,0);
      poly([[22.6,3.2],[26,4.6],[24.4,7.2]],'#2c3040',0.6);
    }
    const _c=_hRenderParts(pts,W,H,2);
    const _spr=_hMakeSpr(_c);
    const _res={spr:_spr,parts:pts,W:W,H:H,grip:[W/2+2,H*0.5+2],reach:14,orb:null,art:2,theme:theme,variant:v};
    _hTomeCache[_tk]=_res; return _res;
  }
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

/* ================= HA3 3직업 컨셉 일러스트 (누끼 WebP 데이터 + 렌더러) ================= */
/* ==== HA3: 3직업 컨셉 일러스트 (work/pixel-diablo/art3 산출 · 데이터) ==== */
window.HA3_SRC={"warrior": "data:image/webp;base64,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", "archer": "data:image/webp;base64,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", "mage": "data:image/webp;base64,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"};
window.HA3_FACE={"warrior": "data:image/webp;base64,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", "archer": "data:image/webp;base64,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", "mage": "data:image/webp;base64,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"};
window.HA3_META={"warrior": {"aspect": 0.7111, "ax": 0.435}, "archer": {"aspect": 0.6743, "ax": 0.4472}, "mage": {"aspect": 0.6874, "ax": 0.4647}};

/* ============================================================================
   HA3 — 남전사 · 여궁수 · 여마법사 컨셉 일러스트 렌더러 (필드 · 페이퍼돌 · 로비 · 초상화)
   데이터(window.HA3_SRC / HA3_FACE / HA3_META)는 ha3_data.js 에서 로드된다.
   실패/로딩 전에는 기존 HD 도트 스프라이트(hartDraw)로 자동 폴백.
   ============================================================================ */
const HA3_IMG={}, HA3_FACEIMG={}, HA3_WHITE={};
const HA3_DISP=26;                     // 인게임 필드 캐릭터 표시 높이(게임 px · 기존 18px보다 읽기 좋게)
(function(){
  try{
    const src=(typeof window!=='undefined'&&window.HA3_SRC)||{};
    const fsrc=(typeof window!=='undefined'&&window.HA3_FACE)||{};
    ['warrior','archer','mage'].forEach(k=>{
      if(src[k]){ const im=new Image(); im.decoding='async'; im.src=src[k]; HA3_IMG[k]=im; }
      if(fsrc[k]){ const im=new Image(); im.decoding='async'; im.src=fsrc[k]; HA3_FACEIMG[k]=im; }
    });
  }catch(e){}
})();
function ha3Meta(cls){ return ((typeof window!=='undefined'&&window.HA3_META)&&window.HA3_META[cls])||{aspect:0.7,ax:0.45}; }
function ha3Ready(cls){ const im=HA3_IMG[cls]; return !!(im&&im.complete&&im.naturalWidth>0); }
function ha3FaceReady(cls){ const im=HA3_FACEIMG[cls]; return !!(im&&im.complete&&im.naturalWidth>0); }
function ha3White(cls){
  if(HA3_WHITE[cls]) return HA3_WHITE[cls];
  const im=HA3_IMG[cls]; if(!ha3Ready(cls)) return null;
  try{
    const w=Math.min(300, im.naturalWidth), h=Math.max(1,Math.round(w*im.naturalHeight/im.naturalWidth));
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    const g=c.getContext('2d'); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
    g.drawImage(im,0,0,w,h);
    g.globalCompositeOperation='source-in'; g.fillStyle='#fff'; g.fillRect(0,0,w,h);
    HA3_WHITE[cls]=c; return c;
  }catch(e){ return null; }
}
/* 캐릭터 일러스트 (x, footY 발밑 기준 · disp = 표시 높이(게임 px) · face<0 좌우 반전)
   opt: { tilt(기울기 rad) · scale(반동/펀치 스케일) · sx/sy(오프셋) } */
function ha3Draw(g,cls,x,footY,face,disp,alpha,white,opt){
  if(!ha3Ready(cls)) return false;
  const m=ha3Meta(cls), im=HA3_IMG[cls];
  const h=disp, w=h*m.aspect;
  const wc=white?ha3White(cls):null;
  const src=wc||im;
  g.save();
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  const pa=(g.globalAlpha==null?1:g.globalAlpha);
  g.globalAlpha=pa*((alpha==null)?1:alpha);
  g.translate(x+((opt&&opt.sx)||0), footY+((opt&&opt.sy)||0));
  if(opt&&opt.tilt) g.rotate(face<0?-opt.tilt:opt.tilt);
  if(opt&&opt.scale&&opt.scale!==1) g.scale(opt.scale,opt.scale);
  if(face<0) g.scale(-1,1);
  g.drawImage(src, -w*m.ax, -h, w, h);
  g.restore();
  return true;
}
/* 동료 초상화(왼쪽 위 HUD · 80×80 박스) — 얼굴 크롭을 꽉 차게 */
function ha3FaceDraw(g,cls,W,H){
  if(!ha3FaceReady(cls)) return false;
  const im=HA3_FACEIMG[cls];
  const s=Math.max(W/im.naturalWidth, H/im.naturalHeight);
  const w=im.naturalWidth*s, h=im.naturalHeight*s;
  g.save(); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.drawImage(im,(W-w)/2,(H-h)/2,w,h); g.restore();
  return true;
}

/* ================= p4b_render.js (강화 티어 스프라이트·오라 이펙트) ================= */
const _oTint={};
function tierOffhandSpr(kind,tier,evo,v){
  v=(typeof _hVNorm==='function')?_hVNorm(v):(v|0);
  const sp=SPR['o_'+kind]||SPR.o_shield; if(!sp) return null;
  const ev=evo|0;
  const er=(ev>0&&typeof evoWeaponRes==='function')?evoWeaponRes('o',kind,ev,tier||0,v):null;
  const base=(typeof _hO==='function')?_hO(kind,v):null;
  const src=(er&&er.spr)?er.spr:((base&&base.spr)?base.spr:sp);
  const tint=(tier>0)&&(tier<20);
  if(!ev&&!tint) return src.c;   // 0 기본 · 20 무지개는 원본 + FX
  const key=kind+'|'+tier+'|'+ev+'|'+v; if(_oTint[key]) return _oTint[key];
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
function tierWeaponSpr(kind,tier,evo,v){
  v=(typeof _hVNorm==='function')?_hVNorm(v):(v|0);
  const sp=SPR['w_'+kind]||SPR.w_sword; if(!sp) return null;
  const ev=evo|0;
  const er=(ev>0&&typeof evoWeaponRes==='function')?evoWeaponRes('w',kind,ev,tier||0,v):null;
  const base=(typeof _hW==='function')?_hW(kind,v):null;
  const src=(er&&er.spr)?er.spr:((base&&base.spr)?base.spr:sp);
  const tint=(tier>0)&&(tier<20);
  if(!ev&&!tint) return src.c;   // 0 기본 · 20 무지개는 원본 + FX
  const key=kind+'|'+tier+'|'+ev+'|'+v; if(_wTint[key]) return _wTint[key];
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
function equippedWeaponKind(p){
  const it=p.equipped.main;
  if(it) return {kind:weaponKindOf(it), rar:it.rar, has:true, enh:enhOf(it)};
  return {kind:defaultWeaponKind(p.cls), rar:-1, has:false, enh:0};
}
/* ================= p5_ui.js (drawPaperdoll — 7.2등신 HD 페이퍼돌) ================= */
/* ---------- 페이퍼돌 HD 피규어 (하데스 비율 7.2등신 · 256×384 초고해상도 아트 · 2× 디테일 패스) ---------- */
function pdAura(g,x,y,r,tier){
  const tw=0.5+0.5*Math.sin(G.time*7+x);
  const c=tier===0?'#cfe6ff':tier===1?'#3fe0c0':tier===2?'#b487e8':tier===3?'#ffd84a':tier===4?'#ff5a2a':'#fff6c8';
  const gr=g.createRadialGradient(x,y,2,x,y,r);
  gr.addColorStop(0,c); gr.addColorStop(0.5,c); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.globalAlpha=0.5+0.22*tw;
  g.fillStyle=gr; g.beginPath(); g.arc(x,y,r,0,6.2832); g.fill(); g.globalAlpha=1;
  g.fillStyle=tier>=4?'#ffd84a':'#ffffff';
  for(let i=0;i<3;i++){ const a=G.time*1.6+i*2.1, rr=r*0.55; g.fillRect(Math.round(x+Math.cos(a)*rr),Math.round(y+Math.sin(a)*rr),2,2); }
}
function pdEnhTier(enh){ if(enh<=0) return -1; if(enh>=100) return 5; if(enh>=80) return 4; if(enh>=60) return 3; if(enh>=40) return 2; if(enh>=20) return 1; return 0; }
const PD_ANG={sword:-78,greatsword:-72,axe:-66,mace:-64,spear:-74,staff:-96,bow:-90};
function drawPaperdoll(cv,p){
  const W=256,H=384; if(cv.width!==W) cv.width=W; if(cv.height!==H) cv.height=H;
  const g=cv.getContext('2d'); g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  g.clearRect(0,0,W,H);
  const cls=p.cls;
  const tint=cls==='mage'?'rgba(150,110,240,':cls==='archer'?'rgba(90,190,110,':'rgba(110,150,220,';
  const grd=g.createRadialGradient(128,200,6,128,200,160);
  grd.addColorStop(0,tint+'0.34)'); grd.addColorStop(.55,tint+'0.12)'); grd.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=grd; g.fillRect(0,0,W,H);
  for(let y=340;y<H;y++) for(let x=0;x<W;x++){
    const dx=(x+0.5-128)/88, dy=(y+0.5-372)/18.4, d=Math.sqrt(dx*dx+dy*dy);
    if(d>0.74&&d<1.05){ g.fillStyle='rgba(190,150,80,'+(d>0.88?0.14:0.34)+')'; g.fillRect(x,y,1,1); }
    else if(d>0.5&&d<0.56){ g.fillStyle='rgba(190,150,80,0.20)'; g.fillRect(x,y,1,1); }
  }
  const PD_H=268, GY=348, disp=268, k=disp/PD_H, ws=disp*0.0104;
  // 🎨 3직업 컨셉 일러스트(HA3) 페이퍼돌 — 가방·캐릭·동료·대장간·명예의 전당 공통
  if(typeof ha3Ready==='function'&&ha3Ready(cls)){
    const w0=equippedWeaponKind(p);
    const wTier0=Math.min(20,Math.floor((w0.enh||0)/5));
    const wT0=pdEnhTier(w0.enh||0);
    g.fillStyle='rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(128,GY+2,60,13,-0.12,0,6.2832); g.fill();
    const ax0=128+58, ay0=GY-disp*0.50;
    if(wT0>=0) pdAura(g,ax0,ay0,wT0>=4?44:36,wT0);
    else if(w0.rar===3) pdAura(g,ax0,ay0,32,3);
    const ob0=p.equipped&&p.equipped.offhand;
    if(ob0){ const ot0=pdEnhTier(enhOf(ob0)); if(ot0>=0) pdAura(g,128-52,GY-disp*0.46,ot0>=4?40:30,ot0); }
    ha3Draw(g,cls,128,GY,false,314,1,false,null);
    const bobA=Math.sin(G.time*2.2)*1.2;
    if(wTier0>0) weaponTierFx(g, ax0, ay0+bobA, -0.5, disp*0.42, wTier0, G.time);
    return;
  }
  const d=hartChar(cls,-1,PD_H,false);
  const an=hartAnchors(d);
  const hm=[128+an.main[0]*k, GY+an.main[1]*k];
  const ho=[128+an.off[0]*k-12, GY+an.off[1]*k];
  g.fillStyle='rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(120,GY+4,60,14,-0.16,0,6.2832); g.fill();
  const w=equippedWeaponKind(p);
  const wTier=Math.min(20,Math.floor((w.enh||0)/5));
  const wEvo=(p.equipped.main&&typeof evoCodeOf==='function')?evoCodeOf(p.equipped.main,wTier):0;
  const wT=pdEnhTier(w.enh||0);
  const ang=(PD_ANG[w.kind]!=null?PD_ANG[w.kind]:-78)*Math.PI/180;
  const ax=hm[0]+Math.cos(ang)*96, ay=hm[1]+Math.sin(ang)*96;
  if(wT>=0) pdAura(g,ax,ay,wT>=4?44:36,wT);
  else if(w.rar===3) pdAura(g,ax,ay,32,3);
  const oh=p.equipped.offhand;
  if(oh){ const ot=pdEnhTier(enhOf(oh)); if(ot>=0) pdAura(g,ho[0],ho[1]-12,ot>=4?40:30,ot); }
  // 아이템별 외형 변형(0~4) — 가방·장착·명예의 전당 어디서나 같은 아이템 = 같은 실루엣 (2× 고해상도 판본으로 합성)
  const wv=(p.equipped.main&&typeof itemVariantOf==='function')?itemVariantOf(p.equipped.main, w.kind):0;
  const sm0=g.imageSmoothingEnabled, sq0=g.imageSmoothingQuality; g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  if(w.kind==='bow'){
    const bres=(wv&&typeof _hW==='function')?_hW('bow', wv):null;
    const sp=bres?bres.spr:SPR.w_bow, m=bres?{grip:bres.grip,reach:bres.reach,orb:bres.orb}:WMETA.w_bow;
    const bhi=(typeof _hWpnHi==='function')?_hWpnHi('w','bow',wTier,wEvo,wv):null;
    const bsrc=bhi?bhi.c:(tierWeaponSpr('bow',wTier,wEvo,wv)||sp.c);
    const bw=bhi?(bhi.c.width/bhi.k):sp.w, bh=bhi?(bhi.c.height/bhi.k):sp.h;
    g.save(); g.translate(132,GY-disp*0.62); g.rotate(-0.16);
    g.drawImage(bsrc,-bw*ws*0.5,-bh*ws*0.5,bw*ws,bh*ws);
    g.restore();
    if(wTier>0) weaponTierFx(g, 132, GY-disp*0.62, -0.16, m.reach*ws, wTier, G.time);
  }
  g.drawImage(d.c, Math.round(128-d.w*k/2), Math.round(GY-d.fy*k), Math.round(d.w*k), Math.round(d.h*k));
  if(oh){
    const ks=offhandKindOf(oh);
    const ov=(typeof itemVariantOf==='function')?itemVariantOf(oh, ks):0;
    const ob=(ov&&typeof _hO==='function')?_hO(ks, ov):null;
    const os=ob?ob.spr:(SPR['o_'+ks]||SPR.o_shield), omm=ob?{grip:ob.grip,reach:ob.reach,orb:ob.orb}:(WMETA['o_'+ks]||WMETA.o_shield);
    const ohTier=Math.min(20,Math.floor(enhOf(oh)/5));
    const ohEvo=evoCodeOf(oh,ohTier);
    const ohi=(typeof _hWpnHi==='function')?_hWpnHi('o',ks,ohTier,ohEvo,ov):null;
    const ospr=ohi?ohi.c:(tierOffhandSpr(ks,ohTier,ohEvo,ov)||os.c);
    const ow=(ohi?(ohi.c.width/ohi.k):os.w)*ws, ohh=(ohi?(ohi.c.height/ohi.k):os.h)*ws;
    if(ks==='dagger'){
      g.save(); g.translate(ho[0],ho[1]); g.rotate(-0.75);
      g.drawImage(ospr,-omm.grip[0]*ws,-omm.grip[1]*ws,ow,ohh);
      if(ohTier>0) weaponTierFx(g,0,0,0,omm.reach*ws,ohTier,G.time);
      g.restore();
    } else if(ks==='quiver'){
      g.save(); g.translate(ho[0]-4,ho[1]-20); g.rotate(0.30);
      g.drawImage(ospr,-ow/2,-ohh/2,ow,ohh);
      if(ohTier>0) weaponTierFx(g,0,ohh*0.15,0.30,omm.reach*ws,ohTier,G.time);
      g.restore();
    } else {
      g.drawImage(ospr,ho[0]-ow/2,ho[1]-ohh/2,ow,ohh);
      if(ohTier>0) weaponTierFx(g,ho[0],ho[1],-Math.PI/2,omm.reach*ws,ohTier,G.time);
    }
    if(oh.rar>=2){ g.fillStyle=RARITY[oh.rar].c; g.fillRect(ho[0]-44,ho[1]-28,6,6); g.fillRect(ho[0]-56,ho[1]+16,4,4); }
  }
  if(w.kind!=='bow'){
    const mres=(wv&&typeof _hW==='function')?_hW(w.kind, wv):null;
    const wsp=mres?mres.spr:(SPR['w_'+w.kind]||SPR.w_sword), wm=mres?{grip:mres.grip,reach:mres.reach,orb:mres.orb}:(WMETA['w_'+w.kind]||WMETA.w_sword);
    const whi=(typeof _hWpnHi==='function')?_hWpnHi('w',w.kind,wTier,wEvo,wv):null;
    const wsrc=whi?whi.c:(tierWeaponSpr(w.kind,wTier,wEvo,wv)||wsp.c);
    const ww=(whi?(whi.c.width/whi.k):wsp.w)*ws, wh=(whi?(whi.c.height/whi.k):wsp.h)*ws;
    g.save(); g.translate(hm[0],hm[1]); g.rotate(ang);
    g.drawImage(wsrc,-wm.grip[0]*ws,-wm.grip[1]*ws,ww,wh);
    if(w.kind==='staff'){
      const oc=w.rar===3?'#ff8c24':w.rar===2?'#f4d03f':w.rar===1?'#4ea0ff':(cls==='mage'?'#b487e8':'#9fd0ff');
      const ox=(wm.orb[0]-wm.grip[0])*ws, oy=(wm.orb[1]-wm.grip[1])*ws;
      g.fillStyle=oc; g.beginPath(); g.arc(ox,oy,14,0,6.2832); g.fill();
      g.fillStyle='#ffffff'; g.beginPath(); g.arc(ox-4.8,oy-5.6,6,0,6.2832); g.fill();
    }
    if(wTier>0) weaponTierFx(g,0,0,0,wm.reach*ws,wTier,G.time);
    g.restore();
  }
  g.imageSmoothingEnabled=sm0; g.imageSmoothingQuality=sq0;
  if(w.rar>=0){
    const tw=0.5+0.5*Math.sin(G.time*6+p.x);
    const tx=hm[0]+Math.cos(ang)*disp*0.44, ty=hm[1]+Math.sin(ang)*disp*0.44;
    g.globalAlpha=0.5+0.45*tw; g.fillStyle=RARITY[w.rar].c; g.fillRect(tx-3,ty-3,6,6);
    if(w.rar>=2){ g.fillRect(tx-16+tw*24,ty-12,4,4); g.fillRect(tx+10,ty+8-tw*18,4,4); }
    g.globalAlpha=1;
    if(wT>=0){ g.fillStyle=wT===0?'#e8f2ff':wT===1?'#9ff6e2':wT===2?'#e0c8ff':wT===3?'#fff2b0':wT===4?'#ffd84a':'#ffffff'; g.fillRect(tx-3,ty-3,6,6); }
  }
}
/* ================= x_icons.js (itemIconKey) ================= */
/* 장비 아이콘 키: 주무기는 무기 종류(검·대검·도끼·망치·창·지팡이·활), 보조무기는 종류(방패·마법서·오브·화살통·단검)별 HD 아이콘
   + 아이템별 외형 변형(0~4, 이름·부위·종류 해시)과 진화·티어 색조('@티어e진화코드')를 함께 담아 같은 아이템 = 같은 모양 */
function itemIconKey(it){
  if(!it) return 'main';
  const v=(typeof itemVariantOf==='function')?itemVariantOf(it):0;
  const vs='#'+v;
  if(it.slot==='main'||it.slot==='offhand'){
    const k=(it.slot==='main'?'w_':'o_')+(it.slot==='main'?(weaponKindOf(it)||'sword'):(offhandKindOf(it)||'shield'))+vs;
    if(typeof weaponTierOf==='function'&&typeof evoCodeOf==='function'){
      const t=weaponTierOf(it), ev=evoCodeOf(it,t);
      if(t>0&&ev>0) return k+'@'+t+'e'+ev;   // 진화·티어 색조가 반영된 아이콘 키
    }
    return k;
  }
  return ((typeof SLOTS!=='undefined'&&SLOTS[it.slot])?SLOTS[it.slot].icon:'atk')+vs;
}
function itemIconCanvas(it){ return iconCanvas(itemIconKey(it)); }
/* ---- 웹 전용 보정: 기록/경매 코드의 진화 외형 코드(__evo 1..36) 우선 사용 · HD 아트 설치 ---- */
(function(){
  try{
    hartInstall();
    DS_ART.ready = true;
  }catch(e){ DS_ART.error = String(e && e.message || e); }
})();
