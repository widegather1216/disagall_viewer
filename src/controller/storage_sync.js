// Storage Read/Write, Debounce, Echo-Suppression & Live Sync for Disagall Viewer
import { CONFIG } from '../config.js';
import { state } from '../state.js';
import { applyFittingAndPadding, syncPaddingSliderUi } from '../ui/overlay.js';

const MAX_SELF_PADDING_WRITE_HISTORY = 8;

let paddingWriteSeq = 0;
let pendingSelfPaddingWrites = [];
let confirmedSyncPadding = null;
let hasExternalSyncWriteSinceSelfWrite = false;
let boundStorageOnChanged = null;
let initialSettingsLoadSeq = 0;
let hasLocalPaddingEditSinceLoad = false;
let hasLocalKeepNavEditSinceLoad = false;
let hasOnChangedSync = { padding: false, autoHideUi: false, autoFullscreen: false, keepNavButtonsOnHide: false };

let syncCallbacks = {
  onAutoHideChange: () => {},
  onAutoFullscreenChange: () => {},
  onKeepNavChange: (enabled) => { state.keepNavButtonsOnHide = Boolean(enabled); },
  onRetroactiveAutoFullscreen: () => {},
  isOverlayActive: () => {
    const { overlayEl } = state.elements;
    return Boolean(overlayEl && overlayEl.classList && overlayEl.classList.contains('active'));
  },
  isOverlayFullscreenElement: () => false,
  isSliderInteracting: () => false,
  hasUserToggledFullscreenInSession: () => false,
};

export function setStorageSyncCallbacks(callbacks = {}) {
  syncCallbacks = { ...syncCallbacks, ...callbacks };
}

function isPaddingSavePending() {
  return Boolean(state.paddingSaveTimer);
}

export function normalizePaddingValue(rawValue) {
  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) return null;
  return Math.min(CONFIG.PADDING_MAX, Math.max(CONFIG.PADDING_MIN, Math.round(rawValue)));
}

export function applyPaddingSetting(padding, { refit = true } = {}) {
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

export function markLocalPaddingModified() { hasLocalPaddingEditSinceLoad = true; }
export function markLocalKeepNavModified() { hasLocalKeepNavEditSinceLoad = true; }

function shouldSkipDuplicateSelfPaddingRecord(normalized) {
  if (confirmedSyncPadding === normalized && (pendingSelfPaddingWrites.length === 0 || hasExternalSyncWriteSinceSelfWrite)) return true;
  return !hasExternalSyncWriteSinceSelfWrite && pendingSelfPaddingWrites.length > 0 && pendingSelfPaddingWrites[pendingSelfPaddingWrites.length - 1].value === normalized;
}

export function recordSelfPaddingWrite(padding) {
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
  return typeof chrome !== 'undefined' && typeof chrome.storage?.sync?.set === 'function';
}

function writeUserscriptValue(key, value, onReject) {
  if (typeof GM_setValue === 'function') {
    GM_setValue(key, value);
    return;
  }
  if (typeof GM !== 'undefined' && typeof GM?.setValue === 'function') {
    const ret = GM.setValue(key, value);
    if (typeof ret?.then === 'function' && typeof ret?.catch === 'function') {
      ret.catch(() => { if (onReject) onReject(); });
    }
  }
}

export function persistPaddingSetting() {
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
      chrome.storage.sync.set({ [CONFIG.STORAGE_KEY_PADDING]: valueToSave });
      return;
    }
    writeUserscriptValue(CONFIG.STORAGE_KEY_PADDING, valueToSave, rollbackEntry);
  } catch (err) {
    rollbackEntry();
    // Non-fatal: Chrome extension context invalidated or storage write blocked
  }
}

export function persistKeepNavSetting(value = state.keepNavButtonsOnHide) {
  const valueToSave = Boolean(value);
  try {
    if (hasChromeSyncSet()) {
      chrome.storage.sync.set({ [CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE]: valueToSave });
      return;
    }
    writeUserscriptValue(CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE, valueToSave);
  } catch (err) {
    // Non-fatal: Chrome extension context invalidated or storage write blocked
  }
}

export function clearPaddingSaveTimer() {
  if (!state.paddingSaveTimer) return false;
  clearTimeout(state.paddingSaveTimer);
  state.paddingSaveTimer = null;
  return true;
}

export function schedulePaddingSave() {
  clearPaddingSaveTimer();
  state.paddingSaveTimer = setTimeout(() => {
    state.paddingSaveTimer = null;
    persistPaddingSetting();
  }, CONFIG.PADDING_SAVE_DEBOUNCE_MS);
}

export function flushPaddingSave() { if (clearPaddingSaveTimer()) persistPaddingSetting(); }
export function resetStorageSyncGuards() { clearPaddingSaveTimer(); }

function shouldApplyInitialPadding() {
  return !hasOnChangedSync.padding && !hasLocalPaddingEditSinceLoad && !syncCallbacks.isSliderInteracting() && !isPaddingSavePending();
}

function applyInitialAutoFullscreen(savedAutoFullscreen) {
  if (hasOnChangedSync.autoFullscreen || typeof savedAutoFullscreen !== 'boolean') return;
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
  if (!hasOnChangedSync.autoHideUi && typeof savedAutoHide === 'boolean') {
    syncCallbacks.onAutoHideChange(savedAutoHide);
  }
  applyInitialAutoFullscreen(result[CONFIG.STORAGE_KEY_AUTO_FULLSCREEN]);
  const savedKeepNav = result[CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE];
  if (!hasOnChangedSync.keepNavButtonsOnHide && !hasLocalKeepNavEditSinceLoad && typeof savedKeepNav === 'boolean') {
    syncCallbacks.onKeepNavChange(savedKeepNav);
  }
}

function hasChromeSyncGet() {
  return typeof chrome !== 'undefined' && typeof chrome.storage?.sync?.get === 'function';
}

const DEFAULT_SETTINGS = [
  [CONFIG.STORAGE_KEY_PADDING, CONFIG.DEFAULT_PADDING],
  [CONFIG.STORAGE_KEY_AUTO_HIDE_UI, true],
  [CONFIG.STORAGE_KEY_AUTO_FULLSCREEN, false],
  [CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE, true],
];

export function loadInitialSettings() {
  const seq = ++initialSettingsLoadSeq;
  hasLocalPaddingEditSinceLoad = false;
  hasLocalKeepNavEditSinceLoad = false;
  hasOnChangedSync = { padding: false, autoHideUi: false, autoFullscreen: false, keepNavButtonsOnHide: false };
  pendingSelfPaddingWrites = [];
  confirmedSyncPadding = null;
  hasExternalSyncWriteSinceSelfWrite = false;

  if (hasChromeSyncGet()) {
    chrome.storage.sync.get(Object.fromEntries(DEFAULT_SETTINGS), (result) => {
      if (result && seq === initialSettingsLoadSeq) applyInitialSettingsResult(result);
    });
    return;
  }

  if (typeof GM_getValue === 'function') {
    applyInitialSettingsResult(Object.fromEntries(DEFAULT_SETTINGS.map(([k, d]) => [k, GM_getValue(k, d)])));
    return;
  }

  if (typeof GM !== 'undefined' && typeof GM?.getValue === 'function') {
    Promise.all(DEFAULT_SETTINGS.map(([k, d]) => GM.getValue(k, d)))
      .then((vals) => {
        if (seq === initialSettingsLoadSeq) {
          applyInitialSettingsResult(Object.fromEntries(DEFAULT_SETTINGS.map(([k], i) => [k, vals[i]])));
        }
      })
      .catch(() => {});
  }
}

function consumeSelfPaddingEcho(normalizedValue) {
  const matchIdx = pendingSelfPaddingWrites.findIndex((entry) => entry.value === normalizedValue);
  if (matchIdx === -1) return { matched: false, superseded: false };

  const matched = pendingSelfPaddingWrites[matchIdx];
  pendingSelfPaddingWrites = pendingSelfPaddingWrites.filter((entry) => entry.seq > matched.seq);
  return { matched: true, superseded: matched.seq < paddingWriteSeq };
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
  if (!change || typeof change.newValue !== 'boolean') return;
  hasOnChangedSync[syncKey] = true;
  callback(change.newValue);
}

function handleStorageSyncChanges(changes, areaName) {
  if (areaName !== 'sync' || !changes) return;
  handleSyncPaddingChange(changes[CONFIG.STORAGE_KEY_PADDING]);
  applyBooleanSyncChange(changes[CONFIG.STORAGE_KEY_AUTO_HIDE_UI], 'autoHideUi', (v) => syncCallbacks.onAutoHideChange(v));
  applyBooleanSyncChange(changes[CONFIG.STORAGE_KEY_AUTO_FULLSCREEN], 'autoFullscreen', (v) => syncCallbacks.onAutoFullscreenChange(v));
  applyBooleanSyncChange(changes[CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE], 'keepNavButtonsOnHide', (v) => syncCallbacks.onKeepNavChange(v));
}

export function bindImmersionStorageListener() {
  const storageEvents = typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.onChanged : null;
  if (!storageEvents || boundStorageOnChanged === storageEvents || typeof storageEvents.addListener !== 'function') return;

  boundStorageOnChanged = storageEvents;
  storageEvents.addListener(handleStorageSyncChanges);
}

export function initStorageSync(callbacks) {
  if (callbacks) setStorageSyncCallbacks(callbacks);
  loadInitialSettings();
  bindImmersionStorageListener();
}
