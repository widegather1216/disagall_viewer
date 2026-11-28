# 📦 [core-viewer] 코어 뷰어 및 이미지 피팅 엔진 (Core Viewer)

- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 4/4 Steps`
- **미해결 티켓 현황**: `🚨 DEFECT: 2건` | `🧐 REFACTOR: 1건` ([`verification.md`](./verification.md) 참조)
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

- **직전 완료 작업**: 2026-11-28 / `deep-bug-hunter` & `clean-code-auditor` / `core-viewer` 합동 점검 및 티켓 발권 완료 (`DEFECT-05` 🔴 P0, `DEFECT-06`, `REFACTOR-04` 등록)
- **점검·증빙 대상 핵심 파일**:
  - `src/parser/image_parser.js`: 실제 DC 텍스트 전용 글 사이드바(`.r_timebest` 28장)·캡차(`.kcaptcha`)·`<img src="">` 오수집 (`DEFECT-05` 🔴 P0) 및 디시콘 6종 속성/`<a>`/`dataset`/중첩 컨테이너 분기 단위 테스트 누락 (`REFACTOR-04`)
  - `src/ui/zoom_pan.js`: 드래그 중 연속 키보드 이동 시 `pendingDragRelease` 소실 오닫힘 및 창 밖 릴리스/`blur` 시 `isDragging` 영구 고착 (`DEFECT-06`)
  - `docs/features/core-viewer/spec.md`, `src/controller/overlay_bindings.js`, `src/controller/viewer_controller.js`: `state.zoom` 스키마·`getEffectivePadding()` 문서 동기화 및 가드/중복 정리 (`REFACTOR-04`)
- **검증 완료된 테스트 실행 명령어**:
  - `npm test` (7개 스위트 `PASS` — 기존 Mock 기준), `dc_sample.html` 실DOM `node -e` 프로브로 `DEFECT-05`·`DEFECT-06` 실증 재현
- **Recent Commits**:
  - `b907351` - `docs(core-viewer): register DEFECT-05..06 and REFACTOR-04 audit tickets`
  - `ae8d950` - `test(core-viewer): add zoom transform, landscape fitting, toast timer, and URL guard tests`
  - `db8ed4b` - `refactor(core-viewer): modularize overlay and viewer_controller and enforce entry and URL guards`
  - `1e4dd24` - `test(core-viewer): add regression tests for REFACTOR-01 closeViewer and zoom rAF guards`
  - `f09ddb9` - `refactor(core-viewer): guard closeViewer storage errors and cancel pending rAFs`
- **Working Tree State**: 🟢 Clean (No uncommitted changes)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 최우선 착수 대상: `🔴 P0 Critical` [`DEFECT-05`](./verification.md#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91) (`systematic-debugger` 위임).
