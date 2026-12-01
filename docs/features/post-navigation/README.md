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
- **QA 통과율**: `11/11 (100%)` | **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 2건` ([`verification.md`](./verification.md))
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

- **직전 완료 작업**: 2026-12-01 / `systematic-debugger` / `post-navigation` `DEFECT-05`(🟠 P1 High) 해결 완료 — 크로스 오리진·`//`·`\\` Open Redirect 차단, 모바일 숫자형 갤러리 ID `extractPostNo()` 교정 및 `SVGAnimatedString.baseVal` 지원 적용 (`TC-BD-02`, `TC-NG-02` `PASS`, QA `11/11 (100%)`)
- **변경·검증 대상 핵심 파일**:
  - [`src/parser/post_navigator.js`](../../../src/parser/post_navigator.js): `getClassNameString()`(`SVGAnimatedString.baseVal`), `extractPostNo()`(말단 `/\/(\d+)\/?$/`), `isSafeNavigationHref(rawHref, baseUrl)`(동일 오리진/`*.dcinside.com`/조건부 `file:`/`//`·`\\` 차단), `isSafePostLink`/`getAdjacentPostUrl`/`buildFoundPostResult` `baseUrl` 연결
  - [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js), [`tests/post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js): Test 12 및 `TC-BD-02`/`TC-NG-02` 회귀 케이스 추가
  - [`src/ui/no_photo_notice.js`](../../../src/ui/no_photo_notice.js), [`spec.md`](./spec.md): 잔여 `REFACTOR-16` 대상
  - [`tests/post_navigation.test.js`](../../../tests/post_navigation.test.js): 잔여 `REFACTOR-17` 대상 (Mock DOM/HTML 파서 헬퍼 4중 중복 통합)
- **검증 완료된 테스트 실행 명령어**:
  - `npm run build && npm test && node --check src/parser/post_navigator.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, `post_navigation.test.js` 12/12, `post_navigation_e2e.test.js` 11/11)
- **Recent Commits**:
  - `20c93ff` - `docs(post-navigation): register DEFECT-05 and REFACTOR-16..17 tickets`
  - `103f1e6` - `docs(post-navigation): mark REFACTOR-15 resolved and sign off post-navigation`
  - `abb2105` - `test(post-navigation): cover SVG className safety and notice callback guards`
  - `678e77a` - `refactor(post-navigation): harden post_navigator guards and extract notice and nav modules`
  - `116790b` - `test(post-navigation): replace local mock copies in Tests 1-7 with real post_navigator imports`
- **Working Tree State**: 🟡 Modified (`src/parser/post_navigator.js`, 빌드 산출물, `tests/`, `docs/` 미커밋 변경 대기)
- **다음 세션 포커스 및 주의사항 (Caveats)**:
  - 잔여 리팩토링 티켓: [`REFACTOR-16`](./verification.md#refactor-16-shownophotonotice-39%EC%A4%84-%ED%95%A8%EC%88%98-%EB%B6%84%ED%95%A0-post_navigatorjs-%EB%B9%84%EB%AC%B8%EC%9E%90%EC%97%B43-depth-%EB%B3%B4%EA%B0%95-%EB%B0%8F-specmd-%EB%8F%99%EA%B8%B0%ED%99%94) ➔ [`REFACTOR-17`](./verification.md#refactor-17-testspost_navigationtestjs-%EB%82%B4-mock-domhtml-%ED%8C%8C%EC%84%9C-%ED%97%AC%ED%8D%BC-4%EC%A4%91-%EC%A4%91%EB%B3%B5-%ED%86%B5%ED%95%A9) (`systematic-debugger` 순차 위임).
