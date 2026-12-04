---
domain: viewer-immersion
title: 몰입 모드 및 UI 클린 감상 패키지
status: debugging
depends_on: [00_core_foundation, core-viewer]
exposes: [isOverlayActive, resetIdleTimer, toggleUiManual, toggleFullscreen, toggleKeepNavOnHide, storageSync]
---
> 🧭 [Master Hub](../../README.md) / **viewer-immersion** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [viewer-immersion] 몰입 모드 및 UI 클린 감상 패키지

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `16/21 (76%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 3건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시 사진 뷰어의 헤더, 패딩 슬라이더, 개추 버튼, 카운터, 안내창, 하단 힌트 등 모든 UI 요소를 사용자가 사진 감상에만 집중할 수 있도록 숨겨주는 몰입형 편의 기능 패키지입니다.
마우스 미조작(2.5초) 시 UI와 커서를 자동 페이드아웃하고, 단축키 `H`(수동 숨김), `F`(브라우저 전체화면), 확장 프로그램 팝업 설정(자동 숨김 On/Off, 자동 전체화면) 및 **UI 숨김 시 사진 넘김 버튼 유지 모드(`ADR-09`)**를 제공합니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### 🚀 Active Iteration: UI 숨김 시 사진 넘김 버튼 유지 (`ADR-09` To-Be)
- [x] **Step 9 [Schema & Types / Config & State]**: `CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE`(`'keepNavButtonsOnHide'`), `state.keepNavButtonsOnHide`(기본 `true`), `state.elements.keepNavBtnEl` 정의 및 단위 테스트
  - 📂 구현: [`src/config.js :: CONFIG`](../../../src/config.js), [`src/state.js :: state`](../../../src/state.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 37)
- [x] **Step 10 [Data Access & API / Storage Sync & Popup]**: `storage_sync.js` 4키 통합 로드·`persistKeepNavSetting()`(`chrome.storage.sync`/`GM_setValue`/`GM.setValue`)·`onChanged`/지연 `get` 가드, `popup.html` `#keep-nav-on-hide-toggle` 및 `popup.js` 양방향 동기화 구현 완료
  - 📂 구현: [`src/controller/storage_sync.js :: persistKeepNavSetting, markLocalKeepNavModified`](../../../src/controller/storage_sync.js), [`popup.html`](../../../popup.html), [`popup.js :: saveKeepNavOnHide`](../../../popup.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 38)
- [x] **Step 11 [Domain Service & State / Immersion & Fullscreen]**: `immersion_controller.js`(290줄 `<= 300`줄) `hideUi(isManual, { hideNav })`·`.disagall-ui-hidden-manual`/`.disagall-keep-nav-on-hide` 제어·`syncKeepNavOverlayState()`·`applyKeepNavOnHideSetting()`·`toggleKeepNavOnHide()`·네비 버튼 `mousemove` 비복귀 가드(`isNavButtonKeptAlive`, `isActiveNavButtonTarget`), `fullscreen_controller.js`(296줄) 전체화면 진입 시 `hideUi(true, { hideNav: false })` 호출, `overlay_bindings.js`/`viewer_controller.js` 헤더 버튼 바인딩 및 초기화·re-export 연동 완료
  - 📂 구현: [`src/controller/immersion_controller.js :: syncKeepNavOverlayState, toggleKeepNavOnHide`](../../../src/controller/immersion_controller.js), [`src/controller/fullscreen_controller.js :: enterFullscreenVisualState`](../../../src/controller/fullscreen_controller.js), [`src/controller/overlay_bindings.js :: bindOverlayButtons`](../../../src/controller/overlay_bindings.js), [`src/controller/viewer_controller.js :: openViewer`](../../../src/controller/viewer_controller.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 39)
- [x] **Step 12 [UI & Integration / Overlay, CSS, Build & E2E]**: `overlay_template.js`/`overlay.js` `#disagall-btn-keep-nav` 마크업·캐시·`syncKeepNavUi()`(및 `immersion_controller.js` `syncKeepNavOverlayState()` 위임 정리), `content.css` `.disagall-btn-keep-nav`/`.disagall-keep-nav-on-hide` 반투명(`0.35`)/호버(`1.0`)/`cursor: pointer !important`/단일 이미지 `.disabled`(`0`) 스타일, `npm run build` 및 `tests/immersion.test.js`(Test 40)·`tests/immersion_e2e.test.js`(`TC-HP-08`~`TC-NG-04`) 검증 완료
  - 📂 구현: [`src/ui/overlay_template.js :: buildOverlayHtml`](../../../src/ui/overlay_template.js), [`src/ui/overlay.js :: cacheOverlayElements, syncKeepNavUi`](../../../src/ui/overlay.js), [`src/controller/immersion_controller.js :: syncKeepNavOverlayState`](../../../src/controller/immersion_controller.js), [`content.css`](../../../content.css), [`content.js`](../../../content.js), [`disagall_viewer.user.js`](../../../disagall_viewer.user.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 40), [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`PASS` — `TC-HP-08`~`TC-NG-04`)

### ✅ Baseline (As-Is 기구현 완료)
- [x] 오버레이 기본 렌더링, 패딩 조절, 줌/팬 제스처, 방향키 네비게이션, 개추 버튼

### ✅ Completed Iteration: 전체화면 모드 UX & 자동 전체화면 (`ADR-06` As-Is)

- [x] **Step 7 [Config/Popup/UI / Settings & Fullscreen Button]**: `CONFIG.STORAGE_KEY_AUTO_FULLSCREEN`, `state.autoFullscreen`/`isFullscreenMode`, `popup.html` `#auto-fullscreen-toggle` & `popup.js` 양방향 동기화, `overlay.js` 헤더 `#disagall-btn-fullscreen` 버튼 및 임시 `0px` 여백 피팅 완료
  - 📂 구현: [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js), [`popup.html`](../../../popup.html), [`popup.js`](../../../popup.js), [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`content.css`](../../../content.css) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 23~24)
- [x] **Step 8 [Controller & E2E / Fullscreen Sync & Auto-Enter Fallback]**: `immersion_controller.js` `fullscreenchange` 동기화·여백 `0px`/즉시 숨김·`openViewer` 자동 전체화면 시도 및 차단 폴백, `viewer_controller.js` 버튼 바인딩, `npm run build` 및 `tests/immersion_e2e.test.js` 검증 완료
  - 📂 구현: [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js), [`content.js`](../../../content.js), [`disagall_viewer.user.js`](../../../disagall_viewer.user.js) | 🧪 테스트: [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`PASS` — `TC-HP-06`, `TC-BD-05`, `TC-NG-03`)

### ✅ Completed Iteration: UI 숨김 시 사진 영역 확장 (`ADR-05` As-Is)

- [x] **Step 5 [UI & Fitting / CSS Overlay & Stage Expansion]**: `.disagall-header`/`.disagall-footer` 절대 배치(`content.css`), `.disagall-stage` 안전 패딩 트랜지션, `applyFittingAndPadding()` UI 숨김 시 헤더·푸터 높이(`0px`) 회수 확장(사용자 `currentPadding` 유지) 및 `zoom_pan.js` `1.0x` 복귀 리피팅 동기화 완료
  - 📂 구현: [`content.css`](../../../content.css), [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js), [`src/state.js`](../../../src/state.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 20~22)
- [x] **Step 6 [Controller & Build / Immersion Fitting Sync & E2E]**: `immersion_controller.js` `showUi()`/`hideUi()` 상태 전이 시 확대 중(`scale > 1.001`) 크기 고정 및 `1.0x` 리피팅 연동, `npm run build` 번들 동기화 및 `tests/immersion_e2e.test.js` 검증 완료
  - 📂 구현: [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js), [`content.js`](../../../content.js), [`disagall_viewer.user.js`](../../../disagall_viewer.user.js) | 🧪 테스트: [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`PASS` — `TC-HP-05`, `TC-BD-03`, `TC-BD-04`)

### ✅ Completed Iteration: 몰입 모드 & UI 클린 감상 (As-Is)

- [x] **Step 1 [Schema & Types / Config & Constants]**: `CONFIG.UI_IDLE_TIMEOUT`(2500ms), `CONFIG.STORAGE_KEY_AUTO_HIDE_UI` 상수 및 `state.idleTimer`, `state.autoHideUi`, `state.isUiHidden` 런타임 상태 정의 완료
  - 📂 구현: [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS`)
- [x] **Step 2 [Data Access & API / Storage & Popup]**: 팝업창 UI(`popup.html`)에 자동 숨김 On/Off 토글 스위치 마크업 추가 및 `popup.js` / `chrome.storage.sync` 동기화 로직 구현 완료
  - 📂 구현: [`popup.html`](../../../popup.html), [`popup.js`](../../../popup.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS`)
- [x] **Step 3 [Domain Service & State / Controller & Timer]**: 마우스 이동(`mousemove`) 감지 기반 2.5초 유휴 타이머 라이프사이클 관리, 수동 숨김 토글(`H`), 브라우저 전체화면 토글(`F`), 드래그/호버 유예 가드레일 및 `closeViewer` 정리 구현 완료
  - 📂 구현: [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS`)
- [x] **Step 4 [UI & Integration / Overlay & Styling]**: `content.css`에 `.disagall-idle` 및 `.disagall-ui-hidden` 페이드아웃/커서 숨김(드래그 커서 유지 포함) 스타일 추가, 하단 키힌트 바(`H UI숨김`, `F 전체화면`) 및 팝업 안내 업데이트, `npm run build` 번들 동기화 완료
  - 📂 구현: [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`content.css`](../../../content.css), [`popup.html`](../../../popup.html) | 🧪 테스트: [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS`)

---

## 🔄 3. Latest Session Handoff (최근 세션 인계 노트)

- **직전 완료 작업**: 2026-12-04 / `clean-code-auditor` / `viewer-immersion` **클린코드 품질 감사 완료 (`ADR-09` Step 9~12 및 전체 도메인 정합성)** — 3계층(Layer A/B/C) 분할 정적 분석 및 교차 검증 결과 `🔴 Must Fix` 0건(레이어 의존성·`ADR-09` 스펙/CSS/번들 정합성 통과), `🟡 Should Fix` 3건([`REFACTOR-06`](./verification.md#refactor-06-popupjs-499줄300줄-초과함수-길이-초과-및-3-키-불리언-보일러플레이트-중복-정리), [`REFACTOR-07`](./verification.md#refactor-07-컨트롤러스토리지-방어-가드줌-잠금safari-에러-복구고속-토글-에코-및-리스너-멱등성-보강), [`REFACTOR-08`](./verification.md#refactor-08-테스트-id-충돌tc-bd-07-중복목-셋업-8중-중복-및-미검증-엣지-케이스-보강)) 발행 및 `status: debugging` 전환
- **감사 대상 핵심 파일 목록**:
  - Layer A: [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js), [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js), [`popup.html`](../../../popup.html), [`popup.js`](../../../popup.js)
  - Layer B: [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js), [`src/controller/fullscreen_controller.js`](../../../src/controller/fullscreen_controller.js), [`src/controller/overlay_bindings.js`](../../../src/controller/overlay_bindings.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js), [`src/controller/viewer_shortcuts.js`](../../../src/controller/viewer_shortcuts.js)
  - Layer C: [`src/ui/overlay_template.js`](../../../src/ui/overlay_template.js), [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`content.css`](../../../content.css), [`tests/immersion.test.js`](../../../tests/immersion.test.js), [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js)
- **표준 검증 실행 명령어**:
  - `node --check src/config.js src/state.js src/controller/storage_sync.js src/controller/immersion_controller.js src/controller/fullscreen_controller.js src/controller/overlay_bindings.js src/controller/viewer_controller.js src/ui/overlay_template.js src/ui/overlay.js popup.js tests/immersion.test.js tests/immersion_e2e.test.js && npm test` (`PASS` — 7개 스위트 전수 통과, `immersion.test.js` 40/40, `immersion_e2e.test.js` 22/22)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - **`systematic-debugger` 리팩토링 해결 차례** (`REFACTOR-06` → `REFACTOR-07` → `REFACTOR-08`):
    - `"viewer-immersion 도메인의 REFACTOR-06 티켓 해결해줘"`로 착수 후 `REFACTOR-07`, `REFACTOR-08` 순차 해결, 완료 뒤 `user-journey-tester`로 [`verification.md`](./verification.md)의 `TC-HP-08`~`TC-NG-04`(`⏳ Pending`) 공식 QA 검증 진행 예정.
  - 주의: `popup.js`는 `popup.html`에서 미번들로 직접 로드되므로 단일 파일 내 테이블/헬퍼 정리로 `<= 300`줄 달성 필요; `fullscreen_controller.js`는 현재 296/300줄이므로 Test 31 라인 상한 주의.
