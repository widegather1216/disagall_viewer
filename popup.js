// Disagall Viewer - Popup Controller & Storage Sync Script

const STORAGE_KEYS = {
  PADDING: 'defaultPadding',
  AUTO_HIDE_UI: 'autoHideUi',
  AUTO_FULLSCREEN: 'autoFullscreen',
  KEEP_NAV_ON_HIDE: 'keepNavButtonsOnHide',
};

const DEFAULT_SETTINGS = {
  [STORAGE_KEYS.PADDING]: 24,
  [STORAGE_KEYS.AUTO_HIDE_UI]: true,
  [STORAGE_KEYS.AUTO_FULLSCREEN]: false,
  [STORAGE_KEYS.KEEP_NAV_ON_HIDE]: true,
};

const PADDING_MIN = 0;
const PADDING_MAX = 100;
const PADDING_SAVE_DEBOUNCE_MS = 250;
const SLIDER_DRAG_START_EVENTS = ['pointerdown', 'mousedown', 'touchstart'];
const SLIDER_DRAG_END_EVENTS = ['mouseup', 'touchend', 'touchcancel', 'pointerup', 'pointercancel'];
const WINDOW_DRAG_END_EVENTS = [...SLIDER_DRAG_END_EVENTS, 'blur'];

/**
 * Create per-popup interaction and sync-race tracking state.
 * @returns {object} Popup sync state container
 */
function createPopupSyncState() {
  return {
    isSliderDragging: false,
    pendingSliderValue: null,
    dirty: {
      [STORAGE_KEYS.PADDING]: false,
      [STORAGE_KEYS.AUTO_HIDE_UI]: false,
      [STORAGE_KEYS.AUTO_FULLSCREEN]: false,
      [STORAGE_KEYS.KEEP_NAV_ON_HIDE]: false,
    },
    onChangedApplied: {
      [STORAGE_KEYS.PADDING]: false,
      [STORAGE_KEYS.AUTO_HIDE_UI]: false,
      [STORAGE_KEYS.AUTO_FULLSCREEN]: false,
      [STORAGE_KEYS.KEEP_NAV_ON_HIDE]: false,
    },
    hasPendingSliderSave() {
      return this.pendingSliderValue !== null;
    },
  };
}

/**
 * Return true when the slider is actively dragged or has an uncommitted debounced write.
 * @param {object|null} syncState - Popup sync state
 * @returns {boolean}
 */
function isSliderBusy(syncState) {
  if (!syncState) return false;
  if (syncState.isSliderDragging) return true;
  if (typeof syncState.hasPendingSliderSave === 'function') {
    return Boolean(syncState.hasPendingSliderSave());
  }
  return syncState.pendingSliderValue !== null && syncState.pendingSliderValue !== undefined;
}

/**
 * Write a payload to Chrome storage without passing an undefined callback argument.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {object} payload - Key/value map to persist
 * @param {function} [callback] - Optional completion callback
 */
function writeStoragePayload(storage, payload, callback) {
  if (typeof callback === 'function') {
    storage.set(payload, callback);
    return;
  }
  storage.set(payload);
}

/**
 * Normalize a raw padding value to a finite integer clamped within [0, 100], or null if invalid.
 * @param {*} rawValue - Raw input or stored value
 * @returns {number|null} Normalized integer padding or null
 */
function normalizePaddingValue(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === 'boolean') return null;
  if (typeof rawValue === 'string' && rawValue.trim() === '') return null;
  if (typeof rawValue !== 'number' && typeof rawValue !== 'string') return null;
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return null;
  return Math.min(PADDING_MAX, Math.max(PADDING_MIN, Math.round(num)));
}

/**
 * Parse a raw padding input string or number into a clamped finite integer, or null if invalid.
 * @param {string|number} rawValue - Raw input value
 * @returns {number|null} Normalized integer or null
 */
function parsePaddingValue(rawValue) {
  return normalizePaddingValue(rawValue);
}

/**
 * Update slider input value and pixel label text safely.
 * @param {object|null} slider - Range input element
 * @param {object|null} valDisplay - Value label element
 * @param {number} padding - Numeric padding value
 */
function applyPaddingUi(slider, valDisplay, padding) {
  if (slider) slider.value = padding;
  if (valDisplay) valDisplay.textContent = `${padding}px`;
}

/**
 * Load settings from Chrome sync storage with fallback defaults.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {object} [callbacks] - { onPaddingLoaded, onAutoHideLoaded, onAutoFullscreenLoaded, onKeepNavOnHideLoaded }
 */
function loadSettings(storage, callbacks = {}) {
  if (!storage || typeof storage.get !== 'function') return;

  storage.get(DEFAULT_SETTINGS, (result) => {
    if (!result) return;

    const rawPadding = result[STORAGE_KEYS.PADDING];
    const padding = typeof rawPadding === 'number' ? normalizePaddingValue(rawPadding) : null;
    if (typeof callbacks.onPaddingLoaded === 'function' && padding !== null) {
      callbacks.onPaddingLoaded(padding);
    }

    const autoHide = result[STORAGE_KEYS.AUTO_HIDE_UI];
    if (typeof callbacks.onAutoHideLoaded === 'function' && typeof autoHide === 'boolean') {
      callbacks.onAutoHideLoaded(autoHide);
    }

    const autoFullscreen = result[STORAGE_KEYS.AUTO_FULLSCREEN];
    if (typeof callbacks.onAutoFullscreenLoaded === 'function' && typeof autoFullscreen === 'boolean') {
      callbacks.onAutoFullscreenLoaded(autoFullscreen);
    }

    const keepNavOnHide = result[STORAGE_KEYS.KEEP_NAV_ON_HIDE];
    if (typeof callbacks.onKeepNavOnHideLoaded === 'function' && typeof keepNavOnHide === 'boolean') {
      callbacks.onKeepNavOnHideLoaded(keepNavOnHide);
    }
  });
}

/**
 * Persist a boolean setting key to Chrome sync storage.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {string} key - Storage key name
 * @param {boolean} enabled - Boolean value to save
 * @param {function} [callback] - Optional completion callback
 */
function saveBooleanSetting(storage, key, enabled, callback) {
  if (!storage || typeof storage.set !== 'function') return;
  writeStoragePayload(storage, { [key]: Boolean(enabled) }, callback);
}

/**
 * Save Auto-Hide UI (Immersion Mode) setting to Chrome sync storage.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {boolean} enabled - Whether auto-hide UI is enabled
 * @param {function} [callback] - Optional completion callback
 */
function saveAutoHideUi(storage, enabled, callback) {
  saveBooleanSetting(storage, STORAGE_KEYS.AUTO_HIDE_UI, enabled, callback);
}

/**
 * Save Auto-Fullscreen setting to Chrome sync storage.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {boolean} enabled - Whether auto-fullscreen on open is enabled
 * @param {function} [callback] - Optional completion callback
 */
function saveAutoFullscreen(storage, enabled, callback) {
  saveBooleanSetting(storage, STORAGE_KEYS.AUTO_FULLSCREEN, enabled, callback);
}

/**
 * Save Keep-Nav-On-Hide setting to Chrome sync storage.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {boolean} enabled - Whether nav buttons stay visible when UI auto-hides or enters fullscreen
 * @param {function} [callback] - Optional completion callback
 */
function saveKeepNavOnHide(storage, enabled, callback) {
  saveBooleanSetting(storage, STORAGE_KEYS.KEEP_NAV_ON_HIDE, enabled, callback);
}

/**
 * Save default padding setting to Chrome sync storage.
 * @param {object} storage - chrome.storage.sync API instance
 * @param {number} padding - Padding value in pixels
 * @param {function} [callback] - Optional completion callback
 */
function savePadding(storage, padding, callback) {
  if (!storage || typeof storage.set !== 'function') return;
  const normalized = normalizePaddingValue(padding);
  if (normalized === null) return;
  writeStoragePayload(storage, { [STORAGE_KEYS.PADDING]: normalized }, callback);
}

/**
 * Load initial storage values into popup DOM elements without overwriting newer local or onChanged state.
 * @param {object|null} storageRef - chrome.storage.sync reference
 * @param {object} elements - { slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle }
 * @param {object|null} [syncState] - Optional popup sync state
 */
function applyInitialSettings(storageRef, { slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle }, syncState = null) {
  if (!storageRef) return;

  loadSettings(storageRef, {
    onPaddingLoaded: (padding) => {
      if (syncState && (syncState.dirty[STORAGE_KEYS.PADDING] || syncState.onChangedApplied[STORAGE_KEYS.PADDING] || isSliderBusy(syncState))) {
        return;
      }
      applyPaddingUi(slider, valDisplay, padding);
    },
    onAutoHideLoaded: (autoHide) => {
      if (syncState && (syncState.dirty[STORAGE_KEYS.AUTO_HIDE_UI] || syncState.onChangedApplied[STORAGE_KEYS.AUTO_HIDE_UI])) {
        return;
      }
      if (autoHideToggle) autoHideToggle.checked = autoHide;
    },
    onAutoFullscreenLoaded: (autoFullscreen) => {
      if (syncState && (syncState.dirty[STORAGE_KEYS.AUTO_FULLSCREEN] || syncState.onChangedApplied[STORAGE_KEYS.AUTO_FULLSCREEN])) {
        return;
      }
      if (autoFullscreenToggle) autoFullscreenToggle.checked = autoFullscreen;
    },
    onKeepNavOnHideLoaded: (keepNavOnHide) => {
      if (syncState && (syncState.dirty[STORAGE_KEYS.KEEP_NAV_ON_HIDE] || syncState.onChangedApplied[STORAGE_KEYS.KEEP_NAV_ON_HIDE])) {
        return;
      }
      if (keepNavToggle) keepNavToggle.checked = keepNavOnHide;
    },
  });
}

/**
 * Read, validate, and preview padding value from a slider event.
 * @param {Event} event - DOM input/change event
 * @param {object} slider - Range input element
 * @param {object|null} valDisplay - Value label element
 * @returns {number|null} Validated integer padding or null
 */
function readAndPreviewPadding(event, slider, valDisplay) {
  const rawValue = event && event.target ? event.target.value : slider.value;
  const parsed = parsePaddingValue(rawValue);
  if (parsed === null) return null;
  if (valDisplay) valDisplay.textContent = `${parsed}px`;
  return parsed;
}

/**
 * Attach one listener across multiple DOM event names.
 * @param {object|null} target - Event target supporting addEventListener
 * @param {string[]} events - Event names to bind
 * @param {function} handler - Event handler function
 */
function addEventListeners(target, events, handler) {
  if (!target || typeof target.addEventListener !== 'function') return;
  for (const eventName of events) {
    target.addEventListener(eventName, handler);
  }
}

/**
 * Bind debounced input, drag-state tracking, and immediate change persistence for the padding slider.
 * @param {object|null} slider - Range input element
 * @param {object|null} valDisplay - Value label element
 * @param {object|null} storageRef - chrome.storage.sync reference
 * @param {number} [debounceMs] - Debounce delay in milliseconds
 * @param {object|null} [syncState] - Optional popup sync state
 * @param {object|null} [windowRef] - Optional window reference for drag-end release
 * @returns {function} Flush callback for pending debounced padding saves
 */
function bindPopupSlider(slider, valDisplay, storageRef, debounceMs = PADDING_SAVE_DEBOUNCE_MS, syncState = null, windowRef = null) {
  if (!slider) return () => {};
  let saveTimer = null;
  let localPendingValue = null;
  const targetWindow = windowRef || (typeof window !== 'undefined' ? window : null);

  const clearPendingSave = () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    localPendingValue = null;
    if (syncState) syncState.pendingSliderValue = null;
  };

  const flushPendingSave = () => {
    if (!saveTimer) return;
    const valueToFlush = localPendingValue;
    clearPendingSave();
    if (valueToFlush !== null && storageRef) {
      savePadding(storageRef, valueToFlush);
    }
  };

  const endSliderDrag = () => {
    if (syncState) syncState.isSliderDragging = false;
  };

  addEventListeners(slider, SLIDER_DRAG_START_EVENTS, () => {
    if (syncState) syncState.isSliderDragging = true;
  });
  addEventListeners(slider, SLIDER_DRAG_END_EVENTS, endSliderDrag);
  addEventListeners(targetWindow, WINDOW_DRAG_END_EVENTS, endSliderDrag);

  slider.addEventListener('input', (e) => {
    const parsed = readAndPreviewPadding(e, slider, valDisplay);
    if (parsed === null || !storageRef) return;
    clearPendingSave();
    localPendingValue = parsed;
    if (syncState) {
      syncState.dirty[STORAGE_KEYS.PADDING] = true;
      syncState.pendingSliderValue = parsed;
    }
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const valueToSave = localPendingValue;
      localPendingValue = null;
      if (syncState) syncState.pendingSliderValue = null;
      savePadding(storageRef, valueToSave);
    }, debounceMs);
  });

  slider.addEventListener('change', (e) => {
    endSliderDrag();
    const parsed = readAndPreviewPadding(e, slider, valDisplay);
    if (parsed === null) return;
    if (syncState) syncState.dirty[STORAGE_KEYS.PADDING] = true;
    clearPendingSave();
    savePadding(storageRef, parsed);
  });

  return flushPendingSave;
}

/**
 * Flush unsaved debounced padding writes when the popup hides or unloads.
 * @param {object|null} documentRef - DOM Document reference
 * @param {object|null} windowRef - DOM Window reference
 * @param {function} flushPendingSave - Flush callback returned by bindPopupSlider
 */
function bindPopupFlushLifecycle(documentRef, windowRef, flushPendingSave) {
  if (typeof flushPendingSave !== 'function') return;
  if (windowRef && typeof windowRef.addEventListener === 'function') {
    windowRef.addEventListener('pagehide', flushPendingSave);
  }
  if (documentRef && typeof documentRef.addEventListener === 'function') {
    documentRef.addEventListener('visibilitychange', () => {
      if (documentRef.visibilityState === 'hidden') {
        flushPendingSave();
      }
    });
  }
}

/**
 * Bind change persistence for a boolean toggle switch.
 * @param {object|null} toggleEl - Checkbox input element
 * @param {object|null} storageRef - chrome.storage.sync reference
 * @param {function} [saveFn] - Storage save helper
 * @param {string|null} [settingKey] - Storage key for dirty-state tracking
 * @param {object|null} [syncState] - Optional popup sync state
 */
function bindPopupToggle(toggleEl, storageRef, saveFn = saveAutoHideUi, settingKey = null, syncState = null) {
  if (!toggleEl) return;

  toggleEl.addEventListener('change', (e) => {
    if (syncState && settingKey) {
      syncState.dirty[settingKey] = true;
    }
    const checked = e && e.target ? e.target.checked : toggleEl.checked;
    saveFn(storageRef, Boolean(checked));
  });
}

/**
 * Apply validated chrome.storage.onChanged updates to popup DOM elements.
 * @param {object} changes - Storage change map
 * @param {string} areaName - Storage area name
 * @param {object} elements - { slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle }
 * @param {object|null} [syncState] - Optional popup sync state for drag/pending echo deferral
 */
function handleStorageChange(changes, areaName, elements, syncState = null) {
  if (areaName !== 'sync' || !changes || !elements) return;

  const { slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle } = elements;
  const autoHideChange = changes[STORAGE_KEYS.AUTO_HIDE_UI];
  if (autoHideChange && autoHideToggle && typeof autoHideChange.newValue === 'boolean') {
    if (syncState) syncState.onChangedApplied[STORAGE_KEYS.AUTO_HIDE_UI] = true;
    autoHideToggle.checked = autoHideChange.newValue;
  }

  const autoFullscreenChange = changes[STORAGE_KEYS.AUTO_FULLSCREEN];
  if (autoFullscreenChange && autoFullscreenToggle && typeof autoFullscreenChange.newValue === 'boolean') {
    if (syncState) syncState.onChangedApplied[STORAGE_KEYS.AUTO_FULLSCREEN] = true;
    autoFullscreenToggle.checked = autoFullscreenChange.newValue;
  }

  const keepNavChange = changes[STORAGE_KEYS.KEEP_NAV_ON_HIDE];
  if (keepNavChange && keepNavToggle && typeof keepNavChange.newValue === 'boolean') {
    if (syncState) syncState.onChangedApplied[STORAGE_KEYS.KEEP_NAV_ON_HIDE] = true;
    keepNavToggle.checked = keepNavChange.newValue;
  }

  const paddingChange = changes[STORAGE_KEYS.PADDING];
  if (paddingChange && typeof paddingChange.newValue === 'number' && !isSliderBusy(syncState)) {
    const normalized = normalizePaddingValue(paddingChange.newValue);
    if (normalized !== null) {
      if (syncState) syncState.onChangedApplied[STORAGE_KEYS.PADDING] = true;
      applyPaddingUi(slider, valDisplay, normalized);
    }
  }
}

/**
 * Subscribe to chrome.storage.onChanged for external sync updates.
 * @param {object} elements - { slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle }
 * @param {object|null} [storageEvents] - Optional chrome.storage.onChanged instance
 * @param {object|null} [syncState] - Optional popup sync state
 * @returns {function|null} Registered listener function or null
 */
function bindStorageSync(elements, storageEvents = null, syncState = null) {
  const target = storageEvents || (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.onChanged : null);
  if (!target || typeof target.addListener !== 'function') return null;

  const listener = (changes, areaName) => handleStorageChange(changes, areaName, elements, syncState);
  target.addListener(listener);
  return listener;
}

/**
 * Initialize popup DOM bindings and storage synchronization.
 * @param {Document|null} [documentRef] - DOM Document reference
 * @param {object|null} [storageRef] - chrome.storage.sync reference
 * @returns {object|null} Initialized element references
 */
function initPopup(documentRef = (typeof document !== 'undefined' ? document : null), storageRef = (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.sync : null)) {
  if (!documentRef) return null;

  const elements = {
    slider: documentRef.getElementById('padding-slider'),
    valDisplay: documentRef.getElementById('padding-val'),
    autoHideToggle: documentRef.getElementById('auto-hide-ui-toggle'),
    autoFullscreenToggle: documentRef.getElementById('auto-fullscreen-toggle'),
    keepNavToggle: documentRef.getElementById('keep-nav-on-hide-toggle'),
  };
  const windowRef = documentRef.defaultView || (typeof window !== 'undefined' ? window : null);
  const syncState = createPopupSyncState();

  applyInitialSettings(storageRef, elements, syncState);
  const flushPendingSave = bindPopupSlider(
    elements.slider,
    elements.valDisplay,
    storageRef,
    PADDING_SAVE_DEBOUNCE_MS,
    syncState,
    windowRef
  );
  bindPopupToggle(elements.autoHideToggle, storageRef, saveAutoHideUi, STORAGE_KEYS.AUTO_HIDE_UI, syncState);
  bindPopupToggle(elements.autoFullscreenToggle, storageRef, saveAutoFullscreen, STORAGE_KEYS.AUTO_FULLSCREEN, syncState);
  bindPopupToggle(elements.keepNavToggle, storageRef, saveKeepNavOnHide, STORAGE_KEYS.KEEP_NAV_ON_HIDE, syncState);
  bindPopupFlushLifecycle(documentRef, windowRef, flushPendingSave);
  bindStorageSync(elements, null, syncState);

  return elements;
}

// Browser lifecycle hook
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const storage = (typeof chrome !== 'undefined' && chrome.storage) ? chrome.storage.sync : null;
    initPopup(document, storage);
  });
}

// CommonJS export for Node.js unit testing
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORAGE_KEYS,
    DEFAULT_SETTINGS,
    PADDING_SAVE_DEBOUNCE_MS,
    normalizePaddingValue,
    parsePaddingValue,
    loadSettings,
    saveAutoHideUi,
    saveAutoFullscreen,
    saveKeepNavOnHide,
    savePadding,
    bindPopupSlider,
    bindPopupToggle,
    bindStorageSync,
    handleStorageChange,
    initPopup,
  };
}
