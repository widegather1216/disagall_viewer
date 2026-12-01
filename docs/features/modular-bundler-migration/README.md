---
domain: modular-bundler-migration
title: 모듈화 및 esbuild 번들러 파이프라인
status: sign-off
depends_on: [00_core_foundation, core-viewer, post-navigation, post-recommend, viewer-immersion]
exposes: [content.js, disagall_viewer.user.js, safari_extension, disagall_viewer.zip]
---
> 🧭 [Master Hub](../../README.md) / **modular-bundler-migration** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [modular-bundler-migration] 모듈화 및 esbuild 번들러 파이프라인 (Modular Bundler)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🟢 Sign-Off`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `5/5 (100%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-12-01 / `systematic-debugger` / `modular-bundler-migration` `REFACTOR-02`(🟢 Nitpick) 해결 & `🟢 Sign-Off` 확정 (`src/config.js`, `src/userscript.js`, `src/controller/viewer_controller.js`, `package.json`, `tests/module_import.test.js`)
- **수정 및 검증 완료된 핵심 파일**:
  - [`src/config.js`](../../../src/config.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js): `QUICK_LAUNCHER_FALLBACK_DELAY_MS: 1000` 상수 추가 및 `scheduleQuickLauncherFallback(fn, delayMs = CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS)` 기본값 정합화
  - [`src/userscript.js`](../../../src/userscript.js): `CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS` 적용, 스타일 주입 `document.head || document.documentElement` null 방어 및 `initQuickLauncher()` `if (!document.body) return;` 방어 추가
  - [`package.json`](../../../package.json): `description` 마크다운 배지 제거(영문 설명 정리) 및 `license` `"MIT"` 정합화
  - [`tests/module_import.test.js`](../../../tests/module_import.test.js): `REFACTOR-02` 회귀 검증(Test 8) 추가 및 `npm run build` 산출물(`content.js`, `disagall_viewer.user.js`, Safari Resources) 동기화
- **검증 완료된 테스트 실행 명령어**:
  - `npm run build && npm test && node --check src/config.js src/userscript.js src/controller/viewer_controller.js tests/module_import.test.js` (7개 스위트 전량 `PASS`)
- **Recent Commits**:
  - `30d9caa` - `docs(bundler): register DEFECT-02 and REFACTOR-02 audit tickets`
  - `c70cc78` - `docs(bundler): mark REFACTOR-01 resolved and sign off all domains`
  - `bfc05ff` - `test(e2e): wire E2E suites into npm test, share fake timer env, and remove scratch scripts`
  - `ad9dc77` - `refactor(bundler): modularize build steps and update release bundle artifacts`
- **Working Tree State**: 🟡 Modified (`DEFECT-02`·`REFACTOR-02` 수정 및 테스트·빌드 산출물 반영 — 커밋 대기)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 미해결 티켓 0건 (`🟢 Sign-Off` 완료 — 전 5개 도메인 100% Sign-Off 달성). 변경사항 원자적 커밋(`atomic-commit-crafter`) 대기 상태.
