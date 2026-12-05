> 🧭 [Master Hub](../../README.md) / [modular-bundler-migration](./README.md) / **QA** · [Arch](./architecture.md) · [Spec](./spec.md) · [ADR](./decisions.md)

# 🧪 [modular-bundler-migration] Verification & Ticket Logs

- **검증 상태**: `🟢 Sign-Off` (`0건 OPEN DEFECT` · `0건 OPEN REFACTOR` — `DEFECT-03`·`DEFECT-04` 해결 완료)
- **인수 조건 통과율**: `3 / 3 (100.0%)` · 테스트 매트릭스 `5 / 5 PASS`
- **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건`

---

## ✅ 1. 인수 조건 (Acceptance Criteria - Given/When/Then)

- **AC-01 (단일 소스 다중 플랫폼 빌드)**:
  - **Given** 개발자가 `src/` 하위 모듈과 `content.css`를 수정한 상태에서,
  - **When** `npm run build`를 실행하면,
  - **Then** 0.1초 이내에 `content.js`와 메타데이터 배너 및 CSS가 인라인 주입된 `disagall_viewer.user.js`가 정상 생성된다.
- **AC-02 (모듈 분리 무결성 및 단위·E2E 테스트 통과)**:
  - **Given** 모듈화된 `src/parser`, `src/ui`, `src/controller` 모듈 및 E2E 스위트들이 존재할 때,
  - **When** `npm test`를 실행하면,
  - **Then** 모듈 임포트, 코어 뷰어, 게시글 내비게이션, 추천, 몰입 모드 단위 5종 및 번들 E2E 2종(총 7개 스위트)이 오류 없이 100% 통과한다.
- **AC-03 (배포 ZIP 자동 패키징)**:
  - **Given** 빌드가 완료된 상태에서,
  - **When** `npm run pack`을 실행하면,
  - **Then** 필수 에셋과 매니페스트가 포함된 `disagall_viewer.zip`이 올바르게 갱신된다.

---

## 📋 2. 테스트 시나리오 매트릭스 (Test Scenario Matrix)

| ID | 구분 | 시나리오 요약 | 관련 AC | 검증 결과 (`⏳` / `PASS` / `FAIL`) | 비고 (티켓 링크) |
| :--- | :---: | :--- | :--- :---: | :---: | :--- |
| `TC-HP-01` | Happy | `npm run build` 실행 시 content.js 및 disagall_viewer.user.js 동시 생성 | `AC-01` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-backgroundjs-chromeruntimeonstartup-%EB%AF%B8%EB%93%B1%EB%A1%9D%EC%9C%BC%EB%A1%9C-safari-webextension-%EC%9E%AC%EC%8B%9C%EC%9E%91-%EC%8B%9C-%EC%BB%A8%ED%85%8D%EC%8A%A4%ED%8A%B8-%EB%A9%94%EB%89%B4-%EC%86%8C%EC%8B%A4) (실증 로그: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log)) |
| `TC-HP-02` | Happy | `npm test` 실행 시 7개 단위·E2E 테스트 스위트 전원 통과 | `AC-02` | `PASS` | - |
| `TC-HP-03` | Happy | `npm run pack` 실행 시 무결한 배포 ZIP 생성 | `AC-03` | `PASS (Fixed in DEFECT-01)` | [`DEFECT-01`](#defect-01-safari-%ED%99%95%EC%9E%A5-%EB%B2%88%EB%93%A4-v100-%EC%9E%A5%EA%B8%B0-%EB%AF%B8%EB%8F%99%EA%B8%B0%ED%99%94-%EB%B0%8F-userscript-%EB%9F%B0%EC%B2%98-css-%EB%88%84%EB%9D%BD) (`disagall_viewer.zip` 재생성 및 Safari 리소스 동기화 완료) |
| `TC-BD-01` | Boundary | `content.css` 비어있거나 특수문자 포함 시 인라인 JSON 문자열 처리 | `AC-01` | `PASS` | - |
| `TC-NG-01` | Negative | 모듈 문법 에러 발생 시 esbuild 에러 출력 및 비정상 종료(exit code 1) | `AC-01` | `PASS` | - |

---

## 🚨 3. 결함 리포트 (Defect Logs)

### [DEFECT-01] Safari 확장 번들 v1.0.0 장기 미동기화 및 Userscript 런처 CSS 누락
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 위치**: 🟠 P1 High | [`build.js`](../../../build.js#L22-L87), [`content.css`](../../../content.css#L552-L581), [`src/userscript.js#L21-L39`](../../../src/userscript.js#L21-L39), `safari_extension/DisagallViewerSafari/DisagallViewerSafari Extension/Resources/`
- **원인 및 실증**: 모듈화 이전(`46774e1`) 인라인 유저스크립트 스타일에 있던 `#disagall-quick-launcher` 규칙이 `content.css` 분리 과정에서 누락되어 `disagall_viewer.user.js`의 런처 버튼 스타일이 실종되었으며, `build.js`가 루트 산출물(`content.js`, `disagall_viewer.user.js`)만 생성하고 `safari_extension/.../Resources/` 및 `disagall_viewer.zip`을 동기화하지 않아 Safari 확장 번들이 v1.0.0 상태에 정지해 있었음(`tests/module_import.test.js` Test 4 Red 재현 확인).
- **해결 내역**:
  - **수정 파일**: [`content.css`](../../../content.css#L552-L581), [`build.js`](../../../build.js#L22-L87), [`tests/module_import.test.js`](../../../tests/module_import.test.js#L1-L70) (+ 빌드/패키징 산출물 `content.js`, `disagall_viewer.user.js`, `disagall_viewer.zip`, `safari_extension/.../Resources/` 9종 동기화)
  - **원인 및 조치**: `content.css`에 `#disagall-quick-launcher` 및 `#disagall-quick-launcher:hover` 고정 플로팅 버튼 스타일(`-webkit-backdrop-filter` 포함)을 복구해 `build.js`의 `__INJECTED_CSS__` 인라인 주입에 반영함. 또한 `build.js`에 `EXTENSION_ASSETS` 9종(`manifest.json`, `background.js`, `content.js`, `content.css`, `popup.html`, `popup.js`, `icon16.png`, `icon48.png`, `icon128.png`)을 `safari_extension/DisagallViewerSafari/DisagallViewerSafari Extension/Resources/`로 자동 복사하는 `syncSafariResources()` 단계를 통합하고 `npm run pack`으로 `disagall_viewer.zip`을 최신화함.
  - **회귀 테스트 결과**: `node tests/module_import.test.js` (`4/4 PASS`), `npm test` (5개 스위트 전량 `PASS`), `node tests/immersion_e2e.test.js` (`15/15 PASS`), `npm run build` (`PASS`), `npm run pack` (`PASS`), `node --check` (`PASS`)

### [DEFECT-02] 크로스 브라우저 확장/유저스크립트 접합부 결함 (`background.js` Safari 크래시·`userscript.js` 클릭 이탈·`GM.*` 미지원)
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 유형**: 🟠 P1 High | `Crash / Cross-Browser Runtime Seam`
- **발생 위치**: [`background.js#L2-L51`](../../../background.js#L2-L51), [`src/userscript.js#L47-L56`](../../../src/userscript.js#L47-L56), [`build.js#L15-L20`](../../../build.js#L15-L20), [`src/controller/storage_sync.js#L103-L120`](../../../src/controller/storage_sync.js#L103-L120), [`#L225-L234`](../../../src/controller/storage_sync.js#L225-L234)
- **실증 여부**: `✅ Empirical Probe & Red-to-Green Reproduced`
- **해결 내역**:
  - **수정 파일**: [`background.js`](../../../background.js#L2-L51), [`src/userscript.js`](../../../src/userscript.js#L47-L56), [`build.js`](../../../build.js#L15-L20), [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js#L103-L234), [`tests/module_import.test.js`](../../../tests/module_import.test.js#L75-L534) (+ 빌드 산출물 `content.js`, `disagall_viewer.user.js`, `safari_extension/.../Resources/` 동기화)
  - **원인 및 조치**: ① `background.js` `onInstalled`에 `chrome.contextMenus.removeAll` 선행 제거 및 콜백 `chrome.runtime?.lastError` 확인을 적용하고, `onClicked`에 `tab && typeof tab.id === 'number' && tab.id >= 0` 가드와 콜백 기반 `sendMessage(..., cb)` + Thenable 확인 후 `.catch()` 체이닝을 적용함. ② `src/userscript.js` 캡처 `click` 리스너에 `defaultPrevented`·`button !== 0`·수정키(`metaKey`/`ctrlKey`/`shiftKey`/`altKey`) 무시 가드를 추가하고 `openViewerForImageTarget(e.target)`가 `true`일 때만 `preventDefault()`/`stopPropagation()`을 호출해 `<a>` 래핑 이미지 클릭 이탈을 차단함. ③ `build.js` `USERSCRIPT_BANNER`(및 `spec.md`)에 `@grant GM.getValue`·`@grant GM.setValue`를 추가하고 `src/controller/storage_sync.js`에 `Promise.all` 기반 `GM.getValue`(`seq === initialSettingsLoadSeq` 가드·`.catch` 무음 처리) 및 `GM.setValue`(Thenable `.catch` 방어) 폴백을 구현함(`DEFAULT_SETTINGS` 통합으로 292줄 유지).
  - **회귀 테스트 결과**: `npm run build && npm test && node --check background.js src/userscript.js build.js src/controller/storage_sync.js tests/module_import.test.js` (`PASS` — 7개 스위트 전량 통과, `tests/module_import.test.js` Test 5~7 포함)

### [DEFECT-03] Userscript 전역 캡처 클릭 및 `V` 단축키가 비-게시글 썸네일 및 텍스트 글 링크 이동 차단
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 유형**: 🟠 P1 High | `Seam Mismatch / UX Hijack`
- **발생 위치**: [`src/userscript.js :: click, keydown`](../../../src/userscript.js#L48-L59), [`src/controller/viewer_controller.js :: openViewerForImageTarget`](../../../src/controller/viewer_controller.js#L164-L183), [`src/controller/viewer_shortcuts.js :: handleGlobalViewerShortcut`](../../../src/controller/viewer_shortcuts.js#L14-L87)
- **실증 증적**: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log) (`✅ Empirical Probe & Red-to-Green Reproduced`)
- **해결 내역**:
  - **수정 파일**: [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js#L164-L183), [`src/controller/viewer_shortcuts.js`](../../../src/controller/viewer_shortcuts.js#L14-L87), [`tests/module_import.test.js`](../../../tests/module_import.test.js#L190-L793) (+ 빌드 산출물 `content.js`, `disagall_viewer.user.js`, `safari_extension/.../Resources/` 동기화)
  - **원인 및 조치**: `openViewerForImageTarget(target)`에서 `img.closest(POST_BODY_CONTAINER_SELECTORS)` 본문 컨테이너 소속을 필수로 선검사해 비-게시글 썸네일 및 텍스트 전용 게시글 본문 외 `<a><img></a>` 클릭 시 `openViewer()`(`alert` 포함) 호출을 차단하고, 무조건 `true` 반환 대신 `isOverlayActive()`를 반환하도록 수정함. 또한 `viewer_shortcuts.js`에 `canOpenGlobalShortcut` 콜백 가드를 추가하고 `viewer_controller.js`의 `setViewerShortcutCallbacks()`에서 `hasPostBodyContainer()`를 연결해 비-게시글 페이지의 `V` 단축키 오작동을 차단함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/viewer_controller.js src/controller/viewer_shortcuts.js tests/module_import.test.js` (`PASS` — 7개 스위트 전량 통과, `tests/module_import.test.js` Test 10 포함)

### [DEFECT-04] `background.js` `chrome.runtime.onStartup` 미등록으로 Safari WebExtension 재시작 시 컨텍스트 메뉴 소실
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 유형**: 🟠 P1 High | `Lifecycle / Entrypoint Loss`
- **발생 위치**: [`background.js :: ensureViewerContextMenu`](../../../background.js#L18-L31)
- **실증 증적**: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log) (`✅ Deterministic Trace Verified` — 수정 전 등록 리스너 `['runtime.onInstalled', 'contextMenus.onClicked']`)
- **해결 내역**:
  - **수정 파일**: [`background.js`](../../../background.js#L18-L31), [`tests/module_import.test.js`](../../../tests/module_import.test.js#L795-L880) (+ `npm run build`로 `safari_extension/DisagallViewerSafari/DisagallViewerSafari Extension/Resources/background.js` 동기화)
  - **원인 및 조치**: `background.js`가 `chrome.runtime.onInstalled`에서만 메뉴를 생성해 비영구 백그라운드인 Safari WebExtension 재시작 시 컨텍스트 메뉴가 소실되었음. `ensureViewerContextMenu()`(`chrome.contextMenus.removeAll` + `lastError` 확인 후 `createViewerContextMenu()`)를 추출해 `chrome.runtime.onInstalled.addListener(ensureViewerContextMenu)`와 `chrome.runtime.onStartup?.addListener?.(ensureViewerContextMenu)` 양쪽에 등록함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check background.js tests/module_import.test.js` (`PASS` — 7개 스위트 전량 통과, `tests/module_import.test.js` Test 11 포함)

---

## 🧐 4. 코드 품질 감사 리포트 (Audit & Refactoring Logs)

### [REFACTOR-01] `npm test` E2E 스위트 연동, 무단언 스크래치 테스트 정리 및 E2E 타이머 헬퍼 공용화
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도**: 🟡 Should Fix (권장 조치)
- **위치**: [`package.json#L13`](../../../package.json#L13), [`tests/helpers/fake_timer_env.js`](../../../tests/helpers/fake_timer_env.js), [`tests/immersion_e2e.test.js#L9`](../../../tests/immersion_e2e.test.js#L9), [`tests/post_navigation_e2e.test.js#L9`](../../../tests/post_navigation_e2e.test.js#L9), [`build.js#L56-L97`](../../../build.js#L56-L97)
- **위반 규칙**: 테스트 파이프라인 완결성 / 중복 코드 / 죽은 스크래치 코드 위생
- **해결 내역**:
  - **수정·생성·삭제 파일**: [`tests/helpers/fake_timer_env.js`](../../../tests/helpers/fake_timer_env.js)(신규), [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js#L9), [`tests/post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L9), [`build.js`](../../../build.js#L53-L97), [`package.json`](../../../package.json#L13) (`tests/test_dc_sample.js`, `tests/test_rows_dc.js` 삭제)
  - **원인 및 조치**: `tests/helpers/fake_timer_env.js`로 `createFakeTimerEnv()`를 공용화하여 E2E 2종 중복을 제거하고, 무단언 스크래치 파일(`tests/test_dc_sample.js`, `tests/test_rows_dc.js`)을 삭제함. `build.js`의 `build()`(42줄)를 `buildExtensionBundle(rootDir)`(13줄)·`buildUserscriptBundle(rootDir, cssContent)`(15줄)·`build()`(11줄)로 분할하고(기존 배너/esbuild 옵션/`syncSafariResources()` 100% 유지), `package.json` `"test"` 스크립트에 `immersion_e2e.test.js`·`post_navigation_e2e.test.js`까지 7개 스위트를 연동함.
  - **회귀 테스트 결과**: `npm run pack` (`PASS`), `npm test` (`7개 스위트 전량 PASS` — `module_import`, `core_viewer`, `post_navigation`, `recommend`, `immersion`, `immersion_e2e` 16/16, `post_navigation_e2e` 11/11), `node --check` (`PASS`)

### [REFACTOR-02] `userscript.js` 매직 넘버·DOM 방어 가드 및 `package.json` 메타데이터 정합화
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도**: 🟢 Nitpick (사소함 - 묶음 위생 정리)
- **위치**: [`src/config.js#L23`](../../../src/config.js#L23), [`src/userscript.js#L22-L29`](../../../src/userscript.js#L22-L29), [`#L71`](../../../src/userscript.js#L71), [`src/controller/viewer_controller.js#L185`](../../../src/controller/viewer_controller.js#L185), [`package.json#L4`](../../../package.json#L4), [`#L21`](../../../package.json#L21)
- **위반 규칙**: 코드 위생(매직 넘버·메타데이터 불일치) / 방어 코드
- **해결 내역**:
  - **수정 파일**: [`src/config.js`](../../../src/config.js#L23), [`src/userscript.js`](../../../src/userscript.js#L2-L71), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js#L2-L185), [`package.json`](../../../package.json#L4-L21), [`tests/module_import.test.js`](../../../tests/module_import.test.js#L537-L629) (+ 빌드 산출물 `content.js`, `disagall_viewer.user.js`, `safari_extension/.../Resources/` 동기화)
  - **원인 및 조치**: `CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS = 1000` 상수를 도입해 `src/userscript.js`의 하드코딩 `1000`과 `src/controller/viewer_controller.js`의 `scheduleQuickLauncherFallback()` 기본 지연 인자를 일원화함. `src/userscript.js` 스타일 주입 경로에 `document.head || document.documentElement` null 방어와 `initQuickLauncher()` 선두 `if (!document.body) return;` 방어를 추가함. `package.json` `description`에서 마크다운 배지를 제거해 영문 설명으로 정리하고 `license`를 루트 `LICENSE`와 일치하도록 `"MIT"`로 수정함. `tests/module_import.test.js` Test 8에서 메타데이터·상수·null DOM 가드를 검증함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/config.js src/userscript.js src/controller/viewer_controller.js tests/module_import.test.js` (`PASS` — 7개 스위트 전량 통과, Test 8 포함)
