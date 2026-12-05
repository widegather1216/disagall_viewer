// ==UserScript==
// @name         디시 사진 뷰어 (Disagall Viewer - Safari / Tampermonkey)
// @namespace    https://gall.dcinside.com/
// @version      1.3.0
// @description  디시인사이드 게시글 사진을 화면에 맞춰 원본 화질 그대로 감상하는 유저스크립트 (Safari 지원)
// @author       Beomjun Kim
// @match        https://gall.dcinside.com/*
// @match        https://*.dcinside.com/*
// @run-at       document-end
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  // src/config.js
  var CONFIG = {
    DEFAULT_PADDING: 24,
    STORAGE_KEY_PADDING: "defaultPadding",
    STORAGE_KEY_AUTO_OPEN: "disagall_auto_open",
    TOAST_DURATION: 1800,
    LAST_IMAGE_TOAST_DURATION: 1400,
    POST_NAV_DELAY: 150,
    AUTO_OPEN_MAX_ATTEMPTS: 15,
    AUTO_OPEN_POLL_INTERVAL: 150,
    RECOMMEND_SYNC_DELAYS: [500, 1200],
    RECOMMEND_THROTTLE_MS: 1200,
    NO_PHOTO_NOTICE_DURATION: 8e3,
    // Immersion & UI Auto-Hide
    UI_IDLE_TIMEOUT: 2500,
    STORAGE_KEY_AUTO_HIDE_UI: "autoHideUi",
    STORAGE_KEY_AUTO_FULLSCREEN: "autoFullscreen",
    STORAGE_KEY_KEEP_NAV_ON_HIDE: "keepNavButtonsOnHide",
    PADDING_MIN: 0,
    PADDING_MAX: 100,
    PADDING_SAVE_DEBOUNCE_MS: 250,
    ZOOM_EPSILON: 1.001,
    QUICK_LAUNCHER_FALLBACK_DELAY_MS: 1e3
  };

  // src/state.js
  var state = {
    postImages: [],
    currentIndex: 0,
    currentPadding: CONFIG.DEFAULT_PADDING,
    lastRightClickedImgSrc: null,
    previousBodyOverflow: "",
    // DOM Elements Cache
    elements: {
      overlayEl: null,
      stageEl: null,
      mainImgEl: null,
      counterEl: null,
      infoBadgeEl: null,
      sliderEl: null,
      sliderValEl: null,
      prevBtnEl: null,
      nextBtnEl: null,
      loaderEl: null,
      toastEl: null,
      recommendBtnEl: null,
      fullscreenBtnEl: null,
      keepNavBtnEl: null
    },
    toastTimer: null,
    noPhotoNoticeTimer: null,
    postNavTimer: null,
    autoOpenPollTimer: null,
    quickLauncherTimer: null,
    resizeRafId: null,
    recommendTimers: [],
    recommendUnlockTimer: null,
    // Immersion & UI Auto-Hide
    idleTimer: null,
    paddingSaveTimer: null,
    fullscreenFallbackTimer: null,
    autoHideUi: true,
    autoFullscreen: false,
    keepNavButtonsOnHide: true,
    isUiHidden: false,
    isFullscreenMode: false,
    isFullscreenPaddingZero: false,
    // Zoom & Pan
    zoom: {
      scale: 1,
      panX: 0,
      panY: 0,
      isDragging: false,
      pendingDragRelease: false,
      startX: 0,
      startY: 0,
      transformRafId: null,
      suppressNextBackdropClick: false,
      suppressClickTimer: null
    }
  };

  // src/parser/image_parser.js
  var EXCLUDED_CONTAINER_SELECTORS = [
    ".comment_box",
    ".comment_wrap",
    ".cmt_list",
    ".reply_box",
    ".btn_box",
    ".rcmd_box",
    ".dc_allbanner",
    ".con_banner",
    "#right_box",
    ".side_box",
    ".gall_list",
    ".recommend_box",
    ".pop_info",
    ".attached_file",
    ".option_box",
    ".written_dccon",
    "#ad_nv_slot",
    ".ad_box",
    "header",
    "footer",
    ".gnb",
    ".lnb",
    "#disagall-viewer-overlay",
    ".right_content",
    ".r_timebest",
    ".r_news",
    "aside",
    ".recommend_kapcode",
    ".kap_codeimg",
    ".btn_recommend_box",
    ".appending_file_box"
  ].join(", ");
  var PRIMARY_POST_BODY_SELECTORS = [
    ".write_div",
    ".thum-txtin",
    ".us-txt",
    ".usertxt",
    '[id*="write_div"]',
    '[class*="write_div"]'
  ].join(", ");
  var POST_BODY_CONTAINER_SELECTORS = [
    ".write_div",
    ".thum-txtin",
    ".us-txt",
    ".usertxt",
    ".writing_view_box",
    ".gallview_contents",
    ".view_content_wrap",
    ".reading_box",
    ".article-content",
    "#dc_contents",
    '[id*="write_div"]',
    '[class*="write_div"]',
    ".gall_view_box",
    ".view_content",
    ".contents"
  ].join(", ");
  var DEFAULT_ORIGIN = "https://gall.dcinside.com";
  var LAZY_ATTRS = ["data-original", "data-src", "data-url", "data-lazy-src"];
  var LAZY_DATASET_KEYS = ["original", "src", "url"];
  var PLACEHOLDER_URL_SUBSTRINGS = ["gallview_loading", "loading", "blank.gif", "nstatic.dcinside.com"];
  var DC_ICON_URL_SUBSTRINGS = [
    "/dcicon/",
    "/emoticon/",
    "/dccon",
    "dccon.php",
    "nik.gif",
    "fix_nik.gif",
    "bestcon",
    "/btn_",
    "icon_",
    "logo",
    "banner",
    "gallview_loading",
    "nstatic.dcinside.com",
    "kcaptcha"
  ];
  var IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|gif|webp)(\?|$)/i;
  function resolveBaseOrigin() {
    const origin = typeof window !== "undefined" ? window.location?.origin : "";
    if (origin && origin !== "null" && (origin.startsWith("http://") || origin.startsWith("https://"))) {
      return origin;
    }
    return DEFAULT_ORIGIN;
  }
  function getCleanOriginalUrl(url, baseProtocol = typeof window !== "undefined" ? window.location?.protocol : "https:") {
    if (typeof url !== "string" || !url.trim()) return "";
    const trimmed = url.trim();
    const normalized = trimmed.startsWith("//") ? `${baseProtocol || "https:"}${trimmed}` : trimmed;
    try {
      const parsed = new URL(normalized, resolveBaseOrigin());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      parsed.searchParams.delete("s");
      parsed.searchParams.delete("type");
      return parsed.toString();
    } catch (e) {
      return "";
    }
  }
  function isPlaceholderImageUrl(url) {
    return !url || PLACEHOLDER_URL_SUBSTRINGS.some((sub) => url.includes(sub));
  }
  function isImageCandidateUrl(url) {
    return Boolean(url && (url.includes("viewimage.php") || url.includes("dcimg") || url.includes("image") || IMAGE_EXT_REGEX.test(url)));
  }
  function collectImgUrlCandidates(img) {
    const candidates = [];
    for (const attr of LAZY_ATTRS) {
      const val = img.getAttribute?.(attr);
      if (val) candidates.push(val);
    }
    for (const key of LAZY_DATASET_KEYS) {
      const val = img.dataset?.[key];
      if (val) candidates.push(val);
    }
    const rawSrcAttr = img.getAttribute?.("src");
    const hasEmptySrcAttr = typeof rawSrcAttr === "string" && rawSrcAttr.trim() === "";
    if (!hasEmptySrcAttr && img.src) candidates.push(img.src);
    return candidates;
  }
  function getAnchorImageUrl(img) {
    const parentAnchor = img.closest ? img.closest("a") : null;
    if (!parentAnchor || !parentAnchor.href) return "";
    const cleanHref = getCleanOriginalUrl(parentAnchor.href);
    return isImageCandidateUrl(cleanHref) ? cleanHref : "";
  }
  function getBestImgUrl(img) {
    if (!img) return "";
    const cleaned = collectImgUrlCandidates(img).map((raw) => getCleanOriginalUrl(raw)).filter(Boolean);
    const validUrl = cleaned.find((u) => !isPlaceholderImageUrl(u));
    if (validUrl) return validUrl;
    const anchorUrl = getAnchorImageUrl(img);
    if (anchorUrl) return anchorUrl;
    return cleaned[0] || "";
  }
  function hasDcIconAttributes(img) {
    if (!img) return false;
    return Boolean(
      img.classList?.contains("written_dccon") || img.classList?.contains("dccon") || img.classList?.contains("kcaptcha") || img.hasAttribute?.("conalt") || img.hasAttribute?.("detail") || img.dataset?.dcconoverstatus !== void 0 || img.title?.includes("\uAC24\uB85C\uADF8")
    );
  }
  function isDcIconOrUiAsset(img, url) {
    if (!url) return true;
    if (DC_ICON_URL_SUBSTRINGS.some((sub) => url.includes(sub))) return true;
    return hasDcIconAttributes(img);
  }
  function isPostBodyImage(img, resolvedUrl = null) {
    if (!img || img.tagName !== "IMG") return false;
    if (img.closest && img.closest(EXCLUDED_CONTAINER_SELECTORS)) return false;
    const url = resolvedUrl ?? getBestImgUrl(img);
    if (isDcIconOrUiAsset(img, url)) return false;
    if (img.closest && img.closest(POST_BODY_CONTAINER_SELECTORS)) return true;
    return Boolean(
      url.includes("viewimage.php") || url.includes("dcimg") || url.includes("dccdn") || url.includes("upload") || url.includes("image.dcinside") || IMAGE_EXT_REGEX.test(url)
    );
  }
  function extractImagesFromElements(imageElements = [], seenUrls = /* @__PURE__ */ new Set()) {
    const results = [];
    for (const img of imageElements) {
      const cleanUrl = getBestImgUrl(img);
      if (!cleanUrl || seenUrls.has(cleanUrl) || !isPostBodyImage(img, cleanUrl)) continue;
      seenUrls.add(cleanUrl);
      results.push({ url: cleanUrl, element: img, alt: img.alt || "\uB514\uC2DC \uAC24\uB7EC\uB9AC \uBCF8\uBB38 \uC774\uBBF8\uC9C0" });
    }
    return results;
  }
  function isNestedContainer(container, containerSet) {
    let parent = container.parentElement;
    while (parent) {
      if (containerSet.has(parent)) return true;
      parent = parent.parentElement;
    }
    return false;
  }
  function selectTopPostBodyContainers(root, selector) {
    const rawContainers = Array.from(root.querySelectorAll(selector)).filter((c) => !c.closest || !c.closest(EXCLUDED_CONTAINER_SELECTORS));
    const containerSet = new Set(rawContainers);
    return rawContainers.filter((c) => !isNestedContainer(c, containerSet));
  }
  function extractPostImages(root = typeof document !== "undefined" ? document : null) {
    if (!root || !root.querySelectorAll) return [];
    const seenUrls = /* @__PURE__ */ new Set();
    const collected = [];
    let containers = selectTopPostBodyContainers(root, PRIMARY_POST_BODY_SELECTORS);
    if (containers.length === 0) {
      containers = selectTopPostBodyContainers(root, POST_BODY_CONTAINER_SELECTORS);
    }
    for (const container of containers) {
      collected.push(...extractImagesFromElements(container.querySelectorAll("img"), seenUrls));
    }
    if (containers.length === 0 && collected.length === 0) {
      collected.push(...extractImagesFromElements(root.querySelectorAll("img"), seenUrls));
    }
    return collected;
  }

  // src/ui/dom_guards.js
  var NON_TEXT_INPUT_TYPES = /* @__PURE__ */ new Set([
    "range",
    "checkbox",
    "radio",
    "button",
    "submit",
    "reset",
    "color",
    "file",
    "hidden"
  ]);
  function isEditableTarget(target) {
    if (!target) return false;
    const tag = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
    if (tag === "INPUT") {
      const inputType = typeof target.type === "string" ? target.type.toLowerCase() : "text";
      return !NON_TEXT_INPUT_TYPES.has(inputType);
    }
    return tag === "TEXTAREA" || tag === "SELECT" || Boolean(target.isContentEditable);
  }
  function isExternalModalOpen() {
    if (typeof document === "undefined" || typeof document.querySelector !== "function") {
      return false;
    }
    const openModal = document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]');
    if (!openModal) return false;
    const { overlayEl } = state.elements;
    return !overlayEl || typeof overlayEl.contains === "function" && !overlayEl.contains(openModal);
  }

  // src/ui/no_photo_notice.js
  var activeNoticeCleanup = null;
  function clearNoPhotoNoticeTimer() {
    if (state.noPhotoNoticeTimer === null) return;
    clearTimeout(state.noPhotoNoticeTimer);
    state.noPhotoNoticeTimer = null;
  }
  function buildNoPhotoNoticeHtml() {
    return `
    <div class="disagall-notice-content">
      <span class="disagall-notice-icon">\u{1F4F7}</span>
      <span class="disagall-notice-text">\uBCF8\uBB38\uC5D0 \uC0AC\uC9C4\uC774 \uC5C6\uB294 \uAE00\uC785\uB2C8\uB2E4. (\uC0AC\uC9C4 \uD0ED \uBBF8\uC801\uC6A9)</span>
    </div>
    <div class="disagall-notice-btns">
      <button id="disagall-notice-prev" class="disagall-notice-btn" title="\uC774\uC804 \uAE00 (\u2191 / W)">\u2191 \uC774\uC804 \uAE00</button>
      <button id="disagall-notice-next" class="disagall-notice-btn" title="\uB2E4\uC74C \uAE00 (\u2193 / S)">\u2193 \uB2E4\uC74C \uAE00</button>
      <button id="disagall-notice-close" class="disagall-notice-btn close" title="\uB2EB\uAE30 (ESC)">\u2715</button>
    </div>
  `;
  }
  function shouldIgnoreNoticeKey(e) {
    if (!e || e.repeat) return true;
    if (e.ctrlKey || e.metaKey || e.altKey) return true;
    const { overlayEl } = state.elements;
    if (overlayEl?.classList?.contains("active")) return true;
    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    if (isEditableTarget(e.target) || isEditableTarget(activeEl)) return true;
    return isExternalModalOpen();
  }
  function resolveNoticeKeyAction(e) {
    if (["ArrowUp", "w", "W"].includes(e.key) || e.code === "KeyW") return "up";
    if (["ArrowDown", "s", "S"].includes(e.key) || e.code === "KeyS") return "down";
    if (e.key === "Escape") return "dismiss";
    return null;
  }
  function createNoticeKeyHandler(dismissNotice, onNavigatePost) {
    return (e) => {
      if (shouldIgnoreNoticeKey(e)) return;
      const action = resolveNoticeKeyAction(e);
      if (!action) return;
      if (typeof e.preventDefault === "function") e.preventDefault();
      if (typeof e.stopPropagation === "function") e.stopPropagation();
      dismissNotice();
      if (action !== "dismiss" && typeof onNavigatePost === "function") {
        onNavigatePost(action);
      }
    };
  }
  function bindNoticeButtons(noticeEl, dismissNotice, onNavigatePost) {
    const navigateFromNotice = (direction) => {
      dismissNotice();
      if (typeof onNavigatePost === "function") {
        onNavigatePost(direction);
      }
    };
    const prevBtn = noticeEl.querySelector?.("#disagall-notice-prev");
    const nextBtn = noticeEl.querySelector?.("#disagall-notice-next");
    const closeBtn = noticeEl.querySelector?.("#disagall-notice-close");
    if (prevBtn) prevBtn.addEventListener("click", () => navigateFromNotice("up"));
    if (nextBtn) nextBtn.addEventListener("click", () => navigateFromNotice("down"));
    if (closeBtn) closeBtn.addEventListener("click", dismissNotice);
  }
  function scheduleNoPhotoNoticeTimer(dismissNotice) {
    let fired = false;
    const timerId = setTimeout(() => {
      fired = true;
      dismissNotice();
    }, CONFIG.NO_PHOTO_NOTICE_DURATION);
    state.noPhotoNoticeTimer = fired ? null : timerId;
  }
  function dismissNoPhotoNotice() {
    if (activeNoticeCleanup) {
      const cleanup = activeNoticeCleanup;
      activeNoticeCleanup = null;
      cleanup();
    }
    clearNoPhotoNoticeTimer();
    if (typeof document !== "undefined" && typeof document.getElementById === "function") {
      const existingEl = document.getElementById("disagall-no-photo-notice");
      if (existingEl && typeof existingEl.remove === "function") {
        existingEl.remove();
      }
    }
  }
  function canMountNoPhotoNotice() {
    return typeof document !== "undefined" && typeof document.createElement === "function" && Boolean(document.body) && typeof document.body.appendChild === "function";
  }
  function mountNoPhotoNoticeElement() {
    const noticeEl = document.createElement("div");
    noticeEl.id = "disagall-no-photo-notice";
    noticeEl.className = "disagall-no-photo-notice";
    noticeEl.innerHTML = buildNoPhotoNoticeHtml();
    document.body.appendChild(noticeEl);
    return noticeEl;
  }
  function createNoticeDismissHandler(noticeEl, keyHandlerRef) {
    let isDismissed = false;
    return function dismissNotice() {
      if (isDismissed) return;
      isDismissed = true;
      if (activeNoticeCleanup === dismissNotice) activeNoticeCleanup = null;
      clearNoPhotoNoticeTimer();
      const handleNoticeKey = keyHandlerRef?.current;
      if (handleNoticeKey && typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("keydown", handleNoticeKey);
      }
      if (noticeEl && typeof noticeEl.remove === "function") noticeEl.remove();
    };
  }
  function showNoPhotoNotice(onNavigatePost) {
    dismissNoPhotoNotice();
    if (!canMountNoPhotoNotice()) return;
    const noticeEl = mountNoPhotoNoticeElement();
    const keyHandlerRef = { current: null };
    const dismissNotice = createNoticeDismissHandler(noticeEl, keyHandlerRef);
    keyHandlerRef.current = createNoticeKeyHandler(dismissNotice, onNavigatePost);
    activeNoticeCleanup = dismissNotice;
    bindNoticeButtons(noticeEl, dismissNotice, onNavigatePost);
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("keydown", keyHandlerRef.current);
    }
    scheduleNoPhotoNoticeTimer(dismissNotice);
  }

  // src/ui/overlay_template.js
  function buildHeaderLeftHtml() {
    return `
      <div class="disagall-header-left">
        <div class="disagall-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" ry="3"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
          </svg>
          \uB514\uC2DC \uC0AC\uC9C4 \uBDF0\uC5B4
        </div>
        <div class="disagall-counter" id="disagall-counter">1 / 1</div>
        <div class="disagall-info-badge" id="disagall-info-badge">\uD654\uBA74 \uB9DE\uCDA4</div>
      </div>`;
  }
  function buildHeaderCenterHtml() {
    return `
      <div class="disagall-header-center">
        <div class="disagall-padding-control">
          <span class="disagall-slider-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <rect x="7" y="7" width="10" height="10" rx="1" ry="1"></rect>
            </svg>
            \uC5EC\uBC31(\uD328\uB529):
          </span>
          <input type="range" class="disagall-slider" id="disagall-slider" min="0" max="100" value="${state.currentPadding}">
          <span class="disagall-padding-val" id="disagall-slider-val">${state.currentPadding}px</span>
        </div>
      </div>`;
  }
  function buildHeaderRightHtml() {
    return `
      <div class="disagall-header-right">
        <button class="disagall-btn disagall-btn-recommend" id="disagall-btn-recommend" title="\uAC1C\uB150\uAE00 \uCD94\uCC9C (\uB2E8\uCD95\uD0A4: R)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
          </svg>
          <span>\uAC1C\uCD94</span>
        </button>
        <button class="disagall-btn disagall-btn-keep-nav" id="disagall-btn-keep-nav" title="UI \uC228\uAE40 \uC2DC \uC0AC\uC9C4 \uB118\uAE40 \uBC84\uD2BC \uC720\uC9C0 \uCF1C\uC9D0 (\uD074\uB9AD\uD558\uC5EC \uB044\uAE30)" aria-pressed="true">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 18 3 12 9 6"></polyline>
            <polyline points="15 6 21 12 15 18"></polyline>
          </svg>
          <span>\uB118\uAE40 \uC720\uC9C0</span>
        </button>
        <button class="disagall-btn disagall-btn-fullscreen" id="disagall-btn-fullscreen" title="\uC804\uCCB4\uD654\uBA74 \uC804\uD658 (\uB2E8\uCD95\uD0A4: F)" aria-pressed="false">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 3 21 3 21 9"></polyline>
            <polyline points="9 21 3 21 3 15"></polyline>
            <line x1="21" y1="3" x2="14" y2="10"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
          <span>\uC804\uCCB4\uD654\uBA74</span>
        </button>
        <button class="disagall-btn disagall-btn-close" id="disagall-close-btn" title="\uB2EB\uAE30 (ESC)">\u2715 \uB2EB\uAE30</button>
      </div>`;
  }
  function buildOverlayHeaderHtml() {
    return `
    <div class="disagall-header">
${buildHeaderLeftHtml()}
${buildHeaderCenterHtml()}
${buildHeaderRightHtml()}
    </div>`;
  }
  function buildOverlayStageHtml() {
    return `
    <div class="disagall-stage" id="disagall-stage">
      <div class="disagall-nav-btn disagall-nav-btn-prev" id="disagall-prev-btn" title="\uC774\uC804 \uC774\uBBF8\uC9C0 (\u2190)">
        <svg viewBox="0 0 24 24"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
        <span class="disagall-nav-hint">\u2190</span>
      </div>

      <div class="disagall-loader" id="disagall-loader">
        <div class="disagall-spinner"></div>
        <span>\uACE0\uD654\uC9C8 \uC6D0\uBCF8 \uB85C\uB529 \uC911...</span>
      </div>

      <div class="disagall-img-wrapper" id="disagall-img-wrapper">
        <img class="disagall-img" id="disagall-main-img" src="" alt="\uD655\uB300 \uBDF0\uC5B4 \uC774\uBBF8\uC9C0" />
      </div>

      <div class="disagall-nav-btn disagall-nav-btn-next" id="disagall-next-btn" title="\uB2E4\uC74C \uC774\uBBF8\uC9C0 (\u2192)">
        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
        <span class="disagall-nav-hint">\u2192</span>
      </div>
    </div>`;
  }
  function buildOverlayFooterHtml() {
    return `
    <div class="disagall-footer">
      <div class="disagall-keyhints">
        <div class="disagall-keyhint"><span class="disagall-kbd">R</span> \uAC1C\uCD94</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">\u2191</span> <span class="disagall-kbd">\u2193</span> \uC774\uC804/\uB2E4\uC74C \uAE00</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">\u2190</span> <span class="disagall-kbd">\u2192</span> \uC774\uC804/\uB2E4\uC74C \uC0AC\uC9C4</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">\uB9C8\uC6B0\uC2A4 \uD720 / \uD2B8\uB799\uD328\uB4DC</span> \uD655\uB300/\uCD95\uC18C</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">\uB4DC\uB798\uADF8</span> \uC0AC\uC9C4 \uC774\uB3D9</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">\uB354\uBE14\uD074\uB9AD</span> \uD655\uB300 \uB9AC\uC14B</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">H</span> UI\uC228\uAE40</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">F</span> \uC804\uCCB4\uD654\uBA74</div>
        <div class="disagall-keyhint"><span class="disagall-kbd">ESC</span> \uB2EB\uAE30</div>
      </div>
    </div>`;
  }
  function buildOverlayHtml() {
    return `${buildOverlayHeaderHtml()}
${buildOverlayStageHtml()}

    <div class="disagall-toast" id="disagall-toast"></div>
${buildOverlayFooterHtml()}
  `;
  }

  // src/ui/overlay.js
  var MIN_VIEWPORT_SIZE = 100;
  var DEFAULT_HEADER_HEIGHT = 52;
  var DEFAULT_FOOTER_HEIGHT = 38;
  function formatImageOrientationLabel(nw, nh) {
    return nh >= nw ? `\uC138\uB85C \uC0AC\uC9C4 (${nw}x${nh})` : `\uAC00\uB85C \uC0AC\uC9C4 (${nw}x${nh})`;
  }
  function cacheOverlayElements() {
    state.elements.overlayEl = document.getElementById("disagall-viewer-overlay");
    state.elements.stageEl = document.getElementById("disagall-stage");
    state.elements.mainImgEl = document.getElementById("disagall-main-img");
    state.elements.counterEl = document.getElementById("disagall-counter");
    state.elements.infoBadgeEl = document.getElementById("disagall-info-badge");
    state.elements.sliderEl = document.getElementById("disagall-slider");
    state.elements.sliderValEl = document.getElementById("disagall-slider-val");
    state.elements.prevBtnEl = document.getElementById("disagall-prev-btn");
    state.elements.nextBtnEl = document.getElementById("disagall-next-btn");
    state.elements.loaderEl = document.getElementById("disagall-loader");
    state.elements.toastEl = document.getElementById("disagall-toast");
    state.elements.recommendBtnEl = document.getElementById("disagall-btn-recommend");
    state.elements.keepNavBtnEl = document.getElementById("disagall-btn-keep-nav");
    state.elements.fullscreenBtnEl = document.getElementById("disagall-btn-fullscreen");
  }
  function isUiHiddenState(overlayEl) {
    if (state.isUiHidden) return true;
    if (!overlayEl || !overlayEl.classList) return false;
    return overlayEl.classList.contains("disagall-idle") || overlayEl.classList.contains("disagall-ui-hidden");
  }
  function getOverlayChromeHeights(overlayEl) {
    if (isUiHiddenState(overlayEl)) {
      return { headerHeight: 0, footerHeight: 0 };
    }
    const hasQuery = overlayEl && typeof overlayEl.querySelector === "function";
    const headerEl = hasQuery ? overlayEl.querySelector(".disagall-header") : null;
    const footerEl = hasQuery ? overlayEl.querySelector(".disagall-footer") : null;
    return {
      headerHeight: headerEl && headerEl.offsetHeight ? headerEl.offsetHeight : DEFAULT_HEADER_HEIGHT,
      footerHeight: footerEl && footerEl.offsetHeight ? footerEl.offsetHeight : DEFAULT_FOOTER_HEIGHT
    };
  }
  function resolveStageElement(overlayEl) {
    if (state.elements.stageEl) return state.elements.stageEl;
    if (overlayEl && typeof overlayEl.querySelector === "function") {
      return overlayEl.querySelector("#disagall-stage") || overlayEl.querySelector(".disagall-stage");
    }
    return typeof document !== "undefined" ? document.getElementById("disagall-stage") : null;
  }
  function applyStageChromePadding(overlayEl) {
    const heights = getOverlayChromeHeights(overlayEl);
    const stageEl = resolveStageElement(overlayEl);
    if (stageEl && stageEl.style) {
      stageEl.style.paddingTop = `${heights.headerHeight}px`;
      stageEl.style.paddingBottom = `${heights.footerHeight}px`;
    }
    return heights;
  }
  function getEffectivePadding() {
    return state.isFullscreenMode && state.isFullscreenPaddingZero ? 0 : state.currentPadding;
  }
  function syncPaddingSliderUi() {
    const displayPadding = getEffectivePadding();
    const { sliderEl, sliderValEl } = state.elements;
    if (sliderEl) sliderEl.value = displayPadding;
    if (sliderValEl) sliderValEl.textContent = `${displayPadding}px`;
  }
  function syncKeepNavUi() {
    const { overlayEl } = state.elements;
    const enabled = Boolean(state.keepNavButtonsOnHide);
    if (overlayEl && overlayEl.classList) {
      overlayEl.classList.toggle("disagall-keep-nav-on-hide", enabled);
    }
    const keepNavBtnEl = state.elements.keepNavBtnEl || (overlayEl && typeof document !== "undefined" ? document.getElementById("disagall-btn-keep-nav") : null);
    if (!keepNavBtnEl) return;
    if (keepNavBtnEl.classList) keepNavBtnEl.classList.toggle("active", enabled);
    if (typeof keepNavBtnEl.setAttribute === "function") {
      keepNavBtnEl.setAttribute("aria-pressed", enabled ? "true" : "false");
    }
    keepNavBtnEl.title = enabled ? "UI \uC228\uAE40 \uC2DC \uC0AC\uC9C4 \uB118\uAE40 \uBC84\uD2BC \uC720\uC9C0 \uCF1C\uC9D0 (\uD074\uB9AD\uD558\uC5EC \uB044\uAE30)" : "UI \uC228\uAE40 \uC2DC \uC0AC\uC9C4 \uB118\uAE40 \uBC84\uD2BC \uC720\uC9C0 \uAEBC\uC9D0 (\uD074\uB9AD\uD558\uC5EC \uCF1C\uAE30)";
  }
  function applyFittedImageDimensions(mainImgEl, nw, nh, headerHeight, footerHeight) {
    const effectivePadding = getEffectivePadding();
    const availableHeight = Math.max(MIN_VIEWPORT_SIZE, window.innerHeight - headerHeight - footerHeight - effectivePadding * 2);
    const availableWidth = Math.max(MIN_VIEWPORT_SIZE, window.innerWidth - effectivePadding * 2);
    const scale = Math.min(availableWidth / nw, availableHeight / nh);
    mainImgEl.style.maxWidth = `${Math.round(nw * scale)}px`;
    mainImgEl.style.maxHeight = `${Math.round(nh * scale)}px`;
    mainImgEl.style.width = "100%";
    mainImgEl.style.height = "100%";
  }
  function updateOrientationUi(mainImgEl, infoBadgeEl, nw, nh) {
    const isPortrait = nh >= nw;
    if (infoBadgeEl) {
      infoBadgeEl.textContent = formatImageOrientationLabel(nw, nh);
    }
    mainImgEl.classList.toggle("portrait", isPortrait);
    mainImgEl.classList.toggle("landscape", !isPortrait);
  }
  function applyFittingAndPadding() {
    const { mainImgEl, overlayEl, infoBadgeEl } = state.elements;
    if (!mainImgEl || !mainImgEl.naturalWidth || !mainImgEl.naturalHeight) return;
    const nw = mainImgEl.naturalWidth;
    const nh = mainImgEl.naturalHeight;
    const { headerHeight, footerHeight } = applyStageChromePadding(overlayEl);
    applyFittedImageDimensions(mainImgEl, nw, nh, headerHeight, footerHeight);
    updateOrientationUi(mainImgEl, infoBadgeEl, nw, nh);
  }
  var toastSeq = 0;
  var activeToastTag = null;
  function dismissViewerToast(onlyTag = null) {
    if (onlyTag && activeToastTag !== onlyTag) return;
    toastSeq += 1;
    activeToastTag = null;
    if (state.toastTimer !== null) {
      clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    const { toastEl } = state.elements;
    if (toastEl && toastEl.classList) {
      toastEl.classList.remove("show", "disagall-toast-compact");
    }
  }
  function showViewerToast(message, duration = CONFIG.TOAST_DURATION, options = {}) {
    const { toastEl } = state.elements;
    if (!toastEl) return;
    if (state.toastTimer !== null) clearTimeout(state.toastTimer);
    const seq = ++toastSeq;
    let fired = false;
    activeToastTag = options?.tag ?? null;
    toastEl.textContent = message;
    const isCompact = Boolean(options?.compact);
    if (toastEl.classList) {
      if (typeof toastEl.classList.toggle === "function") {
        toastEl.classList.toggle("disagall-toast-compact", isCompact);
      } else {
        toastEl.classList[isCompact ? "add" : "remove"]("disagall-toast-compact");
      }
      toastEl.classList.add("show");
    }
    const timerId = setTimeout(() => {
      fired = true;
      if (seq !== toastSeq) return;
      state.toastTimer = null;
      activeToastTag = null;
      if (toastEl && toastEl.classList) {
        toastEl.classList.remove("show", "disagall-toast-compact");
      }
    }, duration);
    state.toastTimer = fired ? null : timerId;
  }

  // src/parser/post_navigator.js
  var ALLOWED_NAV_SCHEMES = /* @__PURE__ */ new Set(["http", "https", "file"]);
  var EXCLUDED_CLASS_TOKENS = ["notice", "ad", "adv", "ads", "adsense", "survey"];
  var EXCLUDED_MARKER_SELECTOR = ".sp-notice, .sp-ad, .sp-survey, .icon_notice, .icon_ad, .icon_survey";
  var EXCLUDED_NUM_TEXTS = /* @__PURE__ */ new Set(["-", "\uACF5\uC9C0", "\uC124\uBB38"]);
  var EXCLUDED_SUBJECT_TEXTS = /* @__PURE__ */ new Set(["\uACF5\uC9C0", "AD", "\uC124\uBB38"]);
  var PHOTO_ICON_SELECTOR = '.icon_pic, .icon_recomimg, .icon_img.icon_pic, .icon_img.icon_recomimg, [class*="icon_pic"], em.icon_pic, em.icon_recomimg, .sp-lst-img, .sp-photo, [class*="sp-lst-img"], [class*="ico_pic"]';
  var NON_PHOTO_ICON_TOKENS = ["icon_txt", "recomtxt", "movie", "recomovie", "vote", "voice", "survey", "notice", "ad"];
  var NAV_UNAVAILABLE_MESSAGE = "\uC774\uB3D9\uD560 \uC218 \uC788\uB294 \uAC8C\uC2DC\uAE00 \uBAA9\uB85D\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.";
  function getClassNameString(el) {
    if (typeof el?.className === "string") return el.className;
    if (typeof el?.className?.baseVal === "string") return el.className.baseVal;
    return "";
  }
  function getTrimmedText(el) {
    return typeof el?.textContent === "string" ? el.textContent.trim() : "";
  }
  function queryPostTitleLink(row) {
    return row?.querySelector?.(".gall_tit a:not(.reply_numbox)") || row?.querySelector?.("a") || null;
  }
  function getDefaultOrigin() {
    if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
      return window.location.origin;
    }
    return "https://gall.dcinside.com";
  }
  function resolveNavigationBaseUrl(baseUrl) {
    const candidates = [
      baseUrl,
      typeof window !== "undefined" ? window.location?.href : null,
      typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null" ? window.location.origin : null,
      "https://gall.dcinside.com/"
    ];
    for (const candidate of candidates) {
      if (typeof candidate !== "string" || !candidate.trim()) continue;
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol === "file:" || parsed.origin && parsed.origin !== "null") {
          return parsed.href;
        }
      } catch (e) {
      }
    }
    return "https://gall.dcinside.com/";
  }
  function extractPostNo(url, origin = getDefaultOrigin()) {
    if (typeof url !== "string" || !url) return null;
    const baseOrigin = origin && origin !== "null" ? origin : "https://gall.dcinside.com";
    try {
      const parsed = new URL(url, baseOrigin);
      const no = parsed.searchParams.get("no");
      if (no) return no;
      const match = parsed.pathname.match(/\/(\d+)\/?$/);
      if (match) return match[1];
    } catch (e) {
      const match = url.match(/[?&]no=(\d+)/) || url.match(/\/(\d+)(?:\/?(?:[?#].*)?)$/);
      if (match) return match[1];
    }
    return null;
  }
  function isSafeNavigationHref(rawHref, baseUrl) {
    if (typeof rawHref !== "string") return false;
    const trimmed = rawHref.trim();
    if (!trimmed || trimmed === "#") return false;
    const normalized = trimmed.replace(/[\u0000-\u0020]+/g, "");
    if (!normalized || normalized === "#") return false;
    if (/^(?:\/\/|\\|\/\\)/.test(normalized)) return false;
    const schemeMatch = normalized.match(/^([a-z][a-z0-9+.-]*):/i);
    if (schemeMatch && !ALLOWED_NAV_SCHEMES.has(schemeMatch[1].toLowerCase())) {
      return false;
    }
    const resolvedBase = resolveNavigationBaseUrl(baseUrl);
    try {
      const baseParsed = new URL(resolvedBase);
      const parsed = new URL(trimmed, baseParsed);
      const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();
      if (!ALLOWED_NAV_SCHEMES.has(scheme)) return false;
      if (scheme === "file") {
        return baseParsed.protocol === "file:";
      }
      if (parsed.origin === baseParsed.origin) return true;
      const hostname = parsed.hostname.toLowerCase();
      return hostname === "dcinside.com" || hostname.endsWith(".dcinside.com");
    } catch (e) {
      return false;
    }
  }
  function isSafePostLink(link, baseUrl) {
    if (!link || !link.href) return false;
    const rawAttr = typeof link.getAttribute === "function" ? link.getAttribute("href") : null;
    if (rawAttr !== null && rawAttr !== void 0 && !isSafeNavigationHref(rawAttr, baseUrl)) {
      return false;
    }
    return isSafeNavigationHref(link.href, baseUrl);
  }
  function hasClassToken(el, token) {
    if (!el) return false;
    if (el.classList && typeof el.classList.contains === "function" && el.classList.contains(token)) {
      return true;
    }
    const cls = getClassNameString(el);
    return cls ? cls.split(/[\s>]+/).includes(token) : false;
  }
  function isExcludedPostElement(el, numText = "", subjectText = "") {
    if (!el) return true;
    if (getClassNameString(el).toLowerCase().includes("notice")) return true;
    if (EXCLUDED_CLASS_TOKENS.some((token) => hasClassToken(el, token))) return true;
    if (el.querySelector && el.querySelector(EXCLUDED_MARKER_SELECTOR)) return true;
    return EXCLUDED_NUM_TEXTS.has(numText) || EXCLUDED_SUBJECT_TEXTS.has(subjectText);
  }
  function isDesktopPostRowValid(tr, currentPostNo, baseUrl) {
    if (!tr) return false;
    const titLink = queryPostTitleLink(tr);
    if (!isSafePostLink(titLink, baseUrl)) return false;
    const numText = getTrimmedText(tr.querySelector?.(".gall_num"));
    const subjectText = getTrimmedText(tr.querySelector?.(".gall_subject"));
    if (isExcludedPostElement(tr, numText, subjectText)) return false;
    const postNoOrigin = baseUrl ? resolveNavigationBaseUrl(baseUrl) : getDefaultOrigin();
    const isCurrentPost = hasClassToken(tr, "crt") || getClassNameString(tr).includes("crt") || Boolean(tr.querySelector?.(".crt_icon")) || Boolean(currentPostNo && (tr.dataset?.no === currentPostNo || extractPostNo(titLink.href, postNoOrigin) === currentPostNo));
    if (isCurrentPost) return true;
    return Boolean(numText) && !isNaN(Number(numText));
  }
  function isMobilePostItemValid(li, baseUrl) {
    if (!li) return false;
    const link = li.querySelector?.("a");
    if (!isSafePostLink(link, baseUrl)) return false;
    const numText = getTrimmedText(li.querySelector?.(".gall_num"));
    const subjectText = getTrimmedText(li.querySelector?.(".gall_subject, .subject-txt"));
    return !isExcludedPostElement(li, numText, subjectText);
  }
  function getValidPostRows(currentPostNo, root = typeof document !== "undefined" ? document : null, baseUrl) {
    if (!root || !root.querySelectorAll) return [];
    const tableRows = Array.from(root.querySelectorAll("table.gall_list tbody tr.ub-content, .gall_listwrap table tbody tr.ub-content"));
    if (tableRows.length > 0) {
      return tableRows.filter((tr) => isDesktopPostRowValid(tr, currentPostNo, baseUrl));
    }
    const mobileItems = Array.from(root.querySelectorAll(".gall-detail-lst li, .gall-thum-btm li"));
    return mobileItems.filter((li) => isMobilePostItemValid(li, baseUrl));
  }
  function findCurrentPostRowIndex(validRows, currentPostNo, baseUrl) {
    const postNoOrigin = baseUrl ? resolveNavigationBaseUrl(baseUrl) : getDefaultOrigin();
    return validRows.findIndex((row) => {
      if (hasClassToken(row, "crt") || getClassNameString(row).includes("crt") || row.querySelector?.(".crt_icon")) {
        return true;
      }
      if (!currentPostNo) return false;
      if (row.dataset?.no === currentPostNo) return true;
      if (getTrimmedText(row.querySelector?.(".gall_num")) === currentPostNo) return true;
      const titLink = queryPostTitleLink(row);
      return Boolean(titLink && extractPostNo(titLink.href, postNoOrigin) === currentPostNo);
    });
  }
  function hasPhotoAttachment(row) {
    if (!row) return false;
    if (getTrimmedText(row.querySelector?.(".gall_subject")).includes("\uC0AC\uC9C4")) {
      return true;
    }
    if (row.querySelector?.(PHOTO_ICON_SELECTOR)) {
      return true;
    }
    const anyImgIcon = row.querySelector?.(".icon_img");
    if (!anyImgIcon) return false;
    const cls = getClassNameString(anyImgIcon).toLowerCase();
    return !NON_PHOTO_ICON_TOKENS.some((token) => cls.includes(token));
  }
  function createUnavailableResult(error) {
    return {
      ok: false,
      status: "unavailable",
      error,
      message: NAV_UNAVAILABLE_MESSAGE
    };
  }
  function findTargetPostIndex(validRows, currentIdx, step, preferPhotos) {
    const nextIdx = currentIdx + step;
    if (nextIdx < 0 || nextIdx >= validRows.length) {
      return { targetIdx: -1, hasPhoto: false };
    }
    if (!preferPhotos) {
      return { targetIdx: nextIdx, hasPhoto: hasPhotoAttachment(validRows[nextIdx]) };
    }
    for (let idx = nextIdx; idx >= 0 && idx < validRows.length; idx += step) {
      if (hasPhotoAttachment(validRows[idx])) {
        return { targetIdx: idx, hasPhoto: true };
      }
    }
    return { targetIdx: nextIdx, hasPhoto: false };
  }
  function buildFoundPostResult(targetRow, hasPhoto = hasPhotoAttachment(targetRow), baseUrl) {
    const targetLink = queryPostTitleLink(targetRow);
    if (!targetLink || !isSafePostLink(targetLink, baseUrl)) {
      return createUnavailableResult("unsafe_url");
    }
    const targetTitle = getTrimmedText(targetLink).replace(/\s+/g, " ");
    return {
      ok: true,
      status: "found",
      url: targetLink.href,
      title: targetTitle,
      hasPhoto
    };
  }
  function getAdjacentPostUrl(direction, preferPhotos = true, currentUrl = typeof window !== "undefined" ? window.location?.href : "", root = typeof document !== "undefined" ? document : null) {
    if (direction !== "up" && direction !== "down") {
      return createUnavailableResult("invalid_direction");
    }
    const baseUrl = typeof currentUrl === "string" && currentUrl.trim() ? currentUrl : void 0;
    const currentPostNo = extractPostNo(currentUrl, baseUrl ? resolveNavigationBaseUrl(baseUrl) : getDefaultOrigin());
    const validRows = getValidPostRows(currentPostNo, root, baseUrl);
    if (validRows.length === 0) return createUnavailableResult("no_list");
    const currentIdx = findCurrentPostRowIndex(validRows, currentPostNo, baseUrl);
    if (currentIdx === -1) return createUnavailableResult("current_not_found");
    const step = direction === "up" ? -1 : 1;
    const { targetIdx, hasPhoto } = findTargetPostIndex(validRows, currentIdx, step, preferPhotos);
    if (targetIdx < 0 || targetIdx >= validRows.length) {
      return direction === "up" ? { ok: false, status: "boundary", error: "top", message: "\uBAA9\uB85D\uC758 \uAC00\uC7A5 \uCD5C\uC2E0 \uAE00\uC785\uB2C8\uB2E4." } : { ok: false, status: "boundary", error: "bottom", message: "\uBAA9\uB85D\uC758 \uB9C8\uC9C0\uB9C9 \uAE00\uC785\uB2C8\uB2E4." };
    }
    return buildFoundPostResult(validRows[targetIdx], hasPhoto, baseUrl);
  }

  // src/controller/post_nav_controller.js
  var postNavSeq = 0;
  var autoOpenPollSeq = 0;
  var postNavCallbacks = {
    onOpenViewer: () => {
    },
    onPreloadAndCollect: () => state.postImages
  };
  function setPostNavCallbacks(callbacks = {}) {
    postNavCallbacks = { ...postNavCallbacks, ...callbacks };
  }
  function withAutoOpenStorage(method, ...args) {
    try {
      if (typeof sessionStorage !== "undefined" && typeof sessionStorage[method] === "function") {
        return sessionStorage[method](CONFIG.STORAGE_KEY_AUTO_OPEN, ...args);
      }
    } catch (e) {
    }
    return null;
  }
  function cancelPendingPostNavigation() {
    postNavSeq += 1;
    if (state.postNavTimer === null) return false;
    clearTimeout(state.postNavTimer);
    state.postNavTimer = null;
    withAutoOpenStorage("removeItem");
    return true;
  }
  function clearAutoOpenPollTimer() {
    autoOpenPollSeq += 1;
    if (state.autoOpenPollTimer === null) return false;
    clearInterval(state.autoOpenPollTimer);
    state.autoOpenPollTimer = null;
    return true;
  }
  function buildNavigateToastMessage(direction, result) {
    const label = direction === "up" ? "\uC704\uCABD \uCD5C\uC2E0 \uAE00" : "\uC544\uB798\uCABD \uC774\uC804 \uAE00";
    const photoHint = result.hasPhoto ? " \u{1F4F7}" : "";
    const titleHint = result.title ? ` (${result.title.length > 12 ? result.title.slice(0, 12) + "..." : result.title})` : "";
    return `${label}\uB85C \uC774\uB3D9 \uC911...${photoHint}${titleHint}`;
  }
  function navigatePost(direction) {
    cancelPendingPostNavigation();
    const result = getAdjacentPostUrl(direction);
    if (!result || !result.ok || result.status !== "found") {
      showViewerToast(result?.message || "\uC774\uB3D9\uD560 \uC218 \uC788\uB294 \uAC8C\uC2DC\uAE00 \uBAA9\uB85D\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
      return;
    }
    if (!result.url || !isSafeNavigationHref(result.url)) return;
    showViewerToast(buildNavigateToastMessage(direction, result));
    withAutoOpenStorage("setItem", "1");
    const token = postNavSeq;
    let fired = false;
    const timerId = setTimeout(() => {
      fired = true;
      if (token !== postNavSeq) return;
      state.postNavTimer = null;
      if (typeof window !== "undefined" && window.location) {
        window.location.href = result.url;
      }
    }, CONFIG.POST_NAV_DELAY);
    state.postNavTimer = fired ? null : timerId;
  }
  function stopPollInterval(pollCtx) {
    pollCtx.stopped = true;
    if (pollCtx.timerId !== null) clearInterval(pollCtx.timerId);
  }
  function runAutoOpenPollTick(pollCtx, callbacks) {
    if (pollCtx.token !== autoOpenPollSeq) {
      stopPollInterval(pollCtx);
      return;
    }
    pollCtx.attempts += 1;
    callbacks.onPreloadAndCollect();
    if (state.postImages.length > 0) {
      stopPollInterval(pollCtx);
      clearAutoOpenPollTimer();
      callbacks.onOpenViewer(null, true);
      return;
    }
    if (pollCtx.attempts >= pollCtx.maxAttempts) {
      stopPollInterval(pollCtx);
      clearAutoOpenPollTimer();
      showNoPhotoNotice((dir) => navigatePost(dir));
    }
  }
  function resolveAutoOpenCallbacks(callbacks) {
    if (!callbacks || typeof callbacks !== "object") return postNavCallbacks;
    const hasCustomPreload = typeof callbacks.onPreloadAndCollect === "function";
    const hasCustomOpen = typeof callbacks.onOpenViewer === "function";
    if (!hasCustomPreload && !hasCustomOpen) return postNavCallbacks;
    return { ...postNavCallbacks, ...callbacks };
  }
  function startAutoOpenPolling(callbacks = postNavCallbacks) {
    const resolvedCallbacks = resolveAutoOpenCallbacks(callbacks);
    clearAutoOpenPollTimer();
    const pollCtx = {
      attempts: 0,
      maxAttempts: CONFIG.AUTO_OPEN_MAX_ATTEMPTS,
      token: autoOpenPollSeq,
      stopped: false,
      timerId: null
    };
    pollCtx.timerId = setInterval(() => runAutoOpenPollTick(pollCtx, resolvedCallbacks), CONFIG.AUTO_OPEN_POLL_INTERVAL);
    state.autoOpenPollTimer = pollCtx.stopped ? null : pollCtx.timerId;
  }
  function checkAutoOpen(callbacks = postNavCallbacks) {
    if (withAutoOpenStorage("getItem") !== "1") return;
    withAutoOpenStorage("removeItem");
    startAutoOpenPolling(resolveAutoOpenCallbacks(callbacks));
  }

  // src/ui/zoom_pan.js
  var ZOOM_MIN = 1;
  var ZOOM_MAX = 5;
  var ZOOM_STEP = 0.15;
  var ZOOM_DBLCLICK_SCALE = 2;
  var boundZoomImgEls = /* @__PURE__ */ new WeakSet();
  var isViewerActive = () => Boolean(state.elements.overlayEl?.classList?.contains("active"));
  function cancelZoomRaf() {
    if (state.zoom.transformRafId === null) return;
    cancelAnimationFrame(state.zoom.transformRafId);
    state.zoom.transformRafId = null;
  }
  function clearSuppressBackdropClick() {
    state.zoom.suppressNextBackdropClick = false;
    if (state.zoom.suppressClickTimer === null) return;
    clearTimeout(state.zoom.suppressClickTimer);
    state.zoom.suppressClickTimer = null;
  }
  function armSuppressBackdropClick() {
    clearSuppressBackdropClick();
    state.zoom.suppressNextBackdropClick = true;
    state.zoom.suppressClickTimer = setTimeout(() => {
      state.zoom.suppressClickTimer = null;
      state.zoom.suppressNextBackdropClick = false;
    }, 0);
  }
  function consumeSuppressedBackdropClick() {
    if (!state.zoom.suppressNextBackdropClick) return false;
    clearSuppressBackdropClick();
    return true;
  }
  function clearWindowDragListeners(includeMouseUp = true) {
    window.removeEventListener("mousemove", onWindowMouseMove);
    if (includeMouseUp) {
      window.removeEventListener("mouseup", onWindowMouseUp);
      window.removeEventListener("blur", onWindowBlur);
    }
  }
  function resetDragFlagsAndListeners() {
    const wasDragging = state.zoom.isDragging;
    state.zoom.isDragging = false;
    state.zoom.pendingDragRelease = false;
    clearWindowDragListeners(true);
    if (wasDragging) updateImgTransform();
  }
  function resetMainImgStyle(mainImgEl) {
    if (!mainImgEl) return;
    mainImgEl.style.transform = "translate(0px, 0px) scale(1)";
    mainImgEl.style.cursor = "default";
  }
  function onWindowMouseMove(e) {
    if (!state.zoom.isDragging) return;
    if (typeof e?.buttons === "number" && (e.buttons & 1) === 0) {
      resetDragFlagsAndListeners();
      return;
    }
    state.zoom.panX = e.clientX - state.zoom.startX;
    state.zoom.panY = e.clientY - state.zoom.startY;
    updateImgTransform();
  }
  function onWindowMouseUp(e) {
    if (e && typeof e.button === "number" && e.button !== 0) return;
    if (!state.zoom.isDragging && !state.zoom.pendingDragRelease) return;
    armSuppressBackdropClick();
    resetDragFlagsAndListeners();
  }
  function onWindowBlur() {
    if (!state.zoom.isDragging && !state.zoom.pendingDragRelease) return;
    resetDragFlagsAndListeners();
  }
  function applyZoomBadgeAndStyle(mainImgEl, infoBadgeEl) {
    if (state.zoom.scale <= CONFIG.ZOOM_EPSILON) {
      Object.assign(state.zoom, { scale: ZOOM_MIN, panX: 0, panY: 0 });
      resetMainImgStyle(mainImgEl);
      if (infoBadgeEl && mainImgEl.naturalWidth) {
        infoBadgeEl.textContent = formatImageOrientationLabel(mainImgEl.naturalWidth, mainImgEl.naturalHeight);
      }
      return;
    }
    mainImgEl.style.cursor = state.zoom.isDragging ? "grabbing" : "grab";
    mainImgEl.style.transform = `translate(${state.zoom.panX}px, ${state.zoom.panY}px) scale(${state.zoom.scale.toFixed(2)})`;
    if (infoBadgeEl) {
      infoBadgeEl.textContent = `\u{1F50D} \uD655\uB300: ${(state.zoom.scale * 100).toFixed(0)}% (\uB4DC\uB798\uADF8\uB85C \uC774\uB3D9 / \uB354\uBE14\uD074\uB9AD \uCD08\uAE30\uD654)`;
    }
  }
  function updateImgTransform() {
    const { mainImgEl, infoBadgeEl } = state.elements;
    if (!mainImgEl) return;
    if (!isViewerActive()) return cancelZoomRaf();
    cancelZoomRaf();
    let fired = false;
    const rafId = requestAnimationFrame(() => {
      fired = true;
      state.zoom.transformRafId = null;
      if (isViewerActive()) applyZoomBadgeAndStyle(mainImgEl, infoBadgeEl);
    });
    state.zoom.transformRafId = fired ? null : rafId;
  }
  function clearDragState(preservePendingRelease) {
    if (!state.zoom.isDragging && !state.zoom.pendingDragRelease) return;
    const keepPending = Boolean(preservePendingRelease && (state.zoom.isDragging || state.zoom.pendingDragRelease));
    state.zoom.isDragging = false;
    state.zoom.pendingDragRelease = keepPending;
    clearWindowDragListeners(!keepPending);
  }
  function resetZoom(preservePendingRelease = false) {
    Object.assign(state.zoom, { scale: ZOOM_MIN, panX: 0, panY: 0 });
    clearSuppressBackdropClick();
    clearDragState(preservePendingRelease);
    resetMainImgStyle(state.elements.mainImgEl);
    updateImgTransform();
    applyFittingAndPadding();
  }
  function handleZoomWheel(e) {
    if (!isViewerActive()) return;
    e.preventDefault();
    const oldScale = state.zoom.scale;
    state.zoom.scale = Math.min(Math.max(ZOOM_MIN, state.zoom.scale + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)), ZOOM_MAX);
    if (state.zoom.scale === ZOOM_MIN || oldScale === ZOOM_MIN) {
      state.zoom.panX = 0;
      state.zoom.panY = 0;
    }
    updateImgTransform();
    if (oldScale > CONFIG.ZOOM_EPSILON && state.zoom.scale <= CONFIG.ZOOM_EPSILON) {
      state.zoom.scale = ZOOM_MIN;
      applyFittingAndPadding();
    }
  }
  function handleZoomMouseDown(e) {
    if (!isViewerActive() || state.zoom.scale <= ZOOM_MIN || e.button !== 0) return;
    e.preventDefault();
    clearSuppressBackdropClick();
    Object.assign(state.zoom, { pendingDragRelease: false, isDragging: true, startX: e.clientX - state.zoom.panX, startY: e.clientY - state.zoom.panY });
    clearWindowDragListeners(true);
    window.addEventListener("mousemove", onWindowMouseMove);
    window.addEventListener("mouseup", onWindowMouseUp);
    window.addEventListener("blur", onWindowBlur);
    updateImgTransform();
  }
  function handleZoomDblClick(e) {
    if (!isViewerActive()) return;
    e.preventDefault();
    if (state.zoom.scale > ZOOM_MIN) return resetZoom();
    Object.assign(state.zoom, { scale: ZOOM_DBLCLICK_SCALE, panX: 0, panY: 0 });
    updateImgTransform();
  }
  function setupZoomEvents(mainImgEl) {
    if (!mainImgEl || boundZoomImgEls.has(mainImgEl)) return;
    boundZoomImgEls.add(mainImgEl);
    mainImgEl.addEventListener("wheel", handleZoomWheel, { passive: false });
    mainImgEl.addEventListener("mousedown", handleZoomMouseDown);
    mainImgEl.addEventListener("dblclick", handleZoomDblClick);
  }

  // src/parser/recommend_parser.js
  var RECOMMEND_BUTTON_PRIORITY_SELECTORS = [
    ".btn_recommend_box button.btn_recom_up",
    "button.btn_recom_up",
    "a.btn_recom_up",
    "div.btn_recom_up",
    ".btn_recom_up",
    ".btn_recommend_up",
    "button.btn-recom",
    ".btn-recom",
    ".btn_recom",
    ".btn_recommend",
    'button[data-action="recommend"]',
    'button[data-type="recommend"]',
    "button.recom_btn"
  ];
  var RECOMMEND_BUTTON_SELECTORS = RECOMMEND_BUTTON_PRIORITY_SELECTORS.join(", ");
  var RECOMMEND_COUNT_PRIORITY_SELECTORS = [
    '[id^="recommend_view_up_"]',
    ".up_num_box .up_num",
    ".btn_recommend_box .up_num",
    ".recom_num",
    ".btn-recom .recom-num"
  ];
  function isExcludedRecommendElement(el) {
    if (!el) return true;
    if (typeof el.closest === "function") {
      if (el.closest("#disagall-viewer-overlay") || el.closest("#disagall-no-photo-notice") || el.closest("#disagall-quick-launcher")) {
        return true;
      }
    }
    let cur = el;
    while (cur) {
      if (typeof cur.id === "string" && cur.id.startsWith("disagall-")) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }
  function isRecommendButtonDisabled(btn) {
    if (!btn) return true;
    if (btn.disabled === true) return true;
    if (typeof btn.getAttribute === "function") {
      const disabledAttr = btn.getAttribute("disabled");
      if (disabledAttr !== null && disabledAttr !== void 0) return true;
      if (btn.getAttribute("aria-disabled") === "true") return true;
    }
    if (typeof btn.closest === "function" && btn.closest("fieldset[disabled]")) {
      return true;
    }
    return false;
  }
  function findValidInSelector(root, selector, hasQueryAll) {
    if (!hasQueryAll) {
      const el = root.querySelector(selector);
      return el && !isExcludedRecommendElement(el) ? el : null;
    }
    const candidates = root.querySelectorAll(selector);
    if (!candidates) return null;
    for (const el of candidates) {
      if (!isExcludedRecommendElement(el)) return el;
    }
    return null;
  }
  function findFirstValidMatch(root, selectors) {
    if (!root) return null;
    const hasQueryAll = typeof root.querySelectorAll === "function";
    const hasQueryOne = typeof root.querySelector === "function";
    if (!hasQueryAll && !hasQueryOne) return null;
    for (const selector of selectors) {
      const matched = findValidInSelector(root, selector, hasQueryAll);
      if (matched) return matched;
    }
    return null;
  }
  function getPostRecommendCount(root = typeof document !== "undefined" ? document : null) {
    const countEl = findFirstValidMatch(root, RECOMMEND_COUNT_PRIORITY_SELECTORS);
    if (countEl) {
      const text = (countEl.textContent || "").trim();
      const num = parseInt(text.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(num)) return num;
    }
    return null;
  }
  function getNativeRecommendButton(root = typeof document !== "undefined" ? document : null) {
    return findFirstValidMatch(root, RECOMMEND_BUTTON_PRIORITY_SELECTORS);
  }
  function isUserLoggedIn(root = typeof document !== "undefined" ? document : null) {
    if (!root) return false;
    const isLoginInput = (root.getElementById ? root.getElementById("is_login") : null) || (root.querySelector ? root.querySelector('input[name="is_login"]') : null);
    if (isLoginInput && isLoginInput.value) {
      return isLoginInput.value.trim().toUpperCase() === "Y";
    }
    const loginOutBtn = root.querySelector?.('.btn_top_loginout, .login_info a, .user_info .logout, a[href*="logout"]');
    if (loginOutBtn) {
      const text = (loginOutBtn.textContent || "").trim();
      if (text.includes("\uB85C\uADF8\uC544\uC6C3")) return true;
      if (text.includes("\uB85C\uADF8\uC778")) return false;
    }
    if (root.querySelector?.(".my_nick, .user_name, .btn_logout, .user_info_box")) {
      return true;
    }
    return false;
  }
  function isGalleryCodeEnforced(root = typeof document !== "undefined" ? document : null) {
    if (!root) return false;
    const kcaptchaInput = (root.getElementById ? root.getElementById("kcaptcha_use") : null) || (root.querySelector ? root.querySelector('input[name="kcaptcha_use"]') : null);
    if (kcaptchaInput && kcaptchaInput.value) {
      return kcaptchaInput.value.trim().toUpperCase() === "Y";
    }
    return !!root.querySelector?.('#kcaptcha, [id*="kcaptcha"], .captcha_box');
  }
  function dispatchRecommendClick(btn) {
    if (!btn || isExcludedRecommendElement(btn) || btn.isConnected === false || isRecommendButtonDisabled(btn)) {
      return false;
    }
    if (typeof btn.click === "function") {
      try {
        btn.click();
        return true;
      } catch (e) {
      }
    }
    if (typeof btn.dispatchEvent !== "function") {
      return false;
    }
    try {
      const mouseEvt = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: typeof window !== "undefined" ? window : null,
        buttons: 1
      });
      return Boolean(btn.dispatchEvent(mouseEvt));
    } catch (err) {
      return false;
    }
  }

  // src/controller/storage_sync.js
  var MAX_SELF_PADDING_WRITE_HISTORY = 8;
  var paddingWriteSeq = 0;
  var pendingSelfPaddingWrites = [];
  var confirmedSyncPadding = null;
  var hasExternalSyncWriteSinceSelfWrite = false;
  var boundStorageOnChanged = null;
  var initialSettingsLoadSeq = 0;
  var hasLocalPaddingEditSinceLoad = false;
  var hasLocalKeepNavEditSinceLoad = false;
  var inFlightKeepNavWrites = 0;
  var latestKeepNavWriteValue = null;
  var hasOnChangedSync = { padding: false, autoHideUi: false, autoFullscreen: false, keepNavButtonsOnHide: false };
  var syncCallbacks = {
    onAutoHideChange: () => {
    },
    onAutoFullscreenChange: () => {
    },
    onKeepNavChange: (enabled) => {
      state.keepNavButtonsOnHide = Boolean(enabled);
    },
    onRetroactiveAutoFullscreen: () => {
    },
    isOverlayActive: () => {
      const { overlayEl } = state.elements;
      return Boolean(overlayEl && overlayEl.classList && overlayEl.classList.contains("active"));
    },
    isOverlayFullscreenElement: () => false,
    isSliderInteracting: () => false,
    hasUserToggledFullscreenInSession: () => false
  };
  function setStorageSyncCallbacks(callbacks = {}) {
    syncCallbacks = { ...syncCallbacks, ...callbacks };
  }
  function isPaddingSavePending() {
    return Boolean(state.paddingSaveTimer);
  }
  function normalizePaddingValue(rawValue) {
    if (typeof rawValue !== "number" || !Number.isFinite(rawValue)) return null;
    return Math.min(CONFIG.PADDING_MAX, Math.max(CONFIG.PADDING_MIN, Math.round(rawValue)));
  }
  function applyPaddingSetting(padding, { refit = true } = {}) {
    const normalized = normalizePaddingValue(padding);
    if (normalized === null) return false;
    state.currentPadding = normalized;
    syncPaddingSliderUi();
    const isLockedZero = state.isFullscreenMode && state.isFullscreenPaddingZero;
    if (refit && syncCallbacks.isOverlayActive() && !isLockedZero && state.zoom.scale <= CONFIG.ZOOM_EPSILON) {
      applyFittingAndPadding();
    }
    return true;
  }
  function markLocalPaddingModified() {
    hasLocalPaddingEditSinceLoad = true;
  }
  function markLocalKeepNavModified() {
    hasLocalKeepNavEditSinceLoad = true;
  }
  function shouldSkipDuplicateSelfPaddingRecord(normalized) {
    if (confirmedSyncPadding === normalized && (pendingSelfPaddingWrites.length === 0 || hasExternalSyncWriteSinceSelfWrite)) return true;
    return !hasExternalSyncWriteSinceSelfWrite && pendingSelfPaddingWrites.length > 0 && pendingSelfPaddingWrites[pendingSelfPaddingWrites.length - 1].value === normalized;
  }
  function recordSelfPaddingWrite(padding) {
    const normalized = normalizePaddingValue(padding);
    if (normalized === null) return null;
    paddingWriteSeq += 1;
    const entry = { seq: paddingWriteSeq, value: normalized };
    pendingSelfPaddingWrites.push(entry);
    if (pendingSelfPaddingWrites.length > MAX_SELF_PADDING_WRITE_HISTORY) {
      pendingSelfPaddingWrites.shift();
    }
    hasExternalSyncWriteSinceSelfWrite = false;
    return entry;
  }
  function hasChromeSyncSet() {
    return typeof chrome !== "undefined" && typeof chrome.storage?.sync?.set === "function";
  }
  function writeUserscriptValue(key, value) {
    if (typeof GM_setValue === "function") {
      GM_setValue(key, value);
      return;
    }
    if (typeof GM === "undefined" || typeof GM?.setValue !== "function") return;
    const ret = GM.setValue(key, value);
    if (typeof ret?.then === "function" && typeof ret?.catch === "function") {
      ret.catch(() => {
      });
    }
  }
  function persistPaddingSetting() {
    const valueToSave = state.currentPadding;
    const normalized = normalizePaddingValue(valueToSave);
    let recordedEntry = null;
    const rollbackEntry = () => {
      if (recordedEntry) pendingSelfPaddingWrites = pendingSelfPaddingWrites.filter((e) => e !== recordedEntry);
    };
    try {
      if (hasChromeSyncSet()) {
        if (normalized !== null && !shouldSkipDuplicateSelfPaddingRecord(normalized)) {
          recordedEntry = recordSelfPaddingWrite(normalized);
        }
        const ret = chrome.storage.sync.set({ [CONFIG.STORAGE_KEY_PADDING]: valueToSave });
        if (typeof ret?.then === "function" && typeof ret?.catch === "function") ret.catch(rollbackEntry);
        return;
      }
      writeUserscriptValue(CONFIG.STORAGE_KEY_PADDING, valueToSave);
    } catch (err) {
      rollbackEntry();
    }
  }
  function persistKeepNavSetting(value = state.keepNavButtonsOnHide) {
    const valueToSave = Boolean(value);
    try {
      if (hasChromeSyncSet()) {
        const ret = chrome.storage.sync.set({ [CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE]: valueToSave });
        if (typeof ret?.then === "function") {
          inFlightKeepNavWrites += 1;
          latestKeepNavWriteValue = valueToSave;
          const finishWrite = () => {
            inFlightKeepNavWrites = Math.max(0, inFlightKeepNavWrites - 1);
          };
          ret.then(finishWrite, finishWrite);
        }
        return;
      }
      writeUserscriptValue(CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE, valueToSave);
    } catch (err) {
    }
  }
  function clearPaddingSaveTimer() {
    if (!state.paddingSaveTimer) return false;
    clearTimeout(state.paddingSaveTimer);
    state.paddingSaveTimer = null;
    return true;
  }
  function schedulePaddingSave() {
    clearPaddingSaveTimer();
    state.paddingSaveTimer = setTimeout(() => {
      state.paddingSaveTimer = null;
      persistPaddingSetting();
    }, CONFIG.PADDING_SAVE_DEBOUNCE_MS);
  }
  function flushPaddingSave() {
    if (clearPaddingSaveTimer()) persistPaddingSetting();
  }
  function resetStorageSyncGuards() {
    clearPaddingSaveTimer();
  }
  function shouldApplyInitialPadding() {
    return !hasOnChangedSync.padding && !hasLocalPaddingEditSinceLoad && !syncCallbacks.isSliderInteracting() && !isPaddingSavePending();
  }
  function applyInitialAutoFullscreen(savedAutoFullscreen) {
    if (hasOnChangedSync.autoFullscreen || typeof savedAutoFullscreen !== "boolean") return;
    state.autoFullscreen = savedAutoFullscreen;
    if (savedAutoFullscreen && syncCallbacks.isOverlayActive() && !state.isFullscreenMode && !syncCallbacks.isOverlayFullscreenElement() && !syncCallbacks.hasUserToggledFullscreenInSession()) {
      syncCallbacks.onRetroactiveAutoFullscreen();
    }
  }
  function applyInitialSettingsResult(result) {
    if (!result) return;
    const initialNormalized = normalizePaddingValue(result[CONFIG.STORAGE_KEY_PADDING]);
    if (initialNormalized !== null && !hasOnChangedSync.padding && !hasLocalPaddingEditSinceLoad && pendingSelfPaddingWrites.length === 0) {
      confirmedSyncPadding = initialNormalized;
    }
    if (shouldApplyInitialPadding()) {
      applyPaddingSetting(result[CONFIG.STORAGE_KEY_PADDING]);
    }
    const savedAutoHide = result[CONFIG.STORAGE_KEY_AUTO_HIDE_UI];
    if (!hasOnChangedSync.autoHideUi && typeof savedAutoHide === "boolean") {
      syncCallbacks.onAutoHideChange(savedAutoHide);
    }
    applyInitialAutoFullscreen(result[CONFIG.STORAGE_KEY_AUTO_FULLSCREEN]);
    const savedKeepNav = result[CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE];
    if (!hasOnChangedSync.keepNavButtonsOnHide && !hasLocalKeepNavEditSinceLoad && typeof savedKeepNav === "boolean") {
      syncCallbacks.onKeepNavChange(savedKeepNav);
    }
  }
  function hasChromeSyncGet() {
    return typeof chrome !== "undefined" && typeof chrome.storage?.sync?.get === "function";
  }
  var DEFAULT_SETTINGS = [
    [CONFIG.STORAGE_KEY_PADDING, CONFIG.DEFAULT_PADDING],
    [CONFIG.STORAGE_KEY_AUTO_HIDE_UI, true],
    [CONFIG.STORAGE_KEY_AUTO_FULLSCREEN, false],
    [CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE, true]
  ];
  function resetInitialLoadState() {
    hasLocalPaddingEditSinceLoad = false;
    hasLocalKeepNavEditSinceLoad = false;
    hasOnChangedSync = { padding: false, autoHideUi: false, autoFullscreen: false, keepNavButtonsOnHide: false };
    pendingSelfPaddingWrites = [];
    confirmedSyncPadding = null;
    hasExternalSyncWriteSinceSelfWrite = false;
    inFlightKeepNavWrites = 0;
    latestKeepNavWriteValue = null;
    return ++initialSettingsLoadSeq;
  }
  function loadInitialSettings() {
    const seq = resetInitialLoadState();
    if (hasChromeSyncGet()) {
      try {
        chrome.storage.sync.get(Object.fromEntries(DEFAULT_SETTINGS), (result) => {
          if (result && seq === initialSettingsLoadSeq) applyInitialSettingsResult(result);
        });
      } catch (err) {
      }
      return;
    }
    if (typeof GM_getValue === "function") {
      try {
        applyInitialSettingsResult(Object.fromEntries(DEFAULT_SETTINGS.map(([k, d]) => [k, GM_getValue(k, d)])));
      } catch (err) {
      }
      return;
    }
    if (typeof GM !== "undefined" && typeof GM?.getValue === "function") {
      Promise.all(DEFAULT_SETTINGS.map(([k, d]) => GM.getValue(k, d))).then((vals) => {
        if (seq === initialSettingsLoadSeq) {
          applyInitialSettingsResult(Object.fromEntries(DEFAULT_SETTINGS.map(([k], i) => [k, vals[i]])));
        }
      }).catch(() => {
      });
    }
  }
  function consumeSelfPaddingEcho(normalizedValue) {
    const matchIdx = pendingSelfPaddingWrites.findIndex((entry) => entry.value === normalizedValue);
    if (matchIdx === -1) return { matched: false, superseded: false };
    const matched = pendingSelfPaddingWrites[matchIdx];
    pendingSelfPaddingWrites = pendingSelfPaddingWrites.filter((entry) => entry.seq > matched.seq);
    return { matched: true, superseded: pendingSelfPaddingWrites.length > 0 };
  }
  function handleSyncPaddingChange(paddingChange) {
    if (!paddingChange) return;
    const normalized = normalizePaddingValue(paddingChange.newValue);
    if (normalized === null) return;
    const { matched, superseded } = consumeSelfPaddingEcho(normalized);
    if (!matched && confirmedSyncPadding !== normalized) {
      hasExternalSyncWriteSinceSelfWrite = true;
    }
    confirmedSyncPadding = normalized;
    if (syncCallbacks.isSliderInteracting() || isPaddingSavePending()) return;
    if (superseded) return;
    hasOnChangedSync.padding = true;
    applyPaddingSetting(normalized);
  }
  function applyBooleanSyncChange(change, syncKey, callback) {
    if (!change || typeof change.newValue !== "boolean") return;
    hasOnChangedSync[syncKey] = true;
    callback(change.newValue);
  }
  function handleSyncKeepNavChange(change) {
    if (!change || typeof change.newValue !== "boolean") return;
    if (inFlightKeepNavWrites > 0 && change.newValue !== latestKeepNavWriteValue) return;
    hasOnChangedSync.keepNavButtonsOnHide = true;
    syncCallbacks.onKeepNavChange(change.newValue);
  }
  function handleStorageSyncChanges(changes, areaName) {
    if (areaName !== "sync" || !changes) return;
    handleSyncPaddingChange(changes[CONFIG.STORAGE_KEY_PADDING]);
    applyBooleanSyncChange(changes[CONFIG.STORAGE_KEY_AUTO_HIDE_UI], "autoHideUi", (v) => syncCallbacks.onAutoHideChange(v));
    applyBooleanSyncChange(changes[CONFIG.STORAGE_KEY_AUTO_FULLSCREEN], "autoFullscreen", (v) => syncCallbacks.onAutoFullscreenChange(v));
    handleSyncKeepNavChange(changes[CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE]);
  }
  function bindImmersionStorageListener() {
    const storageEvents = typeof chrome !== "undefined" && chrome.storage ? chrome.storage.onChanged : null;
    if (!storageEvents || boundStorageOnChanged === storageEvents || typeof storageEvents.addListener !== "function") return;
    boundStorageOnChanged = storageEvents;
    storageEvents.addListener(handleStorageSyncChanges);
  }
  function initStorageSync(callbacks) {
    if (callbacks) setStorageSyncCallbacks(callbacks);
    loadInitialSettings();
    bindImmersionStorageListener();
  }

  // src/controller/fullscreen_controller.js
  var FULLSCREEN_TRANSITION_MOUSE_GUARD_MS = 1e3;
  var FULLSCREEN_EVENT_TIMEOUT_MS = 300;
  var boundFullscreenDoc = null;
  var fullscreenTransitionSeq = 0;
  var inFlightRequestSeq = 0;
  var inFlightExitSeq = 0;
  var asyncPendingRequestCount = 0;
  var osFullscreenWanted = false;
  var nonPromiseRequestPending = false;
  var hasObservedOsFullscreen = false;
  var hasUserToggledFullscreenInSession = false;
  var fullscreenMouseGuardUntil = 0;
  var pendingEventRequest = null;
  var uiHooks = {
    isOverlayActive: () => Boolean(state.elements.overlayEl?.classList?.contains("active")),
    isAnyUiHiddenClass: (el) => Boolean(state.isUiHidden || el?.classList?.contains("disagall-idle") || el?.classList?.contains("disagall-ui-hidden")),
    showUi: () => {
    },
    hideUi: () => false,
    resetIdleTimer: () => {
    }
  };
  function setFullscreenUiHooks(hooks = {}) {
    uiHooks = { ...uiHooks, ...hooks };
  }
  function clearFullscreenMouseGuard() {
    fullscreenMouseGuardUntil = 0;
  }
  function hasUserToggledFullscreen() {
    return hasUserToggledFullscreenInSession;
  }
  function isFullscreenTransitionGuarded() {
    return (state.isFullscreenMode || inFlightRequestSeq !== 0) && Date.now() < fullscreenMouseGuardUntil;
  }
  function getFullscreenElement() {
    return typeof document === "undefined" ? null : document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function isOverlayFullscreenElement() {
    return Boolean(state.elements.overlayEl && getFullscreenElement() === state.elements.overlayEl);
  }
  function updateFullscreenButtonUi(active) {
    const { fullscreenBtnEl } = state.elements;
    if (!fullscreenBtnEl) return;
    fullscreenBtnEl.classList.toggle("active", active);
    if (typeof fullscreenBtnEl.setAttribute === "function") fullscreenBtnEl.setAttribute("aria-pressed", active ? "true" : "false");
    fullscreenBtnEl.title = active ? "\uC804\uCCB4\uD654\uBA74 \uD574\uC81C (\uB2E8\uCD95\uD0A4: F / ESC)" : "\uC804\uCCB4\uD654\uBA74 \uC804\uD658 (\uB2E8\uCD95\uD0A4: F)";
    const labelEl = typeof fullscreenBtnEl.querySelector === "function" ? fullscreenBtnEl.querySelector("span") : null;
    if (labelEl) labelEl.textContent = active ? "\uC804\uCCB4\uD654\uBA74 \uD574\uC81C" : "\uC804\uCCB4\uD654\uBA74";
  }
  function enterFullscreenVisualState() {
    if (!uiHooks.isOverlayActive()) return;
    const { overlayEl } = state.elements;
    fullscreenMouseGuardUntil = Date.now() + FULLSCREEN_TRANSITION_MOUSE_GUARD_MS;
    if (state.isFullscreenMode && overlayEl.classList.contains("disagall-fullscreen")) {
      updateFullscreenButtonUi(true);
      syncPaddingSliderUi();
      if (!uiHooks.isAnyUiHiddenClass(overlayEl)) uiHooks.hideUi(true, { hideNav: false });
      return;
    }
    state.isFullscreenMode = true;
    state.isFullscreenPaddingZero = true;
    overlayEl.classList.add("disagall-fullscreen");
    updateFullscreenButtonUi(true);
    syncPaddingSliderUi();
    uiHooks.hideUi(true, { hideNav: false });
  }
  function clearFullscreenVisualDom() {
    clearFullscreenMouseGuard();
    state.isFullscreenMode = false;
    state.isFullscreenPaddingZero = false;
    if (state.elements.overlayEl) state.elements.overlayEl.classList.remove("disagall-fullscreen");
    updateFullscreenButtonUi(false);
    syncPaddingSliderUi();
  }
  function exitFullscreenVisualState() {
    const { overlayEl } = state.elements;
    const wasActive = Boolean(state.isFullscreenMode || overlayEl?.classList?.contains("disagall-fullscreen"));
    clearFullscreenVisualDom();
    if (wasActive && uiHooks.isOverlayActive()) {
      uiHooks.showUi();
      uiHooks.resetIdleTimer();
    }
  }
  function clearFullscreenFallbackTimer() {
    pendingEventRequest = null;
    if (state.fullscreenFallbackTimer === null) return;
    clearTimeout(state.fullscreenFallbackTimer);
    state.fullscreenFallbackTimer = null;
  }
  function resetFullscreenState() {
    fullscreenTransitionSeq += 1;
    inFlightRequestSeq = 0;
    inFlightExitSeq = 0;
    clearFullscreenFallbackTimer();
    osFullscreenWanted = false;
    hasObservedOsFullscreen = false;
    hasUserToggledFullscreenInSession = false;
    clearFullscreenVisualDom();
  }
  function syncFullscreenState() {
    if (!uiHooks.isOverlayActive()) {
      if (isOverlayFullscreenElement()) exitFullscreenSafely();
      return;
    }
    if (isOverlayFullscreenElement()) {
      const isStaleOrExiting = !osFullscreenWanted && (asyncPendingRequestCount > 0 || nonPromiseRequestPending || inFlightExitSeq === fullscreenTransitionSeq);
      if (isStaleOrExiting) {
        nonPromiseRequestPending = false;
        exitFullscreenSafely();
        return;
      }
      if (pendingEventRequest && pendingEventRequest.seq === fullscreenTransitionSeq) {
        nonPromiseRequestPending = false;
        const pending = pendingEventRequest;
        clearFullscreenFallbackTimer();
        handleRequestSuccess(pending.seq, false, pending.onSuccess);
        return;
      }
      hasObservedOsFullscreen = true;
      enterFullscreenVisualState();
      return;
    }
    const wasExiting = inFlightExitSeq === fullscreenTransitionSeq;
    if (wasExiting) {
      clearFullscreenFallbackTimer();
      inFlightExitSeq = 0;
    }
    if ((hasObservedOsFullscreen || wasExiting) && state.isFullscreenMode) {
      hasObservedOsFullscreen = false;
      osFullscreenWanted = false;
      exitFullscreenVisualState();
    }
  }
  function handleFullscreenError() {
    const shouldExitVisual = (inFlightExitSeq !== 0 || hasObservedOsFullscreen) && state.isFullscreenMode;
    inFlightRequestSeq = 0;
    inFlightExitSeq = 0;
    if (pendingEventRequest) {
      nonPromiseRequestPending = false;
      const pending = pendingEventRequest;
      clearFullscreenFallbackTimer();
      handleRequestFailure(pending.seq, false, new Error("Fullscreen error"), pending.onFailure);
      return;
    }
    clearFullscreenFallbackTimer();
    if (isOverlayFullscreenElement()) return;
    osFullscreenWanted = false;
    hasObservedOsFullscreen = false;
    if (shouldExitVisual) exitFullscreenVisualState();
  }
  function bindFullscreenChangeListener() {
    if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    if (boundFullscreenDoc === document) return;
    boundFullscreenDoc = document;
    ["fullscreenchange", "webkitfullscreenchange"].forEach((ev) => document.addEventListener(ev, syncFullscreenState));
    ["fullscreenerror", "webkitfullscreenerror"].forEach((ev) => document.addEventListener(ev, handleFullscreenError));
  }
  function resolveMethod(target, primary, fallback) {
    if (!target) return null;
    if (typeof target[primary] === "function") return () => target[primary]();
    if (typeof target[fallback] === "function") return () => target[fallback]();
    return null;
  }
  function consumeRequestSeq(seq, isAsync) {
    if (isAsync) asyncPendingRequestCount = Math.max(0, asyncPendingRequestCount - 1);
    if (inFlightRequestSeq === seq) inFlightRequestSeq = 0;
  }
  function handleRequestSuccess(seq, isAsync, onSuccess) {
    consumeRequestSeq(seq, isAsync);
    if (seq !== fullscreenTransitionSeq || !uiHooks.isOverlayActive() || !osFullscreenWanted) {
      if (!isOverlayFullscreenElement()) return;
      if (!uiHooks.isOverlayActive() || !osFullscreenWanted) {
        exitFullscreenSafely();
        return;
      }
      hasObservedOsFullscreen = true;
      enterFullscreenVisualState();
      return;
    }
    if (isOverlayFullscreenElement()) hasObservedOsFullscreen = true;
    if (typeof onSuccess === "function") onSuccess();
  }
  function handleRequestFailure(seq, isAsync, err, onFailure) {
    consumeRequestSeq(seq, isAsync);
    if (seq !== fullscreenTransitionSeq || !uiHooks.isOverlayActive() || !osFullscreenWanted) return;
    if (isOverlayFullscreenElement()) {
      hasObservedOsFullscreen = true;
      enterFullscreenVisualState();
      return;
    }
    osFullscreenWanted = false;
    if (typeof onFailure === "function") onFailure(err);
  }
  function armFullscreenTimer(onTimeout) {
    let fired = false;
    const timerId = setTimeout(() => {
      fired = true;
      state.fullscreenFallbackTimer = null;
      onTimeout();
    }, FULLSCREEN_EVENT_TIMEOUT_MS);
    state.fullscreenFallbackTimer = fired ? null : timerId;
  }
  function scheduleFullscreenEventFallback(seq, onSuccess, onFailure) {
    clearFullscreenFallbackTimer();
    pendingEventRequest = { seq, onSuccess, onFailure };
    armFullscreenTimer(() => {
      if (!pendingEventRequest || pendingEventRequest.seq !== seq) return;
      pendingEventRequest = null;
      handleRequestFailure(seq, false, new Error("Fullscreen event timeout"), onFailure);
    });
  }
  function startFullscreenRequest(requestFn, seq, onSuccess, onFailure) {
    try {
      const result = requestFn();
      if (result && typeof result.then === "function") {
        asyncPendingRequestCount += 1;
        result.then(() => handleRequestSuccess(seq, true, onSuccess), (err) => {
          handleRequestFailure(seq, true, err, onFailure);
          return err;
        });
        return true;
      }
      if (isOverlayFullscreenElement()) {
        handleRequestSuccess(seq, false, onSuccess);
        return true;
      }
      nonPromiseRequestPending = true;
      scheduleFullscreenEventFallback(seq, onSuccess, onFailure);
      return true;
    } catch (err) {
      clearFullscreenFallbackTimer();
      handleRequestFailure(seq, false, err, onFailure);
      return false;
    }
  }
  function requestOverlayFullscreen(overlayEl, { onSuccess, onFailure } = {}) {
    if (inFlightRequestSeq !== 0 && inFlightRequestSeq === fullscreenTransitionSeq) return false;
    const requestFn = resolveMethod(overlayEl, "requestFullscreen", "webkitRequestFullscreen");
    if (!requestFn) {
      osFullscreenWanted = false;
      if (typeof onFailure === "function") onFailure(new Error("Fullscreen API unavailable"));
      return false;
    }
    const seq = ++fullscreenTransitionSeq;
    inFlightRequestSeq = seq;
    osFullscreenWanted = true;
    fullscreenMouseGuardUntil = Date.now() + FULLSCREEN_TRANSITION_MOUSE_GUARD_MS;
    return startFullscreenRequest(requestFn, seq, onSuccess, onFailure);
  }
  function finishFullscreenExit(seq) {
    if (inFlightExitSeq === seq) inFlightExitSeq = 0;
    if (seq !== fullscreenTransitionSeq || !uiHooks.isOverlayActive()) return;
    if (!isOverlayFullscreenElement()) {
      hasObservedOsFullscreen = false;
      osFullscreenWanted = false;
      exitFullscreenVisualState();
    }
  }
  function exitFullscreenSafely() {
    if (!getFullscreenElement()) return false;
    if (inFlightExitSeq !== 0 && inFlightExitSeq === fullscreenTransitionSeq) return false;
    const exitFn = resolveMethod(typeof document !== "undefined" ? document : null, "exitFullscreen", "webkitExitFullscreen");
    if (!exitFn) return false;
    const seq = ++fullscreenTransitionSeq;
    inFlightExitSeq = seq;
    osFullscreenWanted = false;
    clearFullscreenFallbackTimer();
    try {
      const result = exitFn();
      const onDone = () => finishFullscreenExit(seq);
      if (result && typeof result.then === "function") result.then(onDone, onDone);
      else if (!isOverlayFullscreenElement()) finishFullscreenExit(seq);
      else armFullscreenTimer(onDone);
      return true;
    } catch (err) {
      if (inFlightExitSeq === seq) inFlightExitSeq = 0;
      return false;
    }
  }
  function engageFallbackFullscreen(toastMsg, toggleOffIfActive = false) {
    if (!uiHooks.isOverlayActive()) return;
    if (toggleOffIfActive) {
      exitFullscreenVisualState();
      return;
    }
    enterFullscreenVisualState();
    showViewerToast(toastMsg);
  }
  function toggleFullscreen() {
    if (!uiHooks.isOverlayActive()) return false;
    hasUserToggledFullscreenInSession = true;
    if (getFullscreenElement()) return exitFullscreenSafely();
    const wasFallback = state.isFullscreenMode;
    return requestOverlayFullscreen(state.elements.overlayEl, {
      onSuccess: enterFullscreenVisualState,
      onFailure: () => engageFallbackFullscreen("OS \uC804\uCCB4\uD654\uBA74\uC774 \uC81C\uD55C\uB418\uC5B4 \uCC3D \uC804\uCCB4 \uCC44\uC6C0 \uBAA8\uB4DC\uB85C \uC804\uD658\uD588\uC2B5\uB2C8\uB2E4.", wasFallback)
    });
  }
  function enterAutoFullscreenOnOpen() {
    if (!uiHooks.isOverlayActive()) return false;
    return requestOverlayFullscreen(state.elements.overlayEl, {
      onSuccess: enterFullscreenVisualState,
      onFailure: () => engageFallbackFullscreen("\uC5EC\uBC31 0px\xB7UI \uC228\uAE40\uC73C\uB85C \uC804\uCCB4 \uCC44\uC6C0 (F \uD0A4\uB85C OS \uC804\uCCB4\uD654\uBA74)")
    });
  }
  function handleAutoFullscreenDisabled() {
    if (isOverlayFullscreenElement()) return;
    osFullscreenWanted = false;
    if (inFlightRequestSeq !== 0 || pendingEventRequest !== null) {
      fullscreenTransitionSeq += 1;
      inFlightRequestSeq = 0;
      clearFullscreenFallbackTimer();
      if (uiHooks.isOverlayActive()) {
        uiHooks.showUi();
        uiHooks.resetIdleTimer();
      }
    }
    if (state.isFullscreenMode && !getFullscreenElement() && uiHooks.isOverlayActive()) exitFullscreenVisualState();
  }

  // src/controller/immersion_controller.js
  var isHeaderHovered = false;
  var isSliderInteracting = false;
  var boundSliderWin = null;
  var boundSliderEls = /* @__PURE__ */ new WeakSet();
  var boundOverlayEls = /* @__PURE__ */ new WeakSet();
  var boundHeaderEls = /* @__PURE__ */ new WeakSet();
  var lastPointerScreenX = null;
  var lastPointerScreenY = null;
  var lastPointerClientX = null;
  var lastPointerClientY = null;
  function isOverlayActive() {
    const { overlayEl } = state.elements;
    return Boolean(overlayEl && overlayEl.classList && overlayEl.classList.contains("active"));
  }
  function clearIdleTimer() {
    if (!state.idleTimer) return;
    clearTimeout(state.idleTimer);
    state.idleTimer = null;
  }
  function resetImmersionGuards() {
    isHeaderHovered = false;
    isSliderInteracting = false;
    resetStorageSyncGuards();
    clearFullscreenMouseGuard();
    lastPointerScreenX = lastPointerScreenY = lastPointerClientX = lastPointerClientY = null;
  }
  function isHeaderCursorHovering() {
    const { overlayEl } = state.elements;
    const headerEl = overlayEl && typeof overlayEl.querySelector === "function" ? overlayEl.querySelector(".disagall-header") : null;
    if (!headerEl || typeof headerEl.matches !== "function") return false;
    try {
      return headerEl.matches(":hover");
    } catch (err) {
      return false;
    }
  }
  function isIdleHideDeferred() {
    return Boolean(state.zoom.isDragging || isSliderInteracting || isHeaderHovered || isHeaderCursorHovering());
  }
  function isAnyUiHiddenClass(overlayEl) {
    return state.isUiHidden || overlayEl.classList.contains("disagall-idle") || overlayEl.classList.contains("disagall-ui-hidden");
  }
  function syncFittingIfUnzoomed() {
    if (state.zoom.scale > CONFIG.ZOOM_EPSILON) return;
    applyFittingAndPadding();
  }
  function syncKeepNavOverlayState() {
    syncKeepNavUi();
  }
  function showUi() {
    state.isUiHidden = false;
    const { overlayEl } = state.elements;
    if (!overlayEl) return;
    overlayEl.classList.remove("disagall-idle", "disagall-ui-hidden", "disagall-ui-hidden-manual");
    syncFittingIfUnzoomed();
  }
  function hideUi(isManual = false, { hideNav = isManual } = {}) {
    if (!isOverlayActive()) return false;
    const { overlayEl } = state.elements;
    if (isManual) {
      clearIdleTimer();
      state.isUiHidden = true;
      overlayEl.classList.remove("disagall-idle");
      overlayEl.classList.add("disagall-ui-hidden");
      overlayEl.classList.toggle("disagall-ui-hidden-manual", Boolean(hideNav));
      syncFittingIfUnzoomed();
      return true;
    }
    if (!state.autoHideUi || state.isUiHidden) return false;
    if (isIdleHideDeferred()) {
      resetIdleTimer();
      return false;
    }
    overlayEl.classList.remove("disagall-ui-hidden-manual");
    overlayEl.classList.add("disagall-idle");
    syncFittingIfUnzoomed();
    return true;
  }
  function startIdleTimerIfStopped() {
    if (state.idleTimer || !state.autoHideUi) return;
    state.idleTimer = setTimeout(() => {
      state.idleTimer = null;
      hideUi(false);
    }, CONFIG.UI_IDLE_TIMEOUT);
  }
  function resetIdleTimer() {
    clearIdleTimer();
    if (!isOverlayActive()) return;
    const { overlayEl } = state.elements;
    if (isAnyUiHiddenClass(overlayEl)) showUi();
    startIdleTimerIfStopped();
  }
  function toggleUiManual() {
    if (!isOverlayActive()) return false;
    const { overlayEl } = state.elements;
    if (isAnyUiHiddenClass(overlayEl)) {
      clearFullscreenMouseGuard();
      showUi();
      resetIdleTimer();
      return false;
    }
    return hideUi(true, { hideNav: true });
  }
  setFullscreenUiHooks({ isOverlayActive, isAnyUiHiddenClass, showUi, hideUi, resetIdleTimer });
  function applyKeepNavOnHideSetting(enabled) {
    state.keepNavButtonsOnHide = Boolean(enabled);
    syncKeepNavOverlayState();
  }
  function toggleKeepNavOnHide() {
    if (!isOverlayActive()) return false;
    const nextEnabled = !Boolean(state.keepNavButtonsOnHide);
    state.keepNavButtonsOnHide = nextEnabled;
    syncKeepNavOverlayState();
    markLocalKeepNavModified();
    persistKeepNavSetting(nextEnabled);
    showViewerToast(nextEnabled ? "UI \uC228\uAE40 \uC2DC \uC0AC\uC9C4 \uB118\uAE40 \uBC84\uD2BC \uC720\uC9C0 \uCF1C\uC9D0" : "UI \uC228\uAE40 \uC2DC \uC0AC\uC9C4 \uB118\uAE40 \uBC84\uD2BC \uC720\uC9C0 \uAEBC\uC9D0");
    resetIdleTimer();
    return nextEnabled;
  }
  function applyAutoFullscreenSetting(enabled) {
    state.autoFullscreen = Boolean(enabled);
    if (state.autoFullscreen) return;
    handleAutoFullscreenDisabled();
  }
  function applyAutoHideUiSetting(enabled) {
    const prevAutoHide = state.autoHideUi;
    state.autoHideUi = Boolean(enabled);
    if (!isOverlayActive()) return;
    const { overlayEl } = state.elements;
    if (!state.autoHideUi) {
      clearIdleTimer();
      if (overlayEl.classList.contains("disagall-idle") && !state.isUiHidden) showUi();
      return;
    }
    const alreadyRunningOrHidden = Boolean(state.idleTimer) || isAnyUiHiddenClass(overlayEl);
    if (!state.isUiHidden && (!prevAutoHide || !alreadyRunningOrHidden)) resetIdleTimer();
  }
  function initImmersionSettings() {
    initStorageSync({
      onAutoHideChange: applyAutoHideUiSetting,
      onAutoFullscreenChange: applyAutoFullscreenSetting,
      onKeepNavChange: applyKeepNavOnHideSetting,
      onRetroactiveAutoFullscreen: enterAutoFullscreenOnOpen,
      isOverlayActive,
      isOverlayFullscreenElement,
      isSliderInteracting: () => isSliderInteracting,
      hasUserToggledFullscreenInSession: hasUserToggledFullscreen
    });
    bindFullscreenChangeListener();
  }
  function bindHeaderHoverEvents(overlayEl) {
    if (typeof overlayEl.querySelector !== "function") return;
    const headerEl = overlayEl.querySelector(".disagall-header");
    if (!headerEl || typeof headerEl === "object" && boundHeaderEls.has(headerEl)) return;
    if (typeof headerEl === "object") boundHeaderEls.add(headerEl);
    headerEl.addEventListener("mouseenter", () => {
      isHeaderHovered = true;
    });
    headerEl.addEventListener("mouseleave", () => {
      isHeaderHovered = false;
      if (!isOverlayActive() || isAnyUiHiddenClass(overlayEl)) return;
      resetIdleTimer();
    });
  }
  function startSliderInteraction() {
    isSliderInteracting = true;
    resetIdleTimer();
  }
  function endSliderInteraction() {
    if (!isSliderInteracting) return;
    isSliderInteracting = false;
    resetIdleTimer();
  }
  function bindSliderInteractionEvents(sliderEl) {
    if (sliderEl && typeof sliderEl === "object" && !boundSliderEls.has(sliderEl)) {
      boundSliderEls.add(sliderEl);
      sliderEl.addEventListener("mousedown", startSliderInteraction);
      sliderEl.addEventListener("touchstart", startSliderInteraction, { passive: true });
      sliderEl.addEventListener("change", endSliderInteraction);
      sliderEl.addEventListener("mouseup", endSliderInteraction);
      sliderEl.addEventListener("touchend", endSliderInteraction);
      sliderEl.addEventListener("touchcancel", endSliderInteraction);
    }
    if (typeof window !== "undefined" && typeof window.addEventListener === "function" && boundSliderWin !== window) {
      boundSliderWin = window;
      window.addEventListener("mouseup", endSliderInteraction);
      window.addEventListener("touchend", endSliderInteraction);
      window.addEventListener("touchcancel", endSliderInteraction);
      window.addEventListener("blur", endSliderInteraction);
    }
  }
  function updateLastPointerCoords(e) {
    if (!e) return;
    if (Number.isFinite(e.screenX) && Number.isFinite(e.screenY)) {
      lastPointerScreenX = e.screenX;
      lastPointerScreenY = e.screenY;
    }
    if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY)) {
      lastPointerClientX = e.clientX;
      lastPointerClientY = e.clientY;
    }
  }
  function isStationarySyntheticMouseMove(e) {
    if (!e) return false;
    const hasMovement = Number.isFinite(e.movementX) && Number.isFinite(e.movementY);
    if (hasMovement && (e.movementX !== 0 || e.movementY !== 0)) return false;
    if (Number.isFinite(e.screenX) && Number.isFinite(e.screenY) && lastPointerScreenX !== null) {
      return e.screenX === lastPointerScreenX && e.screenY === lastPointerScreenY;
    }
    if (Number.isFinite(e.clientX) && Number.isFinite(e.clientY) && lastPointerClientX !== null) {
      return e.clientX === lastPointerClientX && e.clientY === lastPointerClientY;
    }
    return false;
  }
  function isNavButtonKeptAlive(overlayEl) {
    return Boolean(state.keepNavButtonsOnHide && overlayEl?.classList && !overlayEl.classList.contains("disagall-ui-hidden-manual"));
  }
  function isActiveNavButtonTarget(target) {
    if (!target) return false;
    const el = typeof target.closest === "function" || target.classList ? target : target.parentElement || target.parentNode;
    if (!el) return false;
    const navBtn = (typeof el.closest === "function" ? el.closest(".disagall-nav-btn") : null) || (el.classList?.contains("disagall-nav-btn") ? el : null);
    return Boolean(navBtn && !navBtn.classList?.contains("disabled"));
  }
  function handleOverlayMouseMove(overlayEl, e) {
    if (!isOverlayActive()) return;
    const isHidden = isAnyUiHiddenClass(overlayEl);
    if (isNavButtonKeptAlive(overlayEl) && isActiveNavButtonTarget(e?.target)) {
      updateLastPointerCoords(e);
      if (!isHidden) startIdleTimerIfStopped();
      return;
    }
    const suppressed = isHidden && (isFullscreenTransitionGuarded() || isStationarySyntheticMouseMove(e));
    updateLastPointerCoords(e);
    if (suppressed) return;
    resetIdleTimer();
  }
  function bindImmersionEvents(overlayEl, sliderEl) {
    if (!overlayEl) return;
    bindFullscreenChangeListener();
    if (typeof overlayEl === "object" && !boundOverlayEls.has(overlayEl)) {
      boundOverlayEls.add(overlayEl);
      overlayEl.addEventListener("mousemove", (e) => handleOverlayMouseMove(overlayEl, e));
    }
    bindHeaderHoverEvents(overlayEl);
    bindSliderInteractionEvents(sliderEl);
  }

  // src/controller/recommend_controller.js
  var RECOMMEND_UNLOCK_DELAY_MS = 500;
  var RECOMMEND_LOCK_TOAST_DURATION_MS = 2500;
  var lastRecommendTime = 0;
  var isRecommending = false;
  var hasVotedCurrentPost = false;
  function clearRecommendTimers() {
    if (Array.isArray(state.recommendTimers)) {
      state.recommendTimers.forEach((timerId) => clearTimeout(timerId));
      state.recommendTimers = [];
    }
    if (state.recommendUnlockTimer !== null) {
      clearTimeout(state.recommendUnlockTimer);
      state.recommendUnlockTimer = null;
    }
    isRecommending = false;
  }
  function updateRecommendButtonUi() {
    const { recommendBtnEl } = state.elements;
    if (!recommendBtnEl) return;
    const count = getPostRecommendCount();
    const countText = count !== null ? ` (${count})` : "";
    const isLoggedIn = isUserLoggedIn();
    const isCodeEnforced = isGalleryCodeEnforced();
    const lockIcon = !isLoggedIn && isCodeEnforced ? " \u{1F512}" : "";
    const hintTitle = !isLoggedIn && isCodeEnforced ? "\uAC1C\uB150\uAE00 \uCD94\uCC9C (\uBE44\uD68C\uC6D0 \uCF54\uB4DC/\uB85C\uADF8\uC778 \uC81C\uD55C \uAC24\uB7EC\uB9AC - \uB2E8\uCD95\uD0A4: R)" : "\uAC1C\uB150\uAE00 \uCD94\uCC9C (\uB2E8\uCD95\uD0A4: R)";
    recommendBtnEl.title = hintTitle;
    recommendBtnEl.innerHTML = `
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
    </svg>
    <span>\uAC1C\uCD94${countText}${lockIcon}</span>
  `;
  }
  function markCurrentPostVoted(recommendBtnEl) {
    hasVotedCurrentPost = true;
    if (recommendBtnEl) recommendBtnEl.classList.add("voted");
  }
  function checkPreRecommendGuards(now, recommendBtnEl) {
    if (now - lastRecommendTime < CONFIG.RECOMMEND_THROTTLE_MS) {
      showViewerToast("\uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694.");
      return { proceed: false, returnValue: false };
    }
    const btn = getNativeRecommendButton();
    if (!btn) {
      showViewerToast("\uBCF8\uBB38\uC758 \uCD94\uCC9C \uBC84\uD2BC\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.");
      return { proceed: false, returnValue: false };
    }
    const isAlreadyVoted = hasVotedCurrentPost || isRecommendButtonDisabled(btn) || Boolean(recommendBtnEl && recommendBtnEl.classList.contains("voted"));
    if (isAlreadyVoted) {
      showViewerToast("\uC774\uBBF8 \uAC1C\uB150\uAE00 \uCD94\uCC9C\uC744 \uC644\uB8CC\uD55C \uAC8C\uC2DC\uAE00\uC785\uB2C8\uB2E4. \u{1F44D}");
      return { proceed: false, returnValue: true };
    }
    return { proceed: true, btn };
  }
  function handleMidRecommendCheck(beforeCount) {
    if (!isOverlayActive()) return;
    const midCount = getPostRecommendCount();
    updateRecommendButtonUi();
    if (midCount !== null && beforeCount !== null && midCount > beforeCount) {
      markCurrentPostVoted(state.elements.recommendBtnEl);
      showViewerToast("\uAC1C\uB150\uAE00 \uCD94\uCC9C\uC774 \uC644\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4! \u{1F44D}");
    }
  }
  function handleAfterRecommendCheck(beforeCount, isLoggedIn) {
    if (!isOverlayActive()) return;
    const afterCount = getPostRecommendCount();
    updateRecommendButtonUi();
    if (afterCount === null || beforeCount === null) return;
    const { recommendBtnEl } = state.elements;
    if (afterCount > beforeCount) {
      markCurrentPostVoted(recommendBtnEl);
      return;
    }
    hasVotedCurrentPost = false;
    if (!isLoggedIn) {
      if (recommendBtnEl) recommendBtnEl.classList.remove("voted");
      showViewerToast("\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD55C \uAC24\uB7EC\uB9AC\uC785\uB2C8\uB2E4. (\uBE44\uD68C\uC6D0 \uCD94\uCC9C \uC81C\uD55C \u{1F512})", RECOMMEND_LOCK_TOAST_DURATION_MS);
      return;
    }
    showViewerToast("\uCD94\uCC9C\uC774 \uBC18\uC601\uB418\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4. (\uC774\uBBF8 \uCD94\uCC9C\uD588\uAC70\uB098 \uC81C\uD55C\uB428)");
  }
  function scheduleRecommendSyncTimers(beforeCount, isLoggedIn) {
    if (Array.isArray(state.recommendTimers)) {
      state.recommendTimers.forEach((timerId) => clearTimeout(timerId));
    }
    state.recommendTimers = [
      setTimeout(() => handleMidRecommendCheck(beforeCount), CONFIG.RECOMMEND_SYNC_DELAYS[0]),
      setTimeout(() => handleAfterRecommendCheck(beforeCount, isLoggedIn), CONFIG.RECOMMEND_SYNC_DELAYS[1])
    ];
  }
  function finalizeRecommendLock(shouldUnlockAsync) {
    if (!shouldUnlockAsync) {
      isRecommending = false;
      return;
    }
    if (state.recommendUnlockTimer !== null) {
      clearTimeout(state.recommendUnlockTimer);
    }
    state.recommendUnlockTimer = setTimeout(() => {
      isRecommending = false;
      state.recommendUnlockTimer = null;
    }, RECOMMEND_UNLOCK_DELAY_MS);
  }
  function triggerPostRecommend() {
    if (!isOverlayActive() || isRecommending) return false;
    const now = Date.now();
    const guard = checkPreRecommendGuards(now, state.elements.recommendBtnEl);
    if (!guard.proceed) return guard.returnValue;
    const isLoggedIn = isUserLoggedIn();
    const isCodeEnforced = isGalleryCodeEnforced();
    const beforeCount = getPostRecommendCount();
    isRecommending = true;
    let shouldUnlockAsync = false;
    try {
      if (!dispatchRecommendClick(guard.btn)) {
        showViewerToast("\uCD94\uCC9C \uC2E4\uD589\uC5D0 \uC2E4\uD328\uD588\uC2B5\uB2C8\uB2E4.");
        return false;
      }
      lastRecommendTime = now;
      showViewerToast(!isLoggedIn && isCodeEnforced ? "\uAC1C\uCD94 \uC2DC\uB3C4 \uC911... (\uBE44\uD68C\uC6D0 \uCF54\uB4DC \uC81C\uD55C \uAC00\uB2A5 \u{1F512})" : "\uAC1C\uB150\uAE00 \uCD94\uCC9C\uC744 \uB20C\uB800\uC2B5\uB2C8\uB2E4! \u{1F44D}");
      scheduleRecommendSyncTimers(beforeCount, isLoggedIn);
      shouldUnlockAsync = true;
      return true;
    } catch (e) {
      showViewerToast("\uCD94\uCC9C \uC2E4\uD589 \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4.");
      return false;
    } finally {
      finalizeRecommendLock(shouldUnlockAsync);
    }
  }

  // src/controller/image_loader.js
  var imageLoadSeq = 0;
  var renderedLoadSeq = -1;
  var boundMainImgEls = /* @__PURE__ */ new WeakSet();
  function resetImageLoadSeq() {
    imageLoadSeq += 1;
    renderedLoadSeq = -1;
  }
  function resolveLazyOriginalUrl(img) {
    const attrUrl = img.getAttribute("data-original") || img.getAttribute("data-src") || img.getAttribute("data-url");
    if (attrUrl) return attrUrl;
    if (!img.dataset) return null;
    return img.dataset.original || img.dataset.src || img.dataset.url || null;
  }
  function preloadSinglePostImage(img) {
    if (!isPostBodyImage(img)) return;
    const orig = resolveLazyOriginalUrl(img);
    const needsPreload = img.src.includes("loading") || img.src.includes("blank.gif") || img.classList.contains("lazy");
    if (orig && needsPreload) {
      img.src = orig;
      img.classList.remove("lazy");
    }
  }
  function forcePreloadPostImages() {
    const imgs = document.querySelectorAll(`${POST_BODY_CONTAINER_SELECTORS} img, img`);
    imgs.forEach(preloadSinglePostImage);
    try {
      window.dispatchEvent(new Event("scroll"));
      window.dispatchEvent(new Event("resize"));
    } catch (e) {
    }
  }
  function collectPostImages() {
    state.postImages = extractPostImages(document);
    return state.postImages;
  }
  function updateNavAndCounterUi() {
    const { counterEl, prevBtnEl, nextBtnEl } = state.elements;
    const total = state.postImages.length;
    if (counterEl) {
      counterEl.textContent = `${state.currentIndex + 1} / ${total}`;
    }
    if (prevBtnEl) prevBtnEl.classList.toggle("disabled", total <= 1);
    if (nextBtnEl) nextBtnEl.classList.toggle("disabled", total <= 1);
  }
  function handleMainImgLoad() {
    if (renderedLoadSeq !== imageLoadSeq || !isOverlayActive()) return;
    if (state.zoom.scale <= CONFIG.ZOOM_EPSILON) {
      applyFittingAndPadding();
    }
  }
  function ensureMainImgLoadListener(mainImgEl) {
    if (!mainImgEl || typeof mainImgEl.addEventListener !== "function" || boundMainImgEls.has(mainImgEl)) {
      return;
    }
    mainImgEl.addEventListener("load", handleMainImgLoad);
    boundMainImgEls.add(mainImgEl);
  }
  function renderViewerImage(mainImgEl, loaderEl, src, alt, seq) {
    if (!mainImgEl || seq !== imageLoadSeq || !isOverlayActive()) return;
    ensureMainImgLoadListener(mainImgEl);
    renderedLoadSeq = seq;
    mainImgEl.src = src;
    mainImgEl.alt = alt;
    if (loaderEl) loaderEl.style.display = "none";
    mainImgEl.style.opacity = "1";
    if (state.zoom.scale <= CONFIG.ZOOM_EPSILON) {
      applyFittingAndPadding();
    }
  }
  function prepareImageLoadingUi() {
    const { loaderEl, mainImgEl } = state.elements;
    if (loaderEl) loaderEl.style.display = "flex";
    if (mainImgEl) {
      mainImgEl.style.opacity = "0";
      mainImgEl.referrerPolicy = "no-referrer-when-downgrade";
    }
    return { loaderEl, mainImgEl };
  }
  function attachTempImageHandlers(imgData, mainImgEl, loaderEl, seq) {
    const tempImg = new Image();
    tempImg.referrerPolicy = "no-referrer-when-downgrade";
    tempImg.onload = () => {
      tempImg.onload = null;
      tempImg.onerror = null;
      if (seq !== imageLoadSeq || !isOverlayActive()) return;
      renderViewerImage(mainImgEl, loaderEl, tempImg.src, imgData.alt, seq);
    };
    tempImg.onerror = () => {
      tempImg.onload = null;
      tempImg.onerror = null;
      if (seq !== imageLoadSeq || !isOverlayActive()) return;
      const fallbackSrc = imgData.element && (imgData.element.currentSrc || imgData.element.src) || imgData.url;
      renderViewerImage(mainImgEl, loaderEl, fallbackSrc, imgData.alt, seq);
    };
    tempImg.src = imgData.url;
  }
  function showImage(index) {
    if (state.postImages.length === 0) return;
    const seq = ++imageLoadSeq;
    renderedLoadSeq = -1;
    resetZoom(true);
    state.currentIndex = (index + state.postImages.length) % state.postImages.length;
    updateNavAndCounterUi();
    const imgData = state.postImages[state.currentIndex];
    const { loaderEl, mainImgEl } = prepareImageLoadingUi();
    attachTempImageHandlers(imgData, mainImgEl, loaderEl, seq);
  }
  function notifyLastImageStatus() {
    if (!isOverlayActive()) return;
    const total = state.postImages.length;
    if (total >= 2 && state.currentIndex === total - 1) {
      showViewerToast(
        `\uB9C8\uC9C0\uB9C9 \uC0AC\uC9C4\uC785\uB2C8\uB2E4 (${total} / ${total})`,
        CONFIG.LAST_IMAGE_TOAST_DURATION,
        { compact: true, tag: "last-image" }
      );
      return;
    }
    dismissViewerToast("last-image");
  }
  function navigate(direction) {
    showImage(state.currentIndex + direction);
    notifyLastImageStatus();
  }
  function findImageIndexByUrl(searchUrl) {
    if (!searchUrl) return -1;
    return state.postImages.findIndex(
      (item) => item.url === searchUrl || searchUrl.includes(item.url) || item.url.includes(searchUrl)
    );
  }
  function findTargetImageIndex(targetSrc) {
    if (targetSrc) {
      const directIdx = findImageIndexByUrl(getCleanOriginalUrl(targetSrc));
      if (directIdx !== -1) return directIdx;
    }
    const fallbackIdx = findImageIndexByUrl(state.lastRightClickedImgSrc);
    return fallbackIdx !== -1 ? fallbackIdx : 0;
  }

  // src/controller/overlay_bindings.js
  function bindStopPropagationClick(el, handler) {
    if (!el) return;
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      handler();
    });
  }
  function bindOverlayButtons(onCloseViewer) {
    const { prevBtnEl, nextBtnEl, recommendBtnEl, fullscreenBtnEl } = state.elements;
    const keepNavBtnEl = state.elements.keepNavBtnEl || (typeof document !== "undefined" ? document.getElementById("disagall-btn-keep-nav") : null);
    const closeBtnEl = document.getElementById("disagall-close-btn");
    if (closeBtnEl) closeBtnEl.addEventListener("click", onCloseViewer);
    bindStopPropagationClick(recommendBtnEl, triggerPostRecommend);
    bindStopPropagationClick(keepNavBtnEl, toggleKeepNavOnHide);
    bindStopPropagationClick(fullscreenBtnEl, toggleFullscreen);
    bindStopPropagationClick(prevBtnEl, () => navigate(-1));
    bindStopPropagationClick(nextBtnEl, () => navigate(1));
  }
  function applySliderPaddingInput(rawValue, sliderValEl) {
    const numeric = typeof rawValue === "string" && rawValue.trim() !== "" ? Number(rawValue) : rawValue;
    const nextPadding = normalizePaddingValue(numeric);
    if (nextPadding === null) return null;
    state.isFullscreenPaddingZero = false;
    applyPaddingSetting(nextPadding, { refit: true });
    if (sliderValEl && sliderValEl !== state.elements.sliderValEl) {
      sliderValEl.textContent = `${state.currentPadding}px`;
    }
    markLocalPaddingModified();
    return state.currentPadding;
  }
  function bindPaddingSlider(sliderEl, sliderValEl) {
    if (!sliderEl) return;
    sliderEl.addEventListener("input", (e) => {
      if (applySliderPaddingInput(e?.target?.value ?? sliderEl.value, sliderValEl) === null) return;
      resetIdleTimer();
      schedulePaddingSave();
    });
    sliderEl.addEventListener("change", (e) => {
      if (e?.target?.value !== void 0) {
        applySliderPaddingInput(e.target.value, sliderValEl);
      } else {
        markLocalPaddingModified();
      }
      clearPaddingSaveTimer();
      persistPaddingSetting();
    });
  }
  function bindOverlayBackdrop(overlayEl, onCloseViewer) {
    if (!overlayEl) return;
    overlayEl.addEventListener("click", (e) => {
      if (consumeSuppressedBackdropClick()) return;
      const target = e?.target;
      if (!target) return;
      if (target === overlayEl || target.id === "disagall-stage" || target.id === "disagall-img-wrapper") {
        onCloseViewer();
      }
    });
  }
  function bindOverlayControls(onCloseViewer) {
    const { overlayEl, sliderEl, sliderValEl } = state.elements;
    bindOverlayButtons(onCloseViewer);
    bindPaddingSlider(sliderEl, sliderValEl);
    bindOverlayBackdrop(overlayEl, onCloseViewer);
  }

  // src/controller/viewer_shortcuts.js
  var shortcutCallbacks = {
    onOpenViewer: () => {
    },
    onCloseViewer: () => {
    },
    canOpenGlobalShortcut: () => true
  };
  function setViewerShortcutCallbacks(callbacks = {}) {
    shortcutCallbacks = { ...shortcutCallbacks, ...callbacks };
  }
  var KEY_ACTIONS = {
    "Escape": () => getFullscreenElement() ? exitFullscreenSafely() : shortcutCallbacks.onCloseViewer(),
    "ArrowLeft": () => navigate(-1),
    "a": () => navigate(-1),
    "A": () => navigate(-1),
    "ArrowRight": () => navigate(1),
    "d": () => navigate(1),
    "D": () => navigate(1),
    "ArrowUp": () => navigatePost("up"),
    "w": () => navigatePost("up"),
    "W": () => navigatePost("up"),
    "ArrowDown": () => navigatePost("down"),
    "s": () => navigatePost("down"),
    "S": () => navigatePost("down"),
    "r": () => triggerPostRecommend(),
    "R": () => triggerPostRecommend(),
    "c": () => triggerPostRecommend(),
    "C": () => triggerPostRecommend(),
    "h": () => toggleUiManual(),
    "H": () => toggleUiManual(),
    "f": () => toggleFullscreen(),
    "F": () => toggleFullscreen()
  };
  var CODE_ACTIONS = {
    "KeyA": () => navigate(-1),
    "KeyD": () => navigate(1),
    "KeyW": () => navigatePost("up"),
    "KeyS": () => navigatePost("down"),
    "KeyR": () => triggerPostRecommend(),
    "KeyC": () => triggerPostRecommend(),
    "KeyH": () => toggleUiManual(),
    "KeyF": () => toggleFullscreen()
  };
  function handleKeyDown(e) {
    if (!isOverlayActive() || !e || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isEditableTarget(e.target)) {
      if (e.key === "Escape" && typeof e.target.blur === "function") e.target.blur();
      return;
    }
    if (isExternalModalOpen()) return;
    const action = KEY_ACTIONS[e.key] || (e.code ? CODE_ACTIONS[e.code] : null);
    if (!action) return;
    if (typeof e.preventDefault === "function") e.preventDefault();
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    action();
  }
  function handleGlobalViewerShortcut(e) {
    if (!e || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return false;
    if (isOverlayActive() || isExternalModalOpen()) return false;
    if (typeof shortcutCallbacks.canOpenGlobalShortcut === "function" && !shortcutCallbacks.canOpenGlobalShortcut()) {
      return false;
    }
    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    if (isEditableTarget(e.target) || isEditableTarget(activeEl)) return false;
    if (e.key !== "v" && e.key !== "V" && e.code !== "KeyV") return false;
    shortcutCallbacks.onOpenViewer();
    return true;
  }

  // src/controller/viewer_controller.js
  var boundPageHideWin = null;
  var boundContextMenuDoc = null;
  var boundResizeWin = null;
  var boundMessageWin = null;
  function createOverlay() {
    if (state.elements.overlayEl) return;
    const overlay = document.createElement("div");
    overlay.id = "disagall-viewer-overlay";
    overlay.innerHTML = buildOverlayHtml();
    document.body.appendChild(overlay);
    cacheOverlayElements();
    syncKeepNavOverlayState();
    const { overlayEl, mainImgEl, sliderEl } = state.elements;
    bindOverlayControls(closeViewer);
    bindImmersionEvents(overlayEl, sliderEl);
    ensureMainImgLoadListener(mainImgEl);
    setupZoomEvents(mainImgEl);
    window.addEventListener("keydown", handleKeyDown, true);
  }
  function blurActiveEditable() {
    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    if (isEditableTarget(activeEl) && typeof activeEl.blur === "function") activeEl.blur();
  }
  function activateOverlayDom(overlayEl) {
    blurActiveEditable();
    const wasActive = isOverlayActive();
    if (!wasActive) {
      resetFullscreenState();
      state.previousBodyOverflow = document.body.style.overflow;
    }
    overlayEl.classList.add("active");
    document.body.style.overflow = "hidden";
    return wasActive;
  }
  function syncInitialViewerMode(overlayEl, wasActive) {
    if (state.autoFullscreen) {
      hideUi(true, { hideNav: false });
      enterAutoFullscreenOnOpen();
      return;
    }
    showUi();
    resetIdleTimer();
    if (!wasActive && getFullscreenElement() === overlayEl) exitFullscreenSafely();
  }
  function openViewer(targetSrc, isAuto = false) {
    forcePreloadPostImages();
    collectPostImages();
    if (state.postImages.length === 0) {
      if (!isAuto) alert("\uB514\uC2DC \uC0AC\uC9C4 \uBDF0\uC5B4: \uAC8C\uC2DC\uAE00 \uBCF8\uBB38\uC5D0\uC11C \uAC10\uC0C1 \uAC00\uB2A5\uD55C \uC774\uBBF8\uC9C0\uB97C \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.");
      return;
    }
    cancelPendingPostNavigation();
    clearAutoOpenPollTimer();
    dismissNoPhotoNotice();
    createOverlay();
    const { overlayEl } = state.elements;
    if (!overlayEl) return;
    const targetIndex = findTargetImageIndex(targetSrc);
    const wasActive = activateOverlayDom(overlayEl);
    syncKeepNavOverlayState();
    updateRecommendButtonUi();
    showImage(targetIndex);
    syncInitialViewerMode(overlayEl, wasActive);
  }
  function closeViewer() {
    resetImageLoadSeq();
    cancelPendingPostNavigation();
    clearAutoOpenPollTimer();
    dismissNoPhotoNotice();
    dismissViewerToast();
    clearRecommendTimers();
    clearIdleTimer();
    cancelResizeRaf();
    const { overlayEl } = state.elements;
    if (overlayEl) {
      overlayEl.classList.remove("active");
      document.body.style.overflow = state.previousBodyOverflow;
    }
    flushPaddingSave();
    resetImmersionGuards();
    resetFullscreenState();
    showUi();
    resetZoom();
    cancelZoomRaf();
    exitFullscreenSafely();
  }
  setPostNavCallbacks({
    onOpenViewer: (targetSrc, isAuto) => openViewer(targetSrc, isAuto),
    onPreloadAndCollect: () => {
      forcePreloadPostImages();
      collectPostImages();
      return state.postImages;
    }
  });
  setViewerShortcutCallbacks({
    onOpenViewer: () => openViewer(),
    onCloseViewer: () => closeViewer(),
    canOpenGlobalShortcut: () => hasPostBodyContainer()
  });
  function hasPostBodyContainer() {
    if (typeof document === "undefined" || typeof document.querySelector !== "function") return false;
    return Boolean(document.querySelector(POST_BODY_CONTAINER_SELECTORS));
  }
  function openViewerForImageTarget(target) {
    if (isOverlayActive() || !target || typeof target.closest !== "function") return false;
    if (target.closest("#disagall-viewer-overlay")) return false;
    const img = target.closest("img");
    if (!img || typeof img.closest !== "function" || !img.closest(POST_BODY_CONTAINER_SELECTORS)) return false;
    if (!isPostBodyImage(img)) return false;
    openViewer(getBestImgUrl(img));
    return isOverlayActive();
  }
  function clearQuickLauncherTimer() {
    if (state.quickLauncherTimer === null) return;
    clearTimeout(state.quickLauncherTimer);
    state.quickLauncherTimer = null;
  }
  function scheduleQuickLauncherFallback(fn, delayMs = CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS) {
    if (typeof fn !== "function") return;
    clearQuickLauncherTimer();
    let fired = false;
    const timerId = setTimeout(() => {
      fired = true;
      state.quickLauncherTimer = null;
      fn();
    }, delayMs);
    state.quickLauncherTimer = fired ? null : timerId;
  }
  function bindContextMenuTracker() {
    if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
    if (boundContextMenuDoc === document) return;
    boundContextMenuDoc = document;
    document.addEventListener("contextmenu", (e) => {
      const target = e.target;
      state.lastRightClickedImgSrc = target && target.tagName === "IMG" && isPostBodyImage(target) ? getBestImgUrl(target) : null;
    }, true);
  }
  function cancelResizeRaf() {
    if (state.resizeRafId === null) return;
    cancelAnimationFrame(state.resizeRafId);
    state.resizeRafId = null;
  }
  function bindResizeHandler() {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    if (boundResizeWin === window) return;
    boundResizeWin = window;
    window.addEventListener("resize", () => {
      if (!isOverlayActive()) return;
      cancelResizeRaf();
      let fired = false;
      const rafId = requestAnimationFrame(() => {
        fired = true;
        state.resizeRafId = null;
        if (isOverlayActive() && state.zoom.scale <= CONFIG.ZOOM_EPSILON) applyFittingAndPadding();
      });
      state.resizeRafId = fired ? null : rafId;
    });
  }
  function bindTestOpenListener() {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    if (boundMessageWin === window) return;
    boundMessageWin = window;
    window.addEventListener("message", (event) => {
      if (event.origin && event.origin !== window.location.origin && window.location.origin !== "null") return;
      if (event.data && event.data.action === "disagall_test_open") openViewer();
    });
  }
  function handlePageHideCleanup() {
    cancelPendingPostNavigation();
    clearAutoOpenPollTimer();
    clearQuickLauncherTimer();
    flushPaddingSave();
  }
  function bindPageHideCleanup() {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return;
    if (boundPageHideWin === window) return;
    boundPageHideWin = window;
    window.addEventListener("pagehide", handlePageHideCleanup);
  }
  function initViewerBase() {
    initImmersionSettings();
    bindContextMenuTracker();
    bindResizeHandler();
    bindTestOpenListener();
    bindPageHideCleanup();
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => checkAutoOpen());
    } else {
      checkAutoOpen();
    }
  }

  // src/userscript.js
  (function() {
    "use strict";
    if (true) {
      if (typeof GM_addStyle !== "undefined") {
        GM_addStyle('/* Disagall Viewer Overlay Styles */\n#disagall-viewer-overlay {\n  position: fixed;\n  top: 0;\n  left: 0;\n  width: 100vw;\n  height: 100vh;\n  background-color: rgba(8, 9, 12, 0.96);\n  backdrop-filter: blur(16px);\n  -webkit-backdrop-filter: blur(16px);\n  z-index: 99999999;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  align-items: center;\n  user-select: none;\n  opacity: 0;\n  visibility: hidden;\n  transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.25s;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;\n  box-sizing: border-box;\n  color: #f0f2f5;\n  overflow: hidden;\n}\n\n#disagall-viewer-overlay.active {\n  opacity: 1;\n  visibility: visible;\n}\n\n/* Header Controls Bar */\n.disagall-header {\n  position: absolute;\n  top: 0;\n  left: 0;\n  width: 100%;\n  padding: 12px 24px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  background: linear-gradient(180deg, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0) 100%);\n  z-index: 10;\n  box-sizing: border-box;\n  opacity: 1;\n  pointer-events: auto;\n  transition: opacity 0.15s ease;\n}\n\n.disagall-header-left {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n\n.disagall-title {\n  font-size: 15px;\n  font-weight: 700;\n  letter-spacing: -0.3px;\n  color: #3b82f6;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.disagall-counter {\n  font-size: 14px;\n  font-weight: 600;\n  background: rgba(255, 255, 255, 0.12);\n  padding: 4px 10px;\n  border-radius: 20px;\n  color: #e2e8f0;\n}\n\n.disagall-info-badge {\n  font-size: 12px;\n  font-weight: 500;\n  color: #94a3b8;\n  background: rgba(255, 255, 255, 0.06);\n  padding: 3px 8px;\n  border-radius: 6px;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n}\n\n.disagall-header-center {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  background: rgba(20, 24, 33, 0.85);\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  padding: 6px 16px;\n  border-radius: 30px;\n  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);\n}\n\n.disagall-padding-control {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-size: 13px;\n  color: #cbd5e1;\n}\n\n.disagall-slider-label {\n  font-weight: 500;\n  display: flex;\n  align-items: center;\n  gap: 4px;\n}\n\n.disagall-slider {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 110px;\n  height: 4px;\n  border-radius: 2px;\n  background: #334155;\n  outline: none;\n  cursor: pointer;\n}\n\n.disagall-slider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: #3b82f6;\n  cursor: pointer;\n  transition: transform 0.15s ease, background-color 0.15s ease;\n}\n\n.disagall-slider::-webkit-slider-thumb:hover {\n  transform: scale(1.25);\n  background: #60a5fa;\n}\n\n.disagall-padding-val {\n  min-width: 38px;\n  font-weight: 600;\n  font-size: 12px;\n  color: #60a5fa;\n  text-align: right;\n}\n\n.disagall-header-right {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n\n.disagall-btn {\n  background: rgba(255, 255, 255, 0.08);\n  border: 1px solid rgba(255, 255, 255, 0.12);\n  color: #f1f5f9;\n  border-radius: 8px;\n  padding: 6px 12px;\n  font-size: 13px;\n  font-weight: 500;\n  cursor: pointer;\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  transition: all 0.15s ease;\n}\n\n.disagall-btn:hover {\n  background: rgba(255, 255, 255, 0.18);\n  border-color: rgba(255, 255, 255, 0.25);\n  transform: translateY(-1px);\n}\n\n.disagall-btn-recommend {\n  background: rgba(59, 130, 246, 0.2);\n  border-color: rgba(96, 165, 250, 0.45);\n  color: #93c5fd;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-weight: 600;\n  padding: 6px 13px;\n  transition: all 0.2s ease;\n}\n\n.disagall-btn-recommend:hover {\n  background: rgba(59, 130, 246, 0.38);\n  border-color: rgba(96, 165, 250, 0.75);\n  color: #ffffff;\n  transform: translateY(-1px);\n}\n\n.disagall-btn-recommend:active,\n.disagall-btn-recommend.voted {\n  background: #2563eb;\n  border-color: #3b82f6;\n  color: #ffffff;\n  transform: scale(0.96);\n}\n\n.disagall-btn-recommend svg {\n  flex-shrink: 0;\n  transition: transform 0.2s ease;\n}\n\n.disagall-btn-recommend:hover svg {\n  transform: scale(1.18) rotate(-6deg);\n}\n\n.disagall-btn-keep-nav,\n.disagall-btn-fullscreen {\n  background: rgba(255, 255, 255, 0.08);\n  border-color: rgba(255, 255, 255, 0.14);\n  color: #e2e8f0;\n}\n\n.disagall-btn-keep-nav.active,\n.disagall-btn-fullscreen.active {\n  background: rgba(59, 130, 246, 0.3);\n  border-color: rgba(96, 165, 250, 0.65);\n  color: #ffffff;\n}\n\n.disagall-btn-close {\n  background: rgba(239, 68, 68, 0.2);\n  border-color: rgba(239, 68, 68, 0.35);\n  color: #fca5a5;\n  font-size: 16px;\n  font-weight: bold;\n  padding: 6px 14px;\n}\n\n.disagall-btn-close:hover {\n  background: rgba(239, 68, 68, 0.4);\n  color: #ffffff;\n}\n\n/* Stage & Main Photo Area */\n.disagall-stage {\n  flex: 1;\n  width: 100%;\n  height: 100%;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  position: relative;\n  overflow: hidden;\n  box-sizing: border-box;\n  transition: padding-top 0.25s ease, padding-bottom 0.25s ease;\n  /* Dynamic padding set via JS based on UI visibility, slider & aspect ratio */\n}\n\n.disagall-img-wrapper {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  width: 100%;\n  height: 100%;\n  position: relative;\n  transition: all 0.2s ease-out;\n}\n\n.disagall-img {\n  display: block;\n  object-fit: contain;\n  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8);\n  border-radius: 2px;\n  transition: max-width 0.15s ease, max-height 0.15s ease, opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);\n  will-change: transform, max-width, max-height;\n}\n\n/* Portrait/landscape fitting dimensions are applied inline via applyFittingAndPadding() */\n\n/* Navigation Arrow Buttons */\n.disagall-nav-btn {\n  position: absolute;\n  top: 50%;\n  transform: translateY(-50%);\n  width: 54px;\n  height: 90px;\n  background: rgba(15, 17, 23, 0.4);\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  color: #ffffff;\n  display: flex;\n  flex-direction: column;\n  justify-content: center;\n  align-items: center;\n  cursor: pointer;\n  z-index: 20;\n  opacity: 1;\n  pointer-events: auto;\n  transition: background 0.2s ease, border-color 0.2s ease, width 0.2s ease, opacity 0.15s ease;\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n\n.disagall-nav-btn-prev {\n  left: 0;\n  border-top-right-radius: 12px;\n  border-bottom-right-radius: 12px;\n  border-left: none;\n}\n\n.disagall-nav-btn-next {\n  right: 0;\n  border-top-left-radius: 12px;\n  border-bottom-left-radius: 12px;\n  border-right: none;\n}\n\n.disagall-nav-btn:hover {\n  background: rgba(30, 41, 59, 0.85);\n  border-color: rgba(59, 130, 246, 0.4);\n  width: 64px;\n}\n\n.disagall-nav-btn svg {\n  width: 24px;\n  height: 24px;\n  fill: currentColor;\n}\n\n.disagall-nav-hint {\n  font-size: 10px;\n  font-weight: 600;\n  color: #94a3b8;\n  margin-top: 4px;\n}\n\n.disagall-nav-btn.disabled {\n  opacity: 0.25;\n  cursor: not-allowed;\n  pointer-events: none;\n}\n\n/* Footer & Hints */\n.disagall-footer {\n  position: absolute;\n  bottom: 0;\n  left: 0;\n  width: 100%;\n  padding: 10px 24px;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  background: linear-gradient(0deg, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0) 100%);\n  z-index: 10;\n  box-sizing: border-box;\n  opacity: 1;\n  pointer-events: auto;\n  transition: opacity 0.15s ease;\n}\n\n.disagall-keyhints {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: center;\n  gap: 8px 16px;\n  font-size: 12px;\n  color: #94a3b8;\n}\n\n.disagall-keyhint {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n}\n\n.disagall-kbd {\n  background: rgba(255, 255, 255, 0.12);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  border-radius: 4px;\n  padding: 2px 6px;\n  font-size: 11px;\n  font-weight: 600;\n  color: #f1f5f9;\n  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);\n}\n\n/* Loader Animation */\n.disagall-loader {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 12px;\n  color: #60a5fa;\n  font-size: 14px;\n  font-weight: 500;\n  z-index: 15;\n}\n\n.disagall-spinner {\n  width: 40px;\n  height: 40px;\n  border: 3px solid rgba(59, 130, 246, 0.2);\n  border-top-color: #3b82f6;\n  border-radius: 50%;\n  animation: disagall-spin 0.8s linear infinite;\n}\n\n@keyframes disagall-spin {\n  to { transform: rotate(360deg); }\n}\n\n/* Toast Notification */\n.disagall-toast {\n  position: absolute;\n  top: 72px;\n  left: 50%;\n  transform: translateX(-50%) translateY(-10px);\n  background: rgba(15, 23, 42, 0.92);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  color: #f8fafc;\n  padding: 8px 18px;\n  border-radius: 20px;\n  font-size: 13px;\n  font-weight: 500;\n  letter-spacing: -0.3px;\n  pointer-events: none;\n  opacity: 0;\n  visibility: hidden;\n  transition: opacity 0.22s ease, transform 0.22s ease, visibility 0.22s;\n  z-index: 100;\n  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);\n}\n\n.disagall-toast.show {\n  opacity: 1;\n  visibility: visible;\n  transform: translateX(-50%) translateY(0);\n}\n\n.disagall-toast.disagall-toast-compact {\n  padding: 5px 12px;\n  font-size: 12px;\n  border-radius: 16px;\n  background: rgba(15, 23, 42, 0.84);\n  border-color: rgba(255, 255, 255, 0.14);\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);\n}\n\n/* No Photo Notice Floating Banner (When navigating into a post without photos / no photo tab) */\n.disagall-no-photo-notice {\n  position: fixed;\n  top: 24px;\n  left: 50%;\n  transform: translateX(-50%);\n  background: rgba(15, 23, 42, 0.94);\n  backdrop-filter: blur(12px);\n  -webkit-backdrop-filter: blur(12px);\n  border: 1px solid rgba(255, 255, 255, 0.15);\n  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(59, 130, 246, 0.2);\n  color: #f8fafc;\n  padding: 10px 18px;\n  border-radius: 30px;\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  z-index: 99999999;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n  font-size: 13px;\n  font-weight: 500;\n  animation: disagall-slide-down 0.25s cubic-bezier(0.16, 1, 0.3, 1);\n}\n\n@keyframes disagall-slide-down {\n  from {\n    opacity: 0;\n    transform: translateX(-50%) translateY(-12px);\n  }\n  to {\n    opacity: 1;\n    transform: translateX(-50%) translateY(0);\n  }\n}\n\n.disagall-notice-content {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.disagall-notice-icon {\n  font-size: 16px;\n}\n\n.disagall-notice-text {\n  color: #e2e8f0;\n  letter-spacing: -0.2px;\n}\n\n.disagall-notice-btns {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.disagall-notice-btn {\n  background: rgba(255, 255, 255, 0.1);\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  color: #f1f5f9;\n  border-radius: 14px;\n  padding: 4px 10px;\n  font-size: 12px;\n  font-weight: 600;\n  cursor: pointer;\n  transition: all 0.15s ease;\n}\n\n.disagall-notice-btn:hover {\n  background: #3b82f6;\n  border-color: #60a5fa;\n  color: #ffffff;\n}\n\n.disagall-notice-btn.close {\n  background: transparent;\n  border: none;\n  color: #94a3b8;\n  padding: 4px 8px;\n}\n\n.disagall-notice-btn.close:hover {\n  color: #ffffff;\n}\n\n/* Immersion Mode (Idle Auto-Hide & Manual Toggle) */\n#disagall-viewer-overlay.disagall-idle,\n#disagall-viewer-overlay.disagall-ui-hidden {\n  cursor: none;\n}\n\n/* Override inline cursor on image/controls while hidden, preserving grabbing cursor during zoom pan drag */\n#disagall-viewer-overlay.disagall-idle *:not([style*="grabbing"]),\n#disagall-viewer-overlay.disagall-ui-hidden *:not([style*="grabbing"]) {\n  cursor: none !important;\n}\n\n#disagall-viewer-overlay.disagall-idle .disagall-header,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-header,\n#disagall-viewer-overlay.disagall-idle .disagall-footer,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-footer,\n#disagall-viewer-overlay.disagall-idle .disagall-nav-btn,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-nav-btn {\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.3s ease;\n}\n\n/* Keep photo navigation buttons subtly visible while idle or fullscreen (excluding manual H hide and single-image .disabled) */\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled),\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled) {\n  opacity: 0.35;\n  pointer-events: auto;\n  cursor: pointer !important;\n  transition: opacity 0.25s ease, background 0.2s ease, border-color 0.2s ease, width 0.2s ease;\n}\n\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled) *,\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled) * {\n  cursor: pointer !important;\n}\n\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled):hover,\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled):hover {\n  opacity: 1;\n}\n\n/* Floating Quick Launcher Button for Userscript / Safari */\n#disagall-quick-launcher {\n  position: fixed;\n  bottom: 24px;\n  right: 24px;\n  z-index: 999990;\n  background: linear-gradient(135deg, #2563eb, #1d4ed8);\n  color: #ffffff;\n  border: 1px solid rgba(255, 255, 255, 0.2);\n  border-radius: 30px;\n  padding: 10px 18px;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;\n  font-size: 13px;\n  font-weight: 700;\n  line-height: 1.2;\n  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.4);\n  cursor: pointer;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n\n#disagall-quick-launcher:hover {\n  transform: translateY(-3px) scale(1.03);\n  box-shadow: 0 12px 32px rgba(37, 99, 235, 0.6);\n  background: linear-gradient(135deg, #3b82f6, #2563eb);\n}\n\n');
      } else {
        const style = document.createElement("style");
        style.textContent = '/* Disagall Viewer Overlay Styles */\n#disagall-viewer-overlay {\n  position: fixed;\n  top: 0;\n  left: 0;\n  width: 100vw;\n  height: 100vh;\n  background-color: rgba(8, 9, 12, 0.96);\n  backdrop-filter: blur(16px);\n  -webkit-backdrop-filter: blur(16px);\n  z-index: 99999999;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  align-items: center;\n  user-select: none;\n  opacity: 0;\n  visibility: hidden;\n  transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.25s;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;\n  box-sizing: border-box;\n  color: #f0f2f5;\n  overflow: hidden;\n}\n\n#disagall-viewer-overlay.active {\n  opacity: 1;\n  visibility: visible;\n}\n\n/* Header Controls Bar */\n.disagall-header {\n  position: absolute;\n  top: 0;\n  left: 0;\n  width: 100%;\n  padding: 12px 24px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  background: linear-gradient(180deg, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0) 100%);\n  z-index: 10;\n  box-sizing: border-box;\n  opacity: 1;\n  pointer-events: auto;\n  transition: opacity 0.15s ease;\n}\n\n.disagall-header-left {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n\n.disagall-title {\n  font-size: 15px;\n  font-weight: 700;\n  letter-spacing: -0.3px;\n  color: #3b82f6;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.disagall-counter {\n  font-size: 14px;\n  font-weight: 600;\n  background: rgba(255, 255, 255, 0.12);\n  padding: 4px 10px;\n  border-radius: 20px;\n  color: #e2e8f0;\n}\n\n.disagall-info-badge {\n  font-size: 12px;\n  font-weight: 500;\n  color: #94a3b8;\n  background: rgba(255, 255, 255, 0.06);\n  padding: 3px 8px;\n  border-radius: 6px;\n  border: 1px solid rgba(255, 255, 255, 0.08);\n}\n\n.disagall-header-center {\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  background: rgba(20, 24, 33, 0.85);\n  border: 1px solid rgba(255, 255, 255, 0.1);\n  padding: 6px 16px;\n  border-radius: 30px;\n  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);\n}\n\n.disagall-padding-control {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-size: 13px;\n  color: #cbd5e1;\n}\n\n.disagall-slider-label {\n  font-weight: 500;\n  display: flex;\n  align-items: center;\n  gap: 4px;\n}\n\n.disagall-slider {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 110px;\n  height: 4px;\n  border-radius: 2px;\n  background: #334155;\n  outline: none;\n  cursor: pointer;\n}\n\n.disagall-slider::-webkit-slider-thumb {\n  -webkit-appearance: none;\n  appearance: none;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: #3b82f6;\n  cursor: pointer;\n  transition: transform 0.15s ease, background-color 0.15s ease;\n}\n\n.disagall-slider::-webkit-slider-thumb:hover {\n  transform: scale(1.25);\n  background: #60a5fa;\n}\n\n.disagall-padding-val {\n  min-width: 38px;\n  font-weight: 600;\n  font-size: 12px;\n  color: #60a5fa;\n  text-align: right;\n}\n\n.disagall-header-right {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n\n.disagall-btn {\n  background: rgba(255, 255, 255, 0.08);\n  border: 1px solid rgba(255, 255, 255, 0.12);\n  color: #f1f5f9;\n  border-radius: 8px;\n  padding: 6px 12px;\n  font-size: 13px;\n  font-weight: 500;\n  cursor: pointer;\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  transition: all 0.15s ease;\n}\n\n.disagall-btn:hover {\n  background: rgba(255, 255, 255, 0.18);\n  border-color: rgba(255, 255, 255, 0.25);\n  transform: translateY(-1px);\n}\n\n.disagall-btn-recommend {\n  background: rgba(59, 130, 246, 0.2);\n  border-color: rgba(96, 165, 250, 0.45);\n  color: #93c5fd;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-weight: 600;\n  padding: 6px 13px;\n  transition: all 0.2s ease;\n}\n\n.disagall-btn-recommend:hover {\n  background: rgba(59, 130, 246, 0.38);\n  border-color: rgba(96, 165, 250, 0.75);\n  color: #ffffff;\n  transform: translateY(-1px);\n}\n\n.disagall-btn-recommend:active,\n.disagall-btn-recommend.voted {\n  background: #2563eb;\n  border-color: #3b82f6;\n  color: #ffffff;\n  transform: scale(0.96);\n}\n\n.disagall-btn-recommend svg {\n  flex-shrink: 0;\n  transition: transform 0.2s ease;\n}\n\n.disagall-btn-recommend:hover svg {\n  transform: scale(1.18) rotate(-6deg);\n}\n\n.disagall-btn-keep-nav,\n.disagall-btn-fullscreen {\n  background: rgba(255, 255, 255, 0.08);\n  border-color: rgba(255, 255, 255, 0.14);\n  color: #e2e8f0;\n}\n\n.disagall-btn-keep-nav.active,\n.disagall-btn-fullscreen.active {\n  background: rgba(59, 130, 246, 0.3);\n  border-color: rgba(96, 165, 250, 0.65);\n  color: #ffffff;\n}\n\n.disagall-btn-close {\n  background: rgba(239, 68, 68, 0.2);\n  border-color: rgba(239, 68, 68, 0.35);\n  color: #fca5a5;\n  font-size: 16px;\n  font-weight: bold;\n  padding: 6px 14px;\n}\n\n.disagall-btn-close:hover {\n  background: rgba(239, 68, 68, 0.4);\n  color: #ffffff;\n}\n\n/* Stage & Main Photo Area */\n.disagall-stage {\n  flex: 1;\n  width: 100%;\n  height: 100%;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  position: relative;\n  overflow: hidden;\n  box-sizing: border-box;\n  transition: padding-top 0.25s ease, padding-bottom 0.25s ease;\n  /* Dynamic padding set via JS based on UI visibility, slider & aspect ratio */\n}\n\n.disagall-img-wrapper {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  width: 100%;\n  height: 100%;\n  position: relative;\n  transition: all 0.2s ease-out;\n}\n\n.disagall-img {\n  display: block;\n  object-fit: contain;\n  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8);\n  border-radius: 2px;\n  transition: max-width 0.15s ease, max-height 0.15s ease, opacity 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);\n  will-change: transform, max-width, max-height;\n}\n\n/* Portrait/landscape fitting dimensions are applied inline via applyFittingAndPadding() */\n\n/* Navigation Arrow Buttons */\n.disagall-nav-btn {\n  position: absolute;\n  top: 50%;\n  transform: translateY(-50%);\n  width: 54px;\n  height: 90px;\n  background: rgba(15, 17, 23, 0.4);\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  color: #ffffff;\n  display: flex;\n  flex-direction: column;\n  justify-content: center;\n  align-items: center;\n  cursor: pointer;\n  z-index: 20;\n  opacity: 1;\n  pointer-events: auto;\n  transition: background 0.2s ease, border-color 0.2s ease, width 0.2s ease, opacity 0.15s ease;\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n\n.disagall-nav-btn-prev {\n  left: 0;\n  border-top-right-radius: 12px;\n  border-bottom-right-radius: 12px;\n  border-left: none;\n}\n\n.disagall-nav-btn-next {\n  right: 0;\n  border-top-left-radius: 12px;\n  border-bottom-left-radius: 12px;\n  border-right: none;\n}\n\n.disagall-nav-btn:hover {\n  background: rgba(30, 41, 59, 0.85);\n  border-color: rgba(59, 130, 246, 0.4);\n  width: 64px;\n}\n\n.disagall-nav-btn svg {\n  width: 24px;\n  height: 24px;\n  fill: currentColor;\n}\n\n.disagall-nav-hint {\n  font-size: 10px;\n  font-weight: 600;\n  color: #94a3b8;\n  margin-top: 4px;\n}\n\n.disagall-nav-btn.disabled {\n  opacity: 0.25;\n  cursor: not-allowed;\n  pointer-events: none;\n}\n\n/* Footer & Hints */\n.disagall-footer {\n  position: absolute;\n  bottom: 0;\n  left: 0;\n  width: 100%;\n  padding: 10px 24px;\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  background: linear-gradient(0deg, rgba(0, 0, 0, 0.75) 0%, rgba(0, 0, 0, 0) 100%);\n  z-index: 10;\n  box-sizing: border-box;\n  opacity: 1;\n  pointer-events: auto;\n  transition: opacity 0.15s ease;\n}\n\n.disagall-keyhints {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: center;\n  gap: 8px 16px;\n  font-size: 12px;\n  color: #94a3b8;\n}\n\n.disagall-keyhint {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n}\n\n.disagall-kbd {\n  background: rgba(255, 255, 255, 0.12);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  border-radius: 4px;\n  padding: 2px 6px;\n  font-size: 11px;\n  font-weight: 600;\n  color: #f1f5f9;\n  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);\n}\n\n/* Loader Animation */\n.disagall-loader {\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 12px;\n  color: #60a5fa;\n  font-size: 14px;\n  font-weight: 500;\n  z-index: 15;\n}\n\n.disagall-spinner {\n  width: 40px;\n  height: 40px;\n  border: 3px solid rgba(59, 130, 246, 0.2);\n  border-top-color: #3b82f6;\n  border-radius: 50%;\n  animation: disagall-spin 0.8s linear infinite;\n}\n\n@keyframes disagall-spin {\n  to { transform: rotate(360deg); }\n}\n\n/* Toast Notification */\n.disagall-toast {\n  position: absolute;\n  top: 72px;\n  left: 50%;\n  transform: translateX(-50%) translateY(-10px);\n  background: rgba(15, 23, 42, 0.92);\n  border: 1px solid rgba(255, 255, 255, 0.18);\n  color: #f8fafc;\n  padding: 8px 18px;\n  border-radius: 20px;\n  font-size: 13px;\n  font-weight: 500;\n  letter-spacing: -0.3px;\n  pointer-events: none;\n  opacity: 0;\n  visibility: hidden;\n  transition: opacity 0.22s ease, transform 0.22s ease, visibility 0.22s;\n  z-index: 100;\n  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);\n}\n\n.disagall-toast.show {\n  opacity: 1;\n  visibility: visible;\n  transform: translateX(-50%) translateY(0);\n}\n\n.disagall-toast.disagall-toast-compact {\n  padding: 5px 12px;\n  font-size: 12px;\n  border-radius: 16px;\n  background: rgba(15, 23, 42, 0.84);\n  border-color: rgba(255, 255, 255, 0.14);\n  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);\n}\n\n/* No Photo Notice Floating Banner (When navigating into a post without photos / no photo tab) */\n.disagall-no-photo-notice {\n  position: fixed;\n  top: 24px;\n  left: 50%;\n  transform: translateX(-50%);\n  background: rgba(15, 23, 42, 0.94);\n  backdrop-filter: blur(12px);\n  -webkit-backdrop-filter: blur(12px);\n  border: 1px solid rgba(255, 255, 255, 0.15);\n  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(59, 130, 246, 0.2);\n  color: #f8fafc;\n  padding: 10px 18px;\n  border-radius: 30px;\n  display: flex;\n  align-items: center;\n  gap: 16px;\n  z-index: 99999999;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n  font-size: 13px;\n  font-weight: 500;\n  animation: disagall-slide-down 0.25s cubic-bezier(0.16, 1, 0.3, 1);\n}\n\n@keyframes disagall-slide-down {\n  from {\n    opacity: 0;\n    transform: translateX(-50%) translateY(-12px);\n  }\n  to {\n    opacity: 1;\n    transform: translateX(-50%) translateY(0);\n  }\n}\n\n.disagall-notice-content {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.disagall-notice-icon {\n  font-size: 16px;\n}\n\n.disagall-notice-text {\n  color: #e2e8f0;\n  letter-spacing: -0.2px;\n}\n\n.disagall-notice-btns {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.disagall-notice-btn {\n  background: rgba(255, 255, 255, 0.1);\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  color: #f1f5f9;\n  border-radius: 14px;\n  padding: 4px 10px;\n  font-size: 12px;\n  font-weight: 600;\n  cursor: pointer;\n  transition: all 0.15s ease;\n}\n\n.disagall-notice-btn:hover {\n  background: #3b82f6;\n  border-color: #60a5fa;\n  color: #ffffff;\n}\n\n.disagall-notice-btn.close {\n  background: transparent;\n  border: none;\n  color: #94a3b8;\n  padding: 4px 8px;\n}\n\n.disagall-notice-btn.close:hover {\n  color: #ffffff;\n}\n\n/* Immersion Mode (Idle Auto-Hide & Manual Toggle) */\n#disagall-viewer-overlay.disagall-idle,\n#disagall-viewer-overlay.disagall-ui-hidden {\n  cursor: none;\n}\n\n/* Override inline cursor on image/controls while hidden, preserving grabbing cursor during zoom pan drag */\n#disagall-viewer-overlay.disagall-idle *:not([style*="grabbing"]),\n#disagall-viewer-overlay.disagall-ui-hidden *:not([style*="grabbing"]) {\n  cursor: none !important;\n}\n\n#disagall-viewer-overlay.disagall-idle .disagall-header,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-header,\n#disagall-viewer-overlay.disagall-idle .disagall-footer,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-footer,\n#disagall-viewer-overlay.disagall-idle .disagall-nav-btn,\n#disagall-viewer-overlay.disagall-ui-hidden .disagall-nav-btn {\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.3s ease;\n}\n\n/* Keep photo navigation buttons subtly visible while idle or fullscreen (excluding manual H hide and single-image .disabled) */\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled),\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled) {\n  opacity: 0.35;\n  pointer-events: auto;\n  cursor: pointer !important;\n  transition: opacity 0.25s ease, background 0.2s ease, border-color 0.2s ease, width 0.2s ease;\n}\n\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled) *,\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled) * {\n  cursor: pointer !important;\n}\n\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled):hover,\n#disagall-viewer-overlay.disagall-keep-nav-on-hide.disagall-ui-hidden:not(.disagall-ui-hidden-manual) .disagall-nav-btn:not(.disabled):hover {\n  opacity: 1;\n}\n\n/* Floating Quick Launcher Button for Userscript / Safari */\n#disagall-quick-launcher {\n  position: fixed;\n  bottom: 24px;\n  right: 24px;\n  z-index: 999990;\n  background: linear-gradient(135deg, #2563eb, #1d4ed8);\n  color: #ffffff;\n  border: 1px solid rgba(255, 255, 255, 0.2);\n  border-radius: 30px;\n  padding: 10px 18px;\n  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;\n  font-size: 13px;\n  font-weight: 700;\n  line-height: 1.2;\n  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.4);\n  cursor: pointer;\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n\n#disagall-quick-launcher:hover {\n  transform: translateY(-3px) scale(1.03);\n  box-shadow: 0 12px 32px rgba(37, 99, 235, 0.6);\n  background: linear-gradient(135deg, #3b82f6, #2563eb);\n}\n\n';
        const styleTarget = document.head || document.documentElement;
        if (styleTarget) styleTarget.appendChild(style);
      }
    }
    function initQuickLauncher() {
      if (!document.body) return;
      if (!hasPostBodyContainer()) return;
      if (document.getElementById("disagall-quick-launcher")) return;
      const launcher = document.createElement("button");
      launcher.id = "disagall-quick-launcher";
      launcher.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
        <circle cx="12" cy="13" r="4"></circle>
      </svg>
      \u{1F4F7} \uBDF0\uC5B4 \uC5F4\uAE30 (V)
    `;
      launcher.title = "\uB514\uC2DC \uC0AC\uC9C4 \uBDF0\uC5B4\uB85C \uD654\uBA74 \uB9DE\uCDA4 \uC6D0\uBCF8 \uAC10\uC0C1 (\uB2E8\uCD95\uD0A4: V)";
      launcher.addEventListener("click", () => openViewer());
      document.body.appendChild(launcher);
    }
    window.addEventListener("keydown", handleGlobalViewerShortcut);
    document.addEventListener("click", (e) => {
      if (!e || e.defaultPrevented) return;
      if (typeof e.button === "number" && e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (openViewerForImageTarget(e.target)) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (typeof e.stopPropagation === "function") e.stopPropagation();
      }
    }, true);
    if (typeof GM_registerMenuCommand !== "undefined") {
      GM_registerMenuCommand("\u{1F4F7} \uB514\uC2DC \uC0AC\uC9C4 \uBDF0\uC5B4 \uC2E4\uD589", () => openViewer());
    }
    if (document.readyState === "loading") {
      window.addEventListener("DOMContentLoaded", initQuickLauncher);
    } else {
      initQuickLauncher();
    }
    scheduleQuickLauncherFallback(initQuickLauncher, CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS);
    initViewerBase();
  })();
})();
