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
- **QA 통과율**: `9/11 (82%)` | **미해결 티켓**: `🚨 DEFECT: 1건` | `🧐 REFACTOR: 2건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-11-28 / `deep-bug-hunter` & `clean-code-auditor` / `post-navigation` 합동 점검 및 티켓 발권 완료 (`DEFECT-05`, `REFACTOR-16`, `REFACTOR-17` 등록)
- **점검·증빙 대상 핵심 파일**:
  - [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js): 크로스 오리진·`//`·`\\` Open Redirect 허용, 모바일 숫자형 갤러리 ID `extractPostNo` 오추출, `SVGAnimatedString.baseVal` 소실 (`DEFECT-05`) 및 `typeof url !== 'string'`·`findTargetPostIndex` 3-depth (`REFACTOR-16`)
  - [`src/ui/no_photo_notice.js`](../../../src/ui/no_photo_notice.js), [`spec.md`](./spec.md): `showNoPhotoNotice()` 39줄 분할 및 `AdjacentPostResult` `'invalid_direction'`·[`post_nav_controller.js`](../../../src/controller/post_nav_controller.js) 문서 동기화 (`REFACTOR-16`)
  - [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js): 상단 `createPostNavMockDom()` 대비 Mock DOM/HTML 파서 헬퍼 4중 중복 통합 (`REFACTOR-17`)
- **검증 완료된 테스트 실행 명령어**:
  - `npm test` (7개 스위트 `PASS` — 기존 Mock 기준), `node -e` 프로브로 `DEFECT-05` 3건 실증 재현
- **Recent Commits**:
  - `20c93ff` - `docs(post-navigation): register DEFECT-05 and REFACTOR-16..17 tickets`
  - `103f1e6` - `docs(post-navigation): mark REFACTOR-15 resolved and sign off post-navigation`
  - `abb2105` - `test(post-navigation): cover SVG className safety and notice callback guards`
  - `678e77a` - `refactor(post-navigation): harden post_navigator guards and extract notice and nav modules`
  - `116790b` - `test(post-navigation): replace local mock copies in Tests 1-7 with real post_navigator imports`
- **Working Tree State**: 🟢 Clean (No uncommitted changes)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 최우선 착수 대상: [`DEFECT-05`](./verification.md#defect-05-post_navigatorjs-%ED%81%AC%EB%A1%9C%EC%8A%A4-%EC%98%A4%EB%A6%AC%EC%A7%84-open-redirect-%ED%97%88%EC%9A%A9-%EB%AA%A8%EB%B0%94%EC%9D%BC-%EC%88%AB%EC%9E%90%ED%98%95-%EA%B0%A4%EB%9F%AC%EB%A6%AC-id-%EC%98%A4%EC%B6%94%EC%B6%9C-%EB%B0%8F-svganimatedstringbaseval-%EC%86%8C%EC%8B%A4) (`systematic-debugger` 위임).
