> 🧭 [Master Hub](../../README.md) / [core-viewer](./README.md) / **QA** · [Arch](./architecture.md) · [Spec](./spec.md) · [ADR](./decisions.md)

# 🧪 [core-viewer] Verification & Ticket Logs

- **검증 상태**: `🟢 PASS (ADR-05 13/13 100%)`
- **인수 조건 통과율**: `13 / 13 Scenarios PASS (100%)`
- **미해결 티켓**: `🚨 DEFECT: 0건` | `🧐 REFACTOR: 0건`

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
- **AC-06 (마지막 사진 도달 컴팩트 토스트 알림 및 이탈 시 즉시 해제)**:
  - **Given** 뷰어가 활성화되어 있고 본문 사진이 2장 이상일 때,
  - **When** `navigate()`(버튼·방향키 `→`/`←`)로 마지막 사진(`N / N`)에 도달하거나 다른 사진으로 이탈하면,
  - **Then** 도달 시 `.disagall-toast-compact` 스타일로 `"마지막 사진입니다 (N / N)"`이 `CONFIG.LAST_IMAGE_TOAST_DURATION`(`1400ms`) 동안 노출되고, 다른 사진으로 이탈 시 `dismissViewerToast('last-image')`로 즉시 해제(타 토스트 보호)되며, 1장 게시글·`openViewer()` 직접 오픈 시에는 노출되지 않는다.

---

## 📋 2. 테스트 시나리오 매트릭스 (Test Scenario Matrix)

| ID | 구분 | 시나리오 요약 | 관련 AC | 검증 결과 (`⏳` / `PASS` / `FAIL`) | 비고 (티켓 링크) |
| :--- | :---: | :--- | :--- :---: | :---: | :--- |
| `TC-HP-01` | Happy | 우클릭 메뉴로 정확한 클릭 위치 사진 뷰어 즉시 활성화 | `AC-01` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-bindcontextmenutracker-%EC%A7%80%EC%97%B0-%EB%A1%9C%EB%94%A9-%EC%9D%B4%EB%AF%B8%EC%A7%80-url-%EC%A0%80%EC%9E%A5%EC%9C%BC%EB%A1%9C-%EC%9A%B0%ED%81%B4%EB%A6%AD-%EB%8C%80%EC%83%81-%EC%9D%B8%EB%8D%B1%EC%8A%A4-%EB%A7%A4%EC%B9%AD-%EC%8B%A4%ED%8C%A8) |
| `TC-HP-02` | Happy | 가로/세로 사진 화면 맞춤 렌더링 및 패딩 슬라이더 0~100px 실시간 반영 | `AC-02` | `PASS` | - |
| `TC-HP-03` | Happy | 마우스 휠 1.0x~5.0x 확대, 더블클릭 2.0x 토글, 드래그 팬 동작 | `AC-03` | `PASS (Fixed in DEFECT-06)` | [`DEFECT-06`](#defect-06-zoom_panjs-%EB%93%9C%EB%9E%98%EA%B7%B8-%EC%A4%91-%EC%97%B0%EC%86%8D-%ED%82%A4%EB%B3%B4%EB%93%9C-%EC%9D%B4%EB%8F%99-%EC%8B%9C-%EC%98%A4%EB%8B%AB%ED%9E%98-%EB%B0%8F-%EC%B0%BD-%EB%B0%96-%EB%A6%B4%EB%A6%AC%EC%8A%A4blur-%EC%8B%9C-isdragging-%EC%98%81%EA%B5%AC-%EA%B3%A0%EC%B0%A9) |
| `TC-HP-04` | Happy | 방향키 `←`/`→` 사진 이동 및 카운터 동기화 | `AC-04` | `PASS (Fixed in DEFECT-02)` | [`DEFECT-02`](#defect-02-showimage-%EB%B9%84%EB%8F%99%EA%B8%B0-tempimg-%EC%8A%A4%ED%85%8C%EC%9D%BC-%EC%BD%9C%EB%B0%B1-%EB%8D%AE%EC%96%B4%EC%93%B0%EA%B8%B0-%EB%B0%8F-onerror-%ED%8F%B4%EB%B0%B1-%ED%94%BC%ED%8C%85-%EB%88%84%EB%9D%BD) |
| `TC-HP-05` | Happy | `ESC` 및 배경 클릭 시 뷰어 닫힘 및 바디 스크롤 복원 | `AC-05` | `PASS (Fixed in DEFECT-01)` | [`DEFECT-01`](#defect-01-userscript-%EC%BA%A1%EC%B2%98-click-%EC%9E%90%EA%B0%80-%EC%9E%AC%EC%A7%84%EC%9E%85-%EB%B0%8F-openviewer-%EC%A4%91%EB%B3%B5-%ED%98%B8%EC%B6%9C-%EC%8B%9C-%EC%8A%A4%ED%81%AC%EB%A1%A4-%EC%98%81%EA%B5%AC-%EC%9E%A0%EA%B8%88) |
| `TC-BD-01` | Boundary | 본문 사진 1장 이하일 때 좌우 내비게이션 버튼 `.disabled` 비활성화 | `AC-04` | `PASS` | - |
| `TC-BD-02` | Boundary | 지연 로딩(`data-original`) 사진 사전 강제 로드 및 다운스케일 쿼리 제거 | `AC-01` | `PASS (Fixed in DEFECT-04)` | [`DEFECT-04`](#defect-04-bindcontextmenutracker-%EC%A7%80%EC%97%B0-%EB%A1%9C%EB%94%A9-%EC%9D%B4%EB%AF%B8%EC%A7%80-url-%EC%A0%80%EC%9E%A5%EC%9C%BC%EB%A1%9C-%EC%9A%B0%ED%81%B4%EB%A6%AD-%EB%8C%80%EC%83%81-%EC%9D%B8%EB%8D%B1%EC%8A%A4-%EB%A7%A4%EC%B9%AD-%EC%8B%A4%ED%8C%A8) |
| `TC-NG-01` | Negative | 본문 사진 0장일 때 조기 리턴 및 알림 표시 | `AC-01` | `PASS (Fixed in DEFECT-05)` | [`DEFECT-05`](#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91) |
| `TC-NG-02` | Negative | 댓글창 디시콘, 사이드바 배너 등 비본문 이미지 오탐 배제 | `AC-01` | `PASS (Fixed in DEFECT-05)` | [`DEFECT-05`](#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91) |
| `TC-HP-06` | Happy | 사진 2장 이상에서 `navigate()`(`→`/`←`)로 마지막 사진(`N / N`) 도달 시 `.disagall-toast-compact`로 `"마지막 사진입니다 (N / N)"` `1400ms` 노출 후 자동 소멸 | `AC-06` | `PASS` | ✅ Chrome 158 CDP 실측 (`1/3→2/3→3/3` & `←` 역순환·`.disagall-idle` 비복귀·`12px`/`5px 12px`/`16px`/`1400ms` 자동 소멸·에러 0건): [`tc-hp-06-last-image-compact-toast.png`](./evidence/tc-hp-06-last-image-compact-toast.png) · [`adr05-happy-path-qa.log`](./evidence/adr05-happy-path-qa.log) |
| `TC-BD-03` | Boundary | 마지막 사진에서 다른 사진(`→` 1번 순환 / `←` 이전 사진) 이동 시 `'last-image'` 토스트 즉시 해제 및 기존 순환 이동 유지 | `AC-06` | `PASS` | ✅ Chrome 158 CDP 실측 (`3/3` 도달 후 `1400ms` 이내 `→` `1/3` 순환 및 `←` `3/3→2/3` 이탈 시 `.show`/`.disagall-toast-compact` 즉시 해제, 에러 0건): [`tc-bd-03-leave-last-image-dismiss.png`](./evidence/tc-bd-03-leave-last-image-dismiss.png) · [`adr05-boundary-negative-qa.log`](./evidence/adr05-boundary-negative-qa.log) |
| `TC-BD-04` | Boundary | 사진 1장 게시글(`total === 1`) 탐색 및 마지막 사진 직접 우클릭 진입(`openViewer`) 시 마지막 사진 토스트 미노출 | `AC-06` | `PASS` | ✅ Chrome 158 CDP 실측 (`1/1` `←`/`→` 및 3장 `open_viewer(lastImgUrl)`·우클릭 폴백 `3/3` 진입 시 토스트 미노출, 에러 0건): [`adr05-boundary-negative-qa.log`](./evidence/adr05-boundary-negative-qa.log) |
| `TC-NG-03` | Negative | 마지막 사진에서 일반 토스트(개추/게시글 이동 등) 노출 직후 사진 이동 시 비-`'last-image'` 토스트 보존·`.disagall-toast-compact` 해제 및 `closeViewer()`·`!active` 정리 보장 | `AC-06` | `PASS` | ✅ Chrome 158 CDP 실측 (`#disagall-btn-keep-nav`·`R` 키 일반 토스트 전환 시 `.disagall-toast-compact` 해제·이동 중 토스트 보존·`ESC` 정리·`!active` 방향키 무반응·에러 0건): [`tc-ng-03-preserve-other-toast.png`](./evidence/tc-ng-03-preserve-other-toast.png) · [`adr05-boundary-negative-qa.log`](./evidence/adr05-boundary-negative-qa.log) |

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
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/parser/image_parser.js`](../../../src/parser/image_parser.js#L3-L192), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js#L1341-L1447)
  - **원인 및 조치**: `EXCLUDED_CONTAINER_SELECTORS`에 `.right_content`, `.r_timebest`, `.r_news`, `aside`, `.recommend_kapcode`, `.kap_codeimg`, `.btn_recommend_box`, `.appending_file_box`를 추가하고, `DC_ICON_URL_SUBSTRINGS`·`hasDcIconAttributes`에 `kcaptcha` 필터를 보강함. `PRIMARY_POST_BODY_SELECTORS`(`.write_div` 등 구체 본문) 우선 조회 및 `selectTopPostBodyContainers()`로 중첩 외부 래퍼(`.view_content_wrap`) 오선정을 차단하고, 전체 문서 폴백을 `containers.length === 0 && collected.length === 0`으로 제한함. `collectImgUrlCandidates()`에서 `getAttribute('src')`가 빈 문자열일 때 `img.src` 후보 추가를 차단하고 Test 10(Case A~D) 추가.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/parser/image_parser.js tests/core_viewer.test.js` (`core_viewer` 10/10 포함 7개 스위트 `PASS`, `dc_sample.html` 실HTML 3건·텍스트 전용 `.write_div` 0건 프로브 검증).

### [DEFECT-06] `zoom_pan.js` 드래그 중 연속 키보드 이동 시 오닫힘 및 창 밖 릴리스/`blur` 시 `isDragging` 영구 고착
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js#L42-L85), [`#L117-L160`](../../../src/ui/zoom_pan.js#L117-L160), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js#L1462-L1682)
  - **원인 및 조치**: `clearDragState(preservePendingRelease)`의 `keepPending` 조건을 `Boolean(preservePendingRelease && (state.zoom.isDragging || state.zoom.pendingDragRelease))`로 보완해 드래그 중 연속 키보드 이동 시 `pendingDragRelease`와 `onWindowMouseUp`/`onWindowBlur`를 보존함. `onWindowMouseMove(e)`에 `typeof e?.buttons === 'number' && (e.buttons & 1) === 0` 가드를 추가해 창 밖 릴리스 복귀 시 스테일 드래그를 종료(`resetDragFlagsAndListeners()`)하되 `e.buttons === undefined` 합성 이벤트는 그대로 통과시킴. `handleZoomMouseDown()`에 `window` `blur` 리스너(`onWindowBlur`)를 등록하고 `clearWindowDragListeners(true)`에서 함께 해제해 `blur` 시 `isDragging`·`pendingDragRelease`·리스너·커서를 정리하도록 보완하며 Test 11(Case 1~3) 추가.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/ui/zoom_pan.js tests/core_viewer.test.js` (`core_viewer` Test 6·Test 9·Test 11 포함 11/11 및 7개 전체 스위트 `PASS`)

---

## 🧐 4. 코드 품질 감사 리포트 (Audit & Refactoring Logs)

### [REFACTOR-01] `closeViewer()` 동기 스토리지 예외 중단, `resizeRafId`/`updateImgTransform()` `rAF` 누수 및 `!active` 가드 누락
- **현재 상태**: 🟢 RESOLVED — `persistPaddingSetting()` `catch` 방어, `closeViewer()` `cancelResizeRaf()`/`cancelZoomRaf()` 정리 및 `zoom_pan.js` `!active`·`WeakSet` 가드 적용 (`core_viewer` 8/8 PASS).

### [REFACTOR-02] `viewer_controller.js`(610줄)·`overlay.js`(359줄) 책임 분리, `userscript.js` 계층 우회 및 `image_parser.js` 방어·중복 정리
- **현재 상태**: 🟢 RESOLVED — `image_loader.js`·`overlay_bindings.js`·`viewer_shortcuts.js`·`overlay_template.js` 분리, `userscript.js` 단방향 위임·`extension.js` `message` 가드 및 `image_parser.js` 스킴/상대 URL 방어 적용 (`core_viewer` 8/8 PASS).

### [REFACTOR-03] `tests/core_viewer.test.js` 줌 변환·가로 피팅·토스트 타이머 테스트 커버리지 보강 및 위생 정리
- **현재 상태**: 🟢 RESOLVED — 미사용 변수 3종 제거 및 flushing rAF·fake timer 기반 Test 9(`5.0x` 줌·드래그 팬·`1600x900` 가로 피팅·토스트 타이머 경합·상대/`javascript:` URL) 추가 (`core_viewer` 9/9 PASS).

### [REFACTOR-04] `image_parser.js` 핵심 분기 테스트 보강, `core-viewer/spec.md` 동기화 및 방어·중복 정리
- **현재 상태**: 🟢 RESOLVED (수정 및 회귀 검증 완료)
- **해결 내역**:
  - **수정 파일**: [`src/parser/image_parser.js :: collectImgUrlCandidates`](../../../src/parser/image_parser.js#L70-L84), [`src/controller/overlay_bindings.js :: bindPaddingSlider`](../../../src/controller/overlay_bindings.js#L48-L64), [`src/controller/viewer_controller.js :: closeViewer`](../../../src/controller/viewer_controller.js#L126-L148), [`tests/core_viewer.test.js`](../../../tests/core_viewer.test.js#L1046-L1051), [`#L1684-L1971`](../../../tests/core_viewer.test.js#L1684-L1971), [`spec.md`](./spec.md)
  - **원인 및 조치**: `image_parser.js` `collectImgUrlCandidates()`의 `if (img.dataset) { for (...) { if (...) } }` 3-depth 중첩을 `img.dataset?.[key]` 기반 2-depth 이하로 평탄화하고, `overlay_bindings.js#L51`을 `e?.target?.value ?? sliderEl.value` 가드로 일관화했으며, `viewer_controller.js` `closeViewer()` 내 중복 `cancelResizeRaf()` 2회 호출을 1회(선행 정리 구간)로 정리함. `tests/core_viewer.test.js`에 Test 12(`hasDcIconAttributes` 7종 조건, `getAnchorImageUrl` placeholder 복구 vs 비이미지/`javascript:` 앵커 무시, `img.dataset` `original`/`src`/`url` 및 `undefined` 안전성, `isNestedContainer` 중첩 `.write_div` 및 `.view_content_wrap > .write_div`/`.gallview_contents` 단일 스캔 검증)와 Test 8 `e.target` 누락 폴백 검증을 추가하고, `spec.md`의 `state.zoom` 스키마·`getEffectivePadding()` 피팅 공식·`EXCLUDED_CONTAINER_SELECTORS`(31종)·`DC_ICON_URL_SUBSTRINGS`(14종, `kcaptcha` 포함)를 실제 코드와 동기화함.
  - **회귀 테스트 결과**: `npm run build && npm test && node --check src/parser/image_parser.js src/controller/overlay_bindings.js src/controller/viewer_controller.js tests/core_viewer.test.js` (`core_viewer` 12/12 포함 7개 전체 스위트 `PASS`), `check_wiki_health.py docs --sync` (`exit code 0`)

### 🟢 [AUDIT-2026-12-04] `ADR-05` Step 5~8 및 `core-viewer` 도메인 전수 클린코드 감사 (`🟢 Audit Passed`)
- **감사 일시 / 범위**: 2026-12-04 / `src/config.js`(26줄), `src/state.js`(61줄), `src/parser/image_parser.js`(191줄), `src/ui/overlay.js`(197줄), `src/ui/overlay_template.js`(123줄), `src/ui/zoom_pan.js`(176줄), `src/controller/image_loader.js`(172줄), `src/controller/overlay_bindings.js`(83줄), `src/controller/viewer_shortcuts.js`(83줄), `src/controller/viewer_controller.js`(271줄), `src/extension.js`(19줄), `src/userscript.js`(75줄), `background.js`(52줄), `content.css`(601줄), `tests/core_viewer.test.js`
- **판정 결과**: **`🟢 Audit Passed`** (신규 `DEFECT` 0건 · 신규 `REFACTOR` 0건 · `🧪 QA Testing` 진입 승인)
- **정적·동적 검증**: `node --check` 11개 파일 PASS · `npm test` 7개 전체 스위트(`core_viewer.test.js` 15/15 포함) PASS · 300줄 파일 상한/≤30줄 함수/≤2-depth 중첩/단방향 레이어 의존성/타이머·rAF 누수 방지/`spec.md`·`architecture.md`·번들 정합성 7대 매트릭스 전수 준수 확인.
