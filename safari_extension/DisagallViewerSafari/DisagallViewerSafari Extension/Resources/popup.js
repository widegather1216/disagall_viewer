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

/** Create per-popup interaction and sync-race tracking state. */
function createPopupSyncState() {
  const emptyFlags = () => Object.fromEntries(Object.values(STORAGE_KEYS).map((k) => [k, false]));
  return {
    isSliderDragging: false, pendingSliderValue: null, pendingPaddingWrites: [], paddingWriteSeq: 0,
    dirty: emptyFlags(), onChangedApplied: emptyFlags(),
    hasPendingSliderSave() { return this.pendingSliderValue !== null; },
  };
}

/** Return true when the slider is actively dragged or has an uncommitted debounced write. */
function isSliderBusy(syncState) {
  if (!syncState) return false;
  if (syncState.isSliderDragging) return true;
  if (typeof syncState.hasPendingSliderSave === 'function') return Boolean(syncState.hasPendingSliderSave());
  return syncState.pendingSliderValue !== null && syncState.pendingSliderValue !== undefined;
}

/** Write a payload to Chrome storage without passing an undefined callback argument (GOTCHA-03). */
function writeStoragePayload(storage, payload, callback, onReject) {
  try {
    const ret = typeof callback === 'function' ? storage.set(payload, callback) : storage.set(payload);
    if (typeof ret?.catch === 'function') ret.catch(() => onReject?.());
  } catch (err) {
    if (typeof onReject === 'function') onReject(err);
  }
}

/** Normalize a raw padding value to a finite integer clamped within [0, 100], or null if invalid. */
function normalizePaddingValue(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === 'boolean') return null;
  if (typeof rawValue === 'string' && rawValue.trim() === '') return null;
  if (typeof rawValue !== 'number' && typeof rawValue !== 'string') return null;
  const num = Number(rawValue);
  if (!Number.isFinite(num)) return null;
  return Math.min(PADDING_MAX, Math.max(PADDING_MIN, Math.round(num)));
}

/** Update slider input value and pixel label text safely. */
function applyPaddingUi(slider, valDisplay, padding) {
  if (slider) slider.value = padding;
  if (valDisplay) valDisplay.textContent = `${padding}px`;
}

/** Persist a boolean setting key to Chrome sync storage. */
function saveBooleanSetting(storage, key, enabled, callback) {
  if (!storage || typeof storage.set !== 'function') return;
  writeStoragePayload(storage, { [key]: Boolean(enabled) }, callback);
}

const saveAutoHideUi = (storage, enabled, callback) => saveBooleanSetting(storage, STORAGE_KEYS.AUTO_HIDE_UI, enabled, callback);
const saveAutoFullscreen = (storage, enabled, callback) => saveBooleanSetting(storage, STORAGE_KEYS.AUTO_FULLSCREEN, enabled, callback);
const saveKeepNavOnHide = (storage, enabled, callback) => saveBooleanSetting(storage, STORAGE_KEYS.KEEP_NAV_ON_HIDE, enabled, callback);

/** Save default padding setting to Chrome sync storage. */
function savePadding(storage, padding, callback, onReject) {
  if (!storage || typeof storage.set !== 'function') return;
  const normalized = normalizePaddingValue(padding);
  if (normalized === null) return;
  writeStoragePayload(storage, { [STORAGE_KEYS.PADDING]: normalized }, callback, onReject);
}

const BOOLEAN_TOGGLE_SPECS = [
  { key: STORAGE_KEYS.AUTO_HIDE_UI, elementKey: 'autoHideToggle', domId: 'auto-hide-ui-toggle', callbackName: 'onAutoHideLoaded', saveFn: saveAutoHideUi },
  { key: STORAGE_KEYS.AUTO_FULLSCREEN, elementKey: 'autoFullscreenToggle', domId: 'auto-fullscreen-toggle', callbackName: 'onAutoFullscreenLoaded', saveFn: saveAutoFullscreen },
  { key: STORAGE_KEYS.KEEP_NAV_ON_HIDE, elementKey: 'keepNavToggle', domId: 'keep-nav-on-hide-toggle', callbackName: 'onKeepNavOnHideLoaded', saveFn: saveKeepNavOnHide },
];

function applyLoadedSettings(result, callbacks) {
  if (!result) return;
  const rawPadding = result[STORAGE_KEYS.PADDING];
  const padding = typeof rawPadding === 'number' ? normalizePaddingValue(rawPadding) : null;
  if (typeof callbacks.onPaddingLoaded === 'function' && padding !== null) callbacks.onPaddingLoaded(padding);
  for (const { key, callbackName } of BOOLEAN_TOGGLE_SPECS) {
    if (typeof callbacks[callbackName] === 'function' && typeof result[key] === 'boolean') callbacks[callbackName](result[key]);
  }
}

/** Load settings from Chrome sync storage with fallback defaults. */
function loadSettings(storage, callbacks = {}) {
  if (!storage || typeof storage.get !== 'function') return;
  storage.get(DEFAULT_SETTINGS, (result) => applyLoadedSettings(result, callbacks));
}

function isInitialKeyBlocked(syncState, key) {
  return Boolean(syncState && (syncState.dirty[key] || syncState.onChangedApplied[key]));
}

function createInitialToggleHandler(elements, { key, elementKey }, syncState) {
  return (enabled) => {
    if (isInitialKeyBlocked(syncState, key)) return;
    if (elements[elementKey]) elements[elementKey].checked = enabled;
  };
}

/** Load initial storage values into popup DOM elements without overwriting newer local or onChanged state. */
function applyInitialSettings(storageRef, elements, syncState = null) {
  if (!storageRef || !elements) return;
  const callbacks = {
    onPaddingLoaded: (padding) => {
      if (!isInitialKeyBlocked(syncState, STORAGE_KEYS.PADDING) && !isSliderBusy(syncState)) applyPaddingUi(elements.slider, elements.valDisplay, padding);
    },
  };
  for (const spec of BOOLEAN_TOGGLE_SPECS) callbacks[spec.callbackName] = createInitialToggleHandler(elements, spec, syncState);
  loadSettings(storageRef, callbacks);
}

function readAndPreviewPadding(event, slider, valDisplay) {
  const rawValue = event && event.target ? event.target.value : slider.value;
  const parsed = normalizePaddingValue(rawValue);
  if (parsed === null) return null;
  if (valDisplay) valDisplay.textContent = `${parsed}px`;
  return parsed;
}

function addEventListeners(target, events, handler) {
  if (!target || typeof target.addEventListener !== 'function') return;
  for (const eventName of events) target.addEventListener(eventName, handler);
}

function bindSliderDragTracking(slider, windowRef, syncState) {
  const setDragging = (dragging) => { if (syncState) syncState.isSliderDragging = dragging; };
  addEventListeners(slider, SLIDER_DRAG_START_EVENTS, () => setDragging(true));
  addEventListeners(slider, SLIDER_DRAG_END_EVENTS, () => setDragging(false));
  addEventListeners(windowRef, WINDOW_DRAG_END_EVENTS, () => setDragging(false));
  return () => setDragging(false);
}

function trackPendingPaddingWrite(syncState, value) {
  if (!syncState) return undefined;
  const entry = { seq: ++syncState.paddingWriteSeq, value };
  syncState.pendingPaddingWrites.push(entry);
  if (syncState.pendingPaddingWrites.length > 8) syncState.pendingPaddingWrites.shift();
  return () => { syncState.pendingPaddingWrites = syncState.pendingPaddingWrites.filter((e) => e !== entry); };
}

function createDebouncedPaddingSaver(storageRef, debounceMs, syncState) {
  let saveTimer = null;
  let localPendingValue = null;
  const clear = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    localPendingValue = null;
    if (syncState) syncState.pendingSliderValue = null;
  };
  const commit = (value) => {
    clear();
    if (value !== null && typeof storageRef?.set === 'function') savePadding(storageRef, value, undefined, trackPendingPaddingWrite(syncState, value));
  };
  const schedule = (value) => {
    if (!storageRef) return;
    clear();
    localPendingValue = value;
    if (syncState) { syncState.dirty[STORAGE_KEYS.PADDING] = true; syncState.pendingSliderValue = value; }
    saveTimer = setTimeout(() => commit(localPendingValue), debounceMs);
  };
  const flush = () => { if (saveTimer) commit(localPendingValue); };
  return { commit, schedule, flush };
}

/** Bind debounced input, drag-state tracking, and immediate change persistence for the padding slider. */
function bindPopupSlider(slider, valDisplay, storageRef, debounceMs = PADDING_SAVE_DEBOUNCE_MS, syncState = null, windowRef = null) {
  if (!slider) return () => {};
  const targetWindow = windowRef || (typeof window !== 'undefined' ? window : null);
  const endSliderDrag = bindSliderDragTracking(slider, targetWindow, syncState);
  const saver = createDebouncedPaddingSaver(storageRef, debounceMs, syncState);

  slider.addEventListener('input', (e) => {
    const parsed = readAndPreviewPadding(e, slider, valDisplay);
    if (parsed !== null) saver.schedule(parsed);
  });
  slider.addEventListener('change', (e) => {
    endSliderDrag();
    const parsed = readAndPreviewPadding(e, slider, valDisplay);
    if (parsed === null) return;
    if (syncState) syncState.dirty[STORAGE_KEYS.PADDING] = true;
    saver.commit(parsed);
  });
  return saver.flush;
}

/** Flush unsaved debounced padding writes when the popup hides or unloads. */
function bindPopupFlushLifecycle(documentRef, windowRef, flushPendingSave) {
  if (typeof flushPendingSave !== 'function') return;
  if (windowRef && typeof windowRef.addEventListener === 'function') windowRef.addEventListener('pagehide', flushPendingSave);
  if (documentRef && typeof documentRef.addEventListener === 'function') {
    documentRef.addEventListener('visibilitychange', () => { if (documentRef.visibilityState === 'hidden') flushPendingSave(); });
  }
}

/** Bind change persistence for a boolean toggle switch. */
function bindPopupToggle(toggleEl, storageRef, saveFn = saveAutoHideUi, settingKey = null, syncState = null) {
  if (!toggleEl) return;
  toggleEl.addEventListener('change', (e) => {
    if (syncState && settingKey) syncState.dirty[settingKey] = true;
    const checked = e && e.target ? e.target.checked : toggleEl.checked;
    saveFn(storageRef, Boolean(checked));
  });
}

function consumeSelfPaddingEcho(syncState, normalized) {
  const queue = syncState?.pendingPaddingWrites;
  const idx = queue?.length ? queue.findIndex((entry) => entry.value === normalized) : -1;
  if (idx === -1) return false;
  const matchedSeq = queue[idx].seq;
  syncState.pendingPaddingWrites = queue.filter((entry) => entry.seq > matchedSeq);
  return syncState.pendingPaddingWrites.length > 0;
}

function applyPaddingStorageChange(paddingChange, elements, syncState) {
  if (!paddingChange || typeof paddingChange.newValue !== 'number') return;
  const normalized = normalizePaddingValue(paddingChange.newValue);
  if (normalized === null) return;
  const superseded = consumeSelfPaddingEcho(syncState, normalized);
  if (isSliderBusy(syncState) || superseded) return;
  if (syncState) syncState.onChangedApplied[STORAGE_KEYS.PADDING] = true;
  applyPaddingUi(elements.slider, elements.valDisplay, normalized);
}

/** Apply validated chrome.storage.onChanged updates to popup DOM elements. */
function handleStorageChange(changes, areaName, elements, syncState = null) {
  if (areaName !== 'sync' || !changes || !elements) return;
  for (const { key, elementKey } of BOOLEAN_TOGGLE_SPECS) {
    const change = changes[key];
    const toggleEl = elements[elementKey];
    if (!change || !toggleEl || typeof change.newValue !== 'boolean') continue;
    if (syncState) syncState.onChangedApplied[key] = true;
    toggleEl.checked = change.newValue;
  }
  applyPaddingStorageChange(changes[STORAGE_KEYS.PADDING], elements, syncState);
}

/** Subscribe to chrome.storage.onChanged for external sync updates. */
function bindStorageSync(elements, storageEvents = null, syncState = null) {
  const target = storageEvents || (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.onChanged : null);
  if (!target || typeof target.addListener !== 'function') return null;
  const listener = (changes, areaName) => handleStorageChange(changes, areaName, elements, syncState);
  target.addListener(listener);
  return listener;
}

/** Initialize popup DOM bindings and storage synchronization. */
function initPopup(documentRef = (typeof document !== 'undefined' ? document : null), storageRef = (typeof chrome !== 'undefined' && chrome.storage ? chrome.storage.sync : null)) {
  if (!documentRef) return null;
  const elements = { slider: documentRef.getElementById('padding-slider'), valDisplay: documentRef.getElementById('padding-val') };
  const windowRef = documentRef.defaultView || (typeof window !== 'undefined' ? window : null);
  const syncState = createPopupSyncState();
  for (const { key, elementKey, domId, saveFn } of BOOLEAN_TOGGLE_SPECS) {
    elements[elementKey] = documentRef.getElementById(domId);
    bindPopupToggle(elements[elementKey], storageRef, saveFn, key, syncState);
  }
  applyInitialSettings(storageRef, elements, syncState);
  const flushPendingSave = bindPopupSlider(elements.slider, elements.valDisplay, storageRef, PADDING_SAVE_DEBOUNCE_MS, syncState, windowRef);
  bindPopupFlushLifecycle(documentRef, windowRef, flushPendingSave);
  bindStorageSync(elements, null, syncState);
  return elements;
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    const storage = (typeof chrome !== 'undefined' && chrome.storage) ? chrome.storage.sync : null;
    initPopup(document, storage);
  });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORAGE_KEYS, DEFAULT_SETTINGS, PADDING_SAVE_DEBOUNCE_MS,
    normalizePaddingValue, loadSettings,
    saveAutoHideUi, saveAutoFullscreen, saveKeepNavOnHide, savePadding,
    bindPopupSlider, bindPopupToggle, bindStorageSync, handleStorageChange, initPopup,
  };
}
