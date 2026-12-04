---
domain: core-viewer
title: 코어 뷰어 및 이미지 피팅 엔진
status: implementing
depends_on: [00_core_foundation]
exposes: [openViewer, closeViewer, applyFittingAndPadding, showViewerToast, dismissViewerToast]
---
> 🧭 [Master Hub](../../README.md) / **core-viewer** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [core-viewer] 코어 뷰어 및 이미지 피팅 엔진 (Core Viewer)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🛠️ Implementing (3/4)`
- **구현 진척도**: `[■■■□] 3/4` Steps
- **QA 통과율**: `9/13 (69%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시인사이드 게시글 본문의 고화질 원본 사진들을 자동으로 탐색/필터링하고, 우클릭 컨텍스트 메뉴나 단축키로 활성화되어 화면 잘림 없는 맞춤 피팅(Aspect Ratio Fitting), 자유 줌앤팬(1.0x~5.0x Zoom & Pan), 실시간 여백(패딩) 조절 및 **마지막 사진 도달 컴팩트 토스트 알림(`ADR-05`)**을 제공하는 디시 사진 뷰어의 핵심 기반 엔진입니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### 🚀 Active Iteration: 마지막 사진 도달 컴팩트 토스트 알림 (`ADR-05` To-Be)
- [x] **Step 5 [Schema & Types / Config]**: `CONFIG.LAST_IMAGE_TOAST_DURATION`(`1400`ms) 상수 정의 및 단위 테스트
  - 📂 구현: [`src/config.js :: CONFIG`](../../../src/config.js) | 🧪 테스트: [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS` — Test 13)
- [x] **Step 6 [Data Access & API]**: [N/A - 변경 없음] (별도 스토리지·설정 토글·네트워크 변경 없음)
- [x] **Step 7 [Domain Service & State / Navigation Trigger]**: `image_loader.js` `navigate()` 마지막 사진(`total >= 2 && currentIndex === total - 1 && isOverlayActive()`) 도달 시 컴팩트 토스트 표시 및 이탈 시 `dismissViewerToast('last-image')` 조건부 해제 구현
  - 📂 구현: [`src/controller/image_loader.js :: notifyLastImageStatus`](../../../src/controller/image_loader.js) | 🧪 테스트: [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS` — Test 14), [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 39.4)
- [ ] **Step 8 [UI & Integration / Compact Toast, CSS, Build & Tests]**: `overlay.js` `showViewerToast(msg, duration, { compact, tag })`·`dismissViewerToast(onlyTag)` 확장, `content.css` `.disagall-toast-compact` 스타일 추가, `npm run build` 및 `tests/core_viewer.test.js` 단위·회귀 테스트 검증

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

- **직전 완료 작업**: 2026-12-04 / `clean-code-developer` / `core-viewer` **Step 7 (`ADR-05` Navigation Trigger) 완료** — `src/controller/image_loader.js` `notifyLastImageStatus()` 구현 및 `navigate()` 연동, `tests/core_viewer.test.js` Test 14(6개 케이스) 추가, `tests/immersion.test.js` Test 39.4 `1400ms` 토스트 타이머 공존 정렬 및 `npm run build`·7개 테스트 스위트 통과
- **생성/수정된 핵심 파일**:
  - [`src/controller/image_loader.js`](../../../src/controller/image_loader.js), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js), [`tests/immersion.test.js`](../../../tests/immersion.test.js), [`content.js`](../../../content.js), [`disagall_viewer.user.js`](../../../disagall_viewer.user.js)
- **표준 검증 실행 명령어**:
  - `npm run build && node tests/core_viewer.test.js && npm test && node --check src/controller/image_loader.js tests/core_viewer.test.js tests/immersion.test.js` (`PASS` — `core_viewer.test.js` 14/14 및 7개 스위트 전수 통과)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 다음은 **Step 8 [UI & Integration / Compact Toast, CSS, Build & Tests]** 진행 (`ADR-05` 최종 구현 Step).
  - **Step 8 범위 및 승격 주의**: `src/ui/overlay.js`의 `showViewerToast(message, duration = CONFIG.TOAST_DURATION, options = {})` (`{ compact = false, tag = null }`, `activeToastTag`) 및 `dismissViewerToast(onlyTag = null)` 확장, `closeViewer()` 정리(`dismissViewerToast()`), `content.css` `.disagall-toast.disagall-toast-compact` 스타일 추가, `tests/core_viewer.test.js` 컴팩트 클래스/`onlyTag` 보호/CSS 검증 추가 후 `npm run build`를 실행할 것.
  - Step 8 완료 시 `docs/features/core-viewer/spec.md` 및 `architecture.md`의 `🟡 [To-Be]` → `🟢 [As-Is]` 승격 병합을 수행할 것.
