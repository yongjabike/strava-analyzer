/* 스트라바 공식 API(OAuth 2.0) 원클릭 자동 연동 모듈
   - 토큰은 이 브라우저의 localStorage(sa:strava_auth)에만 저장한다. (서버 DB 없음)
   - Client Secret은 Cloudflare Worker에만 있고 이 파일에는 없다.
   - app.js가 노출한 window.StravaApp(loadRides·replaceAllRides·renderAll 등)과 함께 동작한다. */
(() => {
  "use strict";

  const WORKER_URL = "https://workerjs.swy3839.workers.dev";
  const CLIENT_ID = "312331";
  const REDIRECT_URI = "https://yongjabike.github.io/strava-analyzer/";
  const CONNECT_URL = "https://www.strava.com/oauth/authorize?client_id=" + CLIENT_ID +
    "&response_type=code&redirect_uri=" + encodeURIComponent(REDIRECT_URI) +
    "&approval_prompt=auto&scope=read,activity:read_all";
  const API_BASE = "https://www.strava.com/api/v3";
  const AUTH_KEY = "sa:strava_auth";
  const EXPIRY_MARGIN_SEC = 300; // 만료 5분 전에 미리 갱신
  const MAX_PAGES = 3;           // Rate limit 고려: 최대 3페이지(300건)
  const MAX_YEAR_PAGES = 15;     // 최근 1년 전체: 최대 15페이지(1,500건) 안전 상한
  const YEAR_WINDOW_SEC = 366 * 86400; // 최근 1년(윤년 하루 여유)
  const PER_PAGE = 100;

  let syncing = false;
  let syncKind = null; // null | "recent" | "year"
  let connecting = false;

  function app() {
    return typeof window !== "undefined" ? window.StravaApp || null : null;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function byId(id) {
    return typeof document !== "undefined" ? document.getElementById(id) : null;
  }
  function notify(msg) {
    const b = app();
    if (b && typeof b.toast === "function") b.toast(msg);
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function fmtTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function round(n, digits) {
    const p = Math.pow(10, digits);
    return Math.round((Number(n) || 0) * p) / p;
  }

  // ==== 토큰 저장 (이 브라우저 localStorage에만) ====
  function readAuth() {
    try {
      const o = JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
      return o && typeof o === "object" && o.access_token ? o : null;
    } catch (e) { return null; }
  }
  function writeAuth(auth) {
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(auth)); } catch (e) {}
  }
  function clearAuth() {
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
  }

  // ==== Cloudflare Worker 중계 (code → 토큰 교환 / refresh) ====
  async function postWorker(path, body) {
    const res = await fetch(WORKER_URL + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      const detail = data && (data.message || data.error) ? " (" + (data.message || data.error) + ")" : "";
      const err = new Error("HTTP " + res.status + detail);
      err.status = res.status;
      throw err;
    }
    if (!data || !data.access_token) throw new Error("토큰 응답이 올바르지 않아요.");
    return data;
  }

  async function exchangeCode(code) {
    const data = await postWorker("/token", { code: code });
    const athlete = data.athlete || {};
    const auth = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || "",
      expires_at: Number(data.expires_at) || 0,
      athlete: {
        id: athlete.id != null ? athlete.id : null,
        firstname: athlete.firstname || "",
        lastname: athlete.lastname || "",
      },
      connected_at: new Date().toISOString(),
      last_sync_at: null,
      last_sync_added: 0,
      last_sync_total: null,
    };
    writeAuth(auth);
    return auth;
  }

  async function refreshAuth(auth) {
    const data = await postWorker("/refresh", { refresh_token: auth.refresh_token });
    const next = Object.assign({}, auth, {
      access_token: data.access_token,
      refresh_token: data.refresh_token || auth.refresh_token,
      expires_at: Number(data.expires_at) || auth.expires_at || 0,
    });
    writeAuth(next);
    return next;
  }

  // 만료 5분 전이면 자동으로 POST /refresh 호출해 갱신
  async function ensureFreshToken(force) {
    let auth = readAuth();
    if (!auth) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    const nearExpiry = !auth.expires_at || auth.expires_at - nowSec <= EXPIRY_MARGIN_SEC;
    if (force || nearExpiry) {
      if (!auth.refresh_token) {
        if (force) { const e = new Error("refresh_token이 없어요."); e.status = 401; throw e; }
        return auth;
      }
      try {
        auth = await refreshAuth(auth);
      } catch (e) {
        // 아직 만료 전이면 기존 토큰으로 계속 시도
        if (!force && auth.expires_at && auth.expires_at - nowSec > 0) return auth;
        throw e;
      }
    }
    return auth;
  }

  async function stravaGet(path, attempt) {
    const auth = await ensureFreshToken(false);
    if (!auth) {
      const e = new Error("스트라바 계정이 연결되어 있지 않아요.");
      e.code = "not_connected";
      throw e;
    }
    const res = await fetch(API_BASE + path, {
      headers: { Authorization: "Bearer " + auth.access_token },
    });
    if (res.status === 401 && !attempt && auth.refresh_token) {
      await ensureFreshToken(true); // 401이면 한 번 강제 갱신 후 재시도
      return stravaGet(path, 1);
    }
    if (!res.ok) {
      if (res.status === 429) {
        const e = new Error("스트라바 API 호출 한도를 넘었어요. 15분쯤 뒤에 다시 시도해 주세요.");
        e.status = 429;
        throw e;
      }
      let detail = "";
      try { const j = await res.json(); if (j && j.message) detail = " (" + j.message + ")"; } catch (e) {}
      const err = new Error("스트라바 API 오류 HTTP " + res.status + detail);
      err.status = res.status;
      throw err;
    }
    return res.json();
  }

  // ==== 활동 타입 매핑: 앱의 type 값은 road / mtb / indoor / run / other(E-Bike) ====
  function mapStravaType(rawType, fallbackName) {
    const s = String(rawType || "").replace(/[\s_-]+/g, "").toLowerCase();
    if (!s) {
      const b = app();
      return b && typeof b.normalizeType === "function" ? b.normalizeType(fallbackName || "") : "road";
    }
    if (s.indexOf("swim") >= 0) return "swim"; // Swim, OpenWaterSwim
    if (s.indexOf("virtual") >= 0) return "indoor"; // VirtualRide, VirtualRun 등
    if (s.indexOf("mountain") >= 0 || s.indexOf("mtb") >= 0 || s.indexOf("gravel") >= 0) return "mtb"; // MountainBikeRide, EMountainBikeRide, GravelRide
    if (s.indexOf("ebike") >= 0 || s.indexOf("emountainbike") >= 0) return "other"; // EBikeRide → E-Bike
    if (s === "ride" || s === "bikeride" || s === "handcycle" || s === "velomobile") return "road";
    if (s.indexOf("run") >= 0) return "run"; // Run, TrailRun
    return "other"; // Snowboard, Hike, Swim 등 기타 활동
  }

  function stravaTypeLabel(rawType) {
    return String(rawType || "").replace(/([a-z])([A-Z])/g, "$1 $2");
  }

  function activityToRide(a) {
    const rawType = a.sport_type || a.type || "";
    const dateStr = String(a.start_date_local || a.start_date || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
    const ride = {
      id: "strava_" + a.id,
      date: dateStr,
      name: a.name || "라이딩",
      type: mapStravaType(rawType, a.name || ""),
      distKm: round((Number(a.distance) || 0) / 1000, 2),
      movingMin: round((Number(a.moving_time) || 0) / 60, 1),
      elevM: Math.round(Number(a.total_elevation_gain) || 0),
      avgHr: Math.round(Number(a.average_heartrate) || 0),
      maxHr: Math.round(Number(a.max_heartrate) || 0),
      avgW: Math.round(Number(a.average_watts) || 0),
      stravaType: stravaTypeLabel(rawType),
      source: "strava",
      url: "https://www.strava.com/activities/" + a.id,
    };
    const maxW = Math.round(Number(a.max_watts) || 0);
    const npW = Math.round(Number(a.weighted_average_watts) || 0);
    if (maxW > 0) ride.maxW = maxW;
    if (npW > 0) ride.npW = npW;
    return ride;
  }

  // 같은 id를 만났을 때: 기존 값(특히 peaks·수동 보강 필드·profile)은 절대 덮어쓰지 않고 빈 값만 채운다.
  function mergeExistingRide(existing, incoming) {
    const out = Object.assign({}, existing);
    let changed = false;
    Object.keys(incoming).forEach((k) => {
      if (k === "peaks" || k === "profile") return;
      const cur = out[k];
      const inc = incoming[k];
      const missing = cur === undefined || cur === null || cur === "";
      const zeroFill = typeof cur === "number" && cur === 0 && typeof inc === "number" && inc > 0;
      if (missing || zeroFill) { out[k] = inc; changed = true; }
    });
    return changed ? out : existing;
  }

  // ==== 스트라바 활동 불러오기: 최대 3페이지, 기존 최신 활동 ID를 만나면 증분 종료 ====
  async function syncStravaActivities() {
    if (!readAuth()) {
      const e = new Error("스트라바 계정이 연결되어 있지 않아요.");
      e.code = "not_connected";
      throw e;
    }
    const b = app();
    const isCustom = !!(b && typeof b.getMode === "function" && b.getMode() === "custom");
    const existing = isCustom && b ? b.loadRides().slice() : [];
    const byId = new Map();
    existing.forEach((r, i) => { if (r && r.id) byId.set(r.id, i); });

    const added = [];
    let changedExisting = false;
    let reachedExisting = false;

    for (let page = 1; page <= MAX_PAGES; page++) {
      const list = await stravaGet("/athlete/activities?per_page=" + PER_PAGE + "&page=" + page, 0);
      if (!Array.isArray(list) || !list.length) break;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a || a.id === undefined || a.id === null) continue;
        const id = "strava_" + a.id;
        const incoming = activityToRide(a);
        if (byId.has(id)) {
          const idx = byId.get(id);
          const merged = mergeExistingRide(existing[idx], incoming);
          if (merged !== existing[idx]) { existing[idx] = merged; changedExisting = true; }
          reachedExisting = true; // 기존 최신 활동 ID를 만나면 여기서 종료
          break;
        }
        byId.set(id, existing.length + added.length);
        added.push(incoming);
      }
      if (reachedExisting || list.length < PER_PAGE) break;
    }

    const mergedList = added.length ? existing.concat(added) : existing;
    const total = mergedList.length;
    if (b && typeof b.replaceAllRides === "function" && (added.length || changedExisting)) {
      b.replaceAllRides(mergedList);
    }

    const auth = readAuth() || {};
    auth.last_sync_at = new Date().toISOString();
    auth.last_sync_added = added.length;
    auth.last_sync_total = total;
    writeAuth(auth);

    if (b && typeof b.renderAll === "function") b.renderAll();
    notify(added.length ? added.length + "건 새 기록을 불러왔어요!" : "새 기록이 없어요. 이미 최신이에요.");
    return { added: added.length, total: total, reachedExisting: reachedExisting };
  }

  // ==== 최근 1년 전체 불러오기: after 파라미터로 1년 전부터, 최대 15페이지(1,500건) ====
  // 기존 활동 ID를 만나도 멈추지 않고 끝까지 훑어 누락된 기록을 채운다.
  // 기존 기록은 mergeExistingRide로 빈 값/0값만 채우고 peaks·profile·수동 입력값은 절대 덮어쓰지 않는다.
  async function syncStravaLastYear(onProgress) {
    if (!readAuth()) {
      const e = new Error("스트라바 계정이 연결되어 있지 않아요.");
      e.code = "not_connected";
      throw e;
    }
    const b = app();
    const isCustom = !!(b && typeof b.getMode === "function" && b.getMode() === "custom");
    const existing = isCustom && b ? b.loadRides().slice() : [];
    const byId = new Map();
    existing.forEach((r, i) => { if (r && r.id) byId.set(r.id, i); });

    const after = Math.floor(Date.now() / 1000) - YEAR_WINDOW_SEC;
    const added = [];
    let changedExisting = false;
    let checked = 0;
    if (typeof onProgress === "function") onProgress(checked);

    for (let page = 1; page <= MAX_YEAR_PAGES; page++) {
      const list = await stravaGet("/athlete/activities?after=" + after + "&per_page=" + PER_PAGE + "&page=" + page, 0);
      if (!Array.isArray(list) || !list.length) break;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a || a.id === undefined || a.id === null) continue;
        checked++;
        const id = "strava_" + a.id;
        const incoming = activityToRide(a);
        if (byId.has(id)) {
          const idx = byId.get(id);
          if (idx < existing.length) {
            const merged = mergeExistingRide(existing[idx], incoming);
            if (merged !== existing[idx]) { existing[idx] = merged; changedExisting = true; }
          }
          continue; // 기존 활동 ID를 만나도 멈추지 않는다
        }
        byId.set(id, existing.length + added.length);
        added.push(incoming);
      }
      if (typeof onProgress === "function") onProgress(checked);
      if (list.length < PER_PAGE) break;
    }

    const mergedList = added.length ? existing.concat(added) : existing;
    const total = mergedList.length;
    if (b && typeof b.replaceAllRides === "function" && (added.length || changedExisting)) {
      b.replaceAllRides(mergedList);
    }

    const auth = readAuth() || {};
    auth.last_sync_at = new Date().toISOString();
    auth.last_sync_added = added.length;
    auth.last_sync_total = total;
    writeAuth(auth);

    if (b && typeof b.renderAll === "function") b.renderAll();
    notify(added.length
      ? "최근 1년치에서 " + added.length + "건 새로 채웠어요! (총 " + total + "건)"
      : "최근 1년 기록이 이미 모두 있어요.");
    return { added: added.length, total: total, checked: checked, changedExisting: changedExisting };
  }

  // ==== 화면(불러오기 탭 카드) ====
  function renderCard(message) {
    const body = byId("stravaOauthBody");
    if (!body) return;
    const sub = byId("stravaOauthSub");
    const auth = readAuth();
    const msgHtml = message ? '<p class="note mt-10" style="line-height:1.45;color:var(--red)">' + esc(message) + "</p>" : "";

    if (!auth) {
      if (sub) sub.textContent = "OAuth 2.0 · 공식 API";
      body.innerHTML =
        '<a class="btn accent" id="stravaConnectBtn" href="' + CONNECT_URL + '" style="' + (connecting ? "opacity:.55;pointer-events:none" : "") + '">' + (connecting ? "스트라바 연결 중…" : "스트라바 계정 연결하기") + "</a>" +
        '<p class="note mt-10" style="line-height:1.45">본인 브라우저에만 저장되며 서버 DB를 쓰지 않아요. 현재 API 한도상 등록 계정 위주로 동작해요.</p>' +
        msgHtml;
      return;
    }

    const name = [auth.athlete && auth.athlete.firstname, auth.athlete && auth.athlete.lastname].filter(Boolean).join(" ");
    if (sub) sub.textContent = name ? "연결됨 · " + name : "연결됨";
    let stored = 0;
    try {
      const b = app();
      if (b && typeof b.getMode === "function" && b.getMode() === "custom" && typeof b.loadRides === "function") stored = b.loadRides().length;
    } catch (e) {}
    const bits = [];
    if (auth.last_sync_at) {
      bits.push("최근 동기화 " + fmtTime(auth.last_sync_at));
      bits.push("가져온 기록 " + (Number(auth.last_sync_added) || 0) + "건");
    } else {
      bits.push("아직 동기화 전이에요");
    }
    if (stored > 0) bits.push("저장된 기록 " + stored + "건");

    const busy = !!syncing;
    body.innerHTML =
      '<div class="btn-row">' +
        '<button class="btn accent" id="stravaSyncBtn" type="button"' + (busy ? ' disabled style="opacity:.55"' : "") + ">" + (busy && syncKind !== "year" ? "불러오는 중…" : "새 기록 불러오기") + "</button>" +
        '<button class="btn secondary" id="stravaSyncYearBtn" type="button"' + (busy ? ' disabled style="opacity:.55"' : "") + ">" + (busy && syncKind === "year" ? "불러오는 중…" : "최근 1년 불러오기") + "</button>" +
      "</div>" +
      '<div class="note mt-10" id="stravaSyncStatus" style="line-height:1.45">' + esc(bits.join(" · ")) + "</div>" +
      msgHtml +
      '<div class="btn-row mt-10" style="grid-template-columns:1fr"><button class="btn secondary" id="stravaDisconnectBtn" type="button">연결 해제</button></div>';

    const syncBtn = byId("stravaSyncBtn");
    if (syncBtn) syncBtn.addEventListener("click", onSyncClick);
    const syncYearBtn = byId("stravaSyncYearBtn");
    if (syncYearBtn) syncYearBtn.addEventListener("click", onSyncYearClick);
    const disBtn = byId("stravaDisconnectBtn");
    if (disBtn) disBtn.addEventListener("click", onDisconnectClick);
  }

  function humanError(e) {
    if (!e) return "알 수 없는 오류가 발생했어요.";
    if (e.code === "not_connected") return "스트라바 계정이 연결되어 있지 않아요.";
    if (e.status === 401 || e.status === 400) return "스트라바 연결이 만료됐어요. 연결 해제 후 다시 연결해 주세요. " + (e.message || "");
    return e.message || String(e);
  }

  function setSyncStatus(text) {
    const el = byId("stravaSyncStatus");
    if (el) el.textContent = text;
  }

  async function runSync(firstConnect) {
    syncing = true;
    syncKind = "recent";
    renderCard("");
    try {
      const res = await syncStravaActivities();
      syncing = false;
      syncKind = null;
      renderCard("");
      if (firstConnect && res.total > 0) {
        const b = app();
        if (b && typeof b.switchTab === "function") b.switchTab("overview");
      }
      return res;
    } catch (e) {
      syncing = false;
      syncKind = null;
      const msg = humanError(e);
      renderCard(msg);
      throw e;
    }
  }

  async function runSyncYear() {
    syncing = true;
    syncKind = "year";
    renderCard("");
    setSyncStatus("최근 1년 기록 불러오는 중… (0건 확인)");
    try {
      const res = await syncStravaLastYear((n) => setSyncStatus("최근 1년 기록 불러오는 중… (" + n + "건 확인)"));
      syncing = false;
      syncKind = null;
      renderCard("");
      return res;
    } catch (e) {
      syncing = false;
      syncKind = null;
      const msg = humanError(e);
      renderCard(msg);
      throw e;
    }
  }

  async function onSyncClick() {
    if (syncing) return;
    try {
      await runSync(false);
    } catch (e) {
      notify(humanError(e));
    }
  }

  async function onSyncYearClick() {
    if (syncing) return;
    try {
      await runSyncYear();
    } catch (e) {
      notify(humanError(e));
    }
  }

  function onDisconnectClick() {
    const doDisconnect = () => {
      clearAuth();
      syncing = false;
      syncKind = null;
      renderCard("");
      notify("스트라바 연결을 해제했어요. 저장된 기록은 그대로 남아 있어요.");
    };
    const b = app();
    if (b && typeof b.askConfirm === "function") {
      b.askConfirm("스트라바 연결 해제", "스트라바 계정 연결만 해제해요. 이미 불러온 라이딩 기록은 이 브라우저에 그대로 남아요.", doDisconnect);
    } else if (typeof confirm !== "function" || confirm("스트라바 연결을 해제할까요? 이미 불러온 기록은 그대로 남아요.")) {
      doDisconnect();
    }
  }

  // ==== 시작: ?code=... 콜백 처리 + URL 쿼리 즉시 정리 ====
  async function init() {
    let message = "";
    try {
      if (typeof location !== "undefined" && typeof URL === "function") {
        const url = new URL(location.href);
        const params = url.searchParams;
        const code = params.get("code");
        const oauthError = params.get("error");
        const hasOauthParams = !!(code || oauthError || params.has("scope") || params.has("state"));
        if (hasOauthParams) {
          ["code", "scope", "state", "error", "error_description"].forEach((k) => params.delete(k));
          const qs = params.toString();
          try { history.replaceState(null, "", url.pathname + (qs ? "?" + qs : "") + url.hash); } catch (e) {}
        }
        if (oauthError) {
          message = oauthError === "access_denied" ? "스트라바 연결을 취소했어요." : "스트라바 연결에 실패했어요 (" + oauthError + ").";
        } else if (code) {
          connecting = true;
          renderCard("");
          try {
            await exchangeCode(code);
            connecting = false;
            notify("스트라바 계정을 연결했어요!");
          } catch (e) {
            connecting = false;
            message = "스트라바 연결에 실패했어요: " + humanError(e);
            notify(message);
          }
          if (!message) {
            try { await runSync(true); } catch (e) { message = humanError(e); }
          }
        }
      }
    } catch (e) {
      connecting = false;
      message = humanError(e);
    }
    renderCard(message);
    // 연결되어 있고 만료 5분 전이면 자동 갱신 (페이지를 열어 둔 동안에도 주기 확인)
    if (readAuth()) {
      ensureFreshToken(false).catch(() => {});
      if (typeof setInterval === "function") {
        setInterval(() => { if (readAuth()) ensureFreshToken(false).catch(() => {}); }, 60000);
      }
    }
  }

  window.StravaOAuth = {
    init: init,
    syncStravaActivities: syncStravaActivities,
    syncStravaLastYear: syncStravaLastYear,
    activityToRide: activityToRide,
    mapStravaType: mapStravaType,
    mergeExistingRide: mergeExistingRide,
    exchangeCode: exchangeCode,
    ensureFreshToken: ensureFreshToken,
    readAuth: readAuth,
    CONNECT_URL: CONNECT_URL,
    WORKER_URL: WORKER_URL,
    AUTH_KEY: AUTH_KEY,
  };

  if (typeof document !== "undefined" && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
