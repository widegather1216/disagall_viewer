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
- **QA 통과율**: `8/9 (89%)` | **미해결 티켓**: `🚨 DEFECT: 1건` | `🧐 REFACTOR: 1건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-11-28 / `systematic-debugger` / `core-viewer` `DEFECT-05`(🔴 P0 실제 DC DOM 사이드바·캡차·빈 `<img src="">` 오수집) 해결 및 회귀 검증 완료
- **점검·증빙 대상 핵심 파일**:
  - [`src/parser/image_parser.js`](../../../src/parser/image_parser.js) (192줄): `EXCLUDED_CONTAINER_SELECTORS` 사이드바/캡차/첨부 8종·`kcaptcha` 필터 추가, `PRIMARY_POST_BODY_SELECTORS` 우선 선택(`selectTopPostBodyContainers`), `containers.length === 0 && collected.length === 0` 폴백 제한, `collectImgUrlCandidates()` 빈 `src` 속성 방어 적용 (`DEFECT-05` 🟢 RESOLVED)
  - [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js): Test 10 (Case A~D) 추가 및 `[attr*="val"]` Mock 매처 보강 (`10/10 PASS`)
  - [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js): 드래그 중 연속 키보드 이동 시 `pendingDragRelease` 소실 오닫힘 및 창 밖 릴리스/`blur` 시 `isDragging` 영구 고착 (`DEFECT-06` 🟠 P1 OPEN)
  - [`spec.md`](./spec.md), [`src/controller/overlay_bindings.js`](../../../src/controller/overlay_bindings.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js): `state.zoom` 스키마·`getEffectivePadding()` 문서 동기화 및 가드/중복 정리 (`REFACTOR-04` OPEN)
- **검증 완료된 테스트 실행 명령어**:
  - `npm run build && npm test && node --check src/parser/image_parser.js tests/core_viewer.test.js` (7개 스위트 `PASS`, `core_viewer` 10/10 `PASS`)
  - `dc_sample.html` 실DOM `node -e` 프로브 (원본 3건 추출, `.write_div` 비운 텍스트 전용 시뮬레이션 `0`건 확인)
- **Recent Commits**:
  - `cd0b643` - `test(core-viewer): add Test 10 for DC sidebar, kcaptcha, and empty src`
  - `e0cb325` - `fix(core-viewer): exclude DC sidebar, kcaptcha, and empty img src`
  - `b907351` - `docs(core-viewer): register DEFECT-05..06 and REFACTOR-04 audit tickets`
  - `ae8d950` - `test(core-viewer): add zoom transform, landscape fitting, toast timer, and URL guard tests`
  - `db8ed4b` - `refactor(core-viewer): modularize overlay and viewer_controller and enforce entry and URL guards`
  - `1e4dd24` - `test(core-viewer): add regression tests for REFACTOR-01 closeViewer and zoom rAF guards`
  - `f09ddb9` - `refactor(core-viewer): guard closeViewer storage errors and cancel pending rAFs`
- **Working Tree State**: 🟢 Clean (No uncommitted changes)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 잔여 `🟠 P1 High` 티켓 착수: [`DEFECT-06`](./verification.md#defect-06-zoom_panjs-%EB%93%9C%EB%9E%98%EA%B7%B8-%EC%A4%91-%EC%97%B0%EC%86%8D-%ED%82%A4%EB%B3%B4%EB%93%9C-%EC%9D%B4%EB%8F%99-%EC%8B%9C-%EC%98%A4%EB%8B%AB%ED%9E%98-%EB%B0%8F-%EC%B0%BD-%EB%B0%96-%EB%A6%B4%EB%A6%AC%EC%8A%A4blur-%EC%8B%9C-isdragging-%EC%98%81%EA%B5%AC-%EA%B3%A0%EC%B0%A9) (`systematic-debugger` 위임).
