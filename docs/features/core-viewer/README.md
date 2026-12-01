---
domain: core-viewer
title: 코어 뷰어 및 이미지 피팅 엔진
status: debugging
depends_on: [00_core_foundation]
exposes: [openViewer, closeViewer, applyFittingAndPadding, showViewerToast]
---
> 🧭 [Master Hub](../../README.md) / **core-viewer** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [core-viewer] 코어 뷰어 및 이미지 피팅 엔진 (Core Viewer)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `9/9 (100%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 1건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시인사이드 게시글 본문의 고화질 원본 사진들을 자동으로 탐색/필터링하고, 우클릭 컨텍스트 메뉴나 단축키로 활성화되어 화면 잘림 없는 맞춤 피팅(Aspect Ratio Fitting), 자유 줌앤팬(1.0x~5.0x Zoom & Pan), 실시간 여백(패딩) 조절을 제공하는 디시 사진 뷰어의 핵심 기반 엔진입니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### ✅ Baseline (As-Is 기구현 완료)

- [x] **Step 1 [Schema & Types / Config & Constants]**: 기본 패딩(24px), 스토리지 키(`defaultPadding`), 줌 상태 구조체 및 엘리먼트 캐시 정의
  - 📂 구현: [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)
- [x] **Step 2 [Data Access & API / Parser & ContextMenu]**: `background.js` 우클릭 메뉴 등록, 본문 15종 컨테이너 탐색, 디시콘/광고 필터링, 다운스케일 쿼리 제거 원본 URL 추출
  - 📂 구현: [`background.js`](../../../background.js), [`src/parser/image_parser.js`](../../../src/parser/image_parser.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS`)
- [x] **Step 3 [Domain Service & State / Zoom & Pan & Controller]**: 가용 영역 비율 수학 계산(`applyFittingAndPadding`), 휠/핀치 줌, 드래그 팬 오프셋 연산, RAF 렌더러 최적화, 스크롤 잠금
  - 📂 구현: [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js), [`src/controller/image_loader.js`](../../../src/controller/image_loader.js), [`src/controller/overlay_bindings.js`](../../../src/controller/overlay_bindings.js), [`src/controller/viewer_shortcuts.js`](../../../src/controller/viewer_shortcuts.js) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS`)
- [x] **Step 4 [UI & Integration / Overlay & Styling]**: `#disagall-viewer-overlay` 풀스크린 마크업, 패딩 슬라이더, 카운터, 인포 뱃지, 좌우 네비게이션 버튼, `content.css` 스타일 완성
  - 📂 구현: [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`src/ui/overlay_template.js`](../../../src/ui/overlay_template.js), [`content.css`](../../../content.css) | 🧪 테스트: [`tests/module_import.test.js`](../../../tests/module_import.test.js) (`PASS`)

---

## 🔄 3. Latest Session Handoff (최근 세션 인계 노트)

- **직전 완료 작업**: 2026-12-01 / `systematic-debugger` / `core-viewer` `DEFECT-06`(🟠 P1 `zoom_pan.js` 연속 키보드 이동 오닫힘 및 창 밖 릴리스/`blur` `isDragging` 영구 고착) 해결 및 회귀 검증 완료
- **점검·증빙 대상 핵심 파일**:
  - [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js) (176줄): `clearDragState(preservePendingRelease)`의 `state.zoom.pendingDragRelease` 연속 보존, `onWindowMouseMove(e)` `(e.buttons & 1) === 0` 스테일 드래그 즉시 종료(`e.buttons === undefined` 호환 유지), `onWindowBlur` 등록/해제 및 `resetDragFlagsAndListeners()` 공용 정리 적용 (`DEFECT-06` 🟢 RESOLVED)
  - [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js): Test 11 (Case 1~3: 연속 `ArrowRight`→`ArrowLeft` 드래그 릴리스 억제, `e.buttons === 0` vs `undefined`, `window` `blur` 정리) 및 `createMockDom().win.hasListener` 추가 (`11/11 PASS`)
  - [`src/parser/image_parser.js`](../../../src/parser/image_parser.js) (192줄): 사이드바/캡차/빈 `src` 방어 및 본문 우선 탐색 (`DEFECT-05` 🟢 RESOLVED)
  - [`spec.md`](./spec.md), [`src/controller/overlay_bindings.js`](../../../src/controller/overlay_bindings.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js): `state.zoom` 스키마·`getEffectivePadding()` 문서 동기화 및 가드/중복 정리 (`REFACTOR-04` OPEN)
- **검증 완료된 테스트 실행 명령어**:
  - `npm run build && npm test && node --check src/ui/zoom_pan.js tests/core_viewer.test.js` (7개 스위트 `PASS`, `core_viewer` Test 6·Test 9·Test 11 포함 `11/11 PASS`)
- **Recent Commits**:
  - `cd0b643` - `test(core-viewer): add Test 10 for DC sidebar, kcaptcha, and empty src`
  - `e0cb325` - `fix(core-viewer): exclude DC sidebar, kcaptcha, and empty img src`
  - `b907351` - `docs(core-viewer): register DEFECT-05..06 and REFACTOR-04 audit tickets`
  - `ae8d950` - `test(core-viewer): add zoom transform, landscape fitting, toast timer, and URL guard tests`
  - `db8ed4b` - `refactor(core-viewer): modularize overlay and viewer_controller and enforce entry and URL guards`
  - `1e4dd24` - `test(core-viewer): add regression tests for REFACTOR-01 closeViewer and zoom rAF guards`
  - `f09ddb9` - `refactor(core-viewer): guard closeViewer storage errors and cancel pending rAFs`
- **Working Tree State**: 🟡 Modified (Uncommitted: `src/ui/zoom_pan.js`, `tests/core_viewer.test.js`, `content.js`, `disagall_viewer.user.js`, Safari resources, `docs/`)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 모든 `DEFECT` 해소됨 — 잔여 `🧐 Should Fix` 티켓 착수: [`REFACTOR-04`](./verification.md#refactor-04-image_parserjs-%ED%95%B5%EC%8B%AC-%EB%B6%84%EA%B8%B0-%ED%85%8C%EC%8A%A4%ED%8A%B8-%EB%B3%B4%EA%B0%95-core-viewerspecmd-%EB%8F%99%EA%B8%B0%ED%99%94-%EB%B0%8F-%EB%B0%A9%EC%96%B4%EC%A4%91%EB%B3%B5-%EC%A0%95%EB%A6%AC) (`systematic-debugger` 위임).
