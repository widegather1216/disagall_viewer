---
domain: post-navigation
title: 위/아래 방향키 게시글 탐색
status: sign-off
depends_on: [00_core_foundation, core-viewer]
exposes: [getAdjacentPostUrl, navigatePost, checkAutoOpen, showNoPhotoNotice]
---
> 🧭 [Master Hub](../../README.md) / **post-navigation** · [Arch](./architecture.md) · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📦 [post-navigation] 위/아래 방향키 게시글 탐색 (Post Navigation)

<!-- AUTO:DOMAIN_HEADER:START -->
- **현재 상태 (Lifecycle)**: `🟢 Sign-Off`
- **구현 진척도**: `[■■■■] 4/4` Steps
- **QA 통과율**: `11/11 (100%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-12-05 / `systematic-debugger` / `post-navigation` `DEFECT-07` (🟠 P1) 해결 및 **`🟢 Sign-Off` 복귀 (`0건 OPEN` · `11/11 PASS`)**
- **수정 및 검증 완료 파일**:
  - [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js#L10): `NON_PHOTO_ICON_TOKENS`에 `'recomtxt'`, `'movie'`, `'recomovie'`, `'vote'`, `'voice'` 추가 및 `hasPhotoAttachment()` `.toLowerCase()` 정규화(단독 `icon_img === true` 하위 호환 유지)
  - [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js#L2156-L2258), [`tests/post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L661-L680): Test 14 (`runDefect07Tests()`) 및 `TC-HP-03` 비사진 아이콘 스킵 E2E 서브케이스 추가
  - `content.js`, `disagall_viewer.user.js`, `safari_extension/DisagallViewerSafari/DisagallViewerSafari Extension/Resources/content.js`: `npm run build` 번들 최신화
  - [`verification.md`](./verification.md): `DEFECT-07` `🟢 RESOLVED`, `TC-HP-03` `PASS (Fixed in DEFECT-07)`, `11 / 11 (100.0%)` · `🟢 Sign-Off` 갱신
- **표준 검증 명령어**:
  - `npm run build && npm test && node --check src/parser/post_navigator.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, exit code 0)
- **잔여 오픈 티켓**: `0건`
- **Recent Commits**:
  - `20c93ff` - `docs(post-navigation): register DEFECT-05 and REFACTOR-16..17 tickets`
  - `103f1e6` - `docs(post-navigation): mark REFACTOR-15 resolved and sign off post-navigation`
  - `abb2105` - `test(post-navigation): cover SVG className safety and notice callback guards`
  - `678e77a` - `refactor(post-navigation): harden post_navigator guards and extract notice and nav modules`
  - `116790b` - `test(post-navigation): replace local mock copies in Tests 1-7 with real post_navigator imports`
- **Working Tree State**: 🟡 Modified (`DEFECT-06`·`DEFECT-07` 수정·빌드·회귀 테스트·위키 동기화 완료, 미커밋)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - `post-navigation` 도메인 미해결 티켓 없음(`🟢 Sign-Off`). 다음 권장 대상: [`modular-bundler-migration`](../modular-bundler-migration/README.md) `DEFECT-03` (🟠 P1).
