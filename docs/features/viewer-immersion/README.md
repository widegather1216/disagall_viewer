---
domain: viewer-immersion
title: 몰입 모드 및 UI 클린 감상 패키지
status: debugging
depends_on: [00_core_foundation, core-viewer]
exposes: [isOverlayActive, resetIdleTimer, toggleUiManual, toggleFullscreen, storageSync]
---
> 🧭 [Master Hub](../../README.md) / **viewer-immersion** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [viewer-immersion] 몰입 모드 및 UI 클린 감상 패키지

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 8/8` Steps
- **QA 통과율**: `14/16 (88%)` | **미해결 티켓**: `🚨 DEFECT: 2건` | `🧐 REFACTOR: 1건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시 사진 뷰어의 헤더, 패딩 슬라이더, 개추 버튼, 카운터, 안내창, 하단 힌트 등 모든 UI 요소를 사용자가 사진 감상에만 집중할 수 있도록 숨겨주는 몰입형 편의 기능 패키지입니다.
마우스 미조작(2.5초) 시 UI와 커서를 자동 페이드아웃하고, 단축키 `H`(수동 숨김), `F`(브라우저 전체화면) 및 확장 프로그램 팝업 설정(자동 숨김 On/Off)을 제공합니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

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

- **직전 완료 작업**: 2026-11-28 / `systematic-debugger` / `viewer-immersion` `DEFECT-04` (`🔴 P0 Critical`) 해결 — `state.fullscreenFallbackTimer` 추가 및 `fullscreen_controller.js`(296줄)의 `hasObservedOsFullscreen` 조기 리셋 제거·non-Thenable `pendingEventRequest`/300ms 타임아웃 폴백·`webkitfullscreenchange`/`webkitfullscreenerror`/실패 후 ESC 복원 적용 및 `tests/immersion.test.js` Test 33(Case A~D) 추가
- **남은 점검·수정 대상 핵심 파일**:
  - [`popup.js`](../../../popup.js): 드래그 중 지연 `onChanged`·초기 `storage.get` 덮어쓰기, 닫힘 시 디바운스 유실, `storage.set(payload, undefined)` 시그니처 불일치 (`DEFECT-05`)
  - [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js), [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js): 고아 자기-에코로 향후 팝업 변경 묵살, `closeViewer()` 에코 큐 파기, `touchcancel` 미바인딩 고착 (`DEFECT-06`)
  - [`tests/immersion.test.js`](../../../tests/immersion.test.js), [`spec.md`](./spec.md), [`architecture.md`](./architecture.md): `ADR-08` `onChanged` `isLockedZero` 분기 테스트 및 문서 동기화 (`REFACTOR-05`)
- **Recent Commits**:
  - `afcc1ec` - `test(immersion): add Test 33 for WebKit fullscreen and exit failure`
  - `8b12e89` - `fix(immersion): handle non-promise WebKit fullscreen transitions safely`
  - `8dc4cf5` - `docs(immersion): register DEFECT-04..06 and REFACTOR-05 audit tickets`
  - `71ed177` - `docs(immersion): record ADR-08 fullscreen slider policy and handoff`
  - `e9d6215` - `test(immersion): verify fullscreen 0px slider sync and live unlock`
  - `68d93f0` - `feat(immersion): allow live padding slider override in fullscreen mode`
- **Working Tree State**: 🟢 Clean (No uncommitted changes)
- **실행 검증 명령 및 결과**:
  - `npm run build && npm test && node --check src/controller/fullscreen_controller.js src/state.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 33/33·`immersion_e2e.test.js` 17/17·7개 스위트 전수 통과)
  - 미해결 티켓 (`2 / 1` — `🚨 DEFECT: 2건`, `🧐 REFACTOR: 1건`)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 최우선 착수 대상: `viewer-immersion` [`DEFECT-05`](./verification.md#defect-05-popupjs-%EB%93%9C%EB%9E%98%EA%B7%B8-%EC%A4%91-%EC%A7%80%EC%97%B0-onchanged%EC%B4%88%EA%B8%B0-storageget-%EB%8D%AE%EC%96%B4%EC%93%B0%EA%B8%B0-%EB%8B%AB%ED%9E%98-%EC%8B%9C-%EB%94%94%EB%B0%94%EC%9A%B4%EC%8A%A4-%EC%9C%A0%EC%8B%A4-%EB%B0%8F-storageset-undefined-%EC%8B%9C%EA%B7%B8%EB%8B%88%EC%B2%98-%EB%B6%88%EC%9D%BC%EC%B9%98) · [`DEFECT-06`](./verification.md#defect-06-storage_syncjs-%EA%B3%A0%EC%95%84-%EC%9E%90%EA%B8%B0-%EC%97%90%EC%BD%94%EB%A1%9C-%ED%96%A5%ED%9B%84-%ED%8C%9D%EC%97%85-%EB%B3%80%EA%B2%BD-%EC%98%81%EA%B5%AC-%EB%AC%B5%EC%82%B4-closeviewer-%EC%A7%81%ED%9B%84-%EC%97%90%EC%BD%94-%ED%81%90-%ED%8C%8C%EA%B8%B0-%EB%B0%8F-touchcancel-%EB%AF%B8%EB%B0%94%EC%9D%B8%EB%94%A9-%EA%B3%A0%EC%B0%A9) (`systematic-debugger` 위임).
  - 사용자 컨펌 필요(`REFACTOR-05`): `spec.md#L39` `GM_setValue('autoHideUi', value)` Spec-Code Drift (① Userscript 메뉴 커맨드 저장 구현 vs ② 현행 읽기 전용 동작으로 `spec.md` 역갱신).
  - 참고: 실제 오버레이 패딩 슬라이더의 DOM ID는 `#disagall-slider`(스펙 표기 `#disagall-padding-slider` 대신 실제 마크업 `src/ui/overlay_template.js#L31`)임.
