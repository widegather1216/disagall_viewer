---
domain: modular-bundler-migration
title: 모듈화 및 esbuild 번들러 파이프라인
status: debugging
depends_on: [00_core_foundation, core-viewer, post-navigation, post-recommend, viewer-immersion]
exposes: [content.js, disagall_viewer.user.js, safari_extension, disagall_viewer.zip]
---
> 🧭 [Master Hub](../../README.md) / **modular-bundler-migration** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [modular-bundler-migration] 모듈화 및 esbuild 번들러 파이프라인 (Modular Bundler)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `4/5 (80%)` | **미해결 티켓**: `🚨 DEFECT: 1건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
기존 단일 거대 스크립트로 얽혀 있던 `content.js`와 `disagall_viewer.user.js`를 단일 책임 원칙(SRP)에 따라 계층별 ES Module(`src/`) 구조로 분리하고, 초경량 번들러 `esbuild`를 통해 단 한 번의 빌드로 Chrome 확장 프로그램과 Tampermonkey/Safari 유저스크립트를 동시 자동 생성하는 빌드/아키텍처 파이프라인입니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### ✅ Baseline (As-Is 기구현 완료)

- [x] **Step 1 [Schema & Types / Config & Constants]**: `package.json` 및 `esbuild` 환경 구축, 전역 상수(`CONFIG`) 및 런타임 상태 구조체 분리
  - 📂 구현: [`package.json`](../../../package.json), [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)
- [x] **Step 2 [Data Access & API / Pure Domain Parsers]**: `src/parser/` 하위로 DOM 파서 순수 함수 분리(`image_parser`, `post_navigator`, `recommend_parser`)
  - 📂 구현: [`src/parser/image_parser.js`](../../../src/parser/image_parser.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)
- [x] **Step 3 [Domain Service & State / UI & Controllers]**: `src/ui/` 줌앤팬 엔진/오버레이 분리 및 `src/controller/` 네비게이션/추천 컨트롤러 오케스트레이션
  - 📂 구현: [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)
- [x] **Step 4 [UI & Integration / Bundler & Packaging]**: `build.js` 파이프라인 구축 (배너 삽입, CSS 인라인 define 주입), `npm run pack` ZIP 생성 및 전체 테스트 PASS
  - 📂 구현: [`build.js`](../../../build.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)

---

## 🔄 3. Latest Session Handoff (최근 세션 인계 노트)

- **직전 완료 작업**: 2026-12-05 / `systematic-debugger` / `modular-bundler-migration` `DEFECT-03`(🟠 P1) 해결 (`1건 OPEN DEFECT` · `4/5 PASS`)
- **수정 및 검증 파일**:
  - [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js#L164-L183): `openViewerForImageTarget`에 `POST_BODY_CONTAINER_SELECTORS` 소속 가드·`isOverlayActive()` 반환 적용 및 `canOpenGlobalShortcut: () => hasPostBodyContainer()` 연결
  - [`src/controller/viewer_shortcuts.js`](../../../src/controller/viewer_shortcuts.js#L14-L87): `shortcutCallbacks.canOpenGlobalShortcut` 기본값 및 `handleGlobalViewerShortcut()` 선행 가드 추가
  - [`tests/module_import.test.js`](../../../tests/module_import.test.js#L190-L793): Test 10(`DEFECT-03` 비-게시글 썸네일/`V` 단축키·텍스트 글 외곽 링크 보존 및 본문 이미지 뷰어 오픈) 추가 + `npm run build`·`npm test` 7개 스위트·`node --check` PASS
- **Recent Commits**:
  - `30d9caa` - `docs(bundler): register DEFECT-02 and REFACTOR-02 audit tickets`
  - `c70cc78` - `docs(bundler): mark REFACTOR-01 resolved and sign off all domains`
  - `bfc05ff` - `test(e2e): wire E2E suites into npm test, share fake timer env, and remove scratch scripts`
  - `ad9dc77` - `refactor(bundler): modularize build steps and update release bundle artifacts`
- **Working Tree State**: 🟡 Modified (`src/controller/viewer_controller.js`, `src/controller/viewer_shortcuts.js`, `tests/module_import.test.js`, 빌드 산출물 `content.js`/`disagall_viewer.user.js`/`safari_extension/.../Resources/`, `docs/` 갱신 — 미커밋)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - `systematic-debugger`로 잔여 `DEFECT-04` (`background.js` `ensureViewerContextMenu()` 분리 및 `chrome.runtime.onInstalled`·`chrome.runtime.onStartup?.addListener` 동시 등록) 해결 후 `npm run build` 및 `npm test` 검증.
