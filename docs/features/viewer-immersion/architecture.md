> 🧭 [Master Hub](../../README.md) / [viewer-immersion](./README.md) / **Arch** · [Spec](./spec.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 🏛️ [viewer-immersion] Architecture & Dependency Blueprint

## 1. 데이터 및 상태 흐름도 (Mermaid Flow)

```mermaid
flowchart TD
    UserMouse["사용자 마우스 이벤트"] -->|mousemove| ImmersionHandler["immersion_controller.js"]
    UserKey["사용자 키보드 입력"] -->|keydown (H / F)| Controller["viewer_controller.js"]
    HeaderBtn["헤더 #disagall-btn-keep-nav"] -->|토글 클릭| Bindings["overlay_bindings.js"]
    Bindings -->|toggleKeepNavOnHide| ImmersionHandler
    Controller -->|H / F 및 몰입 상태 위임| ImmersionHandler
    ImmersionHandler -->|네비 위 mousemove 억제 / 2.5초 유휴| Timer["Idle Timer (2500ms)"]
    Timer -->|만료 시| ImmersionHandler
    ImmersionHandler -->|".disagall-idle / .disagall-ui-hidden / .disagall-ui-hidden-manual / .disagall-keep-nav-on-hide"| Overlay["#disagall-viewer-overlay"]
    ImmersionHandler -->|전체화면 요청/종료| FullscreenAPI["fullscreen_controller.js / Browser API"]
    Popup["popup.html (#keep-nav-on-hide-toggle) / popup.js"] -->|설정 변경| Storage["storage_sync.js (chrome.storage / GM)"]
    Storage -->|autoHideUi / keepNavButtonsOnHide 동기화| State["state.js"]
    State -->|설정·숨김 플래그 참조| ImmersionHandler
```

## 2. 도메인 파일 트리 및 단일 책임 (File Tree & SRP)

- **설정 및 상태 레이어**:
  - `[기존]` [`src/config.js`](../../../src/config.js): `UI_IDLE_TIMEOUT`(2500), `STORAGE_KEY_AUTO_HIDE_UI`, `STORAGE_KEY_AUTO_FULLSCREEN`, `STORAGE_KEY_KEEP_NAV_ON_HIDE`(`'keepNavButtonsOnHide'`), `PADDING_MIN`(0), `PADDING_MAX`(100), `PADDING_SAVE_DEBOUNCE_MS`(250), `ZOOM_EPSILON`(1.001) 상수 정의
  - `[기존]` [`src/state.js`](../../../src/state.js): `idleTimer`, `paddingSaveTimer`, `autoHideUi`, `autoFullscreen`, `keepNavButtonsOnHide`(기본 `true`), `isUiHidden`, `isFullscreenMode`, `isFullscreenPaddingZero`, `elements.keepNavBtnEl` 상태 관리 및 초기화
- **사용자 제어 및 비즈니스 레이어**:
  - `[기존]` [`src/controller/storage_sync.js`](../../../src/controller/storage_sync.js): `defaultPadding`/`autoHideUi`/`autoFullscreen`/`keepNavButtonsOnHide` 4키 통합 로드(`loadInitialSettings`), `onChanged` 실시간 동기화(초기 `get`·로컬 편집 가드), `persistKeepNavSetting()`(`chrome.storage.sync`/`GM_setValue`/`GM.setValue`), 패딩 디바운스·에코 방어 전담
  - `[기존]` [`src/controller/fullscreen_controller.js`](../../../src/controller/fullscreen_controller.js): OS/폴백 전체화면 상태 머신, `fullscreenchange`/`fullscreenerror` 동기화 및 전체화면 진입 시 `hideUi(true, { hideNav: false })` 호출
  - `[기존]` [`src/controller/immersion_controller.js`](../../../src/controller/immersion_controller.js): 유휴 타이머(`resetIdleTimer`), 호버/드래그/슬라이더 가드레일, `hideUi(isManual, { hideNav })`·`toggleUiManual()`(`.disagall-ui-hidden-manual`), `syncKeepNavOverlayState()`(`syncKeepNavUi()` 위임)·`toggleKeepNavOnHide()`·`applyKeepNavOnHideSetting()`, 네비 버튼 위 `mousemove` 비복귀 억제(`isNavButtonKeptAlive`·`isActiveNavButtonTarget`) 전담
  - `[기존]` [`src/controller/overlay_bindings.js`](../../../src/controller/overlay_bindings.js): `#disagall-btn-fullscreen`, `#disagall-btn-keep-nav`(`toggleKeepNavOnHide`), `#disagall-slider` 및 좌우 네비 버튼 클릭(전파 차단·헤더 비복귀) 바인딩
  - `[기존]` [`src/controller/viewer_shortcuts.js`](../../../src/controller/viewer_shortcuts.js): `KEY_ACTIONS`/`CODE_ACTIONS` 기반 `H`(`toggleUiManual`), `F`(`toggleFullscreen`), `Escape`(`exitFullscreenSafely` 우선 해제) 단축키 디스패치
  - `[기존]` [`src/controller/viewer_controller.js`](../../../src/controller/viewer_controller.js): 뷰어 생명주기(`openViewer`·`createOverlay` 시 `syncKeepNavOverlayState()` 동기화, `closeViewer` 정리), `overlay_bindings.js`/`viewer_shortcuts.js` 연결 및 `immersion_controller.js` re-export
  - `[기존]` [`popup.html`](../../../popup.html): 몰입 모드 카드 내 자동 숨김, 자동 전체화면, `#keep-nav-on-hide-toggle`(`UI 숨김 시 사진 넘김 버튼 유지`) 스위치 마크업
  - `[기존]` [`popup.js`](../../../popup.js): `STORAGE_KEYS.KEEP_NAV_ON_HIDE` 포함 4키 설정 로드, `bindPopupToggle`/`applyInitialSettings`(초기 `get` 경합 가드)/`handleStorageChange` 양방향 동기화 처리
- **UI 및 프레젠테이션 레이어**:
  - `[기존]` [`src/ui/overlay.js`](../../../src/ui/overlay.js): `#disagall-btn-keep-nav` DOM 캐싱(`cacheOverlayElements`), `syncKeepNavUi()`(`.disagall-keep-nav-on-hide`·버튼 `.active`/`aria-pressed`/`title`), `applyFittingAndPadding()` 동적 피팅
  - `[기존]` [`src/ui/overlay_template.js`](../../../src/ui/overlay_template.js): 오버레이 HTML 템플릿(`#disagall-slider`, `#disagall-btn-keep-nav`, `#disagall-btn-fullscreen`, 하단 키힌트 바)
  - `[기존]` [`src/ui/dom_guards.js`](../../../src/ui/dom_guards.js): `isEditableTarget` 및 `isExternalModalOpen` 단축키 보호 가드
  - `[기존]` [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js): 줌/팬 제어 및 `1.0x` 복귀 시 현재 UI 상태에 맞춘 `applyFittingAndPadding()` 재동기화
  - `[기존]` [`content.css`](../../../content.css): `.disagall-header`/`.disagall-footer` 절대 배치, `.disagall-idle`/`.disagall-ui-hidden`/`.disagall-ui-hidden-manual` 페이드아웃·커서 숨김, `.disagall-keep-nav-on-hide` 유지 상태 네비 버튼(`opacity: 0.35`, `:hover` `1.0`, `cursor: pointer !important`, `.disabled` 완전 숨김) 정의
- **테스트 레이어**:
  - `[기존]` [`tests/immersion.test.js`](../../../tests/immersion.test.js): 유휴 타이머, 수동 `H`/전체화면 분기, 이중 토글·스토리지 동기화, 마크업·`syncKeepNavUi()`·CSS 선택자·네비 버튼 `mousemove` 비복귀 단위 테스트(Test 1~40)
  - `[기존]` [`tests/immersion_e2e.test.js`](../../../tests/immersion_e2e.test.js): 실제 빌드 번들(`content.js`)·`content.css`·`popup.js` 기반 통합 E2E 검증(22개 시나리오)

## 3. 타 도메인 참조 및 경계 계약 (Cross-Domain Dependencies)
- **참조 계약 (Inbound)**:
  - [`src/ui/zoom_pan.js`](../../../src/ui/zoom_pan.js): 이미지 드래그 팬(`state.zoom.isDragging`) 진행 상태를 조회하여 드래그 중 커서 유지 및 타이머 멈춤 처리
  - [`src/config.js`](../../../src/config.js), [`src/state.js`](../../../src/state.js): 뷰어의 활성화 상태(`overlayEl.classList.contains('active')`)를 검사하여 비활성 시 타이머 미작동
- **외부 노출 계약 (Outbound)**:
  - 다른 도메인([`post-navigation`](../post-navigation/README.md), [`post-recommend`](../post-recommend/README.md))의 동작을 방해하지 않고 독립적인 UI 클래스 토글만 수행

## 4. 계층 의존성 및 전역 제약 바인딩
- 전역 헌법([`00_core_foundation/architecture.md`](../00_core_foundation/architecture.md)) 준수:
  - 뷰어가 닫힐 때(`closeViewer`) 타이머를 반드시 해제(`clearTimeout(state.idleTimer)`)
  - 전체화면 상태에서 뷰어가 닫힐 경우 `document.exitFullscreen()`을 안전하게 호출하여 브라우저 화면 복원
