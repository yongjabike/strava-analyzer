/**
 * 던전 슬래시 명예의 전당 — Google Apps Script 웹 앱
 *
 * 시트: 던전 슬래시 명예의 전당
 *   ID: 1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI
 *   entries 탭: id | nickname | cls | level | diff | hc | alive | zone | act | score | createdAt | mainWeapon | offhand | totalKills | bestComboKills | maxHitDmg
 *   mainWeapon / offhand 열에는 주무기·보조무기 요약 JSON 이 들어간다(옛 기록은 빈 값 → 미등록).
 *   totalKills / bestComboKills / maxHitDmg 는 v5에서 추가된 6종 순위용 숫자(옛 기록은 빈 값 → 0).
 *
 * API
 *   GET  ?action=list
 *     → { ok:true, entries:[{id,nickname,cls,level,diff,hc,alive,zone,act,score,createdAt,mainWeapon,offhand,totalKills,bestComboKills,maxHitDmg}], count }
 *   POST (Content-Type: text/plain; body = JSON)
 *     { action:'submit', code:'DSHOF1.<payload>.<sig>' }   ← 미니앱이 발급한 서명 코드 (필수)
 *     → { ok:true, entry:{...}, rank:N, count, replaced:N }
 *     같은 id · 또는 같은 닉네임+직업+하드코어 조합의 이전 내 기록 행은 전부 삭제한 뒤
 *     레벨+주무기+보조무기를 포함한 최신 1건으로 덮어쓰기 저장한다 (중복 기록 0건 유지).
 *   서명 검증: 미니앱·hof.html과 같은 다중 라운드 해시+솔트(64비트 hex)로 DSHOF1 코드를 검증.
 *   서명이 없거나 변조된 코드·옛 무서명 코드는 거절: '유효한 게임 기록 코드가 아닙니다 (변조/미서명)'
 *
 * 정렬 규칙: 레벨 내림차순 → 난이도(헬>악몽>노말) → 하드코어 우선 → 먼저 기록한 순.
 * 등록 검증: 서명 코드 해독 + 직업/난이도 화이트리스트, 레벨 1~99, 문자열 길이 제한 및 제어문자/꺾쇠 제거.
 */

var SHEET_ID = '1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI';
var SHEET_NAME = 'entries';
var HEADER = ['id', 'nickname', 'cls', 'level', 'diff', 'hc', 'alive', 'zone', 'act', 'score', 'createdAt', 'mainWeapon', 'offhand', 'totalKills', 'bestComboKills', 'maxHitDmg'];
var CLASSES = ['warrior', 'mage', 'archer'];
var DIFFS = ['normal', 'nm', 'hell'];
var DIFF_BONUS = { normal: 0, nm: 300, hell: 800 };
var MAX_ROWS = 5000;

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
   (hof.html은 textContent/escH 로만 그리므로 안전) */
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
  return { name: name, rarity: r, enh: e, score: s, base: Number(x.b) || 0, atk: Number(x.a) || 0, def: Number(x.d) || 0, kind: k, opts: opts };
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
      maxHitDmg: clampInt_(o.md, 0, 1000000000)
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
  // 기존 시트에 새 열(예: mainWeapon · offhand) 이 없으면 머리글 줄 끝에 붙인다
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
      cTK = col('totalKills'), cCB = col('bestComboKills'), cMD = col('maxHitDmg');
  var parseWpn_ = function (raw) {
    if (raw == null || raw === '') return null;
    if (typeof raw === 'object') return raw;
    try { var o = JSON.parse(String(raw)); return (o && typeof o === 'object') ? o : null; } catch (e) { return null; }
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
      maxHitDmg: cMD >= 0 ? clampInt_(r[cMD], 0, 1000000000) : 0
    });
  }
  out.sort(cmp_);
  return out;
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'list';
    if (action === 'list') {
      var entries = readEntries_();
      return json_({ ok: true, entries: entries, count: entries.length });
    }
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
    if (action !== 'submit') return json_({ ok: false, error: '지원하지 않는 요청입니다.' });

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
    var row = [id, nickname, cls, level, diff, hc, alive, zone, act, score, createdAt,
      mainWeapon ? JSON.stringify(mainWeapon) : '', offhand ? JSON.stringify(offhand) : '',
      totalKills, bestComboKills, maxHitDmg];
    sh.appendRow(row);
    var entries = readEntries_();
    var rank = 0;
    for (var k = 0; k < entries.length; k++) { if (entries[k].id === id) { rank = k + 1; break; } }
    return json_({
      ok: true,
      entry: { id: id, nickname: nickname, cls: cls, level: level, diff: diff, hc: !!hc, alive: !!alive, zone: zone, act: act, score: score, createdAt: createdAt, mainWeapon: mainWeapon, offhand: offhand, totalKills: totalKills, bestComboKills: bestComboKills, maxHitDmg: maxHitDmg },
      rank: rank,
      count: entries.length,
      replaced: kill.length
    });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
