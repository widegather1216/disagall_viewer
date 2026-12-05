> 🧭 [Master Hub](../../README.md) / [viewer-immersion](./README.md) / **QA** · [Arch](./architecture.md) · [Spec](./spec.md) · [ADR](./decisions.md)

# 🧪 [viewer-immersion] Verification & Ticket Logs

- **검증 상태**: `🟢 Sign-Off` (`0건 OPEN DEFECT` · `0건 OPEN REFACTOR` — `DEFECT-07`~`09` 전 티켓 해결 완료)
- **인수 조건 통과율**: `21 / 21 Scenarios PASS (100.0%)`
- **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건`

---

## ✅ 1. 인수 조건 (Acceptance Criteria - Given/When/Then)

- **AC-01 (유휴 자동 숨김 및 복원)**:
  - **Given** 뷰어가 활성화되어 있고 `state.autoHideUi`가 `true`일 때,
  - **When** 2.5초(`CONFIG.UI_IDLE_TIMEOUT`) 동안 마우스 이동 및 키 입력이 없으면,
  - **Then** 오버레이에 `.disagall-idle`이 적용되어 헤더, 푸터, 내비게이션 버튼이 숨겨지고 커서가 감춰지며, 마우스 이동 시 즉시 복귀한다.
- **AC-02 (수동 UI 토글 단축키 `H`)**:
  - **Given** 뷰어가 활성화되어 있을 때,
  - **When** 사용자가 키보드 `H` 또는 `h`를 누르면,
  - **Then** 타이머 대기 시간과 무관하게 즉시 UI 표시 여부가 토글(`showUi` / `hideUi`)된다.
- **AC-03 (브라우저 전체화면 단축키 `F`)**:
  - **Given** 뷰어가 활성화되어 있을 때,
  - **When** 사용자가 키보드 `F` 또는 `f`를 누르면,
  - **Then** 브라우저 전체화면 API(`requestFullscreen` / `exitFullscreen`)가 호출되어 화면이 전체화면으로 전환/해제된다.
- **AC-04 (설정창 토글 및 스토리지 연동)**:
  - **Given** 사용자가 확장 프로그램 팝업(`popup.html`)을 열었을 때,
  - **When** `몰입 모드 (UI 자동 숨김)` 토글 스위치를 변경하면,
  - **Then** `chrome.storage.sync`에 `autoHideUi` 값이 즉시 저장되고 뷰어 동작에 반영된다.
- **AC-05 (UI 숨김 시 사진 영역 확장 및 줌 보호)**:
  - **Given** 뷰어가 활성화되고 이미지(`1.0x`)가 로드된 상태에서,
  - **When** 자동 유휴(`.disagall-idle`) 또는 수동(`H`, `.disagall-ui-hidden`)으로 UI가 숨겨지면,
  - **Then** 헤더·푸터 높이를 제외한 여백(`state.currentPadding`)만 유지한 채 이미지 `maxWidth`/`maxHeight`와 `.disagall-stage` 상하 패딩이 확장·중앙 정렬되고, UI 복원 시 원상 복구된다. 단, `state.zoom.scale > 1.001` 확대 중에는 크기를 고정했다가 `1.0x` 복귀 시 즉시 동기화한다.
- **AC-06 (전체화면 모드 버튼·임시 여백 0px·슬라이더 해제·자동 전체화면 및 폴백)**:
  - **Given** 뷰어가 활성화되어 있거나 팝업에서 `뷰어 열 때 자동 전체화면`(`autoFullscreen`)이 켜져 있을 때,
  - **When** 헤더 `#disagall-btn-fullscreen` 클릭·`F` 키로 전체화면에 진입하거나 `autoFullscreen === true` 상태로 뷰어를 열고, 전체화면 도중 `#disagall-slider`를 조작하거나 조작 없이 해제하면,
  - **Then** 진입 시 `state.isFullscreenPaddingZero = true`로 임시 `0px`(슬라이더 UI `0px` 동기화) + UI 즉시 숨김을 적용하며, 슬라이더 조작 시 즉시 오버라이드를 해제해 조절한 여백으로 리피팅·저장(`defaultPadding`)하고, 조작 없이 해제 시 원래 `state.currentPadding`과 UI로 복원한다.
- **AC-07 (UI 숨김 시 사진 넘김 버튼 유지, 이중 토글 및 마우스 비복귀)**:
  - **Given** `state.keepNavButtonsOnHide`(기본값 `true`, `.disagall-keep-nav-on-hide`)가 활성화되어 있을 때,
  - **When** 2.5초 유휴(`.disagall-idle`) 또는 전체화면 진입(`.disagall-ui-hidden`, `.disagall-ui-hidden-manual` 미포함)으로 헤더·푸터가 숨겨지고 사용자가 마우스로 좌우 사진 넘김 버튼(`.disagall-nav-btn`)을 가리키거나 클릭하거나, `H` 수동 숨김·팝업 `#keep-nav-on-hide-toggle`·헤더 `#disagall-btn-keep-nav`를 조작하면,
  - **Then** 다중 사진에서는 `.disagall-nav-btn:not(.disabled)`가 `opacity: 0.35; pointer-events: auto; cursor: pointer !important;`로 유지(호버 시 `opacity: 1`)되고 버튼 위 `mousemove`·클릭이 숨겨진 헤더·푸터를 깨우지 않으며, 수동 `H`(`.disagall-ui-hidden-manual`)·단일 사진(`.disabled`)·토글 `OFF` 시에는 버튼까지 완전 숨김(`opacity: 0; pointer-events: none; cursor: none !important;`)되고 팝업/헤더/스토리지가 양방향 동기화된다.

---

## 📋 2. 테스트 시나리오 매트릭스 (Test Scenario Matrix)

| ID | 구분 | 시나리오 요약 | 관련 AC | 검증 결과 (`⏳` / `PASS` / `FAIL`) | 비고 (티켓 링크) |
| :--- | :---: | :--- | :--- :---: | :---: | :--- |
| `TC-HP-01` | Happy | 마우스 2.5초 미조작 시 UI 및 커서 자동 페이드아웃 후 마우스 이동 시 즉시 복원 | `AC-01` | `✅ PASS` | Chrome 157 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`2500ms` 후 `.disagall-idle`, `opacity:0`/`cursor:none`, `mousemove` 즉시 복귀; [`tc-hp-01-active-visible.png`](./evidence/tc-hp-01-active-visible.png), [`tc-hp-01-idle-hidden.png`](./evidence/tc-hp-01-idle-hidden.png), [`happy-path-qa.log`](./evidence/happy-path-qa.log)) |
| `TC-HP-02` | Happy | 단축키 `H`를 누를 때마다 UI 즉시 숨김/표시 토글 | `AC-02` | `PASS (Fixed in DEFECT-02)` | [`DEFECT-02`](#defect-02-pointer-events-none-%EC%A0%84%ED%99%98-%EC%8B%9C-disagall-header-mouseleave%EA%B0%80-ui-%EC%88%A8%EA%B9%80%EC%9D%84-%EC%A6%89%EC%8B%9C-%EC%B7%A8%EC%86%8C) (헤더 위 `H` 입력·합성 `mouseleave` 방어 확인; [`tc-hp-02-manual-hidden.png`](./evidence/tc-hp-02-manual-hidden.png)) |
| `TC-HP-03` | Happy | 단축키 `F`를 눌러 브라우저 전체화면 전환 및 해제 | `AC-03` | `PASS (Fixed in DEFECT-09)` | [`DEFECT-09`](#defect-09-fullscreen_controllerjs-%EB%B9%84%EB%8F%99%EA%B8%B0safari-%EB%B9%84-promise-%EC%A0%84%EC%B2%B4%ED%99%94%EB%A9%B4-%EC%83%81%ED%83%9C-%EB%A0%88%EC%9D%B4%EC%8A%A4-%EB%B0%8F-fesc-%EB%8D%B0%EB%93%9C%EB%9D%BD) (Safari `webkitRequestFullscreen`/`webkitExitFullscreen` 레이스·데드락 해소: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log)) |
| `TC-HP-04` | Happy | 팝업 토글 변경 시 스토리지 저장 및 `autoHideUi === false` 시 자동 숨김 방지 | `AC-04` | `PASS (Fixed in DEFECT-08)` | [`DEFECT-08`](#defect-08-popupjs-savercommit-%EC%A6%89%EC%8B%9C-%EA%B0%80%EB%93%9C-%ED%95%B4%EC%A0%9C%EC%97%90%EC%BD%94-%EB%88%84%EB%9D%BD-%EA%B0%92-%EC%86%90%EC%8B%A4-%EB%B0%8F-mv3-storageset-%EB%AF%B8%EC%B2%98%EB%A6%AC-rejection) ([`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log); 이전 QA 증적: [`tc-hp-04-popup-toggle.png`](./evidence/tc-hp-04-popup-toggle.png)) |
| `TC-BD-01` | Boundary | 패딩 슬라이더 드래그 중이거나 헤더 호버 중 2.5초 경과 시 숨김 유예 | `AC-01` | `PASS (Fixed in DEFECT-07)` | [`DEFECT-07`](#defect-07-storage_syncjs-%EC%8B%A4%ED%8C%A8-%EB%A1%A4%EB%B0%B1-%ED%9B%84-paddingwriteseq-%EC%9E%94%EB%A5%98%EB%A1%9C-%ED%99%95%EC%A0%95-onchanged-%ED%8F%90%EA%B8%B0-%EB%B0%8F-%EC%98%81%EA%B5%AC-%EB%B6%88%EC%9D%BC%EC%B9%98) ([`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log); 이전 QA 증적: [`tc-bd-01-slider-deferred.png`](./evidence/tc-bd-01-slider-deferred.png)) |
| `TC-BD-02` | Boundary | 사진 확대(Zoom > 1.0) 후 드래그 팬(Pan) 조작 중 마우스 커서 정상 유지 | `AC-01` | `✅ PASS` | Chrome CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (200% 팬 드래그 중 2.7s 숨김 유예 및 `.disagall-ui-hidden` 상태 `:not([style*="grabbing"])` `grabbing` 커서 보존 확인; [`tc-bd-02-zoom-pan-dragging.png`](./evidence/tc-bd-02-zoom-pan-dragging.png)) |
| `TC-NG-01` | Negative | 뷰어 비활성(`!active`) 상태에서 마우스 이동 또는 H/F 키 입력 시 오동작 방지 | `AC-02` | `✅ PASS` | Chrome CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`!active` `mousemove`/H/F 무시, `INPUT`/`TEXTAREA`/`contentEditable`/조합키/외부 `dialog[open]` 차단 확인; [`boundary-negative-qa.log`](./evidence/boundary-negative-qa.log)) |
| `TC-NG-02` | Negative | 뷰어 닫기(`closeViewer`) 시 타이머 미해제로 인한 백그라운드 콜백 발생 방지 | `AC-01` | `PASS (Fixed in DEFECT-01)` | [`DEFECT-01`](#defect-01-requestfullscreen--exitfullscreen-promise-vs-closevieweropenviewer-%EB%A0%88%EC%9D%B4%EC%8A%A4) (`closeViewer`/`openViewer` 세대 토큰 격리 및 고아 OS 전체화면 즉시 해제) |
| `TC-HP-05` | Happy | UI 자동/수동 숨김 시 헤더·푸터 높이를 회수해 이미지 크기·스테이지 패딩 확장 및 복원 시 축소 | `AC-05` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 20) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`662px`→`752px` 확장, `paddingTop/Bottom: 0px`, `←`/`→` 숨김 연속 탐색 확장 및 복원 검증) |
| `TC-BD-03` | Boundary | 사용자 여백 `0px` 설정 시 UI 표시 중 겹침 방지 및 숨김 시 풀블리드(`window.innerHeight`) 확장 | `AC-05` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 20) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`padding=0` 표시 `710px` / `stage.paddingTop=52px`·`Bottom=38px` 비겹침, 숨김 `800px` 풀블리드 검증) |
| `TC-BD-04` | Boundary | `scale > 1.0` 확대 중 UI 숨김/복원 시 이미지 크기 고정 및 `1.0x` 복귀 시 즉시 리피팅 동기화 | `AC-05` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 21) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`2.0x` 확대 중 `H`/유휴 숨김 시 `662px` 고정, `resetZoom`/휠·더블클릭 `1.0x` 복귀 시 `752px` 즉시 동기화 검증) |
| `TC-HP-06` | Happy | 헤더 전체화면 버튼(`#disagall-btn-fullscreen`)·`F` 전환 및 `fullscreenchange` 해제 시 여백 `0px`↔원래 여백/UI 동기화 | `AC-06` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-safari-webkit-%EB%B9%84-promise-fullscreen-api-%EB%B0%8F-exitfullscreen-%EC%8B%A4%ED%8C%A8-%EC%8B%9C-%EC%A0%84%EC%B2%B4%ED%99%94%EB%A9%B40px-%EC%97%AC%EB%B0%B1-%EC%98%81%EA%B5%AC-%EA%B3%A0%EC%B0%A9-%EB%B0%8F-%ED%8F%B4%EB%B0%B1-%ED%83%88%EC%B6%9C-%EB%B6%88%EA%B0%80) (`webkitExitFullscreen`·`exitFullscreen` 실패+ESC 및 `webkitRequestFullscreen`·`webkitfullscreenerror`·300ms 타임아웃 복원/탈출 검증) |
| `TC-BD-05` | Boundary | 팝업 `autoFullscreen` 토글 연동 및 `openViewer` 시 OS 전체화면 진입(허용 시) · `0px`+UI숨김 폴백(거부 시) | `AC-06` | `PASS (Fixed in DEFECT-09)` | [`DEFECT-09`](#defect-09-fullscreen_controllerjs-%EB%B9%84%EB%8F%99%EA%B8%B0safari-%EB%B9%84-promise-%EC%A0%84%EC%B2%B4%ED%99%94%EB%A9%B4-%EC%83%81%ED%83%9C-%EB%A0%88%EC%9D%B4%EC%8A%A4-%EB%B0%8F-fesc-%EB%8D%B0%EB%93%9C%EB%9D%BD) (`autoFullscreen=false` 인플라이트 고착 해소: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log)) |
| `TC-NG-03` | Negative | 전체화면 진입·해제 반복 및 `closeViewer` 호출 시 사용자 저장 여백(`state.currentPadding`) 훼손 방지 | `AC-06` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 24~25) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`defaultPadding=44` 보존 및 해제 후 `622px` 복원·`closeViewer` 정리 검증) |
| `TC-BD-06` | Boundary | 한글 IME(`key='ㄹ'`, `code='KeyF'`) 및 패딩 슬라이더(`type="range"`) 포커스 상태에서 `F` 전체화면 토글 검증 | `AC-06` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 26) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (한글 IME `KeyF`/`KeyH`·슬라이더 포커스 통과·텍스트 `input` 차단 유지·수동 `F` 폴백 토글 검증) |
| `TC-HP-07` | Happy | 전체화면 진입 시 슬라이더 `0px` 표시 동기화, 전체화면 도중 슬라이더 드래그 시 오버라이드 즉시 해제·리피팅·저장 및 재진입 시 `0px` 복귀 | `AC-06` | `✅ PASS` | [`immersion.test.js`](../../../tests/immersion.test.js) (Test 32) + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`0px` 표시→`40px` 드래그 `630px` 리피팅·`defaultPadding=40` 저장→유휴 `720px`→해제 유지→재진입 `0px` 초기화 검증) |
| `TC-HP-08` | Happy | `keepNavButtonsOnHide === true` 기본 상태에서 유휴(`.disagall-idle`)·전체화면(`F`) 시 헤더·푸터만 숨기고 `.disagall-nav-btn:not(.disabled)` 반투명(`0.35`)/호버(`1.0`)/`cursor: pointer` 유지 및 클릭 시 뷰어 닫힘·헤더 복귀 없이 사진 이동 | `AC-07` | `✅ PASS` | Chrome 158 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`>2500ms` 유휴·`F` 전체화면 중 헤더/푸터 `opacity:0`/`none`, 네비 `0.35`/호버 `1.0`(`64px`)/`cursor:pointer` 및 클릭 `1/3→2/3→3/3` 비복귀 확인; [`tc-hp-08-idle-keep-nav.png`](./evidence/tc-hp-08-idle-keep-nav.png), [`tc-hp-08-nav-hover.png`](./evidence/tc-hp-08-nav-hover.png), [`adr09-happy-path-qa.log`](./evidence/adr09-happy-path-qa.log)) |
| `TC-HP-09` | Happy | 팝업 `#keep-nav-on-hide-toggle` 및 뷰어 헤더 `#disagall-btn-keep-nav` 양방향 토글·`onChanged` 실시간 동기화·`GM_setValue`/`GM.setValue` 저장 및 `OFF` 시 완전 숨김 복귀 | `AC-07` | `✅ PASS` | Chrome 158 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) + [`immersion.test.js`](../../../tests/immersion.test.js) Test 38 (양방향 `onChanged` 동기화·1인자 `storage.sync.set`·토스트·OFF 시 `opacity:0`/`none`/`cursor:none`·`GM_setValue`/`GM.setValue` 확인; [`tc-hp-09-popup-keep-nav.png`](./evidence/tc-hp-09-popup-keep-nav.png), [`adr09-happy-path-qa.log`](./evidence/adr09-happy-path-qa.log)) |
| `TC-BD-07` | Boundary | 수동 `H` 키 숨김(`.disagall-ui-hidden-manual`) 시 `keepNavButtonsOnHide === true`여도 좌우 버튼까지 완전 숨김(전체화면 진입 → `H` 표시 → `H` 재숨김 2단계 전환 포함) | `AC-07` | `✅ PASS` | Chrome 158 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (수동 `H` `.disagall-ui-hidden-manual` 헤더/푸터/네비 `opacity:0`·`none`·`cursor:none`, `F` 전체화면/폴백 네비 `0.35` 유지 → `H` 1회 복원 → `H` 2회 완전 숨김 → `H` 3회 복원 확인; [`tc-bd-07-manual-h-full-hide.png`](./evidence/tc-bd-07-manual-h-full-hide.png), [`adr09-boundary-negative-qa.log`](./evidence/adr09-boundary-negative-qa.log)) |
| `TC-BD-08` | Boundary | 사진 1장 게시글(`.disagall-nav-btn.disabled`)에서 UI 숨김 시 버튼 완전 숨김(`opacity: 0`, `pointer-events: none`, `cursor: none`) 및 다중 사진 끝→처음 순환 유지 | `AC-07` | `✅ PASS` | Chrome 158 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (1장 `.disabled`·`1 / 1`·`>2500ms` 유휴 시 `opacity:0`·`none`·`cursor:none`, 3장 순환 `1/3→2/3→3/3→1/3→3/3` 확인; [`tc-bd-08-single-image-hidden.png`](./evidence/tc-bd-08-single-image-hidden.png), [`adr09-boundary-negative-qa.log`](./evidence/adr09-boundary-negative-qa.log)) |
| `TC-NG-04` | Negative | 네비 버튼 위 `mousemove`/연속 클릭 시 숨겨진 헤더·푸터 미복귀(사진/배경 이동 시에만 복귀) 및 느린 초기 `storage.sync.get`의 헤더 토글 덮어쓰기 차단 | `AC-07` | `✅ PASS` | Chrome 158 CDP + [`immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js) (`#disagall-next-btn`/자식 SVG `mouseMoved`·연속 클릭 `1/3→3/3` 유휴 유지, `#disagall-main-img` 이동 즉시 복귀, 실행 중 타이머 `mouseMoved` 반복 비리셋 만료, 지연 `get` 덮어쓰기 차단 및 콘솔 에러 `0건` 확인; [`adr09-boundary-negative-qa.log`](./evidence/adr09-boundary-negative-qa.log)) |

---

## 🚨 3. 결함 리포트 (Defect Logs - by `deep-bug-hunter`)

### [DEFECT-01] `requestFullscreen()` / `exitFullscreen()` Promise vs `closeViewer()`/`openViewer()` 레이스
- **현재 상태**: 🟢 RESOLVED — 물리적 in-flight 추적(`inFlightRequestSeq`/`inFlightExitSeq`/`asyncPendingRequestCount`)과 세션 세대 토큰(`fullscreenTransitionSeq`) 분리 및 고아 OS 전체화면 즉시 해제 적용 (`immersion.test.js` 27/27·`immersion_e2e` 15/15 PASS).

### [DEFECT-02] `pointer-events: none` 전환 시 `.disagall-header` `mouseleave`가 UI 숨김을 즉시 취소
- **현재 상태**: 🟢 RESOLVED — `bindHeaderHoverEvents()` `mouseleave`에서 `!isOverlayActive() || isAnyUiHiddenClass(overlayEl)` 조기 반환으로 합성 `mouseleave` 차단 (`immersion.test.js` 28/28·`immersion_e2e` 15/15 PASS).

### [DEFECT-03] `chrome.storage.sync` 설정 동기화 단절(`defaultPadding`) 및 비동기 초기화 레이스
- **현재 상태**: 🟢 RESOLVED — 3키 단일 스토리지 로드·`onChanged` 실시간 동기화·`ADR-07` 지연 `get`/에코 가드 통합 (`immersion.test.js` 29/29·`immersion_e2e` 15/15+TC-BD-05b PASS).

### [DEFECT-04] Safari WebKit 비-Promise Fullscreen API 및 `exitFullscreen()` 실패 시 전체화면·`0px` 여백 영구 고착 및 폴백 탈출 불가
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/state.js`](../../../src/state.js#L39), [`src/controller/fullscreen_controller.js`](../../../src/controller/fullscreen_controller.js#L91-L262), [`tests/immersion.test.js`](../../../tests/immersion.test.js#L2185-L2395)
  - **원인 및 조치**: `exitFullscreenSafely()`의 `hasObservedOsFullscreen` 선행 리셋을 제거하고 `!isOverlayFullscreenElement()` 확정 또는 지연 `webkitfullscreenchange`/`fullscreenchange`에서 복원하도록 수정; `startFullscreenRequest()`의 non-Thenable(`webkitRequestFullscreen()`) 즉시 성공 오인을 제거하고 `pendingEventRequest` + 300ms(`FULLSCREEN_EVENT_TIMEOUT_MS`) 타임아웃(`state.fullscreenFallbackTimer`, `closeViewer()`/`resetFullscreenState()` 정리)으로 `webkitfullscreenchange`/`webkitfullscreenerror`/무응답 폴백 및 재차 `F` 탈출을 정상화함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/fullscreen_controller.js src/state.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 33/33 Test 33 Case A~D, `immersion_e2e` 17/17 및 7개 스위트 전수 통과)

### [DEFECT-05] `popup.js` 드래그 중 지연 `onChanged`·초기 `storage.get` 덮어쓰기, 닫힘 시 디바운스 유실 및 `storage.set(..., undefined)` 시그니처 불일치
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`popup.js`](../../../popup.js#L26-L424), [`tests/immersion.test.js`](../../../tests/immersion.test.js#L2407-L2673)
  - **원인 및 조치**: ① `writeStoragePayload()`로 `typeof callback === 'function'`일 때만 2번째 인자를 전달하고 생략 시 `storage.set(payload)` 1인자로 호출하도록 수정. ② `createPopupSyncState()`(`isSliderDragging`, `pendingSliderValue`/`hasPendingSliderSave()`, 키별 `dirty`·`onChangedApplied`)를 도입해 `applyInitialSettings()`가 로컬 수정·선행 `onChanged`·드래그/대기 중인 키의 지연 `storage.get` 덮어쓰기를 건너뛰고, `bindPopupSlider()`(`pointerdown`/`mousedown`/`touchstart` ↔ `change`/`mouseup`/`touchend`/`touchcancel`/`pointerup`/`pointercancel` 및 `window` 해제/`blur`)가 드래그 상태를 추적하며 `handleStorageChange()`가 `isSliderBusy(syncState)` 중 `defaultPadding` `onChanged` 에코를 유예하도록 수정. ③ `bindPopupFlushLifecycle()`으로 `window` `pagehide` 및 `document` `visibilitychange`(`hidden`)에서 미저장 디바운스 패딩을 1회만 즉시 flush하도록 수정.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check popup.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 34/34 Test 34 Case 1~4, `immersion_e2e` 17/17 및 7개 스위트 전수 통과)

### [DEFECT-06] `storage_sync.js` 고아 자기-에코로 향후 팝업 변경 영구 묵살, `closeViewer()` 직후 에코 큐 파기 및 `touchcancel` 미바인딩 고착
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js#L68-L253), [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js#L200-L228), [`tests/immersion.test.js`](../../../tests/immersion.test.js#L2676-L2865)
  - **원인 및 조치**: (악마의 변호인 교차 검증 반영) ① `handleSyncPaddingChange()`에서 `isSliderInteracting() || isPaddingSavePending()` 조기 리턴 전에 `consumeSelfPaddingEcho(normalized)`를 선행 처리해 드래그 중 도착한 자기 에코가 `pendingSelfPaddingWrites`에 고아로 남지 않게 수정하고, `confirmedSyncPadding`·`hasExternalSyncWriteSinceSelfWrite`(`recordSelfPaddingWrite()` 시 리셋)·`shouldSkipDuplicateSelfPaddingRecord()`를 도입해 이미 확정/대기 중인 동일값 재기록 시 중복 에코 엔트리 적재를 방지(`storage.set` 호출 및 실패 롤백은 유지)함. ② `resetStorageSyncGuards()`에서 `pendingSelfPaddingWrites = []` 파기를 제거해 `closeViewer()` 직후 지연 도착하는 자기 에코 방어를 유지하고, 신규 세션 로드(`loadInitialSettings()`)에서만 초기화함. ③ `bindSliderInteractionEvents()`에 `sliderEl` `touchcancel` 및 `window` `touchend`/`touchcancel`/`blur` 해제 리스너를 추가하고 `boundSliderEls`/`boundSliderWin` 가드로 중복 바인딩을 차단함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/storage_sync.js src/controller/immersion_controller.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 35/35 Test 35 Case 1~3, `immersion_e2e` 17/17 및 7개 스위트 전수 통과)

### [DEFECT-07] `storage_sync.js` 실패 롤백 후 `paddingWriteSeq` 잔류로 확정 `onChanged` 폐기 및 영구 불일치
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/controller/storage_sync.js :: consumeSelfPaddingEcho`](../../../src/controller/storage_sync.js#L237-L244), [`tests/immersion.test.js :: Test 42`](../../../tests/immersion.test.js#L3981-L4071)
  - **원인 및 조치**: 후속 쓰기(`80`, `seq=2`) reject 후 `rollbackEntry()`가 큐에서 제거해도 `paddingWriteSeq`가 `2`로 남아 `consumeSelfPaddingEcho()`가 `matched.seq < paddingWriteSeq`로 확정된 선행 쓰기(`60`)의 `onChanged`까지 `superseded: true`로 폐기하던 문제를 `superseded: pendingSelfPaddingWrites.length > 0`으로 교정해 실제 미완료 후속 쓰기가 남아 있을 때만 이전 에코를 무시하도록 수정(`storage_sync.js` 297줄 `<= 300`줄 준수).
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/storage_sync.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 42/42 Test 42 Case 1~2 및 7개 스위트 전수 통과)

### [DEFECT-08] `popup.js` `saver.commit()` 즉시 가드 해제·에코 누락 값 손실 및 MV3 `storage.set()` 미처리 Rejection
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`popup.js :: createPopupSyncState, writeStoragePayload, savePadding, trackPendingPaddingWrite, createDebouncedPaddingSaver, consumeSelfPaddingEcho, applyPaddingStorageChange`](../../../popup.js#L25-L241), [`tests/immersion.test.js :: Test 43`](../../../tests/immersion.test.js#L4073-L4208)
  - **원인 및 조치**: `writeStoragePayload()`를 `try/catch`와 `typeof ret?.catch === 'function'` 기반 `onReject` 콜백으로 감싸 1인자 `storage.set(payload)` (`GOTCHA-03`) rejected Promise 미처리 Rejection 및 동기 예외를 차단함. 또한 `createPopupSyncState()`에 `pendingPaddingWrites`/`paddingWriteSeq` 자기 에코 큐(최대 8개)를 두고 `createDebouncedPaddingSaver` `commit()` 시 `trackPendingPaddingWrite()`를 기록·실패 시 엔트리 단위 롤백하며, `applyPaddingStorageChange()`에서 `isSliderBusy()` 검사 **이전에** `consumeSelfPaddingEcho()`로 자기 에코를 선소비해 드래그/연속 키보드 커밋(`25→26→27`) 후 지연 `onChanged` 롤백을 차단함(`popup.js` 296줄 `<= 300`줄 및 전 함수 `<= 23`줄 준수).
  - **회귀 테스트 결과**: `npm run build && npm test && node --check popup.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 43/43 Test 43 Case 1~3 및 7개 스위트 전수 통과)

### [DEFECT-09] `fullscreen_controller.js` 비동기·Safari 비-Promise 전체화면 상태 레이스 및 `F`/`ESC` 데드락
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/controller/fullscreen_controller.js :: syncFullscreenState, handleFullscreenError, handleRequestSuccess, handleRequestFailure, startFullscreenRequest, armFullscreenTimer, exitFullscreenSafely, handleAutoFullscreenDisabled`](../../../src/controller/fullscreen_controller.js#L98-L297), [`tests/immersion.test.js :: Test 44`](../../../tests/immersion.test.js#L4210-L4380)
  - **원인 및 조치**: ① `handleAutoFullscreenDisabled()`에서 `!isOverlayFullscreenElement()` 시 `osFullscreenWanted = false` 후 인플라이트(`inFlightRequestSeq !== 0 || pendingEventRequest !== null`)이면 `fullscreenTransitionSeq += 1`·`inFlightRequestSeq = 0`·`clearFullscreenFallbackTimer()`로 무효화하고 UI를 복원했으며, `handleRequestSuccess()`/`handleRequestFailure()`에 `!osFullscreenWanted` 가드를 추가함. ② `nonPromiseRequestPending` 플래그를 도입해 `startFullscreenRequest()` 비-Promise 분기에서 설정하고 `syncFullscreenState()` `isStaleOrExiting`에 포함해 `closeViewer()`/`resetFullscreenState()` 재오픈 또는 타임아웃 직후 지연 도착하는 `webkitfullscreenchange`를 `exitFullscreenSafely()`로 차단(정상 `pendingEventRequest`·에러 시 정산)함. ③ 공용 `armFullscreenTimer()`로 `exitFullscreenSafely()` 비-Promise 미확정 분기에 300ms 타임아웃(`finishFullscreenExit`)을 등록하고 `syncFullscreenState()` 정상 종료·`handleFullscreenError()`에서 정리해 `F`/`ESC` 데드락을 해소함(`fullscreen_controller.js` 297줄 `<= 300`줄 준수; 증적: [`deep-bug-hunt-2026-12-05.log`](./evidence/deep-bug-hunt-2026-12-05.log)).
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/controller/fullscreen_controller.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 44/44 Test 44 Case A~C 및 7개 스위트 전수 통과)

---

## 🧐 4. 코드 품질 감사 리포트 (Audit & Refactoring Logs - by `clean-code-auditor`)

### [REFACTOR-01] `keydown` 및 비종료 `click` 입력 시 유휴 타이머 리셋·복원 누락 (Spec Drift)
- **현재 상태**: 🟢 RESOLVED — 사용자 컨펌([`ADR-04`](./decisions.md))으로 마우스 이동(`mousemove`) 외 키보드·클릭 입력 시 숨김 상태 유지를 의도된 스펙으로 확정하고 `spec.md` 역갱신 완료.

### [REFACTOR-02] `viewer_controller.js` 단일 파일 630줄·함수 길이 초과 및 슬라이더 스토리지 쓰기 디바운스/빈 `catch` 정리
- **현재 상태**: 🟢 RESOLVED — 몰입 컨트롤러(`immersion_controller.js`) 분리, 슬라이더 250ms 디바운스/`change` 저장·`closeViewer()` flush, 빈 `catch` 3곳 주석 보강 완료 (`immersion_e2e` 8/8 PASS).

### [REFACTOR-03] `popup.js` `initPopup` 복잡도(58줄·4-depth 중첩), `onChanged` 타입 가드 누락 및 슬라이더 쓰기 디바운스 미적용
- **현재 상태**: 🟢 RESOLVED — `popup.js` 헬퍼 분할(≤27줄·≤2-depth), `onChanged` 타입/키 삭제 가드, 슬라이더 250ms 디바운스 적용 완료 (`immersion_e2e` 8/8 PASS).

### [REFACTOR-04] `immersion_controller.js`(775줄) 스토리지 동기화 분리, `popup.js` 유한 정수 클램핑 및 버전·방어 보강
- **현재 상태**: 🟢 RESOLVED — `storage_sync.js`(249줄)·`fullscreen_controller.js`(268줄) 분리, `CONFIG` 상수·`state.paddingSaveTimer` 승격, `popup.js` 유한 정수 클램핑 및 `popup.html` `v1.1.0` 정합화 완료 (`immersion.test.js` 31/31 PASS).

### [REFACTOR-05] `ADR-08` `onChanged` `isLockedZero` 분기 테스트 보강, 위키-코드 정합성(`spec`/`architecture`/`GM_setValue` Drift) 및 `popup.js` JSDoc 정리
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`tests/immersion.test.js#L2867-L2987`](../../../tests/immersion.test.js#L2867-L2987), [`popup.js#L108-L410`](../../../popup.js#L108-L410), [`./spec.md#L39-L56`](../../../docs/features/viewer-immersion/spec.md#L39-L56), [`./architecture.md#L28-L45`](../../../docs/features/viewer-immersion/architecture.md#L28-L45)
  - **원인 및 조치**: ① `tests/immersion.test.js` Test 36을 신설해 전체화면 중 외부 `onChanged({ defaultPadding })` 수신 시 분기 A(`isLockedZero === true`: `state.currentPadding` 갱신, 슬라이더 `0px` 잠금·임시 `0px` 피팅 유지, 해제 시 `48px` 복원)와 분기 B(`isLockedZero === false`: 슬라이더 `52px` 갱신 및 비확대 즉시 `applyFittingAndPadding()` 리피팅)를 모두 검증함. ② `popup.js` `loadSettings` JSDoc `@param`에 `onAutoFullscreenLoaded` 및 선택적 표기를 반영하고 `saveBooleanSetting`/`addEventListeners` JSDoc 보강 및 `initPopup` nullable 시그니처를 일치시킴. ③ 사용자 컨펌에 따라 `spec.md` Userscript 스토리지 계약을 현행 읽기 전용 동작(`GM_getValue`/`GM.getValue` 3키 읽기, `defaultPadding`만 `GM_setValue`/`GM.setValue` 저장)으로 역갱신하고 `§2`/`§3`에 `ADR-08`(`!isLockedZero`, `syncPaddingSliderUi()`)을 반영했으며, `architecture.md` 파일 트리에 `overlay_bindings.js`, `viewer_shortcuts.js`, `overlay_template.js`, `dom_guards.js` 분리 구조를 반영함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check popup.js tests/immersion.test.js` (`PASS` — `immersion.test.js` 36/36, `immersion_e2e` 17/17 및 7개 스위트 전수 통과)

### [REFACTOR-06] `popup.js` 499줄(300줄 초과)·함수 길이 초과 및 3-키 불리언 보일러플레이트 중복 정리
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`popup.js :: BOOLEAN_TOGGLE_SPECS, loadSettings, applyInitialSettings, bindPopupSlider, handleStorageChange, initPopup`](../../../popup.js#L84-L271)
  - **원인 및 조치**: ① `BOOLEAN_TOGGLE_SPECS` 매핑 테이블(`key`, `elementKey`, `domId`, `callbackName`, `saveFn`)을 도입하고 `applyLoadedSettings`·`createInitialToggleHandler`·`createPopupSyncState`와 결합해 `loadSettings`, `applyInitialSettings`, `handleStorageChange`, `initPopup`의 3-키 불리언 중복을 제거함. ② `bindPopupSlider`(63줄)를 `bindSliderDragTracking`·`createDebouncedPaddingSaver` 헬퍼로 분할하고 `handleStorageChange`(31줄·3-depth)를 `applyPaddingStorageChange` 분리로 평탄화함(`<= 27`줄/함수, `<= 2`-depth). ③ 중복 래퍼 `parsePaddingValue` 및 해당 CommonJS export를 제거하고 `normalizePaddingValue`를 직접 사용하도록 정리해 단일 미번들 `popup.js`를 499줄에서 **287줄**(`<= 300`줄)로 축소함(`GOTCHA-03` 1/2인자 `writeStoragePayload`, `DEFECT-05` 드래그 에코 유예·느린 초기 `get` 가드·`pagehide`/`visibilitychange` 1회 flush 불변식 유지).
  - **회귀 테스트 결과**: `wc -l popup.js && npm run build && node --check popup.js && npm test` (`PASS` — `popup.js` 287줄, Safari Resources 동기화, 7개 스위트 전수 통과)

### [REFACTOR-07] 컨트롤러·스토리지 방어 가드(줌 잠금·Safari 에러 복구·고속 토글 에코·리스너 멱등성) 보강
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`overlay_bindings.js :: applySliderPaddingInput`](../../../src/controller/overlay_bindings.js#L35-L45), [`viewer_controller.js :: bindResizeHandler`](../../../src/controller/viewer_controller.js#L219-L234), [`fullscreen_controller.js :: handleFullscreenError`](../../../src/controller/fullscreen_controller.js#L132-L144), [`storage_sync.js :: persistPaddingSetting, persistKeepNavSetting, resetInitialLoadState, loadInitialSettings, handleSyncKeepNavChange`](../../../src/controller/storage_sync.js#L86-L283), [`immersion_controller.js :: bindHeaderHoverEvents, bindImmersionEvents`](../../../src/controller/immersion_controller.js#L184-L289)
  - **원인 및 조치**: (악마의 변호인 반례 검증 반영) ① `applySliderPaddingInput()`이 `state.isFullscreenPaddingZero = false` 후 `applyPaddingSetting(nextPadding, { refit: true })`로 위임하고 `bindResizeHandler()` rAF 콜백에 `state.zoom.scale <= CONFIG.ZOOM_EPSILON` 가드를 추가해 확대 중 이미지 크기와 `#disagall-info-badge`를 보호함. ② `handleFullscreenError()`(300줄 준수)에 `inFlightExitSeq = 0` 초기화와 함께 `shouldExitVisual = (inFlightExitSeq !== 0 || hasObservedOsFullscreen) && state.isFullscreenMode` 캡처 후 `!isOverlayFullscreenElement()` 시 `exitFullscreenVisualState()` 복구를 추가해 OS 탈출 실패 후 영구 잠금·시각 상태 고착을 모두 방지함. ③ `storage_sync.js`(297줄 준수) `loadInitialSettings()`를 `resetInitialLoadState()` 분리로 25줄(`<= 30`줄) 축소 및 동기 `chrome.storage.sync.get`/`GM_getValue` `try/catch` 보강, `writeUserscriptValue` dead `onReject` 제거 및 `chrome.storage.sync.set` Thenable `.catch(rollbackEntry)` 연결, `keepNavButtonsOnHide`는 `Test 39`·2-값 불리언 고아 충돌을 피하기 위해 Promise-bounded MV3 in-flight 가드(`inFlightKeepNavWrites`, `latestKeepNavWriteValue`, `handleSyncKeepNavChange`)로 고속 토글 지연 에코를 차단함. ④ `immersion_controller.js`(289줄 준수)에 `boundOverlayEls`·`boundHeaderEls` `WeakSet`을 추가해 `mousemove`/`mouseenter`/`mouseleave` 중복 등록을 차단하되 `sliderEl` 재바인딩은 유지함.
  - **회귀 테스트 결과**: `npm run build && node --check src/controller/overlay_bindings.js src/controller/viewer_controller.js src/controller/fullscreen_controller.js src/controller/storage_sync.js src/controller/immersion_controller.js && npm test` (`PASS` — 7개 스위트 전수 통과, `Test 31` 컨트롤러 `<= 300`줄 및 `Test 39` 통과, 마이크로 프로브 3종 통과)

### [REFACTOR-08] 테스트 ID 충돌(`TC-BD-07` 중복), `immersion.test.js` 목 셋업 8중 중복 및 미검증 엣지 케이스 보강
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`tests/immersion_e2e.test.js :: TC-BD-06b, TC-HP-08, spec.md §5`](../../../tests/immersion_e2e.test.js#L1097-L1322), [`tests/immersion.test.js :: withMockPostImages, Test 41`](../../../tests/immersion.test.js#L602-L3971)
  - **원인 및 조치**: ① `tests/immersion_e2e.test.js` L1097 전체화면 전환 지터 억제 블록을 `TC-BD-06b`로 개명해 `ADR-09` 수동 `H` 2단계 전환 `TC-BD-07`과 ID를 유일 매핑하고, `TC-HP-08` `#disagall-next-btn` 클릭 `stopPropagation()` 스파이 및 `spec.md` §5 숨김(`.disagall-idle`)+확대(`200%`) 중 `#disagall-next-btn` 클릭 시 줌 리셋·확장 리피팅(`752px`, `paddingTop/Bottom=0px`)·헤더/푸터 숨김 유지 E2E 검증을 추가함. ② `tests/immersion.test.js` Test 25·27·29·30·33·35·36·39의 8중 중복 `makeBodyImg`/`writeDiv`/`global.Image` 셋업을 공용 `withMockPostImages()` 헬퍼로 통합하고 Test 39 미사용 `stageNode`를 제거함. ③ **Test 41**을 신설해 `popup.js` `<= 300`줄/`parsePaddingValue === undefined`, `overlay.js` `syncKeepNavUi()`(`overlayEl === null` 및 `keepNavBtnEl === null` `getElementById` 폴백), `spec.md` §5/`REFACTOR-07` 확대 중 슬라이더·`resize` rAF 잠금 및 `1.0x` 복귀 리피팅, `fullscreen_controller.js` `webkitExitFullscreen()`+`webkitfullscreenerror` 복구 및 폴백 `fullscreenerror` 방어, `storage_sync.js` 동기 `get`/`GM_getValue` throw 방어·`persistPaddingSetting()` 롤백·MV3 Promise 연타 토글 에코 억제, `immersion_controller.js` `bindImmersionEvents()` `overlay`/`header` 리스너 멱등성을 검증함.
  - **회귀 테스트 결과**: `node --check tests/immersion.test.js tests/immersion_e2e.test.js && npm test` (`PASS` — 7개 전체 스위트 통과, `immersion.test.js` 41/41)
