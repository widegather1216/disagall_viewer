// Overlay UI and Fitting Engine for Disagall Viewer
import { CONFIG } from '../config.js';
import { state } from '../state.js';
import { isEditableTarget, isExternalModalOpen } from './dom_guards.js';
import { showNoPhotoNotice, dismissNoPhotoNotice } from './no_photo_notice.js';
import {
  buildOverlayHtml,
  buildOverlayHeaderHtml,
  buildOverlayStageHtml,
  buildOverlayFooterHtml,
} from './overlay_template.js';

export {
  buildOverlayHtml,
  buildOverlayHeaderHtml,
  buildOverlayStageHtml,
  buildOverlayFooterHtml,
  isEditableTarget,
  isExternalModalOpen,
  showNoPhotoNotice,
  dismissNoPhotoNotice,
};

const MIN_VIEWPORT_SIZE = 100;
const DEFAULT_HEADER_HEIGHT = 52;
const DEFAULT_FOOTER_HEIGHT = 38;

export function formatImageOrientationLabel(nw, nh) {
  return nh >= nw ? `세로 사진 (${nw}x${nh})` : `가로 사진 (${nw}x${nh})`;
}

export function cacheOverlayElements() {
  state.elements.overlayEl = document.getElementById('disagall-viewer-overlay');
  state.elements.stageEl = document.getElementById('disagall-stage');
  state.elements.mainImgEl = document.getElementById('disagall-main-img');
  state.elements.counterEl = document.getElementById('disagall-counter');
  state.elements.infoBadgeEl = document.getElementById('disagall-info-badge');
  state.elements.sliderEl = document.getElementById('disagall-slider');
  state.elements.sliderValEl = document.getElementById('disagall-slider-val');
  state.elements.prevBtnEl = document.getElementById('disagall-prev-btn');
  state.elements.nextBtnEl = document.getElementById('disagall-next-btn');
  state.elements.loaderEl = document.getElementById('disagall-loader');
  state.elements.toastEl = document.getElementById('disagall-toast');
  state.elements.recommendBtnEl = document.getElementById('disagall-btn-recommend');
  state.elements.keepNavBtnEl = document.getElementById('disagall-btn-keep-nav');
  state.elements.fullscreenBtnEl = document.getElementById('disagall-btn-fullscreen');
}

function isUiHiddenState(overlayEl) {
  if (state.isUiHidden) return true;
  if (!overlayEl || !overlayEl.classList) return false;
  return (
    overlayEl.classList.contains('disagall-idle') ||
    overlayEl.classList.contains('disagall-ui-hidden')
  );
}

function getOverlayChromeHeights(overlayEl) {
  if (isUiHiddenState(overlayEl)) {
    return { headerHeight: 0, footerHeight: 0 };
  }
  const hasQuery = overlayEl && typeof overlayEl.querySelector === 'function';
  const headerEl = hasQuery ? overlayEl.querySelector('.disagall-header') : null;
  const footerEl = hasQuery ? overlayEl.querySelector('.disagall-footer') : null;
  return {
    headerHeight: headerEl && headerEl.offsetHeight ? headerEl.offsetHeight : DEFAULT_HEADER_HEIGHT,
    footerHeight: footerEl && footerEl.offsetHeight ? footerEl.offsetHeight : DEFAULT_FOOTER_HEIGHT,
  };
}

function resolveStageElement(overlayEl) {
  if (state.elements.stageEl) return state.elements.stageEl;
  if (overlayEl && typeof overlayEl.querySelector === 'function') {
    return overlayEl.querySelector('#disagall-stage') || overlayEl.querySelector('.disagall-stage');
  }
  return typeof document !== 'undefined' ? document.getElementById('disagall-stage') : null;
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

export function getEffectivePadding() {
  return state.isFullscreenMode && state.isFullscreenPaddingZero ? 0 : state.currentPadding;
}

export function syncPaddingSliderUi() {
  const displayPadding = getEffectivePadding();
  const { sliderEl, sliderValEl } = state.elements;
  if (sliderEl) sliderEl.value = displayPadding;
  if (sliderValEl) sliderValEl.textContent = `${displayPadding}px`;
}

export function syncKeepNavUi() {
  const { overlayEl } = state.elements;
  const enabled = Boolean(state.keepNavButtonsOnHide);
  if (overlayEl && overlayEl.classList) {
    overlayEl.classList.toggle('disagall-keep-nav-on-hide', enabled);
  }
  const keepNavBtnEl = state.elements.keepNavBtnEl ||
    (overlayEl && typeof document !== 'undefined' ? document.getElementById('disagall-btn-keep-nav') : null);
  if (!keepNavBtnEl) return;
  if (keepNavBtnEl.classList) keepNavBtnEl.classList.toggle('active', enabled);
  if (typeof keepNavBtnEl.setAttribute === 'function') {
    keepNavBtnEl.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  }
  keepNavBtnEl.title = enabled
    ? 'UI 숨김 시 사진 넘김 버튼 유지 켜짐 (클릭하여 끄기)'
    : 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐 (클릭하여 켜기)';
}

function applyFittedImageDimensions(mainImgEl, nw, nh, headerHeight, footerHeight) {
  const effectivePadding = getEffectivePadding();
  const availableHeight = Math.max(MIN_VIEWPORT_SIZE, window.innerHeight - headerHeight - footerHeight - (effectivePadding * 2));
  const availableWidth = Math.max(MIN_VIEWPORT_SIZE, window.innerWidth - (effectivePadding * 2));
  const scale = Math.min(availableWidth / nw, availableHeight / nh);

  mainImgEl.style.maxWidth = `${Math.round(nw * scale)}px`;
  mainImgEl.style.maxHeight = `${Math.round(nh * scale)}px`;
  mainImgEl.style.width = '100%';
  mainImgEl.style.height = '100%';
}

function updateOrientationUi(mainImgEl, infoBadgeEl, nw, nh) {
  const isPortrait = nh >= nw;
  if (infoBadgeEl) {
    infoBadgeEl.textContent = formatImageOrientationLabel(nw, nh);
  }
  mainImgEl.classList.toggle('portrait', isPortrait);
  mainImgEl.classList.toggle('landscape', !isPortrait);
}

export function applyFittingAndPadding() {
  const { mainImgEl, overlayEl, infoBadgeEl } = state.elements;
  if (!mainImgEl || !mainImgEl.naturalWidth || !mainImgEl.naturalHeight) return;

  const nw = mainImgEl.naturalWidth;
  const nh = mainImgEl.naturalHeight;
  const { headerHeight, footerHeight } = applyStageChromePadding(overlayEl);
  applyFittedImageDimensions(mainImgEl, nw, nh, headerHeight, footerHeight);
  updateOrientationUi(mainImgEl, infoBadgeEl, nw, nh);
}

let toastSeq = 0;
let activeToastTag = null;

export function dismissViewerToast(onlyTag = null) {
  if (onlyTag && activeToastTag !== onlyTag) return;
  toastSeq += 1;
  activeToastTag = null;
  if (state.toastTimer !== null) {
    clearTimeout(state.toastTimer);
    state.toastTimer = null;
  }
  const { toastEl } = state.elements;
  if (toastEl && toastEl.classList) {
    toastEl.classList.remove('show', 'disagall-toast-compact');
  }
}

export function showViewerToast(message, duration = CONFIG.TOAST_DURATION, options = {}) {
  const { toastEl } = state.elements;
  if (!toastEl) return;
  if (state.toastTimer !== null) clearTimeout(state.toastTimer);

  const seq = ++toastSeq;
  let fired = false;
  activeToastTag = options?.tag ?? null;
  toastEl.textContent = message;

  const isCompact = Boolean(options?.compact);
  if (toastEl.classList) {
    if (typeof toastEl.classList.toggle === 'function') {
      toastEl.classList.toggle('disagall-toast-compact', isCompact);
    } else {
      toastEl.classList[isCompact ? 'add' : 'remove']('disagall-toast-compact');
    }
    toastEl.classList.add('show');
  }

  const timerId = setTimeout(() => {
    fired = true;
    if (seq !== toastSeq) return;
    state.toastTimer = null;
    activeToastTag = null;
    if (toastEl && toastEl.classList) {
      toastEl.classList.remove('show', 'disagall-toast-compact');
    }
  }, duration);
  state.toastTimer = fired ? null : timerId;
}
