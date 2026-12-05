> 🧭 [Master Hub](../../README.md) / [post-navigation](./README.md) / **QA** · [Arch](./architecture.md) · [Spec](./spec.md) · [ADR](./decisions.md)

# 🧪 [post-navigation] Verification & Ticket Logs

- **검증 상태**: `🟢 Sign-Off` (`0건 OPEN DEFECT` · `0건 OPEN REFACTOR` — `DEFECT-06`·`DEFECT-07` 해결 완료)
- **인수 조건 통과율**: `11 / 11 Scenarios PASS (100.0%)`
- **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건`

---

## ✅ 1. 인수 조건 (Acceptance Criteria - Given/When/Then)

- **AC-01 (방향키/단축키 게시글 이동 & 하단 키힌트)**:
  - **Given** 뷰어가 활성화(`.active`)되어 있을 때,
  - **When** 푸터 `.disagall-keyhints`를 확인하고 `ArrowUp`/`W` 또는 `ArrowDown`/`S`를 입력하면,
  - **Then** 푸터에 `↑ ↓ 이전/다음 글` 배지가 노출되며, 위쪽 최신 글(`up`) 또는 아래쪽 이전 글(`down`) 안내 토스트 출력 후 `150ms`(`CONFIG.POST_NAV_DELAY`) 뒤 대상 URL로 이동한다.
- **AC-02 (`sessionStorage` 연속 감상 & 자동 오픈 폴링)**:
  - **Given** `navigatePost()`로 `sessionStorage['disagall_auto_open'] = '1'`이 설정된 상태에서 새 게시글이 로드될 때,
  - **When** `checkAutoOpen()`이 실행되면,
  - **Then** `disagall_auto_open`을 즉시 1회성 소비(`removeItem`)하고 최대 15회(`150ms` 간격) 본문 이미지를 폴링해 사진 발견 시 `openViewer(null, true)`로 뷰어를 자동 오픈한다.
- **AC-03 (실제 DC 목록 파싱 및 스마트 사진글 우선 탐색)**:
  - **Given** 공지/설문/AD/광고 행 및 텍스트 전용 글·사진글이 혼재하고 현재 행 번호가 빈칸(`crt_icon`)인 DC 목록에서 탐색할 때,
  - **When** `getAdjacentPostUrl()`이 실행되면,
  - **Then** 제외 행과 비안전 URL을 걸러내고 현재 글을 정확히 식별한 뒤, `preferPhotos=true`일 때 텍스트 글을 자동 스킵해 가장 가까운 사진글을 `AdjacentPostResult`(`ok: true, status: 'found'`)로 반환한다(잔여 사진글이 없으면 인접 일반 글로 폴백).
- **AC-04 (사진 없는 글 안내 바 & 연속 감상 복구)**:
  - **Given** 연속 감상(`disagall_auto_open='1'`)으로 진입한 게시글 본문에 이미지가 0장일 때,
  - **When** 15회 폴링이 종료되면,
  - **Then** `#disagall-no-photo-notice` 상단 플로팅 바가 마운트되고, 버튼(`#disagall-notice-prev`/`next`/`close`) 또는 `↑`/`↓`/`W`/`S`/`ESC`로 연속 이동 및 닫기(8초 자동 닫힘 및 리스너/타이머 완전 해제)가 가능하다.
- **AC-05 (목록 경계·안전 URL·타이머/가드 방어)**:
  - **Given** 최상단/최하단 경계, 비활성/입력창/모달/수정자 키 입력, 또는 150ms 이동 예약·폴링 중 경합이 발생할 때,
  - **When** 탐색 또는 단축키 입력이 시도되면,
  - **Then** 경계 토스트(`top`/`bottom`) 출력 후 페이지 유지, 비안전 스킴(`javascript:`/`data:`) 차단, 비정상 컨텍스트 단축키 무시, 미발화 타이머 및 고아 폴링 인터벌이 즉시 정리된다.

---

## 📋 2. 테스트 시나리오 매트릭스 (Test Scenario Matrix)

| ID | 구분 | 시나리오 요약 | 관련 AC | 검증 결과 (`⏳` / `PASS` / `FAIL`) | 비고 (증적 / 티켓 링크) |
| :--- | :---: | :--- | :---: | :---: | :--- |
| `TC-HP-01` | Happy | `test_page` ➔ `test_page_2` ➔ `test_page` 연속 이동(`↓`/`W`), 하단 키힌트(`↑ ↓ 이전/다음 글`), `sessionStorage` 1회성 소비 및 뷰어 자동 오픈 | `AC-01`, `AC-02` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (`ArrowDown` ➔ `test_page_2.html?no=1002` 자동 오픈, `disagall_auto_open=null`, `W` 복귀; [`tc-hp-01-viewer-keyhints.png`](./evidence/tc-hp-01-viewer-keyhints.png), [`tc-hp-01-auto-opened-page2.png`](./evidence/tc-hp-01-auto-opened-page2.png)) |
| `TC-HP-02` | Happy | 지연 렌더링 게시글에서 `checkAutoOpen()` 150ms 폴링으로 동적 이미지 포착 후 자동 오픈 | `AC-02` | `PASS (Fixed in DEFECT-06)` | [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L1893-L2154) Test 13 + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L611-L630) (`readyState==='loading'` `DOMContentLoaded` `Event` 가드 검증; [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log); 기존 E2E: [`happy-path-qa.log`](./evidence/happy-path-qa.log)) |
| `TC-HP-03` | Happy | 실제 DC HTML(`dc_sample.html`) `crt_icon` 빈 번호 식별·설문/AD 스킵 및 텍스트 글 스킵(`preferPhotos=true`) | `AC-03` | `PASS (Fixed in DEFECT-07)` | [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L2156-L2258) Test 14 + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L661-L680) (`icon_recomtxt`/`icon_movie`/`icon_recomovie`/`icon_vote`/`icon_voice` 스킵 검증; [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log); 기존 증적: [`tc-hp-03-dc-sample-nav.png`](./evidence/tc-hp-03-dc-sample-nav.png)) |
| `TC-HP-04` | Happy | 사진 0장 글 진입 시 `#disagall-no-photo-notice` 마운트 및 버튼(`↓ 다음 글`)·단축키(`W`) 연속 감상 복구 | `AC-04` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (15회 폴링 종료 후 안내 바 마운트, `#disagall-notice-next` 클릭 ➔ `test_page_2` 자동 오픈 및 `W` ➔ `test_page` 복귀; [`tc-hp-04-no-photo-notice.png`](./evidence/tc-hp-04-no-photo-notice.png)) |
| `TC-BD-01` | Boundary | 목록 최상단(`top`) / 최하단(`bottom`) 경계 도달 시 페이지 이동 없이 경계 토스트 출력 | `AC-05` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (`test_page` `↑` `'목록의 가장 최신 글입니다.'`, `test_page_3` `↓`/`s` `'목록의 마지막 글입니다.'`, `disagall_auto_open=null`; [`tc-bd-01-bottom-boundary-toast.png`](./evidence/tc-bd-01-bottom-boundary-toast.png)) |
| `TC-BD-02` | Boundary | 잔여 사진글 부재 시 인접 일반 글 폴백 및 모바일 목록(`.gall-detail-lst li`) 탐색 검증 | `AC-03` | `PASS (Fixed in DEFECT-05)` | [`post_navigation.test.js`](../../../tests/post_navigation.test.js) Test 12 + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (모바일 숫자형 갤러리 ID `/board/2024/1968506`·`/board/2024/5002` 및 `svg.icon_img.icon_txt` `SVGAnimatedString.baseVal` 검증; [`tc-bd-02-mobile-list-auto-open.png`](./evidence/tc-bd-02-mobile-list-auto-open.png)) |
| `TC-BD-03` | Boundary | 한글 IME(`code='KeyW'`/`'KeyS'`) 및 레인지 슬라이더 포커스 상태에서 단축키 통과 | `AC-01`, `AC-04` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (`#disagall-slider` 포커스 상태 `ㄴ`/`KeyS` 및 `ArrowUp` 통과, 안내 바 `ㅈ`/`KeyW` 이동 확인; [`boundary-negative-qa.log`](./evidence/boundary-negative-qa.log)) |
| `TC-BD-04` | Boundary | `#disagall-no-photo-notice` 8초 자동 닫힘 및 `ESC`/닫기 버튼 클릭 후 리스너 완전 해제 | `AC-04` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (실제 8000ms 자동 닫힘/`ESC`/`#disagall-notice-close` 닫기 후 `keydown` 리스너 해제 및 후속 단축키 차단 확인; [`boundary-negative-qa.log`](./evidence/boundary-negative-qa.log)) |
| `TC-NG-01` | Negative | 비활성(`!active`), 입력창(`INPUT`/`TEXTAREA`/`SELECT`/`contentEditable`), 수정자 키, `repeat`, 외부 모달에서 `↑`/`↓`/`W`/`S` 차단 | `AC-05` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (뷰어 10종 + 안내 바 5종 입력창/수정자/`repeat`/`dialog[open]`/`aria-modal` 차단 확인; [`boundary-negative-qa.log`](./evidence/boundary-negative-qa.log)) |
| `TC-NG-02` | Negative | `공지`/`설문`/`AD` 위장 및 비안전 스킴(`javascript:`, `data:`, `#`)·크로스 오리진 Open Redirect 이중 차단·`AdjacentPostResult`(`unavailable`) 처리 | `AC-05` | `PASS (Fixed in DEFECT-05)` | [`post_navigation.test.js`](../../../tests/post_navigation.test.js) Test 12 + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (`https://evil.com`·`//evil.com`·`\\\\evil.com`·`dcinside.com.evil.com`·`evil-dcinside.com`·`file:` 차단 및 동일 오리진/`*.dcinside.com` 허용; [`tc-ng-02-unavailable-toast.png`](./evidence/tc-ng-02-unavailable-toast.png)) |
| `TC-NG-03` | Negative | 150ms 이동 지연 중 `closeViewer()`/`navigatePost()` 연타/`pagehide` 취소 및 폴링 vs 수동 `openViewer()` 경합 방어 | `AC-05` | `✅ PASS` | Chrome 158 CDP + [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js) (150ms 지연 중 닫기/역전 연타/`pagehide` 취소 및 `disagall_auto_open` 정리, 수동 `openViewer()` 폴링 중단 확인; [`boundary-negative-qa.log`](./evidence/boundary-negative-qa.log)) |

---

## 🚨 3. 결함 리포트 (Defect Logs)

### [DEFECT-01] 실 서비스 DC 게시판에서 위/아래 방향키 이동 실패 (현재 글 행 필터링 탈락)
- **현재 상태**: 🟢 RESOLVED — `isCurrentPost` 선행 판별(`crt`/`crt_icon`/`currentPostNo`) 적용 및 `tests/post_navigation.test.js` 회귀 테스트 `PASS`.

### [DEFECT-02] `showNoPhotoNotice()` `keydown` 리스너 영구 누수 및 입력창/`Cmd+W` 단축키 가로채기
- **현재 상태**: 🟢 RESOLVED — `state.noPhotoNoticeTimer`·`dismissNoPhotoNotice()` 멱등 정리 및 입력창·수정자 키·`repeat`·외부 모달·한글 IME 가드 적용 (`tests/post_navigation.test.js` Test 8 `PASS`).

### [DEFECT-03] `post_navigator.js` 하단 경계 `'bottom'` 도달 불가, 공지/AD `innerHTML` 우회 및 `javascript:` 통과
- **현재 상태**: 🟢 RESOLVED — 하단 경계 `'bottom'` 교정, `isExcludedPostElement()` 선행 필터링 및 `isSafeNavigationHref()` 이중 차단 적용 (`tests/post_navigation.test.js` Test 9 `PASS`).

### [DEFECT-04] `navigatePost()` 미취소 `setTimeout` 및 `startAutoOpenPolling()` 고아 `setInterval` 충돌
- **현재 상태**: 🟢 RESOLVED — `state.postNavTimer`·자동 폴링 타이머·세대 토큰 및 `cancelPendingPostNavigation()`·`pagehide` 수명주기 정리 적용 (`tests/post_navigation.test.js` Test 10 `PASS`).

### [DEFECT-05] `post_navigator.js` 크로스 오리진 Open Redirect 허용, 모바일 숫자형 갤러리 ID 오추출 및 `SVGAnimatedString.baseVal` 소실
- **심각도 & 유형**: 🟠 P1 High | `Security (Open Redirect) / Parser Edge Case`
- **발생 위치**: [`src/parser/post_navigator.js#L13-L15`](../../../src/parser/post_navigator.js#L13-L15), [`#L25-L60`](../../../src/parser/post_navigator.js#L25-L60), [`#L98-L106`](../../../src/parser/post_navigator.js#L98-L106), [`#L139-L142`](../../../src/parser/post_navigator.js#L139-L142)
- **실증 여부**: `✅ Empirical Probe Reproduced`
- **원인 및 메커니즘**:
  - ① `isSafeNavigationHref()`가 스킴(`http`/`https`/`file`)만 검사해 `https://evil.com/phish`, `//evil.com/phish`, `\\evil.com/phish`를 모두 통과(`dc_sample.html` 광고 행 `link.coupang.com` 혼재·모바일 `.gall_num` 미검증 → Open Redirect).
  - ② `extractPostNo()` `#L31` `/\/(\d+)(?:\/|\?|$)/`가 첫 번째 숫자 세그먼트를 매칭해 `https://m.dcinside.com/board/2024/1968506`에서 게시글 번호 대신 갤러리 ID `'2024'`를 추출 → `↑`/`↓` 탐색 완전 고장.
  - ③ `getClassNameString()` `#L14`가 `el.className.baseVal`을 무시해 `<svg class="icon_img icon_txt">`가 `hasPhotoAttachment() === true`로 오탐됨.
- **최소 수정 설계**:
  - `isSafeNavigationHref()`에 `new URL(rawHref, baseOrigin)` 기반 동일 출처/`*.dcinside.com` 호스트 검증 및 `//`·`\\` 차단 추가; `extractPostNo()` 경로 정규식을 말단 `/\/(\d+)\/?$/`로 교정; `getClassNameString()`에 `el?.className?.baseVal` 추출 추가.
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`post_navigator.js`](../../../src/parser/post_navigator.js#L13-L250), [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L1837-L2015), [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L790-L809)
  - **원인 및 조치**: `getClassNameString()`에 `el?.className?.baseVal` 지원을 추가해 `<svg class="icon_img icon_txt">` 오탐을 해소하고, `extractPostNo()` 경로 매칭을 말단 `/\/(\d+)\/?$/`(`catch` 폴백 `/\/(\d+)(?:\/?(?:[?#].*)?)$/`)로 교정해 모바일 숫자형 갤러리 ID 오추출을 방지함. 또한 `isSafeNavigationHref(rawHref, baseUrl)`에 프로토콜 상대(`//`)·백슬래시(`\\`, `/\`) 차단 및 `resolveNavigationBaseUrl()` 기반 동일 출처·`*.dcinside.com`·조건부 `file:` 검증을 적용하고 `isSafePostLink`/`getAdjacentPostUrl`/`buildFoundPostResult`에 `currentUrl` 기준 `baseUrl` 전달을 연결함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/parser/post_navigator.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, Test 12 및 E2E 11/11)

### [DEFECT-06] `DOMContentLoaded` `Event` 객체가 `checkAutoOpen(callbacks)`에 주입되어 150ms 무한 `TypeError` 루프 발생
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 유형**: 🔴 P0 Critical | `Crash / Infinite Loop`
- **발생 위치**: [`src/controller/viewer_controller.js :: initViewerBase`](../../../src/controller/viewer_controller.js#L266-L270), [`src/controller/post_nav_controller.js :: checkAutoOpen, startAutoOpenPolling`](../../../src/controller/post_nav_controller.js#L108-L134)
- **실증 증적**: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log) (`✅ Empirical Probe Reproduced` — `TypeError: callbacks.onPreloadAndCollect is not a function` 무한 루프)
- **해결 내역**:
  - **수정 파일**: [`viewer_controller.js`](../../../src/controller/viewer_controller.js#L266-L270), [`post_nav_controller.js`](../../../src/controller/post_nav_controller.js#L108-L134), [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L1893-L2154), [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L611-L630)
  - **원인 및 조치**: `initViewerBase()`의 `DOMContentLoaded` 리스너를 `() => checkAutoOpen()`으로 래핑해 `Event` 인자 주입을 차단하고, `post_nav_controller.js`에 `resolveAutoOpenCallbacks(callbacks)`를 추가해 유효한 커스텀 콜백(`onPreloadAndCollect` 또는 `onOpenViewer` 함수)이 없는 객체/비객체 인자가 들어와도 `postNavCallbacks`로 폴백하도록 `checkAutoOpen()`과 `startAutoOpenPolling()` 양쪽에서 정규화함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/viewer_controller.js src/controller/post_nav_controller.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, Test 13 및 `TC-HP-02` `readyState==='loading'` 서브케이스)

### [DEFECT-07] `hasPhotoAttachment()`가 개념글 텍스트·동영상·투표 아이콘을 사진글로 오분류
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **심각도 & 유형**: 🟠 P1 High | `Data Loss / Parser Misclassification`
- **발생 위치**: [`src/parser/post_navigator.js :: NON_PHOTO_ICON_TOKENS, hasPhotoAttachment`](../../../src/parser/post_navigator.js#L10) ([`#L183-L195`](../../../src/parser/post_navigator.js#L183-L195))
- **실증 증적**: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log) (`✅ Empirical Probe Reproduced` — `icon_recomtxt`/`icon_movie`/`icon_recomovie`/`icon_vote` 모두 `true` 반환)
- **해결 내역**:
  - **수정 파일**: [`post_navigator.js`](../../../src/parser/post_navigator.js#L10) ([`#L191-L195`](../../../src/parser/post_navigator.js#L191-L195)), [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L2156-L2258), [`post_navigation_e2e.test.js`](../../../tests/post_navigation_e2e.test.js#L661-L680)
  - **원인 및 조치**: `NON_PHOTO_ICON_TOKENS`에 `'recomtxt'`, `'movie'`, `'recomovie'`, `'vote'`, `'voice'`를 추가하고 `hasPhotoAttachment()`의 `.icon_img` 클래스 비교 시 `getClassNameString(anyImgIcon).toLowerCase()`를 적용해 대소문자 및 비사진 아이콘 오분류를 해소함. 단독 `icon_img` 및 `<svg class="icon_img">`의 `true` 하위 호환 계약(Test 6·Test 12)은 그대로 보존함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/parser/post_navigator.js tests/post_navigation.test.js tests/post_navigation_e2e.test.js` (`PASS` — 7개 스위트 전체, Test 14 및 `TC-HP-03`)

---

## 🧐 4. 코드 품질 감사 리포트 (Audit & Refactoring Logs)

### [REFACTOR-01] `getAdjacentPostUrl` SRP 위반 및 100라인 단일 거대 함수 분해
- **현재 상태**: 🟢 RESOLVED — `isDesktopPostRowValid`, `isMobilePostItemValid`, `getValidPostRows`, `findCurrentPostRowIndex`, `getAdjacentPostUrl` 5개 함수로 분해 완료 (`PASS`).

### [REFACTOR-02] 본문 컨테이너 셀렉터 3중 중복 및 `isPostBodyImage` 내 런타임 배열 할당/조인 오버헤드
- **현재 상태**: 🟢 RESOLVED — `POST_BODY_CONTAINER_SELECTORS`, `EXCLUDED_CONTAINER_SELECTORS` 불변 상수 SSOT 통일 완료.

### [REFACTOR-03] `collectPostImages` 내 중복 순회 로직 및 전역 상태 직접 변이 부수효과
- **현재 상태**: 🟢 RESOLVED — `extractImagesFromElements` 및 순수 함수 `extractPostImages` 분리 완료.

### [REFACTOR-04] 단위 테스트 내 외부 임시 파일 하드코딩 의존성 (`EPERM` 중단 오류)
- **현재 상태**: 🟢 RESOLVED — 프로젝트 내 로컬 픽스처 경로 및 안전 가드 적용 (`PASS`).

### [REFACTOR-05] `getAdjacentPostUrl`의 반환 타입 다형성(Discriminated Result 계약 불일치)
- **현재 상태**: 🟢 RESOLVED — Option A 하위 호환 `AdjacentPostResult`(`found`/`boundary`/`unavailable`) 계약 통일 및 `ADR-005`·`Test 11` 회귀 검증 완료 (`PASS`).

### [REFACTOR-06] `window.onmessage` 출처(Origin) 및 신뢰성 검증 부재 (보안 위생)
- **현재 상태**: 🟢 RESOLVED — 동일 출처(`window.location.origin`) 및 로컬 테스트 페이지 허용 가드 적용 완료.

### [REFACTOR-07] 전역 `mousemove` / `mouseup` 상시 바인딩에 따른 이벤트 위생 결함
- **현재 상태**: 🟢 RESOLVED — `mousedown` 시 동적 바인딩 및 `mouseup`/`resetZoom()` 시 해제 패턴 적용 완료.

### [REFACTOR-08] `handleKeyDown`의 조건문 사다리 및 액션 매핑 분리
- **현재 상태**: 🟢 RESOLVED — `KEY_ACTIONS` 딕셔너리 매핑 분리 완료.

### [REFACTOR-09] 세션/스토리지 키 및 타이머 매직 넘버 상수화 부재
- **현재 상태**: 🟢 RESOLVED — `CONFIG` 불변 설정 객체로 단일화 완료.

### [REFACTOR-10] `window.onresize` 쓰로틀링 부재로 인한 레이아웃 스래싱(Layout Thrashing)
- **현재 상태**: 🟢 RESOLVED — `requestAnimationFrame` 1프레임 쓰로틀링 적용 완료.

### [REFACTOR-11] 뷰어 On/Off 시 `document.body` 원본 오버플로우 스타일 복원 누락
- **현재 상태**: 🟢 RESOLVED — `previousBodyOverflow` 백업 및 복원 구현 완료.

### [REFACTOR-12] `applyFittingAndPadding` 내 헤더/푸터 높이 하드코딩 매직 넘버
- **현재 상태**: 🟢 RESOLVED — `offsetHeight` 동적 조회 및 폴백, `naturalWidth`/`Height` 방어 추가 완료.

### [REFACTOR-13] `createOverlay()` 내 단일 거대 함수(120줄) SRP 분해
- **현재 상태**: 🟢 RESOLVED — `buildOverlayHtml`, `cacheOverlayElements`, `bindOverlayButtons` 등으로 책임 분리 완료.

### [REFACTOR-14] `tests/post_navigation.test.js` Tests 1–7 로컬 복제 모의 함수 제거 및 실모듈 검증 전환
- **현재 상태**: 🟢 RESOLVED — `createPostNavMockDom()`/`parseHtmlRowsToMockDom()` 도입 및 실모듈 `post_navigator.js` 기반 Tests 1–7 재작성, Test 4 `AssertionError` 비삼킴 적용 (`post_navigation.test.js` 11/11 PASS).

### [REFACTOR-15] `post_navigator.js`·`showNoPhotoNotice()`·`startAutoOpenPolling()` 복잡도/방어 코드 개선 및 탐색 컨트롤러 분리
- **현재 상태**: 🟢 RESOLVED — `post_navigator.js` 방어·평탄화, `dom_guards.js`·`no_photo_notice.js`·`post_nav_controller.js` 단방향 분리 및 re-export 호환 유지 (`post_navigation.test.js` 11/11·`post_navigation_e2e` 11/11 PASS).

### [REFACTOR-16] `showNoPhotoNotice()` 39줄 함수 분할, `post_navigator.js` 비문자열·3-depth 보강 및 `spec.md` 동기화
- **심각도**: 🟡 Should Fix (권장 조치)
- **위치**: [`src/ui/no_photo_notice.js#L98-L146`](../../../src/ui/no_photo_notice.js#L98-L146), [`src/parser/post_navigator.js#L57-L71`](../../../src/parser/post_navigator.js#L57-L71), [`#L206-L220`](../../../src/parser/post_navigator.js#L206-L220), [`./spec.md#L14`](./spec.md#L14), [`#L38-L42`](./spec.md#L38-L42)
- **위반 규칙**: 함수 길이(30줄 초과)·중첩 깊이(3-depth) / 방어 코드 / 위키-코드 정합성
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`no_photo_notice.js`](../../../src/ui/no_photo_notice.js#L98-L146), [`post_navigator.js`](../../../src/parser/post_navigator.js#L57-L71), [`spec.md`](./spec.md#L14)
  - **원인 및 조치**: `showNoPhotoNotice()`(39줄)를 `canMountNoPhotoNotice()`(8줄)·`mountNoPhotoNoticeElement()`(8줄)·`createNoticeDismissHandler()`(14줄)·`showNoPhotoNotice()`(15줄)로 분할하고 `activeNoticeCleanup`/`isDismissed` 멱등 정리·버튼/키보드 이벤트·8초 타이머 수명주기를 100% 동일하게 유지함. `post_navigator.js` `extractPostNo()`의 `typeof url !== 'string'` 선행 가드를 확인하고 `findTargetPostIndex()`에 `if (!preferPhotos)` Early Return을 적용해 2-depth로 평탄화했으며, `spec.md`에 `'invalid_direction'` 에러 코드 및 `§3` `post_nav_controller.js` (`viewer_controller.js` re-export) 분리 경로를 반영함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/ui/no_photo_notice.js src/parser/post_navigator.js` (`PASS` — 7개 스위트 전체, `post_navigation.test.js` 12/12, `post_navigation_e2e.test.js` 11/11)

### [REFACTOR-17] `tests/post_navigation.test.js` 내 Mock DOM·HTML 파서 헬퍼 4중 중복 통합
- **심각도**: 🟡 Should Fix (권장 조치)
- **위치**: [`tests/post_navigation.test.js#L8-L170`](../../../tests/post_navigation.test.js#L8-L170), [`#L741-L1004`](../../../tests/post_navigation.test.js#L741-L1004), [`#L1006-L1499`](../../../tests/post_navigation.test.js#L1006-L1499), [`#L1501-L1698`](../../../tests/post_navigation.test.js#L1501-L1698)
- **위반 규칙**: 중복 로직 (테스트 파일 2,042줄 비대화)
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`post_navigation.test.js`](../../../tests/post_navigation.test.js#L8-L170)
  - **원인 및 조치**: 상단 공용 팩토리 `createPostNavMockDom({ defaultSubjectText, defaultHasPicIcon })`의 `makeClassList()`(문자열·배열 및 `toggle()` 통합), `makeDesktopRow()`(`isCurrent` 지원), `createRoot()`(`getElementById` 포함)를 확장하고, `runDefect03Tests`·`runDefect04Tests`·`runRefactor05Tests`에 중복 구현되어 있던 로컬 `makeClassList`/`makeDesktopRow`/`makeBoardRow`/`makeRow`/`makeMobileItem` 및 `dc_sample.html` 인라인 정규식 파서를 상단 공용 팩토리·`parseHtmlRowsToMockDom()` 호출로 통합함(2,042줄 → 1,905줄, Test 1~12 단언 100% 보존).
  - **회귀 테스트 결과**: `npm test && node --check tests/post_navigation.test.js` (`PASS` — 7개 스위트 전체, `post_navigation.test.js` 12/12, `post_navigation_e2e.test.js` 11/11)
