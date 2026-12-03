> 🧭 [Master Hub](../../README.md) / [core-viewer](./README.md) / **Spec** · [Arch](./architecture.md) · [QA](./verification.md) · [ADR](./decisions.md)

# 📜 [core-viewer] Full-Stack Specification

## 1. 데이터 모델 및 상태 스키마 (Data Models & Schema)

### 🟢 [As-Is 기구현]
- **`CONFIG` 상수 규격**:
  - `DEFAULT_PADDING`: `24` (px)
  - `STORAGE_KEY_PADDING`: `'defaultPadding'`
  - `TOAST_DURATION`: `1800` (ms)
- **`state` 스키마 규격**:
  - `postImages`: `Array<{ url: string, element: HTMLImageElement, alt: string }>`
  - `currentIndex`: `number` (현재 표시 중인 이미지 인덱스, 0-based)
  - `currentPadding`: `number` (현재 적용된 여백 크기, 0 ~ 100px)
  - `lastRightClickedImgSrc`: `string | null` (우클릭 캡처 타겟 이미지 원본 URL)
  - `previousBodyOverflow`: `string` (뷰어 오픈 전 원본 overflow 백업값)
  - `zoom`: `{ scale: number, panX: number, panY: number, isDragging: boolean, pendingDragRelease: boolean, startX: number, startY: number, transformRafId: number | null, suppressNextBackdropClick: boolean, suppressClickTimer: number | null }`

### 🟡 [To-Be 신규/변경 대상 — `ADR-05`]
- `CONFIG.LAST_IMAGE_TOAST_DURATION`: `1400` (ms, 마지막 사진 도달 컴팩트 토스트 노출 시간)

## 2. 인터페이스 및 통신 계약 (Interface & Communication Contracts)

### 2.1 Extension Background Context Menu 계약
- **메뉴 ID**: `"open_dc_photo_viewer"`
- **타이틀**: `"📷 디시 사진 뷰어로 화면 맞춤 보기"`
- **컨텍스트**: `["image", "page"]`
- **메시지 페이로드**: `{ action: "open_viewer", srcUrl: string | null }`

### 2.2 DOM 이미지 크롤링 및 URL 정제 계약 (`image_parser.js`)
- **본문 컨테이너 15종 (`POST_BODY_CONTAINER_SELECTORS`)**: `.write_div`, `.thum-txtin`, `.us-txt`, `.usertxt`, `.writing_view_box`, `.gallview_contents`, `.view_content_wrap`, `.reading_box`, `.article-content`, `#dc_contents` 등 (우선 탐색 `PRIMARY_POST_BODY_SELECTORS` 6종 선행 적용)
- **제외 컨테이너 31종 (`EXCLUDED_CONTAINER_SELECTORS`)**: 댓글창(`.comment_box`), 사이드바(`.side_box`, `.right_content`, `.r_timebest`, `.r_news`, `aside`), 광고(`.ad_box`, `#ad_nv_slot`), 캡차·추천·첨부(`.recommend_kapcode`, `.kap_codeimg`, `.btn_recommend_box`, `.appending_file_box`), 배너(`.con_banner`), 갤러리목록(`.gall_list`), 뷰어 자체(`#disagall-viewer-overlay`) 등
- **디시콘/UI/캡차 블랙리스트 14종 (`DC_ICON_URL_SUBSTRINGS`)**: `/dcicon/`, `/emoticon/`, `/dccon`, `dccon.php`, `nik.gif`, `fix_nik.gif`, `bestcon`, `/btn_`, `icon_`, `logo`, `banner`, `gallview_loading`, `nstatic.dcinside.com`, `kcaptcha`
- **다운스케일 쿼리 제거**: URL 쿼리 파라미터에서 `s`, `type` 파라미터 강제 삭제하여 CDN 원본 복원

## 3. 화면 맞춤(피팅) 및 줌앤팬 엔진 규격 (`overlay.js`, `zoom_pan.js`)

### 3.1 종횡비 보존 피팅 수학 공식 (`applyFittingAndPadding`)
- `effectivePadding = getEffectivePadding()` (`state.isFullscreenMode && state.isFullscreenPaddingZero ? 0 : state.currentPadding`)
- `availableHeight = Math.max(100, window.innerHeight - headerHeight - footerHeight - (effectivePadding * 2))`
- `availableWidth = Math.max(100, window.innerWidth - (effectivePadding * 2))`
- `scale = Math.min(availableWidth / naturalWidth, availableHeight / naturalHeight)`
- `targetWidth = Math.round(naturalWidth * scale)`, `targetHeight = Math.round(naturalHeight * scale)`
- *(🟢 As-Is 연동: [`viewer-immersion` ADR-05](../viewer-immersion/decisions.md)에 따라 `.disagall-idle` / `.disagall-ui-hidden` 상태에서는 `headerHeight = 0`, `footerHeight = 0`으로 확장 계산, [`viewer-immersion` ADR-08](../viewer-immersion/decisions.md)에 따라 전체화면 진입 시 임시 `0px` 오버라이드 적용)*

### 3.2 줌앤팬 제스처 및 렌더링 규격
- **스케일 한도**: `1.0x` ~ `5.0x` (휠 1회당 `±0.15`)
- **더블클릭 토글**: `scale > 1.0` 시 1.0x 리셋, `scale <= 1.0` 시 2.0x 확대
- **드래그 이동**: 좌클릭 드래그 시 `panX`, `panY` 갱신 (`cursor: grabbing`)
- **임계값 복원**: `scale <= 1.001` 시 오차 방지를 위해 `scale = 1.0, panX = 0, panY = 0`으로 강제 초기화

### 🟡 [To-Be 신규/변경 대상 — `ADR-05`]
### 3.3 사진 탐색 및 컴팩트 토스트 알림 계약 (`image_loader.js`, `overlay.js`)
- **`navigate(direction)`**:
  1. `showImage(state.currentIndex + direction)`으로 순환 이동(`(index + total) % total`) 수행
  2. `total = state.postImages.length`; `isOverlayActive() && total >= 2 && state.currentIndex === total - 1`이면 `` `showViewerToast(`마지막 사진입니다 (${total} / ${total})`, CONFIG.LAST_IMAGE_TOAST_DURATION, { compact: true, tag: 'last-image' })` `` 호출
  3. 그 외 인덱스(마지막 사진 이탈)일 때는 `dismissViewerToast('last-image')` 호출
- **`showViewerToast(message, duration = CONFIG.TOAST_DURATION, options = {})`**:
  - 기존 1~2인자 호출과 100% 하위 호환되며, `options = { compact = false, tag = null }` 지원
  - `toastEl.classList.toggle('disagall-toast-compact', Boolean(options.compact))` 적용(후속 일반 토스트 호출 시 컴팩트 클래스 자동 제거)
  - 모듈 로컬 `activeToastTag = options.tag ?? null` 보관(타이머 만료 시 `null` 초기화) 및 기존 `toastSeq` 레이스 가드·`state.toastTimer` 등록 유지
- **`dismissViewerToast(onlyTag = null)`**:
  - `onlyTag && activeToastTag !== onlyTag`이면 조기 리턴하여 무관한 토스트(개추·게시글 이동 등) 보호
  - 일치하거나 `onlyTag == null`이면 `state.toastTimer` 해제, `toastSeq += 1`, `activeToastTag = null`, `.show`·`.disagall-toast-compact` 제거

## 4. UI 5대 상태 및 디자인 규칙 (UI States & Design Rules)
### 🟢 [As-Is 기구현]
- **오버레이 루트**: `#disagall-viewer-overlay` (`fixed`, `z-index: 99999999`, `100vw x 100vh`)
- **Loading**: 고화질 원본 비동기 로딩 중 중앙 스피너(`.disagall-spinner`) 노출
- **Empty**: 수집된 이미지가 0개일 경우 `alert("디시 사진 뷰어: 게시글 본문에서 감상 가능한 이미지를 찾지 못했습니다.")` 조기 리턴
- **Success (Active)**: `.active` 클래스 추가로 화면 페이드인, `document.body.style.overflow = 'hidden'` 적용

### 🟡 [To-Be 신규/변경 대상 — `ADR-05`]
- **컴팩트 토스트 스타일 (`content.css`)**:
  - `.disagall-toast.disagall-toast-compact`: `padding: 5px 12px; font-size: 12px; border-radius: 16px; background: rgba(15, 23, 42, 0.84); border-color: rgba(255, 255, 255, 0.14); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);`
  - 기존 `#disagall-toast` 배치(`top: 72px; left: 50%; pointer-events: none; z-index: 100;`)를 재사용해 `.disagall-idle`/`.disagall-ui-hidden` 숨김 상태에서도 헤더·푸터를 깨우지 않고 클릭 방해 없이 표시
  - 문구 규격: ``마지막 사진입니다 (${total} / ${total})``

## 5. 예외 처리 및 엣지 케이스 정책 (Edge Cases & Fallbacks)
### 🟢 [As-Is 기구현]
- **이미지 1장 이하**: 좌우 이동 버튼에 `.disabled` 부여 (`pointer-events: none, opacity: 0.25`)
- **이미지 프리로드 실패**: 고화질 로드 실패 시 원본 태그의 `src`로 자동 폴백
- **입력 폼 포커스 방어**: `<input>`, `<textarea>` 활성화 상태에서는 ESC 제외 단축키 차단
- **뷰어 닫기 배경 클릭**: 스테이지 빈 공간 클릭 시만 닫히며, 헤더/푸터 클릭 시 전파 방지

### 🟡 [To-Be 신규/변경 대상 — `ADR-05`]
- **단일 이미지 (`total <= 1`) 및 최초 뷰어 오픈 (`openViewer`) 미노출**: `openViewer()`는 `showImage(targetIndex)`를 직접 호출하므로 마지막 사진으로 뷰어를 열어도 토스트를 띄우지 않음(`autoFullscreen` 폴백 토스트와 충돌 방지)
- **타 토스트 보호 및 일반 토스트 복귀**: 마지막 사진에서 다른 토스트가 뜬 직후 사진 이동 시 `dismissViewerToast('last-image')`가 타 토스트를 보존하며, 후속 일반 토스트는 `compact: false`로 `.disagall-toast-compact`를 자동 해제
- **`closeViewer()` 무조건 정리**: `dismissViewerToast()`(무인자) 호출로 타이머, `.show`, `.disagall-toast-compact`, `activeToastTag` 전량 정리
- **명시적 제외 범위 (Out-of-Scope)**: 별도 팝업/헤더 설정 토글 추가(상시 활성), 첫 번째 사진 도달/순환 토스트, 마지막 사진에서 순환 차단(정지) 모드
