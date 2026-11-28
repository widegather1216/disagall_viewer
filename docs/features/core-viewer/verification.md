# 🧪 [core-viewer] Verification & Ticket Logs

- **검증 상태**: `🩹 Debugging` (`2건 OPEN DEFECT` · `🧐 1건 OPEN REFACTOR` — 2026-11-28 Deep Bug Hunter & Clean Code Auditor 합동 점검)
- **인수 조건 통과율**: `6 / 9 Scenarios PASS (66.7%)` (`TC-HP-03`, `TC-NG-01`, `TC-NG-02` `FAIL`)
- **미해결 티켓**: `🚨 DEFECT: 2건` | `🧐 REFACTOR: 1건`

---

## ✅ 1. 인수 조건 (Acceptance Criteria - Given/When/Then)

- **AC-01 (우클릭 컨텍스트 메뉴 및 뷰어 오픈)**:
  - **Given** 사용자가 디시인사이드 게시글 본문 사진 위에서 우클릭할 때,
  - **When** "📷 디시 사진 뷰어로 화면 맞춤 보기" 메뉴를 클릭하면,
  - **Then** 클릭한 사진이 기본 선택된 상태로 뷰어 오버레이가 열리고 배경 스크롤이 차단된다.
- **AC-02 (비율 맞춤 피팅 및 패딩 조절)**:
  - **Given** 뷰어가 활성화되어 이미지가 렌더링될 때,
  - **When** 원본 이미지의 가로/세로 비율과 현재 패딩 슬라이더 값을 대입하면,
  - **Then** 잘림 없이 가용 화면에 최대 크기로 맞춤 렌더링되며, 슬라이더 변경 시 실시간 반영 및 저장된다.
- **AC-03 (마우스 휠 줌 및 드래그 팬)**:
  - **Given** 사진이 뷰어에 표시되어 있을 때,
  - **When** 마우스 휠을 굴려 1.0x~5.0x로 확대하고 마우스 좌클릭으로 드래그하면,
  - **Then** RAF 기반으로 부드럽게 확대 및 이동되며 뱃지에 확대 퍼센트가 표시된다.
- **AC-04 (사진 넘기기 및 순환 탐색)**:
  - **Given** 게시글에 2장 이상의 사진이 있을 때,
  - **When** 좌우 화살표 버튼 또는 키보드 `←`/`→`(A/D)를 누르면,
  - **Then** 이전/다음 사진으로 순환 전환되며 상단 카운터가 업데이트된다.
- **AC-05 (뷰어 닫기 및 상태 복원)**:
  - **Given** 뷰어가 열려 있을 때,
  - **When** 닫기 버튼 클릭, 배경 빈 영역 클릭, 또는 `ESC` 키를 누르면,
  - **Then** 뷰어가 닫히고 `document.body.style.overflow`가 이전 값으로 완벽히 복원된다.

---

## 📋 2. 테스트 시나리오 매트릭스 (Test Scenario Matrix)

| ID | 구분 | 시나리오 요약 | 관련 AC | 검증 결과 (`⏳` / `PASS` / `FAIL`) | 비고 (티켓 링크) |
| :--- | :---: | :--- | :--- :---: | :---: | :--- |
| `TC-HP-01` | Happy | 우클릭 메뉴로 정확한 클릭 위치 사진 뷰어 즉시 활성화 | `AC-01` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-bindcontextmenutracker-%EC%A7%80%EC%97%B0-%EB%A1%9C%EB%94%A9-%EC%9D%B4%EB%AF%B8%EC%A7%80-url-%EC%A0%80%EC%9E%A5%EC%9C%BC%EB%A1%9C-%EC%9A%B0%ED%81%B4%EB%A6%AD-%EB%8C%80%EC%83%81-%EC%9D%B8%EB%8D%B1%EC%8A%A4-%EB%A7%A4%EC%B9%AD-%EC%8B%A4%ED%8C%A8) |
| `TC-HP-02` | Happy | 가로/세로 사진 화면 맞춤 렌더링 및 패딩 슬라이더 0~100px 실시간 반영 | `AC-02` | `PASS` | - |
| `TC-HP-03` | Happy | 마우스 휠 1.0x~5.0x 확대, 더블클릭 2.0x 토글, 드래그 팬 동작 | `AC-03` | `FAIL (DEFECT-06)` | [`DEFECT-06`](#defect-06-zoom_panjs-%EB%93%9C%EB%9E%98%EA%B7%B8-%EC%A4%91-%EC%97%B0%EC%86%8D-%ED%82%A4%EB%B3%B4%EB%93%9C-%EC%9D%B4%EB%8F%99-%EC%8B%9C-%EC%98%A4%EB%8B%AB%ED%9E%98-%EB%B0%8F-%EC%B0%BD-%EB%B0%96-%EB%A6%B4%EB%A6%AC%EC%8A%A4blur-%EC%8B%9C-isdragging-%EC%98%81%EA%B5%AC-%EA%B3%A0%EC%B0%A9) (`zoom_pan.js` 드래그 중 연속 키보드 이동 시 `pendingDragRelease` 소실·창 밖 릴리스/`blur` 시 `isDragging` 영구 고착) |
| `TC-HP-04` | Happy | 방향키 `←`/`→` 사진 이동 및 카운터 동기화 | `AC-04` | `PASS (Fixed in DEFECT-02)` | [`DEFECT-02`](#defect-02-showimage-%EB%B9%84%EB%8F%99%EA%B8%B0-tempimg-%EC%8A%A4%ED%85%8C%EC%9D%BC-%EC%BD%9C%EB%B0%B1-%EB%8D%AE%EC%96%B4%EC%93%B0%EA%B8%B0-%EB%B0%8F-onerror-%ED%8F%B4%EB%B0%B1-%ED%94%BC%ED%8C%85-%EB%88%84%EB%9D%BD) |
| `TC-HP-05` | Happy | `ESC` 및 배경 클릭 시 뷰어 닫힘 및 바디 스크롤 복원 | `AC-05` | `PASS (Fixed in DEFECT-01)` | [`DEFECT-01`](#defect-01-userscript-%EC%BA%A1%EC%B2%98-click-%EC%9E%90%EA%B0%80-%EC%9E%AC%EC%A7%84%EC%9E%85-%EB%B0%8F-openviewer-%EC%A4%91%EB%B3%B5-%ED%98%B8%EC%B6%9C-%EC%8B%9C-%EC%8A%A4%ED%81%AC%EB%A1%A4-%EC%98%81%EA%B5%AC-%EC%9E%A0%EA%B8%88) |
| `TC-BD-01` | Boundary | 본문 사진 1장 이하일 때 좌우 내비게이션 버튼 `.disabled` 비활성화 | `AC-04` | `PASS` | - |
| `TC-BD-02` | Boundary | 지연 로딩(`data-original`) 사진 사전 강제 로드 및 다운스케일 쿼리 제거 | `AC-01` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-bindcontextmenutracker-%EC%A7%80%EC%97%B0-%EB%A1%9C%EB%94%A9-%EC%9D%B4%EB%AF%B8%EC%A7%80-url-%EC%A0%80%EC%9E%A5%EC%9C%BC%EB%A1%9C-%EC%9A%B0%ED%81%B4%EB%A6%AD-%EB%8C%80%EC%83%81-%EC%9D%B8%EB%8D%B1%EC%8A%A4-%EB%A7%A4%EC%B9%AD-%EC%8B%A4%ED%8C%A8) |
| `TC-NG-01` | Negative | 본문 사진 0장일 때 조기 리턴 및 알림 표시 | `AC-01` | `FAIL (DEFECT-05)` | [`DEFECT-05`](#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91) (실제 DC 텍스트 전용 글에서 우측 사이드바 `.r_timebest` 28장·캡차 `.kcaptcha`·`<img src="">` 오수집으로 0장 판별 무력화) |
| `TC-NG-02` | Negative | 댓글창 디시콘, 사이드바 배너 등 비본문 이미지 오탐 배제 | `AC-01` | `FAIL (DEFECT-05)` | [`DEFECT-05`](#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91) (`.view_content_wrap` 우선 선택 및 `.right_content`/`.r_timebest`/`.recommend_kapcode` 제외 누락) |

---

## 🚨 3. 결함 리포트 (Defect Logs)

### [DEFECT-01] Userscript 캡처 `click` 자가 재진입 및 `openViewer()` 중복 호출 시 스크롤 영구 잠금
- **현재 상태**: 🟢 RESOLVED — `#disagall-viewer-overlay` 파서 제외·`userscript.js` 캡처 `click` 3중 가드·뷰어 재오픈 시 `!isOverlayActive()` 스크롤 백업 가드 적용 (`core_viewer` 3/3 PASS).

### [DEFECT-02] `showImage()` 비동기 `tempImg` 스테일 콜백 덮어쓰기 및 `onerror` 폴백 피팅 누락
- **현재 상태**: 🟢 RESOLVED — `imageLoadSeq`/`renderedLoadSeq` 세대 토큰·`isOverlayActive()` 가드·`WeakSet` 기반 `mainImgEl` `load` 리스너 적용 (`core_viewer` 5/5 PASS).

### [DEFECT-03] 줌 상태 이미지 밖 드래그 종료 시 백드롭 클릭 오인 뷰어 닫힘
- **현재 상태**: 🟢 RESOLVED — `state.zoom` `suppressNextBackdropClick`/`pendingDragRelease`·`onWindowMouseUp(e)` 좌클릭 가드 및 `consumeSuppressedBackdropClick()` 적용 (`core_viewer` 6/6 PASS).

### [DEFECT-04] `bindContextMenuTracker()` 지연 로딩 이미지 URL 저장으로 우클릭 대상 인덱스 매칭 실패
- **현재 상태**: 🟢 RESOLVED — `bindContextMenuTracker()` `getBestImgUrl(target)` 적용 및 `findTargetImageIndex()`의 `state.lastRightClickedImgSrc` 폴백 보완 (`core_viewer` 7/7 PASS).

### [DEFECT-05] 실제 DC DOM에서 `extractPostImages()` 최외곽 래퍼 우선 및 무제한 폴백으로 사이드바·캡차·빈 `img[src]` 오수집
- **심각도 & 유형**: 🔴 P0 Critical | `Silent Degradation / Data Pollution`
- **발생 위치**: [`src/parser/image_parser.js#L3-L16`](../../../src/parser/image_parser.js#L3-L16), [`#L63-L76`](../../../src/parser/image_parser.js#L63-L76), [`#L118-L134`](../../../src/parser/image_parser.js#L118-L134), [`#L148-L175`](../../../src/parser/image_parser.js#L148-L175)
- **실증 여부**: `✅ Empirical Probe Reproduced` (실제 `dc_sample.html` 대조 검증)
- **원인 및 메커니즘**:
  - ① 본문 컨테이너(`.write_div`) 존재·사진 0장 글에서 `#L171`(`collected.length === 0`)이 `containers.length === 0` 조건 없이 문서 전체 `img`로 폴백하고 `EXCLUDED_CONTAINER_SELECTORS`에 `.right_content`/`.r_timebest`가 누락되어 우측 실시간 베스트 썸네일 28장이 수집됨(`showNoPhotoNotice` 무력화 및 유저스크립트 사이드바 클릭 하이재킹).
  - ② `dc_sample.html`에서 `.view_content_wrap`이 `.write_div`와 `.recommend_kapcode`(`img.kcaptcha`)를 함께 감싸는데 `#L166` `!isNestedContainer`가 안쪽 `.write_div`를 버리고 `.view_content_wrap`을 선택해 캡차 이미지를 본문 사진으로 오염 수집함.
  - ③ `<img src="">`의 실브라우저 `img.src`(현재 HTML 문서 URL)가 `#L74`/`#L124`를 통과해 이미지 목록에 수집됨.
- **최소 수정 설계**:
  - `EXCLUDED_CONTAINER_SELECTORS`에 `.right_content, .r_timebest, .r_news, aside, .recommend_kapcode, .kap_codeimg, .btn_recommend_box, .appending_file_box` 및 `kcaptcha` 필터 추가; 구체 본문 컨테이너(`.write_div` 등) 우선 매칭 후 문서 전체 폴백은 `containers.length === 0`으로 제한; `getAttribute('src') === ''` 시 `img.src` 제외.
- **현재 상태**: 🟡 OPEN (`systematic-debugger` 위임 대기)

### [DEFECT-06] `zoom_pan.js` 드래그 중 연속 키보드 이동 시 오닫힘 및 창 밖 릴리스/`blur` 시 `isDragging` 영구 고착
- **심각도 & 유형**: 🟠 P1 High | `Event Lifecycle / State Lock`
- **발생 위치**: [`src/ui/zoom_pan.js#L53-L69`](../../../src/ui/zoom_pan.js#L53-L69), [`#L101-L107`](../../../src/ui/zoom_pan.js#L101-L107)
- **실증 여부**: `✅ Empirical Probe Reproduced`
- **원인 및 메커니즘**:
  - ① 확대 드래그 중 `→`/`←` 2회 연속 입력 시 `clearDragState(true)`(`#L103`)의 `preservePendingRelease && state.zoom.isDragging`이 `false`가 되어 `pendingDragRelease`와 `onWindowMouseUp`을 해제 → 버튼 릴리스 시 백드롭 클릭 오인으로 뷰어가 닫힘.
  - ② 창 밖에서 마우스 버튼을 떼거나 Alt-Tab `blur` 시 `window` `mouseup` 미전달 + `onWindowMouseMove`의 `e.buttons & 1` 미검사 → 패닝 영구 고착 및 2.5초 자동 숨김 마비.
- **최소 수정 설계**:
  - `#L103`을 `preservePendingRelease && (state.zoom.isDragging || state.zoom.pendingDragRelease)`로 보완; `onWindowMouseMove`에서 `e.buttons` 체크 및 `window` `blur` 드래그 종료 리스너 추가.
- **현재 상태**: 🟡 OPEN (`systematic-debugger` 위임 대기)

---

## 🧐 4. 코드 품질 감사 리포트 (Audit & Refactoring Logs)

### [REFACTOR-01] `closeViewer()` 동기 스토리지 예외 중단, `resizeRafId`/`updateImgTransform()` `rAF` 누수 및 `!active` 가드 누락
- **현재 상태**: 🟢 RESOLVED — `persistPaddingSetting()` `catch` 방어, `closeViewer()` `cancelResizeRaf()`/`cancelZoomRaf()` 정리 및 `zoom_pan.js` `!active`·`WeakSet` 가드 적용 (`core_viewer` 8/8 PASS).

### [REFACTOR-02] `viewer_controller.js`(610줄)·`overlay.js`(359줄) 책임 분리, `userscript.js` 계층 우회 및 `image_parser.js` 방어·중복 정리
- **현재 상태**: 🟢 RESOLVED — `image_loader.js`·`overlay_bindings.js`·`viewer_shortcuts.js`·`overlay_template.js` 분리, `userscript.js` 단방향 위임·`extension.js` `message` 가드 및 `image_parser.js` 스킴/상대 URL 방어 적용 (`core_viewer` 8/8 PASS).

### [REFACTOR-03] `tests/core_viewer.test.js` 줌 변환·가로 피팅·토스트 타이머 테스트 커버리지 보강 및 위생 정리
- **현재 상태**: 🟢 RESOLVED — 미사용 변수 3종 제거 및 flushing rAF·fake timer 기반 Test 9(`5.0x` 줌·드래그 팬·`1600x900` 가로 피팅·토스트 타이머 경합·상대/`javascript:` URL) 추가 (`core_viewer` 9/9 PASS).

### [REFACTOR-04] `image_parser.js` 핵심 분기 테스트 보강, `core-viewer/spec.md` 동기화 및 방어·중복 정리
- **심각도**: 🟡 Should Fix (권장 조치)
- **위치**: [`src/parser/image_parser.js#L69-L108`](../../../src/parser/image_parser.js#L69-L108), [`#L148-L173`](../../../src/parser/image_parser.js#L148-L173), [`src/controller/overlay_bindings.js#L51`](../../../src/controller/overlay_bindings.js#L51), [`src/controller/viewer_controller.js#L134`](../../../src/controller/viewer_controller.js#L134), [`./spec.md#L16`](./spec.md#L16)
- **위반 규칙**: 단위 테스트 커버리지 / 위키-코드 정합성 / 방어 코드·위생
- **발견된 문제**:
  - ① `image_parser.js`의 `hasDcIconAttributes`(디시콘 6종 속성), `getAnchorImageUrl`(부모 `<a>` 복구), `img.dataset`, `isNestedContainer` 분기가 단위 테스트에서 미검증(및 `#L69-L73` 3-depth 평탄화 여지).
  - ② `core-viewer/spec.md#L16,L35-L39`에 `state.zoom`의 `pendingDragRelease`/`suppressNextBackdropClick`/`suppressClickTimer` 3필드 및 `getEffectivePadding()` 반영 누락.
  - ③ `overlay_bindings.js#L51` `e?.target?.value ?? sliderEl.value` 가드 일관화 및 `viewer_controller.js#L134`/`#L147` `cancelResizeRaf()` 중복 호출 1회 정리.
- **권장 개선안**:
  - `tests/core_viewer.test.js` 또는 `tests/module_import.test.js`에 `image_parser.js` 4개 핵심 분기 테스트 추가, `spec.md` 스키마·피팅 공식 동기화, 방어 가드·중복 호출 정리.
- **현재 상태**: 🟡 OPEN (`systematic-debugger` 위임 대기)
