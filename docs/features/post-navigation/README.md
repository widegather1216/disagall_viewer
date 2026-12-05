---
domain: post-navigation
title: 위/아래 방향키 게시글 탐색
status: debugging
depends_on: [00_core_foundation, core-viewer]
exposes: [getAdjacentPostUrl, navigatePost, checkAutoOpen, showNoPhotoNotice]
---
> 🧭 [Master Hub](../../README.md) / **post-navigation** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [post-navigation] 위/아래 방향키 게시글 탐색 (Post Navigation)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🩹 Debugging`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `9/11 (82%)` | **미해결 티켓**: `🚨 DEFECT: 2건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
<!-- AUTO:DOMAIN_HEADER:END -->
- **관련 문서**: [`architecture.md`](./architecture.md) | [`spec.md`](./spec.md) | [`verification.md`](./verification.md) | [`decisions.md`](./decisions.md)

---

## 🎯 1. 도메인 개요 (Overview)
디시 사진 뷰어가 열려 있는 상태에서 `↑` / `↓` 방향키를 눌러 하단 글 목록의 이전/다음 게시글로 이동하고, 연속 감상 모드(`sessionStorage`)를 통해 새 게시글에서도 뷰어가 자동으로 열려 끊김 없이 사진을 감상할 수 있는 2차원 내비게이션 기능입니다.

---

## 🗺️ 2. 계층별 구현 로드맵 (Layer-Chunked Roadmap)

### ✅ Baseline (As-Is 기구현 완료)

- [x] **Step 1 [Schema & Types / Config & Constants]**: `CONFIG.STORAGE_KEY_AUTO_OPEN`, `CONFIG.POST_NAV_DELAY`, 행 정보 구조체 정의
  - 📂 구현: [`src/config.js`](../../../src/config.js) | 🧪 테스트: [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js) (`PASS`)
- [x] **Step 2 [Data Access & API / DOM Parser]**: `getAdjacentPostUrl()`, 데스크톱/모바일 테이블 크롤링, 공지/광고 필터링, `crt_icon` 현재 글 식별(DEFECT-01 해결)
  - 📂 구현: [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js) | 🧪 테스트: [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js) (`PASS`)
- [x] **Step 3 [Domain Service & State / Navigation Controller]**: `navigatePost('up'|'down')`, `sessionStorage` 기반 연속 감상 모드 전환, 경계 도달 토스트 안내
  - 📂 구현: [`src/controller/post_nav_controller.js`](../../../src/controller/post_nav_controller.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js) | 🧪 테스트: [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js) (`PASS`)
- [x] **Step 4 [UI & Integration / Shortcuts & Notice Bar]**: `handleKeyDown`에 `↑`/`↓`/`W`/`S` 바인딩, 하단 키힌트 바 업데이트, 사진 없는 글 알림 바(`#disagall-no-photo-notice`) 마운트
  - 📂 구현: [`src/ui/no_photo_notice.js`](../../../src/ui/no_photo_notice.js), [`src/ui/dom_guards.js`](../../../src/ui/dom_guards.js), [`src/ui/overlay.js`](../../../src/ui/overlay.js), [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js) | 🧪 테스트: [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js) (`PASS`)

---

## 🔄 3. Latest Session Handoff (최근 세션 인계 노트)

- **직전 완료 작업**: 2026-12-05 / `deep-bug-hunter` / `post-navigation` `DEFECT-06`(🔴 P0)·`DEFECT-07`(🟠 P1) 실증 발권 (`2건 OPEN DEFECT` · `9/11 PASS`)
- **발견 및 실증 대상 핵심 파일**:
  - [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js#L266-L270), [`src/controller/post_nav_controller.js`](../../../src/controller/post_nav_controller.js#L87-L125): `DEFECT-06` (`DOMContentLoaded` `Event` 객체가 `checkAutoOpen(callbacks)` 기본값을 덮어써 150ms 무한 `TypeError` 루프 유발)
  - [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js#L10): `DEFECT-07` (`hasPhotoAttachment()`가 `icon_recomtxt`/`icon_movie`/`icon_recomovie`/`icon_vote`를 사진글로 오분류)
  - [`verification.md`](./verification.md), [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log): `DEFECT-06`·`DEFECT-07` `🟡 OPEN` 등록 및 `TC-HP-02`/`TC-HP-03` `FAIL` 갱신
- **실증 프로브 요약**:
  - `node --input-type=module -e` + `content.js` VM (`readyState='loading'`, `disagall_auto_open='1'`): `TypeError: callbacks.onPreloadAndCollect is not a function` 반복 루프 재현; `hasPhotoAttachment` 4종 비사진 아이콘 `true` 오판 재현
- **Recent Commits**:
  - `20c93ff` - `docs(post-navigation): register DEFECT-05 and REFACTOR-16..17 tickets`
  - `103f1e6` - `docs(post-navigation): mark REFACTOR-15 resolved and sign off post-navigation`
  - `abb2105` - `test(post-navigation): cover SVG className safety and notice callback guards`
  - `678e77a` - `refactor(post-navigation): harden post_navigator guards and extract notice and nav modules`
  - `116790b` - `test(post-navigation): replace local mock copies in Tests 1-7 with real post_navigator imports`
- **Working Tree State**: 🟡 Modified (`docs/` 티켓 등록만 수행 — 프로덕션·테스트 코드 무수정)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 최우선 수정 대상: **`DEFECT-06` (🔴 P0)** — `systematic-debugger`로 `viewer_controller.js#L267` `() => checkAutoOpen()` 래핑 및 `post_nav_controller.js#L121` 콜백 가드 + `readyState==='loading'` 회귀 테스트 추가 후 `DEFECT-07` 진행.
