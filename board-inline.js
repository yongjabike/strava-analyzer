/* 스트라바 분석기 웹(PWA) — 게시판 탭(#panel-board) 인라인 자유게시판 (v23)
   - Google Apps Script 웹 앱(구글 시트)과 통신해 같은 페이지 안에서 글 목록·상세·댓글·글쓰기·삭제를 처리한다.
   - XSS 안전: DOM에 문자열을 직접 주입하는 API와 브라우저 기본 대화상자를 사용하지 않는다(textContent / createTextNode만 사용).
   - CORS preflight 회피: POST 는 Content-Type: text/plain;charset=utf-8 + JSON.stringify 본문.
   - 게시판 탭을 처음 열 때만 글 목록 API 를 호출한다(초기 요약 탭 로딩 속도 유지).
   - board.html(단독 페이지)은 별도로 그대로 유지한다. */
(function () {
  "use strict";

  // Google Apps Script 웹 앱 (구글 시트 자유게시판)
  var GAS_URL = "https://script.google.com/macros/s/AKfycbwkSkGHryCVjccSSkYQeL3FrGzW3p_HbqV1A3sb70OETZipUJFxay9FprP2cZkpYBCg/exec";
  var FILTERS = ["전체", "공지", "불편·오류", "기능요청", "자유"];
  var CATEGORIES = ["공지", "불편·오류", "기능요청", "자유"];

  var panel = document.getElementById("panel-board");
  if (!panel) return;

  var state = {
    posts: [],
    filter: "전체",
    loading: false,
    writeBusy: false,
    started: false,
    open: {},       // postId -> true (펼침 상태)
    comments: {}    // postId -> { status, items, error }
  };

  var stateBox = document.getElementById("binStateBox");
  var postList = document.getElementById("binPostList");
  var listCount = document.getElementById("binListCount");
  var chipsWrap = document.getElementById("binFilterChips");
  var flashEl = document.getElementById("binFlashMsg");
  var refreshBtn = document.getElementById("binRefreshBtn");

  var writeBtn = document.getElementById("binWriteBtn");
  var writeOverlay = document.getElementById("binWriteOverlay");
  var writeClose = document.getElementById("binWriteClose");
  var writeCancel = document.getElementById("binWriteCancel");
  var writeForm = document.getElementById("binWriteForm");
  var wCategory = document.getElementById("binWCategory");
  var wAuthor = document.getElementById("binWAuthor");
  var wPassword = document.getElementById("binWPassword");
  var wTitle = document.getElementById("binWTitle");
  var wBody = document.getElementById("binWBody");
  var wTitleCount = document.getElementById("binWTitleCount");
  var wBodyCount = document.getElementById("binWBodyCount");
  var writeError = document.getElementById("binWriteError");
  var writeSubmit = document.getElementById("binWriteSubmit");

  if (!stateBox || !postList || !chipsWrap || !writeOverlay || !writeForm) return;

  // ---------- 공통 유틸 (모든 텍스트는 textContent / createTextNode로만 넣는다) ----------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function clearNode(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function normText(v) { return (v === undefined || v === null) ? "" : String(v); }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return normText(iso);
    return d.getFullYear() + "." + pad2(d.getMonth() + 1) + "." + pad2(d.getDate()) +
      " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function trimStr(s) { return String(s || "").replace(/^\s+|\s+$/g, ""); }
  function badgeKind(name) {
    if (name === "공지") return "notice";
    if (name === "불편·오류") return "bug";
    if (name === "기능요청") return "feat";
    if (name === "자유") return "free";
    return "other";
  }
  function errText(err, fallback) {
    var m = (err && err.message) ? String(err.message) : "";
    if (!m) return fallback;
    if (/^(HTTP |bad response|timeout$|Failed to fetch|NetworkError|Load failed|The network connection was lost)/i.test(m)) return fallback;
    return m;
  }

  function requestJson(url, opts, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = null;
      if (ctrl) timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 20000);
      var o = {};
      if (opts) {
        for (var k in opts) {
          if (Object.prototype.hasOwnProperty.call(opts, k)) o[k] = opts[k];
        }
      }
      if (ctrl) o.signal = ctrl.signal;
      fetch(url, o).then(function (res) {
        if (!res.ok) {
          var e = new Error("HTTP " + res.status);
          e.status = res.status;
          throw e;
        }
        return res.text();
      }).then(function (txt) {
        var data;
        try { data = JSON.parse(txt); }
        catch (e) { reject(new Error("bad response")); return; }
        resolve(data);
      }).catch(function (err) {
        if (err && err.name === "AbortError") reject(new Error("timeout"));
        else reject(err);
      }).then(function () {
        if (timer) clearTimeout(timer);
      });
    });
  }

  // ---------- API ----------
  function apiList() {
    return requestJson(GAS_URL + "?action=list", { cache: "no-store" }, 20000);
  }
  function apiComments(postId) {
    return requestJson(GAS_URL + "?action=comments&post_id=" + encodeURIComponent(postId), { cache: "no-store" }, 20000);
  }
  function apiPost(payload) {
    // CORS preflight를 피하려고 text/plain으로 보낸다 (본문은 JSON 문자열)
    return requestJson(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }, 25000);
  }

  function normalizePost(p) {
    p = p || {};
    var cat = normText(p.category);
    return {
      id: normText(p.id),
      category: CATEGORIES.indexOf(cat) >= 0 ? cat : "자유",
      title: normText(p.title),
      author: normText(p.author) || "익명",
      body: normText(p.body),
      created_at: normText(p.created_at),
      comments_count: Number(p.comments_count) || 0
    };
  }
  function normalizeComment(c) {
    c = c || {};
    return {
      id: normText(c.id),
      post_id: normText(c.post_id),
      author: normText(c.author) || "익명",
      body: normText(c.body),
      created_at: normText(c.created_at)
    };
  }
  function sortPosts(a, b) {
    var an = a.category === "공지" ? 0 : 1;
    var bn = b.category === "공지" ? 0 : 1;
    if (an !== bn) return an - bn;
    return String(b.created_at).localeCompare(String(a.created_at));
  }

  // ---------- 안전한 최소 마크다운 렌더러 ----------
  function appendInline(parent, text) {
    var re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var tok = m[0];
      if (tok.slice(0, 2) === "**") {
        var b = document.createElement("strong");
        b.textContent = tok.slice(2, -2);
        parent.appendChild(b);
      } else if (tok.charAt(0) === "`") {
        var c = document.createElement("code");
        c.textContent = tok.slice(1, -1);
        parent.appendChild(c);
      } else {
        var label = tok.slice(1, tok.indexOf("]("));
        var a = document.createElement("a");
        a.href = m[2];
        a.textContent = label;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        parent.appendChild(a);
      }
      last = m.index + tok.length;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function renderRich(container, text) {
    clearNode(container);
    var lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    var i = 0, para = [], list = null, quote = [];
    function flushPara() {
      if (!para.length) return;
      var p = document.createElement("p");
      p.className = "bin-rich-p";
      para.forEach(function (ln, idx) {
        if (idx) p.appendChild(document.createElement("br"));
        appendInline(p, ln);
      });
      container.appendChild(p);
      para = [];
    }
    function flushList() {
      if (!list) return;
      container.appendChild(list);
      list = null;
    }
    function flushQuote() {
      if (!quote.length) return;
      var q = document.createElement("blockquote");
      q.className = "bin-rich-quote";
      quote.forEach(function (ln, idx) {
        if (idx) q.appendChild(document.createElement("br"));
        appendInline(q, ln);
      });
      container.appendChild(q);
      quote = [];
    }
    function flushAll() { flushPara(); flushList(); flushQuote(); }
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*```/.test(line)) {
        flushAll();
        var codeLines = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) { codeLines.push(lines[i]); i++; }
        i++;
        var pre = document.createElement("pre");
        pre.className = "bin-rich-code";
        var code = document.createElement("code");
        code.textContent = codeLines.join("\n");
        pre.appendChild(code);
        container.appendChild(pre);
        continue;
      }
      var h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) {
        flushAll();
        var hd = document.createElement(h[1].length <= 2 ? "h3" : "h4");
        hd.className = "bin-rich-h";
        appendInline(hd, h[2]);
        container.appendChild(hd);
        i++;
        continue;
      }
      var li = /^\s*[-*+]\s+(.*)$/.exec(line);
      if (li) {
        flushPara();
        flushQuote();
        if (!list) {
          list = document.createElement("ul");
          list.className = "bin-rich-ul";
        }
        var item = document.createElement("li");
        appendInline(item, li[1]);
        list.appendChild(item);
        i++;
        continue;
      }
      var bq = /^\s*>\s?(.*)$/.exec(line);
      if (bq) {
        flushPara();
        flushList();
        quote.push(bq[1]);
        i++;
        continue;
      }
      if (/^\s*$/.test(line)) {
        flushAll();
        i++;
        continue;
      }
      flushList();
      flushQuote();
      para.push(line);
      i++;
    }
    flushAll();
  }

  // ---------- 상태 표시 ----------
  function showLoading() {
    clearNode(stateBox);
    var sp = el("div", "bin-spinner");
    sp.setAttribute("aria-hidden", "true");
    stateBox.appendChild(sp);
    stateBox.appendChild(el("div", "bin-state-msg", "글을 불러오는 중…"));
    stateBox.hidden = false;
  }
  function showError(msg) {
    clearNode(stateBox);
    stateBox.appendChild(el("div", "bin-state-title", "불러오지 못했어요"));
    stateBox.appendChild(el("div", "bin-state-msg", msg));
    var btn = el("button", "bin-retry-btn", "다시 시도");
    btn.type = "button";
    btn.addEventListener("click", loadPosts);
    stateBox.appendChild(btn);
    stateBox.hidden = false;
  }
  function showEmpty() {
    clearNode(stateBox);
    if (state.filter === "전체") {
      stateBox.appendChild(el("div", "bin-state-title", "아직 글이 없어요"));
      stateBox.appendChild(el("div", "bin-state-msg", "위의 + 글쓰기 버튼으로 첫 글을 남겨 보세요."));
    } else {
      stateBox.appendChild(el("div", "bin-state-title", "‘" + state.filter + "’ 글이 아직 없어요"));
      stateBox.appendChild(el("div", "bin-state-msg", "다른 분류를 눌러 보거나 새 글을 남겨 보세요."));
    }
    stateBox.hidden = false;
  }

  var flashTimer = null;
  function flash(msg, kind) {
    if (!flashEl) return;
    flashEl.textContent = msg;
    flashEl.className = "bin-flash " + (kind || "ok");
    flashEl.hidden = false;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { flashEl.hidden = true; }, 4000);
  }

  function findArticle(id) {
    var nodes = postList.querySelectorAll("article.bin-post");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].dataset.id === id) return nodes[i];
    }
    return null;
  }

  // ---------- 삭제 인라인 컨트롤 (비밀번호 입력 → 확인) ----------
  function makeDeleteControl(kindLabel, onConfirm) {
    var wrap = el("div", "bin-del-wrap");
    var btn = el("button", "bin-del-open", "삭제");
    btn.type = "button";
    btn.setAttribute("aria-label", kindLabel + " 삭제");
    var row = el("div", "bin-del-row");
    row.hidden = true;
    var inp = el("input", "bin-input bin-del-input");
    inp.type = "password";
    inp.maxLength = 30;
    inp.placeholder = "비밀번호";
    inp.autocomplete = "off";
    inp.setAttribute("aria-label", kindLabel + " 삭제 비밀번호");
    var ok = el("button", "bin-btn bin-danger bin-small", "확인");
    ok.type = "button";
    var cancel = el("button", "bin-btn bin-ghost bin-small", "취소");
    cancel.type = "button";
    row.appendChild(inp);
    row.appendChild(ok);
    row.appendChild(cancel);
    var err = el("span", "bin-del-error");
    err.hidden = true;
    wrap.appendChild(btn);
    wrap.appendChild(row);
    wrap.appendChild(err);

    var busy = false;
    function reset() {
      busy = false;
      ok.disabled = false;
      ok.textContent = "확인";
      row.hidden = true;
      btn.hidden = false;
      err.hidden = true;
      inp.value = "";
    }
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      btn.hidden = true;
      row.hidden = false;
      err.hidden = true;
      ok.disabled = false;
      ok.textContent = "확인";
      busy = false;
      inp.focus();
    });
    cancel.addEventListener("click", function (ev) {
      ev.stopPropagation();
      reset();
    });
    function submit() {
      if (busy) return;
      var pw = trimStr(inp.value);
      if (!pw) {
        err.textContent = "비밀번호를 입력해 주세요.";
        err.hidden = false;
        inp.focus();
        return;
      }
      busy = true;
      ok.disabled = true;
      ok.textContent = "삭제 중…";
      err.hidden = true;
      Promise.resolve().then(function () { return onConfirm(pw); }).then(function () {
        // 성공하면 호출한 쪽에서 DOM을 갱신한다
      }).catch(function (e) {
        busy = false;
        ok.disabled = false;
        ok.textContent = "확인";
        err.textContent = errText(e, "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.");
        err.hidden = false;
        inp.focus();
      });
    }
    ok.addEventListener("click", function (ev) { ev.stopPropagation(); submit(); });
    inp.addEventListener("click", function (ev) { ev.stopPropagation(); });
    inp.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); submit(); }
    });
    return wrap;
  }

  // ---------- 댓글 ----------
  function syncCommentsUI(post) {
    var art = findArticle(post.id);
    if (!art) return;
    var cache = state.comments[post.id];
    var title = art.querySelector(".bin-comments-title");
    var list = art.querySelector(".bin-comment-list");
    var status = art.querySelector(".bin-comment-status");
    if (!title || !list || !status) return;
    clearNode(list);
    clearNode(status);
    if (!cache || cache.status === "loading") {
      title.textContent = "댓글";
      list.hidden = true;
      status.appendChild(el("span", null, "댓글 불러오는 중…"));
      return;
    }
    if (cache.status === "error") {
      title.textContent = "댓글";
      list.hidden = true;
      status.appendChild(el("span", null, "댓글을 불러오지 못했어요."));
      var retry = el("button", "bin-mini-retry", "다시 시도");
      retry.type = "button";
      retry.addEventListener("click", function (ev) { ev.stopPropagation(); fetchComments(post); });
      status.appendChild(retry);
      return;
    }
    var items = cache.items || [];
    title.textContent = "댓글 " + items.length;
    if (items.length === 0) {
      list.hidden = true;
      status.appendChild(el("span", null, "아직 댓글이 없어요. 첫 댓글을 남겨 보세요."));
      return;
    }
    list.hidden = false;
    items.forEach(function (c) { list.appendChild(buildComment(post, c)); });
  }

  function ensureComments(post) {
    var cache = state.comments[post.id];
    if (cache && (cache.status === "done" || cache.status === "loading")) {
      syncCommentsUI(post);
      return;
    }
    fetchComments(post);
  }

  function fetchComments(post) {
    var id = post.id;
    var req = { status: "loading", items: [] };
    state.comments[id] = req;
    syncCommentsUI(post);
    apiComments(id).then(function (data) {
      if (!data || !data.ok || !Array.isArray(data.comments)) throw new Error((data && data.error) || "bad response");
      var server = data.comments.map(normalizeComment);
      var cur = state.comments[id] || req;
      var local = (cur.items || []).filter(function (c) {
        return !server.some(function (s) { return s.id === c.id; });
      });
      var merged = server.concat(local);
      state.comments[id] = { status: "done", items: merged };
      post.comments_count = merged.length;
      syncCommentsUI(post);
      updateCountLabel(post);
    }).catch(function (err) {
      state.comments[id] = { status: "error", items: [], error: err };
      syncCommentsUI(post);
    });
  }

  function updateCountLabel(post) {
    var art = findArticle(post.id);
    if (!art) return;
    var n = art.querySelector(".bin-post-comments");
    if (n) n.textContent = "댓글 " + post.comments_count;
  }

  function buildComment(post, c) {
    var box = el("div", "bin-comment");
    box.dataset.id = c.id;
    var head = el("div", "bin-comment-head");
    head.appendChild(el("span", "bin-comment-author", c.author));
    head.appendChild(el("span", "bin-post-dot", "·"));
    head.appendChild(el("span", "bin-post-date", fmtDate(c.created_at)));
    box.appendChild(head);
    var b = el("div", "bin-comment-body");
    var bodyText = trimStr(c.body);
    if (bodyText) renderRich(b, bodyText); else b.textContent = "(내용 없음)";
    box.appendChild(b);

    var foot = el("div", "bin-comment-foot");
    foot.appendChild(makeDeleteControl("댓글", function (pw) {
      return apiPost({ action: "delete_comment", id: c.id, password: pw }).then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || "삭제하지 못했어요.");
        var cache = state.comments[post.id];
        if (cache && cache.items) {
          cache.items = cache.items.filter(function (x) { return x.id !== c.id; });
          post.comments_count = cache.items.length;
        } else {
          post.comments_count = Math.max(0, post.comments_count - 1);
        }
        syncCommentsUI(post);
        updateCountLabel(post);
        flash("댓글을 삭제했어요.", "ok");
      });
    }));
    box.appendChild(foot);
    return box;
  }


  /* ── 게시판 닉네임 고정/변경 (sa:board_nick) ── */
  var NICK_KEY = "sa:board_nick";
  function getSavedNick() { try { return String(localStorage.getItem(NICK_KEY) || "").trim().slice(0, 20); } catch (e) { return ""; } }
  function setSavedNick(v) { var t = String(v || "").trim().slice(0, 20); try { if (t) localStorage.setItem(NICK_KEY, t); else localStorage.removeItem(NICK_KEY); } catch (e) {} }
  function lockNickInput(inp) { if (!inp) return; var saved = getSavedNick(); if (saved) { inp.value = saved; inp.readOnly = true; inp.setAttribute("data-nick-locked", "1"); } else { inp.readOnly = false; inp.removeAttribute("data-nick-locked"); } if (inp._nickBtn) inp._nickBtn.textContent = inp.readOnly ? "변경" : "저장"; }
  function attachNick(inp) { if (!inp || inp.getAttribute("data-nick-attached")) return; inp.setAttribute("data-nick-attached", "1"); lockNickInput(inp); var b = document.createElement("button"); b.type = "button"; b.className = inp.classList.contains("bin-input") ? "bin-nick-change" : "nick-change"; b.textContent = inp.readOnly ? "변경" : "저장"; b.setAttribute("data-nick-btn", "1"); b.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); if (inp.readOnly) { inp.readOnly = false; inp.removeAttribute("data-nick-locked"); b.textContent = "저장"; try { inp.focus(); if (inp.select) inp.select(); } catch (e) {} } else { var v = String(inp.value || "").trim().slice(0, 20); if (!v) { lockNickInput(inp); return; } setSavedNick(v); inp.value = v; inp.readOnly = true; inp.setAttribute("data-nick-locked", "1"); b.textContent = "변경"; syncNickBadge(); } }); inp._nickBtn = b; if (inp.parentNode) inp.parentNode.appendChild(b); }
  function saveNickFromInput(inp) { if (!inp) return; var v = String(inp.value || "").trim().slice(0, 20); if (v) setSavedNick(v); lockNickInput(inp); syncNickBadge(); }
  function syncNickBadge() { var wrap = document.getElementById("nickBadge"); if (!wrap) return; var n = getSavedNick(); wrap.hidden = !n; var nm = wrap.querySelector(".nick-badge-name"); if (nm) nm.textContent = n || ""; }
  function initNickBadge(btnEl) { var old = document.getElementById("nickBadge"); if (old) old.remove(); var wrap = document.createElement("span"); wrap.id = "nickBadge"; wrap.className = "nick-badge"; wrap.hidden = true; var lab = document.createElement("span"); lab.className = "nick-badge-label"; lab.textContent = "내 닉네임: "; var nm = document.createElement("b"); nm.className = "nick-badge-name"; try { setInterval(syncNickBadge, 1200); } catch (e) {} var btn = document.createElement("button"); btn.type = "button"; btn.className = "nick-badge-change"; btn.textContent = "변경"; btn.addEventListener("click", function () { var inp = document.getElementById("wAuthor") || document.querySelector("[data-nick-attached]"); if (inp) { if (inp.readOnly && inp._nickBtn) { inp._nickBtn.click(); } try { inp.scrollIntoView({ block: "center" }); inp.focus(); if (inp.select) inp.select(); } catch (e) {} } }); wrap.appendChild(lab); wrap.appendChild(nm); wrap.appendChild(btn); if (btnEl && btnEl.parentNode) btnEl.parentNode.insertBefore(wrap, btnEl); syncNickBadge(); }

  function buildCommentForm(post) {
    var form = el("form", "bin-comment-form");
    form.setAttribute("novalidate", "");
    form.appendChild(el("p", "bin-comment-form-title", "댓글 남기기"));

    var row = el("div", "bin-field-row");
    var author = el("input", "bin-input");
    author.type = "text";
    author.maxLength = 20;
    author.placeholder = "비우면 익명";
    author.autocomplete = "nickname";
    var fa = el("label", "bin-field");
    fa.appendChild(el("span", "bin-field-label", "닉네임 (선택)"));
    fa.appendChild(author);
    attachNick(author);
    row.appendChild(fa);

    var password = el("input", "bin-input");
    password.type = "password";
    password.maxLength = 30;
    password.placeholder = "삭제용 (선택)";
    password.autocomplete = "new-password";
    var fp = el("label", "bin-field");
    fp.appendChild(el("span", "bin-field-label", "비밀번호 (선택)"));
    fp.appendChild(password);
    row.appendChild(fp);
    form.appendChild(row);

    var body = el("textarea", "bin-input bin-textarea");
    body.maxLength = 1000;
    body.rows = 3;
    body.placeholder = "댓글을 입력해 주세요 (최대 1000자)";
    var fb = el("label", "bin-field");
    fb.appendChild(el("span", "bin-field-label", "댓글 내용"));
    fb.appendChild(body);
    form.appendChild(fb);

    var err = el("p", "bin-form-error");
    err.hidden = true;
    form.appendChild(err);

    var foot = el("div", "bin-comment-form-foot");
    var submit = el("button", "bin-btn bin-accent", "등록");
    submit.type = "submit";
    foot.appendChild(submit);
    form.appendChild(foot);

    var busy = false;
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (busy) return;
      var text = trimStr(body.value);
      if (!text) {
        err.textContent = "댓글 내용을 입력해 주세요.";
        err.hidden = false;
        body.focus();
        return;
      }
      busy = true;
      submit.disabled = true;
      submit.textContent = "등록 중…";
      err.hidden = true;
      apiPost({
        action: "create_comment",
        post_id: post.id,
        author: trimStr(author.value),
        body: text,
        password: trimStr(password.value)
      }).then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || "댓글을 등록하지 못했어요.");
        saveNickFromInput(author);
        var c = normalizeComment(res.comment);
        var cache = state.comments[post.id];
        if (cache && cache.status === "done") {
          if (!cache.items.some(function (x) { return x.id === c.id; })) cache.items.push(c);
          post.comments_count = cache.items.length;
          syncCommentsUI(post);
          updateCountLabel(post);
        } else {
          fetchComments(post);
        }
        body.value = "";
        flash("댓글이 등록됐어요.", "ok");
      }).catch(function (e) {
        err.textContent = errText(e, "댓글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요.");
        err.hidden = false;
      }).then(function () {
        busy = false;
        submit.disabled = false;
        submit.textContent = "등록";
      });
    });
    return form;
  }

  // ---------- 글 카드 ----------
  function buildPost(post) {
    var isOpen = !!state.open[post.id];
    var art = el("article", "bin-post" + (isOpen ? " open" : ""));
    art.dataset.id = post.id;

    var head = el("button", "bin-post-head");
    head.type = "button";
    head.setAttribute("aria-expanded", isOpen ? "true" : "false");

    var top = el("div", "bin-post-top");
    var labelsWrap = el("div", "bin-post-labels");
    labelsWrap.appendChild(el("span", "bin-badge " + badgeKind(post.category), post.category));
    top.appendChild(labelsWrap);
    top.appendChild(el("span", "bin-post-comments", "댓글 " + post.comments_count));
    head.appendChild(top);
    head.appendChild(el("h2", "bin-post-title", post.title || "(제목 없음)"));

    var meta = el("div", "bin-post-meta");
    meta.appendChild(el("span", "bin-post-author", post.author));
    meta.appendChild(el("span", "bin-post-dot", "·"));
    meta.appendChild(el("span", "bin-post-date", fmtDate(post.created_at)));
    head.appendChild(meta);

    var detail = el("div", "bin-post-detail");
    detail.hidden = !isOpen;

    var bodyText = trimStr(post.body);
    var body = el("div", "bin-post-body" + (bodyText ? "" : " empty"));
    if (bodyText) renderRich(body, bodyText); else body.textContent = "본문이 없어요.";
    detail.appendChild(body);

    if (post.category !== "공지") {
      var actions = el("div", "bin-post-actions");
      actions.appendChild(makeDeleteControl("글", function (pw) {
        return apiPost({ action: "delete_post", id: post.id, password: pw }).then(function (res) {
          if (!res || !res.ok) throw new Error((res && res.error) || "삭제하지 못했어요.");
          state.posts = state.posts.filter(function (p) { return p.id !== post.id; });
          delete state.open[post.id];
          delete state.comments[post.id];
          render();
          flash("글을 삭제했어요.", "ok");
        });
      }));
      detail.appendChild(actions);
    }

    var comments = el("div", "bin-comments");
    comments.appendChild(el("h3", "bin-comments-title", "댓글"));
    var cList = el("div", "bin-comment-list");
    cList.hidden = true;
    comments.appendChild(cList);
    comments.appendChild(el("div", "bin-comment-status"));
    detail.appendChild(comments);
    detail.appendChild(buildCommentForm(post));

    head.addEventListener("click", function () {
      var open = !!state.open[post.id];
      if (open) {
        state.open[post.id] = false;
        head.setAttribute("aria-expanded", "false");
        detail.hidden = true;
        art.classList.remove("open");
      } else {
        state.open[post.id] = true;
        head.setAttribute("aria-expanded", "true");
        detail.hidden = false;
        art.classList.add("open");
        syncCommentsUI(post);
        ensureComments(post);
        if (head.scrollIntoView) {
          try { head.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
        }
      }
    });

    art.appendChild(head);
    art.appendChild(detail);
    return art;
  }

  function render() {
    clearNode(postList);
    var posts = state.posts.filter(function (p) {
      return state.filter === "전체" || p.category === state.filter;
    });
    listCount.textContent = state.filter === "전체"
      ? "글 " + posts.length + "개"
      : state.filter + " · " + posts.length + "개";
    if (posts.length === 0) {
      showEmpty();
      return;
    }
    stateBox.hidden = true;
    posts.forEach(function (p) { postList.appendChild(buildPost(p)); });
    posts.forEach(function (p) {
      if (state.open[p.id]) {
        syncCommentsUI(p);
        ensureComments(p);
      }
    });
  }

  function setFilter(f) {
    if (FILTERS.indexOf(f) < 0) return;
    state.filter = f;
    var chips = chipsWrap.querySelectorAll(".bin-chip");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute("data-filter") === f;
      chips[i].classList.toggle("active", on);
      chips[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
    render();
  }

  function loadPosts() {
    if (state.loading) return;
    state.loading = true;
    clearNode(postList);
    if (listCount) listCount.textContent = "글 목록";
    showLoading();
    apiList().then(function (data) {
      if (!data || !data.ok || !Array.isArray(data.posts)) throw new Error((data && data.error) || "bad response");
      state.posts = data.posts.map(normalizePost).sort(sortPosts);
      state.loading = false;
      render();
    }).catch(function () {
      state.loading = false;
      var msg = "글을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.";
      if (typeof navigator !== "undefined" && navigator.onLine === false) msg = "인터넷에 연결되어 있지 않아요. 연결을 확인한 뒤 다시 시도해 주세요.";
      showError(msg);
    });
  }

  // ---------- 글쓰기 모달 ----------
  function updateCounters() {
    if (wTitleCount) wTitleCount.textContent = wTitle.value.length + " / 80";
    if (wBodyCount) wBodyCount.textContent = wBody.value.length + " / 2000";
  }
  function showWriteError(msg) {
    if (!writeError) return;
    if (msg) {
      writeError.textContent = msg;
      writeError.hidden = false;
    } else {
      writeError.textContent = "";
      writeError.hidden = true;
    }
  }
  function setWriteBusy(busy) {
    state.writeBusy = busy;
    writeSubmit.disabled = busy;
    writeSubmit.textContent = busy ? "등록 중…" : "등록";
  }
  function openWrite() {
    writeOverlay.hidden = false;
    showWriteError("");
    document.documentElement.style.overflow = "hidden";
    setTimeout(function () { try { wTitle.focus(); } catch (e) {} }, 60);
  }
  function closeWrite() {
    writeOverlay.hidden = true;
    document.documentElement.style.overflow = "";
  }

  writeBtn.addEventListener("click", openWrite);
  writeClose.addEventListener("click", closeWrite);
  writeCancel.addEventListener("click", closeWrite);
  writeOverlay.addEventListener("click", function (ev) {
    if (ev.target === writeOverlay) closeWrite();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !writeOverlay.hidden) closeWrite();
  });
  attachNick(wAuthor);
  initNickBadge(typeof writeBtn !== "undefined" ? writeBtn : document.getElementById("writeBtn"));
  wTitle.addEventListener("input", updateCounters);
  wBody.addEventListener("input", updateCounters);

  writeForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (state.writeBusy) return;
    var title = trimStr(wTitle.value);
    var body = trimStr(wBody.value);
    if (!title || !body) {
      showWriteError("제목과 내용을 모두 입력해 주세요.");
      return;
    }
    showWriteError("");
    setWriteBusy(true);
    apiPost({
      action: "create_post",
      category: wCategory.value,
      title: title,
      author: trimStr(wAuthor.value),
      body: body,
      password: trimStr(wPassword.value)
    }).then(function (res) {
      if (!res || !res.ok) throw new Error((res && res.error) || "글을 등록하지 못했어요.");
      saveNickFromInput(wAuthor);
      var post = normalizePost(res.post);
      state.posts.push(post);
      state.posts.sort(sortPosts);
      writeForm.reset();
      lockNickInput(wAuthor);
      updateCounters();
      closeWrite();
      if (state.filter !== "전체" && state.filter !== post.category) {
        setFilter("전체");
      } else {
        render();
      }
      flash("글이 등록됐어요.", "ok");
    }).catch(function (e) {
      showWriteError(errText(e, "글을 등록하지 못했어요. 잠시 후 다시 시도해 주세요."));
    }).then(function () {
      setWriteBusy(false);
    });
  });

  // ---------- 필터 · 새로고침 ----------
  chipsWrap.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest(".bin-chip") : null;
    if (!btn) return;
    setFilter(btn.getAttribute("data-filter"));
  });
  refreshBtn.addEventListener("click", loadPosts);

  updateCounters();

  // ---------- 게시판 탭을 처음 열 때만 API 로드 ----------
  function startIfActive() {
    if (state.started) return;
    if (!panel.classList.contains("active")) return;
    state.started = true;
    loadPosts();
  }
  var boardTabs = document.querySelectorAll('.tab[data-tab="board"]');
  for (var ti = 0; ti < boardTabs.length; ti++) {
    boardTabs[ti].addEventListener("click", function () { setTimeout(startIfActive, 0); });
  }
  if (typeof MutationObserver !== "undefined") {
    try {
      var mo = new MutationObserver(startIfActive);
      mo.observe(panel, { attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
  }
  startIfActive();
})();

/* board nick (sa:board_nick) */
(function(){try{var st=document.createElement("style");st.textContent="\n.nick-change,.bin-nick-change{margin-left:6px;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--line);background:var(--fill);color:var(--text);font-size:12px;font-weight:700;white-space:nowrap;cursor:pointer}\n.nick-badge{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:700;color:var(--quiet);margin-right:8px;white-space:nowrap}\n.nick-badge[hidden]{display:none}\n.nick-badge-name{color:var(--text)}\n.nick-badge-change{min-height:30px;padding:0 9px;border-radius:999px;border:1px solid var(--line);background:var(--fill);color:var(--text);font-size:12px;font-weight:700;cursor:pointer}\n.nick-change:read-only,[data-nick-locked]{background:var(--surface-2,rgba(120,120,128,.12))}\n";document.head.appendChild(st);}catch(e){}})();
