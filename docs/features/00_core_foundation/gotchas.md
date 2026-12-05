> 🧭 [Master Hub](../../README.md) / **00_core_foundation** · [Arch](./architecture.md) · **Gotchas** · [Glossary](./glossary.md)

# ⚠️ [00_core_foundation] Project Gotchas & Runtime Invariants

### [GOTCHA-01] `pointer-events: none` 전환 시 브라우저 합성 `mouseleave` 발화
- **트리거**: 헤더(`.disagall-header`) 위에 마우스가 머문 상태에서 `H` 키 등으로 `.disagall-idle`/`.disagall-ui-hidden`(`pointer-events: none`)이 부여될 때.
- **불변식 규칙**: `mouseleave` 핸들러는 반드시 `!isOverlayActive() || isAnyUiHiddenClass(overlayEl)` 선행 가드로 합성 이벤트를 차단해야 함.
- **출처**: [`viewer-immersion/verification.md`](../viewer-immersion/verification.md#defect-02-pointer-events-none-%EC%A0%84%ED%99%98-%EC%8B%9C-disagall-header-mouseleave%EA%B0%80-ui-%EC%88%A8%EA%B9%80%EC%9D%84-%EC%A6%89%EC%8B%9C-%EC%B7%A8%EC%86%8C)

### [GOTCHA-02] Safari WebKit 비-Promise API (`webkitRequestFullscreen`, `chrome.tabs.sendMessage`)
- **트리거**: Safari에서 `webkitRequestFullscreen()`/`webkitExitFullscreen()` 또는 콜백 기반 `chrome.tabs.sendMessage()`가 `undefined`(non-Thenable)를 반환할 때.
- **불변식 규칙**: 반환값에 무조건 `.then()`/`.catch()`를 체이닝하지 말고, `typeof ret?.then === 'function'` 분기와 타임아웃·콜백(`chrome.runtime.lastError`) 폴백을 구현해야 함.
- **출처**: [`viewer-immersion/verification.md`](../viewer-immersion/verification.md#defect-04-safari-webkit-%EB%B9%84-promise-fullscreen-api-%EB%B0%8F-exitfullscreen-%EC%8B%A4%ED%8C%A8-%EC%8B%9C-%EC%A0%84%EC%B2%B4%ED%99%94%EB%A9%B40px-%EC%97%AC%EB%B0%B1-%EC%98%81%EA%B5%AC-%EA%B3%A0%EC%B0%A9-%EB%B0%8F-%ED%8F%B4%EB%B0%B1-%ED%83%88%EC%B6%9C-%EB%B6%88%EA%B0%80), [`modular-bundler-migration/verification.md`](../modular-bundler-migration/verification.md#defect-02-%ED%81%AC%EB%A1%9C%EC%8A%A4-%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80-%ED%99%95%EC%9E%A5%EC%9C%A0%EC%A0%80%EC%8A%A4%ED%81%AC%EB%A6%BD%ED%8A%B8-%EC%A0%91%ED%95%A9%EB%B6%80-%EA%B2%B0%ED%95%A8-backgroundjs-safari-%ED%81%AC%EB%9E%98%EC%8B%9Cuserscripts-%ED%81%B4%EB%A6%AD-%EC%9D%B4%ED%83%88gm-%EB%AF%B8%EC%A7%80%EC%9B%90)

### [GOTCHA-03] `chrome.storage.sync` 2인자 `undefined` `TypeError` 및 `onChanged`·초기 `get` 레이스
- **트리거**: `storage.set(payload, undefined)`(`argc === 2`) 호출, 또는 슬라이더 드래그 중 이전 디바운스 `onChanged` 에코·느린 초기 `storage.get`이 늦게 도착할 때.
- **불변식 규칙**: 콜백은 `typeof cb === 'function'`일 때만 2번째 인자로 전달하고, 지연 `get`/`onChanged`는 로컬 수정·드래그·자기 에코 시퀀스로 가드해야 함.
- **출처**: [`viewer-immersion/verification.md`](../viewer-immersion/verification.md#defect-05-popupjs-%EB%93%9C%EB%9E%98%EA%B7%B8-%EC%A4%91-%EC%A7%80%EC%97%B0-onchanged%EC%B4%88%EA%B8%B0-storageget-%EB%8D%AE%EC%96%B4%EC%93%B0%EA%B8%B0-%EB%8B%AB%ED%9E%98-%EC%8B%9C-%EB%94%94%EB%B0%94%EC%9A%B4%EC%8A%A4-%EC%9C%A0%EC%8B%A4-%EB%B0%8F-storageset-undefined-%EC%8B%9C%EA%B7%B8%EB%8B%88%EC%B2%98-%EB%B6%88%EC%9D%BC%EC%B9%98)

### [GOTCHA-04] `SVGElement.className`은 문자열이 아닌 `SVGAnimatedString` (`.baseVal`)
- **트리거**: DC 목록 내 `<svg class="icon_img icon_txt">` 등에서 `el.className`을 직접 문자열로 취급할 때.
- **불변식 규칙**: `typeof el.className === 'string'`과 `el.className?.baseVal`을 모두 처리하는 헬퍼(`getClassNameString()`)를 사용해야 함.
- **출처**: [`post-navigation/verification.md`](../post-navigation/verification.md#defect-05-post_navigatorjs-%ED%81%AC%EB%A1%9C%EC%8A%A4-%EC%98%A4%EB%A6%AC%EC%A7%84-open-redirect-%ED%97%88%EC%9A%A9-%EB%AA%A8%EB%B0%94%EC%9D%BC-%EC%88%AB%EC%9E%90%ED%98%95-%EA%B0%A4%EB%9F%AC%EB%A6%AC-id-%EC%98%A4%EC%B6%94%EC%B6%9C-%EB%B0%8F-svganimatedstringbaseval-%EC%86%8C%EC%8B%A4)

### [GOTCHA-05] `<img src="">` 빈 속성 시 `img.src`가 `window.location.href`로 해석됨
- **트리거**: DC 스켈레톤/지연로딩 이미지에서 `src` 속성이 비어 있는 `<img>`의 `img.src` 프로퍼티를 읽을 때.
- **불변식 규칙**: `img.getAttribute('src')`가 비어 있으면 `img.src` 프로퍼티를 이미지 후보 URL로 채택하지 않아야 함.
- **출처**: [`core-viewer/verification.md`](../core-viewer/verification.md#defect-05-%EC%8B%A4%EC%A0%9C-dc-dom%EC%97%90%EC%84%9C-extractpostimages-%EC%B5%9C%EC%99%B8%EA%B3%BD-%EB%9E%98%ED%8D%BC-%EC%9A%B0%EC%84%A0-%EB%B0%8F-%EB%AC%B4%EC%A0%9C%ED%95%9C-%ED%8F%B4%EB%B0%B1%EC%9C%BC%EB%A1%9C-%EC%82%AC%EC%9D%B4%EB%93%9C%EB%B0%94%EC%BA%A1%EC%B0%A8img-src-%EC%98%A4%EC%88%98%EC%A7%91)

### [GOTCHA-06] Safari `quoid/userscripts`는 동기 `GM_*` 대신 비동기 `GM.getValue`/`GM.setValue`만 지원
- **트리거**: Safari Userscripts 앱에서 동기 `GM_getValue`/`GM_setValue`만 호출·선언할 때.
- **불변식 규칙**: 유저스크립트 `@grant`와 스토리지 어댑터는 `GM_*`와 `Promise` 기반 `GM.getValue`/`GM.setValue` 폴백을 모두 지원해야 함.
- **출처**: [`modular-bundler-migration/verification.md`](../modular-bundler-migration/verification.md#defect-02-%ED%81%AC%EB%A1%9C%EC%8A%A4-%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80-%ED%99%95%EC%9E%A5%EC%9C%A0%EC%A0%80%EC%8A%A4%ED%81%AC%EB%A6%BD%ED%8A%B8-%EC%A0%91%ED%95%A9%EB%B6%80-%EA%B2%B0%ED%95%A8-backgroundjs-safari-%ED%81%AC%EB%9E%98%EC%8B%9Cuserscripts-%ED%81%B4%EB%A6%AD-%EC%9D%B4%ED%83%88gm-%EB%AF%B8%EC%A7%80%EC%9B%90)

### [GOTCHA-07] `addEventListener`에 기본 매개변수 함수를 직접 전달 시 `Event` 객체로 기본값 덮어씀
- **트리거**: `document.addEventListener('DOMContentLoaded', fn)`처럼 `(arg = defaultVal)` 시그니처 함수를 콜백으로 직접 넘길 때.
- **불변식 규칙**: 이벤트 리스너에는 반드시 `() => fn()` 래핑을 사용하고, 진입 함수 내부에서도 전달 인자 타입/메서드 존재 여부를 가드해야 함.
- **출처**: [`post-navigation/verification.md`](../post-navigation/verification.md#defect-06-domcontentloaded-event-%EA%B0%9D%EC%B2%B4%EA%B0%80-checkautoopencallbacks%EC%97%90-%EC%A3%BC%EC%9E%85%EB%90%98%EC%96%B4-150ms-%EB%AC%B4%ED%95%9C-typeerror-%EB%A3%A8%ED%94%84-%EB%B0%9C%EC%83%9D)

### [GOTCHA-08] Safari WebExtension 재시작 시 `onInstalled` 미발화로 컨텍스트 메뉴 소실
- **트리거**: 비영구 백그라운드(Safari WebExtension)에서 `chrome.runtime.onInstalled`에만 `contextMenus.create`를 등록한 뒤 브라우저를 재시작할 때.
- **불변식 규칙**: 컨텍스트 메뉴 생성은 `onInstalled`와 `chrome.runtime.onStartup` 양쪽에 모두 등록해 재시작 후에도 메뉴가 유지되도록 보장해야 함.
- **출처**: [`modular-bundler-migration/verification.md`](../modular-bundler-migration/verification.md#defect-04-backgroundjs-chromeruntimeonstartup-%EB%AF%B8%EB%93%B1%EB%A1%9D%EC%9C%BC%EB%A1%9C-safari-webextension-%EC%9E%AC%EC%8B%9C%EC%9E%91-%EC%8B%9C-%EC%BB%A8%ED%85%8D%EC%8A%A4%ED%8A%B8-%EB%A9%94%EB%89%B4-%EC%86%8C%EC%8B%A4)
