> 🧭 [Master Hub](../../README.md) / **00_core_foundation** · [Arch](./architecture.md) · [Gotchas](./gotchas.md) · **Glossary**

# 📖 [00_core_foundation] Ubiquitous Glossary & Error Codes

| 표준 용어 / 코드 | 도메인/모듈 소유권 | 의미 및 값 규격 (Enum / ID / Key) |
| :--- | :---: | :--- |
| `defaultPadding` | `core-viewer` / `viewer-immersion` | `chrome.storage.sync` / `GM` 영구 여백 키 (`0~100` 정수, 기본 `24`px) |
| `autoHideUi` | `viewer-immersion` | 마우스 2.5초 유휴 자동 숨김 설정 키 (`boolean`, 기본 `true`) |
| `autoFullscreen` | `viewer-immersion` | 뷰어 오픈 시 자동 전체화면 진입 설정 키 (`boolean`, 기본 `false`) |
| `keepNavButtonsOnHide` | `viewer-immersion` | UI 숨김(유휴·전체화면) 시 사진 넘김 버튼 유지 설정 키 (`boolean`, 기본 `true`, `ADR-09`) |
| `disagall_auto_open` | `post-navigation` | `sessionStorage` 1회성 연속 감상 플래그 (`'1'`, 새 페이지 로드 시 즉시 소비) |
| `#disagall-viewer-overlay` | `core-viewer` | 뷰어 풀스크린 루트 컨테이너 (`fixed`, `z-index: 99999999`) |
| `#disagall-slider` | `core-viewer` / `viewer-immersion` | 오버레이 헤더 여백 슬라이더 실제 DOM ID (`#disagall-padding-slider`는 미사용·부재) |
| `#disagall-btn-fullscreen` | `viewer-immersion` | 오버레이 헤더 전체화면 토글 버튼 ID |
| `#disagall-btn-keep-nav` | `viewer-immersion` | 오버레이 헤더 UI 숨김 시 사진 넘김 버튼 유지 토글 버튼 ID (`ADR-09`) |
| `#disagall-btn-recommend` | `post-recommend` | 오버레이 헤더 개념글 추천(개추) 버튼 ID |
| `#disagall-no-photo-notice` | `post-navigation` | 연속 감상 중 사진 0장 게시글 진입 시 마운트되는 상단 플로팅 알림 바 ID |
| `#disagall-quick-launcher` | `modular-bundler-migration` | Userscript 전용 우하단 플로팅 실행 버튼 ID |
| `.active` | `core-viewer` | 뷰어 오버레이 활성화 클래스 (`!active` 시 단축키·타이머·제스처 즉시 차단) |
| `.disagall-idle` / `.disagall-ui-hidden` | `viewer-immersion` | 유휴 자동 숨김(`.disagall-idle`) / 수동·전체화면 숨김(`.disagall-ui-hidden`) CSS 상태 |
| `.disagall-keep-nav-on-hide` / `.disagall-ui-hidden-manual` | `viewer-immersion` | 숨김 시 좌우 네비 버튼 유지 모드(`.disagall-keep-nav-on-hide`) / `H` 키 수동 완전 숨김(`.disagall-ui-hidden-manual`) CSS 상태 |
| `.disagall-toast-compact` | `core-viewer` | 마지막 사진 도달 시 `#disagall-toast`에 적용되는 컴팩트 변형 클래스 (`1400ms`, `tag: 'last-image'`, `ADR-05`) |
| `isFullscreenPaddingZero` | `viewer-immersion` | 전체화면 진입 시 임시 `0px` 여백 오버라이드 플래그 (슬라이더 조작 시 `false` 해제) |
| `AdjacentPostResult` | `post-navigation` | `status`: `'found'` (`ok: true`) \| `'boundary'` (`'top' \| 'bottom'`) \| `'unavailable'` (`'no_list' \| 'current_not_found' \| 'unsafe_url' \| 'invalid_direction'`) |
