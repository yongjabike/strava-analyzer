# 🚵 스트라바 분석기 — 웹(PWA) 배포 패키지

피클 미니앱으로 만든 **스트라바 분석기**를 누구나 링크 하나로 접속해 쓰는 **무료 정적 웹사이트(PWA)** 로 옮긴 패키지입니다.
서버·DB·빌드 도구가 필요 없습니다. 폴더째로 GitHub Pages 또는 Cloudflare Pages에 올리면 바로 주소가 나옵니다.

- 공개 정적 데이터: 대회 일정 45건(2026년 33 · 2027년 12), 전국 인기 구간 36곳
- 첫 방문자: 예시 데이터 12건으로 화면이 바로 채워짐 (CSV·GPX를 올리면 내 데이터로 전환)
- 모든 기록은 **이 브라우저의 `localStorage`에만** 저장 (서버 전송 없음)
- 개인 기록·이름·연락처·계정 정보는 **한 건도 들어 있지 않음**

---

## 1. 들어 있는 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 화면 전체 (PWA 메타 태그, SVG 아이콘 심볼 포함) |
| `styles.css` | 스타일 (라이트/다크 자동, PC·태블릿 반응형 보정 포함) |
| `app.js` | 분석 로직 (요약·기록·대회일정·구간검색기·불러오기) |
| `strava-oauth.js` | 스트라바 공식 API(OAuth 2.0) 원클릭 자동 연동 — 토큰은 이 브라우저 `localStorage`(`sa:strava_auth`)에만 저장 |
| `defaults.js` | 첫 방문자용 공개 기본 데이터 — 인기 구간 36곳, 2026·2027 대회 일정. `localStorage`에 없을 때만 채워 넣음 |
| `manifest.webmanifest` | PWA 설치용 정보 (앱 이름·아이콘·theme_color `#FC4C02`) |
| `sw.js` | 서비스 워커 — 오프라인 캐시 (페이지는 Network-first, 정적 자원은 Stale-while-revalidate) |
| `icons/icon-192.png` · `icons/icon-512.png` | 앱 아이콘 (다크 차콜 + 오렌지 파워 커브 & 자전거) |
| `icons/icon-maskable-512.png` | 안드로이드 어댑티브(마스커블) 아이콘 |
| `README.md` | 이 문서 |

> ⚠️ 이 폴더 **밖에 있는** 개인 백업 파일(`work/strava-real-rides/`, `real_data.js`, `activities.csv` 등)은 절대 같이 올리지 마세요.

### 로컬에서 미리 보기

이 폴더에서 아래 명령을 실행하고 브라우저로 `http://localhost:8000` 을 엽니다. (서비스 워커는 `localhost` 또는 HTTPS에서만 동작)

```bash
python3 -m http.server 8000
```

---

## 2. 무료로 배포하기 — 초간단 3단계

### 방법 A. GitHub Pages (추천 · 계정만 있으면 바로)

1. **새 저장소 만들기** — GitHub → `New repository` → 이름 예: `strava-analyzer` → **Public** → `Create repository`
2. **파일 올리기** — 저장소 화면에서 `Add file → Upload files` → 이 `web/strava-analyzer/` 폴더의 **내용물 전부**를 드래그
   (`index.html`, `styles.css`, `app.js`, `defaults.js`, `manifest.webmanifest`, `sw.js`, `README.md`, `icons/` 폴더째) → 아래 `Commit changes`
   - `index.html`은 저장소 맨 위(루트)에 있어야 합니다. `web/strava-analyzer/index.html`처럼 한 겹 더 들어가면 안 됩니다.
3. **Pages 켜기** — 저장소 → `Settings → Pages` → `Build and deployment → Source: Deploy from a branch` → Branch: `main` · 폴더: `/ (root)` → `Save`
   - 1~2분 뒤 상단에 주소가 나옵니다: `https://<깃허브아이디>.github.io/<저장소이름>/`
   - 아이디가 `<아이디>.github.io` 인 저장소에 올리면 `https://<아이디>.github.io/` 로 바로 열립니다.

**수정할 때**: 파일을 다시 올려 커밋한 뒤 `sw.js` 맨 위 `CACHE_VERSION` 값을 한 단계 올려 주세요(예: `v1` → `v2`). 그래야 방문자 브라우저에 새 버전이 바로 반영됩니다.

### 방법 B. Cloudflare Pages (대안 · 커스텀 도메인·속도·대역폭 무제한 무료)

1. [dash.cloudflare.com](https://dash.cloudflare.com) → `Workers & Pages` → `Create` → `Pages` → `Upload assets` (Direct Upload)
2. 프로젝트 이름 입력(예: `strava-analyzer`) → `Create project` → 이 폴더를 통째로 드래그 & 드롭 → `Deploy site`
3. 무료 주소 `https://<프로젝트이름>.pages.dev` 가 바로 생깁니다. `Custom domains` 탭에서 티스토리 도메인 같은 내 도메인도 붙일 수 있어요.

GitHub 저장소를 연결해 두면 `git push` 할 때마다 자동 배포됩니다. (Build command 없음, Output directory: `/`)

### 스마트폰에 앱처럼 설치 (PWA)

- **Android 크롬**: 주소 열기 → 오른쪽 위 `⋮` → `앱 설치` 또는 `홈 화면에 추가`
- **iPhone 사파리**: 주소 열기 → 공유 버튼 → `홈 화면에 추가`
- 설치하면 주소창 없이 독립 앱처럼 열리고, 한 번 열어 두면 인터넷이 없어도 화면이 뜹니다.

---

## 3. 첫 방문자 화면과 데이터

- 처음 열면 **예시 데이터 12건**으로 요약·차트가 채워지고 상단 배지가 `예시 데이터`로 표시됩니다.
- `대회일정` 탭: 2027년 12건 / 2026년 33건, 차종 필터, 대회를 누르면 요강·접수 일정과 **GPX/공식 안내 새 탭 열기** 버튼이 펼쳐집니다. (공개 공지 기준 2026-12-23 스냅샷 — 참가 전 주최 측 최신 공지 확인)
- `구간검색기` 탭: 전국 인기 구간 36곳(권역별)과 내 FTP 기준 예상 시간. 구간을 눌러 내 도전 기록을 기기에 저장할 수 있습니다.
- `불러오기` 탭
  - **스트라바 자동 연동**: `스트라바 계정 연결하기` → `새 기록 불러오기`(OAuth 2.0, 최대 3페이지 증분 수집) · `최근 1년 불러오기`(최근 1년 전체, 최대 15페이지) 또는 `연결 해제`
  - 스트라바 웹에서 받은 `activities.csv` 또는 `.gpx` 파일 업로드 → 내 데이터로 전환 (`파일은 브라우저 안에서만 분석`)
  - 신체·FTP 설정, 인바디 입력, 언어·단위·국가·시간대 설정
  - **내 데이터 JSON 백업 다운로드 / 백업 JSON 복원** — `sa:`로 시작하는 저장 항목 전부(라이딩·설정·인바디·파워 커브 입력·구간 기록·알림 표시·인기 구간·대회 일정)를 JSON 한 파일로 내려받고 되돌립니다. 브라우저 캐시 삭제·기기 변경 전에 백업하세요.
- 브라우저·기기마다 저장소가 따로입니다(동기화 없음). 백업 파일로 옮기면 됩니다.

---

## 4. 2단계 확장 — 스트라바 공식 API 자동 불러오기 (OAuth + Cloudflare Workers)

웹 버전의 `불러오기` 탭 맨 위 **스트라바 자동 연동** 카드에서 스트라바 공식 API(OAuth 2.0)로 본인 기록을 원클릭으로 불러옵니다. (`strava-oauth.js`)
브라우저에 `Client Secret`을 둘 수 없으므로 **Cloudflare Workers 무료 함수 1개**를 중계기로 씁니다. DB는 필요 없고 토큰은 방문자 브라우저에만 저장됩니다.

### 4-1. 스트라바 API 앱 등록 (무료)

1. `https://www.strava.com/settings/api` → `Create Your API Application`
   - Application Name / Category / Website: `https://<내 페이지 주소>`
   - **Authorization Callback Domain**: 내 Workers 주소의 도메인 (예: `strava-auth.<내계정>.workers.dev`) 또는 Pages 도메인
2. 발급되는 **Client ID** 와 **Client Secret** 확인
3. 참고: 새로 만든 앱은 기본이 소규모(본인 계정 중심) 한도이고, 요청 한도는 15분에 100회 · 하루 1,000회입니다. 불특정 다수에게 열려면 Strava 쪽 앱 승인 절차가 필요합니다.
4. 사용할 권한(scope)은 `activity:read_all` (비공개 활동 포함 전체 기록 읽기) — 읽기 전용이면 충분합니다.

### 4-2. Cloudflare Worker 중계기 (배포됨)

브라우저에는 비밀값을 둘 수 없으므로 **Cloudflare Workers 무료 함수 1개**가 토큰 교환만 대신합니다. 서버 DB는 없고 토큰을 저장하지 않습니다.
Worker에는 `STRAVA_CLIENT_ID` · 비밀값(Client Secret) · `ALLOWED_ORIGIN`(예: `https://yongjabike.github.io`)을 Environment Variables/Secret으로 넣어 둡니다.

| 요청 | 본문 | 응답 |
| --- | --- | --- |
| `POST /token` | `{ code }` | `{ access_token, refresh_token, expires_at, athlete }` |
| `POST /refresh` | `{ refresh_token }` | `{ access_token, refresh_token, expires_at }` |
| `GET /health` | — | `{ ok: true }` |

CORS는 `ALLOWED_ORIGIN` 출처만 허용하며, 비밀값은 Worker에서만 스트라바 토큰 엔드포인트로 전달됩니다.

### 4-3. 웹 앱에서 동작하는 방식 (`strava-oauth.js`)

1. `스트라바 계정 연결하기` → 스트라바 인가 화면(`client_id=312331`, `redirect_uri=https://yongjabike.github.io/strava-analyzer/`, `scope=read,activity:read_all`) → 동의 후 페이지로 `?code=...` 로 돌아옵니다.
2. `strava-oauth.js`가 URL의 `code`를 감지해 Cloudflare Worker `POST /token` 으로 토큰을 교환하고, `sa:strava_auth`(이 브라우저 `localStorage`)에 저장한 뒤 주소창의 `code`·`scope` 쿼리를 `history.replaceState`로 즉시 지웁니다.
3. 토큰 만료 5분 전이면 자동으로 `POST /refresh` 로 갱신합니다.
4. `새 기록 불러오기` → `GET /athlete/activities` (최대 3페이지, 기존 최신 활동 ID를 만나면 종료) → 기존 기록과 `strava_<id>` 기준으로 병합(기존 `peaks`·수동 보강 필드는 덮어쓰지 않음) → 저장 후 화면을 다시 그립니다.
   `최근 1년 불러오기` → `GET /athlete/activities?after=<366일 전>&per_page=100&page=1..15` (최대 1,500건) — 기존 활동 ID를 만나도 멈추지 않고 끝까지 훑어 누락된 기록을 채웁니다.
5. 활동 타입 매핑: `VirtualRide`→실내(`indoor`), `MountainBikeRide`·`GravelRide`·`EMountainBikeRide`→MTB(`mtb`), `EBikeRide`→E-Bike(`other`), `Ride`→라이딩(`road`), `Run`·`TrailRun`→러닝(`run`), 그 외→기타(`other`).
6. `연결 해제`는 `sa:strava_auth`만 지우고, 이미 저장된 라이딩 기록은 그대로 둡니다.

> 🔐 보안: 토큰은 이 브라우저 `localStorage`에만 있고 Worker는 저장하지 않습니다. **백업 JSON(`내 데이터 JSON 백업 다운로드`)에는 `sa:strava_auth` 토큰 키가 자동으로 제외**됩니다. Worker에는 CORS 허용 출처 제한을 꼭 두세요.

---

## 5. 알려진 제한 사항

- 데이터는 **브라우저·기기별 `localStorage`** 에만 저장됩니다. 시크릿 모드·다른 브라우저·다른 기기와 자동 동기화되지 않으니 백업 JSON으로 옮겨 주세요.
- 자동 스트라바 연동은 이 브라우저에 토큰이 저장된 상태에서만 동작하며, Strava API 한도상 앱에 등록·승인된 계정 위주입니다. 안 되면 `activities.csv` · `.gpx` 업로드로 불러올 수 있습니다.
- 기본 대회 일정(45건)과 인기 구간(36곳)은 2026-12-25 기준 공개 자료 스냅샷입니다. 대회 접수 일정은 바뀔 수 있으니 공식 공지를 확인하세요. 외부 GPX/요강 링크는 주최 측 사정으로 만료될 수 있습니다.
- 서비스 워커·설치형 PWA는 **HTTPS**(GitHub Pages·Cloudflare Pages 기본 제공) 또는 `localhost`에서만 동작합니다.
- 파일을 수정해 다시 배포할 때는 `sw.js`의 `CACHE_VERSION`을 올려야 방문자에게 새 버전이 반영됩니다.
- 인바디·식단·훈련 추천은 입력값 기반 참고용이며 의료 진단이 아닙니다.
- 광고(구글 애드센스)는 아직 붙어 있지 않습니다. 나중에 붙이려면 `index.html`의 `</head>` 앞에 애드센스 스크립트를 넣고, 사이트 루트에 `ads.txt`를 추가하면 됩니다.
