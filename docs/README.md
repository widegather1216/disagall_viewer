# 🧭 Disagall Viewer Master Control Tower (Living Wiki Hub)

> **최종 업데이트**: 2026-12-05 (by `systematic-debugger` — `viewer-immersion` `DEFECT-09` 🟠 P1 해결 · **전 5개 도메인 100% `🟢 Sign-Off` / 미해결 티켓 0건**)

## 🎯 1. Current Spotlight (현재 포커스 & 다음 추천 액션)

- **Active 도메인**:
  - [`viewer-immersion`](./features/viewer-immersion/README.md) (`🟢 Sign-Off` · `DEFECT-09` 해결 · [QA](./features/viewer-immersion/verification.md))
- **현재 단계 (Stage)**: `🟢 Sign-Off` (전 5개 도메인 100% `🟢 Sign-Off` · 미해결 티켓 `0건`)
- **직전 완료 작업**: 2026-12-05 `systematic-debugger` — `viewer-immersion` `DEFECT-09`(🟠 P1) 해결(`fullscreen_controller.js` 297줄 인플라이트 취소·`nonPromiseRequestPending` 지연 탈취 차단·`exitFullscreenSafely()` 비-Promise 300ms 타임아웃 복구, `tests/immersion.test.js` Test 44 추가, `npm run build && npm test` 7개 스위트 PASS)
- **👉 다음 추천 프롬프트 (복사해서 바로 실행)**:
  > `"커밋해줘"` 또는 `"신규 기능 기획하고 싶어"` (전 5개 도메인 100% `🟢 Sign-Off` — 배포 패키징 필요 시 `npm run pack`)

---

## 📊 2. 전체 도메인 진행 현황판 (Master Progress Matrix)
> *아래 표는 `check_wiki_health.py docs --sync`가 도메인 Frontmatter·Step·매트릭스·인계 노트를 읽어 자동 갱신합니다.*

<!-- AUTO:PROGRESS_TABLE:START -->
| 도메인 | 상태 | 구현 | QA | 티켓 (`🚨D/🧐R`) | 빠른 이동 | 최근 작업 요약 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| [`00_core_foundation`](./features/00_core_foundation/architecture.md) | 🟢 Stable | - | - | `0 / 0` | [Arch](./features/00_core_foundation/architecture.md) · [Gotchas](./features/00_core_foundation/gotchas.md) · [Glossary](./features/00_core_foundation/glossary.md) | 전역 아키텍처 헌법 및 제약사항 |
| [`core-viewer`](./features/core-viewer/README.md) | 🟢 Sign-Off | `[■■■■] 8/8` | `13/13 (100%)` | `0 / 0` | [Arch](./features/core-viewer/architecture.md) · [Spec](./features/core-viewer/spec.md) · [QA](./features/core-viewer/verification.md) · [ADR](./features/core-viewer/decisions.md) | 2026-12-04 / user-journey-tester / core-viewer ADR-05 Dimensio... |
| [`modular-bundler-migration`](./features/modular-bundler-migration/README.md) | 🟢 Sign-Off | `[■■■■] 4/4` | `5/5 (100%)` | `0 / 0` | [Arch](./features/modular-bundler-migration/architecture.md) · [Spec](./features/modular-bundler-migration/spec.md) · [QA](./features/modular-bundler-migration/verification.md) · [ADR](./features/modular-bundler-migration/decisions.md) | 2026-12-05 / systematic-debugger / modular-bundler-migration D... |
| [`post-navigation`](./features/post-navigation/README.md) | 🟢 Sign-Off | `[■■■■] 4/4` | `11/11 (100%)` | `0 / 0` | [Arch](./features/post-navigation/architecture.md) · [Spec](./features/post-navigation/spec.md) · [QA](./features/post-navigation/verification.md) · [ADR](./features/post-navigation/decisions.md) | 2026-12-05 / systematic-debugger / post-navigation DEFECT-07 (... |
| [`post-recommend`](./features/post-recommend/README.md) | 🟢 Sign-Off | `[■■■■] 4/4` | `6/6 (100%)` | `0 / 0` | [Arch](./features/post-recommend/architecture.md) · [Spec](./features/post-recommend/spec.md) · [QA](./features/post-recommend/verification.md) · [ADR](./features/post-recommend/decisions.md) | 2026-11-25 / systematic-debugger / post-recommend REFACTOR-02... |
| [`viewer-immersion`](./features/viewer-immersion/README.md) | 🟢 Sign-Off | `[■■■■] 12/12` | `21/21 (100%)` | `0 / 0` | [Arch](./features/viewer-immersion/architecture.md) · [Spec](./features/viewer-immersion/spec.md) · [QA](./features/viewer-immersion/verification.md) · [ADR](./features/viewer-immersion/decisions.md) | 2026-12-05 / systematic-debugger / viewer-immersion DEFECT-09(... |
<!-- AUTO:PROGRESS_TABLE:END -->

*(※ 상태 범례: `📐 Planning` | `🛠️ Implementing` | `🧐 Auditing` | `🧪 QA Testing` | `🩹 Debugging` | `🟢 Sign-Off`)*

---

## 🗺️ 3. 전역 아키텍처 & 도메인 의존성 맵 (System Map)

<!-- AUTO:DOMAIN_MAP:START -->
- **전역 기반 문서 (`00_core_foundation`)**: [`architecture.md`](./features/00_core_foundation/architecture.md) · [`gotchas.md`](./features/00_core_foundation/gotchas.md) · [`glossary.md`](./features/00_core_foundation/glossary.md)

```mermaid
flowchart LR
    d_core_viewer["core-viewer"]
    d_00_core_foundation["00_core_foundation"]
    d_modular_bundler_migration["modular-bundler-migration"]
    d_post_navigation["post-navigation"]
    d_post_recommend["post-recommend"]
    d_viewer_immersion["viewer-immersion"]
    d_core_viewer --> d_00_core_foundation
    d_modular_bundler_migration --> d_00_core_foundation
    d_modular_bundler_migration --> d_core_viewer
    d_modular_bundler_migration --> d_post_navigation
    d_modular_bundler_migration --> d_post_recommend
    d_modular_bundler_migration --> d_viewer_immersion
    d_post_navigation --> d_00_core_foundation
    d_post_navigation --> d_core_viewer
    d_post_recommend --> d_00_core_foundation
    d_post_recommend --> d_core_viewer
    d_post_recommend --> d_viewer_immersion
    d_viewer_immersion --> d_00_core_foundation
    d_viewer_immersion --> d_core_viewer
```
<!-- AUTO:DOMAIN_MAP:END -->

---

## 🕒 4. 최근 세션 타임라인 (Recent Session Changelog)

> 최근 10개 세션의 에이전트 작업 기록입니다 (과거 이력: [`session-changelog-v1.md`](./features/00_core_foundation/archive/session-changelog-v1.md)).

- **`[2026-12-05]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-09`(🟠 P1) 해결 & **`🟢 Sign-Off` 복귀 (`21/21 (100.0%)`, 전 5개 도메인 100% Sign-Off)** — `fullscreen_controller.js`(297줄) `handleAutoFullscreenDisabled()` 인플라이트 취소·UI 복원 및 `!osFullscreenWanted` 가드, `nonPromiseRequestPending` 기반 Safari 지연 `webkitfullscreenchange` 탈취 차단, `armFullscreenTimer()` 공용화로 `exitFullscreenSafely()` 비-Promise 300ms 타임아웃 복구 적용, `tests/immersion.test.js` Test 44 추가 및 `TC-HP-03`·`TC-BD-05` PASS (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-08`(🟠 P1) 해결 (`19/21 (90.5%)`, 잔여 `DEFECT-09` 🟠 P1) — `popup.js`(296줄) `writeStoragePayload()` `try/catch`·`.catch(onReject)`로 1인자 `storage.set()` 미처리 Rejection 차단 및 `pendingPaddingWrites` 자기 에코 큐·`consumeSelfPaddingEcho()` 선소비로 드래그/키보드 연속 입력 지연 `onChanged` 롤백 방지, `tests/immersion.test.js` Test 43 추가 및 `TC-HP-04` PASS (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-07`(🟠 P1) 해결 (`18/21 (85.7%)`, 잔여 `DEFECT-08`~`09` 🟠 P1) — `storage_sync.js`(297줄) `consumeSelfPaddingEcho()` `superseded: pendingSelfPaddingWrites.length > 0` 교정으로 실패 롤백 후 확정 `onChanged` 폐기 해소, `tests/immersion.test.js` Test 42 추가 및 `TC-BD-01` PASS (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`modular-bundler-migration`]**: `DEFECT-04`(🟠 P1) 해결 & **`🟢 Sign-Off` 확정 (`5/5 (100.0%)`, 오픈 티켓 `0건`)** — `background.js` `ensureViewerContextMenu()` 추출(`contextMenus.removeAll` + `lastError` 확인) 및 `chrome.runtime.onInstalled`·`chrome.runtime.onStartup?.addListener?.()` 등록, `module_import.test.js` Test 11 추가 (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`modular-bundler-migration`]**: `DEFECT-03`(🟠 P1) 해결 (`4/5 (80%)`, 잔여 `DEFECT-04` 🟠 P1) — `viewer_controller.js` `openViewerForImageTarget()` `POST_BODY_CONTAINER_SELECTORS` 소속 및 `isOverlayActive()` 반환 가드 적용, `viewer_shortcuts.js` `canOpenGlobalShortcut` 콜백과 `hasPostBodyContainer()` 연결로 비-게시글 `V` 단축키 차단, `module_import.test.js` Test 10 추가 (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`post-navigation`]**: `DEFECT-07`(🟠 P1) 해결 & **`🟢 Sign-Off` 복귀 (`11/11 (100.0%)`, 오픈 티켓 `0건`)** — `post_navigator.js` `NON_PHOTO_ICON_TOKENS`(`recomtxt`·`movie`·`recomovie`·`vote`·`voice`) 확장 및 `.toLowerCase()` 정규화(단독 `icon_img === true` 유지), `post_navigation.test.js` Test 14 & `post_navigation_e2e.test.js` `TC-HP-03` 확장 (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[systematic-debugger]` [`post-navigation`]**: `DEFECT-06`(🔴 P0) 해결 (`10/11 (90.9%)`, 잔여 `DEFECT-07` 🟠 P1) — `viewer_controller.js` `() => checkAutoOpen()` 래핑, `post_nav_controller.js` `resolveAutoOpenCallbacks()` 가드 적용, `post_navigation.test.js` Test 13 & `post_navigation_e2e.test.js` `TC-HP-02` `readyState==='loading'` 서브케이스 추가 (`npm run build && npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-05]` `[deep-bug-hunter]` [전 도메인]**: 3-Lens 병렬 결함 탐지 및 `node -e` 실증 프로빙 완료 — 3개 도메인에 7개 `[DEFECT-xx]` 티켓(실증 결함 9건: `🔴 P0` 1건·`🟠 P1` 8건 — `post-navigation` `DEFECT-06`~`07`, `modular-bundler-migration` `DEFECT-03`~`04`, `viewer-immersion` `DEFECT-07`~`09`) 및 증적 로그(`evidence/deep-bug-hunt-2026-12-05.log`), `gotchas.md` `[GOTCHA-07]`·`[GOTCHA-08]` 등록 후 관제판 `🩹 Debugging` 전환.

- **`[2026-12-04]` `[user-journey-tester]` [`core-viewer`]**: `ADR-05` Dimension B & C (Boundary & Negative: `TC-BD-03`, `TC-BD-04`, `TC-NG-03`) 공식 QA **PASS** & **`🟢 Sign-Off` 확정 (`13/13 (100%)`, 미해결 티켓 `0건`, 전 5개 도메인 100% Sign-Off)** — Chrome 158 Headless CDP 실측(`console/runtime error 0건`, `3/3` 1400ms 이내 `→`/`←` 이탈 즉시 `.show`/`.disagall-toast-compact` 해제 및 순환 유지, `1/1` 및 마지막 사진 직접 `open_viewer`/우클릭 폴백 미노출, `#disagall-btn-keep-nav`·`R` 일반 토스트 `.disagall-toast-compact` 해제 및 이동 중 보존, `ESC` 전량 정리·`!active` 방향키 무반응) 및 `npm test` 7개 스위트 전수 통과, 증적 3건(`tc-bd-03-leave-last-image-dismiss.png`, `tc-ng-03-preserve-other-toast.png`, `adr05-boundary-negative-qa.log`) 확보.

- **`[2026-12-04]` `[user-journey-tester]` [`core-viewer`]**: `ADR-05` Dimension A (Happy Path: `TC-HP-06`) 공식 QA **PASS** (`10/13 (76.9%)`, 미해결 티켓 `0건`) — Chrome 158 Headless CDP 실측(`console/runtime error 0건`, `ArrowRight` `1/3→2/3→3/3` 및 `.disagall-idle` 중 `ArrowLeft` 역순환 `1/3→3/3` 시 `#disagall-toast.show.disagall-toast-compact` `"마지막 사진입니다 (3 / 3)"`·`12px`/`5px 12px`/`16px`/`pointer-events: none`/`opacity: 1`·헤더/푸터 `opacity: 0` 비복귀·`1400ms` 자동 소멸) 및 `npm test` 7개 스위트 전수 통과, 증적 2건(`tc-hp-06-last-image-compact-toast.png`, `adr05-happy-path-qa.log`) 확보.

- **`[2026-12-04]` `[clean-code-auditor]` [`core-viewer`]**: `ADR-05` Step 5~8 및 전체 코어 도메인(13개 모듈 + `content.css` + `tests/core_viewer.test.js`) 클린코드 품질 감사 완료 — **`🟢 Audit Passed`**(신규 `REFACTOR`/`DEFECT` 0건) & **`🧪 QA Testing`** 전환 (`<= 271`줄·함수 `<= 30`줄·`<= 2`-depth·단방향 의존성·타이머/태그 가드·`spec.md`/번들 정합성 PASS, `node --check` 11개 파일·`npm test` 7개 스위트 전수 통과).

- **`[2026-12-04]` `[clean-code-developer]` [`core-viewer`]**: `Step 8` (`ADR-05` Compact Toast, CSS, Build & Tests) 완료 & `🧐 Auditing` 전환 — `src/ui/overlay.js` `activeToastTag`·`showViewerToast(..., { compact, tag })`·`dismissViewerToast(onlyTag)` 확장, `content.css` `.disagall-toast.disagall-toast-compact` 추가, `tests/core_viewer.test.js` Test 15 추가 및 `spec.md`/`architecture.md` 위키 승격 완료 (`npm run build`·`core_viewer.test.js` 15/15·`npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-04]` `[clean-code-developer]` [`core-viewer`]**: `Step 7` (`ADR-05` Navigation Trigger) 완료 — `src/controller/image_loader.js` `notifyLastImageStatus()` 마지막 사진 도달 토스트·이탈 시 `'last-image'` 해제 구현, `tests/core_viewer.test.js` Test 14 추가 및 `tests/immersion.test.js` Test 39.4 `1400ms` 토스트 타이머 공존 정렬 (`npm run build`·`core_viewer.test.js` 14/14·`npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-04]` `[clean-code-developer]` [`core-viewer`]**: `Step 5` (`ADR-05` Config) 완료 — `src/config.js` `CONFIG.LAST_IMAGE_TOAST_DURATION`(`1400`ms) 상수 추가 및 `tests/core_viewer.test.js` Test 13 단위 검증 (`npm run build`·`core_viewer.test.js` 13/13·`npm test` 7개 스위트·`node --check` PASS).

- **`[2026-12-04]` `[release-packaging]` [웹스토어 배포 v1.3.0]**: `viewer-immersion` `ADR-09`(`keepNavButtonsOnHide`) `🟢 Sign-Off` 반영 `v1.3.0` 마이너 버전 업(`manifest.json`·`package.json`·`package-lock.json`·`popup.html`·`build.js`), `PRIVACY_POLICY.md`/`privacy_policy.html`(`keepNavButtonsOnHide`) 및 위키 동기화, `npm run pack`으로 Chrome Web Store 업로드용 `disagall_viewer.zip`·Safari 리소스·유저스크립트 패키징 및 `npm test` 7개 스위트 PASS 완료.

- **`[2026-12-04]` `[user-journey-tester]` [`viewer-immersion`]**: `ADR-09` Dimension B & C (Boundary & Negative: `TC-BD-07`, `TC-BD-08`, `TC-NG-04`) 공식 QA **PASS** & **`🟢 Sign-Off` 확정 (`21/21 (100%)`, 미해결 티켓 `0건`)** — Chrome 158 Headless CDP 실측(`console/runtime error 0건`, 수동 `H` `.disagall-ui-hidden-manual` 완전 숨김/전체화면 2단계 `H` 전환, 1장 `.disabled` 완전 숨김/3장 순환 `1/3→2/3→3/3→1/3→3/3`, 네비·`<svg>` `mouseMoved`·연속 클릭 비복귀/`#disagall-main-img` 복귀·실행 중 타이머 비리셋·지연 초기 `get` 덮어쓰기 차단) 및 `npm test` 7개 스위트 전수 통과, 증적 3건(`tc-bd-07-manual-h-full-hide.png`, `tc-bd-08-single-image-hidden.png`, `adr09-boundary-negative-qa.log`) 확보.
- **`[2026-12-04]` `[user-journey-tester]` [`viewer-immersion`]**: `ADR-09` Dimension A (Happy Path: `TC-HP-08`, `TC-HP-09`) 공식 QA **PASS** (`18/21 (86%)` · 미해결 티켓 `0건`) — Chrome 158 Headless CDP 실측(`console/runtime error 0건`, 유휴/전체화면 네비 `0.35`/호버 `1.0`/`64px`/`cursor:pointer`/클릭 비복귀 `1/3→2/3→3/3`, 팝업↔헤더 양방향 `onChanged` 동기화·1인자 `storage.sync.set`·OFF 시 `opacity:0`/`none`/`cursor:none`) 및 `npm test` 7개 스위트 전수 통과, 증적 4건(`tc-hp-08-*.png`, `tc-hp-09-popup-keep-nav.png`, `adr09-happy-path-qa.log`) 확보.
- **`[2026-12-04]` `[systematic-debugger]` [`viewer-immersion`]**: `REFACTOR-08`(🟡 Should Fix) 해결 & `🧪 QA Testing` 전환 — `tests/immersion_e2e.test.js` `TC-BD-06b` 개명·`TC-HP-08` `stopPropagation()` 스파이·`spec.md` §5 숨김+확대 네비 클릭 E2E 추가, `tests/immersion.test.js` `withMockPostImages` 8중 중복 통합·Test 39 미사용 `stageNode` 제거 및 `REFACTOR-06`/`REFACTOR-07`·미검증 분기 Test 41(6종) 신설 (`node --check`·`npm test` 7개 스위트 PASS).
- **`[2026-12-04]` `[systematic-debugger]` [`viewer-immersion`]**: `REFACTOR-07`(🟡 Should Fix) 해결 — `overlay_bindings.js` `applyPaddingSetting` 위임·`viewer_controller.js` 리사이즈 rAF 줌 가드, `fullscreen_controller.js`(300줄) `handleFullscreenError` `inFlightExitSeq = 0`·시각 복구, `storage_sync.js`(297줄) `loadInitialSettings` 25줄 분할/`try/catch`·Thenable `.catch(rollbackEntry)`·MV3 Promise-bounded `keepNav` in-flight 에코 가드, `immersion_controller.js`(289줄) `WeakSet` 멱등성 가드 적용 (`npm run build`·`node --check`·`npm test` 7개 스위트 PASS).
- **`[2026-12-04]` `[systematic-debugger]` [`viewer-immersion`]**: `REFACTOR-06`(🟡 Should Fix) 해결 — `popup.js` `BOOLEAN_TOGGLE_SPECS` 매핑 테이블로 3-키 불리언 중복 제거, `bindPopupSlider` 헬퍼 분할(`bindSliderDragTracking`, `createDebouncedPaddingSaver`)·`handleStorageChange` 평탄화(`applyPaddingStorageChange`) 및 중복 래퍼 `parsePaddingValue` 제거(499줄 → 287줄, 전 함수 `<= 27`줄·`<= 2`-depth, `GOTCHA-03`/`DEFECT-05` 불변식 유지, `npm run build`·`node --check popup.js`·`npm test` 7개 스위트 PASS).
- **`[2026-12-04]` `[clean-code-auditor]` [`viewer-immersion`]**: `ADR-09` Step 9~12 & 전체 도메인 3계층 정적 감사 완료 & `🩹 Debugging` 전환 — `🔴 Must Fix` 0건(레이어 의존성·`ADR-09` 스펙/CSS/번들 정합성·`node --check`·`npm test` 7개 스위트 PASS), `🟡 Should Fix` 3건(`REFACTOR-06` `popup.js` 499줄/함수 길이/3-키 중복, `REFACTOR-07` `overlay_bindings.js`·`viewer_controller.js` 줌 잠금/`fullscreen_controller.js` `fullscreenerror` 종료 고착/`storage_sync.js` 에러·에코·`immersion_controller.js` `WeakSet` 가드, `REFACTOR-08` `TC-BD-07` 중복 ID/목 중복/미검증 분기) 발행.
- **`[2026-12-04]` `[clean-code-developer]` [`viewer-immersion`]**: `Step 12` (`ADR-09` UI & Integration) 완료 & `🧐 Auditing` 전환 — `src/ui/overlay_template.js` `#disagall-btn-keep-nav` 마크업, `src/ui/overlay.js` `keepNavBtnEl` 캐시·`syncKeepNavUi()` 및 `immersion_controller.js`(283줄) 위임 정리, `content.css` `.disagall-keep-nav-on-hide`(`opacity: 0.35`, `:hover` `1`, `cursor: pointer !important`) 스타일 추가, `tests/immersion.test.js` Test 40·`tests/immersion_e2e.test.js` `TC-HP-08~TC-NG-04` 및 `spec.md`/`architecture.md` 위키 승격 완료 (`npm run build`·`immersion.test.js` 40/40·`immersion_e2e` 22/22·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-12-04]` `[clean-code-developer]` [`viewer-immersion`]**: `Step 11` (`ADR-09` Immersion & Fullscreen) 완료 — `src/controller/immersion_controller.js`(290줄) `hideUi(isManual, { hideNav })`·`.disagall-ui-hidden-manual`/`.disagall-keep-nav-on-hide`·`syncKeepNavOverlayState()`·`toggleKeepNavOnHide()`·네비 버튼 `mousemove` 비복귀 가드, `fullscreen_controller.js`(296줄) `hideNav: false`, `overlay_bindings.js`·`viewer_controller.js` 버튼 바인딩·초기화 연동 및 `tests/immersion.test.js` Test 39 추가 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 39/39·`node --check` PASS).
- **`[2026-12-04]` `[clean-code-developer]` [`viewer-immersion`]**: `Step 10` (`ADR-09` Storage Sync & Popup) 완료 — `src/controller/storage_sync.js`(278줄) 4키 로드·`persistKeepNavSetting()`(`chrome.storage.sync`/`GM_setValue`/`GM.setValue`)·`markLocalKeepNavModified()`·`onChanged`/지연 `get` 가드, `popup.html` `#keep-nav-on-hide-toggle` 및 `popup.js` 양방향 동기화 구현과 `tests/immersion.test.js` Test 38 추가 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 38/38·`node --check` PASS).
- **`[2026-12-03]` `[clean-code-developer]` [`viewer-immersion`]**: `Step 9` (`ADR-09` Config & State) 완료 — `src/config.js` `STORAGE_KEY_KEEP_NAV_ON_HIDE`(`'keepNavButtonsOnHide'`), `src/state.js` `keepNavButtonsOnHide`(`true`)·`elements.keepNavBtnEl`(`null`) 추가 및 `tests/immersion.test.js` Test 37/하니스 리셋 반영 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 37/37·`node --check` PASS).
- **`[2026-12-03]` `[interactive-feature-planner]` [`core-viewer`]**: `ADR-05` (마지막 사진 도달 컴팩트 토스트 알림) 기획 완료 — `navigate()`에서 `total >= 2 && currentIndex === total - 1 && isOverlayActive()` 도달 시 `.disagall-toast-compact`로 `"마지막 사진입니다 (N / N)"` `1400ms` 노출, 이탈 시 `dismissViewerToast('last-image')` 조건부 해제, 1장·직접 오픈 미노출 스펙(`Step 5~8`) 확정.
- **`[2026-12-03]` `[interactive-feature-planner]` [`viewer-immersion`]**: `ADR-09` (UI 숨김 시 사진 넘김 버튼 유지 모드) 기획 완료 — 유휴(`.disagall-idle`)·전체화면(`.disagall-ui-hidden`) 반투명(`0.35`, 호버 `1.0`, `cursor: pointer`) 유지, 수동 `H`(`.disagall-ui-hidden-manual`)·1장(`.disabled`) 완전 숨김, 네비 위 `mousemove` 비복귀, 팝업(`#keep-nav-on-hide-toggle`)·헤더(`#disagall-btn-keep-nav`) 이중 토글 및 `keepNavButtonsOnHide`(기본 `true`) 4키 동기화 스펙(`Step 9~12`) 확정.
- **`[2026-12-02]` `[release-packaging]` [웹스토어 반려 대응 v1.2.1]**: Chrome Web Store `Purple Potassium`(미사용 `activeTab` 권한) 반려 사유 해소 — `manifest.json` `permissions`에서 `activeTab` 제거(`contextMenus`, `storage`만 유지) 및 `v1.2.1` 버전 일괄 상향(`manifest.json`·`package.json`·`package-lock.json`·`popup.html`·`build.js`), `tests/module_import.test.js` 최소 권한 회귀 가드 추가 후 `npm run pack` 재패키징 완료.
- **`[2026-12-01]` `[release-packaging]` [웹스토어 배포 v1.2.0]**: `manifest.json`·`package.json`·`package-lock.json`·`popup.html`·`build.js` 버전 `1.2.0` 일괄 상향 및 `npm run pack`으로 웹스토어 업로드용 `disagall_viewer.zip`·Safari 리소스·유저스크립트 패키징 완료(`tests/immersion.test.js` Test 31 동적 버전 정합 검증 포함 `npm test` 7개 스위트 PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`modular-bundler-migration`]**: `REFACTOR-02`(🟢 Nitpick) 해결 & `🟢 Sign-Off` 확정 — `src/config.js` `QUICK_LAUNCHER_FALLBACK_DELAY_MS: 1000` 추가 및 `src/userscript.js`·`src/controller/viewer_controller.js` 기본값/호출 일원화, `userscript.js` `document.head || document.documentElement`·`!document.body` null 방어 추가, `package.json` `description`·`license: "MIT"` 정리 및 `tests/module_import.test.js` Test 8 추가(전 5개 도메인 100% Sign-Off 달성, `npm run build`·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`post-navigation`]**: `REFACTOR-17`(🟡 Should Fix) 해결 & `🟢 Sign-Off` 확정 — `tests/post_navigation.test.js` 상단 공용 팩토리(`createPostNavMockDom`·`parseHtmlRowsToMockDom`) 확장 및 `runDefect03Tests`·`runDefect04Tests`·`runRefactor05Tests` 4중 중복 `makeClassList`/`makeRow`/`makeMobileItem`/`dc_sample.html` 정규식 파서 통합(2,042줄 → 1,905줄, Test 1~12 전건 유지·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`post-navigation`]**: `REFACTOR-16`(🟡 Should Fix) 해결 — `no_photo_notice.js` `showNoPhotoNotice()` ≤25줄 헬퍼(`canMountNoPhotoNotice`·`mountNoPhotoNoticeElement`·`createNoticeDismissHandler`) 분할(멱등 정리·이벤트·8초 타이머 유지), `post_navigator.js` `extractPostNo()` 문자열 가드 확인·`findTargetPostIndex()` Early Return 2-depth 평탄화 및 `spec.md` `'invalid_direction'`·`post_nav_controller.js` (`viewer_controller.js` re-export) 동기화 (`npm run build`·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`viewer-immersion`]**: `REFACTOR-05`(🟡 Should Fix) 해결 & `🟢 Sign-Off` 확정 — `tests/immersion.test.js` Test 36(`ADR-08` 전체화면 `onChanged` `isLockedZero === true/false` 2분기 검증), `popup.js` JSDoc(`loadSettings` `onAutoFullscreenLoaded` 등) 정리, `spec.md` Userscript 읽기 전용(`GM_getValue`/`GM.getValue` 3키·`defaultPadding`만 `GM_setValue`/`GM.setValue` 저장)·`ADR-08` 동기화 및 `architecture.md` `overlay_bindings.js`·`viewer_shortcuts.js` 반영 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 36/36·`immersion_e2e` 17/17·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`core-viewer`]**: `REFACTOR-04`(🟡 Should Fix) 해결 & `🟢 Sign-Off` 확정 — `image_parser.js` `img.dataset?.[key]` 2-depth 평탄화, `overlay_bindings.js` `e?.target?.value ?? sliderEl.value` 가드 일관화, `viewer_controller.js` `closeViewer()` 중복 `cancelResizeRaf()` 1회 정리, `tests/core_viewer.test.js` Test 12(`hasDcIconAttributes` 7종·`getAnchorImageUrl`·`dataset`·`isNestedContainer`) 및 `spec.md` 동기화 (`npm run build`·`npm test` 7개 스위트·`core_viewer` 12/12·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`core-viewer`]**: `DEFECT-06`(🟠 P1) 해결 — `src/ui/zoom_pan.js` `clearDragState(preservePendingRelease)` 연속 키보드 이동 시 `pendingDragRelease` 보존, `onWindowMouseMove` `(e.buttons & 1) === 0` 스테일 드래그 종료·`e.buttons === undefined` 호환 유지, `handleZoomMouseDown` `window` `blur` 리스너 등록 및 `onWindowBlur` 상태/리스너/커서 복구 적용, `tests/core_viewer.test.js` Test 11(Case 1~3) 추가 (`npm run build`·`npm test` 7개 스위트·`core_viewer` 11/11·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`modular-bundler-migration`]**: `DEFECT-02`(🟠 P1) 해결 — `background.js` `contextMenus.removeAll`·`tab.id >= 0`·콜백 `lastError`+Thenable 가드, `src/userscript.js` 좌클릭·무수정키 가드 및 `preventDefault()`/`stopPropagation()`, `build.js` `@grant GM.getValue`/`GM.setValue` 추가, `src/controller/storage_sync.js` `Promise.all` 기반 비동기 `GM.getValue`(`initialSettingsLoadSeq` 가드)/`GM.setValue` 폴백 적용, `tests/module_import.test.js` Test 5~7 추가 (`npm run build`·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-06`(🟠 P1) 해결 — `storage_sync.js` `consumeSelfPaddingEcho()` 드래그 중 선소비·`shouldSkipDuplicateSelfPaddingRecord()` 동일값 고아 에코 방지·`resetStorageSyncGuards()` 에코 큐 보존, `immersion_controller.js` `touchcancel`·`window` `touchend`/`touchcancel`/`blur` 해제 및 중복 가드 적용, `tests/immersion.test.js` Test 35(Case 1~3) 추가 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 35/35·`immersion_e2e` 17/17·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-05`(🟠 P1) 해결 — `popup.js` `writeStoragePayload()` 1인자 호출 분기, `createPopupSyncState()` 기반 드래그 중 `onChanged` 에코 유예·느린 초기 `storage.get` 덮어쓰기 차단, `window` `pagehide`/`document` `visibilitychange` 중복 방지 flush 적용 및 `tests/immersion.test.js` Test 34(Case 1~4) 추가 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 34/34·`immersion_e2e` 17/17·`node --check` PASS).
- **`[2026-12-01]` `[systematic-debugger]` [`post-navigation`]**: `DEFECT-05`(🟠 P1) 해결 — `post_navigator.js` `getClassNameString()` `SVGAnimatedString.baseVal` 지원, `extractPostNo()` 말단 `/\/(\d+)\/?$/` 교정(모바일 숫자형 갤러리 ID 대응), `isSafeNavigationHref(rawHref, baseUrl)` 동일 출처·`*.dcinside.com`·조건부 `file:` 및 `//`·`\\` 차단 적용, `baseUrl` 전달 연결 및 Test 12/`TC-BD-02`/`TC-NG-02` 회귀 테스트 추가 (`npm run build`·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-11-28]` `[interactive-feature-planner]` [전 도메인]**: Living Wiki v2 표준 업그레이드 — 5개 도메인 Frontmatter·`AUTO:DOMAIN_HEADER`·Breadcrumb·3단계 상대 링크 적용, `00_core_foundation` [`gotchas.md`](./features/00_core_foundation/gotchas.md)/[`glossary.md`](./features/00_core_foundation/glossary.md) 신설, `docs/README.md` `AUTO:PROGRESS_TABLE`/`AUTO:DOMAIN_MAP` 연동 및 과거 타임라인 아카이빙.
- **`[2026-11-28]` `[atomic-commit-crafter]` [P0 결함 수정 & 배포 번들]**: `8b12e89` (`fix(immersion)` `DEFECT-04`), `afcc1ec` (`test(immersion)` Test 33), `e0cb325` (`fix(core-viewer)` `DEFECT-05`), `cd0b643` (`test(core-viewer)` Test 10), `9a941fc` (`build(dist)` 번들/Safari/ZIP) 및 리빙 위키/관제탑 동기화 커밋 완료.
- **`[2026-11-28]` `[systematic-debugger]` [`core-viewer`]**: `DEFECT-05`(🔴 P0) 해결 — `image_parser.js`(192줄) `EXCLUDED_CONTAINER_SELECTORS` 사이드바·캡차·첨부 8종 및 `kcaptcha` 필터 추가, `PRIMARY_POST_BODY_SELECTORS` 우선 선택(`selectTopPostBodyContainers`)·`containers.length === 0 && collected.length === 0` 폴백 제한·`collectImgUrlCandidates()` 빈 `src` 방어 적용, `tests/core_viewer.test.js` Test 10(Case A~D) 추가 (`npm run build`·`npm test` 7개 스위트·`core_viewer.test.js` 10/10·`dc_sample.html` 텍스트 전용 0건·`node --check` PASS).
- **`[2026-11-28]` `[systematic-debugger]` [`viewer-immersion`]**: `DEFECT-04`(🔴 P0) 해결 — `state.fullscreenFallbackTimer` 추가 및 `fullscreen_controller.js`(296줄) `hasObservedOsFullscreen` 선행 리셋 제거·non-Thenable `pendingEventRequest`/300ms 타임아웃 폴백·`webkitfullscreenchange`/`webkitfullscreenerror`/실패 후 ESC 복원 구현, `tests/immersion.test.js` Test 33(Case A~D) 추가 (`npm run build`·`npm test` 7개 스위트·`immersion.test.js` 33/33·`immersion_e2e` 17/17·`node --check` PASS).
- **`[2026-11-28]` `[deep-bug-hunter & clean-code-auditor]` [전 도메인]**: 3-Lens 적대적 결함 헌팅 및 Layer 1–4 클린코드 합동 점검 완료 — 4개 도메인(`8dc4cf5` `viewer-immersion`, `b907351` `core-viewer`, `20c93ff` `post-navigation`, `30d9caa` `modular-bundler-migration`)에 실증 `DEFECT` 7건(`🔴 P0` 2건·`🟠 P1` 5건) 및 `REFACTOR` 5건 발권, 관제판 `🩹 Debugging` 전환.
- **`[2026-11-27]` `[atomic-commit-crafter]` [`viewer-immersion`]**: `68d93f0` (`feat(immersion)` `ADR-08`), `e9d6215` (`test(immersion)` Test 32/`TC-HP-07`) 및 리빙 위키/관제탑 동기화 커밋 완료.
- **`[2026-11-27]` [`viewer-immersion`]**: `ADR-08` 구현 및 `🟢 Sign-Off` 확정 — `state.isFullscreenPaddingZero` 및 `getEffectivePadding()`/`syncPaddingSliderUi()` 도입으로 전체화면 진입 시 임시 `0px`과 슬라이더 UI(`0px`)를 일치시키고, 전체화면 중 슬라이더 조작 시 오버라이드 즉시 해제·리피팅·`defaultPadding` 저장 적용 (`npm run pack`·`npm test` 7개 스위트·`immersion.test.js` 32/32·`immersion_e2e.test.js` 17/17 PASS).
- **`[2026-11-25]` `[systematic-debugger]` [`modular-bundler-migration`]**: `REFACTOR-01` 해결 — `tests/helpers/fake_timer_env.js`로 `createFakeTimerEnv()` 공용화, 무단언 스크래치 `tests/test_dc_sample.js`·`tests/test_rows_dc.js` 제거, `build.js` `buildExtensionBundle`/`buildUserscriptBundle`/`build`(각 `<= 25`줄) 분할, `package.json` `npm test` 7개 스위트(단위 5+E2E 2) 연동 및 `🟢 Sign-Off` 확정 (`npm run pack`·`npm test` 7개 스위트·`node --check` PASS).
- **`[2026-11-25]` `[systematic-debugger]` [`core-viewer`]**: `REFACTOR-03` 해결 — `tests/core_viewer.test.js` 미사용 변수(`openCount`, `origSetAttr`, `origSrcDesc`) 제거 및 flushing `requestAnimationFrame`·fake timer 기반 Test 9(`5.0x` 줌 클램프·드래그 팬·`1600x900` 가로 피팅·`showViewerToast`/`dismissViewerToast` 타이머 경합·상대/`javascript:` URL) 추가, `🟢 Sign-Off` 확정 (`node --check`·`npm test` 5개 스위트·`immersion_e2e` 16/16·`post_navigation_e2e` 11/11 PASS).
- **`[2026-11-25]` `[systematic-debugger]` [`core-viewer`]**: `REFACTOR-02` 해결 — `image_loader.js`(157줄)·`overlay_bindings.js`(79줄)·`viewer_shortcuts.js`(83줄)·`overlay_template.js`(116줄) 분리로 `viewer_controller.js`(267줄)·`overlay.js`(151줄)·`zoom_pan.js`(159줄) 라인 상한 준수 및 re-export 호환 유지, `userscript.js` controller 단방향 위임·`extension.js` `message` null 가드, `image_parser.js`(175줄) `http:`/`https:`·상대 URL·`javascript:` 앵커 차단·단일 패스·중첩 컨테이너 제외 적용 (`npm run build`·`npm test`·`immersion_e2e` 16/16·`post_navigation_e2e` 11/11·`node --check` PASS).

---

## 📚 5. 위키 운영 원칙

1. **250줄 상한선 & 아카이빙 예외**: 모든 활성 마크다운 문서는 에이전트 컨텍스트 집중력을 위해 **최대 250줄 이내**를 유지합니다(`spec.md` 초과 시 `specs/*.md` 분할, 완료 이력 누적 시 `archive/iter-NN-<slug>.md` 분리 — `archive/` 폴더는 250줄 검사 면제).
2. **`[As-Is]` / `[To-Be]` 엄격 분리**: 기구현 스펙과 신규 개발 스펙을 분리하고, 구현 완료 시 `[As-Is]`로 승격합니다.
3. **결정론적 동기화**: 세션 종료 시 `python3 -B ~/.gemini/config/skills/interactive-feature-planner/scripts/check_wiki_health.py docs --sync`를 실행해 `exit code 0`을 확인합니다.
