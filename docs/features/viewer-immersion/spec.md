> 🧭 [Master Hub](../../README.md) / [viewer-immersion](./README.md) / **Spec** · [Arch](./architecture.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📜 [viewer-immersion] Full-Stack Specification

## 1. 데이터 모델 및 스키마 (Data Models & Schema)

### 🟢 [As-Is 기구현]
- `CONFIG.DEFAULT_PADDING`: `24`
- `CONFIG.STORAGE_KEY_PADDING`: `'defaultPadding'`
- `CONFIG.STORAGE_KEY_AUTO_OPEN`: `'disagall_auto_open'`
- `CONFIG.UI_IDLE_TIMEOUT`: `2500` (ms, 마우스 유휴 판단 대기 시간)
- `CONFIG.STORAGE_KEY_AUTO_HIDE_UI`: `'autoHideUi'` (boolean, 기본값 `true`)
- `CONFIG.STORAGE_KEY_AUTO_FULLSCREEN`: `'autoFullscreen'` (boolean, 기본값 `false`)
- `CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE`: `'keepNavButtonsOnHide'` (`boolean`, 기본값 `true`)
- `state.idleTimer`: `NodeJS.Timeout | number | null` (마우스 유휴 타이머 ID)
- `state.autoHideUi`: `boolean` (설정 저장소에서 로드된 자동 숨김 활성화 여부, 기본 `true`)
- `state.autoFullscreen`: `boolean` (뷰어 열 때 자동 전체화면 설정 여부, 기본 `false`)
- `state.keepNavButtonsOnHide`: `boolean` (UI 숨김 시 사진 넘김 버튼 유지 여부, 스토리지 로드 값, 기본 `true`)
- `state.isUiHidden`: `boolean` (현재 수동 UI 숨김 상태 여부 플래그, 기본 `false`)
- `state.isFullscreenMode`: `boolean` (OS 전체화면 또는 `autoFullscreen` 폴백 꽉 채움 활성 상태, 기본 `false`)
- `state.isFullscreenPaddingZero`: `boolean` (전체화면 진입 시 적용되는 임시 `0px` 여백 오버라이드 활성 플래그, 기본 `false`)
- `state.elements.stageEl`: `HTMLElement | null` (`#disagall-stage` 캐시 참조)
- `state.elements.keepNavBtnEl`: `HTMLButtonElement | null` (`#disagall-btn-keep-nav`, `cacheOverlayElements()` 캐시 참조)
- `state.elements.fullscreenBtnEl`: `HTMLButtonElement | null` (`#disagall-btn-fullscreen` 캐시 참조)
- **UI 숨김 연동 동적 피팅 (`src/ui/overlay.js`, `content.css`)**:
  - `applyFittingAndPadding()`에서 `isUiHiddenState(overlayEl)` 검사 후 UI 숨김 상태(`.disagall-idle` / `.disagall-ui-hidden` / `state.isUiHidden`)이면 `headerHeight = 0`, `footerHeight = 0`으로 확장 계산 (`state.currentPadding`은 그대로 유지)
  - `.disagall-header` (`position: absolute; top: 0; left: 0;`) 및 `.disagall-footer` (`position: absolute; bottom: 0; left: 0;`)를 오버레이 배치하고, `.disagall-stage`에 `height: 100%; transition: padding-top 0.25s ease, padding-bottom 0.25s ease;` 및 동적 `paddingTop`/`paddingBottom` 적용
- **줌 연동 보호 (`src/controller/immersion_controller.js`, `src/ui/zoom_pan.js`)**:
  - `showUi()` / `hideUi()` 상태 전이 시 `state.zoom.scale <= 1.001`일 때만 `applyFittingAndPadding()` 호출 (확대 중 크기 고정)
  - `resetZoom()` 및 휠 축소로 `1.0x` 복귀 시 `applyFittingAndPadding()` 호출하여 현재 UI 상태에 맞춰 즉시 리피팅
- **전체화면 모드 & 자동 진입 폴백 (`popup.html`, `popup.js`, `overlay.js`, `fullscreen_controller.js`, `overlay_bindings.js`, `viewer_controller.js`)**:
  - 헤더 `#disagall-btn-fullscreen` 버튼 + `F` 단축키 + `fullscreenchange`/`webkitfullscreenchange` 동기화
  - 전체화면 진입 시 `state.isFullscreenPaddingZero = true`로 임시 `0px` 및 `hideUi(true, { hideNav: false })`를 적용하고 `syncPaddingSliderUi()`로 슬라이더 UI(`0` / `'0px'`)를 실화면과 동기화하며, 조작 없이 해제 시 `state.currentPadding`과 UI를 복원 (`ADR-08`, `ADR-09`)
  - 전체화면 도중 `#disagall-slider` 조작 시 `state.isFullscreenPaddingZero = false`로 즉시 오버라이드를 해제하여 조절한 여백을 실시간 리피팅하고 `defaultPadding` 스토리지에 저장 (전체화면 해제 후 유지, 다음 전체화면 재진입 시 다시 임시 `0px` 시작)
  - `openViewer()` 시 `state.autoFullscreen === true`이면 `requestFullscreen()` 시도 및 차단 시 `0px`+UI 숨김 폴백 적용 + 토스트 안내

### 🟡 [To-Be 신규/변경 대상]
현재 예정된 추가 변경사항 없음

## 2. 저장소 및 통신 계약 (Storage & Communication Contracts)
### 🟢 [As-Is 기구현]
- **Chrome Extension Storage**:
  - 키: `defaultPadding` (`number`, `0~100`, 기본값 `24`), `autoHideUi` (`boolean`, 기본값 `true`), `autoFullscreen` (`boolean`, 기본값 `false`), `keepNavButtonsOnHide` (`boolean`, 기본값 `true`)
  - 읽기 (단일 통합 로드): `immersion_controller.js` `initImmersionSettings()`(`storage_sync.js` 위임)에서 `chrome.storage.sync.get({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true }, callback)` 호출 (`src/extension.js` 독립 로드 제거)
  - 쓰기: `chrome.storage.sync.set({ defaultPadding: value })`, `chrome.storage.sync.set({ autoHideUi: value })`, `chrome.storage.sync.set({ autoFullscreen: value })`, `chrome.storage.sync.set({ keepNavButtonsOnHide: value })` (`persistKeepNavSetting()`, 1인자 호출 — `GOTCHA-03`)
- **Tampermonkey / Userscript Storage**:
  - 읽기 (단일 통합 로드): `storage_sync.js` `loadInitialSettings()`에서 `GM_getValue(key, defaultValue)` 동기 호출 또는 `Promise.all` 기반 비동기 `GM.getValue(key, defaultValue)` 폴백으로 `defaultPadding`(`24`), `autoHideUi`(`true`), `autoFullscreen`(`false`), `keepNavButtonsOnHide`(`true`) 4키 통합 로드 (`src/userscript.js` 중복 로드 제거)
  - 쓰기 (`defaultPadding`·`keepNavButtonsOnHide`): `storage_sync.js` `persistPaddingSetting()`(`defaultPadding`) 및 `persistKeepNavSetting()`(`keepNavButtonsOnHide`)에서 `GM_setValue` 또는 비동기 `GM.setValue` 폴백으로 저장 (`autoHideUi`·`autoFullscreen`은 유저스크립트에서 읽기 전용, `GOTCHA-06`)
- **동기화 및 비동기 레이스 해결 계약 (`ADR-07`, `ADR-08`, `ADR-09`)**:
  - **`onChanged` 실시간 동기화 (`sync` 영역)**:
    - `defaultPadding`: 유한 숫자(`Number.isFinite`)를 `0~100` 정수로 클램핑하여 `state.currentPadding`을 갱신하고 `syncPaddingSliderUi()`로 슬라이더 DOM(`#disagall-slider`/`#disagall-slider-val`)을 동기화(`isLockedZero = state.isFullscreenMode && state.isFullscreenPaddingZero`일 때는 `0px` 잠금 유지). 뷰어 활성·`!isLockedZero`·비확대(`scale <= 1.001`) 시에만 `applyFittingAndPadding()` 호출 (`ADR-08`). 키 삭제(`newValue === undefined`)는 `popup.js`와 동일하게 무시하며, 슬라이더 드래그(`isSliderInteracting`)·디바운스 대기(`isPaddingSavePending`)·역전된 자기 에코(`consumeSelfPaddingEcho` `superseded`)는 차단.
    - `autoHideUi`: 활성 상태에서 `false` 전환 시 타이머 해제 및 `.disagall-idle` 복원; 이미 `.disagall-idle` 또는 타이머 실행 중인 상태에서 동일 `true` 수신 시 UI를 강제 복원하지 않음.
    - `autoFullscreen`: `onChanged`로 `true` 전환 시 이미 열린 뷰어를 강제 진입시키지 않고 다음 `openViewer()`부터 적용 (`false` 전환 시 비OS 폴백 전체화면 해제).
    - `keepNavButtonsOnHide`: `storage_sync.js`(`hasLocalKeepNavEditSinceLoad`, `hasOnChangedSync.keepNavButtonsOnHide`) 및 `popup.js`(`STORAGE_KEYS.KEEP_NAV_ON_HIDE`, `DEFAULT_SETTINGS`, `syncState.dirty.keepNavButtonsOnHide`, `onChangedApplied.keepNavButtonsOnHide`)가 양방향 실시간 동기화 및 느린 초기 `get` 덮어쓰기 차단 수행.
  - **초기 비동기 `get` 지연 보정 (T0→T1→T2)**:
    - `openViewer()` 이후 초기 `storage.sync.get`이 지연 도착하면, 로컬 수정(`hasLocalPaddingEditSinceLoad`, `hasLocalKeepNavEditSinceLoad`) 및 선도착 `onChanged`(`hasOnChangedSync`)가 없는 키에 한해 반영.
    - `defaultPadding` 지연 반영 시 `applyPaddingSetting()`으로 활성·`!isLockedZero`·비확대 상태면 즉시 리피팅; `autoFullscreen === true` 지연 반영 시 오버레이가 활성이고 비전체화면이며 해당 세션에서 사용자가 `F`/버튼을 수동 조작하지 않은 경우(`!hasUserToggledFullscreenInSession`)에 한해 `enterAutoFullscreenOnOpen()` 소급 진입.

### 🟡 [To-Be 신규/변경 대상]
현재 예정된 추가 변경사항 없음

## 3. 클라이언트 상태 계약 (Client State & Lifecycle)
### 🟢 [As-Is 기구현]
- **`applyPaddingSetting(padding, { refit = true })`**: `normalizePaddingValue`로 유한 숫자·`0~100` 클램핑 검증 후 `state.currentPadding`을 갱신하고 `syncPaddingSliderUi()`로 슬라이더 DOM을 동기화(`isLockedZero = state.isFullscreenMode && state.isFullscreenPaddingZero` 시 `0px` 잠금 유지)하며, `refit && isOverlayActive() && !isLockedZero && state.zoom.scale <= CONFIG.ZOOM_EPSILON` 시 `applyFittingAndPadding()` 리피팅 (`ADR-08`).
- **`resetIdleTimer()`**:
  1. `state.idleTimer` 존재 시 `clearTimeout` 호출
  2. `mousemove` 또는 슬라이더 조작 등으로 호출되며, UI가 숨겨져 있던 상태(`.disagall-idle` 또는 `state.isUiHidden === true`)라면 즉시 UI 복원 및 커서 복원
  3. `state.autoHideUi`가 `true`이고 오버레이가 `active` 상태인 경우, `CONFIG.UI_IDLE_TIMEOUT` 후 `hideUi(false)`를 실행하는 신규 타이머 등록 (단, `keydown`·비종료 `click` 입력 시에는 숨김 상태를 유지하며 타이머를 강제 복원하지 않음)
- **`hideUi(isManual = false, { hideNav = isManual } = {})` & `showUi()`**:
  - 상단 헤더(`.disagall-header`), 하단 푸터(`.disagall-footer`), 좌우 내비게이션 버튼(`.disagall-nav-btn`)에 페이드아웃 및 `cursor: none` 적용
  - `toggleUiManual()`(`H`/`h`): `hideUi(true, { hideNav: true })`로 호출하여 `state.isUiHidden = true`와 `.disagall-ui-hidden` + `.disagall-ui-hidden-manual`을 함께 부여(모든 UI 완전 숨김)
  - `fullscreen_controller.js` `enterFullscreenVisualState()`: `uiHooks.hideUi(true, { hideNav: false })`로 호출하여 `.disagall-ui-hidden`만 부여하고 `.disagall-ui-hidden-manual`은 제거(`keepNavButtonsOnHide === true`이면 네비 버튼 유지)
  - 자동 유휴(`isManual === false`): `.disagall-ui-hidden-manual` 제거 및 `.disagall-idle` 부여
  - `showUi()`: `.disagall-idle`, `.disagall-ui-hidden`, `.disagall-ui-hidden-manual`을 모두 제거하고 `state.isUiHidden = false` 복원 (`openViewer()`/`createOverlay()` 시 `syncKeepNavOverlayState()` → `syncKeepNavUi()`로 `.disagall-keep-nav-on-hide` 및 헤더 버튼 초기화)
- **`toggleUiManual()`**: 단축키 `H` 또는 `h` 입력 시 현재 숨김 상태(`state.isUiHidden` 또는 `.disagall-idle` / `.disagall-ui-hidden`)이면 `showUi()`, 보이는 상태이면 `hideUi(true, { hideNav: true })`
- **`toggleFullscreen()`**: 단축키 `F`/`f`(`e.code === 'KeyF'`, 한글 IME `'ㄹ'` 포함) 또는 헤더 `#disagall-btn-fullscreen` 클릭 시 `document.fullscreenElement` 검사 후 `exitFullscreen()` / `requestFullscreen()` 안전 호출 (거부 시 `0px`+UI 숨김 창 전체 채움 폴백 토글)
- **`applyKeepNavOnHideSetting(enabled)` / `toggleKeepNavOnHide()` / `syncKeepNavUi()` (`ADR-09`)**:
  - `applyKeepNavOnHideSetting(enabled)`: `state.keepNavButtonsOnHide = Boolean(enabled)` 갱신 및 `syncKeepNavOverlayState()`(`syncKeepNavUi()`) 호출(숨김 상태에서도 즉시 `.disagall-keep-nav-on-hide` 클래스 및 버튼 `.active`/`aria-pressed`/`title` 반영)
  - `toggleKeepNavOnHide()`: `state.keepNavButtonsOnHide` 반전 → `syncKeepNavOverlayState()` → `markLocalKeepNavModified()` + `persistKeepNavSetting()` → `showViewerToast('UI 숨김 시 사진 넘김 버튼 유지 켜짐' | '꺼짐')` → `resetIdleTimer()`
- **네비 버튼 위 `mousemove` 비복귀 억제 (`handleOverlayMouseMove`, `ADR-09`)**:
  - `isNavButtonKeptAlive(overlayEl)`(`state.keepNavButtonsOnHide && !overlayEl.classList.contains('disagall-ui-hidden-manual')`)이고 `isActiveNavButtonTarget(e.target)`(`.disagall-nav-btn:not(.disabled)` 내부)일 때, 숨김 중이면 `updateLastPointerCoords(e)`만 갱신하고 `resetIdleTimer()`/`showUi()` 호출 생략(헤더·푸터 비복귀), 표시 중이면 이미 동작 중인 `state.idleTimer`를 리셋하지 않음(`!state.idleTimer && state.autoHideUi`일 때만 타이머 시작). `isIdleHideDeferred()`에는 네비 버튼 호버 미포함.

### 🟡 [To-Be 신규/변경 대상]
현재 예정된 추가 변경사항 없음

## 4. UI/UX 상태 전이 및 디자인 규칙 (UI States & Design Rules)
### 🟢 [As-Is 기구현]
- **Idle 자동 숨김 및 수동 숨김 상태 (`.disagall-idle`, `.disagall-ui-hidden`)**:
  - `#disagall-viewer-overlay.disagall-idle, #disagall-viewer-overlay.disagall-ui-hidden`: `cursor: none;` (드래그 중 `style*="grabbing"` 예외 외 하위 요소 커서 포함 숨김)
  - `#disagall-viewer-overlay.disagall-idle .disagall-header, #disagall-viewer-overlay.disagall-ui-hidden .disagall-header, #disagall-viewer-overlay.disagall-idle .disagall-footer, #disagall-viewer-overlay.disagall-ui-hidden .disagall-footer, #disagall-viewer-overlay.disagall-idle .disagall-nav-btn, #disagall-viewer-overlay.disagall-ui-hidden .disagall-nav-btn`: `opacity: 0; pointer-events: none; transition: opacity 0.3s ease;`
- **네비 버튼 유지 CSS 규칙 (`content.css`, `ADR-09`)**:
  - 적용 대상: `#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled)` 및 `#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled)`
  - 기본 숨김 상태: `opacity: 0.35; pointer-events: auto; cursor: pointer !important; transition: opacity 0.25s ease, background 0.2s ease, border-color 0.2s ease, width 0.2s ease;` (하위 `*` 포함 `cursor: pointer !important;`로 오버레이 `cursor: none !important` 규칙 상쇄)
  - 호버(`:hover`) 상태: `opacity: 1;` (기존 `width: 64px`, 배경·테두리 강조 유지)
  - 단일 이미지(`.disabled`): `:not(.disabled)`에서 제외되어 숨김 시 기존 `.disagall-nav-btn` 규칙(`opacity: 0; pointer-events: none; cursor: none !important;`) 적용
- **조작 복귀 상태**: `mousemove` 또는 `H` 토글 시 `.disagall-header`, `.disagall-footer`, `.disagall-nav-btn` `opacity: 1; pointer-events: auto;` (`0.15s ease`) 복귀 (`keydown`·비종료 `click`은 숨김 유지)
- **뷰어 헤더 토글 버튼 (`overlay_template.js`, `content.css`)**:
  - `.disagall-header-right` 내 `#disagall-btn-recommend`와 `#disagall-btn-fullscreen` 사이에 `#disagall-btn-keep-nav.disagall-btn.disagall-btn-keep-nav`(`aria-pressed="true"`, `<span>넘김 유지</span>` + 좌우 화살표 SVG) 배치, `.active` 시 `.disagall-btn-fullscreen.active`와 동일한 블루 강조
- **오버레이 키힌트 바 (`src/ui/overlay_template.js`)**: `.disagall-keyhints` 내 `H UI숨김`, `F 전체화면` 배지 렌더링
- **팝업 설정 (`popup.html`)**: 카드 UI 내 `몰입 모드 (UI 자동 숨김)` 토글 스위치(`#auto-hide-ui-toggle`), `뷰어 열 때 자동 전체화면`(`#auto-fullscreen-toggle`), `UI 숨김 시 사진 넘김 버튼 유지`(`#keep-nav-on-hide-toggle`, `aria-label="UI 숨김 시 사진 넘김 버튼 유지 토글"`) 및 `2.5초`/`H`/`F` 단축키 안내

### 🟡 [To-Be 신규/변경 대상]
현재 예정된 추가 변경사항 없음

## 5. 예외 처리 및 엣지 케이스 정책 (Edge Cases & Fallbacks)
### 🟢 [As-Is 기구현]
- **슬라이더 조작 및 헤더 호버**: 슬라이더 드래그 중·헤더 호버 시 타이머 숨김 유예
- **이미지 드래그 팬(Pan)**: `scale > 1.001` 드래그 중(`isDragging === true`) `grabbing` 커서 유지 및 자동 숨김 방지
- **전체화면(`F`) 중 `ESC` / 토글 비활성화(`autoHideUi === false`) / 한글 IME·슬라이더 포커스**: `ESC` 시 전체화면 우선 해제, `autoHideUi === false`여도 `H` 수동 숨김 가능, `CODE_ACTIONS`로 한글 IME 및 `range` 포커스 단축키 보호
- **단일 이미지 (`postImages.length <= 1`) (`ADR-09`)**: `.disagall-nav-btn.disabled`가 숨김 상태에서 `opacity: 0; pointer-events: none; cursor: none !important;`로 완전 감춤; 다중 이미지(`> 1`)는 순환 모듈로(`showImage`)로 양쪽 버튼 항상 활성
- **전체화면 + `H` 2단계 전환 (`ADR-09`)**: 전체화면 진입(`hideNav: false`) → `H` 1회(`showUi()`) → `H` 2회(`hideUi(true, { hideNav: true })` `.disagall-ui-hidden-manual` 완전 숨김)
- **숨김 중 네비 클릭 & 확대 중 탐색 (`ADR-09`)**: `bindStopPropagationClick`으로 배경 닫힘·헤더 복귀 차단, `showImage()` 리셋 후 `headerHeight = 0, footerHeight = 0` 확장 피팅 유지
- **느린 초기 `storage.sync.get` vs 헤더 토글 (`ADR-09`)**: `hasLocalKeepNavEditSinceLoad` 가드로 사용자 클릭이 초기 `get` 응답에 의해 덮어씌워지지 않음
- **명시적 제외 범위 (Out-of-Scope)**: 이전/다음 게시글(`↑`/`↓`) 전용 오버레이 버튼 신설, 모바일 터치 스와이프 제스처 신설, 네비 버튼 호버 시 헤더·푸터 유휴 타이머 유예

### 🟡 [To-Be 신규/변경 대상]
현재 예정된 추가 변경사항 없음
