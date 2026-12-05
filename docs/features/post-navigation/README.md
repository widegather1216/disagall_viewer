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
- **QA 통과율**: `10/11 (91%)` | **미해결 티켓**: `🚨 DEFECT: 1건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-12-05 / `systematic-debugger` / `post-navigation` `DEFECT-06` (🔴 P0) 해결 및 회귀 검증 완료 (`1건 OPEN DEFECT` · `10/11 PASS`)
- **수정 및 검증 완료 파일**:
  - [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js#L266-L270): `DOMContentLoaded` 리스너를 `() => checkAutoOpen()`으로 래핑해 브라우저 `Event` 인자 주입 차단
  - [`src/controller/post_nav_controller.js`](../../../src/controller/post_nav_controller.js#L108-L134): `resolveAutoOpenCallbacks(callbacks)` 도입 및 `startAutoOpenPolling()`/`checkAutoOpen()` 적용으로 비함수 콜백/이벤트 객체 방어
  - [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js#L1893-L2154), [`tests/post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L611-L630): Test 13 (`Event` 인자 폴백·0장 `maxAttempts` 정상 종료) 및 `TC-HP-02` `readyState==='loading'` `DOMContentLoaded` E2E 서브케이스 추가
  - [`verification.md`](./verification.md): `DEFECT-06` `🟢 RESOLVED`, `TC-HP-02` `PASS (Fixed in DEFECT-06)`, 통과율 `10 / 11 (90.9%)` 갱신
- **표준 검증 명령어**:
  - `npm run build && npm test && node --check src/controller/viewer_controller.js src/controller/post_nav_controller.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, exit code 0)
- **잔여 오픈 티켓**:
  - [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js#L10): `DEFECT-07` (🟠 P1 — `hasPhotoAttachment()`가 `icon_recomtxt`/`icon_movie`/`icon_recomovie`/`icon_vote`를 사진글로 오분류)
- **Recent Commits**:
  - `20c93ff` - `docs(post-navigation): register DEFECT-05 and REFACTOR-16..17 tickets`
  - `103f1e6` - `docs(post-navigation): mark REFACTOR-15 resolved and sign off post-navigation`
  - `abb2105` - `test(post-navigation): cover SVG className safety and notice callback guards`
  - `678e77a` - `refactor(post-navigation): harden post_navigator guards and extract notice and nav modules`
  - `116790b` - `test(post-navigation): replace local mock copies in Tests 1-7 with real post_navigator imports`
- **Working Tree State**: 🟡 Modified (`DEFECT-06` 수정·빌드·회귀 테스트·위키 동기화 완료, 미커밋)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 다음 수정 대상: **`DEFECT-07` (🟠 P1)** — `systematic-debugger`로 `post_navigator.js` `NON_PHOTO_ICON_TOKENS`/`hasPhotoAttachment()` 오분류 교정 및 `dc_sample.html` 포함 회귀 테스트 추가.
