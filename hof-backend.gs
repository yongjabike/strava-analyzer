/**
 * 던전 슬래시 명예의 전당 + 🛒 경매장 — Google Apps Script 웹 앱 (v6)
 *
 * 시트: 던전 슬래시 명예의 전당
 *   ID: 1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI
 *   entries 탭: id | nickname | cls | level | diff | hc | alive | zone | act | score | createdAt | mainWeapon | offhand | totalKills | bestComboKills | maxHitDmg | mainFromBag | offFromBag | look | charName
 *   mainWeapon / offhand 열에는 주무기·보조무기 요약 JSON 이 들어간다(옛 기록은 빈 값 → 미등록).
 *   totalKills / bestComboKills / maxHitDmg 는 v5에서 추가된 6종 순위용 숫자(옛 기록은 빈 값 → 0).
 *   mainFromBag / offFromBag = 1 이면 장착 중이 아니라 가방에서 뽑은 최고 강화 무기(옛 기록·장착무기 = 0).
 *   look = 장착 방어구 외형 요약 JSON [[slotIdx,rarity,enh],...] (slotIdx 0..6 = helm,chest,pants,boots,amulet,ringL,ringR · 옛 기록은 빈 값 → 직업 기본 모습)
 *
 *   auction_listings 탭: id | seller | itemJson | price | status | createdAt | nonce | buyer | soldAt | settledAt | cancelledAt | claimNonce | returnNonce | goldNonce | itemName | slot | rarity | score | updatedAt
 *     status: open → sold → settled / open → cancelled / open → voided(auction_voids)
 *   auction_voids 탭: nonce | id | seller | itemJson | voidedAt | returnNonce  (등록 전 등록 코드를 되돌린 기록 · 같은 코드 재등록 차단)
 *
 * ── 명예의 전당 API ──
 *   GET  ?action=list
 *     → { ok:true, entries:[{id,nickname,cls,level,diff,hc,alive,zone,act,score,createdAt,mainWeapon,offhand,totalKills,bestComboKills,maxHitDmg,mainFromBag,offFromBag,look}], count }
 *   POST (Content-Type: text/plain; body = JSON)
 *     { action:'submit', code:'DSHOF1.<payload>.<sig>' }
 *     → { ok:true, entry:{...}, rank:N, count, replaced:N }
 *     같은 id · 또는 같은 닉네임+직업+하드코어 조합의 이전 내 기록 행은 전부 삭제한 뒤 최신 1건으로 덮어쓰기 저장한다 (중복 기록 0건 유지).
 *
 * ── 🛒 경매장 API (v6) ──
 *   GET  ?action=auction_list[&player=닉네임]
 *     → { ok:true, listings:[open 매물...], count, mine:{ selling:[내 판매(open/sold/settled/cancelled/voided + 코드 포함)], buying:[내 구매(sold + claimCode)] } }
 *   POST { action:'auction_list', player }
 *   POST { action:'auction_register', code:'DSAUC1.<payload>.<sig>' }        → 매물 등록 (nonce 중복·void 차단)
 *   POST { action:'auction_buy', id, buyer }                                  → open → sold + DSAUCCLAIM1 수령 코드 발급
 *   POST { action:'auction_cancel', id, seller }                              → open → cancelled + DSAUCRETURN1 회수 코드 발급
 *   POST { action:'auction_settle', id, seller }                              → sold → settled + DSAUCGOLD1 정산 코드 발급 (수수료 5%)
 *   POST { action:'auction_void', code:'DSAUC1...' }                          → 등록 전 코드 확인 후 voided + DSAUCRETURN1 회수 코드 발급 (같은 코드 재등록 차단)
 *
 * 서명: 미니앱·hof.html·auction.html 과 같은 다중 라운드 해시+솔트(64비트 hex).
 *   DSHOF1     → HOF_SALT
 *   DSAUC1 / DSAUCCLAIM1 / DSAUCRETURN1 / DSAUCGOLD1 → AUC_SALT
 */
var SHEET_ID = '1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI';
var SHEET_NAME = 'entries';
var HEADER = ['id', 'nickname', 'cls', 'level', 'diff', 'hc', 'alive', 'zone', 'act', 'score', 'createdAt', 'mainWeapon', 'offhand', 'totalKills', 'bestComboKills', 'maxHitDmg', 'mainFromBag', 'offFromBag', 'look', 'charName', 'gear', 'gearScore'];
var GEAR_SLOTS = ['helm', 'chest', 'main', 'offhand', 'amulet', 'ringL', 'ringR', 'pants', 'boots'];
var GEAR_KINDS_MAIN = ['sword', 'greatsword', 'axe', 'mace', 'spear', 'staff', 'bow'];
var GEAR_KINDS_OFF = ['shield', 'tome', 'orb', 'quiver', 'dagger'];
var GEAR_OPT_KEYS = ['atk', 'hp', 'crit', 'critd', 'leech', 'ml', 'aspd', 'mspd', 'cdr', 'def', 'gold', 'kb'];
var CLASSES = ['warrior', 'mage', 'archer'];
var DIFFS = ['normal', 'nm', 'hell'];
var DIFF_BONUS = { normal: 0, nm: 300, hell: 800 };
var MAX_ROWS = 5000;
var LOOK_SLOTS = ['helm', 'chest', 'pants', 'boots', 'amulet', 'ringL', 'ringR'];

/* ---------- DSHOF1 서명 검증 (미니앱·hof.html과 동일한 다중 라운드 해시 + 솔트) ---------- */
var HOF_SALT = 'DUNGEON-SLASH-HOF-v1:7f3a9c1e:salty#2026!';
function hofImul_(a, b) {
  a = a | 0; b = b | 0;
  var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
  return (al * bl + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
}
function hofHash_(str, seed) {
  var h1 = (0x811c9dc5 ^ seed) >>> 0, h2 = (0x9e3779b9 + seed) >>> 0;
  for (var round = 0; round < 5; round++) {
    for (var i = 0; i < str.length; i++) {
      var c = (str.charCodeAt(i) + round * 131 + i * 7) >>> 0;
      h1 = (h1 ^ c) >>> 0; h1 = hofImul_(h1, 0x01000193) >>> 0;
      h1 = ((h1 << 13) | (h1 >>> 19)) >>> 0;
      h2 = (h2 + hofImul_(c ^ (h1 >>> 7), 0x85ebca6b)) >>> 0;
      h2 = ((h2 << 7) | (h2 >>> 25)) >>> 0;
    }
    h1 = (h1 ^ hofImul_(h2, 0xc2b2ae35)) >>> 0;
    h2 = (h2 ^ hofImul_(h1, 0x27d4eb2f)) >>> 0;
  }
  return [h1 >>> 0, h2 >>> 0];
}
function hofHex8_(n) { return ('00000000' + (n >>> 0).toString(16)).slice(-8); }
function hofSignPayload_(b64) {
  var A = hofHash_(HOF_SALT + '|' + b64 + '|' + HOF_SALT, 0x51ed270b);
  var B = hofHash_(b64 + '#' + HOF_SALT, 0x1b873593);
  return hofHex8_(A[0]) + hofHex8_(B[0]);
}
/* 무기 이름은 게임의 전설 각인 이름(<왕관> 등)을 살리기 위해 꺾쇠는 지우지 않고 제어문자만 막는다.
   (hof.html·auction.html 은 textContent/escH 로만 그리므로 안전) */
function wpnClean_(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/* 주무기/보조무기 요약(코드의 w/o · 1글자 키) 해독·정제 */
function decodeWpn_(x, isMain) {
  if (!x || typeof x !== 'object') return null;
  var name = wpnClean_(x.n, 40);
  if (!name) return null;
  var r = Math.round(Number(x.r) || 0); if (!(r >= 0 && r <= 3)) r = 0;
  var e = Math.round(Number(x.e) || 0); if (e < 0) e = 0; if (e > 100) e = 100;
  var s = Math.round(Number(x.s) || 0);
  var opts = [];
  if (Array.isArray(x.o)) x.o.slice(0, 6).forEach(function (kv) {
    if (Array.isArray(kv) && kv[0]) opts.push([clean_(kv[0], 12), Number(kv[1]) || 0]);
  });
  var k = String(x.k || '').toLowerCase();
  var kinds = isMain ? ['sword', 'greatsword', 'axe', 'mace', 'spear', 'staff', 'bow'] : ['shield', 'tome', 'orb', 'quiver', 'dagger'];
  if (kinds.indexOf(k) < 0) k = isMain ? 'sword' : 'shield';
  return { name: name, rarity: r, enh: e, score: s, base: Number(x.b) || 0, atk: Number(x.a) || 0, def: Number(x.d) || 0, kind: k, opts: opts, evo: clampInt_(x.v, 0, 36) };
}

/* 착용 외형 요약(lk): [[slotIdx, rarity, enh], ...] — 없거나 옛 기록이면 null (직업 기본 모습) */
function decodeLook_(x) {
  if (!Array.isArray(x)) return null;
  var out = [];
  for (var i = 0; i < x.length && out.length < 7; i++) {
    var e = x[i]; if (!Array.isArray(e) || e.length < 2) continue;
    var si = Math.round(Number(e[0]) || 0); if (!(si >= 0 && si < LOOK_SLOTS.length)) continue;
    var rar = Math.round(Number(e[1]) || 0); if (rar < 0) rar = 0; if (rar > 3) rar = 3;
    var enh = Math.round(Number(e[2]) || 0); if (enh < 0) enh = 0; if (enh > 10) enh = 10;
    out.push([si, rar, enh]);
  }
  return out.length ? out : null;
}

/* 9부위 착용 장비 요약(g): 압축 코드 [[si, name, rar, enh, score, kind, evo, opts, [atk,def,hp]], ...] → 9칸 배열(미착용 null) */
function decodeGear_(arr) {
  if (!Array.isArray(arr)) return null;
  var out = [null, null, null, null, null, null, null, null, null], any = false;
  for (var i = 0; i < arr.length && i < 9; i++) {
    var a = arr[i]; if (!Array.isArray(a) || a.length < 5) continue;
    var si = Math.round(Number(a[0]) || 0); if (!(si >= 0 && si < GEAR_SLOTS.length)) continue;
    var name = wpnClean_(a[1], 40); if (!name) continue;
    var rar = clampInt_(a[2], 0, 3);
    var enh = clampInt_(a[3], 0, 100);
    var sc = clampInt_(a[4], 0, 100000000);
    var slot = GEAR_SLOTS[si];
    var kind = String(a[5] || '').toLowerCase();
    if (slot === 'main') { if (GEAR_KINDS_MAIN.indexOf(kind) < 0) kind = 'sword'; }
    else if (slot === 'offhand') { if (GEAR_KINDS_OFF.indexOf(kind) < 0) kind = 'shield'; }
    else kind = '';
    var evo = clampInt_(a[6], 0, 36);
    var opts = [];
    if (Array.isArray(a[7])) a[7].slice(0, 6).forEach(function (kv) {
      if (Array.isArray(kv) && kv[0] && GEAR_OPT_KEYS.indexOf(String(kv[0])) >= 0) opts.push([String(kv[0]), Math.round((Number(kv[1]) || 0) * 10) / 10]);
    });
    var stats = {};
    if (Array.isArray(a[8])) {
      var sa = Number(a[8][0]) || 0, sd = Number(a[8][1]) || 0, sh = Math.round(Number(a[8][2]) || 0);
      if (sa) stats.atk = Math.round(sa * 10) / 10;
      if (sd) stats.def = Math.round(sd * 10) / 10;
      if (sh) stats.hp = sh;
    }
    out[si] = { slot: slot, name: name, rar: rar, enh: enh, score: sc, kind: kind, evo: evo, stats: stats, opts: opts };
    any = true;
  }
  return any ? out : null;
}

function decodeHofCode_(code) {
  var s = String(code == null ? '' : code).replace(/^\s+|\s+$/g, '');
  var m = s.match(/^DSHOF1\.([A-Za-z0-9\-_]+)\.([0-9a-fA-F]{16})$/);
  if (!m) return null;
  if (String(m[2]).toLowerCase() !== hofSignPayload_(m[1])) return null;
  try {
    var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    var json = Utilities.newBlob(Utilities.base64Decode(b)).getDataAsString('UTF-8');
    var o = JSON.parse(json);
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    var cls = CLASSES.indexOf(String(o.c)) >= 0 ? String(o.c) : '';
    var lv = Math.round(Number(o.l) || 0);
    if (!cls || lv < 1 || lv > 99) return null;
    return {
      id: clean_(o.i, 40),
      nickname: clean_(o.n, 16) || '익명',
      charName: wpnClean_(o.cn, 14),
      cls: cls,
      level: lv,
      diff: DIFFS.indexOf(String(o.d)) >= 0 ? String(o.d) : 'normal',
      hc: !!o.h,
      alive: o.a === undefined ? true : !!o.a,
      zone: clean_(o.z, 30) || '알 수 없는 구역',
      score: Math.round(Number(o.s) || 0),
      createdAtMs: Number(o.t) || 0,
      mainWeapon: decodeWpn_(o.w, true),
      offhand: decodeWpn_(o.o, false),
      totalKills: clampInt_(o.k, 0, 100000000),
      bestComboKills: clampInt_(o.cb, 0, 10000000),
      maxHitDmg: clampInt_(o.md, 0, 1000000000),
      gearScore: clampInt_(o.gs, 0, 100000000),
      mainFromBag: o.wb ? 1 : 0,
      offFromBag: o.ob ? 1 : 0,
      look: decodeLook_(o.lk),
      gear: decodeGear_(o.g)
    };
  } catch (e) { return null; }
}
function clampInt_(v, lo, hi) {
  var n = Math.round(Number(v) || 0);
  if (n < lo) n = lo; if (n > hi) n = hi;
  return n;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADER);
    return sh;
  }
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADER);
    return sh;
  }
  // 기존 시트에 새 열(예: mainWeapon · mainFromBag · look) 이 없으면 머리글 줄 끝에 붙인다
  var lastCol = sh.getLastColumn();
  var h = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (v) { return String(v).trim(); }) : [];
  for (var i = 0; i < HEADER.length; i++) {
    if (h.indexOf(HEADER[i]) < 0) {
      sh.getRange(1, h.length + 1).setValue(HEADER[i]);
      h.push(HEADER[i]);
    }
  }
  return sh;
}

function clean_(s, max) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function toBool_(v) {
  return (v === true || v === 1 || v === '1' || v === 'true' || v === 'Y' || v === 'y' || v === 'on') ? 1 : 0;
}

function score_(level, diff, hc, alive) {
  return Math.round(level * 100 + (DIFF_BONUS[diff] || 0) + (hc ? 200 : 0) + (alive ? 50 : 0));
}

function diffRank_(d) {
  return d === 'hell' ? 2 : d === 'nm' ? 1 : 0;
}

function cmp_(a, b) {
  if (b.level !== a.level) return b.level - a.level;
  var dr = diffRank_(b.diff) - diffRank_(a.diff);
  if (dr) return dr;
  if (a.hc !== b.hc) return a.hc ? -1 : 1;
  return String(a.createdAt).localeCompare(String(b.createdAt));
}

function nowIso_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ss+09:00");
}

function readEntries_() {
  var sh = sheet_();
  var v = sh.getDataRange().getValues();
  var out = [];
  if (v.length <= 1) return out;
  var h = v[0].map(function (x) { return String(x); });
  var col = function (n) { return h.indexOf(n); };
  var cId = col('id'), cN = col('nickname'), cC = col('cls'), cL = col('level'), cD = col('diff'),
      cH = col('hc'), cA = col('alive'), cZ = col('zone'), cAct = col('act'), cS = col('score'), cT = col('createdAt'),
      cMW = col('mainWeapon'), cOW = col('offhand'),
      cTK = col('totalKills'), cCB = col('bestComboKills'), cMD = col('maxHitDmg'),
      cMF = col('mainFromBag'), cOF = col('offFromBag'), cLK = col('look'), cNC = col('charName'), cG = col('gear'), cGS = col('gearScore');
  var parseWpn_ = function (raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'object') return raw;
    try { var o = JSON.parse(String(raw)); return (o && typeof o === 'object') ? o : null; } catch (e) { return null; }
  };
  var parseLook_ = function (raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'object') return raw;
    try { var o = JSON.parse(String(raw)); return Array.isArray(o) ? o : null; } catch (e) { return null; }
  };
  var parseGear_ = function (raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'object') return Array.isArray(raw) ? raw : null;
    try { var o = JSON.parse(String(raw)); return Array.isArray(o) ? o : null; } catch (e) { return null; }
  };
  for (var i = 1; i < v.length; i++) {
    var r = v[i];
    var id = String(r[cId] == null ? '' : r[cId]).trim();
    if (!id) continue;
    var diff = DIFFS.indexOf(String(r[cD])) >= 0 ? String(r[cD]) : 'normal';
    var cls = CLASSES.indexOf(String(r[cC])) >= 0 ? String(r[cC]) : 'warrior';
    var level = Math.max(1, Math.min(99, Math.round(Number(r[cL]) || 1)));
    var hc = Number(r[cH]) ? 1 : 0;
    var alive = Number(r[cA]) ? 1 : 0;
    out.push({
      id: id,
      nickname: String(r[cN] == null ? '' : r[cN]) || '익명',
      charName: cNC >= 0 ? String(r[cNC] == null ? '' : r[cNC]).trim().slice(0, 14) : '',
      cls: cls,
      level: level,
      diff: diff,
      hc: !!hc,
      alive: !!alive,
      zone: String(r[cZ] == null ? '' : r[cZ]),
      act: String(r[cAct] == null ? '' : r[cAct]) || 'act1',
      score: Number(r[cS]) || score_(level, diff, hc, alive),
      createdAt: String(r[cT] == null ? '' : r[cT]),
      mainWeapon: cMW >= 0 ? (parseWpn_(r[cMW]) || null) : null,
      offhand: cOW >= 0 ? (parseWpn_(r[cOW]) || null) : null,
      totalKills: cTK >= 0 ? clampInt_(r[cTK], 0, 100000000) : 0,
      bestComboKills: cCB >= 0 ? clampInt_(r[cCB], 0, 10000000) : 0,
      maxHitDmg: cMD >= 0 ? clampInt_(r[cMD], 0, 1000000000) : 0,
      mainFromBag: cMF >= 0 ? (Number(r[cMF]) ? 1 : 0) : 0,
      offFromBag: cOF >= 0 ? (Number(r[cOF]) ? 1 : 0) : 0,
      look: cLK >= 0 ? parseLook_(r[cLK]) : null,
      gear: cG >= 0 ? parseGear_(r[cG]) : null,
      gearScore: cGS >= 0 ? clampInt_(r[cGS], 0, 100000000) : 0
    });
  }
  out.sort(cmp_);
  return out;
}

function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var action = p.action || 'list';
    if (action === 'list') {
      var entries = readEntries_();
      return json_({ ok: true, entries: entries, count: entries.length });
    }
    if (action === 'auction_list') return json_(aucList_(p));
    return json_({ ok: false, error: '알 수 없는 요청입니다.' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var raw = (e && e.postData && e.postData.contents) || '{}';
    var data;
    try { data = JSON.parse(raw); } catch (_) { data = {}; }
    if ((!data || !data.action) && e && e.parameter) data = e.parameter;
    var action = String(data.action || '');
    if (action === 'submit') return hofSubmit_(data);
    if (action === 'auction_list') return json_(aucList_(data));
    if (action === 'auction_register') return json_(aucRegister_(data));
    if (action === 'auction_buy') return json_(aucBuy_(data));
    if (action === 'auction_cancel') return json_(aucCancel_(data));
    if (action === 'auction_settle') return json_(aucSettle_(data));
    if (action === 'auction_void') return json_(aucVoid_(data));
    return json_({ ok: false, error: '지원하지 않는 요청입니다.' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/* ---------- 명예의 전당 기록 등록 (DSHOF1 서명 검증 · 이전 내 기록 자동 삭제·교체) ---------- */
function hofSubmit_(data) {
  try {
    // DSHOF1 서명 코드만 허용 (수기 입력·변조·무서명 차단)
    if (!data.code) return json_({ ok: false, error: '유효한 게임 기록 코드가 아닙니다 (변조/미서명)' });
    var rec = decodeHofCode_(data.code);
    if (!rec) return json_({ ok: false, error: '유효한 게임 기록 코드가 아닙니다 (변조/미서명)' });

    var nickname = clean_(rec.nickname, 16) || '익명';
    var cls = rec.cls;
    var level = rec.level;
    var diff = rec.diff;
    var hc = rec.hc ? 1 : 0;
    var alive = rec.alive ? 1 : 0;
    var zone = rec.zone;
    var act = 'act1';
    var id = rec.id || ('H' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100));

    var sh = sheet_();
    var v = sh.getDataRange().getValues();
    // 이전 내 기록 자동 삭제: 같은 id, 또는 같은 닉네임 + 직업 + 하드코어 조합의 기존 행을 모두 찾아 지운다
    var hdr = (v.length ? v[0] : []).map(function (x) { return String(x).trim(); });
    var cId = hdr.indexOf('id'), cN = hdr.indexOf('nickname'), cC = hdr.indexOf('cls'), cH = hdr.indexOf('hc'), cT = hdr.indexOf('createdAt');
    if (cId < 0) cId = 0; if (cN < 0) cN = 1; if (cC < 0) cC = 2; if (cH < 0) cH = 5; if (cT < 0) cT = 10;
    var nickKey = nickname.toLowerCase();
    var kill = [], oldCreated = '';
    for (var i = 1; i < v.length; i++) {
      var rid = String(v[i][cId] == null ? '' : v[i][cId]).trim();
      if (!rid) continue;
      var rn = String(v[i][cN] == null ? '' : v[i][cN]).trim().toLowerCase();
      var rc = String(v[i][cC] == null ? '' : v[i][cC]).trim();
      var rv = v[i][cH];
      var rh = (rv === true || rv === 1 || String(rv).toLowerCase() === 'true' || String(rv) === '1') ? 1 : 0;
      if (rid === id || (rn && rn === nickKey && rc === cls && rh === hc)) {
        kill.push(i + 1);
        var ct = String(v[i][cT] == null ? '' : v[i][cT]);
        if (ct && (!oldCreated || ct < oldCreated)) oldCreated = ct;
      }
    }
    if (v.length - kill.length >= MAX_ROWS) {
      return json_({ ok: false, error: '명예의 전당이 가득 찼습니다.' });
    }
    // 아래 행부터 역순 deleteRow — 행이 밀려 인덱스가 어긋나지 않게
    for (var d = kill.length - 1; d >= 0; d--) sh.deleteRow(kill[d]);
    var createdAt = oldCreated || (rec.createdAtMs > 1577836800000 ? Utilities.formatDate(new Date(rec.createdAtMs), 'Asia/Seoul', "yyyy-MM-dd'T'HH:mm:ss+09:00") : nowIso_());
    var score = score_(level, diff, hc, alive);
    var mainWeapon = rec.mainWeapon || null, offhand = rec.offhand || null;
    var totalKills = rec.totalKills || 0, bestComboKills = rec.bestComboKills || 0, maxHitDmg = rec.maxHitDmg || 0;
    var gearScore = rec.gearScore || 0;
    var mainFromBag = rec.mainFromBag ? 1 : 0, offFromBag = rec.offFromBag ? 1 : 0;
    var look = rec.look || null;
    var gear = rec.gear || null;
    var charName = wpnClean_(rec.charName, 14);
    var row = [id, nickname, cls, level, diff, hc, alive, zone, act, score, createdAt,
      mainWeapon ? JSON.stringify(mainWeapon) : '', offhand ? JSON.stringify(offhand) : '',
      totalKills, bestComboKills, maxHitDmg, mainFromBag, offFromBag, look ? JSON.stringify(look) : '', charName, gear ? JSON.stringify(gear) : '', gearScore];
    sh.appendRow(row);
    var entries = readEntries_();
    var rank = 0;
    for (var k = 0; k < entries.length; k++) { if (entries[k].id === id) { rank = k + 1; break; } }
    return json_({
      ok: true,
      entry: { id: id, nickname: nickname, charName: charName, cls: cls, level: level, diff: diff, hc: !!hc, alive: !!alive, zone: zone, act: act, score: score, createdAt: createdAt, mainWeapon: mainWeapon, offhand: offhand, totalKills: totalKills, bestComboKills: bestComboKills, maxHitDmg: maxHitDmg, gearScore: gearScore, mainFromBag: mainFromBag, offFromBag: offFromBag, look: look, gear: gear },
      rank: rank,
      count: entries.length,
      replaced: kill.length
    });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/* =====================================================================
 * 🛒 경매장 (v6)
 * ===================================================================== */
var AUC_SHEET = 'auction_listings';
var AUC_VOID_SHEET = 'auction_voids';
var AUC_HEADER = ['id', 'seller', 'itemJson', 'price', 'status', 'createdAt', 'nonce', 'buyer', 'soldAt', 'settledAt', 'cancelledAt', 'claimNonce', 'returnNonce', 'goldNonce', 'itemName', 'slot', 'rarity', 'score', 'updatedAt'];
var AUC_VOID_HEADER = ['nonce', 'id', 'seller', 'itemJson', 'voidedAt', 'returnNonce'];
var AUC_SALT = 'DUNGEON-SLASH-AUC-v1:4b8e2d7f:auction#2026!';
var AUC_FEE_PCT = 5;
var AUC_MAX_ROWS = 3000;
var AUC_SLOTS = ['helm', 'chest', 'main', 'offhand', 'amulet', 'ring', 'pants', 'boots'];
var AUC_WEAPON_KINDS = ['sword', 'greatsword', 'axe', 'mace', 'spear', 'staff', 'bow'];
var AUC_OFF_KINDS = ['shield', 'tome', 'orb', 'quiver', 'dagger'];
var AUC_BASE_KEYS = ['atk', 'def', 'hp', 'mspd'];
var AUC_AFF_KEYS = ['atk', 'hp', 'crit', 'critd', 'leech', 'ml', 'aspd', 'mspd', 'cdr', 'def', 'gold', 'kb'];

function aucSignPayload_(b64) {
  var A = hofHash_(AUC_SALT + '|' + b64 + '|' + AUC_SALT, 0x2f6a1c93);
  var B = hofHash_(b64 + '#' + AUC_SALT, 0x7c3e9a51);
  return hofHex8_(A[0]) + hofHex8_(B[0]);
}
function aucMakeCode_(prefix, obj) {
  var json = JSON.stringify(obj);
  var b64 = Utilities.base64EncodeWebSafe(json, Utilities.Charset.UTF_8).replace(/=+$/g, '');
  return prefix + '.' + b64 + '.' + aucSignPayload_(b64);
}
function aucDecodeCode_(prefix, code) {
  var s = String(code == null ? '' : code).replace(/^\s+|\s+$/g, '');
  var re = new RegExp('^' + prefix + '\\.([A-Za-z0-9\\-_]+)\\.([0-9a-fA-F]{16})$');
  var m = s.match(re);
  if (!m) return null;
  if (String(m[2]).toLowerCase() !== aucSignPayload_(m[1])) return null;
  try {
    var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
    while (b.length % 4) b += '=';
    var json = Utilities.newBlob(Utilities.base64Decode(b)).getDataAsString('UTF-8');
    var o = JSON.parse(json);
    return (o && typeof o === 'object') ? o : null;
  } catch (e) { return null; }
}

function aucNum_(v, lo, hi, intv) {
  var n = Number(v); if (!isFinite(n)) n = 0;
  if (n < lo) n = lo; if (n > hi) n = hi;
  return intv ? Math.round(n) : Math.round(n * 100) / 100;
}
/* 게임 아이템 압축 형태 {s,r,n,e,b,a,k/o,rn/on} 정제 — 서버가 받는 아이템의 유일한 통로 */
function aucSanitizeItem_(x) {
  if (!x || typeof x !== 'object') return null;
  var slot = String(x.s || ''); if (AUC_SLOTS.indexOf(slot) < 0) return null;
  var name = wpnClean_(x.n, 40); if (!name) return null;
  var rar = aucNum_(x.r, 0, 3, true);
  var isW = (slot === 'main' || slot === 'offhand');
  var enh = aucNum_(x.e, 0, isW ? 100 : 10, true);
  var b = {}, a = {};
  if (x.b && typeof x.b === 'object') {
    AUC_BASE_KEYS.forEach(function (k) {
      if (x.b[k] != null) { var v = aucNum_(x.b[k], 0, 10000000, false); if (v > 0) b[k] = v; }
    });
  }
  if (x.a && typeof x.a === 'object') {
    var cnt = 0;
    AUC_AFF_KEYS.forEach(function (k) {
      if (cnt < 8 && x.a[k] != null) { var v = aucNum_(x.a[k], 0, 1000000, false); if (v > 0) { a[k] = v; cnt++; } }
    });
  }
  var out = { s: slot, r: rar, n: name, e: enh, b: b, a: a };
  if (slot === 'main') { var k = String(x.k || '').toLowerCase(); out.k = AUC_WEAPON_KINDS.indexOf(k) >= 0 ? k : 'sword'; }
  if (slot === 'offhand') { var ok = String(x.o || '').toLowerCase(); out.o = AUC_OFF_KINDS.indexOf(ok) >= 0 ? ok : 'shield'; }
  if (x.rn) out.rn = 1;
  if (x.on) out.on = wpnClean_(x.on, 40);
  if (isW) {
    var did = String(x.d == null ? '' : x.d).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24);
    if (did) out.d = did;                       // 원본 아이템 id — 외형(진화 스타일) 재현용
    var evo = aucNum_(x.v, 0, 36, true);
    if (evo > 0) out.v = evo;                   // 강화 티어 진화 외형 코드 1..36
  }
  return out;
}
function aucItemScore_(it) {
  var mul = 1 + (it.e || 0) * ((it.s === 'main' || it.s === 'offhand') ? 0.02 : 0.10);
  var st = {};
  ['atk', 'hp', 'def', 'crit', 'critd', 'leech', 'ml', 'aspd', 'mspd', 'cdr', 'gold', 'kb'].forEach(function (k) {
    st[k] = ((it.b && it.b[k]) || 0) + ((it.a && it.a[k]) || 0);
  });
  return Math.round((st.atk * 2.2 + st.hp * 0.16 + st.def * 1.1 + st.crit * 3.4 + st.critd * 0.35 + st.leech * 5 + st.ml * 2.6 + st.aspd * 1.6 + st.mspd * 1.2 + st.cdr * 1.8 + st.kb * 0.35 + st.gold * 0.12) * mul);
}

function aucSheet_(name, header) {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(header); return sh; }
  if (sh.getLastRow() === 0) { sh.appendRow(header); return sh; }
  var lastCol = sh.getLastColumn();
  var h = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (v) { return String(v).trim(); }) : [];
  for (var i = 0; i < header.length; i++) {
    if (h.indexOf(header[i]) < 0) { sh.getRange(1, h.length + 1).setValue(header[i]); h.push(header[i]); }
  }
  return sh;
}
function aucReadRows_(name, header) {
  var sh = aucSheet_(name, header);
  var v = sh.getDataRange().getValues();
  var out = [];
  if (v.length <= 1) return { sh: sh, rows: out };
  var h = v[0].map(function (x) { return String(x).trim(); });
  for (var i = 1; i < v.length; i++) {
    var r = v[i], o = { __row: i + 1 }, any = false;
    for (var c = 0; c < h.length; c++) {
      if (!h[c]) continue;
      o[h[c]] = r[c];
      if (String(r[c] == null ? '' : r[c]).trim() !== '') any = true;
    }
    if (any) out.push(o);
  }
  return { sh: sh, rows: out };
}
function aucUpdate_(sh, row, patch) {
  var lastCol = sh.getLastColumn();
  var h = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function (x) { return String(x).trim(); });
  var cur = sh.getRange(row, 1, 1, lastCol).getValues()[0];
  for (var k in patch) { var idx = h.indexOf(k); if (idx >= 0) cur[idx] = patch[k]; }
  sh.getRange(row, 1, 1, lastCol).setValues([cur]);
}
function aucRowToObj_(r) {
  var item = null;
  try { item = r.itemJson ? JSON.parse(String(r.itemJson)) : null; } catch (e) { item = null; }
  if (item && typeof item !== 'object') item = null;
  return {
    row: r.__row,
    id: String(r.id == null ? '' : r.id).trim(),
    seller: String(r.seller == null ? '' : r.seller),
    item: item,
    price: Math.round(Number(r.price) || 0),
    status: String(r.status == null ? 'open' : r.status),
    createdAt: String(r.createdAt == null ? '' : r.createdAt),
    nonce: String(r.nonce == null ? '' : r.nonce),
    buyer: String(r.buyer == null ? '' : r.buyer),
    soldAt: String(r.soldAt == null ? '' : r.soldAt),
    settledAt: String(r.settledAt == null ? '' : r.settledAt),
    cancelledAt: String(r.cancelledAt == null ? '' : r.cancelledAt),
    claimNonce: String(r.claimNonce == null ? '' : r.claimNonce),
    returnNonce: String(r.returnNonce == null ? '' : r.returnNonce),
    goldNonce: String(r.goldNonce == null ? '' : r.goldNonce),
    itemName: String(r.itemName == null ? '' : r.itemName) || (item && item.n) || '',
    slot: String(r.slot == null ? '' : r.slot) || (item && item.s) || '',
    rarity: Math.round(Number(r.rarity != null ? r.rarity : (item && item.r) || 0) || 0),
    score: Math.round(Number(r.score) || 0),
    updatedAt: String(r.updatedAt == null ? '' : r.updatedAt)
  };
}
function aucTsMs_(iso) { var t = Date.parse(String(iso || '')); return isFinite(t) ? t : Date.now(); }
function aucNewNonce_(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function aucLower_(s) { return String(s == null ? '' : s).trim().toLowerCase(); }

function aucPublic_(L) {
  return {
    id: L.id, seller: L.seller, item: L.item, price: L.price, status: L.status,
    createdAt: L.createdAt, buyer: L.buyer, soldAt: L.soldAt, settledAt: L.settledAt, cancelledAt: L.cancelledAt,
    itemName: L.itemName, slot: L.slot, rarity: L.rarity, score: L.score
  };
}
function aucClaimCodeFor_(L) {
  if (!L.claimNonce || !L.item) return '';
  return aucMakeCode_('DSAUCCLAIM1', { v: 1, t: 'claim', i: L.id, s: L.seller, b: L.buyer, p: L.price, it: L.item, n: L.claimNonce, ts: aucTsMs_(L.soldAt) });
}
function aucReturnCodeFor_(id, seller, item, nonce, ts) {
  if (!nonce || !item) return '';
  return aucMakeCode_('DSAUCRETURN1', { v: 1, t: 'return', i: id, s: seller, it: item, n: nonce, ts: ts || Date.now() });
}
function aucGoldCodeFor_(L) {
  if (!L.goldNonce) return '';
  var fee = Math.round(L.price * AUC_FEE_PCT / 100), net = L.price - fee;
  return aucMakeCode_('DSAUCGOLD1', { v: 1, t: 'gold', i: L.id, s: L.seller, p: L.price, fee: fee, net: net, n: L.goldNonce, ts: aucTsMs_(L.settledAt) });
}

function aucList_(data) {
  var player = clean_(data.player || data.seller || data.buyer || '', 16).toLowerCase();
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  var all = res.rows.map(aucRowToObj_).filter(function (L) { return !!L.id; });
  var open = [], mine = { selling: [], buying: [] };
  for (var i = 0; i < all.length; i++) {
    var L = all[i];
    if (L.status === 'open') open.push(aucPublic_(L));
    if (!player) continue;
    var isSeller = aucLower_(L.seller) === player, isBuyer = aucLower_(L.buyer) === player;
    if (isSeller) {
      var ms = aucPublic_(L);
      if (L.status === 'sold') ms.goldCode = '';
      if (L.status === 'settled') ms.goldCode = aucGoldCodeFor_(L);
      if (L.status === 'cancelled') ms.returnCode = aucReturnCodeFor_(L.id, L.seller, L.item, L.returnNonce, aucTsMs_(L.cancelledAt));
      mine.selling.push(ms);
    }
    if (isBuyer) {
      var mb = aucPublic_(L);
      if (L.claimNonce) mb.claimCode = aucClaimCodeFor_(L);
      mine.buying.push(mb);
    }
  }
  // 등록 전 되돌리기(void) 기록 — 판매자 '내 거래·정산'에 회수 코드와 함께 보여 준다
  if (player) {
    var vres = aucReadRows_(AUC_VOID_SHEET, AUC_VOID_HEADER);
    for (var j = 0; j < vres.rows.length; j++) {
      var vr = vres.rows[j];
      var sid = String(vr.seller == null ? '' : vr.seller);
      if (aucLower_(sid) !== player) continue;
      var vit = null; try { vit = vr.itemJson ? JSON.parse(String(vr.itemJson)) : null; } catch (e) { vit = null; }
      var vnonce = String(vr.returnNonce == null ? '' : vr.returnNonce);
      var vts = aucTsMs_(vr.voidedAt);
      var vid = String(vr.id == null ? '' : vr.id).trim();
      var vpub = {
        id: vid, seller: sid, item: vit, price: 0, status: 'voided',
        createdAt: String(vr.voidedAt == null ? '' : vr.voidedAt), buyer: '', soldAt: '', settledAt: '', cancelledAt: String(vr.voidedAt == null ? '' : vr.voidedAt),
        itemName: (vit && vit.n) || '', slot: (vit && vit.s) || '', rarity: (vit && vit.r) || 0, score: vit ? aucItemScore_(vit) : 0,
        returnCode: aucReturnCodeFor_(vid, sid, vit, vnonce, vts)
      };
      mine.selling.push(vpub);
    }
  }
  open.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return { ok: true, listings: open, count: open.length, mine: mine };
}

function aucRegister_(data) {
  var rec = aucDecodeCode_('DSAUC1', data.code);
  if (!rec || rec.t !== 'reg') return { ok: false, error: '유효한 경매장 등록 코드가 아닙니다 (변조/미서명)' };
  var id = clean_(rec.i, 40), nonce = String(rec.n == null ? '' : rec.n).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id) || !/^[A-Za-z0-9_-]{6,40}$/.test(nonce)) return { ok: false, error: '등록 코드의 식별자가 올바르지 않습니다' };
  var seller = wpnClean_(rec.s, 16); if (!seller) seller = '익명';
  var price = Math.round(Number(rec.p) || 0);
  if (!(price >= 1 && price <= 1000000000)) return { ok: false, error: '판매 가격이 올바르지 않습니다 (1 ~ 1,000,000,000 G)' };
  var item = aucSanitizeItem_(rec.it);
  if (!item) return { ok: false, error: '아이템 정보가 올바르지 않습니다' };
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  if (res.rows.length >= AUC_MAX_ROWS) return { ok: false, error: '경매장이 가득 찼습니다' };
  for (var i = 0; i < res.rows.length; i++) {
    var L = aucRowToObj_(res.rows[i]);
    if (L.id === id || (L.nonce && L.nonce === nonce)) return { ok: false, error: '이미 등록된 매물입니다 (중복 등록 차단)' };
  }
  var vres = aucReadRows_(AUC_VOID_SHEET, AUC_VOID_HEADER);
  for (var j = 0; j < vres.rows.length; j++) {
    if (String(vres.rows[j].nonce == null ? '' : vres.rows[j].nonce) === nonce) return { ok: false, error: '취소(되돌리기)된 코드는 다시 등록할 수 없습니다' };
  }
  var now = nowIso_();
  var sc = aucItemScore_(item);
  res.sh.appendRow([id, seller, JSON.stringify(item), price, 'open', now, nonce, '', '', '', '', '', '', '', item.n, item.s, item.r, sc, now]);
  return { ok: true, listing: { id: id, seller: seller, item: item, price: price, status: 'open', createdAt: now, itemName: item.n, slot: item.s, rarity: item.r, score: sc } };
}

function aucBuy_(data) {
  var id = clean_(data.id, 40), buyer = wpnClean_(data.buyer, 16);
  if (!id) return { ok: false, error: '매물 id가 없습니다' };
  if (!buyer) return { ok: false, error: '구매자 닉네임을 입력해 주세요' };
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  var L = null;
  for (var i = 0; i < res.rows.length; i++) { var x = aucRowToObj_(res.rows[i]); if (x.id === id) { L = x; break; } }
  if (!L) return { ok: false, error: '매물을 찾을 수 없습니다' };
  if (L.status === 'sold' || L.status === 'settled') {
    if (aucLower_(L.buyer) === aucLower_(buyer)) {
      return { ok: true, already: true, id: L.id, status: L.status, price: L.price, claimCode: aucClaimCodeFor_(L) };
    }
    return { ok: false, error: '이미 판매된 매물입니다' };
  }
  if (L.status !== 'open') return { ok: false, error: '판매 중인 매물이 아닙니다' };
  if (aucLower_(L.seller) === aucLower_(buyer)) return { ok: false, error: '내 매물은 직접 구매할 수 없습니다' };
  var now = nowIso_();
  var claimNonce = aucNewNonce_('c');
  aucUpdate_(res.sh, L.row, { status: 'sold', buyer: buyer, soldAt: now, claimNonce: claimNonce, updatedAt: now });
  var claimCode = aucMakeCode_('DSAUCCLAIM1', { v: 1, t: 'claim', i: L.id, s: L.seller, b: buyer, p: L.price, it: L.item, n: claimNonce, ts: aucTsMs_(now) });
  return { ok: true, id: L.id, status: 'sold', buyer: buyer, seller: L.seller, price: L.price, claimCode: claimCode };
}

function aucCancel_(data) {
  var id = clean_(data.id, 40), seller = wpnClean_(data.seller, 16);
  if (!id) return { ok: false, error: '매물 id가 없습니다' };
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  var L = null;
  for (var i = 0; i < res.rows.length; i++) { var x = aucRowToObj_(res.rows[i]); if (x.id === id) { L = x; break; } }
  if (!L) return { ok: false, error: '매물을 찾을 수 없습니다' };
  if (aucLower_(L.seller) !== aucLower_(seller)) return { ok: false, error: '판매자 본인만 취소할 수 있습니다' };
  if (L.status === 'cancelled') {
    return { ok: true, already: true, id: L.id, status: 'cancelled', returnCode: aucReturnCodeFor_(L.id, L.seller, L.item, L.returnNonce, aucTsMs_(L.cancelledAt)) };
  }
  if (L.status === 'sold' || L.status === 'settled') return { ok: false, error: '이미 판매된 매물은 취소할 수 없습니다' };
  if (L.status !== 'open') return { ok: false, error: '취소할 수 없는 상태입니다' };
  var now = nowIso_();
  var returnNonce = aucNewNonce_('r');
  aucUpdate_(res.sh, L.row, { status: 'cancelled', cancelledAt: now, returnNonce: returnNonce, updatedAt: now });
  var returnCode = aucMakeCode_('DSAUCRETURN1', { v: 1, t: 'return', i: L.id, s: L.seller, it: L.item, n: returnNonce, ts: aucTsMs_(now) });
  return { ok: true, id: L.id, status: 'cancelled', returnCode: returnCode };
}

function aucSettle_(data) {
  var id = clean_(data.id, 40), seller = wpnClean_(data.seller, 16);
  if (!id) return { ok: false, error: '매물 id가 없습니다' };
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  var L = null;
  for (var i = 0; i < res.rows.length; i++) { var x = aucRowToObj_(res.rows[i]); if (x.id === id) { L = x; break; } }
  if (!L) return { ok: false, error: '매물을 찾을 수 없습니다' };
  if (aucLower_(L.seller) !== aucLower_(seller)) return { ok: false, error: '판매자 본인만 정산할 수 있습니다' };
  var fee = Math.round(L.price * AUC_FEE_PCT / 100), net = L.price - fee;
  if (L.status === 'settled') {
    return { ok: true, already: true, id: L.id, status: 'settled', price: L.price, fee: fee, net: net, goldCode: aucGoldCodeFor_(L) };
  }
  if (L.status !== 'sold') return { ok: false, error: '판매 완료된 매물만 정산할 수 있습니다' };
  var now = nowIso_();
  var goldNonce = aucNewNonce_('g');
  aucUpdate_(res.sh, L.row, { status: 'settled', settledAt: now, goldNonce: goldNonce, updatedAt: now });
  var goldCode = aucMakeCode_('DSAUCGOLD1', { v: 1, t: 'gold', i: L.id, s: L.seller, p: L.price, fee: fee, net: net, n: goldNonce, ts: aucTsMs_(now) });
  return { ok: true, id: L.id, status: 'settled', price: L.price, fee: fee, net: net, goldCode: goldCode };
}

/* 등록하지 않은 DSAUC1 등록 코드를 확인 후 되돌리기(회수 코드 발급 + 같은 코드 재등록 차단) */
function aucVoid_(data) {
  var rec = aucDecodeCode_('DSAUC1', data.code);
  if (!rec || rec.t !== 'reg') return { ok: false, error: '유효한 경매장 등록 코드가 아닙니다 (변조/미서명)' };
  var id = clean_(rec.i, 40), nonce = String(rec.n == null ? '' : rec.n).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (!/^[A-Za-z0-9_-]{4,40}$/.test(id) || !/^[A-Za-z0-9_-]{6,40}$/.test(nonce)) return { ok: false, error: '등록 코드의 식별자가 올바르지 않습니다' };
  var seller = wpnClean_(rec.s, 16); if (!seller) seller = '익명';
  var item = aucSanitizeItem_(rec.it);
  if (!item) return { ok: false, error: '아이템 정보가 올바르지 않습니다' };
  var res = aucReadRows_(AUC_SHEET, AUC_HEADER);
  for (var i = 0; i < res.rows.length; i++) {
    var L = aucRowToObj_(res.rows[i]);
    if (L.id === id || (L.nonce && L.nonce === nonce)) {
      return { ok: false, error: '이미 경매장에 등록된 코드입니다 — 「내 거래·정산」에서 취소해 주세요' };
    }
  }
  var vres = aucReadRows_(AUC_VOID_SHEET, AUC_VOID_HEADER);
  for (var j = 0; j < vres.rows.length; j++) {
    var vr = vres.rows[j];
    if (String(vr.nonce == null ? '' : vr.nonce) === nonce) {
      var vn = String(vr.returnNonce == null ? '' : vr.returnNonce);
      var vit = null; try { vit = vr.itemJson ? JSON.parse(String(vr.itemJson)) : null; } catch (e) { vit = null; }
      return { ok: true, already: true, id: id, status: 'voided', returnCode: aucReturnCodeFor_(id, seller, vit, vn, aucTsMs_(vr.voidedAt)) };
    }
  }
  var now = nowIso_();
  var returnNonce = aucNewNonce_('r');
  vres.sh.appendRow([nonce, id, seller, JSON.stringify(item), now, returnNonce]);
  var returnCode = aucMakeCode_('DSAUCRETURN1', { v: 1, t: 'return', i: id, s: seller, it: item, n: returnNonce, ts: aucTsMs_(now) });
  return { ok: true, id: id, status: 'voided', returnCode: returnCode };
}
