// Immersion Mode & Idle Timer Controller for Disagall Viewer
import { CONFIG } from '../config.js';
import { state } from '../state.js';
import { applyFittingAndPadding, showViewerToast } from '../ui/overlay.js';
import {
  normalizePaddingValue, applyPaddingSetting, resetStorageSyncGuards,
  initStorageSync, markLocalKeepNavModified, persistKeepNavSetting,
} from './storage_sync.js';
import {
  setFullscreenUiHooks, getFullscreenElement, isOverlayFullscreenElement,
  resetFullscreenState, bindFullscreenChangeListener, exitFullscreenSafely,
  toggleFullscreen, enterAutoFullscreenOnOpen, isFullscreenTransitionGuarded,
  clearFullscreenMouseGuard, hasUserToggledFullscreen, handleAutoFullscreenDisabled,
} from './fullscreen_controller.js';

export {
  getFullscreenElement, resetFullscreenState, exitFullscreenSafely, toggleFullscreen,
  enterAutoFullscreenOnOpen, normalizePaddingValue, applyPaddingSetting,
};

let isHeaderHovered = false;
let isSliderInteracting = false;
let boundSliderWin = null;
const boundSliderEls = new WeakSet();
let lastPointerScreenX = null;
let lastPointerScreenY = null;
let lastPointerClientX = null;
let lastPointerClientY = null;

export function isOverlayActive() {
  const { overlayEl } = state.elements;
  return Boolean(overlayEl && overlayEl.classList && overlayEl.classList.contains('active'));
}

export function clearIdleTimer() {
  if (!state.idleTimer) return;
  clearTimeout(state.idleTimer);
  state.idleTimer = null;
}

export function resetImmersionGuards() {
  isHeaderHovered = false;
  isSliderInteracting = false;
  resetStorageSyncGuards();
  clearFullscreenMouseGuard();
  lastPointerScreenX = lastPointerScreenY = lastPointerClientX = lastPointerClientY = null;
}

function isHeaderCursorHovering() {
  const { overlayEl } = state.elements;
  const headerEl = overlayEl && typeof overlayEl.querySelector === 'function' ? overlayEl.querySelector('.disagall-header') : null;
  if (!headerEl || typeof headerEl.matches !== 'function') return false;
  try { return headerEl.matches(':hover'); } catch (err) {
    // Some DOM environments or mock elements do not support :hover selector matching
    return false;
  }
}

function isIdleHideDeferred() {
  return Boolean(state.zoom.isDragging || isSliderInteracting || isHeaderHovered || isHeaderCursorHovering());
}

function isAnyUiHiddenClass(overlayEl) {
  return state.isUiHidden || overlayEl.classList.contains('disagall-idle') || overlayEl.classList.contains('disagall-ui-hidden');
}

function syncFittingIfUnzoomed() {
  if (state.zoom.scale > CONFIG.ZOOM_EPSILON) return;
  applyFittingAndPadding();
}

export function syncKeepNavOverlayState() {
  const { overlayEl } = state.elements;
  const enabled = Boolean(state.keepNavButtonsOnHide);
  if (overlayEl?.classList) overlayEl.classList.toggle('disagall-keep-nav-on-hide', enabled);
  const keepNavBtnEl = state.elements.keepNavBtnEl || (overlayEl && typeof document !== 'undefined' ? document.getElementById('disagall-btn-keep-nav') : null);
  if (!keepNavBtnEl) return;
  keepNavBtnEl.classList?.toggle('active', enabled);
  if (typeof keepNavBtnEl.setAttribute === 'function') keepNavBtnEl.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  keepNavBtnEl.title = enabled ? 'UI 숨김 시 사진 넘김 버튼 유지 켜짐 (클릭하여 끄기)' : 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐 (클릭하여 켜기)';
}

export function showUi() {
  state.isUiHidden = false;
  const { overlayEl } = state.elements;
  if (!overlayEl) return;
  overlayEl.classList.remove('disagall-idle', 'disagall-ui-hidden', 'disagall-ui-hidden-manual');
  syncFittingIfUnzoomed();
}

export function hideUi(isManual = false, { hideNav = isManual } = {}) {
  if (!isOverlayActive()) return false;
  const { overlayEl } = state.elements;
  if (isManual) {
    clearIdleTimer();
    state.isUiHidden = true;
    overlayEl.classList.remove('disagall-idle');
    overlayEl.classList.add('disagall-ui-hidden');
    overlayEl.classList.toggle('disagall-ui-hidden-manual', Boolean(hideNav));
    syncFittingIfUnzoomed();
    return true;
  }
  if (!state.autoHideUi || state.isUiHidden) return false;
  if (isIdleHideDeferred()) { resetIdleTimer(); return false; }
  overlayEl.classList.remove('disagall-ui-hidden-manual');
  overlayEl.classList.add('disagall-idle');
  syncFittingIfUnzoomed();
  return true;
}

function startIdleTimerIfStopped() {
  if (state.idleTimer || !state.autoHideUi) return;
  state.idleTimer = setTimeout(() => { state.idleTimer = null; hideUi(false); }, CONFIG.UI_IDLE_TIMEOUT);
}

export function resetIdleTimer() {
  clearIdleTimer();
  if (!isOverlayActive()) return;
  const { overlayEl } = state.elements;
  if (isAnyUiHiddenClass(overlayEl)) showUi();
  startIdleTimerIfStopped();
}

export function toggleUiManual() {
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

export function applyKeepNavOnHideSetting(enabled) {
  state.keepNavButtonsOnHide = Boolean(enabled);
  syncKeepNavOverlayState();
}

export function toggleKeepNavOnHide() {
  if (!isOverlayActive()) return false;
  const nextEnabled = !Boolean(state.keepNavButtonsOnHide);
  state.keepNavButtonsOnHide = nextEnabled;
  syncKeepNavOverlayState();
  markLocalKeepNavModified();
  persistKeepNavSetting(nextEnabled);
  showViewerToast(nextEnabled ? 'UI 숨김 시 사진 넘김 버튼 유지 켜짐' : 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐');
  resetIdleTimer();
  return nextEnabled;
}

export function applyAutoFullscreenSetting(enabled) {
  state.autoFullscreen = Boolean(enabled);
  if (state.autoFullscreen) return;
  handleAutoFullscreenDisabled();
}

export function applyAutoHideUiSetting(enabled) {
  const prevAutoHide = state.autoHideUi;
  state.autoHideUi = Boolean(enabled);
  if (!isOverlayActive()) return;
  const { overlayEl } = state.elements;
  if (!state.autoHideUi) {
    clearIdleTimer();
    if (overlayEl.classList.contains('disagall-idle') && !state.isUiHidden) showUi();
    return;
  }
  const alreadyRunningOrHidden = Boolean(state.idleTimer) || isAnyUiHiddenClass(overlayEl);
  if (!state.isUiHidden && (!prevAutoHide || !alreadyRunningOrHidden)) resetIdleTimer();
}

export function initImmersionSettings() {
  initStorageSync({
    onAutoHideChange: applyAutoHideUiSetting,
    onAutoFullscreenChange: applyAutoFullscreenSetting,
    onKeepNavChange: applyKeepNavOnHideSetting,
    onRetroactiveAutoFullscreen: enterAutoFullscreenOnOpen,
    isOverlayActive,
    isOverlayFullscreenElement,
    isSliderInteracting: () => isSliderInteracting,
    hasUserToggledFullscreenInSession: hasUserToggledFullscreen,
  });
  bindFullscreenChangeListener();
}

function bindHeaderHoverEvents(overlayEl) {
  if (typeof overlayEl.querySelector !== 'function') return;
  const headerEl = overlayEl.querySelector('.disagall-header');
  if (!headerEl) return;
  headerEl.addEventListener('mouseenter', () => { isHeaderHovered = true; });
  headerEl.addEventListener('mouseleave', () => {
    isHeaderHovered = false;
    // Ignore synthetic mouseleave triggered when hiding UI sets pointer-events: none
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
  if (sliderEl && typeof sliderEl === 'object' && !boundSliderEls.has(sliderEl)) {
    boundSliderEls.add(sliderEl);
    sliderEl.addEventListener('mousedown', startSliderInteraction);
    sliderEl.addEventListener('touchstart', startSliderInteraction, { passive: true });
    sliderEl.addEventListener('change', endSliderInteraction);
    sliderEl.addEventListener('mouseup', endSliderInteraction);
    sliderEl.addEventListener('touchend', endSliderInteraction);
    sliderEl.addEventListener('touchcancel', endSliderInteraction);
  }
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && boundSliderWin !== window) {
    boundSliderWin = window;
    window.addEventListener('mouseup', endSliderInteraction);
    window.addEventListener('touchend', endSliderInteraction);
    window.addEventListener('touchcancel', endSliderInteraction);
    window.addEventListener('blur', endSliderInteraction);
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
  return Boolean(state.keepNavButtonsOnHide && overlayEl?.classList && !overlayEl.classList.contains('disagall-ui-hidden-manual'));
}

function isActiveNavButtonTarget(target) {
  if (!target) return false;
  const el = typeof target.closest === 'function' || target.classList ? target : (target.parentElement || target.parentNode);
  if (!el) return false;
  const navBtn = (typeof el.closest === 'function' ? el.closest('.disagall-nav-btn') : null) ||
    (el.classList?.contains('disagall-nav-btn') ? el : null);
  return Boolean(navBtn && !navBtn.classList?.contains('disabled'));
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

export function bindImmersionEvents(overlayEl, sliderEl) {
  if (!overlayEl) return;
  bindFullscreenChangeListener();
  overlayEl.addEventListener('mousemove', (e) => handleOverlayMouseMove(overlayEl, e));
  bindHeaderHoverEvents(overlayEl);
  bindSliderInteractionEvents(sliderEl);
}
