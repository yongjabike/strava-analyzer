/**
 * 던전 슬래시 명예의 전당 — Google Apps Script 웹 앱
 *
 * 시트: 던전 슬래시 명예의 전당
 *   ID: 1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI
 *   entries 탭: id | nickname | cls | level | diff | hc | alive | zone | act | score | createdAt
 *
 * API
 *   GET  ?action=list
 *     → { ok:true, entries:[{id,nickname,cls,level,diff,hc,alive,zone,act,score,createdAt}], count }
 *   POST (Content-Type: text/plain; body = JSON)
 *     { action:'submit', id?, nickname, cls, level, diff, hc, alive, zone, act }
 *     → { ok:true, entry:{...}, rank:N, count }
 *
 * 정렬 규칙: 레벨 내림차순 → 난이도(헬>악몽>노말) → 하드코어 우선 → 먼저 기록한 순.
 * 등록 검증: 직업/난이도 화이트리스트, 레벨 1~99, 문자열 길이 제한 및 제어문자/꺾쇠 제거.
 */

var SHEET_ID = '1RYAaLZrKbjxfm2jtAeSBqFf7Ww-wrK1RKd9VYCkHPjI';
var SHEET_NAME = 'entries';
var HEADER = ['id', 'nickname', 'cls', 'level', 'diff', 'hc', 'alive', 'zone', 'act', 'score', 'createdAt'];
var CLASSES = ['warrior', 'mage', 'archer'];
var DIFFS = ['normal', 'nm', 'hell'];
var DIFF_BONUS = { normal: 0, nm: 300, hell: 800 };
var MAX_ROWS = 5000;

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADER);
  } else if (sh.getLastRow() === 0) {
    sh.appendRow(HEADER);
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
      cH = col('hc'), cA = col('alive'), cZ = col('zone'), cAct = col('act'), cS = col('score'), cT = col('createdAt');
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
      createdAt: String(r[cT] == null ? '' : r[cT])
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

    var nickname = clean_(data.nickname, 16) || '익명';
    var cls = CLASSES.indexOf(String(data.cls)) >= 0 ? String(data.cls) : '';
    if (!cls) return json_({ ok: false, error: '직업이 올바르지 않습니다.' });
    var level = Math.round(Number(data.level));
    if (!(level >= 1 && level <= 99)) return json_({ ok: false, error: '레벨은 1~99 사이여야 합니다.' });
    var diff = DIFFS.indexOf(String(data.diff)) >= 0 ? String(data.diff) : '';
    if (!diff) return json_({ ok: false, error: '난이도가 올바르지 않습니다.' });
    var hc = toBool_(data.hc);
    var alive = toBool_(data.alive);
    var zone = clean_(data.zone, 30) || '알 수 없는 구역';
    var act = clean_(data.act, 10) || 'act1';
    var id = clean_(data.id, 40) || ('H' + Date.now() + '-' + Math.floor(Math.random() * 900 + 100));

    var sh = sheet_();
    var v = sh.getDataRange().getValues();
    var rowIdx = -1;
    for (var i = 1; i < v.length; i++) {
      if (String(v[i][0]) === id) { rowIdx = i + 1; break; }
    }
    if (rowIdx < 0 && v.length >= MAX_ROWS) {
      return json_({ ok: false, error: '명예의 전당이 가득 찼습니다.' });
    }
    var createdAt = rowIdx > 0 ? String(v[rowIdx - 1][10] || nowIso_()) : nowIso_();
    var score = score_(level, diff, hc, alive);
    var row = [id, nickname, cls, level, diff, hc, alive, zone, act, score, createdAt];
    if (rowIdx > 0) {
      sh.getRange(rowIdx, 1, 1, HEADER.length).setValues([row]);
    } else {
      sh.appendRow(row);
    }
    var entries = readEntries_();
    var rank = 0;
    for (var k = 0; k < entries.length; k++) { if (entries[k].id === id) { rank = k + 1; break; } }
    return json_({
      ok: true,
      entry: { id: id, nickname: nickname, cls: cls, level: level, diff: diff, hc: !!hc, alive: !!alive, zone: zone, act: act, score: score, createdAt: createdAt },
      rank: rank,
      count: entries.length
    });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
