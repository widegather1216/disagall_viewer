---
domain: core-viewer
title: 코어 뷰어 및 이미지 피팅 엔진
status: sign-off
depends_on: [00_core_foundation]
exposes: [openViewer, closeViewer, applyFittingAndPadding, showViewerToast, dismissViewerToast]
---
> 🧭 [Master Hub](../../README.md) / **core-viewer** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [core-viewer] 코어 뷰어 및 이미지 피팅 엔진 (Core Viewer)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🟢 Sign-Off`
- **구현 진척도**: `[■■■■] 8/8` Steps
- **QA 통과율**: `13/13 (100%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시인사이드 게시글 본문의 고화질 원본 사진들을 자동으로 탐색/필터링하고, 우클릭 컨텍스트 메뉴나 단축키로 활성화되어 화면 잘림 없는 맞춤 피팅(Aspect Ratio Fitting), 자유 줌앤팬(1.0x~5.0x Zoom & Pan), 실시간 여백(패딩) 조절 및 **마지막 사진 도달 컴팩트 토스트 알림(`ADR-05`)**을 제공하는 디시 사진 뷰어의 핵심 기반 엔진입니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### ✅ Completed Iteration: 마지막 사진 도달 컴팩트 토스트 알림 (`ADR-05` As-Is)
- [x] **Step 5 [Schema & Types / Config]**: `CONFIG.LAST_IMAGE_TOAST_DURATION`(`1400`ms) 상수 정의 및 단위 테스트
  - 📂 구현: [`src/config.js :: CONFIG`](../../../src/config.js) | 🧪 테스트: [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS` — Test 13)
- [x] **Step 6 [Data Access & API]**: [N/A - 변경 없음] (별도 스토리지·설정 토글·네트워크 변경 없음)
- [x] **Step 7 [Domain Service & State / Navigation Trigger]**: `image_loader.js` `navigate()` 마지막 사진(`total >= 2 && currentIndex === total - 1 && isOverlayActive()`) 도달 시 컴팩트 토스트 표시 및 이탈 시 `dismissViewerToast('last-image')` 조건부 해제 구현
  - 📂 구현: [`src/controller/image_loader.js :: notifyLastImageStatus`](../../../src/controller/image_loader.js) | 🧪 테스트: [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS` — Test 14), [`tests/immersion.test.js`](../../../tests/immersion.test.js) (`PASS` — Test 39.4)
- [x] **Step 8 [UI & Integration / Compact Toast, CSS, Build & Tests]**: `overlay.js` `showViewerToast(msg, duration, { compact, tag })`·`dismissViewerToast(onlyTag)` 확장, `content.css` `.disagall-toast.disagall-toast-compact` 스타일 추가, `npm run build` 및 `tests/core_viewer.test.js` Test 15 검증 완료
  - 📂 구현: [`src/ui/overlay.js :: showViewerToast, dismissViewerToast`](../../../src/ui/overlay.js), [`content.css`](../../../content.css), [`content.js`](../../../content.js), [`disagall_viewer.user.js`](../../../disagall_viewer.user.js) | 🧪 테스트: [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js) (`PASS` — Test 15)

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

- **직전 완료 작업**: 2026-12-04 / `user-journey-tester` / `core-viewer` **`ADR-05` Dimension B & C (`TC-BD-03`, `TC-BD-04`, `TC-NG-03`) Chrome 158 Headless CDP 공식 QA `PASS` & `🟢 Sign-Off` 확정 (`13/13 (100%)`, 미해결 티켓 `0건`)** — `3/3` 도달 1400ms 이내 `→`(`1/3` 순환)/`←`(`2/3`) 이탈 시 `.show`/`.disagall-toast-compact` 즉시 해제, `1/1` 및 마지막 사진 직접 `openViewer`/우클릭 진입 미노출, `#disagall-btn-keep-nav`·`R` 일반 토스트 `.disagall-toast-compact` 해제 및 이동 중 보존, `ESC` 전량 정리·`!active` 무반응·콘솔/런타임 에러 `0건` 확인
- **생성/수정된 핵심 파일**:
  - [`docs/features/core-viewer/evidence/tc-bd-03-leave-last-image-dismiss.png`](./evidence/tc-bd-03-leave-last-image-dismiss.png), [`docs/features/core-viewer/evidence/tc-ng-03-preserve-other-toast.png`](./evidence/tc-ng-03-preserve-other-toast.png), [`docs/features/core-viewer/evidence/adr05-boundary-negative-qa.log`](./evidence/adr05-boundary-negative-qa.log), [`docs/features/core-viewer/verification.md`](./verification.md), [`docs/features/core-viewer/README.md`](./README.md), [`docs/README.md`](../../README.md) (프로덕션/테스트 코드 무수정)
- **표준 검증 실행 명령어**:
  - Chrome 158 Headless CDP 실측(`TC-BD-03`, `TC-BD-04`, `TC-NG-03` `PASS` · 콘솔/런타임 에러 `0건`) 및 `npm test` (`PASS` — 7개 테스트 스위트·`core_viewer.test.js` 15/15 전수 통과)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - **`core-viewer` `ADR-05` 전 13개 시나리오 `100% PASS` & `🟢 Sign-Off` 완료** (전 5개 도메인 100% `🟢 Sign-Off`). 다음 단계는 신규 기능 기획 또는 배포 패키징(`npm run pack`) 진행.
  - 주의: `tests/recommend.test.js`의 모의 `classList`는 `toggle` 메서드가 없으므로 `overlay.js`는 `typeof toastEl.classList.toggle === 'function'` 가드를 유지하며, `dismissViewerToast('last-image')`는 `activeToastTag === 'last-image'`일 때만 해제해 타 토스트를 보존함.
