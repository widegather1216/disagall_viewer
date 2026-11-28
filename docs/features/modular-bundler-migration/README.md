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
- **QA 통과율**: `4/5 (80%)` | **미해결 티켓**: `🚨 DEFECT: 1건` | `🧐 REFACTOR: 1건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-11-28 / `deep-bug-hunter` & `clean-code-auditor` / `modular-bundler-migration` 합동 점검 및 티켓 발권 완료 (`DEFECT-02`, `REFACTOR-02` 등록)
- **점검·증빙 대상 핵심 파일**:
  - [`background.js`](../../../background.js): Safari Web Extension `chrome.tabs.sendMessage(...).catch` `TypeError` 크래시, `onInstalled` 중복 ID `lastError`, `TAB_ID_NONE` 미방어 (`DEFECT-02`)
  - [`src/userscript.js`](../../../src/userscript.js), [`build.js`](../../../build.js), [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js): `<a>` 래핑 이미지 클릭 이탈(`preventDefault`/`stopPropagation`·수정키 가드 누락), Safari `Userscripts` 비동기 `GM.getValue`/`GM.setValue` 미지원 (`DEFECT-02`) 및 매직 넘버 `1000`·DOM null 방어 (`REFACTOR-02`)
  - [`package.json`](../../../package.json): `description` 배지 문자열 정리 및 `"license": "MIT"` 일치화 (`REFACTOR-02`)
- **검증 완료된 테스트 실행 명령어**:
  - `npm test` (7개 스위트 `PASS` — 기존 Mock 기준), `node -e` 프로브로 `background.js`/`userscript.js`/`GM.*` 실증 재현
- **Recent Commits**:
  - `30d9caa` - `docs(bundler): register DEFECT-02 and REFACTOR-02 audit tickets`
  - `c70cc78` - `docs(bundler): mark REFACTOR-01 resolved and sign off all domains`
  - `bfc05ff` - `test(e2e): wire E2E suites into npm test, share fake timer env, and remove scratch scripts`
  - `ad9dc77` - `refactor(bundler): modularize build steps and update release bundle artifacts`
- **Working Tree State**: 🟢 Clean (No uncommitted changes)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 최우선 착수 대상: [`DEFECT-02`](./verification.md#defect-02-%ED%81%AC%EB%A1%9C%EC%8A%A4-%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80-%ED%99%95%EC%9E%A5%EC%9C%A0%EC%A0%80%EC%8A%A4%ED%81%AC%EB%A6%BD%ED%8A%B8-%EC%A0%91%ED%95%A9%EB%B6%80-%EA%B2%B0%ED%95%A8-backgroundjs-safari-%ED%81%AC%EB%9E%98%EC%8B%9Cuserscripts-%ED%81%B4%EB%A6%AD-%EC%9D%B4%ED%83%88gm-%EB%AF%B8%EC%A7%80%EC%9B%90) (`systematic-debugger` 위임).
