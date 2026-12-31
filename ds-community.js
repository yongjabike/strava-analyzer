/* 던전 슬래시 웹 커뮤니티 — 💬 실시간 채팅 + 📋 게시판 (hof.html · auction.html 공용)
   - 무료 Google Sheets + Apps Script(hof-backend.gs v10) 기반. 서버비 0원.
   - 사용법: 페이지에 <div id="dsCommMount" data-page="hof|auction"></div> 를 두고 이 스크립트를 불러온다.
   - 4초 자동 폴링(탭이 숨겨지면 정지 → 무료 할당량 절약), 닉네임은 pd:nick / ds_nick 공용 저장.
   - XSS 완전 차단: 사용자 글·닉네임·메시지는 오직 textContent 로만 DOM에 넣는다(innerHTML 미사용, 동적 HTML 문자열 없음).
   - 백엔드(hof-backend.gs v10)가 아직 재배포되지 않았으면(서버가 "알 수 없는 요청") 🟡 재배포 대기 안내와
     함께 로컬 미리보기로 화면을 그대로 써 볼 수 있다. 배포되면 새로고침 없이 자동으로 실서버에 연결된다. */
(function () {
  "use strict";

  var mount = document.getElementById("dsCommMount");
  if (!mount) return;

  /* 기존 hof.html·auction.html 의 GAS_URL 과 같은 배포 URL. 필요하면 data-gas-url / window.DS_GAS_URL 로 바꿀 수 있다. */
  var GAS_URL = mount.getAttribute("data-gas-url") || window.DS_GAS_URL ||
    "https://script.google.com/macros/s/AKfycbw3mW61-p-uqqit2TlrcfEoFi9VmwRHkKZYpZ7IC5u8qhnUYQVaqQaVYdsszP8PoQ4X/exec";
  var PAGE = mount.getAttribute("data-page") || (/auction/i.test(location.pathname) ? "auction" : "hof");
  var POLL_MS = 4000;
  var CHAT_LIMIT = 100;
  var BOARD_LIMIT = 50;
  var ROOMS = ["all", "hof", "auction"];
  var ROOM_LABEL = { all: "전체", hof: "전당", auction: "경매장" };
  var TAGS = ["자유", "거래", "질문", "자랑"];
  var TAG_CLS = { "자유": "free", "거래": "trade", "질문": "q", "자랑": "brag" };
  var MAX_NICK = 20, MAX_CHAT = 200, MAX_TITLE = 60, MAX_BODY = 1000, MAX_COMMENT = 300;
  var NICK_KEYS = ["pd:nick", "ds_nick"];
  var NICK_FALLBACK = "ds_auc_nick";   // 경매장 '내 거래' 닉네임과 자동 연동
  var PREVIEW_KEY = "ds_comm_preview_v1";
  var NOTICE_PENDING = "🟡 백엔드 배포 대기 중 — 새 커뮤니티 기능(hof-backend.gs v10)을 Google Apps Script에 붙여 넣고 「배포 → 배포 관리 → 새 버전」으로 배포하면 바로 연결돼요. 그전까지는 이 화면에서 로컬 미리보기로 써 볼 수 있어요.";
  var NOTICE_OFFLINE = "🔴 서버에 연결하지 못했어요. 잠시 후 자동으로 다시 시도합니다. 지금은 로컬 미리보기로 화면을 써 볼 수 있어요.";

  /* ---------- 작은 유틸 ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function trimStr(s) { return String(s == null ? "" : s).replace(/^\s+|\s+$/g, ""); }
  function normNick(s) { return trimStr(s).replace(/\s+/g, " ").slice(0, MAX_NICK); }
  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function fmtTime(ms) {
    if (!ms) return "";
    var d = new Date(ms);
    if (isNaN(d.getTime())) return "";
    return pad2(d.getMonth() + 1) + "." + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  /* 서버가 HTML 이스케이프해 저장한 텍스트를 '화면 표시용'으로만 되돌린다.
     이 결과는 오직 textContent 로만 넣으므로 HTML 로 해석되지 않는다(안전). */
  function plain(s) {
    return String(s == null ? "" : s)
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  }
  /* 서버(commBlocked_)와 같은 규칙 — 링크·스크립트·HTML 태그·on* 핸들러 차단 */
  function blocked(t) {
    var s = String(t == null ? "" : t);
    return /<\/?[a-zA-Z][a-zA-Z0-9-]*(\s[^<>]*)?\/?>/.test(s) ||
      /\bon[a-z]{2,}\s*=/i.test(s) ||
      /(javascript|vbscript|data)\s*:/i.test(s) ||
      /(https?:\/\/|www\.)\S+/i.test(s);
  }

  /* ---------- 닉네임 (pd:nick · ds_nick 공용, 경매장 ds_auc_nick 과 자동 연동) ---------- */
  function loadNick() {
    for (var i = 0; i < NICK_KEYS.length; i++) { var v = normNick(lsGet(NICK_KEYS[i])); if (v) return v; }
    return normNick(lsGet(NICK_FALLBACK));
  }
  function saveNick(n) {
    n = normNick(n);
    if (!n) return;
    lsSet(NICK_KEYS[0], n);
    lsSet(NICK_KEYS[1], n);
    var mine = document.getElementById("myNick");
    if (mine && !trimStr(mine.value)) mine.value = n;   // 경매장 '내 거래' 칸이 비어 있을 때만 채운다
  }

  /* ---------- 로컬 미리보기 저장소 (백엔드 재배포 전 화면 확인용) ---------- */
  var PV = { loaded: false, msgs: [], posts: [], comments: {} };
  function pvLoad() {
    if (PV.loaded) return;
    PV.loaded = true;
    try {
      var o = JSON.parse(lsGet(PREVIEW_KEY) || "null");
      if (o && typeof o === "object") {
        PV.msgs = Array.isArray(o.msgs) ? o.msgs.slice(-200) : [];
        PV.posts = Array.isArray(o.posts) ? o.posts.slice(0, 50) : [];
        PV.comments = (o.comments && typeof o.comments === "object" && !Array.isArray(o.comments)) ? o.comments : {};
      }
    } catch (e) {}
  }
  function pvSave() {
    try {
      localStorage.setItem(PREVIEW_KEY, JSON.stringify({
        msgs: PV.msgs.slice(-200), posts: PV.posts.slice(0, 50), comments: PV.comments
      }));
    } catch (e) {}
  }

  /* ---------- 상태 ---------- */
  var S = {
    tab: "chat",
    room: (PAGE === "auction") ? "auction" : "hof",
    nick: loadNick(),
    mode: "init",           // init | live | pending | offline
    msgs: [], ids: {}, lastTs: 0, chatLoaded: false,
    polling: null, pollBusy: false, sending: false,
    board: { posts: [], loaded: false, loading: false, filter: "전체", error: "" },
    detail: null
  };
  var W = { busy: false };

  /* ---------- 스타일 주입 ---------- */
  var CSS = ""
    + "#dsCommCard{margin-top:12px;background:linear-gradient(#161129,#0f0c1a);border:1px solid #3a2f50;border-radius:6px;"
    + "box-shadow:0 10px 30px rgba(0,0,0,.45);min-width:0;overflow:hidden;color:#efe2c8}"
    + "#dsCommCard .dsc-hd{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #2b2340;"
    + "background:linear-gradient(#221a36,#141022)}"
    + "#dsCommCard .dsc-hd h2{margin:0;font-size:13px;font-weight:normal;letter-spacing:1px;color:#ffe9a8;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + "#dsCommCard .dsc-conn{display:inline-flex;align-items:center;gap:5px;font-size:10px;color:#9d90b0;white-space:nowrap;flex:0 0 auto}"
    + "#dsCommCard .dsc-conn .dot{width:8px;height:8px;border-radius:50%;background:#7d7490;display:inline-block;flex:0 0 8px}"
    + "#dsCommCard .dsc-conn.live{color:#8fe0a0}#dsCommCard .dsc-conn.live .dot{background:#4fcf6a;box-shadow:0 0 6px #4fcf6a}"
    + "#dsCommCard .dsc-conn.pending{color:#ffd84a}#dsCommCard .dsc-conn.pending .dot{background:#ffd84a;box-shadow:0 0 6px #ffd84a}"
    + "#dsCommCard .dsc-conn.offline{color:#ff8a7a}#dsCommCard .dsc-conn.offline .dot{background:#ff5a48;box-shadow:0 0 6px #ff5a48}"
    + "#dsCommCard .dsc-tabs{display:flex;gap:4px;padding:8px 10px 0}"
    + "#dsCommCard .dsc-tab{flex:1 1 0;min-width:0;font-family:inherit;font-size:12px;min-height:40px;padding:6px 8px;border:1px solid #3a2f50;"
    + "border-bottom:0;border-radius:4px 4px 0 0;background:#161122;color:#b9adcc;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
    + "#dsCommCard .dsc-tab.on{color:#ffe9a8;background:#241c33;box-shadow:inset 0 -2px 0 #e8c07a}"
    + "#dsCommCard .dsc-tab .n{display:inline-block;font-size:10px;color:#9d90b0;margin-left:3px}"
    + "#dsCommCard .dsc-pane{border-top:1px solid #3a2f50;min-width:0}"
    + "#dsCommCard .dsc-pane.hidden,.dsc-modal.hidden{display:none}"
    + "#dsCommCard .dsc-chat-top{display:flex;align-items:center;gap:6px;padding:8px 10px 4px;flex-wrap:wrap;min-width:0}"
    + "#dsCommCard .dsc-nickwrap{display:flex;align-items:center;gap:5px;flex:1 1 170px;min-width:0}"
    + "#dsCommCard .dsc-nickwrap span{font-size:10px;color:#9d90b0;flex:0 0 auto}"
    + "#dsCommCard .dsc-rooms{display:flex;gap:4px;flex:0 0 auto}"
    + "#dsCommCard .dsc-chip{font-family:inherit;font-size:11px;min-height:34px;padding:4px 10px;border-radius:16px;border:1px solid #3a2f50;"
    + "background:#1a1428;color:#b9adc8;cursor:pointer;white-space:nowrap}"
    + "#dsCommCard .dsc-chip.on{border-color:#ffd84a;background:linear-gradient(#3a2c18,#1d1610);color:#ffe9a8;box-shadow:0 0 8px rgba(255,220,120,.2)}"
    + "#dsCommCard input.dsc-input,.dsc-modal input.dsc-input,.dsc-modal select,.dsc-modal textarea{font-family:inherit;font-size:12px;min-height:38px;padding:7px 8px;"
    + "border:1px solid #3a2f50;border-radius:3px;background:#0f0c1a;color:#efe2c8;outline:none;min-width:0}"
    + "#dsCommCard input.dsc-input:focus,.dsc-modal input.dsc-input:focus,.dsc-modal select:focus,.dsc-modal textarea:focus{border-color:#ffd84a}"
    + "#dsCommCard .dsc-nickwrap input{flex:1;width:auto;min-width:0;min-height:36px}"
    + "#dsCommCard .dsc-notice{font-size:10.5px;line-height:1.55;color:#ffe08a;background:#231b10;border:1px solid #6a5420;border-radius:4px;padding:6px 9px;margin:6px 10px 0}"
    + "#dsCommCard .dsc-notice.hidden{display:none}"
    + "#dsCommCard .dsc-chat-list{height:clamp(200px,40vh,320px);overflow-y:auto;overflow-x:hidden;padding:6px 10px;display:flex;flex-direction:column;gap:5px;"
    + "-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:rgba(8,6,14,.45)}"
    + "#dsCommCard .dsc-empty{font-size:11px;color:#9d90b0;text-align:center;padding:18px 10px;border:1px dashed #3a2f50;border-radius:4px;line-height:1.7;margin:auto 0}"
    + "#dsCommCard .dsc-empty.small{padding:10px 8px;font-size:10.5px}"
    + "#dsCommCard .dsc-empty.err,.dsc-modal .dsc-empty.err{color:#ff8a7a}"
    + "#dsCommCard .dsc-msg{display:flex;flex-direction:column;gap:1px;max-width:100%;min-width:0;padding:5px 8px;border:1px solid #2b2340;border-radius:4px;"
    + "background:linear-gradient(#191327,#12101c);align-self:flex-start}"
    + "#dsCommCard .dsc-msg.mine{border-color:#8a7440;background:linear-gradient(#2a2113,#17120c);align-self:flex-end;box-shadow:inset 0 0 10px rgba(232,192,122,.12)}"
    + "#dsCommCard .dsc-mhead{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:10px;line-height:1.3;min-width:0}"
    + "#dsCommCard .dsc-nick{color:#ffe9a8;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    + "#dsCommCard .dsc-msg.mine .dsc-nick{color:#ffd88a}"
    + "#dsCommCard .dsc-me{font-size:8.5px;padding:0 4px;border-radius:2px;border:1px solid #8a7440;color:#ffe9a8}"
    + "#dsCommCard .dsc-roombadge{font-size:8.5px;padding:0 4px;border-radius:2px;border:1px solid #3a4a66;color:#9fc0f0}"
    + "#dsCommCard .dsc-roombadge.r-all{border-color:#6a5420;color:#ffd88a}"
    + "#dsCommCard .dsc-roombadge.r-auction{border-color:#2f6a3a;color:#9fe8b0}"
    + "#dsCommCard .dsc-time{color:#6f6582;font-size:9.5px}"
    + "#dsCommCard .dsc-text{font-size:12px;line-height:1.5;color:#efe2c8;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;min-width:0;max-width:100%}"
    + "#dsCommCard .dsc-chat-msg{font-size:10.5px;min-height:15px;line-height:1.4;margin:2px 10px 0;color:#9d90b0}"
    + "#dsCommCard .dsc-chat-msg.err,.dsc-modal .dsc-msg.err{color:#ff8a7a}"
    + "#dsCommCard .dsc-chat-msg.ok,.dsc-modal .dsc-msg.ok{color:#8fe0a0}"
    + "#dsCommCard .dsc-chat-form{display:flex;gap:6px;align-items:center;padding:6px 10px 10px;min-width:0}"
    + "#dsCommCard .dsc-chat-form input{flex:1 1 auto;width:auto;min-width:0}"
    + "#dsCommCard .dsc-send{flex:0 0 auto;font-family:inherit;font-size:12px;min-height:38px;padding:6px 14px;border-radius:4px;cursor:pointer;"
    + "border:1px solid #ffb45a;background:linear-gradient(#ff9a3c,#c9541a);color:#fff;white-space:nowrap}"
    + "#dsCommCard .dsc-send:disabled{filter:saturate(.3) brightness(.7);cursor:default}"
    + "#dsCommCard .dsc-send:active{transform:scale(.98)}"
    + "#dsCommCard .dsc-board-top{display:flex;align-items:center;gap:6px;padding:8px 10px 4px;flex-wrap:wrap;min-width:0}"
    + "#dsCommCard .dsc-tagchips{display:flex;gap:4px;flex:1 1 0;min-width:0;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}"
    + "#dsCommCard .dsc-tagchips::-webkit-scrollbar{display:none}"
    + "#dsCommCard .dsc-writebtn,#dsCommCard .dsc-refreshbtn{flex:0 0 auto;font-family:inherit;font-size:11px;min-height:36px;padding:5px 10px;border-radius:4px;cursor:pointer;"
    + "border:1px solid #5a4670;background:linear-gradient(#241c38,#171126);color:#e8ddc8;white-space:nowrap}"
    + "#dsCommCard .dsc-writebtn{border-color:#ffd84a;background:linear-gradient(#4a3320,#241812);color:#ffe9a8}"
    + "#dsCommCard .dsc-board-list{display:flex;flex-direction:column;gap:5px;padding:6px 10px 10px;min-width:0}"
    + "#dsCommCard .dsc-post{display:block;width:100%;text-align:left;font-family:inherit;cursor:pointer;border:1px solid #2b2340;border-radius:4px;"
    + "background:linear-gradient(#191327,#12101c);padding:7px 8px;min-width:0;color:#efe2c8}"
    + "#dsCommCard .dsc-post:active{transform:scale(.995)}"
    + "#dsCommCard .dsc-post-top{display:flex;align-items:center;gap:5px;min-width:0}"
    + "#dsCommCard .dsc-post-title{font-size:12px;color:#ffe9a8;line-height:1.35;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}"
    + "#dsCommCard .dsc-post-sub{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:9.5px;color:#9d90b0;margin-top:3px}"
    + "#dsCommCard .dsc-post-likes{color:#ffd88a}#dsCommCard .dsc-post-cmts{color:#9fc0f0}"
    + "#dsCommCard .dsc-tag{display:inline-block;font-size:9px;line-height:1.5;padding:0 5px;border-radius:2px;border:1px solid #3a2f50;white-space:nowrap;flex:0 0 auto}"
    + "#dsCommCard .dsc-tag.t-free,.dsc-modal .dsc-tag.t-free{color:#b9c9e8;border-color:#3c4a66;background:#12182a}"
    + "#dsCommCard .dsc-tag.t-trade,.dsc-modal .dsc-tag.t-trade{color:#ffd88a;border-color:#7a6420;background:#241d0e}"
    + "#dsCommCard .dsc-tag.t-q,.dsc-modal .dsc-tag.t-q{color:#9fc0f0;border-color:#3b5f9f;background:#101a2c}"
    + "#dsCommCard .dsc-tag.t-brag,.dsc-modal .dsc-tag.t-brag{color:#9fe8b0;border-color:#2f6a3a;background:#0f1e14}"
    /* ---------- 모달 (본문 끝 body 에 붙는다) ---------- */
    + ".dsc-modal{position:fixed;inset:0;z-index:120;background:rgba(4,3,8,.82);display:flex;align-items:center;justify-content:center;padding:10px}"
    + ".dsc-modal.hidden{display:none}"
    + ".dsc-modal .dsc-box{width:100%;max-width:520px;max-height:92vh;overflow-y:auto;overflow-x:hidden;background:linear-gradient(#161129,#0f0c1a);"
    + "border:1px solid #3a2f50;border-radius:8px;box-shadow:0 16px 40px rgba(0,0,0,.6);color:#efe2c8;min-width:0}"
    + ".dsc-modal .dsc-mh{display:flex;align-items:center;gap:8px;padding:9px 11px;border-bottom:1px solid #2b2340;background:linear-gradient(#221a36,#141022);border-radius:8px 8px 0 0;position:sticky;top:0;z-index:2}"
    + ".dsc-modal .dsc-mh h3{margin:0;font-size:13px;font-weight:normal;color:#ffe9a8;flex:1;min-width:0;letter-spacing:.5px}"
    + ".dsc-modal .dsc-x{font-family:inherit;font-size:11px;min-height:34px;padding:4px 10px;border-radius:4px;border:1px solid #5a4670;"
    + "background:linear-gradient(#241c38,#171126);color:#e8ddc8;cursor:pointer}"
    + ".dsc-modal .dsc-mbd{padding:10px 11px;min-width:0}"
    + ".dsc-modal .dsc-field{display:block;margin-bottom:8px;min-width:0}"
    + ".dsc-modal .dsc-lbl{display:flex;justify-content:space-between;gap:6px;font-size:10px;color:#9d90b0;margin-bottom:3px}"
    + ".dsc-modal .dsc-lbl i{font-style:normal;color:#6f6582}"
    + ".dsc-modal .dsc-field input,.dsc-modal .dsc-field select,.dsc-modal .dsc-field textarea{width:100%;display:block}"
    + ".dsc-modal textarea{resize:vertical;line-height:1.5}"
    + ".dsc-modal .dsc-row2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:0 8px}"
    + "@media (max-width:380px){.dsc-modal .dsc-row2{grid-template-columns:1fr}}"
    + ".dsc-modal .dsc-msg{font-size:10.5px;min-height:15px;line-height:1.4;margin:2px 0 8px;color:#9d90b0}"
    + ".dsc-modal .dsc-mbtns{display:flex;gap:6px;justify-content:flex-end}"
    + ".dsc-modal .dsc-mbtns button{font-family:inherit;font-size:12px;min-height:42px;padding:6px 14px;border-radius:5px;cursor:pointer;"
    + "border:1px solid #5a4670;background:linear-gradient(#241c38,#171126);color:#e8ddc8}"
    + ".dsc-modal .dsc-mbtns .dsc-primary{border-color:#ffb45a;background:linear-gradient(#ff9a3c,#c9541a);color:#fff;flex:1}"
    + ".dsc-modal .dsc-mbtns .dsc-primary:disabled{filter:saturate(.3) brightness(.7);cursor:default}"
    + ".dsc-modal .dsc-pd-meta{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:10px;color:#9d90b0}"
    + ".dsc-modal .dsc-pd-title{margin:6px 0 4px;font-size:14px;font-weight:normal;color:#ffe9a8;line-height:1.4;word-break:break-word}"
    + ".dsc-modal .dsc-pd-body{font-size:12px;line-height:1.65;color:#e6d9c2;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;"
    + "border-top:1px dashed #2b2340;border-bottom:1px dashed #2b2340;padding:8px 0;margin-bottom:8px;min-height:36px}"
    + ".dsc-modal .dsc-pd-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}"
    + ".dsc-modal .dsc-like{font-family:inherit;font-size:11.5px;min-height:36px;padding:5px 12px;border-radius:18px;cursor:pointer;"
    + "border:1px solid #8a7440;background:linear-gradient(#2a2113,#17120c);color:#ffe9a8;white-space:nowrap}"
    + ".dsc-modal .dsc-like b{font-weight:normal;color:#ffd84a}"
    + ".dsc-modal .dsc-like:active{transform:scale(.97)}"
    + ".dsc-modal .dsc-cmts-hd{font-size:11px;color:#ffe9a8;letter-spacing:.4px;margin:4px 0 5px;padding-bottom:3px;border-bottom:1px dashed #2b2340}"
    + ".dsc-modal .dsc-cmts{display:flex;flex-direction:column;gap:5px;max-height:240px;overflow-y:auto;overflow-x:hidden;margin-bottom:8px;min-width:0}"
    + ".dsc-modal .dsc-cmt{border:1px solid #2b2340;border-radius:4px;background:#141021;padding:5px 7px;min-width:0}"
    + ".dsc-modal .dsc-cmt-h{display:flex;align-items:center;gap:6px;font-size:10px;line-height:1.3}"
    + ".dsc-modal .dsc-cmt-nick{color:#ffe9a8}.dsc-modal .dsc-cmt-time{color:#6f6582;font-size:9.5px}"
    + ".dsc-modal .dsc-cmt-text{font-size:11.5px;line-height:1.5;color:#e6d9c2;white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;margin-top:2px}"
    + ".dsc-modal .dsc-cmt-form{display:flex;gap:6px;align-items:center;min-width:0}"
    + ".dsc-modal .dsc-cmt-form input{flex:1 1 auto;width:auto;min-width:0}"
    + ".dsc-modal .dsc-cmt-form button{flex:0 0 auto;font-family:inherit;font-size:12px;min-height:38px;padding:6px 14px;border-radius:4px;cursor:pointer;"
    + "border:1px solid #ffb45a;background:linear-gradient(#ff9a3c,#c9541a);color:#fff;white-space:nowrap}";

  /* ---------- 정적 골격 (사용자 데이터 없음 — 데이터는 모두 textContent 로만 넣는다) ---------- */
  var SKELETON = ""
    + '<section id="dsCommCard" aria-label="커뮤니티 (실시간 채팅 · 게시판)">'
    + '  <div class="dsc-hd"><h2>💬 커뮤니티</h2>'
    + '    <span class="dsc-conn" id="dscConn"><i class="dot"></i><span id="dscConnTxt">연결 중…</span></span></div>'
    + '  <div class="dsc-tabs" role="tablist" aria-label="커뮤니티 메뉴">'
    + '    <button type="button" class="dsc-tab on" role="tab" data-dsc-tab="chat">💬 실시간 채팅</button>'
    + '    <button type="button" class="dsc-tab" role="tab" data-dsc-tab="board">📋 게시판</button>'
    + '  </div>'
    + '  <div class="dsc-pane" id="dscPaneChat">'
    + '    <div class="dsc-chat-top">'
    + '      <label class="dsc-nickwrap"><span>닉네임</span>'
    + '        <input id="dscNick" class="dsc-input" type="text" maxlength="20" placeholder="게임 닉네임" autocomplete="off" spellcheck="false"></label>'
    + '      <div class="dsc-rooms" id="dscRooms" role="tablist" aria-label="채팅 방">'
    + '        <button type="button" class="dsc-chip" data-room="all">전체</button>'
    + '        <button type="button" class="dsc-chip" data-room="hof">전당</button>'
    + '        <button type="button" class="dsc-chip" data-room="auction">경매장</button>'
    + '      </div>'
    + '    </div>'
    + '    <div class="dsc-notice hidden" id="dscChatNotice"></div>'
    + '    <div class="dsc-chat-list" id="dscChatList" role="log" aria-live="polite" aria-label="채팅 메시지"></div>'
    + '    <p class="dsc-chat-msg" id="dscChatMsg" role="status"></p>'
    + '    <div class="dsc-chat-form">'
    + '      <input id="dscChatInput" class="dsc-input" type="text" maxlength="200" placeholder="메시지 입력 (Enter 전송 · 200자)" autocomplete="off" enterkeyhint="send">'
    + '      <button type="button" class="dsc-send" id="dscChatSend">전송</button>'
    + '    </div>'
    + '  </div>'
    + '  <div class="dsc-pane hidden" id="dscPaneBoard">'
    + '    <div class="dsc-board-top">'
    + '      <div class="dsc-tagchips" id="dscTagChips" role="tablist" aria-label="게시판 태그">'
    + '        <button type="button" class="dsc-chip on" data-tag="전체">전체</button>'
    + '        <button type="button" class="dsc-chip" data-tag="자유">자유</button>'
    + '        <button type="button" class="dsc-chip" data-tag="거래">거래</button>'
    + '        <button type="button" class="dsc-chip" data-tag="질문">질문</button>'
    + '        <button type="button" class="dsc-chip" data-tag="자랑">자랑</button>'
    + '      </div>'
    + '      <button type="button" class="dsc-refreshbtn" id="dscBoardReload" title="새로고침">↻</button>'
    + '      <button type="button" class="dsc-writebtn" id="dscWriteBtn">✏️ 글쓰기</button>'
    + '    </div>'
    + '    <div class="dsc-notice hidden" id="dscBoardNotice"></div>'
    + '    <div class="dsc-board-list" id="dscBoardList"></div>'
    + '  </div>'
    + '</section>';

  var MODALS = ""
    + '<div class="dsc-modal hidden" id="dscWriteModal" role="dialog" aria-modal="true" aria-label="새 글 쓰기">'
    + '  <div class="dsc-box">'
    + '    <div class="dsc-mh"><h3>✏️ 새 글 쓰기</h3><button type="button" class="dsc-x" id="dscWriteClose">닫기</button></div>'
    + '    <div class="dsc-mbd">'
    + '      <div class="dsc-row2">'
    + '        <label class="dsc-field"><span class="dsc-lbl"><span>닉네임</span></span>'
    + '          <input id="dscWNick" class="dsc-input" type="text" maxlength="20" placeholder="게임 닉네임" autocomplete="off" spellcheck="false"></label>'
    + '        <label class="dsc-field"><span class="dsc-lbl"><span>태그</span></span>'
    + '          <select id="dscWTag"><option value="자유">자유</option><option value="거래">거래</option><option value="질문">질문</option><option value="자랑">자랑</option></select></label>'
    + '      </div>'
    + '      <label class="dsc-field"><span class="dsc-lbl"><span>제목</span><i id="dscWTitleCnt">0/60</i></span>'
    + '        <input id="dscWTitle" class="dsc-input" type="text" maxlength="60" placeholder="제목 (60자)" autocomplete="off"></label>'
    + '      <label class="dsc-field"><span class="dsc-lbl"><span>내용</span><i id="dscWBodyCnt">0/1000</i></span>'
    + '        <textarea id="dscWBody" rows="5" maxlength="1000" placeholder="내용을 입력하세요 (1000자)"></textarea></label>'
    + '      <p class="dsc-msg" id="dscWMsg" role="status"></p>'
    + '      <div class="dsc-mbtns"><button type="button" id="dscWCancel">취소</button><button type="button" class="dsc-primary" id="dscWSubmit">📋 등록</button></div>'
    + '    </div>'
    + '  </div>'
    + '</div>'
    + '<div class="dsc-modal hidden" id="dscPostModal" role="dialog" aria-modal="true" aria-label="게시글 상세">'
    + '  <div class="dsc-box">'
    + '    <div class="dsc-mh"><h3>📋 게시글</h3><button type="button" class="dsc-x" id="dscPDClose">닫기</button></div>'
    + '    <div class="dsc-mbd">'
    + '      <div class="dsc-pd-meta"><span id="dscPDTag" class="dsc-tag"></span><span id="dscPDNick"></span><span id="dscPDTime"></span></div>'
    + '      <h4 id="dscPDTitle" class="dsc-pd-title"></h4>'
    + '      <div id="dscPDBody" class="dsc-pd-body"></div>'
    + '      <div class="dsc-pd-actions"><button type="button" class="dsc-like" id="dscPDLike">👍 좋아요 <b id="dscPDLikeN">0</b></button>'
    + '        <span class="dsc-msg" id="dscPDMsg" role="status" style="margin:0"></span></div>'
    + '      <div class="dsc-cmts-hd">💬 댓글 <span id="dscPDCmtN">0</span></div>'
    + '      <div id="dscPDComments" class="dsc-cmts"></div>'
    + '      <div class="dsc-cmt-form">'
    + '        <input id="dscPDCmtInput" class="dsc-input" type="text" maxlength="300" placeholder="댓글 입력 (Enter 등록 · 300자)" autocomplete="off" enterkeyhint="send">'
    + '        <button type="button" id="dscPDCmtSend">등록</button>'
    + '      </div>'
    + '      <p class="dsc-msg" id="dscPDCmtMsg" role="status"></p>'
    + '    </div>'
    + '  </div>'
    + '</div>';

  /* ---------- 주입 ---------- */
  (function inject() {
    var st = document.createElement("style");
    st.id = "dsCommStyle";
    st.textContent = CSS;
    document.head.appendChild(st);
    mount.innerHTML = SKELETON;
    var wrap = document.createElement("div");
    wrap.innerHTML = MODALS;
    while (wrap.firstChild) document.body.appendChild(wrap.firstChild);
    // 상단 버튼에 '💬 커뮤니티' 바로가기 추가
    var topBtns = document.querySelector("header.top .topBtns");
    if (topBtns && !document.getElementById("btnDsCommTop")) {
      var a = document.createElement("a");
      a.className = "btn";
      a.id = "btnDsCommTop";
      a.href = "#dsCommCard";
      a.style.borderColor = "#8a7440";
      a.style.color = "#ffe9a8";
      a.textContent = "💬 커뮤니티";
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        try { document.getElementById("dsCommCard").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
        if (S.tab !== "chat") switchTab("chat");
      });
      topBtns.appendChild(a);
    }
  })();

  /* ---------- API ---------- */
  function requestJson(url, opts, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = null;
      if (ctrl) timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000);
      var o = {};
      if (opts) for (var k in opts) if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];
      if (ctrl) o.signal = ctrl.signal;
      fetch(url, o).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      }).then(function (txt) {
        var data;
        try { data = JSON.parse(txt); } catch (e) { reject(new Error("bad response")); return; }
        resolve(data);
      }).catch(function (err) {
        if (err && err.name === "AbortError") reject(new Error("timeout"));
        else reject(err);
      }).then(function () { if (timer) clearTimeout(timer); });
    });
  }
  function apiGet(params) {
    var qs = [];
    for (var k in params) {
      if (Object.prototype.hasOwnProperty.call(params, k) && params[k] !== "" && params[k] !== null && params[k] !== undefined) {
        qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(params[k]));
      }
    }
    qs.push("_=" + Date.now());
    return requestJson(GAS_URL + "?" + qs.join("&"), { cache: "no-store" }, 15000);
  }
  function apiPost(body) {
    return requestJson(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    }, 20000);
  }
  /* 구버전 배포(아직 커뮤니티 액션이 없는 v8 등)가 "알 수 없는 요청" 을 돌려주면 재배포 대기로 본다 */
  function isPendingErr(data) {
    if (!data || data.ok) return false;
    var e = String(data.error || "");
    return /알 수 없는 요청|지원하지 않는 요청|not found|unknown action/i.test(e);
  }

  /* ---------- 연결 상태 ---------- */
  function updateNotices() {
    var txt = S.mode === "pending" ? NOTICE_PENDING : S.mode === "offline" ? NOTICE_OFFLINE : "";
    ["dscChatNotice", "dscBoardNotice"].forEach(function (id) {
      var n = $(id);
      if (!n) return;
      n.textContent = txt;
      n.classList.toggle("hidden", !txt);
    });
  }
  function setMode(m) {
    var changed = S.mode !== m;
    S.mode = m;
    var conn = $("dscConn");
    conn.className = "dsc-conn " + (m === "live" ? "live" : m === "pending" ? "pending" : "offline");
    conn.setAttribute("data-mode", m);
    $("dscConnTxt").textContent = m === "live" ? "연결" : m === "pending" ? "재배포 대기" : (m === "init" ? "연결 중…" : "연결 안 됨");
    updateNotices();
    if (changed) {
      if (S.tab === "chat") renderChat(false);
      else renderBoard();
    }
  }

  /* ---------- 채팅 ---------- */
  function normMsg(m) {
    m = m || {};
    var tsMs = Number(m.tsMs) || Date.parse(m.ts) || 0;
    var room = ROOMS.indexOf(m.room) >= 0 ? m.room : "all";
    return {
      id: String(m.id || ("x" + tsMs + "-" + Math.floor(Math.random() * 100000))),
      ts: String(m.ts || ""), tsMs: tsMs, nick: String(m.nick || "익명"), room: room, text: String(m.text || "")
    };
  }
  function roomMatch(room, filter) {
    if (filter === "all") return true;
    if (room === "all") return true;
    return room === filter;
  }
  function isMe(nick) {
    return !!(S.nick && String(nick || "").toLowerCase() === S.nick.toLowerCase());
  }
  function addMessages(list) {
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      var m = normMsg(list[i]);
      if (S.ids[m.id]) continue;
      S.ids[m.id] = true;
      S.msgs.push(m);
      if (m.tsMs > S.lastTs) S.lastTs = m.tsMs;
      changed = true;
    }
    if (changed) {
      S.msgs.sort(function (a, b) { return a.tsMs - b.tsMs; });
      if (S.msgs.length > 300) S.msgs = S.msgs.slice(S.msgs.length - 300);
    }
    return changed;
  }
  function msgEl(m) {
    var row = el("div", "dsc-msg" + (isMe(m.nick) ? " mine" : ""));
    var head = el("div", "dsc-mhead");
    head.appendChild(el("span", "dsc-nick", plain(m.nick)));
    if (isMe(m.nick)) head.appendChild(el("span", "dsc-me", "나"));
    if (m.room !== S.room) head.appendChild(el("span", "dsc-roombadge r-" + m.room, ROOM_LABEL[m.room] || m.room));
    head.appendChild(el("span", "dsc-time", fmtTime(m.tsMs)));
    row.appendChild(head);
    row.appendChild(el("div", "dsc-text", plain(m.text)));
    return row;
  }
  function renderChat(forceBottom) {
    var list = $("dscChatList");
    var nearBottom = (list.scrollHeight - list.scrollTop - list.clientHeight) < 70;
    var src;
    if (S.mode === "live") src = S.msgs;
    else { pvLoad(); src = PV.msgs.map(normMsg); }
    var shown = src.filter(function (m) { return roomMatch(m.room, S.room); });
    clear(list);
    if (!shown.length) {
      list.appendChild(el("div", "dsc-empty", S.mode === "live"
        ? "아직 대화가 없어요. 첫 메시지를 남겨 보세요!"
        : "미리보기 모드 — 아직 메시지가 없어요. 메시지를 보내 화면을 확인해 보세요."));
      return;
    }
    var frag = document.createDocumentFragment();
    shown.forEach(function (m) { frag.appendChild(msgEl(m)); });
    list.appendChild(frag);
    if (forceBottom || nearBottom) list.scrollTop = list.scrollHeight;
  }
  function chatMsg(t, kind) {
    var n = $("dscChatMsg");
    n.textContent = t || "";
    n.className = "dsc-chat-msg" + (kind ? " " + kind : "");
  }
  function pushLocalMsg(nick, room, text) {
    pvLoad();
    var tsMs = Date.now();
    var m = { id: "PV" + tsMs + "-" + Math.floor(Math.random() * 9000 + 1000), ts: new Date(tsMs).toISOString(), tsMs: tsMs, nick: nick, room: room, text: text };
    PV.msgs.push(m);
    if (PV.msgs.length > 200) PV.msgs = PV.msgs.slice(-200);
    pvSave();
  }
  function pollChat() {
    if (S.pollBusy) return;
    S.pollBusy = true;
    var params = { action: "chat_list", limit: CHAT_LIMIT };
    if (S.lastTs > 0) params.since = S.lastTs;
    apiGet(params).then(function (data) {
      S.pollBusy = false;
      if (data && data.ok) {
        var list = Array.isArray(data.messages) ? data.messages : [];
        if (!S.chatLoaded) {
          S.msgs = []; S.ids = {}; S.lastTs = 0; S.chatLoaded = true;
          addMessages(list);
        } else if (addMessages(list)) {
          if (S.tab === "chat") renderChat(true);
        }
        setMode("live");
        if (S.tab === "chat") renderChat(false);
      } else if (isPendingErr(data)) {
        pvLoad(); setMode("pending");
      } else {
        setMode("offline");
      }
    }).catch(function () {
      S.pollBusy = false;
      pvLoad(); setMode("offline");
    });
  }
  function startPolling() {
    stopPolling();
    S.polling = setInterval(function () {
      if (document.hidden) return;       // 탭이 숨겨지면 폴링 정지 → 무료 할당량 절약
      if (S.tab !== "chat") return;
      pollChat();
    }, POLL_MS);
  }
  function stopPolling() {
    if (S.polling) { clearInterval(S.polling); S.polling = null; }
  }
  function setSendBusy(b) {
    S.sending = !!b;
    var btn = $("dscChatSend");
    btn.disabled = !!b;
    btn.textContent = b ? "…" : "전송";
  }
  function sendChat() {
    if (S.sending) return;
    var input = $("dscChatInput");
    var text = trimStr(input.value).replace(/\s+/g, " ");
    var nick = normNick($("dscNick").value || S.nick);
    if (!nick) { chatMsg("닉네임을 먼저 입력해 주세요.", "err"); try { $("dscNick").focus(); } catch (e) {} return; }
    if (S.nick !== nick) { S.nick = nick; saveNick(nick); }
    if (!text) { chatMsg("메시지를 입력해 주세요.", "err"); return; }
    if (text.length > MAX_CHAT) { chatMsg("메시지는 200자까지 보낼 수 있어요.", "err"); return; }
    if (blocked(text) || blocked(nick)) { chatMsg("링크·스크립트·HTML 이 포함된 내용은 보낼 수 없어요.", "err"); return; }
    chatMsg("");
    if (S.mode !== "live") {          // 미리보기 모드
      pushLocalMsg(nick, S.room, text);
      input.value = "";
      renderChat(true);
      return;
    }
    setSendBusy(true);
    apiPost({ action: "chat_send", nick: nick, room: S.room, text: text }).then(function (data) {
      setSendBusy(false);
      if (data && data.ok && data.message) {
        S.chatLoaded = true;
        addMessages([data.message]);
        input.value = "";
        chatMsg("");
        renderChat(true);
      } else if (isPendingErr(data)) {
        pvLoad(); setMode("pending");
        pushLocalMsg(nick, S.room, text);
        input.value = "";
        renderChat(true);
      } else {
        chatMsg((data && data.error) || "메시지를 보내지 못했어요.", "err");
      }
    }).catch(function () {
      setSendBusy(false);
      pvLoad(); setMode("offline");
      pushLocalMsg(nick, S.room, text);
      input.value = "";
      renderChat(true);
    });
  }

  /* ---------- 게시판 ---------- */
  function normPost(p) {
    p = p || {};
    var tsMs = Number(p.tsMs) || Date.parse(p.ts) || 0;
    return {
      id: String(p.id || ""), ts: String(p.ts || ""), tsMs: tsMs, nick: String(p.nick || "익명"),
      tag: TAGS.indexOf(p.tag) >= 0 ? p.tag : "자유", title: String(p.title || ""), body: String(p.body || ""),
      likes: Math.max(0, Math.round(Number(p.likes) || 0)), commentCount: Math.max(0, Math.round(Number(p.commentCount) || 0))
    };
  }
  function normComment(c) {
    c = c || {};
    return {
      id: String(c.id || ""), postId: String(c.postId || ""), ts: String(c.ts || ""),
      tsMs: Number(c.tsMs) || Date.parse(c.ts) || 0, nick: String(c.nick || "익명"), text: String(c.text || "")
    };
  }
  function previewPosts() { pvLoad(); return PV.posts.map(normPost); }
  function previewComments(postId) { pvLoad(); return (PV.comments[postId] || []).map(normComment); }
  function syncPost(p) {
    for (var i = 0; i < S.board.posts.length; i++) {
      if (S.board.posts[i].id === p.id) {
        S.board.posts[i].likes = p.likes;
        S.board.posts[i].commentCount = p.commentCount;
        return;
      }
    }
  }
  function loadBoard(force) {
    if (S.board.loading) return;
    if (S.board.loaded && !force) { renderBoard(); return; }
    S.board.loading = true;
    S.board.error = "";
    renderBoard();
    apiGet({ action: "board_list", limit: BOARD_LIMIT }).then(function (data) {
      S.board.loading = false;
      if (data && data.ok) {
        S.board.posts = (data.posts || []).map(normPost);
        S.board.loaded = true;
        setMode("live");
        if (S.tab === "board") renderBoard();
      } else if (isPendingErr(data)) {
        pvLoad(); setMode("pending");
      } else {
        S.board.error = (data && data.error) || "게시판을 불러오지 못했어요.";
        if (S.tab === "board") renderBoard();
      }
    }).catch(function () {
      S.board.loading = false;
      pvLoad(); setMode("offline");
    });
  }
  function postItem(p) {
    var it = el("button", "dsc-post");
    it.type = "button";
    it.setAttribute("data-post-id", p.id);
    var top = el("div", "dsc-post-top");
    top.appendChild(el("span", "dsc-tag t-" + (TAG_CLS[p.tag] || "free"), p.tag));
    top.appendChild(el("span", "dsc-post-title", plain(p.title)));
    it.appendChild(top);
    var sub = el("div", "dsc-post-sub");
    sub.appendChild(el("span", "dsc-post-nick", plain(p.nick)));
    sub.appendChild(el("span", "dsc-post-time", fmtTime(p.tsMs)));
    sub.appendChild(el("span", "dsc-post-likes", "👍 " + p.likes));
    sub.appendChild(el("span", "dsc-post-cmts", "💬 " + p.commentCount));
    it.appendChild(sub);
    it.addEventListener("click", function () { openPost(p.id); });
    return it;
  }
  function renderBoard() {
    var box = $("dscBoardList");
    clear(box);
    var src = S.mode === "live" ? S.board.posts : previewPosts();
    if (S.mode === "live" && S.board.loading && !src.length) {
      box.appendChild(el("div", "dsc-empty", "게시판을 불러오는 중…"));
      return;
    }
    if (S.mode === "live" && S.board.error && !src.length) {
      box.appendChild(el("div", "dsc-empty err", S.board.error));
      return;
    }
    var shown = src.filter(function (p) { return S.board.filter === "전체" || p.tag === S.board.filter; });
    if (!shown.length) {
      box.appendChild(el("div", "dsc-empty", S.board.filter === "전체"
        ? (S.mode === "live" ? "아직 게시글이 없어요. 첫 글을 써 보세요!" : "미리보기 게시판 — 아직 글이 없어요. ✏️ 글쓰기로 화면을 확인해 보세요.")
        : "‘" + S.board.filter + "’ 태그의 글이 없어요."));
      return;
    }
    var frag = document.createDocumentFragment();
    shown.forEach(function (p) { frag.appendChild(postItem(p)); });
    box.appendChild(frag);
  }
  function fetchDetail(id) {
    apiGet({ action: "board_list", postId: id }).then(function (data) {
      if (!S.detail || S.detail.id !== id) return;
      S.detail.loading = false;
      if (data && data.ok && data.post) {
        S.detail.post = normPost(data.post);
        S.detail.comments = (data.comments || []).map(normComment);
        syncPost(S.detail.post);
      } else if (isPendingErr(data)) {
        pvLoad(); setMode("pending");
        S.detail.comments = previewComments(id);
      } else {
        S.detail.err = (data && data.error) || "글을 불러오지 못했어요.";
      }
      renderDetail();
    }).catch(function () {
      if (!S.detail || S.detail.id !== id) return;
      S.detail.loading = false;
      setMode("offline");
      S.detail.comments = previewComments(id);
      renderDetail();
    });
  }
  function openPost(id) {
    var src = S.mode === "live" ? S.board.posts : previewPosts();
    var post = null;
    for (var i = 0; i < src.length; i++) if (src[i].id === id) { post = src[i]; break; }
    if (!post) return;
    S.detail = { id: id, post: post, comments: [], loading: S.mode === "live", err: "", busy: false };
    pdMsg(""); pdCmtMsg("");
    $("dscPDCmtInput").value = "";
    $("dscPostModal").classList.remove("hidden");
    renderDetail();
    if (S.mode === "live") fetchDetail(id);
    else { S.detail.comments = previewComments(id); renderDetail(); }
  }
  function closePost() {
    S.detail = null;
    $("dscPostModal").classList.add("hidden");
  }
  function pdMsg(t, kind) { var n = $("dscPDMsg"); n.textContent = t || ""; n.className = "dsc-msg" + (kind ? " " + kind : ""); }
  function pdCmtMsg(t, kind) { var n = $("dscPDCmtMsg"); n.textContent = t || ""; n.className = "dsc-msg" + (kind ? " " + kind : ""); }
  function renderDetail() {
    var d = S.detail;
    if (!d) return;
    var p = d.post;
    var tagEl = $("dscPDTag");
    tagEl.className = "dsc-tag t-" + (TAG_CLS[p.tag] || "free");
    tagEl.textContent = p.tag;
    $("dscPDNick").textContent = plain(p.nick) + (isMe(p.nick) ? " (나)" : "");
    $("dscPDTime").textContent = fmtTime(p.tsMs);
    $("dscPDTitle").textContent = plain(p.title);
    $("dscPDBody").textContent = plain(p.body);
    $("dscPDLikeN").textContent = String(p.likes);
    $("dscPDCmtN").textContent = String(d.loading ? p.commentCount : d.comments.length);
    var box = $("dscPDComments");
    clear(box);
    if (d.loading) box.appendChild(el("div", "dsc-empty small", "댓글 불러오는 중…"));
    else if (d.err) box.appendChild(el("div", "dsc-empty small err", d.err));
    else if (!d.comments.length) box.appendChild(el("div", "dsc-empty small", "아직 댓글이 없어요. 첫 댓글을 남겨 보세요!"));
    else d.comments.forEach(function (c) {
      var row = el("div", "dsc-cmt");
      var h = el("div", "dsc-cmt-h");
      h.appendChild(el("span", "dsc-cmt-nick", plain(c.nick) + (isMe(c.nick) ? " (나)" : "")));
      h.appendChild(el("span", "dsc-cmt-time", fmtTime(c.tsMs)));
      row.appendChild(h);
      row.appendChild(el("div", "dsc-cmt-text", plain(c.text)));
      box.appendChild(row);
    });
  }
  function previewLike(p) {
    pvLoad();
    var found = null;
    PV.posts.forEach(function (x) { if (x.id === p.id) found = x; });
    if (found) { found.likes = (Number(found.likes) || 0) + 1; pvSave(); p.likes = found.likes; }
    else p.likes = (Number(p.likes) || 0) + 1;
    syncPost(p);
    renderDetail();
  }
  function likePost() {
    var d = S.detail;
    if (!d || d.busy) return;
    d.busy = true;
    var p = d.post;
    pdMsg("");
    if (S.mode === "live") {
      apiPost({ action: "board_like", postId: p.id }).then(function (data) {
        d.busy = false;
        if (!S.detail || S.detail.id !== p.id) return;
        if (data && data.ok) {
          p.likes = Number(data.likes) || (p.likes + 1);
          syncPost(p);
          renderDetail();
          renderBoard();
        } else if (isPendingErr(data)) {
          pvLoad(); setMode("pending"); previewLike(p);
        } else {
          pdMsg((data && data.error) || "좋아요를 누르지 못했어요.", "err");
        }
      }).catch(function () {
        d.busy = false;
        if (!S.detail || S.detail.id !== p.id) return;
        pvLoad(); setMode("offline"); previewLike(p);
      });
    } else previewLike(p);
  }
  function addPreviewComment(d, nick, text) {
    pvLoad();
    var c = { id: "PVK" + Date.now() + "-" + Math.floor(Math.random() * 9000 + 1000), postId: d.id, ts: new Date().toISOString(), tsMs: Date.now(), nick: nick, text: text };
    if (!Array.isArray(PV.comments[d.id])) PV.comments[d.id] = [];
    PV.comments[d.id].push(c);
    var fp = null;
    PV.posts.forEach(function (x) { if (x.id === d.id) fp = x; });
    if (fp) fp.commentCount = PV.comments[d.id].length;
    pvSave();
    d.comments.push(normComment(c));
    d.post.commentCount = d.comments.length;
    if (fp) d.post.likes = Number(fp.likes) || d.post.likes;
  }
  function sendComment() {
    var d = S.detail;
    if (!d || d.busy) return;
    var input = $("dscPDCmtInput");
    var text = trimStr(input.value);
    var nick = normNick($("dscNick").value || S.nick);
    if (!nick) { pdCmtMsg("닉네임을 먼저 입력해 주세요.", "err"); return; }
    if (S.nick !== nick) { S.nick = nick; saveNick(nick); }
    if (!text) { pdCmtMsg("댓글 내용을 입력해 주세요.", "err"); return; }
    if (text.length > MAX_COMMENT) { pdCmtMsg("댓글은 300자까지 쓸 수 있어요.", "err"); return; }
    if (blocked(text) || blocked(nick)) { pdCmtMsg("링크·스크립트·HTML 은 쓸 수 없어요.", "err"); return; }
    pdCmtMsg("");
    d.busy = true;
    if (S.mode === "live") {
      apiPost({ action: "board_comment", postId: d.id, nick: nick, text: text }).then(function (data) {
        d.busy = false;
        if (!S.detail || S.detail.id !== d.id) return;
        if (data && data.ok && data.comment) {
          d.comments.push(normComment(data.comment));
          d.post.commentCount = Number(data.commentCount) || d.comments.length;
          syncPost(d.post);
          input.value = "";
          renderDetail(); renderBoard();
        } else if (isPendingErr(data)) {
          pvLoad(); setMode("pending");
          addPreviewComment(d, nick, text);
          input.value = "";
          renderDetail(); renderBoard();
        } else {
          pdCmtMsg((data && data.error) || "댓글을 등록하지 못했어요.", "err");
        }
      }).catch(function () {
        d.busy = false;
        if (!S.detail || S.detail.id !== d.id) return;
        pvLoad(); setMode("offline");
        addPreviewComment(d, nick, text);
        input.value = "";
        renderDetail(); renderBoard();
      });
    } else {
      d.busy = false;
      addPreviewComment(d, nick, text);
      input.value = "";
      renderDetail(); renderBoard();
    }
  }
  function addPreviewPost(nick, tag, title, body) {
    pvLoad();
    var tsMs = Date.now();
    var p = { id: "PVB" + tsMs + "-" + Math.floor(Math.random() * 9000 + 1000), ts: new Date(tsMs).toISOString(), tsMs: tsMs,
      nick: nick, tag: tag, title: title, body: body, likes: 0, commentCount: 0 };
    PV.posts.unshift(p);
    if (PV.posts.length > 50) PV.posts = PV.posts.slice(0, 50);
    pvSave();
  }

  /* ---------- 글쓰기 모달 ---------- */
  function wMsg(t, kind) { var n = $("dscWMsg"); n.textContent = t || ""; n.className = "dsc-msg" + (kind ? " " + kind : ""); }
  function updateWriteCounts() {
    $("dscWTitleCnt").textContent = $("dscWTitle").value.length + "/" + MAX_TITLE;
    $("dscWBodyCnt").textContent = $("dscWBody").value.length + "/" + MAX_BODY;
  }
  function openWrite() {
    $("dscWNick").value = normNick($("dscNick").value || S.nick);
    $("dscWTag").value = (S.board.filter !== "전체" && TAGS.indexOf(S.board.filter) >= 0) ? S.board.filter : "자유";
    $("dscWTitle").value = "";
    $("dscWBody").value = "";
    wMsg(""); updateWriteCounts();
    $("dscWriteModal").classList.remove("hidden");
    try { $("dscWTitle").focus(); } catch (e) {}
  }
  function closeWrite() { $("dscWriteModal").classList.add("hidden"); W.busy = false; setWriteBusy(false); }
  function setWriteBusy(b) {
    var btn = $("dscWSubmit");
    btn.disabled = !!b;
    btn.textContent = b ? "등록 중…" : "📋 등록";
  }
  function submitWrite() {
    if (W.busy) return;
    var nick = normNick($("dscWNick").value);
    var tag = $("dscWTag").value;
    if (TAGS.indexOf(tag) < 0) tag = "자유";
    var title = trimStr($("dscWTitle").value).replace(/\s+/g, " ");
    var body = trimStr($("dscWBody").value);
    if (!nick) { wMsg("닉네임을 입력해 주세요.", "err"); return; }
    if (!title) { wMsg("제목을 입력해 주세요.", "err"); return; }
    if (!body) { wMsg("내용을 입력해 주세요.", "err"); return; }
    if (title.length > MAX_TITLE) { wMsg("제목은 60자까지 쓸 수 있어요.", "err"); return; }
    if (body.length > MAX_BODY) { wMsg("내용은 1000자까지 쓸 수 있어요.", "err"); return; }
    if (blocked(title) || blocked(body) || blocked(nick)) { wMsg("링크·스크립트·HTML 은 쓸 수 없어요.", "err"); return; }
    wMsg("");
    if (S.nick !== nick) { S.nick = nick; saveNick(nick); $("dscNick").value = nick; }
    W.busy = true; setWriteBusy(true);
    if (S.mode === "live") {
      apiPost({ action: "board_post", nick: nick, tag: tag, title: title, body: body }).then(function (data) {
        W.busy = false; setWriteBusy(false);
        if (data && data.ok && data.post) {
          var np = normPost(data.post);
          S.board.posts.unshift(np);
          S.board.loaded = true;
          closeWrite();
          renderBoard();
          if (S.tab === "board") openPost(np.id);
        } else if (isPendingErr(data)) {
          pvLoad(); setMode("pending");
          addPreviewPost(nick, tag, title, body);
          closeWrite(); renderBoard();
        } else {
          wMsg((data && data.error) || "글을 등록하지 못했어요.", "err");
        }
      }).catch(function () {
        W.busy = false; setWriteBusy(false);
        pvLoad(); setMode("offline");
        addPreviewPost(nick, tag, title, body);
        closeWrite(); renderBoard();
      });
    } else {
      W.busy = false; setWriteBusy(false);
      addPreviewPost(nick, tag, title, body);
      closeWrite(); renderBoard();
    }
  }

  /* ---------- 탭 · 이벤트 ---------- */
  function switchTab(name) {
    S.tab = name === "board" ? "board" : "chat";
    var tabs = document.querySelectorAll("#dsCommCard .dsc-tab");
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle("on", tabs[i].getAttribute("data-dsc-tab") === S.tab);
    $("dscPaneChat").classList.toggle("hidden", S.tab !== "chat");
    $("dscPaneBoard").classList.toggle("hidden", S.tab !== "board");
    if (S.tab === "chat") {
      renderChat(false);
      if (!S.polling) startPolling();
      pollChat();
    } else {
      renderBoard();
      loadBoard(false);
    }
  }

  $("dscNick").value = S.nick;
  $("dscNick").addEventListener("input", function () {
    S.nick = normNick(this.value);
    if (S.nick) saveNick(S.nick);
    if (S.tab === "chat") renderChat(false);
  });
  $("dscRooms").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-room]") : null;
    if (!b) return;
    S.room = b.getAttribute("data-room") || "hof";
    var cs = this.querySelectorAll(".dsc-chip");
    for (var i = 0; i < cs.length; i++) cs[i].classList.toggle("on", cs[i] === b);
    renderChat(true);
  });
  $("dscChatSend").addEventListener("click", sendChat);
  $("dscChatInput").addEventListener("input", function () { if ($("dscChatMsg").textContent) chatMsg(""); });
  $("dscChatInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sendChat(); }
  });
  document.querySelector("#dsCommCard .dsc-tabs").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-dsc-tab]") : null;
    if (!b) return;
    switchTab(b.getAttribute("data-dsc-tab"));
  });
  $("dscTagChips").addEventListener("click", function (ev) {
    var b = ev.target.closest ? ev.target.closest("[data-tag]") : null;
    if (!b) return;
    S.board.filter = b.getAttribute("data-tag") || "전체";
    var cs = this.querySelectorAll(".dsc-chip");
    for (var i = 0; i < cs.length; i++) cs[i].classList.toggle("on", cs[i] === b);
    renderBoard();
  });
  $("dscBoardReload").addEventListener("click", function () { loadBoard(true); });
  $("dscWriteBtn").addEventListener("click", openWrite);
  $("dscWriteClose").addEventListener("click", closeWrite);
  $("dscWCancel").addEventListener("click", closeWrite);
  $("dscWSubmit").addEventListener("click", submitWrite);
  $("dscWTitle").addEventListener("input", updateWriteCounts);
  $("dscWBody").addEventListener("input", updateWriteCounts);
  $("dscWriteModal").addEventListener("click", function (ev) { if (ev.target === this) closeWrite(); });
  $("dscPDClose").addEventListener("click", closePost);
  $("dscPostModal").addEventListener("click", function (ev) { if (ev.target === this) closePost(); });
  $("dscPDLike").addEventListener("click", likePost);
  $("dscPDCmtSend").addEventListener("click", sendComment);
  $("dscPDCmtInput").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); sendComment(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.keyCode === 27) {
      if (!$("dscWriteModal").classList.contains("hidden")) closeWrite();
      else if (!$("dscPostModal").classList.contains("hidden")) closePost();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && S.tab === "chat") pollChat();
  });

  /* ---------- 시작 ---------- */
  (function initRooms() {
    var cs = $("dscRooms").querySelectorAll(".dsc-chip");
    for (var i = 0; i < cs.length; i++) cs[i].classList.toggle("on", cs[i].getAttribute("data-room") === S.room);
  })();
  renderChat(false);
  startPolling();
  pollChat();
})();
