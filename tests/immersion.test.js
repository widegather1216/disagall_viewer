// Unit tests for viewer-immersion (Disagall Viewer)
const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function run() {
  console.log('🧪 Starting Viewer Immersion Unit Tests...\n');

  // 1. Verify CONFIG constants
  const { CONFIG } = await import('../src/config.js');
  assert.strictEqual(
    CONFIG.UI_IDLE_TIMEOUT,
    2500,
    'CONFIG.UI_IDLE_TIMEOUT must be 2500ms'
  );
  assert.strictEqual(
    CONFIG.STORAGE_KEY_AUTO_HIDE_UI,
    'autoHideUi',
    'CONFIG.STORAGE_KEY_AUTO_HIDE_UI must be "autoHideUi"'
  );
  console.log('✅ Test 1: Immersion CONFIG constants verified');

  // 2. Verify state schema and initial default values
  const { state } = await import('../src/state.js');
  const initialKeepNavButtonsOnHide = state.keepNavButtonsOnHide;
  const hasInitialKeepNavBtnElProp = Object.prototype.hasOwnProperty.call(state.elements, 'keepNavBtnEl');
  const initialKeepNavBtnEl = state.elements.keepNavBtnEl;
  assert.strictEqual(
    state.idleTimer,
    null,
    'state.idleTimer must default to null'
  );
  assert.strictEqual(
    state.autoHideUi,
    true,
    'state.autoHideUi must default to true'
  );
  assert.strictEqual(
    state.isUiHidden,
    false,
    'state.isUiHidden must default to false'
  );
  console.log('✅ Test 2: Immersion state schema and initial values verified');

  // 3. Verify state mutation & lifecycle guardrails
  // Simulating timer lifecycle
  let timerFired = false;
  state.idleTimer = setTimeout(() => {
    timerFired = true;
  }, 50);

  assert(state.idleTimer !== null, 'idleTimer should hold timer reference');

  // Clear timer (simulating reset or closeViewer)
  clearTimeout(state.idleTimer);
  state.idleTimer = null;
  assert.strictEqual(state.idleTimer, null, 'idleTimer should be cleared safely');

  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.strictEqual(timerFired, false, 'Cleared idleTimer must not execute callback (ghost callback defense)');
  console.log('✅ Test 3: Timer registration, safe clearing, and ghost callback defense verified');

  // 4. Verify UI state toggle contracts
  state.isUiHidden = true;
  assert.strictEqual(state.isUiHidden, true, 'isUiHidden should toggle to true');
  state.isUiHidden = false;
  assert.strictEqual(state.isUiHidden, false, 'isUiHidden should restore to false');

  state.autoHideUi = false;
  assert.strictEqual(state.autoHideUi, false, 'autoHideUi can be disabled via preferences');
  state.autoHideUi = true;
  assert.strictEqual(state.autoHideUi, true, 'autoHideUi defaults restored');
  console.log('✅ Test 4: UI state flags mutation & preferences toggle verified');

  // 5. Verify Storage Read/Write Contracts (popup.js storage helpers)
  const popup = require('../popup.js');
  assert.strictEqual(popup.STORAGE_KEYS.AUTO_HIDE_UI, 'autoHideUi');
  assert.strictEqual(popup.STORAGE_KEYS.PADDING, 'defaultPadding');

  // Mock chrome storage
  function createMockStorage(initialData = {}) {
    const store = { ...initialData };
    return {
      store,
      get(defaults, callback) {
        const result = {};
        for (const [key, defaultVal] of Object.entries(defaults)) {
          result[key] = Object.prototype.hasOwnProperty.call(store, key) ? store[key] : defaultVal;
        }
        callback(result);
      },
      set(items, callback) {
        Object.assign(store, items);
        if (typeof callback === 'function') callback();
      },
    };
  }

  // 5.1 Test fallback defaults when storage is empty
  const emptyStorage = createMockStorage();
  let loadedPadding = null;
  let loadedAutoHide = null;
  popup.loadSettings(emptyStorage, {
    onPaddingLoaded: (val) => { loadedPadding = val; },
    onAutoHideLoaded: (val) => { loadedAutoHide = val; },
  });
  assert.strictEqual(loadedPadding, 24, 'Default padding should fallback to 24px');
  assert.strictEqual(loadedAutoHide, true, 'Default autoHideUi should fallback to true');

  // 5.2 Test saving and loading custom values
  popup.saveAutoHideUi(emptyStorage, false);
  popup.savePadding(emptyStorage, 48);
  assert.strictEqual(emptyStorage.store.autoHideUi, false, 'saveAutoHideUi should persist false');
  assert.strictEqual(emptyStorage.store.defaultPadding, 48, 'savePadding should persist 48');

  let updatedPadding = null;
  let updatedAutoHide = null;
  popup.loadSettings(emptyStorage, {
    onPaddingLoaded: (val) => { updatedPadding = val; },
    onAutoHideLoaded: (val) => { updatedAutoHide = val; },
  });
  assert.strictEqual(updatedPadding, 48, 'Updated padding should load 48px');
  assert.strictEqual(updatedAutoHide, false, 'Updated autoHideUi should load false');
  console.log('✅ Test 5: Storage read/write contracts and fallback defaults verified');

  // Helper: Fake timer harness for deterministic timeout & debounce testing
  async function withFakeTimers(fn) {
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;
    let nextId = 1;
    const tasks = new Map();

    global.setTimeout = (cb, delay) => {
      const id = nextId++;
      tasks.set(id, { id, cb, delay });
      return id;
    };

    global.clearTimeout = (id) => {
      tasks.delete(id);
    };

    const timerApi = {
      get count() {
        return tasks.size;
      },
      getAll() {
        return Array.from(tasks.values());
      },
      runNext() {
        const next = tasks.values().next().value;
        if (!next) return false;
        tasks.delete(next.id);
        next.cb();
        return true;
      },
      clearAll() {
        tasks.clear();
      }
    };

    try {
      await fn(timerApi);
    } finally {
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    }
  }

  // 6. Verify Popup Controller, Slider Debounce/Change Commit & NaN Guard (initPopup)
  function createMockElement(id, initialProps = {}) {
    const listeners = {};
    return {
      id,
      ...initialProps,
      addEventListener(event, fn) {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(fn);
      },
      dispatchEvent(event, payload = {}) {
        if (listeners[event]) {
          listeners[event].forEach((fn) => fn({ target: this, ...payload }));
        }
      },
    };
  }

  function createPopupDoc(slider, valDisplay, toggle) {
    return {
      getElementById(id) {
        if (id === 'padding-slider') return slider;
        if (id === 'padding-val') return valDisplay;
        if (id === 'auto-hide-ui-toggle') return toggle;
        return null;
      },
    };
  }

  await withFakeTimers(async (timers) => {
    const mockSlider = createMockElement('padding-slider', { value: '24' });
    const mockValDisplay = createMockElement('padding-val', { textContent: '24px' });
    const mockToggle = createMockElement('auto-hide-ui-toggle', { checked: true });
    const mockDoc = createPopupDoc(mockSlider, mockValDisplay, mockToggle);

    const syncStorage = createMockStorage({ autoHideUi: false, defaultPadding: 32 });
    const paddingWrites = [];
    const origSet = syncStorage.set;
    syncStorage.set = (items, cb) => {
      if (Object.prototype.hasOwnProperty.call(items, 'defaultPadding')) {
        paddingWrites.push(items.defaultPadding);
      }
      origSet(items, cb);
    };

    // Initialize popup with pre-populated storage
    popup.initPopup(mockDoc, syncStorage);

    assert.strictEqual(mockSlider.value, 32, 'Slider value should initialize to storage value 32');
    assert.strictEqual(mockValDisplay.textContent, '32px', 'ValDisplay should initialize to 32px');
    assert.strictEqual(mockToggle.checked, false, 'Toggle should initialize to storage value false');

    // Simulate user toggling immersion mode On
    mockToggle.checked = true;
    mockToggle.dispatchEvent('change');
    assert.strictEqual(syncStorage.store.autoHideUi, true, 'Toggling switch should update storage to true');

    // Simulate rapid user dragging slider -> immediate UI preview, debounced storage write
    mockSlider.value = '12';
    mockSlider.dispatchEvent('input', { target: { value: '12' } });
    mockSlider.value = '20';
    mockSlider.dispatchEvent('input', { target: { value: '20' } });
    mockSlider.value = '16';
    mockSlider.dispatchEvent('input', { target: { value: '16' } });
    assert.strictEqual(mockValDisplay.textContent, '16px', 'Slider input should update display immediately to 16px');
    assert.strictEqual(syncStorage.store.defaultPadding, 32, 'Rapid slider input must debounce storage writes');
    assert.strictEqual(paddingWrites.length, 0, 'Rapid slider input must not write on every tick');
    assert.strictEqual(timers.count, 1, 'Rapid slider input must coalesce into one debounce timer');
    assert.strictEqual(timers.getAll()[0].delay, popup.PADDING_SAVE_DEBOUNCE_MS);

    // Debounce timer fires -> persists final value once
    timers.runNext();
    assert.strictEqual(syncStorage.store.defaultPadding, 16, 'Debounce timer must persist final padding 16');
    assert.deepStrictEqual(paddingWrites, [16], 'Debounced slider input must write once');

    // Invalid NaN slider input must be ignored safely
    mockSlider.dispatchEvent('input', { target: { value: 'not-a-number' } });
    assert.strictEqual(mockValDisplay.textContent, '16px', 'NaN slider input must not overwrite display');
    assert.strictEqual(timers.count, 0, 'NaN slider input must not schedule storage write');

    // Slider change event cancels pending debounce and commits immediately
    mockSlider.value = '48';
    mockSlider.dispatchEvent('input', { target: { value: '48' } });
    assert.strictEqual(timers.count, 1);
    mockSlider.dispatchEvent('change', { target: { value: '48' } });
    assert.strictEqual(timers.count, 0, 'Slider change must cancel pending debounce timer');
    assert.strictEqual(syncStorage.store.defaultPadding, 48, 'Slider change must commit padding immediately');
    assert.deepStrictEqual(paddingWrites, [16, 48]);
  });
  console.log('✅ Test 6: Popup controller, slider debounce/change commit & NaN guard verified');

  // 7. Verify Defensive Error Handling, NaN Guard & onChanged Key-Deletion/Type Guardrails
  assert.doesNotThrow(() => {
    popup.loadSettings(null);
    popup.loadSettings({});
    popup.saveAutoHideUi(null, true);
    popup.savePadding(null, 24);
    popup.savePadding(emptyStorage, NaN);
    popup.savePadding(emptyStorage, 'bad-value');
    popup.initPopup(null, null);
  }, 'Popup helper functions must safely guard against null/undefined/NaN inputs');
  assert.strictEqual(emptyStorage.store.defaultPadding, 48, 'Invalid savePadding(NaN) must not corrupt storage');

  const origGlobalChrome = global.chrome;
  try {
    let registeredPopupOnChanged = null;
    global.chrome = {
      storage: {
        onChanged: {
          addListener(fn) {
            registeredPopupOnChanged = fn;
          },
        },
      },
    };

    const syncSlider = createMockElement('padding-slider', { value: '24' });
    const syncValDisplay = createMockElement('padding-val', { textContent: '24px' });
    const syncToggle = createMockElement('auto-hide-ui-toggle', { checked: true });
    const syncDoc = createPopupDoc(syncSlider, syncValDisplay, syncToggle);
    const localStore = createMockStorage({ autoHideUi: true, defaultPadding: 24 });

    popup.initPopup(syncDoc, localStore);
    assert.strictEqual(typeof registeredPopupOnChanged, 'function', 'initPopup must register chrome.storage.onChanged listener');

    // Valid sync update
    registeredPopupOnChanged(
      {
        autoHideUi: { oldValue: true, newValue: false },
        defaultPadding: { oldValue: 24, newValue: 40 },
      },
      'sync'
    );
    assert.strictEqual(syncToggle.checked, false, 'Valid sync boolean must update toggle');
    assert.strictEqual(syncSlider.value, 40, 'Valid sync number must update slider');
    assert.strictEqual(syncValDisplay.textContent, '40px', 'Valid sync number must update display');

    // Key deletion (newValue === undefined) must NOT pollute UI with 'undefinedpx' or undefined
    registeredPopupOnChanged(
      {
        autoHideUi: { oldValue: false, newValue: undefined },
        defaultPadding: { oldValue: 40, newValue: undefined },
      },
      'sync'
    );
    assert.strictEqual(syncToggle.checked, false, 'Deleted autoHideUi key must not overwrite toggle with undefined');
    assert.strictEqual(syncSlider.value, 40, 'Deleted padding key must not overwrite slider');
    assert.strictEqual(syncValDisplay.textContent, '40px', 'Deleted padding key must not produce undefinedpx');

    // Wrong types / NaN / non-sync area must be ignored
    registeredPopupOnChanged(
      {
        autoHideUi: { newValue: 'true' },
        defaultPadding: { newValue: Number.NaN },
      },
      'sync'
    );
    registeredPopupOnChanged({ defaultPadding: { newValue: '12' } }, 'sync');
    registeredPopupOnChanged({ autoHideUi: { newValue: true }, defaultPadding: { newValue: 10 } }, 'local');
    assert.strictEqual(syncToggle.checked, false, 'Invalid type or non-sync area must not mutate toggle');
    assert.strictEqual(syncSlider.value, 40, 'Invalid type, NaN, or non-sync area must not mutate slider');
    assert.strictEqual(syncValDisplay.textContent, '40px', 'Invalid type, NaN, or non-sync area must not mutate display');
  } finally {
    global.chrome = origGlobalChrome;
  }
  console.log('✅ Test 7: Popup defensive guardrails & onChanged type/key-deletion defense verified');

  // Helper: Lightweight DOM/Browser harness for controller tests
  function createMockDomNode(id = '') {
    const classes = new Set();
    const listeners = {};
    const attrs = {};
    const node = {
      id,
      style: {},
      value: '24',
      textContent: '',
      innerHTML: '',
      children: [],
      parentNode: null,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: (k) => (k in attrs ? attrs[k] : null),
      classList: {
        add: (...names) => names.forEach((n) => classes.add(n)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        toggle: (name, force) => {
          if (force === undefined) {
            if (classes.has(name)) {
              classes.delete(name);
              return false;
            }
            classes.add(name);
            return true;
          }
          if (force) classes.add(name);
          else classes.delete(name);
          return Boolean(force);
        },
        contains: (name) => classes.has(name),
      },
      addEventListener: (event, fn) => {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(fn);
      },
      removeEventListener: (event, fn) => {
        if (!listeners[event]) return;
        listeners[event] = listeners[event].filter((h) => h !== fn);
      },
      dispatchEvent: (event, payload = {}) => {
        const handlers = listeners[event] || [];
        handlers.forEach((fn) => fn({ target: node, preventDefault() {}, stopPropagation() {}, ...payload }));
      },
      appendChild: (child) => {
        if (child && typeof child === 'object') child.parentNode = node;
        node.children.push(child);
        return child;
      },
      closest: (sel) => {
        const className = sel && sel.startsWith('.') ? sel.slice(1) : null;
        const idName = sel && sel.startsWith('#') ? sel.slice(1) : null;
        let cur = node;
        while (cur) {
          if (className && cur.classList?.contains(className)) return cur;
          if (idName && cur.id === idName) return cur;
          cur = cur.parentNode || cur.parentElement || null;
        }
        return null;
      },
      contains: () => false,
      querySelector: () => null,
    };
    return node;
  }

  async function withControllerHarness(fn) {
    const origDocument = global.document;
    const origWindow = global.window;
    const origRaf = global.requestAnimationFrame;
    const origCancelRaf = global.cancelAnimationFrame;
    const origChrome = global.chrome;
    const origGmGetValue = global.GM_getValue;
    const origGmSetValue = global.GM_setValue;

    const overlayNode = createMockDomNode('disagall-viewer-overlay');
    const headerNode = createMockDomNode('disagall-header');
    headerNode.offsetHeight = 52;
    const footerNode = createMockDomNode('disagall-footer');
    footerNode.offsetHeight = 38;
    const stageNode = createMockDomNode('disagall-stage');
    const sliderNode = createMockDomNode('disagall-slider');
    const sliderValNode = createMockDomNode('disagall-slider-val');
    const mainImgNode = createMockDomNode('disagall-main-img');
    const infoBadgeNode = createMockDomNode('disagall-info-badge');
    const fullscreenBtnNode = createMockDomNode('disagall-btn-fullscreen');
    const fullscreenLabelNode = createMockDomNode('disagall-fullscreen-label');
    fullscreenBtnNode.querySelector = (sel) => (sel === 'span' ? fullscreenLabelNode : null);
    const prevBtnNode = createMockDomNode('disagall-prev-btn');
    prevBtnNode.classList.add('disagall-nav-btn');
    const nextBtnNode = createMockDomNode('disagall-next-btn');
    nextBtnNode.classList.add('disagall-nav-btn');
    const keepNavBtnNode = createMockDomNode('disagall-btn-keep-nav');
    const toastNode = createMockDomNode('disagall-toast');
    const closeBtnNode = createMockDomNode('disagall-close-btn');
    const bodyNode = createMockDomNode('body');
    const windowListeners = {};
    const documentListeners = {};

    let fullscreenCalls = 0;
    let exitFullscreenCalls = 0;
    let rejectFullscreen = false;
    let openModalNode = null;

    overlayNode.querySelector = (selector) => {
      if (selector === '.disagall-header') return headerNode;
      if (selector === '.disagall-footer') return footerNode;
      if (selector === '#disagall-stage' || selector === '.disagall-stage') return stageNode;
      return null;
    };
    overlayNode.requestFullscreen = () => {
      fullscreenCalls++;
      if (rejectFullscreen) {
        return Promise.reject(new Error('Fullscreen blocked'));
      }
      mockDocument.fullscreenElement = overlayNode;
      return Promise.resolve();
    };

    const elementMap = {
      'disagall-viewer-overlay': overlayNode,
      'disagall-stage': stageNode,
      'disagall-main-img': mainImgNode,
      'disagall-info-badge': infoBadgeNode,
      'disagall-slider': sliderNode,
      'disagall-slider-val': sliderValNode,
      'disagall-prev-btn': prevBtnNode,
      'disagall-next-btn': nextBtnNode,
      'disagall-btn-keep-nav': keepNavBtnNode,
      'disagall-btn-fullscreen': fullscreenBtnNode,
      'disagall-toast': toastNode,
      'disagall-close-btn': closeBtnNode,
    };

    const mockDocument = {
      readyState: 'complete',
      body: bodyNode,
      fullscreenElement: null,
      createElement: () => overlayNode,
      getElementById: (id) => elementMap[id] || null,
      querySelector: (selector) => {
        if (selector.includes('dialog[open]')) return openModalNode;
        return null;
      },
      addEventListener: (event, fn) => {
        if (!documentListeners[event]) documentListeners[event] = [];
        documentListeners[event].push(fn);
      },
      removeEventListener: (event, fn) => {
        if (!documentListeners[event]) return;
        documentListeners[event] = documentListeners[event].filter((h) => h !== fn);
      },
      dispatchEvent: (event, payload = {}) => {
        const handlers = documentListeners[event] || [];
        handlers.forEach((fn) => fn({ target: mockDocument, preventDefault() {}, stopPropagation() {}, ...payload }));
      },
      exitFullscreen: () => {
        exitFullscreenCalls++;
        if (rejectFullscreen) {
          return Promise.reject(new Error('Exit fullscreen blocked'));
        }
        mockDocument.fullscreenElement = null;
        return Promise.resolve();
      },
    };

    const mockWindow = {
      innerWidth: 1280,
      innerHeight: 800,
      location: { origin: 'https://gall.dcinside.com' },
      addEventListener: (event, fn) => {
        if (!windowListeners[event]) windowListeners[event] = [];
        windowListeners[event].push(fn);
      },
      removeEventListener: (event, fn) => {
        if (!windowListeners[event]) return;
        windowListeners[event] = windowListeners[event].filter((h) => h !== fn);
      },
      dispatchEvent: (event, payload = {}) => {
        const handlers = windowListeners[event] || [];
        handlers.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {}, ...payload }));
      },
    };

    global.document = mockDocument;
    global.window = mockWindow;
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};

    // Reset state before running scenario
    state.idleTimer = null;
    state.autoHideUi = true;
    state.autoFullscreen = false;
    state.keepNavButtonsOnHide = true;
    state.isUiHidden = false;
    state.isFullscreenMode = false;
    state.isFullscreenPaddingZero = false;
    state.zoom.isDragging = false;
    state.zoom.scale = 1.0;
    state.elements.overlayEl = null;
    state.elements.stageEl = null;
    state.elements.mainImgEl = null;
    state.elements.infoBadgeEl = null;
    state.elements.sliderEl = null;
    state.elements.sliderValEl = null;
    state.elements.prevBtnEl = null;
    state.elements.nextBtnEl = null;
    state.elements.fullscreenBtnEl = null;
    state.elements.keepNavBtnEl = null;
    state.elements.toastEl = null;

    const controller = await import('../src/controller/viewer_controller.js');

    try {
      await fn({
        controller,
        overlayNode,
        headerNode,
        footerNode,
        stageNode,
        mainImgNode,
        infoBadgeNode,
        prevBtnNode,
        nextBtnNode,
        keepNavBtnNode,
        fullscreenBtnNode,
        fullscreenLabelNode,
        toastNode,
        sliderNode,
        sliderValNode,
        mockDocument,
        mockWindow,
        getFullscreenCalls: () => fullscreenCalls,
        getExitFullscreenCalls: () => exitFullscreenCalls,
        setRejectFullscreen: (val) => { rejectFullscreen = val; },
        setOpenModalNode: (node) => { openModalNode = node; },
      });
    } finally {
      controller.clearIdleTimer();
      state.elements.overlayEl = null;
      state.elements.stageEl = null;
      state.elements.infoBadgeEl = null;
      state.elements.prevBtnEl = null;
      state.elements.nextBtnEl = null;
      state.elements.fullscreenBtnEl = null;
      state.elements.keepNavBtnEl = null;
      state.elements.toastEl = null;
      state.autoHideUi = true;
      state.autoFullscreen = false;
      state.keepNavButtonsOnHide = true;
      state.isUiHidden = false;
      state.isFullscreenMode = false;
      state.currentPadding = CONFIG.DEFAULT_PADDING;
      state.zoom.isDragging = false;
      global.document = origDocument;
      global.window = origWindow;
      global.requestAnimationFrame = origRaf;
      global.cancelAnimationFrame = origCancelRaf;
      global.chrome = origChrome;
      global.GM_getValue = origGmGetValue;
      global.GM_setValue = origGmSetValue;
    }
  }

  async function withMockPostImages(mockDocument, images, fn) {
    const origQuerySelectorAll = mockDocument.querySelectorAll;
    const origImage = global.Image;
    let activeImgs = [];
    const writeDiv = { querySelectorAll: () => activeImgs };
    const makeBodyImg = ({ id, url, alt = id, naturalWidth = 1000, naturalHeight = 2000 }) => {
      const img = createMockDomNode(id);
      img.tagName = 'IMG';
      img.src = url;
      img.currentSrc = url;
      img.alt = alt;
      img.naturalWidth = naturalWidth;
      img.naturalHeight = naturalHeight;
      img.closest = (sel) => (sel.includes('.write_div') ? writeDiv : null);
      img.getAttribute = () => null;
      return img;
    };
    const createdImgs = images.map(makeBodyImg);
    activeImgs = [...createdImgs];
    mockDocument.querySelectorAll = (sel) => (sel.endsWith('img') ? activeImgs : [writeDiv]);
    global.Image = class {
      set src(val) {
        this._src = val;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      return await fn({
        images: createdImgs,
        setImages: (nextImgs) => { activeImgs = nextImgs; },
      });
    } finally {
      mockDocument.querySelectorAll = origQuerySelectorAll;
      global.Image = origImage;
    }
  }

  // 8. Verify idle timer registration (2500ms), expiration (.disagall-idle), and mousemove restoration
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode }) => {
      controller.createOverlay();
      overlayNode.classList.add('active');
      controller.resetIdleTimer();

      assert.strictEqual(timers.count, 1, 'Active viewer must register exactly 1 idle timer');
      assert.strictEqual(timers.getAll()[0].delay, 2500, 'Idle timer delay must equal CONFIG.UI_IDLE_TIMEOUT (2500ms)');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'UI must remain visible before timeout');

      // Expire idle timer -> UI fades out
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Overlay must gain .disagall-idle after timeout');
      assert.strictEqual(state.idleTimer, null, 'state.idleTimer must clear after firing');

      // Mousemove restores UI immediately and reschedules timer
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'Mousemove must immediately restore UI');
      assert.strictEqual(timers.count, 1, 'Mousemove must reschedule idle timer');

      // autoHideUi === false disables automatic timer scheduling
      state.autoHideUi = false;
      controller.resetIdleTimer();
      assert.strictEqual(timers.count, 0, 'No idle timer should be scheduled when autoHideUi is false');
    });
  });
  console.log('✅ Test 8: Idle timer 2500ms lifecycle, expiration, and mousemove restoration verified');

  // 9. Verify manual UI toggle via H / h shortcut
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode }) => {
      controller.createOverlay();
      overlayNode.classList.add('active');
      controller.resetIdleTimer();
      assert.strictEqual(timers.count, 1);

      // Press 'h' -> immediate manual hide and clear idle timer
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, true, 'Pressing h must set state.isUiHidden to true');
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Manual hide must add .disagall-ui-hidden');
      assert.strictEqual(timers.count, 0, 'Manual hide must clear pending idle timer');

      // Press 'H' -> immediate restore and restart idle timer
      controller.handleKeyDown({ key: 'H', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'Pressing H must restore state.isUiHidden to false');
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Restoring UI must remove .disagall-ui-hidden');
      assert.strictEqual(timers.count, 1, 'Restoring UI with autoHideUi=true must restart idle timer');

      // Manual toggle still works when autoHideUi === false
      state.autoHideUi = false;
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, true, 'Manual hide must work even when autoHideUi is false');
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'Manual restore must work even when autoHideUi is false');
      assert.strictEqual(timers.count, 0, 'Restoring UI with autoHideUi=false must not schedule idle timer');
    });
  });
  console.log('✅ Test 9: Manual UI toggle shortcut (H/h) verified');

  // 10. Verify browser fullscreen toggle (F/f), Escape in fullscreen, and promise rejection safety
  await withControllerHarness(async ({
    controller,
    overlayNode,
    mockDocument,
    getFullscreenCalls,
    getExitFullscreenCalls,
    setRejectFullscreen
  }) => {
    controller.createOverlay();
    overlayNode.classList.add('active');

    // Press 'f' to enter fullscreen
    controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(getFullscreenCalls(), 1, 'Pressing f must call overlayEl.requestFullscreen()');
    assert.strictEqual(mockDocument.fullscreenElement, overlayNode, 'fullscreenElement must be set to overlayEl');

    // Press 'Escape' while in fullscreen -> exit fullscreen, keep viewer active
    controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(getExitFullscreenCalls(), 1, 'Escape in fullscreen must exit fullscreen first');
    assert.strictEqual(mockDocument.fullscreenElement, null, 'fullscreenElement must be cleared');
    assert.strictEqual(overlayNode.classList.contains('active'), true, 'Viewer must stay open after Escape exits fullscreen');

    // Press 'F' to re-enter fullscreen, then press 'F' again to exit
    controller.handleKeyDown({ key: 'F', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(getFullscreenCalls(), 2);
    controller.handleKeyDown({ key: 'F', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(getExitFullscreenCalls(), 2, 'Pressing F while fullscreen must call document.exitFullscreen()');

    // Rejected promise must not throw or cause unhandled rejection
    setRejectFullscreen(true);
    assert.doesNotThrow(() => {
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
    }, 'Rejected requestFullscreen promise must be safely caught');
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  console.log('✅ Test 10: Browser fullscreen toggle (F/f) & Escape-in-fullscreen guardrail verified');

  // 11. Verify keyboard guardrails (inactive overlay, input fields, modifier keys, open modal)
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode, getFullscreenCalls, setOpenModalNode }) => {
      controller.createOverlay();

      // 11.1 Inactive (!active) guard
      controller.resetIdleTimer();
      assert.strictEqual(timers.count, 0, 'Inactive overlay must not schedule idle timer');
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(timers.count, 0, 'Mousemove on inactive overlay must be ignored');
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'H key on inactive overlay must be ignored');
      assert.strictEqual(getFullscreenCalls(), 0, 'F key on inactive overlay must be ignored');

      // Activate overlay for remaining guards
      overlayNode.classList.add('active');

      // 11.2 Input / Textarea / ContentEditable guard
      controller.handleKeyDown({ key: 'h', target: { tagName: 'INPUT' }, preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'f', target: { tagName: 'TEXTAREA' }, preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'h', target: { tagName: 'DIV', isContentEditable: true }, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'Editable targets must block H shortcut');
      assert.strictEqual(getFullscreenCalls(), 0, 'Editable targets must block F shortcut');

      // 11.3 Modifier key guard (Ctrl+F, Meta+F, Alt+H)
      controller.handleKeyDown({ key: 'f', ctrlKey: true, preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'f', metaKey: true, preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'h', altKey: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'Modifier combos must not trigger H');
      assert.strictEqual(getFullscreenCalls(), 0, 'Modifier combos must not trigger F');

      // 11.4 External open modal guard
      setOpenModalNode(createMockDomNode('external-dialog'));
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, false, 'Open external modal must block H');
      assert.strictEqual(getFullscreenCalls(), 0, 'Open external modal must block F');
    });
  });
  console.log('✅ Test 11: Inactive, editable input, modifier, and modal guardrails verified');

  // 12. Verify drag, slider interaction, and header hover deferral guardrails
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode, headerNode, sliderNode }) => {
      controller.createOverlay();
      overlayNode.classList.add('active');

      // 12.1 Image zoom drag deferral
      state.zoom.isDragging = true;
      controller.resetIdleTimer();
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'UI/cursor must NOT hide while dragging image');
      assert.strictEqual(timers.count, 1, 'Deferred idle check must reschedule timer');

      state.zoom.isDragging = false;
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'UI must hide once dragging ends and timer expires');

      // Restore UI
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);

      // 12.2 Header hover deferral
      headerNode.dispatchEvent('mouseenter');
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'UI must NOT hide while hovering header');
      headerNode.dispatchEvent('mouseleave');
      assert.strictEqual(timers.count, 1, 'Leaving header must reset idle timer');
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'UI must hide after leaving header and waiting timeout');

      // Restore UI
      overlayNode.dispatchEvent('mousemove');

      // 12.3 Slider interaction deferral
      sliderNode.dispatchEvent('mousedown');
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'UI must NOT hide while dragging padding slider');
      sliderNode.dispatchEvent('mouseup');
      assert.strictEqual(timers.count, 1, 'Releasing slider must reset idle timer');
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'UI must hide after releasing slider and waiting timeout');
    });
  });
  console.log('✅ Test 12: Dragging, header hover, and slider interaction deferral guardrails verified');

  // 13. Verify closeViewer() cleanup (idleTimer, classes, flags, fullscreen exit)
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode, mockDocument, getExitFullscreenCalls }) => {
      controller.createOverlay();
      overlayNode.classList.add('active');
      overlayNode.classList.add('disagall-idle');
      state.isUiHidden = true;
      mockDocument.fullscreenElement = overlayNode;
      state.previousBodyOverflow = 'auto';
      mockDocument.body.style.overflow = 'hidden';

      controller.resetIdleTimer();
      assert.strictEqual(timers.count, 1);

      controller.closeViewer();

      assert.strictEqual(timers.count, 0, 'closeViewer() must clear pending idle timer');
      assert.strictEqual(state.idleTimer, null, 'closeViewer() must reset state.idleTimer to null');
      assert.strictEqual(state.isUiHidden, false, 'closeViewer() must reset state.isUiHidden to false');
      assert.strictEqual(overlayNode.classList.contains('active'), false, 'closeViewer() must deactivate overlay');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'closeViewer() must remove .disagall-idle');
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'closeViewer() must remove .disagall-ui-hidden');
      assert.strictEqual(mockDocument.body.style.overflow, 'auto', 'closeViewer() must restore body overflow');
      assert.strictEqual(getExitFullscreenCalls(), 1, 'closeViewer() must exit fullscreen if active');
      assert.strictEqual(mockDocument.fullscreenElement, null, 'fullscreenElement must be cleared on closeViewer()');
    });
  });
  console.log('✅ Test 13: closeViewer() timer, flag, class, and fullscreen cleanup verified');

  // 14. Verify controller storage initialization & live chrome.storage.onChanged sync
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode }) => {
      let onChangedListener = null;
      global.chrome = {
        storage: {
          sync: {
            get(defaults, cb) {
              cb({ ...defaults, autoHideUi: false });
            }
          },
          onChanged: {
            addListener(fn) {
              onChangedListener = fn;
            }
          }
        }
      };

      controller.createOverlay();
      overlayNode.classList.add('active');
      controller.initImmersionSettings();
      assert.strictEqual(state.autoHideUi, false, 'initImmersionSettings must load autoHideUi=false from chrome.storage.sync');

      // Live toggle back to true while overlay is active
      assert.strictEqual(typeof onChangedListener, 'function', 'chrome.storage.onChanged listener must be registered');
      onChangedListener({ autoHideUi: { newValue: true } }, 'sync');
      assert.strictEqual(state.autoHideUi, true, 'onChanged must update state.autoHideUi to true');
      assert.strictEqual(timers.count, 1, 'Enabling autoHideUi while active must start idle timer');

      // Live toggle to false while UI is idle-hidden -> restores UI and clears timer
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
      onChangedListener({ autoHideUi: { newValue: false } }, 'sync');
      assert.strictEqual(state.autoHideUi, false);
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'Disabling autoHideUi must restore idle-hidden UI');
      assert.strictEqual(timers.count, 0, 'Disabling autoHideUi must clear pending idle timer');

      // GM_getValue fallback check
      global.chrome = undefined;
      global.GM_getValue = (key, def) => (key === 'autoHideUi' ? false : def);
      state.autoHideUi = true;
      controller.initImmersionSettings();
      assert.strictEqual(state.autoHideUi, false, 'GM_getValue fallback must load autoHideUi=false');
    });
  });
  console.log('✅ Test 14: Controller storage init & chrome.storage.onChanged live sync verified');

  // 15. Verify overlay.js buildOverlayHtml() keyhints include H (UI숨김) and F (전체화면)
  const { buildOverlayHtml } = await import('../src/ui/overlay.js');
  const overlayHtml = buildOverlayHtml();
  assert(
    overlayHtml.includes('<div class="disagall-keyhint"><span class="disagall-kbd">H</span> UI숨김</div>'),
    'Overlay keyhints must include H UI숨김 badge'
  );
  assert(
    overlayHtml.includes('<div class="disagall-keyhint"><span class="disagall-kbd">F</span> 전체화면</div>'),
    'Overlay keyhints must include F 전체화면 badge'
  );
  assert(
    overlayHtml.includes('<div class="disagall-keyhint"><span class="disagall-kbd">ESC</span> 닫기</div>'),
    'Overlay keyhints must preserve ESC 닫기 badge'
  );
  console.log('✅ Test 15: Overlay HTML keyhints (H UI숨김, F 전체화면) verified');

  // 16. Verify content.css immersion rules (.disagall-idle, .disagall-ui-hidden, transitions, drag-cursor guard)
  const cssContent = fs.readFileSync(path.join(__dirname, '../content.css'), 'utf8');
  assert(
    cssContent.includes('#disagall-viewer-overlay.disagall-idle') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-ui-hidden'),
    'content.css must define #disagall-viewer-overlay.disagall-idle and .disagall-ui-hidden selectors'
  );
  assert(
    /\#disagall-viewer-overlay\.disagall-idle,\s*\#disagall-viewer-overlay\.disagall-ui-hidden\s*\{[^}]*cursor:\s*none;/s.test(cssContent),
    'content.css must hide cursor (cursor: none;) on .disagall-idle and .disagall-ui-hidden'
  );
  assert(
    cssContent.includes(':not([style*="grabbing"])'),
    'content.css must preserve grabbing cursor while zoom-pan dragging'
  );
  assert(
    cssContent.includes('#disagall-viewer-overlay.disagall-idle .disagall-header') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-ui-hidden .disagall-header') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-idle .disagall-footer') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-ui-hidden .disagall-footer') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-idle .disagall-nav-btn') &&
      cssContent.includes('#disagall-viewer-overlay.disagall-ui-hidden .disagall-nav-btn'),
    'content.css must target header, footer, and nav-btn for both .disagall-idle and .disagall-ui-hidden'
  );
  assert(
    /opacity:\s*0;\s*pointer-events:\s*none;\s*transition:\s*opacity\s+0\.3s\s+ease;/s.test(cssContent),
    'content.css hidden rule must apply opacity: 0; pointer-events: none; transition: opacity 0.3s ease;'
  );
  assert(
    /\.disagall-header\s*\{[^}]*opacity:\s*1;\s*pointer-events:\s*auto;\s*transition:\s*opacity\s+0\.15s\s+ease;/s.test(cssContent),
    '.disagall-header must restore opacity: 1 and pointer-events: auto within 0.15s'
  );
  assert(
    /\.disagall-footer\s*\{[^}]*opacity:\s*1;\s*pointer-events:\s*auto;\s*transition:\s*opacity\s+0\.15s\s+ease;/s.test(cssContent),
    '.disagall-footer must restore opacity: 1 and pointer-events: auto within 0.15s'
  );
  assert(
    /\.disagall-nav-btn\s*\{[^}]*opacity:\s*1;\s*pointer-events:\s*auto;[^}]*opacity\s+0\.15s\s+ease;/s.test(cssContent),
    '.disagall-nav-btn must restore opacity: 1 and pointer-events: auto with 0.15s opacity transition'
  );
  console.log('✅ Test 16: content.css immersion cursor, fade-out/restore transitions, and drag guard verified');

  // 17. Verify popup.html immersion shortcut & timeout guidance consistency
  const popupHtml = fs.readFileSync(path.join(__dirname, '../popup.html'), 'utf8');
  assert(popupHtml.includes('id="auto-hide-ui-toggle"'), 'popup.html must include auto-hide-ui-toggle');
  assert(popupHtml.includes('2.5초'), 'popup.html must describe 2.5s auto-hide timeout');
  assert(
    popupHtml.includes('>H<') && popupHtml.includes('>F<'),
    'popup.html must document H and F immersion shortcuts'
  );
  console.log('✅ Test 17: popup.html immersion toggle and 2.5s/H/F guidance verified');

  // 18. Verify immersion_controller.js separation and viewer_controller.js backward-compatible re-exports
  const immersionCtrl = await import('../src/controller/immersion_controller.js');
  const viewerCtrl = await import('../src/controller/viewer_controller.js');
  const expectedImmersionExports = [
    'clearIdleTimer',
    'showUi',
    'hideUi',
    'resetIdleTimer',
    'toggleUiManual',
    'getFullscreenElement',
    'resetFullscreenState',
    'exitFullscreenSafely',
    'toggleFullscreen',
    'enterAutoFullscreenOnOpen',
    'normalizePaddingValue',
    'applyPaddingSetting',
    'applyAutoHideUiSetting',
    'initImmersionSettings',
  ];
  for (const fnName of expectedImmersionExports) {
    assert.strictEqual(typeof immersionCtrl[fnName], 'function', `immersion_controller must export ${fnName}`);
    assert.strictEqual(
      viewerCtrl[fnName],
      immersionCtrl[fnName],
      `viewer_controller must re-export ${fnName} from immersion_controller`
    );
  }
  console.log('✅ Test 18: immersion_controller.js separation & viewer_controller.js re-exports verified');

  // 19. Verify padding slider storage I/O optimization (debounce + change + closeViewer flush + NaN/GM fallback)
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode, sliderNode, sliderValNode }) => {
      const chromeSaves = [];
      global.chrome = {
        storage: {
          sync: {
            set(payload) {
              chromeSaves.push(payload);
            }
          }
        }
      };

      controller.createOverlay();
      overlayNode.classList.add('active');
      state.autoHideUi = false;

      // Rapid drag ticks must NOT trigger storage writes per tick
      sliderNode.dispatchEvent('input', { target: { value: '12' } });
      sliderNode.dispatchEvent('input', { target: { value: '20' } });
      sliderNode.dispatchEvent('input', { target: { value: '36' } });
      assert.strictEqual(state.currentPadding, 36, 'Slider input must update state.currentPadding immediately');
      assert.strictEqual(sliderValNode.textContent, '36px', 'Slider input must update display immediately');
      assert.strictEqual(chromeSaves.length, 0, 'Rapid slider input must not write to chrome.storage.sync on each tick');
      assert.strictEqual(timers.count, 1, 'Slider input must coalesce into a single debounced save timer');

      // Firing debounce timer commits once with final value
      timers.runNext();
      assert.deepStrictEqual(chromeSaves, [{ [CONFIG.STORAGE_KEY_PADDING]: 36 }], 'Debounce must persist final padding once');

      // Invalid NaN input must be ignored safely
      sliderNode.dispatchEvent('input', { target: { value: 'not-a-number' } });
      assert.strictEqual(state.currentPadding, 36, 'NaN slider input must be ignored');
      assert.strictEqual(timers.count, 0, 'NaN slider input must not schedule storage write');

      // change event cancels pending debounce and writes immediately
      sliderNode.dispatchEvent('input', { target: { value: '48' } });
      assert.strictEqual(timers.count, 1);
      sliderNode.dispatchEvent('change', { target: { value: '48' } });
      assert.strictEqual(timers.count, 0, 'Slider change must cancel pending debounce timer');
      assert.strictEqual(chromeSaves.length, 2);
      assert.deepStrictEqual(chromeSaves[1], { [CONFIG.STORAGE_KEY_PADDING]: 48 });

      // closeViewer() flushes pending debounced save (GM_setValue fallback) and leaves 0 timers
      const gmSaves = [];
      global.chrome = undefined;
      global.GM_setValue = (key, val) => gmSaves.push([key, val]);
      state.autoHideUi = true;
      sliderNode.dispatchEvent('input', { target: { value: '64' } });
      assert.strictEqual(timers.count, 2, 'Active viewer with autoHideUi=true has idle + debounce timers');
      controller.closeViewer();
      assert.strictEqual(timers.count, 0, 'closeViewer() must clear both idle and padding debounce timers');
      assert.deepStrictEqual(gmSaves, [[CONFIG.STORAGE_KEY_PADDING, 64]], 'closeViewer() must flush pending padding via GM_setValue');
    });
  });
  console.log('✅ Test 19: Padding slider debounce, change commit, closeViewer flush, and NaN/GM guard verified');

  // 20. Verify UI-hidden stage expansion (idle & manual) while preserving user padding, plus 0px full-bleed
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({ controller, overlayNode, stageNode, mainImgNode }) => {
      const { applyFittingAndPadding } = await import('../src/ui/overlay.js');
      controller.createOverlay();
      overlayNode.classList.add('active');

      // Portrait image (1000x2000) in 1280x800 viewport with header=52, footer=38, padding=24
      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;
      state.currentPadding = 24;
      state.autoHideUi = true;

      applyFittingAndPadding();
      assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Visible UI must reserve header(52)+footer(38)+padding(48)');
      assert.strictEqual(mainImgNode.style.maxWidth, '331px', 'Visible UI portrait width must match aspect ratio');
      assert.strictEqual(stageNode.style.paddingTop, '52px', 'Visible UI stage must reserve headerHeight top padding');
      assert.strictEqual(stageNode.style.paddingBottom, '38px', 'Visible UI stage must reserve footerHeight bottom padding');

      // Idle auto-hide -> reclaims header+footer height while keeping 24px user padding
      controller.resetIdleTimer();
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
      assert.strictEqual(mainImgNode.style.maxHeight, '752px', 'Idle-hidden UI must expand portrait height to 800-48=752px');
      assert.strictEqual(mainImgNode.style.maxWidth, '376px', 'Idle-hidden UI portrait width must expand proportionally');
      assert.strictEqual(stageNode.style.paddingTop, '0px', 'Idle-hidden stage must clear top padding');
      assert.strictEqual(stageNode.style.paddingBottom, '0px', 'Idle-hidden stage must clear bottom padding');

      // Mousemove -> restores UI and shrinks image back to header/footer bounds
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);
      assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Restoring UI must re-apply header+footer height reservation');
      assert.strictEqual(stageNode.style.paddingTop, '52px');
      assert.strictEqual(stageNode.style.paddingBottom, '38px');

      // 0px user padding -> UI visible avoids overlap, manual hide (H) expands full-bleed 800px
      state.currentPadding = 0;
      applyFittingAndPadding();
      assert.strictEqual(mainImgNode.style.maxHeight, '710px', '0px padding with visible UI must fit 800-52-38=710px');
      assert.strictEqual(stageNode.style.paddingTop, '52px');
      assert.strictEqual(stageNode.style.paddingBottom, '38px');

      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
      assert.strictEqual(mainImgNode.style.maxHeight, '800px', '0px padding with hidden UI must fill full 800px height');
      assert.strictEqual(mainImgNode.style.maxWidth, '400px');
      assert.strictEqual(stageNode.style.paddingTop, '0px');
      assert.strictEqual(stageNode.style.paddingBottom, '0px');

      controller.handleKeyDown({ key: 'H', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(mainImgNode.style.maxHeight, '710px', 'H restore must re-reserve header+footer height');
    });
  });
  console.log('✅ Test 20: UI-hidden stage expansion (idle & manual), padding preservation, and 0px full-bleed verified');

  // 21. Verify zoom > 1.0 size lock during UI toggle and immediate refit upon returning to 1.0x
  await withFakeTimers(async () => {
    await withControllerHarness(async ({ controller, overlayNode, stageNode, mainImgNode }) => {
      const { applyFittingAndPadding } = await import('../src/ui/overlay.js');
      const { resetZoom } = await import('../src/ui/zoom_pan.js');

      global.requestAnimationFrame = (cb) => {
        cb();
        return 1;
      };

      controller.createOverlay();
      overlayNode.classList.add('active');
      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;
      state.currentPadding = 24;
      applyFittingAndPadding();
      assert.strictEqual(mainImgNode.style.maxHeight, '662px');

      // Zoom in to 2.0x and hide UI manually -> must NOT resize image or shift stage padding while zoomed
      state.zoom.scale = 2.0;
      state.zoom.panX = 120;
      state.zoom.panY = -80;
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
      assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Zoomed image must keep base maxHeight while UI hides');
      assert.strictEqual(stageNode.style.paddingTop, '52px', 'Zoomed stage must keep paddingTop while UI hides');

      // Reset zoom back to 1.0x while UI is still hidden -> immediately syncs to expanded 752px
      resetZoom();
      assert.strictEqual(state.zoom.scale, 1.0);
      assert.strictEqual(mainImgNode.style.maxHeight, '752px', 'Returning to 1.0x while UI hidden must sync expanded size');
      assert.strictEqual(stageNode.style.paddingTop, '0px');
      assert.strictEqual(stageNode.style.paddingBottom, '0px');

      // Zoom in via double-click while hidden, restore UI via mousemove -> must keep 752px while zoomed
      mainImgNode.dispatchEvent('dblclick');
      assert.strictEqual(state.zoom.scale, 2.0);
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
      assert.strictEqual(mainImgNode.style.maxHeight, '752px', 'Zoomed image must keep base maxHeight while UI restores');

      // Wheel zoom out back to 1.0x -> immediately syncs to visible-UI 662px
      for (let i = 0; i < 8; i++) {
        mainImgNode.dispatchEvent('wheel', { deltaY: 120 });
      }
      assert.strictEqual(state.zoom.scale, 1.0);
      assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Wheeling back to 1.0x with UI visible must sync visible-UI size');
      assert.strictEqual(stageNode.style.paddingTop, '52px');
      assert.strictEqual(stageNode.style.paddingBottom, '38px');
    });
  });
  console.log('✅ Test 21: Zoom > 1.0 size-lock on UI toggle & 1.0x refit sync verified');

  // 22. Verify content.css absolute overlay header/footer and stage height/padding transitions
  assert(
    /\.disagall-header\s*\{[^}]*position:\s*absolute;[^}]*top:\s*0;[^}]*left:\s*0;/s.test(cssContent),
    'content.css .disagall-header must use position: absolute; top: 0; left: 0;'
  );
  assert(
    /\.disagall-footer\s*\{[^}]*position:\s*absolute;[^}]*bottom:\s*0;[^}]*left:\s*0;/s.test(cssContent),
    'content.css .disagall-footer must use position: absolute; bottom: 0; left: 0;'
  );
  assert(
    /\.disagall-stage\s*\{[^}]*height:\s*100%;[^}]*transition:\s*padding-top[^;}]*padding-bottom/s.test(cssContent),
    'content.css .disagall-stage must define height: 100% and padding-top/padding-bottom transition'
  );
  console.log('✅ Test 22: content.css absolute overlay header/footer and stage padding transitions verified');

  // 23. Verify autoFullscreen CONFIG/state/popup.html/popup.js schema and storage sync
  assert.strictEqual(CONFIG.STORAGE_KEY_AUTO_FULLSCREEN, 'autoFullscreen', 'CONFIG.STORAGE_KEY_AUTO_FULLSCREEN must be "autoFullscreen"');
  assert.strictEqual(state.autoFullscreen, false, 'state.autoFullscreen must default to false');
  assert.strictEqual(state.isFullscreenMode, false, 'state.isFullscreenMode must default to false');
  assert.strictEqual(popup.STORAGE_KEYS.AUTO_FULLSCREEN, 'autoFullscreen');
  assert.strictEqual(popup.DEFAULT_SETTINGS.autoFullscreen, false);
  assert.strictEqual(typeof popup.saveAutoFullscreen, 'function', 'popup.js must export saveAutoFullscreen');
  assert(popupHtml.includes('id="auto-fullscreen-toggle"'), 'popup.html must include auto-fullscreen-toggle switch');

  await withFakeTimers(async () => {
    const fsSlider = createMockElement('padding-slider', { value: '24' });
    const fsValDisplay = createMockElement('padding-val', { textContent: '24px' });
    const fsAutoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
    const fsAutoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
    const fsPopupDoc = {
      getElementById(id) {
        if (id === 'padding-slider') return fsSlider;
        if (id === 'padding-val') return fsValDisplay;
        if (id === 'auto-hide-ui-toggle') return fsAutoHide;
        if (id === 'auto-fullscreen-toggle') return fsAutoFullscreen;
        return null;
      },
    };
    const fsStorage = createMockStorage({ autoHideUi: true, autoFullscreen: true, defaultPadding: 24 });
    popup.initPopup(fsPopupDoc, fsStorage);
    assert.strictEqual(fsAutoFullscreen.checked, true, 'autoFullscreen toggle must initialize from storage');

    fsAutoFullscreen.checked = false;
    fsAutoFullscreen.dispatchEvent('change');
    assert.strictEqual(fsStorage.store.autoFullscreen, false, 'Changing auto-fullscreen-toggle must persist false');

    popup.handleStorageChange({ autoFullscreen: { newValue: true } }, 'sync', {
      slider: fsSlider,
      valDisplay: fsValDisplay,
      autoHideToggle: fsAutoHide,
      autoFullscreenToggle: fsAutoFullscreen,
    });
    assert.strictEqual(fsAutoFullscreen.checked, true, 'handleStorageChange must sync valid boolean autoFullscreen');

    popup.handleStorageChange({ autoFullscreen: { newValue: undefined } }, 'sync', {
      slider: fsSlider,
      valDisplay: fsValDisplay,
      autoHideToggle: fsAutoHide,
      autoFullscreenToggle: fsAutoFullscreen,
    });
    assert.strictEqual(fsAutoFullscreen.checked, true, 'Deleted autoFullscreen key must not overwrite boolean toggle');
  });
  console.log('✅ Test 23: autoFullscreen CONFIG/state/popup.html/popup.js storage sync verified');

  // 24. Verify header fullscreen button, 0px temporary padding + slider UI sync, immediate UI hide, and fullscreenchange restore
  await withControllerHarness(async ({
    controller,
    overlayNode,
    stageNode,
    mainImgNode,
    sliderNode,
    sliderValNode,
    fullscreenBtnNode,
    fullscreenLabelNode,
    mockDocument,
  }) => {
    const { applyFittingAndPadding } = await import('../src/ui/overlay.js');
    assert(overlayHtml.includes('id="disagall-btn-fullscreen"'), 'Overlay HTML must include #disagall-btn-fullscreen button');

    controller.initViewerBase();
    controller.createOverlay();
    overlayNode.classList.add('active');
    mainImgNode.naturalWidth = 1000;
    mainImgNode.naturalHeight = 2000;
    state.currentPadding = 36;
    applyFittingAndPadding();
    assert.strictEqual(mainImgNode.style.maxHeight, '638px', 'Normal UI with 36px padding fits 800-52-38-72=638px');

    // Click header fullscreen button -> enters OS fullscreen, sets 0px temp padding, syncs slider UI to 0px, hides UI immediately
    fullscreenBtnNode.dispatchEvent('click');
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(mockDocument.fullscreenElement, overlayNode);
    assert.strictEqual(state.isFullscreenMode, true, 'Entering fullscreen must set state.isFullscreenMode=true');
    assert.strictEqual(state.isFullscreenPaddingZero, true, 'Entering fullscreen must set state.isFullscreenPaddingZero=true');
    assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);
    assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Entering fullscreen must immediately hide UI');
    assert.strictEqual(fullscreenBtnNode.classList.contains('active'), true);
    assert.strictEqual(fullscreenBtnNode.getAttribute('aria-pressed'), 'true');
    assert.strictEqual(fullscreenLabelNode.textContent, '전체화면 해제');
    assert.strictEqual(mainImgNode.style.maxHeight, '800px', 'Fullscreen mode must temporarily apply 0px padding (800px)');
    assert.strictEqual(stageNode.style.paddingTop, '0px');
    assert.strictEqual(Number(sliderNode.value), 0, 'Fullscreen temporary 0px must display 0 on slider UI');
    assert.strictEqual(sliderValNode.textContent, '0px', 'Fullscreen temporary 0px must display "0px" label');
    assert.strictEqual(state.currentPadding, 36, 'Fullscreen temporary 0px must NOT mutate saved state.currentPadding');

    // Native OS ESC exit -> browser clears fullscreenElement and fires fullscreenchange
    mockDocument.fullscreenElement = null;
    mockDocument.dispatchEvent('fullscreenchange');
    assert.strictEqual(state.isFullscreenMode, false, 'fullscreenchange exit must clear state.isFullscreenMode');
    assert.strictEqual(state.isFullscreenPaddingZero, false, 'fullscreenchange exit must clear state.isFullscreenPaddingZero');
    assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);
    assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Exiting fullscreen must restore UI');
    assert.strictEqual(fullscreenBtnNode.classList.contains('active'), false);
    assert.strictEqual(fullscreenBtnNode.getAttribute('aria-pressed'), 'false');
    assert.strictEqual(fullscreenLabelNode.textContent, '전체화면');
    assert.strictEqual(mainImgNode.style.maxHeight, '638px', 'Exiting fullscreen must restore saved 36px padding fitting');
    assert.strictEqual(Number(sliderNode.value), 36, 'Exiting fullscreen must restore slider UI value to 36');
    assert.strictEqual(sliderValNode.textContent, '36px', 'Exiting fullscreen must restore slider UI label to "36px"');
    assert.strictEqual(stageNode.style.paddingTop, '52px');
    assert.strictEqual(stageNode.style.paddingBottom, '38px');
  });
  console.log('✅ Test 24: Header fullscreen button, 0px temp padding, immediate UI hide & fullscreenchange restore verified');

  // 25. Verify autoFullscreen on openViewer (OS allowed vs rejected fallback) & closeViewer cleanup
  await withControllerHarness(async ({
    controller,
    overlayNode,
    mainImgNode,
    toastNode,
    mockDocument,
    getFullscreenCalls,
    setRejectFullscreen,
  }) => {
    await withMockPostImages(mockDocument, [{
      id: 'sample-body-img',
      url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=123',
      alt: 'sample',
    }], async () => {
      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;
      state.currentPadding = 24;
      state.autoFullscreen = true;

      // Case A: requestFullscreen allowed on openViewer()
      controller.initViewerBase();
      controller.openViewer();
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(getFullscreenCalls(), 1, 'autoFullscreen=true must attempt requestFullscreen on openViewer');
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(mockDocument.fullscreenElement, overlayNode);
      assert.strictEqual(mainImgNode.style.maxHeight, '800px');

      controller.closeViewer();
      assert.strictEqual(state.isFullscreenMode, false, 'closeViewer must reset isFullscreenMode');
      assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);

      // Case B: requestFullscreen rejected (e.g. Chrome context menu) -> fallback viewport-fill + toast
      setRejectFullscreen(true);
      controller.openViewer();
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(mockDocument.fullscreenElement, null);
      assert.strictEqual(state.isFullscreenMode, true, 'Rejected autoFullscreen must engage 0px+hidden fallback');
      assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
      assert.strictEqual(mainImgNode.style.maxHeight, '800px');
      assert.strictEqual(state.currentPadding, 24, 'Fallback must preserve saved padding 24');
      assert(toastNode.textContent.includes('전체화면'), 'Fallback must show guidance toast');

      // Pressing F while in fallback when gesture is now allowed -> enters OS fullscreen
      setRejectFullscreen(false);
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(mockDocument.fullscreenElement, overlayNode, 'Pressing F in fallback must retry OS fullscreen');
      assert.strictEqual(state.isFullscreenMode, true);
    });
  });
  console.log('✅ Test 25: autoFullscreen on openViewer (OS allowed + rejected fallback) & closeViewer cleanup verified');

  // 26. Verify Korean IME (e.code fallback: KeyF/KeyH), range slider focus pass-through & manual F fallback toggle
  await withControllerHarness(async ({
    controller,
    overlayNode,
    mainImgNode,
    toastNode,
    mockDocument,
    setRejectFullscreen,
  }) => {
    controller.initViewerBase();
    controller.createOverlay();
    overlayNode.classList.add('active');
    mainImgNode.naturalWidth = 1000;
    mainImgNode.naturalHeight = 2000;
    state.currentPadding = 24;

    // 26.1 Korean IME: pressing F key produces key='ㄹ', code='KeyF'
    controller.handleKeyDown({ key: 'ㄹ', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(mockDocument.fullscreenElement, overlayNode, 'Korean IME key="ㄹ" + code="KeyF" must enter fullscreen');
    assert.strictEqual(state.isFullscreenMode, true);

    // Exit fullscreen via Korean IME KeyF
    controller.handleKeyDown({ key: 'ㄹ', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(mockDocument.fullscreenElement, null);
    assert.strictEqual(state.isFullscreenMode, false);

    // 26.2 Range slider focus (<input type="range">) must NOT block shortcuts, while text input still blocks
    controller.handleKeyDown({
      key: 'ㅗ',
      code: 'KeyH',
      target: { tagName: 'INPUT', type: 'range' },
      preventDefault() {},
      stopPropagation() {},
    });
    assert.strictEqual(state.isUiHidden, true, 'Focused range slider must allow KeyH shortcut');
    controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(state.isUiHidden, false);

    controller.handleKeyDown({
      key: 'f',
      code: 'KeyF',
      target: { tagName: 'INPUT', type: 'text' },
      preventDefault() {},
      stopPropagation() {},
    });
    assert.strictEqual(state.isFullscreenMode, false, 'Focused text input must still block KeyF shortcut');

    // 26.3 Manual F when requestFullscreen() is rejected -> enters fallback, second F exits fallback
    setRejectFullscreen(true);
    controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(state.isFullscreenMode, true, 'Manual F fallback must activate when requestFullscreen rejects');
    assert.strictEqual(mainImgNode.style.maxHeight, '800px');
    assert(toastNode.textContent.includes('창 전체 채움'));

    controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
    await Promise.resolve();
    await Promise.resolve();
    assert.strictEqual(state.isFullscreenMode, false, 'Second F in fallback must exit fallback mode');
    assert.strictEqual(mainImgNode.style.maxHeight, '662px');
  });
  console.log('✅ Test 26: Korean IME KeyF/KeyH, range slider focus pass-through & manual F fallback toggle verified');

  // 27. DEFECT-01: Async requestFullscreen/exitFullscreen Promise race vs closeViewer/openViewer & rapid toggle
  await withControllerHarness(async ({
    controller,
    overlayNode,
    mainImgNode,
    toastNode,
    mockDocument,
  }) => {
    const createDeferred = () => {
      let resolve;
      let reject;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };

    await withMockPostImages(mockDocument, [{
      id: 'defect01-body-img',
      url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=456',
      alt: 'defect01',
    }], async () => {
      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;
      controller.initViewerBase();

      // Case A: Pending requestFullscreen() resolves AFTER closeViewer() -> must NOT leave hidden overlay trapped in OS fullscreen
      let pendingReqA = null;
      overlayNode.requestFullscreen = () => {
        pendingReqA = createDeferred();
        return pendingReqA.promise;
      };
      state.autoFullscreen = true;
      controller.openViewer();
      assert(pendingReqA !== null, 'Case A: requestFullscreen must be called');
      controller.closeViewer();
      assert.strictEqual(overlayNode.classList.contains('active'), false);

      mockDocument.fullscreenElement = overlayNode;
      pendingReqA.resolve();
      mockDocument.dispatchEvent('fullscreenchange');
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(
        mockDocument.fullscreenElement,
        null,
        'Case A: Late requestFullscreen resolve after closeViewer must immediately exit OS fullscreen'
      );
      assert.strictEqual(state.isFullscreenMode, false);
      assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);

      // Case B: Pending requestFullscreen() from Session 1 rejects AFTER closeViewer() -> openViewer() Session 2 (autoFullscreen=false)
      let pendingReqB = null;
      overlayNode.requestFullscreen = () => {
        pendingReqB = createDeferred();
        return pendingReqB.promise;
      };
      state.autoFullscreen = true;
      controller.openViewer();
      controller.closeViewer();

      state.autoFullscreen = false;
      toastNode.textContent = '';
      controller.openViewer();
      pendingReqB.reject(new Error('Gesture blocked'));
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(
        state.isFullscreenMode,
        false,
        'Case B: Stale Session 1 reject must NOT force Session 2 into fallback fullscreen'
      );
      assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);
      assert.strictEqual(toastNode.textContent, '', 'Case B: Stale Session 1 reject must NOT show fallback toast in Session 2');
      controller.closeViewer();

      // Case C: Pending requestFullscreen() from Session 1 resolves AFTER closeViewer() -> openViewer() Session 2 (autoFullscreen=false)
      let pendingReqC = null;
      overlayNode.requestFullscreen = () => {
        pendingReqC = createDeferred();
        return pendingReqC.promise;
      };
      state.autoFullscreen = true;
      controller.openViewer();
      controller.closeViewer();

      state.autoFullscreen = false;
      controller.openViewer();
      mockDocument.fullscreenElement = overlayNode;
      pendingReqC.resolve();
      mockDocument.dispatchEvent('fullscreenchange');
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(
        mockDocument.fullscreenElement,
        null,
        'Case C: Stale Session 1 resolve in Session 2 must exit stale OS fullscreen'
      );
      assert.strictEqual(
        state.isFullscreenMode,
        false,
        'Case C: Session 2 with autoFullscreen=false must NOT become fullscreen from Session 1'
      );
      controller.closeViewer();

      // Case D: Delayed exitFullscreen() from Session 1 resolves AFTER Session 2 enters fallback fullscreen
      const pendingExitD = createDeferred();
      const origExit = mockDocument.exitFullscreen;
      mockDocument.fullscreenElement = overlayNode;
      state.isFullscreenMode = true;
      overlayNode.classList.add('active', 'disagall-fullscreen', 'disagall-ui-hidden');
      mockDocument.exitFullscreen = () => {
        mockDocument.fullscreenElement = null;
        return pendingExitD.promise;
      };

      controller.closeViewer();

      overlayNode.requestFullscreen = () => Promise.reject(new Error('Permissions check failed'));
      state.autoFullscreen = true;
      controller.openViewer();
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, true, 'Case D: Session 2 must be in fallback fullscreen');

      pendingExitD.resolve();
      mockDocument.dispatchEvent('fullscreenchange');
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(
        state.isFullscreenMode,
        true,
        'Case D: Stale Session 1 exitFullscreen/fullscreenchange must NOT overwrite Session 2 fallback fullscreen'
      );
      assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);
      mockDocument.exitFullscreen = origExit;
      controller.closeViewer();

      // Case E: Rapid double toggleFullscreen() while requestFullscreen is pending -> no duplicate call / false-positive toast
      let callCountE = 0;
      let pendingReqE1 = null;
      overlayNode.requestFullscreen = () => {
        callCountE++;
        if (callCountE === 1) {
          pendingReqE1 = createDeferred();
          return pendingReqE1.promise;
        }
        return Promise.reject(new Error('Duplicate request rejected'));
      };
      state.autoFullscreen = false;
      toastNode.textContent = '';
      controller.openViewer();
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
      controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(callCountE, 1, 'Case E: In-flight requestFullscreen must ignore duplicate toggleFullscreen');

      mockDocument.fullscreenElement = overlayNode;
      pendingReqE1.resolve();
      mockDocument.dispatchEvent('fullscreenchange');
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(toastNode.textContent, '', 'Case E: Successful OS fullscreen must NOT show fallback toast');
      controller.closeViewer();

      // Case F: Session 1 pending requestFullscreen resolves AFTER Session 2 (autoFullscreen=true) fires P2 which rejects
      let callCountF = 0;
      let pendingReqF1 = null;
      let pendingReqF2 = null;
      overlayNode.requestFullscreen = () => {
        callCountF++;
        if (callCountF === 1) {
          pendingReqF1 = createDeferred();
          return pendingReqF1.promise;
        }
        pendingReqF2 = createDeferred();
        return pendingReqF2.promise;
      };
      state.autoFullscreen = true;
      toastNode.textContent = '';
      controller.openViewer();
      controller.closeViewer();
      controller.openViewer();
      assert.strictEqual(callCountF, 2);

      mockDocument.fullscreenElement = overlayNode;
      pendingReqF1.resolve();
      mockDocument.dispatchEvent('fullscreenchange');
      await Promise.resolve();
      await Promise.resolve();

      pendingReqF2.reject(new Error('Already fullscreen'));
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(mockDocument.fullscreenElement, overlayNode, 'Case F: Session 2 must remain in OS fullscreen');
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(toastNode.textContent, '', 'Case F: P2 reject when already fullscreen must NOT show fallback toast');
      controller.closeViewer();
    });
  });
  console.log('✅ Test 27: DEFECT-01 async fullscreen Promise vs closeViewer/openViewer & rapid toggle races verified');

  // 28. DEFECT-02: pointer-events: none synthetic header mouseleave must not cancel UI hide
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      headerNode,
      fullscreenBtnNode,
    }) => {
      controller.createOverlay();
      overlayNode.classList.add('active');

      // 28.1 Hover header -> press 'h' -> synthetic mouseleave from pointer-events: none
      headerNode.dispatchEvent('mouseenter');
      controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(state.isUiHidden, true, 'Pressing h on header must hide UI');
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
      assert.strictEqual(timers.count, 0);

      headerNode.dispatchEvent('mouseleave');
      assert.strictEqual(
        state.isUiHidden,
        true,
        'DEFECT-02: Synthetic header mouseleave after H hide must NOT reset state.isUiHidden'
      );
      assert.strictEqual(
        overlayNode.classList.contains('disagall-ui-hidden'),
        true,
        'DEFECT-02: Synthetic header mouseleave must keep .disagall-ui-hidden'
      );
      assert.strictEqual(timers.count, 0, 'DEFECT-02: Synthetic header mouseleave must NOT start idle timer');

      // Moving mouse on overlay restores UI and resets isHeaderHovered cleanly
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(state.isUiHidden, false);
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
      assert.strictEqual(timers.count, 1);

      // Verify auto-hide still works after mousemove (isHeaderHovered was cleared on mouseleave)
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Auto-hide must not stay blocked after synthetic mouseleave');

      // Restore UI via mousemove
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);

      // 28.2 Hover header -> click fullscreen button -> synthetic mouseleave must keep UI hidden
      headerNode.dispatchEvent('mouseenter');
      fullscreenBtnNode.dispatchEvent('click');
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(state.isUiHidden, true);
      assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);

      headerNode.dispatchEvent('mouseleave');
      assert.strictEqual(
        state.isUiHidden,
        true,
        'DEFECT-02: Synthetic header mouseleave after fullscreen button click must NOT show UI'
      );
      assert.strictEqual(
        overlayNode.classList.contains('disagall-ui-hidden'),
        true,
        'DEFECT-02: Fullscreen UI hidden class must persist after synthetic header mouseleave'
      );
      assert.strictEqual(timers.count, 0);

      // Exit fullscreen -> UI restores normally
      controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, false);
      assert.strictEqual(state.isUiHidden, false);

      // 28.3 Even if .disagall-idle is active when mouseleave fires, it must not cancel idle hide
      overlayNode.classList.add('disagall-idle');
      headerNode.dispatchEvent('mouseleave');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Header mouseleave must not cancel .disagall-idle');

  // 28.4 Normal mouseleave while UI is visible must still schedule idle timer
      overlayNode.dispatchEvent('mousemove');
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);
      headerNode.dispatchEvent('mouseenter');
      headerNode.dispatchEvent('mouseleave');
      assert.strictEqual(timers.count, 1, 'Normal header mouseleave while UI visible must schedule idle timer');
      timers.runNext();
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
    });
  });
  console.log('✅ Test 28: DEFECT-02 synthetic header mouseleave after UI hide verified');

  // 29. DEFECT-03: defaultPadding live onChanged sync, clamping/delete guards, self-echo & async storage.sync.get races
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      sliderNode,
      sliderValNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [{
        id: 'defect03-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=789',
        alt: 'defect03',
      }], async () => {
        mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;

        let pendingGetCallbacks = [];
        let onChangedListener = null;
        global.chrome = {
          storage: {
            sync: {
              get(defaults, cb) {
                pendingGetCallbacks.push({ defaults, cb });
              },
              set() {},
            },
            onChanged: {
              addListener(fn) {
                onChangedListener = fn;
              },
            },
          },
        };

        // 29.1 Async init race: openViewer() runs BEFORE storage.sync.get resolves
        controller.initImmersionSettings();
        assert.strictEqual(pendingGetCallbacks.length, 1, 'initImmersionSettings must issue single unified storage.sync.get');
        assert.strictEqual(typeof onChangedListener, 'function', 'initImmersionSettings must register onChanged listener');

        controller.openViewer();
        assert.strictEqual(state.currentPadding, 24);
        assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Initial fit before async get uses default 24px');

        // Delayed initial get resolves with defaultPadding=44, autoHideUi=false, autoFullscreen=true
        const req1 = pendingGetCallbacks.shift();
        req1.cb({ ...req1.defaults, defaultPadding: 44, autoHideUi: false, autoFullscreen: true });
        await Promise.resolve();
        await Promise.resolve();

        assert.strictEqual(state.currentPadding, 44, 'DEFECT-03: Delayed get must sync state.currentPadding=44');
        assert.strictEqual(state.autoHideUi, false, 'DEFECT-03: Delayed get must sync autoHideUi=false');
        assert.strictEqual(timers.count, 0, 'DEFECT-03: Delayed autoHideUi=false must clear idle timer');
        assert.strictEqual(state.autoFullscreen, true, 'DEFECT-03: Delayed get must sync autoFullscreen=true');
        assert.strictEqual(state.isFullscreenMode, true, 'DEFECT-03: Delayed get must retroactively enter autoFullscreen on open viewer');
        assert.strictEqual(state.isFullscreenPaddingZero, true, 'ADR-08: Retroactive autoFullscreen engages temporary 0px override');
        assert.strictEqual(Number(sliderNode.value), 0, 'ADR-08: Fullscreen slider UI displays 0 while temporary 0px override is active');
        assert.strictEqual(sliderValNode.textContent, '0px', 'ADR-08: Fullscreen slider UI displays "0px" while temporary 0px override is active');
        assert.strictEqual(mockDocument.fullscreenElement, overlayNode);
        assert.strictEqual(mainImgNode.style.maxHeight, '800px', 'Fullscreen applies temp 0px padding');

        // Exit fullscreen -> must restore delayed defaultPadding=44 (800-52-38-88 = 622px) & slider UI 44px
        controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, false);
        assert.strictEqual(state.isFullscreenPaddingZero, false);
        assert.strictEqual(Number(sliderNode.value), 44, 'Exiting fullscreen must restore sliderEl.value=44');
        assert.strictEqual(sliderValNode.textContent, '44px', 'Exiting fullscreen must restore sliderValEl=44px');
        assert.strictEqual(mainImgNode.style.maxHeight, '622px', 'Exiting fullscreen must reflect delayed 44px padding');

        // 29.2 Live onChanged defaultPadding sync (unzoomed active viewer) + clamping + ignore undefined
        onChangedListener({ defaultPadding: { newValue: 60 } }, 'sync');
        assert.strictEqual(state.currentPadding, 60, 'DEFECT-03: onChanged must update state.currentPadding=60');
        assert.strictEqual(Number(sliderNode.value), 60);
        assert.strictEqual(sliderValNode.textContent, '60px');
        assert.strictEqual(mainImgNode.style.maxHeight, '590px', 'DEFECT-03: onChanged must refit active image to 60px padding');

        onChangedListener({ defaultPadding: { newValue: 150 } }, 'sync');
        assert.strictEqual(state.currentPadding, 100, 'defaultPadding > 100 must clamp to 100');
        onChangedListener({ defaultPadding: { newValue: -15 } }, 'sync');
        assert.strictEqual(state.currentPadding, 0, 'defaultPadding < 0 must clamp to 0');
        onChangedListener({ defaultPadding: { newValue: undefined } }, 'sync');
        assert.strictEqual(state.currentPadding, 0, 'Deleted defaultPadding (undefined) must be ignored');
        onChangedListener({ defaultPadding: { newValue: Number.NaN } }, 'sync');
        assert.strictEqual(state.currentPadding, 0, 'NaN defaultPadding must be ignored');

        // Reset to 24px via onChanged, then test zoom > 1.0 lock & fullscreen lock
        onChangedListener({ defaultPadding: { newValue: 24 } }, 'sync');
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');
        state.zoom.scale = 2.0;
        onChangedListener({ defaultPadding: { newValue: 40 } }, 'sync');
        assert.strictEqual(state.currentPadding, 40);
        assert.strictEqual(sliderValNode.textContent, '40px');
        assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Zoomed image must keep base maxHeight during onChanged padding sync');
        state.zoom.scale = 1.0;

        // Self-echo / active slider drag protection
        sliderNode.dispatchEvent('mousedown');
        sliderNode.dispatchEvent('input', { target: { value: '72' } });
        onChangedListener({ defaultPadding: { newValue: 24 } }, 'sync');
        assert.strictEqual(state.currentPadding, 72, 'Active slider drag/pending save must ignore stale onChanged echo');
        assert.strictEqual(sliderValNode.textContent, '72px');
        sliderNode.dispatchEvent('mouseup');
        timers.clearAll();
        controller.closeViewer();

        // 29.3 Inactive viewer onChanged updates state & cached slider without error
        onChangedListener({ defaultPadding: { newValue: 30 } }, 'sync');
        assert.strictEqual(state.currentPadding, 30);
        assert.strictEqual(Number(sliderNode.value), 30);
        assert.strictEqual(sliderValNode.textContent, '30px');

        // 29.4 Delayed get after closeViewer must NOT trigger fullscreen on closed viewer
        state.autoFullscreen = false;
        controller.initImmersionSettings();
        controller.openViewer();
        controller.closeViewer();
        const req2 = pendingGetCallbacks.shift();
        req2.cb({ ...req2.defaults, defaultPadding: 50, autoFullscreen: true });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, false, 'Delayed get after closeViewer must NOT enter fullscreen');
        assert.strictEqual(mockDocument.fullscreenElement, null);
        assert.strictEqual(state.currentPadding, 50);

        // 29.5 Local slider edit & manual F toggle before delayed get resolves must NOT be overwritten
        state.autoFullscreen = false;
        controller.initImmersionSettings();
        controller.openViewer();
        sliderNode.dispatchEvent('input', { target: { value: '80' } });
        controller.handleKeyDown({ key: 'f', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);

        const req3 = pendingGetCallbacks.shift();
        req3.cb({ ...req3.defaults, defaultPadding: 10, autoFullscreen: false });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.currentPadding, 80, 'Delayed get must NOT overwrite local slider edit 80');
        assert.strictEqual(state.isFullscreenMode, true, 'Delayed autoFullscreen=false must NOT cancel manual F fullscreen');
        timers.clearAll();
        controller.closeViewer();

        // 29.6 Out-of-order: onChanged arrives BEFORE delayed get, and onChanged autoFullscreen=true does NOT force-enter open viewer
        state.autoFullscreen = false;
        state.autoHideUi = true;
        controller.initImmersionSettings();
        controller.openViewer();
        onChangedListener({
          defaultPadding: { newValue: 56 },
          autoHideUi: { newValue: false },
          autoFullscreen: { newValue: true },
        }, 'sync');
        assert.strictEqual(state.currentPadding, 56);
        assert.strictEqual(state.autoHideUi, false);
        assert.strictEqual(state.autoFullscreen, true);
        assert.strictEqual(state.isFullscreenMode, false, 'onChanged autoFullscreen=true on already-open viewer applies from next open');

        const req4 = pendingGetCallbacks.shift();
        req4.cb({ ...req4.defaults, defaultPadding: 20, autoHideUi: true, autoFullscreen: false });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.currentPadding, 56, 'Stale delayed get must NOT overwrite earlier onChanged padding');
        assert.strictEqual(state.autoHideUi, false, 'Stale delayed get must NOT overwrite earlier onChanged autoHideUi');
        assert.strictEqual(state.autoFullscreen, true, 'Stale delayed get must NOT overwrite earlier onChanged autoFullscreen');
        assert.strictEqual(state.isFullscreenMode, false);
        controller.closeViewer();

        // 29.7 Delayed autoHideUi=true after 2500ms idle hide must NOT unexpectedly wake hidden UI
        state.autoFullscreen = false;
        state.autoHideUi = true;
        controller.initImmersionSettings();
        controller.openViewer();
        timers.runNext();
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        const req5 = pendingGetCallbacks.shift();
        req5.cb({ ...req5.defaults, defaultPadding: 56, autoHideUi: true, autoFullscreen: false });
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Delayed autoHideUi=true must NOT wake already-idle UI');
        controller.closeViewer();

        // 29.8 Sequential change(60) -> change(80) async superseded self-echo onChanged(60) must NOT roll back 80
        controller.openViewer();
        sliderNode.dispatchEvent('change', { target: { value: '60' } });
        sliderNode.dispatchEvent('change', { target: { value: '80' } });
        assert.strictEqual(state.currentPadding, 80);
        onChangedListener({ defaultPadding: { newValue: 60 } }, 'sync');
        assert.strictEqual(state.currentPadding, 80, 'Superseded async echo 60 must NOT roll back 80');
        assert.strictEqual(sliderValNode.textContent, '80px');
        controller.closeViewer();

        // 29.9 GM_getValue NaN / out-of-range safety
        const savedChrome = global.chrome;
        global.chrome = undefined;
        state.currentPadding = 24;
        global.GM_getValue = (key, def) => (key === 'defaultPadding' ? Number.NaN : def);
        controller.initImmersionSettings();
        assert.strictEqual(state.currentPadding, 24, 'GM_getValue NaN must not corrupt state.currentPadding');
        global.GM_getValue = (key, def) => (key === 'defaultPadding' ? 140 : def);
        controller.initImmersionSettings();
        assert.strictEqual(state.currentPadding, 100, 'GM_getValue > 100 must clamp to 100');
        global.chrome = savedChrome;
      });
    });
  });
  console.log('✅ Test 29: DEFECT-03 defaultPadding live sync, guards & async storage race defense verified');

  // 30. Verify fullscreen transition mousemove suppression, stationary synthetic mousemove defense, and autoFullscreen no-flash open
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      fullscreenBtnNode,
      mockDocument,
    }) => {
      const origDateNow = Date.now;
      let fakeNow = 100000;
      Date.now = () => fakeNow;

      await withMockPostImages(mockDocument, [{
        id: 'fs-guard-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=999',
        alt: 'fs-guard',
      }], async () => {
        try {
          mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;
        controller.initViewerBase();
        controller.createOverlay();
        overlayNode.classList.add('active');

        // 30.1 Enter fullscreen via button click -> mousemove during transition (resize/animation) must NOT wake UI
        fullscreenBtnNode.dispatchEvent('click');
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);

        // Browser fires resize/transition mousemove at t=+300ms and t=+800ms
        fakeNow += 300;
        overlayNode.dispatchEvent('mousemove', { screenX: 800, screenY: 120, clientX: 800, clientY: 120, movementX: 2, movementY: 1 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Transition mousemove (+300ms) must NOT wake UI');
        assert.strictEqual(timers.count, 0, 'Suppressed transition mousemove must NOT start idle timer');

        fakeNow += 500; // +800ms total
        overlayNode.dispatchEvent('mousemove', { screenX: 800, screenY: 120, clientX: 790, clientY: 80, movementX: 0, movementY: 0 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Transition mousemove (+800ms) must NOT wake UI');
        assert.strictEqual(timers.count, 0);

        // 30.2 After guard expires (+1200ms), stationary synthetic mousemove (same screenX/Y, movement 0) must NOT wake UI
        fakeNow += 400; // +1200ms total
        overlayNode.dispatchEvent('mousemove', { screenX: 800, screenY: 120, clientX: 790, clientY: 80, movementX: 0, movementY: 0 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Stationary synthetic mousemove after guard must NOT wake UI');
        assert.strictEqual(timers.count, 0);

        // 30.3 Actual pointer movement after guard DOES wake UI and schedules 2500ms idle timer
        overlayNode.dispatchEvent('mousemove', { screenX: 840, screenY: 150, clientX: 830, clientY: 110, movementX: 40, movementY: 30 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Real pointer movement after transition must wake UI');
        assert.strictEqual(state.isUiHidden, false);
        assert.strictEqual(timers.count, 1, 'Waking UI in fullscreen must start idle timer');

        // 30.4 Manual H during transition guard still works immediately
        controller.closeViewer();
        state.autoFullscreen = true;
        controller.openViewer();
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'autoFullscreen openViewer must hide UI immediately without initial flash');
        assert.strictEqual(timers.count, 0, 'autoFullscreen openViewer must not start idle timer before fullscreen');
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);

        fakeNow += 100;
        overlayNode.dispatchEvent('mousemove', { screenX: 500, screenY: 400, movementX: 5, movementY: 5 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'autoFullscreen transition mousemove must stay suppressed');

        controller.handleKeyDown({ key: 'h', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Manual H must still wake UI immediately even during transition guard');
        assert.strictEqual(timers.count, 1);
        } finally {
          Date.now = origDateNow;
        }
      });
    });
  });
  console.log('✅ Test 30: Fullscreen transition mousemove guard, stationary event defense & autoFullscreen no-flash verified');

  // 31. REFACTOR-04: popup.js finite integer clamping (0~100), popup.html v1.1.0 parity & controller modular line caps
  assert.strictEqual(popup.normalizePaddingValue(-10), 0, 'popup.normalizePaddingValue must clamp -10 to 0');
  assert.strictEqual(popup.normalizePaddingValue(999), 100, 'popup.normalizePaddingValue must clamp 999 to 100');
  assert.strictEqual(popup.normalizePaddingValue(12.7), 13, 'popup.normalizePaddingValue must round 12.7 to 13');
  assert.strictEqual(popup.normalizePaddingValue('-10'), 0, 'popup.normalizePaddingValue must clamp "-10" to 0');
  assert.strictEqual(popup.normalizePaddingValue('999'), 100, 'popup.normalizePaddingValue must clamp "999" to 100');
  assert.strictEqual(popup.normalizePaddingValue('12.7'), 13, 'popup.normalizePaddingValue must round "12.7" to 13');
  for (const invalidVal of [Infinity, -Infinity, Number.NaN, null, undefined, true, false, '']) {
    assert.strictEqual(
      popup.normalizePaddingValue(invalidVal),
      null,
      `popup.normalizePaddingValue must reject ${String(invalidVal)}`
    );
  }

  const clampStorage = createMockStorage({ defaultPadding: 24 });
  popup.savePadding(clampStorage, -10);
  assert.strictEqual(clampStorage.store.defaultPadding, 0, 'savePadding must clamp -10 to 0');
  popup.savePadding(clampStorage, 999);
  assert.strictEqual(clampStorage.store.defaultPadding, 100, 'savePadding must clamp 999 to 100');
  popup.savePadding(clampStorage, 12.7);
  assert.strictEqual(clampStorage.store.defaultPadding, 13, 'savePadding must round 12.7 to 13');
  popup.savePadding(clampStorage, Infinity);
  popup.savePadding(clampStorage, Number.NaN);
  assert.strictEqual(clampStorage.store.defaultPadding, 13, 'savePadding must reject Infinity and NaN');

  const clampSlider = createMockElement('padding-slider', { value: '24' });
  const clampValDisplay = createMockElement('padding-val', { textContent: '24px' });
  popup.handleStorageChange({ defaultPadding: { newValue: -10 } }, 'sync', { slider: clampSlider, valDisplay: clampValDisplay });
  assert.strictEqual(clampSlider.value, 0);
  assert.strictEqual(clampValDisplay.textContent, '0px');
  popup.handleStorageChange({ defaultPadding: { newValue: 999 } }, 'sync', { slider: clampSlider, valDisplay: clampValDisplay });
  assert.strictEqual(clampSlider.value, 100);
  assert.strictEqual(clampValDisplay.textContent, '100px');
  popup.handleStorageChange({ defaultPadding: { newValue: 12.7 } }, 'sync', { slider: clampSlider, valDisplay: clampValDisplay });
  assert.strictEqual(clampSlider.value, 13);
  assert.strictEqual(clampValDisplay.textContent, '13px');
  popup.handleStorageChange({ defaultPadding: { newValue: Infinity } }, 'sync', { slider: clampSlider, valDisplay: clampValDisplay });
  popup.handleStorageChange({ defaultPadding: { newValue: Number.NaN } }, 'sync', { slider: clampSlider, valDisplay: clampValDisplay });
  assert.strictEqual(clampSlider.value, 13, 'handleStorageChange must ignore Infinity and NaN');
  assert.strictEqual(clampValDisplay.textContent, '13px');

  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  const userscriptBanner = fs.readFileSync(path.join(__dirname, '../disagall_viewer.user.js'), 'utf8');
  assert.strictEqual(pkg.version, manifest.version, 'package.json version must match manifest.json');
  assert(popupHtml.includes(`Disagall Viewer v${manifest.version}`), `popup.html footer must match manifest.json v${manifest.version}`);
  assert(
    new RegExp(`^// @version\\s+${manifest.version.replace(/\./g, '\\.')}$`, 'm').test(userscriptBanner),
    `disagall_viewer.user.js @version must match manifest.json ${manifest.version}`
  );

  for (const relPath of [
    '../src/controller/immersion_controller.js',
    '../src/controller/storage_sync.js',
    '../src/controller/fullscreen_controller.js',
  ]) {
    const lineCount = fs.readFileSync(path.join(__dirname, relPath), 'utf8').trimEnd().split('\n').length;
    assert(lineCount <= 300, `${relPath} must stay <= 300 lines (actual: ${lineCount})`);
  }
  console.log(`✅ Test 31: REFACTOR-04 popup finite clamping, popup.html v${manifest.version} & controller line caps verified`);

  // 32. ADR-08: Fullscreen temporary 0px override display & live slider unlock with storage persistence
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      stageNode,
      mainImgNode,
      sliderNode,
      sliderValNode,
      mockDocument,
      setRejectFullscreen,
    }) => {
      const savedSyncWrites = [];
      global.chrome = {
        storage: {
          sync: {
            get(_defaults, cb) {
              cb({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
            },
            set(payload) {
              savedSyncWrites.push(payload);
            },
          },
          onChanged: { addListener() {} },
        },
      };

      controller.initViewerBase();
      controller.createOverlay();
      overlayNode.classList.add('active');
      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;
      state.currentPadding = 24;
      controller.applyPaddingSetting(24);
      assert.strictEqual(mainImgNode.style.maxHeight, '662px');

      // 32.1 Enter fullscreen -> temp 0px active, slider UI shows 0 / '0px'
      controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(state.isFullscreenPaddingZero, true);
      assert.strictEqual(Number(sliderNode.value), 0);
      assert.strictEqual(sliderValNode.textContent, '0px');
      assert.strictEqual(mainImgNode.style.maxHeight, '800px');

      // Wake UI inside fullscreen -> header visible, still 0px effective padding (800-52-38 = 710px)
      controller.showUi();
      assert.strictEqual(stageNode.style.paddingTop, '52px');
      assert.strictEqual(stageNode.style.paddingBottom, '38px');
      assert.strictEqual(mainImgNode.style.maxHeight, '710px');
      assert.strictEqual(Number(sliderNode.value), 0);
      assert.strictEqual(sliderValNode.textContent, '0px');

      // 32.2 Drag slider to 50 inside fullscreen -> unlocks temp 0px immediately, refits & persists 50
      sliderNode.dispatchEvent('input', { target: { value: '50' } });
      sliderNode.dispatchEvent('change', { target: { value: '50' } });
      assert.strictEqual(state.isFullscreenPaddingZero, false, 'Slider edit in fullscreen must unlock temp 0px override');
      assert.strictEqual(state.currentPadding, 50);
      assert.strictEqual(Number(sliderNode.value), 50);
      assert.strictEqual(sliderValNode.textContent, '50px');
      assert.strictEqual(mainImgNode.style.maxHeight, '610px', 'Fullscreen slider 50px with UI visible must fit 800-52-38-100=610px');
      assert.strictEqual(savedSyncWrites[savedSyncWrites.length - 1].defaultPadding, 50, 'Fullscreen slider change must persist defaultPadding=50');

      // Idle hide inside fullscreen -> expands chrome while preserving unlocked 50px padding (800-100 = 700px)
      controller.hideUi(false);
      assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
      assert.strictEqual(mainImgNode.style.maxHeight, '700px');

      // 32.3 Exit fullscreen -> preserves newly saved 50px padding & slider UI
      controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenMode, false);
      assert.strictEqual(state.isFullscreenPaddingZero, false);
      assert.strictEqual(state.currentPadding, 50);
      assert.strictEqual(Number(sliderNode.value), 50);
      assert.strictEqual(sliderValNode.textContent, '50px');
      assert.strictEqual(mainImgNode.style.maxHeight, '610px');

      // 32.4 Re-enter fullscreen -> starts fresh at temporary 0px while keeping 50px baseline; untouched exit restores 50px
      controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenPaddingZero, true);
      assert.strictEqual(Number(sliderNode.value), 0);
      assert.strictEqual(sliderValNode.textContent, '0px');
      assert.strictEqual(mainImgNode.style.maxHeight, '800px');
      assert.strictEqual(state.currentPadding, 50);

      controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(state.isFullscreenPaddingZero, false);
      assert.strictEqual(Number(sliderNode.value), 50);
      assert.strictEqual(sliderValNode.textContent, '50px');
      assert.strictEqual(mainImgNode.style.maxHeight, '610px');

      // 32.5 Fallback fullscreen -> slider unlock works, and upgrading to OS fullscreen preserves unlocked padding
      setRejectFullscreen(true);
      controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(mockDocument.fullscreenElement, null);
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(state.isFullscreenPaddingZero, true);
      assert.strictEqual(mainImgNode.style.maxHeight, '800px');

      controller.showUi();
      sliderNode.dispatchEvent('input', { target: { value: '30' } });
      sliderNode.dispatchEvent('change', { target: { value: '30' } });
      assert.strictEqual(state.isFullscreenPaddingZero, false);
      assert.strictEqual(mainImgNode.style.maxHeight, '650px');

      // Upgrade from fallback fullscreen to OS fullscreen must NOT reset unlocked slider override
      setRejectFullscreen(false);
      controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
      await Promise.resolve();
      await Promise.resolve();
      assert.strictEqual(mockDocument.fullscreenElement, overlayNode);
      assert.strictEqual(state.isFullscreenMode, true);
      assert.strictEqual(state.isFullscreenPaddingZero, false, 'Upgrading fallback->OS fullscreen must preserve unlocked slider padding');
      assert.strictEqual(Number(sliderNode.value), 30);
      assert.strictEqual(sliderValNode.textContent, '30px');
      assert.strictEqual(mainImgNode.style.maxHeight, '740px', 'OS fullscreen upgrade with UI hidden must fit 800-60=740px');

      timers.clearAll();
    });
  });
  console.log('✅ Test 32: ADR-08 fullscreen temporary 0px display & live slider unlock persistence verified');

  // 33. DEFECT-04: Safari WebKit non-Promise Fullscreen API, exitFullscreen failure + ESC, and 300ms timeout fallback
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      sliderNode,
      sliderValNode,
      toastNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [{
        id: 'defect04-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=404',
        alt: 'defect04',
      }], async () => {
        controller.initViewerBase();
        controller.createOverlay();
        overlayNode.classList.add('active');
        mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;
        controller.applyPaddingSetting(36);
        assert.strictEqual(mainImgNode.style.maxHeight, '638px');

        const origReqFs = overlayNode.requestFullscreen;
        const origExitFs = mockDocument.exitFullscreen;

        // Case A: Safari webkitExitFullscreen() returns undefined + delayed webkitFullscreenElement=null + webkitfullscreenchange
        delete overlayNode.requestFullscreen;
        delete mockDocument.exitFullscreen;
        mockDocument.fullscreenElement = undefined;
        mockDocument.webkitFullscreenElement = null;
        let webkitReqCalls = 0;
        let webkitExitCalls = 0;
        let webkitReqBehavior = 'async-success';
        overlayNode.webkitRequestFullscreen = () => {
          webkitReqCalls++;
          if (webkitReqBehavior === 'sync-success') {
            mockDocument.webkitFullscreenElement = overlayNode;
          }
          return undefined;
        };
        mockDocument.webkitExitFullscreen = () => {
          webkitExitCalls++;
          return undefined;
        };

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(webkitReqCalls, 1);
        assert.strictEqual(state.isFullscreenMode, false, 'Case A/C: non-Thenable webkitRequestFullscreen must await event before entering');
        mockDocument.webkitFullscreenElement = overlayNode;
        mockDocument.dispatchEvent('webkitfullscreenchange');
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(state.isFullscreenPaddingZero, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
        assert.strictEqual(Number(sliderNode.value), 0);
        assert.strictEqual(mainImgNode.style.maxHeight, '800px');

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(webkitExitCalls, 1);
        // Delayed Safari exit completes
        mockDocument.webkitFullscreenElement = null;
        mockDocument.dispatchEvent('webkitfullscreenchange');
        assert.strictEqual(state.isFullscreenMode, false, 'Case A: delayed webkitfullscreenchange must exit fullscreen mode');
        assert.strictEqual(state.isFullscreenPaddingZero, false, 'Case A: delayed webkitfullscreenchange must restore 0px override');
        assert.strictEqual(Number(sliderNode.value), 36, 'Case A: slider must restore 36px');
        assert.strictEqual(sliderValNode.textContent, '36px');
        assert.strictEqual(mainImgNode.style.maxHeight, '638px', 'Case A: image must refit to 36px');
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false, 'Case A: must remove .disagall-fullscreen');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Case A: must remove .disagall-ui-hidden');

        // Case B: Promise exitFullscreen() reject/throw followed by native ESC (fullscreenElement=null + fullscreenchange)
        overlayNode.requestFullscreen = origReqFs;
        mockDocument.fullscreenElement = null;
        mockDocument.exitFullscreen = () => Promise.reject(new Error('Exit rejected'));

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(mockDocument.fullscreenElement, overlayNode);

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true, 'Case B1: rejected exitFullscreen keeps fullscreen active until OS exits');
        mockDocument.fullscreenElement = null;
        mockDocument.dispatchEvent('fullscreenchange');
        assert.strictEqual(state.isFullscreenMode, false, 'Case B1: native ESC after rejected exitFullscreen must restore state');
        assert.strictEqual(state.isFullscreenPaddingZero, false);
        assert.strictEqual(Number(sliderNode.value), 36);
        assert.strictEqual(mainImgNode.style.maxHeight, '638px');
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);

        // Synchronous throw in exitFullscreen() followed by native ESC
        mockDocument.exitFullscreen = () => { throw new Error('Sync exit error'); };
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        mockDocument.fullscreenElement = null;
        mockDocument.dispatchEvent('fullscreenchange');
        assert.strictEqual(state.isFullscreenMode, false, 'Case B2: native ESC after thrown exitFullscreen must restore state');
        assert.strictEqual(state.isFullscreenPaddingZero, false);
        assert.strictEqual(Number(sliderNode.value), 36);
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);

        // Case C: Safari webkitRequestFullscreen() undefined + delayed webkitfullscreenchange & webkitfullscreenerror fallback/escape
        delete overlayNode.requestFullscreen;
        delete mockDocument.exitFullscreen;
        mockDocument.fullscreenElement = undefined;
        mockDocument.webkitFullscreenElement = null;
        controller.clearIdleTimer();
        timers.clearAll();

        // C1: Delayed webkitfullscreenchange enters cleanly and clears fallback timer
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(timers.count, 1, 'Case C1: 300ms fallback timer should be armed while awaiting webkitfullscreenchange');
        mockDocument.webkitFullscreenElement = overlayNode;
        mockDocument.dispatchEvent('webkitfullscreenchange');
        assert.strictEqual(state.isFullscreenMode, true, 'Case C1: delayed webkitfullscreenchange must enter fullscreen');
        assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case C1: webkitfullscreenchange must clear fallback timer');
        assert.strictEqual(timers.count, 0);
        // Exit cleanly
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        mockDocument.webkitFullscreenElement = null;
        mockDocument.dispatchEvent('webkitfullscreenchange');
        assert.strictEqual(state.isFullscreenMode, false);

        // C2: autoFullscreen openViewer + webkitfullscreenerror -> fallback toast + re-press F escapes fallback
        controller.closeViewer();
        timers.clearAll();
        state.autoFullscreen = true;
        toastNode.textContent = '';
        controller.openViewer();
        assert.strictEqual(timers.count, 1);
        mockDocument.dispatchEvent('webkitfullscreenerror');
        assert.strictEqual(state.isFullscreenMode, true, 'Case C2: webkitfullscreenerror must engage fallback fullscreen');
        assert.strictEqual(state.isFullscreenPaddingZero, true);
        assert(toastNode.textContent.includes('여백 0px·UI 숨김으로 전체 채움'), 'Case C2: autoFullscreen webkitfullscreenerror must show fallback toast');
        assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case C2: webkitfullscreenerror must clear fallback timer');
        assert.strictEqual(timers.getAll().some((t) => t.delay === 300), false, 'Case C2: webkitfullscreenerror must cancel 300ms timer');

        // Press F again while in fallback (wasFallback === true) -> webkitfullscreenerror must exit fallback cleanly
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        mockDocument.dispatchEvent('webkitfullscreenerror');
        assert.strictEqual(state.isFullscreenMode, false, 'Case C2: pressing F in fallback after webkitfullscreenerror must exit fallback');
        assert.strictEqual(state.isFullscreenPaddingZero, false);
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
        state.autoFullscreen = false;

        // Case D: Safari webkitRequestFullscreen() undefined with NO event -> 300ms timeout fallback & closeViewer/resetFullscreenState cleanup
        controller.clearIdleTimer();
        timers.clearAll();
        toastNode.textContent = '';
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(state.isFullscreenMode, false);
        assert.notStrictEqual(state.fullscreenFallbackTimer, null, 'Case D: state.fullscreenFallbackTimer must hold active timer ID');
        const fallbackTimerTask = timers.getAll().find((t) => t.delay === 300);
        assert(fallbackTimerTask, 'Case D: timeout fallback timer must use 300ms delay');

        timers.runNext();
        assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case D: timeout firing must clear state.fullscreenFallbackTimer');
        assert.strictEqual(state.isFullscreenMode, true, 'Case D: 300ms timeout must execute onFailure fallback');
        assert(toastNode.textContent.includes('창 전체 채움 모드로 전환'), 'Case D: timeout fallback must show toggle toast');

        // Re-press F in fallback with no event -> 300ms timeout exits fallback
        timers.clearAll();
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        timers.runNext();
        assert.strictEqual(state.isFullscreenMode, false, 'Case D: 300ms timeout with wasFallback=true must exit fallback');

        // closeViewer() / resetFullscreenState() cleanup before timeout fires
        controller.clearIdleTimer();
        timers.clearAll();
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.notStrictEqual(state.fullscreenFallbackTimer, null);
        controller.closeViewer();
        assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case D: closeViewer() must clear state.fullscreenFallbackTimer');
        assert.strictEqual(timers.count, 0, 'Case D: closeViewer() must cancel pending 300ms timer');
        assert.strictEqual(state.isFullscreenMode, false);

        // Also test resetFullscreenState() directly while overlay is active
        controller.openViewer();
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.notStrictEqual(state.fullscreenFallbackTimer, null);
        controller.resetFullscreenState();
        assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case D: resetFullscreenState() must clear state.fullscreenFallbackTimer');
        assert.strictEqual(timers.getAll().some((t) => t.delay === 300), false, 'Case D: resetFullscreenState() must cancel 300ms fallback timer');
        controller.closeViewer();

        overlayNode.requestFullscreen = origReqFs;
        mockDocument.exitFullscreen = origExitFs;
      });
    });
  });
  console.log('✅ Test 33: DEFECT-04 Safari WebKit non-Promise Fullscreen API, exit failure & 300ms timeout verified');

  // 34. DEFECT-05: popup.js drag-echo protection, slow initial get vs local/onChanged race, pagehide/visibilitychange flush & strict storage.set arity
  await withFakeTimers(async (timers) => {
    const origGlobalChrome = global.chrome;
    const origGlobalWindow = global.window;

    function createPopupDocWithEvents(slider, valDisplay, autoHideToggle, autoFullscreenToggle, initialVisibility = 'visible') {
      const listeners = {};
      return {
        visibilityState: initialVisibility,
        getElementById(id) {
          if (id === 'padding-slider') return slider;
          if (id === 'padding-val') return valDisplay;
          if (id === 'auto-hide-ui-toggle') return autoHideToggle;
          if (id === 'auto-fullscreen-toggle') return autoFullscreenToggle;
          return null;
        },
        addEventListener(event, fn) {
          if (!listeners[event]) listeners[event] = [];
          listeners[event].push(fn);
        },
        dispatchEvent(event, payload = {}) {
          if (listeners[event]) {
            listeners[event].forEach((fn) => fn({ target: this, ...payload }));
          }
        },
      };
    }

    try {
      // Case 1: Stale onChanged echo during slider drag must not overwrite active drag value; change persists latest value
      {
        let registeredOnChanged = null;
        global.chrome = {
          storage: {
            onChanged: {
              addListener(fn) {
                registeredOnChanged = fn;
              },
            },
          },
        };
        const mockWindow = createMockElement('window');
        global.window = mockWindow;

        const slider = createMockElement('padding-slider', { value: '24' });
        const valDisplay = createMockElement('padding-val', { textContent: '24px' });
        const autoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
        const autoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
        const mockDoc = createPopupDocWithEvents(slider, valDisplay, autoHide, autoFullscreen);

        const syncStorage = createMockStorage({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
        const paddingWrites = [];
        const origSet = syncStorage.set;
        syncStorage.set = (items, cb) => {
          if (Object.prototype.hasOwnProperty.call(items, 'defaultPadding')) {
            paddingWrites.push(items.defaultPadding);
          }
          origSet(items, cb);
        };

        popup.initPopup(mockDoc, syncStorage);
        assert.strictEqual(typeof registeredOnChanged, 'function');

        slider.dispatchEvent('pointerdown');
        slider.value = '40';
        slider.dispatchEvent('input', { target: { value: '40' } });
        assert.strictEqual(timers.count, 1);
        timers.runNext();
        assert.deepStrictEqual(paddingWrites, [40]);

        // Continue dragging to 80 while stale 40 onChanged echo arrives
        slider.value = '80';
        slider.dispatchEvent('input', { target: { value: '80' } });
        registeredOnChanged({ defaultPadding: { oldValue: 24, newValue: 40 } }, 'sync');
        assert.strictEqual(String(slider.value), '80', 'Case 1: stale onChanged echo during drag must not overwrite slider.value');
        assert.strictEqual(valDisplay.textContent, '80px', 'Case 1: stale onChanged echo during drag must not overwrite valDisplay');

        slider.dispatchEvent('pointerup');
        slider.dispatchEvent('change', { target: { value: '80' } });
        assert.strictEqual(syncStorage.store.defaultPadding, 80, 'Case 1: change after drag must persist latest value 80');
        assert.deepStrictEqual(paddingWrites, [40, 80]);

        // Verify drag release via window blur/touchcancel allows subsequent external onChanged
        slider.dispatchEvent('touchstart');
        registeredOnChanged({ defaultPadding: { oldValue: 80, newValue: 30 } }, 'sync');
        assert.strictEqual(String(slider.value), '80', 'Case 1: touchstart drag must block external onChanged');
        mockWindow.dispatchEvent('blur');
        registeredOnChanged({ defaultPadding: { oldValue: 80, newValue: 55 } }, 'sync');
        assert.strictEqual(slider.value, 55, 'Case 1: window blur must release drag state so subsequent onChanged applies');
        assert.strictEqual(valDisplay.textContent, '55px');
      }

      // Case 2: Slow initial storage.sync.get must not overwrite prior user edits or prior onChanged updates
      {
        timers.clearAll();
        let registeredOnChanged = null;
        global.chrome = {
          storage: {
            onChanged: {
              addListener(fn) {
                registeredOnChanged = fn;
              },
            },
          },
        };
        global.window = createMockElement('window');

        const slider = createMockElement('padding-slider', { value: '24' });
        const valDisplay = createMockElement('padding-val', { textContent: '24px' });
        const autoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
        const autoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
        const mockDoc = createPopupDocWithEvents(slider, valDisplay, autoHide, autoFullscreen);

        let pendingGetCb = null;
        const slowStorage = {
          store: { defaultPadding: 24, autoHideUi: true, autoFullscreen: false },
          get(_defaults, cb) {
            pendingGetCb = cb;
          },
          set(items) {
            Object.assign(this.store, items);
          },
        };

        popup.initPopup(mockDoc, slowStorage);
        assert.strictEqual(typeof pendingGetCb, 'function');

        // User interacts before slow storage.get resolves
        autoHide.checked = false;
        autoHide.dispatchEvent('change');
        autoFullscreen.checked = true;
        autoFullscreen.dispatchEvent('change');
        slider.dispatchEvent('mousedown');
        slider.value = '64';
        slider.dispatchEvent('input', { target: { value: '64' } });
        slider.dispatchEvent('mouseup');
        slider.dispatchEvent('change', { target: { value: '64' } });

        // Slow initial get returns stale values
        pendingGetCb({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
        assert.strictEqual(autoHide.checked, false, 'Case 2a: slow initial get must not overwrite user autoHideUi toggle');
        assert.strictEqual(autoFullscreen.checked, true, 'Case 2a: slow initial get must not overwrite user autoFullscreen toggle');
        assert.strictEqual(Number(slider.value), 64, 'Case 2a: slow initial get must not overwrite user slider value');
        assert.strictEqual(valDisplay.textContent, '64px', 'Case 2a: slow initial get must not overwrite user slider display');

        // Case 2b: onChanged arrives before slow initial get resolves
        const slider2 = createMockElement('padding-slider', { value: '24' });
        const valDisplay2 = createMockElement('padding-val', { textContent: '24px' });
        const autoHide2 = createMockElement('auto-hide-ui-toggle', { checked: true });
        const autoFullscreen2 = createMockElement('auto-fullscreen-toggle', { checked: false });
        const mockDoc2 = createPopupDocWithEvents(slider2, valDisplay2, autoHide2, autoFullscreen2);
        let pendingGetCb2 = null;
        const slowStorage2 = {
          get(_defaults, cb) {
            pendingGetCb2 = cb;
          },
          set() {},
        };

        popup.initPopup(mockDoc2, slowStorage2);
        registeredOnChanged(
          {
            defaultPadding: { oldValue: 24, newValue: 50 },
            autoHideUi: { oldValue: true, newValue: false },
            autoFullscreen: { oldValue: false, newValue: true },
          },
          'sync'
        );
        pendingGetCb2({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
        assert.strictEqual(Number(slider2.value), 50, 'Case 2b: slow initial get must not overwrite prior onChanged padding');
        assert.strictEqual(valDisplay2.textContent, '50px');
        assert.strictEqual(autoHide2.checked, false, 'Case 2b: slow initial get must not overwrite prior onChanged autoHideUi');
        assert.strictEqual(autoFullscreen2.checked, true, 'Case 2b: slow initial get must not overwrite prior onChanged autoFullscreen');
      }

      // Case 3: pagehide / visibilitychange('hidden') flushes pending debounced padding once without duplicates
      {
        timers.clearAll();
        global.chrome = { storage: { onChanged: { addListener() {} } } };
        const mockWindow = createMockElement('window');
        global.window = mockWindow;

        const slider = createMockElement('padding-slider', { value: '24' });
        const valDisplay = createMockElement('padding-val', { textContent: '24px' });
        const autoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
        const autoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
        const mockDoc = createPopupDocWithEvents(slider, valDisplay, autoHide, autoFullscreen, 'visible');

        const syncStorage = createMockStorage({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
        const paddingWrites = [];
        const origSet = syncStorage.set;
        syncStorage.set = (items, cb) => {
          if (Object.prototype.hasOwnProperty.call(items, 'defaultPadding')) {
            paddingWrites.push(items.defaultPadding);
          }
          origSet(items, cb);
        };

        popup.initPopup(mockDoc, syncStorage);

        // 3a: pagehide flushes immediately, followed by visibilitychange('hidden') without duplicate write
        slider.value = '72';
        slider.dispatchEvent('input', { target: { value: '72' } });
        assert.strictEqual(timers.count, 1);
        mockWindow.dispatchEvent('pagehide');
        assert.strictEqual(timers.count, 0, 'Case 3a: pagehide must cancel pending debounce timer');
        assert.strictEqual(syncStorage.store.defaultPadding, 72, 'Case 3a: pagehide must flush unsaved padding');
        assert.deepStrictEqual(paddingWrites, [72]);
        mockDoc.visibilityState = 'hidden';
        mockDoc.dispatchEvent('visibilitychange');
        assert.deepStrictEqual(paddingWrites, [72], 'Case 3a: subsequent visibilitychange(hidden) must not duplicate save');

        // 3b: visibilitychange('visible') does not flush; visibilitychange('hidden') flushes once; subsequent pagehide does not duplicate
        mockDoc.visibilityState = 'visible';
        slider.value = '88';
        slider.dispatchEvent('input', { target: { value: '88' } });
        assert.strictEqual(timers.count, 1);
        mockDoc.dispatchEvent('visibilitychange');
        assert.strictEqual(timers.count, 1, 'Case 3b: visibilitychange(visible) must not flush');
        assert.deepStrictEqual(paddingWrites, [72]);

        mockDoc.visibilityState = 'hidden';
        mockDoc.dispatchEvent('visibilitychange');
        assert.strictEqual(timers.count, 0, 'Case 3b: visibilitychange(hidden) must cancel pending debounce timer');
        assert.strictEqual(syncStorage.store.defaultPadding, 88, 'Case 3b: visibilitychange(hidden) must flush unsaved padding');
        assert.deepStrictEqual(paddingWrites, [72, 88]);
        mockWindow.dispatchEvent('pagehide');
        assert.deepStrictEqual(paddingWrites, [72, 88], 'Case 3b: subsequent pagehide must not duplicate save');
      }

      // Case 4: Strict storage.set arity check (must pass 1 argument when callback is omitted)
      {
        const setCalls = [];
        const strictStorage = {
          set(items, callback) {
            if (arguments.length > 1 && typeof callback !== 'function') {
              throw new TypeError('Invocation of form storage.set(object, undefined) does not match optional function callback');
            }
            setCalls.push({ argc: arguments.length, items });
            if (typeof callback === 'function') callback();
          },
        };

        assert.doesNotThrow(() => {
          popup.saveAutoHideUi(strictStorage, false);
          popup.saveAutoFullscreen(strictStorage, true);
          popup.savePadding(strictStorage, 36);
        }, 'Case 4: storage.set must be called with 1 argument when callback is omitted');

        assert.deepStrictEqual(
          setCalls.map((c) => c.argc),
          [1, 1, 1],
          'Case 4: omitted callback must invoke storage.set with arguments.length === 1'
        );

        let cbCount = 0;
        popup.saveAutoHideUi(strictStorage, true, () => { cbCount += 1; });
        popup.saveAutoFullscreen(strictStorage, false, () => { cbCount += 1; });
        popup.savePadding(strictStorage, 42, () => { cbCount += 1; });
        assert.strictEqual(cbCount, 3, 'Case 4: provided function callback must still be passed and invoked');
        assert.deepStrictEqual(setCalls.slice(3).map((c) => c.argc), [2, 2, 2]);
      }
    } finally {
      global.chrome = origGlobalChrome;
      global.window = origGlobalWindow;
    }
  });
  console.log('✅ Test 34: DEFECT-05 popup drag-echo, slow initial get, pagehide/visibilitychange flush & strict storage.set arity verified');

  // 35. DEFECT-06: Orphan self-echo suppression, closeViewer() echo queue preservation, and touchcancel/window release guards
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      sliderNode,
      sliderValNode,
      mockDocument,
      mockWindow,
    }) => {
      const immersionCtrl = await import('../src/controller/immersion_controller.js');
      const runDebounceTask = () => {
        const task = timers.getAll().find((t) => t.delay === CONFIG.PADDING_SAVE_DEBOUNCE_MS);
        assert(task, 'Expected a pending 250ms padding debounce timer');
        clearTimeout(task.id);
        task.cb();
      };

      await withMockPostImages(mockDocument, [{
        id: 'defect06-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=606',
        alt: 'defect06',
      }], async () => {
        let onChangedListener = null;
        const syncWrites = [];
        global.chrome = {
          storage: {
            sync: {
              get(defaults, cb) {
                cb({ ...defaults, defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
              },
              set(payload) {
                syncWrites.push(payload);
              },
            },
            onChanged: {
              addListener(fn) {
                onChangedListener = fn;
              },
            },
          },
        };

        // Case 1a: Debounce(30) echo arrives during slider drag, then change(30) re-writes same value (no 2nd Chrome onChanged),
        // then popup switches 80 -> 30 -> orphan {seq, value:30} must NOT drop popup's 30
        controller.initImmersionSettings();
        controller.openViewer();
        assert.strictEqual(typeof onChangedListener, 'function');

        sliderNode.dispatchEvent('mousedown');
        sliderNode.value = '30';
        sliderNode.dispatchEvent('input', { target: { value: '30' } });
        runDebounceTask();
        assert.strictEqual(syncWrites[syncWrites.length - 1].defaultPadding, 30);

        // Self-echo for debounce(30) arrives while still dragging
        onChangedListener({ defaultPadding: { oldValue: 24, newValue: 30 } }, 'sync');

        // Release at 30 -> change(30) fires; real Chrome does NOT emit a second onChanged for unchanged 30
        sliderNode.dispatchEvent('change', { target: { value: '30' } });
        sliderNode.dispatchEvent('mouseup');
        assert.strictEqual(state.currentPadding, 30);

        // Popup changes to 80, then back to 30
        onChangedListener({ defaultPadding: { oldValue: 30, newValue: 80 } }, 'sync');
        assert.strictEqual(state.currentPadding, 80, 'Case 1a: popup 80 must apply');
        onChangedListener({ defaultPadding: { oldValue: 80, newValue: 30 } }, 'sync');
        assert.strictEqual(state.currentPadding, 30, 'Case 1a: popup 80 -> 30 must NOT be dropped by orphan self-echo');
        assert.strictEqual(sliderValNode.textContent, '30px');

        // Case 1b: Debounce(42) -> change(42) BEFORE onChanged(42) arrives -> single onChanged(42) -> change(80) -> onChanged(80) -> popup 80 -> 42
        sliderNode.dispatchEvent('mousedown');
        sliderNode.value = '42';
        sliderNode.dispatchEvent('input', { target: { value: '42' } });
        runDebounceTask();
        sliderNode.dispatchEvent('change', { target: { value: '42' } });
        sliderNode.dispatchEvent('mouseup');
        onChangedListener({ defaultPadding: { oldValue: 30, newValue: 42 } }, 'sync');
        sliderNode.value = '80';
        sliderNode.dispatchEvent('change', { target: { value: '80' } });
        onChangedListener({ defaultPadding: { oldValue: 42, newValue: 80 } }, 'sync');
        onChangedListener({ defaultPadding: { oldValue: 80, newValue: 42 } }, 'sync');
        assert.strictEqual(state.currentPadding, 42, 'Case 1b: popup 80 -> 42 must NOT be dropped after duplicate change(42)');
        controller.closeViewer();
        timers.clearAll();

        // Case 2: closeViewer() (flushPaddingSave -> resetStorageSyncGuards) must preserve pendingSelfPaddingWrites for delayed echo defense
        controller.initImmersionSettings();
        controller.openViewer();
        sliderNode.value = '60';
        sliderNode.dispatchEvent('change', { target: { value: '60' } });
        sliderNode.value = '80';
        sliderNode.dispatchEvent('input', { target: { value: '80' } });
        controller.closeViewer();
        assert.strictEqual(state.currentPadding, 80, 'Case 2: closeViewer() must flush pending 80');

        // Delayed superseded echo for 60 arrives after closeViewer()
        onChangedListener({ defaultPadding: { oldValue: 24, newValue: 60 } }, 'sync');
        assert.strictEqual(state.currentPadding, 80, 'Case 2: delayed self-echo 60 after closeViewer() must NOT roll back 80');
        onChangedListener({ defaultPadding: { oldValue: 60, newValue: 80 } }, 'sync');
        assert.strictEqual(state.currentPadding, 80);
        onChangedListener({ defaultPadding: { oldValue: 80, newValue: 35 } }, 'sync');
        assert.strictEqual(state.currentPadding, 35, 'Case 2: subsequent external change 35 after echo consumption must apply');
        timers.clearAll();

        // Case 3: touchcancel on slider & window touchend/touchcancel/blur release isSliderInteracting + no duplicate window listeners
        controller.initImmersionSettings();
        controller.openViewer();
        assert.strictEqual(state.currentPadding, 24);
        assert.strictEqual(state.autoHideUi, true);

        const releaseEvents = [
          { label: 'slider touchcancel', fire: () => sliderNode.dispatchEvent('touchcancel'), expectedPadding: 40 },
          { label: 'window touchend', fire: () => mockWindow.dispatchEvent('touchend'), expectedPadding: 44 },
          { label: 'window touchcancel', fire: () => mockWindow.dispatchEvent('touchcancel'), expectedPadding: 48 },
          { label: 'window blur', fire: () => mockWindow.dispatchEvent('blur'), expectedPadding: 52 },
        ];

        for (const step of releaseEvents) {
          overlayNode.dispatchEvent('mousemove', { screenX: 100, screenY: 100, movementX: 5, movementY: 5 });
          assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);

          sliderNode.dispatchEvent('touchstart');
          // While interacting, idle hide is deferred and onChanged is blocked
          const idleWhileDragging = timers.getAll().find((t) => t.delay === CONFIG.UI_IDLE_TIMEOUT);
          assert(idleWhileDragging);
          clearTimeout(idleWhileDragging.id);
          idleWhileDragging.cb();
          assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, `${step.label}: idle hide must defer during touchstart`);

          const beforePad = state.currentPadding;
          onChangedListener({ defaultPadding: { oldValue: beforePad, newValue: step.expectedPadding } }, 'sync');
          assert.strictEqual(state.currentPadding, beforePad, `${step.label}: onChanged must defer during touchstart`);

          // Release via touchcancel / window touchend / window touchcancel / window blur
          step.fire();
          const idleAfterRelease = timers.getAll().find((t) => t.delay === CONFIG.UI_IDLE_TIMEOUT);
          assert(idleAfterRelease, `${step.label}: releasing must reschedule idle timer`);
          clearTimeout(idleAfterRelease.id);
          idleAfterRelease.cb();
          assert.strictEqual(
            overlayNode.classList.contains('disagall-idle'),
            true,
            `${step.label}: idle auto-hide must resume after release`
          );

          onChangedListener({ defaultPadding: { oldValue: beforePad, newValue: step.expectedPadding } }, 'sync');
          assert.strictEqual(
            state.currentPadding,
            step.expectedPadding,
            `${step.label}: external onChanged must resume after release`
          );
          timers.clearAll();
        }

        // Repeated bindImmersionEvents must not accumulate duplicate window listeners
        let winAddCount = 0;
        const origWinAdd = mockWindow.addEventListener;
        mockWindow.addEventListener = (ev, fn) => {
          winAddCount += 1;
          origWinAdd(ev, fn);
        };
        immersionCtrl.bindImmersionEvents(overlayNode, sliderNode);
        immersionCtrl.bindImmersionEvents(overlayNode, sliderNode);
        mockWindow.addEventListener = origWinAdd;
        assert.strictEqual(winAddCount, 0, 'Case 3: repeated bindImmersionEvents must not add duplicate window listeners');
      });
    });
  });
  console.log('✅ Test 35: DEFECT-06 orphan self-echo suppression, closeViewer() echo preservation & touchcancel/window release verified');

  // 36. REFACTOR-05: ADR-08 fullscreen external onChanged({ defaultPadding }) for isLockedZero === true and false branches
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      sliderNode,
      sliderValNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [{
        id: 'refactor05-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=707',
        alt: 'refactor05',
      }], async () => {
        mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;
        let onChangedListener = null;
        global.chrome = {
          storage: {
            sync: {
              get(defaults, cb) {
                cb({ ...defaults, defaultPadding: 24, autoHideUi: true, autoFullscreen: false });
              },
              set() {},
            },
            onChanged: {
              addListener(fn) {
                onChangedListener = fn;
              },
            },
          },
        };

        controller.initImmersionSettings();
        controller.openViewer();
        assert.strictEqual(typeof onChangedListener, 'function');
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');

        // Branch A (isLockedZero === true): Enter fullscreen without touching slider -> external onChanged(48)
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(state.isFullscreenPaddingZero, true);
        assert.strictEqual(Number(sliderNode.value), 0);
        assert.strictEqual(sliderValNode.textContent, '0px');
        assert.strictEqual(mainImgNode.style.maxHeight, '800px');

        onChangedListener({ defaultPadding: { oldValue: 24, newValue: 48 } }, 'sync');
        assert.strictEqual(state.currentPadding, 48, 'Branch A: external onChanged must update state.currentPadding to 48');
        assert.strictEqual(state.isFullscreenPaddingZero, true, 'Branch A: external onChanged must keep isFullscreenPaddingZero=true');
        assert.strictEqual(Number(sliderNode.value), 0, 'Branch A: slider UI must remain locked at 0 while isLockedZero=true');
        assert.strictEqual(sliderValNode.textContent, '0px', 'Branch A: slider label must remain locked at "0px"');
        assert.strictEqual(mainImgNode.style.maxHeight, '800px', 'Branch A: temporary 0px fitting must NOT be overwritten');

        // Even waking UI inside locked fullscreen must keep 0px fitting (710px), not 48px
        controller.showUi();
        assert.strictEqual(mainImgNode.style.maxHeight, '710px', 'Branch A: waking UI still uses temporary 0px fitting');
        assert.strictEqual(sliderValNode.textContent, '0px');

        // Exit fullscreen -> restores delayed 48px padding (800 - 52 - 38 - 96 = 614px) and slider UI
        controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, false);
        assert.strictEqual(state.isFullscreenPaddingZero, false);
        assert.strictEqual(Number(sliderNode.value), 48, 'Branch A: exiting fullscreen must restore slider to 48');
        assert.strictEqual(sliderValNode.textContent, '48px', 'Branch A: exiting fullscreen must restore label to "48px"');
        assert.strictEqual(mainImgNode.style.maxHeight, '614px', 'Branch A: exiting fullscreen must refit image with 48px');

        // Branch B (isLockedZero === false): Unlock override via slider drag in fullscreen -> external onChanged(52)
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(state.isFullscreenPaddingZero, true);

        controller.showUi();
        sliderNode.dispatchEvent('mousedown');
        sliderNode.value = '30';
        sliderNode.dispatchEvent('input', { target: { value: '30' } });
        sliderNode.dispatchEvent('change', { target: { value: '30' } });
        sliderNode.dispatchEvent('mouseup');
        assert.strictEqual(state.isFullscreenPaddingZero, false, 'Branch B: slider edit in fullscreen unlocks override');
        assert.strictEqual(state.currentPadding, 30);
        assert.strictEqual(mainImgNode.style.maxHeight, '650px', 'Branch B: UI-visible 30px fits 800-52-38-60=650px');

        // External onChanged(52) arrives while unzoomed & unlocked in fullscreen -> updates UI & refits immediately
        onChangedListener({ defaultPadding: { oldValue: 30, newValue: 52 } }, 'sync');
        assert.strictEqual(state.currentPadding, 52, 'Branch B: external onChanged must update state.currentPadding to 52');
        assert.strictEqual(Number(sliderNode.value), 52, 'Branch B: slider UI must update to 52 when isLockedZero=false');
        assert.strictEqual(sliderValNode.textContent, '52px', 'Branch B: slider label must update to "52px" when isLockedZero=false');
        assert.strictEqual(mainImgNode.style.maxHeight, '606px', 'Branch B: unzoomed fullscreen must refit immediately to 800-52-38-104=606px');

        controller.closeViewer();
        timers.clearAll();
      });
    });
  });
  console.log('✅ Test 36: REFACTOR-05 ADR-08 fullscreen external onChanged isLockedZero true/false branches verified');

  // 37. ADR-09 Step 9: keepNavButtonsOnHide CONFIG & state schema/defaults
  assert.strictEqual(
    CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE,
    'keepNavButtonsOnHide',
    'CONFIG.STORAGE_KEY_KEEP_NAV_ON_HIDE must be "keepNavButtonsOnHide"'
  );
  assert.strictEqual(
    initialKeepNavButtonsOnHide,
    true,
    'state.keepNavButtonsOnHide must default to true on initial module load'
  );
  assert.strictEqual(
    state.keepNavButtonsOnHide,
    true,
    'state.keepNavButtonsOnHide must remain true after harness cleanup'
  );
  assert.strictEqual(
    hasInitialKeepNavBtnElProp,
    true,
    'state.elements must define keepNavBtnEl property on initial module load'
  );
  assert.strictEqual(
    initialKeepNavBtnEl,
    null,
    'state.elements.keepNavBtnEl must default to null on initial module load'
  );
  assert.strictEqual(
    state.elements.keepNavBtnEl,
    null,
    'state.elements.keepNavBtnEl must remain null after harness cleanup'
  );

  const mockKeepNavBtn = { id: 'disagall-btn-keep-nav' };
  state.keepNavButtonsOnHide = false;
  assert.strictEqual(state.keepNavButtonsOnHide, false, 'state.keepNavButtonsOnHide should toggle to false');
  state.keepNavButtonsOnHide = true;
  assert.strictEqual(state.keepNavButtonsOnHide, true, 'state.keepNavButtonsOnHide should restore to true');

  state.elements.keepNavBtnEl = mockKeepNavBtn;
  assert.strictEqual(
    state.elements.keepNavBtnEl,
    mockKeepNavBtn,
    'state.elements.keepNavBtnEl should store element reference'
  );
  state.elements.keepNavBtnEl = null;
  assert.strictEqual(state.elements.keepNavBtnEl, null, 'state.elements.keepNavBtnEl should clear to null');
  console.log('✅ Test 37: ADR-09 Step 9 keepNavButtonsOnHide CONFIG/state schema & defaults verified');

  // 38. ADR-09 Step 10: storage_sync.js 4-key sync/GM fallback/race guards & popup.html/popup.js keepNavButtonsOnHide
  {
    assert(popupHtml.includes('id="keep-nav-on-hide-toggle"'), 'popup.html must include #keep-nav-on-hide-toggle');
    assert(
      /<input[^>]*id="keep-nav-on-hide-toggle"[^>]*checked[^>]*aria-label="UI 숨김 시 사진 넘김 버튼 유지 토글"/.test(popupHtml),
      'popup.html #keep-nav-on-hide-toggle must default to checked with required aria-label'
    );
    assert(
      popupHtml.includes('UI 숨김 시 사진 넘김 버튼 유지'),
      'popup.html must include label "UI 숨김 시 사진 넘김 버튼 유지"'
    );

    assert.strictEqual(popup.STORAGE_KEYS.KEEP_NAV_ON_HIDE, 'keepNavButtonsOnHide');
    assert.strictEqual(popup.DEFAULT_SETTINGS.keepNavButtonsOnHide, true);
    assert.strictEqual(typeof popup.saveKeepNavOnHide, 'function');

    const storageSync = await import('../src/controller/storage_sync.js');
    const origChrome = global.chrome;
    const origGmGet = global.GM_getValue;
    const origGmSet = global.GM_setValue;
    const origGm = global.GM;
    const origWindow = global.window;
    const origCurrentPadding = state.currentPadding;
    const origAutoFullscreen = state.autoFullscreen;

    const createFullPopupDoc = (slider, valDisplay, autoHideToggle, autoFullscreenToggle, keepNavToggle) => ({
      visibilityState: 'visible',
      getElementById(id) {
        if (id === 'padding-slider') return slider;
        if (id === 'padding-val') return valDisplay;
        if (id === 'auto-hide-ui-toggle') return autoHideToggle;
        if (id === 'auto-fullscreen-toggle') return autoFullscreenToggle;
        if (id === 'keep-nav-on-hide-toggle') return keepNavToggle;
        return null;
      },
      addEventListener() {},
    });

    try {
      // 38.1 popup.js strict 1-arg / 2-arg storage.set arity (GOTCHA-03)
      {
        const setCalls = [];
        const strictStorage = {
          set(items, callback) {
            if (arguments.length > 1 && typeof callback !== 'function') {
              throw new TypeError('storage.set(object, undefined) forbidden');
            }
            setCalls.push({ argc: arguments.length, items });
            if (typeof callback === 'function') callback();
          },
        };
        assert.doesNotThrow(() => popup.saveKeepNavOnHide(strictStorage, false));
        assert.deepStrictEqual(setCalls, [{ argc: 1, items: { keepNavButtonsOnHide: false } }]);
        let cbCalled = false;
        popup.saveKeepNavOnHide(strictStorage, true, () => { cbCalled = true; });
        assert.strictEqual(cbCalled, true);
        assert.deepStrictEqual(setCalls[1], { argc: 2, items: { keepNavButtonsOnHide: true } });
      }

      // 38.2 popup.js initPopup initial load, toggle save, handleStorageChange guards & slow get race protection
      {
        let onChangedListener = null;
        global.chrome = {
          storage: {
            onChanged: {
              addListener(fn) { onChangedListener = fn; },
            },
          },
        };
        global.window = createMockElement('window');

        const slider = createMockElement('padding-slider', { value: '24' });
        const valDisplay = createMockElement('padding-val', { textContent: '24px' });
        const autoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
        const autoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
        const keepNav = createMockElement('keep-nav-on-hide-toggle', { checked: true });
        const doc = createFullPopupDoc(slider, valDisplay, autoHide, autoFullscreen, keepNav);
        const store = createMockStorage({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: false });

        const initialized = popup.initPopup(doc, store);
        assert.strictEqual(initialized.keepNavToggle, keepNav, 'initPopup must return keepNavToggle reference');
        assert.strictEqual(keepNav.checked, false, 'initPopup must load stored keepNavButtonsOnHide=false');

        keepNav.checked = true;
        keepNav.dispatchEvent('change');
        assert.strictEqual(store.store.keepNavButtonsOnHide, true, 'Toggling keepNavToggle must save true');

        // handleStorageChange validation
        onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
        assert.strictEqual(keepNav.checked, false, 'sync boolean onChanged must update keepNavToggle');
        onChangedListener({ keepNavButtonsOnHide: { newValue: undefined } }, 'sync');
        onChangedListener({ keepNavButtonsOnHide: { newValue: 'true' } }, 'sync');
        onChangedListener({ keepNavButtonsOnHide: { newValue: 1 } }, 'sync');
        onChangedListener({ keepNavButtonsOnHide: { newValue: true } }, 'local');
        assert.strictEqual(keepNav.checked, false, 'undefined/non-boolean/non-sync updates must be ignored');

        // Slow initial get vs dirty local edit
        let pendingGetDirty = null;
        const keepNavDirty = createMockElement('keep-nav-on-hide-toggle', { checked: true });
        const docDirty = createFullPopupDoc(
          createMockElement('padding-slider', { value: '24' }),
          createMockElement('padding-val', { textContent: '24px' }),
          createMockElement('auto-hide-ui-toggle', { checked: true }),
          createMockElement('auto-fullscreen-toggle', { checked: false }),
          keepNavDirty
        );
        popup.initPopup(docDirty, {
          get(_d, cb) { pendingGetDirty = cb; },
          set() {},
        });
        keepNavDirty.checked = false;
        keepNavDirty.dispatchEvent('change');
        pendingGetDirty({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true });
        assert.strictEqual(keepNavDirty.checked, false, 'Slow initial get must NOT overwrite dirty keepNavToggle');

        // Slow initial get vs prior onChanged (onChangedApplied)
        let pendingGetOnChanged = null;
        const keepNavRace = createMockElement('keep-nav-on-hide-toggle', { checked: true });
        const docRace = createFullPopupDoc(
          createMockElement('padding-slider', { value: '24' }),
          createMockElement('padding-val', { textContent: '24px' }),
          createMockElement('auto-hide-ui-toggle', { checked: true }),
          createMockElement('auto-fullscreen-toggle', { checked: false }),
          keepNavRace
        );
        popup.initPopup(docRace, {
          get(_d, cb) { pendingGetOnChanged = cb; },
          set() {},
        });
        onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
        pendingGetOnChanged({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true });
        assert.strictEqual(keepNavRace.checked, false, 'Slow initial get must NOT overwrite prior onChanged keepNavToggle');
      }

      // 38.3 storage_sync.js Chrome storage.sync: 4-key init, default onKeepNavChange, persistKeepNavSetting strict 1-arg & throw guard, onChanged & slow get races
      {
        delete global.GM_getValue;
        delete global.GM_setValue;
        delete global.GM;

        let requestedDefaults = null;
        let pendingGetCb = null;
        let onChangedListener = null;
        const strictSyncCalls = [];
        let shouldThrowOnSet = false;

        global.chrome = {
          storage: {
            sync: {
              get(defaults, cb) {
                requestedDefaults = defaults;
                pendingGetCb = cb;
              },
              set(items, cb) {
                if (shouldThrowOnSet) throw new Error('Context invalidated');
                if (arguments.length > 1) throw new TypeError('storage.set must be called with 1 argument');
                strictSyncCalls.push({ argc: arguments.length, items });
                if (typeof cb === 'function') cb();
              },
            },
            onChanged: {
              addListener(fn) { onChangedListener = fn; },
            },
          },
        };

        // Default onKeepNavChange updates state.keepNavButtonsOnHide even without custom callback override
        state.keepNavButtonsOnHide = true;
        storageSync.initStorageSync();
        assert.deepStrictEqual(
          Object.keys(requestedDefaults).sort(),
          ['autoFullscreen', 'autoHideUi', 'defaultPadding', 'keepNavButtonsOnHide'],
          'loadInitialSettings must request all 4 keys'
        );
        assert.strictEqual(requestedDefaults.keepNavButtonsOnHide, true, 'Default keepNavButtonsOnHide must be true');
        pendingGetCb({ ...requestedDefaults, keepNavButtonsOnHide: false });
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'Default onKeepNavChange must update state.keepNavButtonsOnHide');

        // persistKeepNavSetting strict 1-arg & error resilience
        storageSync.persistKeepNavSetting(true);
        assert.deepStrictEqual(strictSyncCalls, [{ argc: 1, items: { keepNavButtonsOnHide: true } }]);
        shouldThrowOnSet = true;
        assert.doesNotThrow(() => storageSync.persistKeepNavSetting(false));
        shouldThrowOnSet = false;

        // onChanged real-time sync & guards
        const callbackEvents = [];
        storageSync.setStorageSyncCallbacks({
          onKeepNavChange: (val) => {
            callbackEvents.push(val);
            state.keepNavButtonsOnHide = Boolean(val);
          },
        });
        onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
        assert.deepStrictEqual(callbackEvents, [false]);
        assert.strictEqual(state.keepNavButtonsOnHide, false);
        onChangedListener({ keepNavButtonsOnHide: { newValue: undefined } }, 'sync');
        onChangedListener({ keepNavButtonsOnHide: { newValue: 'true' } }, 'sync');
        onChangedListener({ keepNavButtonsOnHide: { newValue: true } }, 'local');
        assert.deepStrictEqual(callbackEvents, [false], 'onChanged must ignore undefined, non-boolean, and non-sync area');

        // TC-NG-04 storage layer: markLocalKeepNavModified() blocks slow initial get overwrite
        state.keepNavButtonsOnHide = true;
        storageSync.loadInitialSettings();
        state.keepNavButtonsOnHide = false;
        storageSync.markLocalKeepNavModified();
        pendingGetCb({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true });
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'TC-NG-04: slow initial get must NOT overwrite local keepNav edit');

        // Prior onChanged blocks slow initial get overwrite
        state.keepNavButtonsOnHide = true;
        storageSync.loadInitialSettings();
        onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
        pendingGetCb({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true });
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'Slow initial get must NOT overwrite prior onChanged keepNav');
      }

      // 38.4 storage_sync.js sync GM_getValue / GM_setValue
      {
        delete global.chrome;
        delete global.GM;
        const gmStore = { defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: false };
        const gmSetCalls = [];
        global.GM_getValue = (key, defVal) => (Object.prototype.hasOwnProperty.call(gmStore, key) ? gmStore[key] : defVal);
        global.GM_setValue = (key, val) => { gmSetCalls.push([key, val]); };

        state.keepNavButtonsOnHide = true;
        storageSync.loadInitialSettings();
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'GM_getValue must load 4th key keepNavButtonsOnHide=false');
        storageSync.persistKeepNavSetting(true);
        assert.deepStrictEqual(gmSetCalls, [['keepNavButtonsOnHide', true]]);
      }

      // 38.5 storage_sync.js async GM.getValue / GM.setValue (GOTCHA-06): 4th key, stale seq guard & rejection safety
      {
        delete global.chrome;
        delete global.GM_getValue;
        delete global.GM_setValue;

        const gmAsyncCalls = [];
        let resolveSlowKeepNav;
        global.GM = {
          getValue: (key, defVal) => Promise.resolve(key === 'keepNavButtonsOnHide' ? false : defVal),
          setValue: (key, val) => {
            gmAsyncCalls.push([key, val]);
            return Promise.resolve();
          },
        };

        state.keepNavButtonsOnHide = true;
        storageSync.loadInitialSettings();
        await new Promise((r) => setTimeout(r, 0));
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'Async GM.getValue must load keepNavButtonsOnHide=false');

        // Stale seq guard: slower #1 must not overwrite newer #2
        global.GM.getValue = (key, defVal) => {
          if (key === 'keepNavButtonsOnHide') {
            return new Promise((resolve) => { resolveSlowKeepNav = resolve; });
          }
          return Promise.resolve(defVal);
        };
        storageSync.loadInitialSettings();
        global.GM.getValue = (key, defVal) => Promise.resolve(key === 'keepNavButtonsOnHide' ? true : defVal);
        storageSync.loadInitialSettings();
        await new Promise((r) => setTimeout(r, 0));
        assert.strictEqual(state.keepNavButtonsOnHide, true);
        resolveSlowKeepNav(false);
        await new Promise((r) => setTimeout(r, 0));
        assert.strictEqual(state.keepNavButtonsOnHide, true, 'Stale GM.getValue load must be ignored via initialSettingsLoadSeq');

        // GM.setValue persistence & rejected promise safety
        state.keepNavButtonsOnHide = false;
        storageSync.persistKeepNavSetting();
        assert.deepStrictEqual(gmAsyncCalls, [['keepNavButtonsOnHide', false]]);

        global.GM.setValue = (key, val) => {
          gmAsyncCalls.push([key, val]);
          return Promise.reject(new Error('GM.setValue failed'));
        };
        assert.doesNotThrow(() => storageSync.persistKeepNavSetting(true));
        await new Promise((r) => setTimeout(r, 10));
        assert.deepStrictEqual(gmAsyncCalls[1], ['keepNavButtonsOnHide', true]);
      }
    } finally {
      global.chrome = origChrome;
      global.GM_getValue = origGmGet;
      global.GM_setValue = origGmSet;
      if (origGm === undefined) delete global.GM;
      else global.GM = origGm;
      global.window = origWindow;
      state.currentPadding = origCurrentPadding;
      state.autoFullscreen = origAutoFullscreen;
      state.keepNavButtonsOnHide = initialKeepNavButtonsOnHide;
      storageSync.resetStorageSyncGuards();
      storageSync.setStorageSyncCallbacks({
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
      });
    }
  }
  console.log('✅ Test 38: ADR-09 Step 10 storage_sync.js 4-key sync/GM fallback & popup keepNavButtonsOnHide verified');

  // 39. ADR-09 Step 11: hideUi({ hideNav }), fullscreen 2-step H, keepNav overlay sync/toggle, nav mousemove non-restore & GOTCHA-01
  for (const fnName of ['syncKeepNavOverlayState', 'applyKeepNavOnHideSetting', 'toggleKeepNavOnHide']) {
    assert.strictEqual(typeof immersionCtrl[fnName], 'function', `immersion_controller must export ${fnName}`);
    assert.strictEqual(viewerCtrl[fnName], immersionCtrl[fnName], `viewer_controller must re-export ${fnName}`);
  }

  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      headerNode,
      mainImgNode,
      prevBtnNode,
      nextBtnNode,
      keepNavBtnNode,
      toastNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [
        { id: 'step11-img-1', url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=101' },
        { id: 'step11-img-2', url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=102' },
      ], async ({ images, setImages }) => {
        const savedKeepNavCalls = [];
      let pendingGetCb = null;
      let onChangedListener = null;
      global.chrome = {
        storage: {
          sync: {
            get(defaults, cb) { pendingGetCb = { defaults, cb }; },
            set(items) {
              if (arguments.length > 1) throw new TypeError('storage.set must be called with 1 argument');
              savedKeepNavCalls.push({ argc: arguments.length, items });
            },
          },
          onChanged: {
            addListener(fn) { onChangedListener = fn; },
          },
        },
      };

      mainImgNode.naturalWidth = 1000;
      mainImgNode.naturalHeight = 2000;

        // Inactive guard
        assert.strictEqual(controller.toggleKeepNavOnHide(), false, 'toggleKeepNavOnHide must return false when overlay is inactive');

        // 39.1 openViewer syncs .disagall-keep-nav-on-hide & #disagall-btn-keep-nav
        controller.initImmersionSettings();
        controller.openViewer();
        assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), true, 'openViewer must add .disagall-keep-nav-on-hide');
        assert.strictEqual(keepNavBtnNode.classList.contains('active'), true, '#disagall-btn-keep-nav must have .active');
        assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 켜짐 (클릭하여 끄기)');
        assert.strictEqual(prevBtnNode.classList.contains('disabled'), false);
        assert.strictEqual(nextBtnNode.classList.contains('disabled'), false);

        // 39.2 hideUi(false), toggleUiManual()/H, showUi() class contracts
        assert.strictEqual(controller.hideUi(false), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false);

        controller.showUi();
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false);

        assert.strictEqual(controller.toggleUiManual(), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), true, 'Manual H must add .disagall-ui-hidden-manual');

        // GOTCHA-01: synthetic header mouseleave after H hide keeps hidden state
        headerNode.dispatchEvent('mouseenter');
        headerNode.dispatchEvent('mouseleave');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'GOTCHA-01: synthetic mouseleave after H must stay hidden');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), true);
        assert.strictEqual(timers.count, 0);

        controller.showUi();
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false);

        // 39.3 Fullscreen F entry (hideNav: false) & TC-BD-07 2-step H transition + GOTCHA-01
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false, 'Fullscreen entry must NOT set .disagall-ui-hidden-manual');

        headerNode.dispatchEvent('mouseenter');
        headerNode.dispatchEvent('mouseleave');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'GOTCHA-01: synthetic mouseleave in fullscreen must stay hidden');
        assert.strictEqual(timers.count, 0);

        // TC-BD-07: 1st H restores UI -> 2nd H adds .disagall-ui-hidden-manual -> 3rd H restores UI
        controller.handleKeyDown({ key: 'h', code: 'KeyH', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'TC-BD-07: 1st H in fullscreen must restore UI');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false);
        controller.handleKeyDown({ key: 'h', code: 'KeyH', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'TC-BD-07: 2nd H in fullscreen must hide UI');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), true, 'TC-BD-07: 2nd H in fullscreen must add .disagall-ui-hidden-manual');
        controller.handleKeyDown({ key: 'h', code: 'KeyH', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'TC-BD-07: 3rd H in fullscreen must restore UI');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false);

        // Exit fullscreen cleanly, then verify autoFullscreen openViewer also uses hideNav: false
        controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        controller.closeViewer();

        state.autoFullscreen = true;
        controller.openViewer();
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), false, 'autoFullscreen openViewer must NOT set .disagall-ui-hidden-manual');

        // 39.4 TC-NG-04 controller layer: nav button mousemove & click during hidden UI (fullscreen & idle)
        const nextSvg = createMockDomNode('next-svg');
        nextBtnNode.appendChild(nextSvg);
        const nextText = { nodeType: 3, parentElement: nextBtnNode, parentNode: nextBtnNode };

        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1100, screenY: 400 });
        overlayNode.dispatchEvent('mousemove', { target: nextSvg, screenX: 1105, screenY: 402 });
        overlayNode.dispatchEvent('mousemove', { target: nextText, screenX: 1106, screenY: 403 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Nav mousemove in fullscreen hide must NOT wake UI');
        assert.strictEqual(timers.count, 0);

        assert.strictEqual(state.currentIndex, 0);
        nextBtnNode.dispatchEvent('click');
        assert.strictEqual(state.currentIndex, 1, 'Clicking nextBtn while fullscreen-hidden must advance image');
        assert.strictEqual(overlayNode.classList.contains('active'), true, 'Clicking nextBtn must NOT close viewer');
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), true, 'Clicking nextBtn must NOT wake UI');

        // Exit fullscreen to test idle hide + nav mousemove/click + stage mousemove restore
        controller.handleKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        state.autoFullscreen = false;

        // ADR-05 schedules a 1400ms last-image toast timer on index 1/2 before the 2500ms idle timer
        assert.strictEqual(timers.getAll()[0].delay, CONFIG.LAST_IMAGE_TOAST_DURATION);
        timers.runNext();
        assert.strictEqual(timers.getAll()[0].delay, CONFIG.UI_IDLE_TIMEOUT);
        timers.runNext();
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1120, screenY: 410 });
        overlayNode.dispatchEvent('mousemove', { target: nextSvg, screenX: 1125, screenY: 412 });
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Nav mousemove in idle hide must NOT wake UI');
        assert.strictEqual(timers.count, 0);

        prevBtnNode.dispatchEvent('click');
        assert.strictEqual(state.currentIndex, 0, 'Clicking prevBtn while idle-hidden must navigate back');
        assert.strictEqual(overlayNode.classList.contains('active'), true);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);

        // Moving onto mainImg/stage wakes UI
        overlayNode.dispatchEvent('mousemove', { target: mainImgNode, screenX: 600, screenY: 400 });
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'Mousemove on mainImg must restore UI');
        assert.strictEqual(timers.count, 1);

        // Visible UI with running idleTimer: nav mousemove must NOT reset running timer & must NOT defer idle hide
        const runningTimerRef = state.idleTimer;
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1130, screenY: 415 });
        assert.strictEqual(state.idleTimer, runningTimerRef, 'Nav mousemove while timer running must NOT reset timer');
        timers.runNext();
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'Original timer must fire and hide UI even after nav mousemove');

        // Visible UI with idleTimer === null && autoHideUi === true: nav mousemove starts 2500ms timer
        controller.showUi();
        controller.clearIdleTimer();
        assert.strictEqual(state.idleTimer, null);
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1135, screenY: 420 });
        assert.strictEqual(timers.count, 1, 'Nav mousemove with idleTimer===null must start 2500ms timer');
        assert.strictEqual(timers.getAll()[0].delay, 2500);

        // Exceptions where nav mousemove DOES wake UI: (1) .disagall-ui-hidden-manual (H), (2) keepNavButtonsOnHide=false, (3) .disabled
        controller.toggleUiManual();
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden-manual'), true);
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1140, screenY: 425 });
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false, 'Nav mousemove in manual H hide must wake UI');

        // 39.5 #disagall-btn-keep-nav click: stopPropagation, toggle, DOM/storage/localGuard/toast/resetIdleTimer, and external onChanged
        let stopPropCalled = false;
        keepNavBtnNode.dispatchEvent('click', { stopPropagation: () => { stopPropCalled = true; } });
        assert.strictEqual(stopPropCalled, true, '#disagall-btn-keep-nav click must call stopPropagation');
        assert.strictEqual(overlayNode.classList.contains('active'), true);
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'Clicking keepNavBtn must toggle true -> false');
        assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), false);
        assert.strictEqual(keepNavBtnNode.classList.contains('active'), false);
        assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐 (클릭하여 켜기)');
        assert.strictEqual(toastNode.textContent, 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐');
        assert.deepStrictEqual(savedKeepNavCalls[0], { argc: 1, items: { keepNavButtonsOnHide: false } });
        assert.strictEqual(
          timers.getAll().filter((t) => t.delay === CONFIG.UI_IDLE_TIMEOUT).length,
          1,
          'toggleKeepNavOnHide must reset idle timer'
        );

        // Delayed initial storage.sync.get with stale true must NOT overwrite local toggle (markLocalKeepNavModified)
        pendingGetCb.cb({ ...pendingGetCb.defaults, keepNavButtonsOnHide: true });
        assert.strictEqual(state.keepNavButtonsOnHide, false, 'Delayed initial get must NOT overwrite local keepNav toggle');

        // Exception (2): keepNavButtonsOnHide === false -> nav mousemove in idle hide wakes UI
        controller.clearIdleTimer();
        controller.hideUi(false);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1145, screenY: 430 });
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'Nav mousemove with keepNav=false must wake UI');

        // Toggle back ON via #disagall-btn-keep-nav
        keepNavBtnNode.dispatchEvent('click', { stopPropagation() {} });
        assert.strictEqual(state.keepNavButtonsOnHide, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), true);
        assert.strictEqual(keepNavBtnNode.classList.contains('active'), true);
        assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(toastNode.textContent, 'UI 숨김 시 사진 넘김 버튼 유지 켜짐');
        assert.deepStrictEqual(savedKeepNavCalls[1], { argc: 1, items: { keepNavButtonsOnHide: true } });

        // External onChanged({ keepNavButtonsOnHide: { newValue: false } }) while .disagall-idle removes class WITHOUT waking UI
        controller.clearIdleTimer();
        controller.hideUi(false);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
        assert.strictEqual(state.keepNavButtonsOnHide, false);
        assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), false, 'onChanged must remove .disagall-keep-nav-on-hide');
        assert.strictEqual(keepNavBtnNode.classList.contains('active'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true, 'External onChanged must NOT wake idle-hidden UI');
        assert.strictEqual(state.idleTimer, null);
        assert.strictEqual(timers.getAll().filter((t) => t.delay === CONFIG.UI_IDLE_TIMEOUT).length, 0);

        // Exception (3): Single image (.disagall-nav-btn.disabled) wakes UI on nav mousemove even when keepNavButtonsOnHide === true
        controller.closeViewer();
        state.keepNavButtonsOnHide = true;
        setImages([images[0]]);
        controller.openViewer();
        assert.strictEqual(nextBtnNode.classList.contains('disabled'), true);
        controller.hideUi(false);
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), true);
        overlayNode.dispatchEvent('mousemove', { target: nextBtnNode, screenX: 1150, screenY: 435 });
        assert.strictEqual(overlayNode.classList.contains('disagall-idle'), false, 'Single-image disabled nav mousemove must wake UI');

        timers.clearAll();
        controller.closeViewer();
      });
    });
  });
  console.log('✅ Test 39: ADR-09 Step 11 hideUi({hideNav}), fullscreen 2-step H, keepNav toggle/sync, nav mousemove guard & GOTCHA-01 verified');

  // 40. ADR-09 Step 12: #disagall-btn-keep-nav template, overlay.js syncKeepNavUi(), content.css & built userscript CSS
  {
    const html = buildOverlayHtml();
    const recIdx = html.indexOf('id="disagall-btn-recommend"');
    const keepNavIdx = html.indexOf('id="disagall-btn-keep-nav"');
    const fsIdx = html.indexOf('id="disagall-btn-fullscreen"');
    assert(recIdx !== -1 && keepNavIdx !== -1 && fsIdx !== -1, 'Overlay HTML must include recommend, keep-nav, and fullscreen buttons');
    assert(recIdx < keepNavIdx && keepNavIdx < fsIdx, '#disagall-btn-keep-nav must be rendered between #disagall-btn-recommend and #disagall-btn-fullscreen');
    assert(html.includes('class="disagall-btn disagall-btn-keep-nav"'), 'Keep-nav button must have disagall-btn disagall-btn-keep-nav classes');
    assert(html.includes('aria-pressed="true"'), 'Keep-nav button must default aria-pressed="true"');
    assert(html.includes('<span>넘김 유지</span>'), 'Keep-nav button must render <span>넘김 유지</span>');
    assert(
      html.includes('<polyline points="9 18 3 12 9 6"></polyline>') &&
        html.includes('<polyline points="15 6 21 12 15 18"></polyline>'),
      'Keep-nav button must include left/right chevron SVG polylines'
    );

    const overlayMod = await import('../src/ui/overlay.js');
    assert.strictEqual(typeof overlayMod.syncKeepNavUi, 'function', 'overlay.js must export syncKeepNavUi()');

    await withControllerHarness(async ({ controller, overlayNode, keepNavBtnNode }) => {
      controller.createOverlay();
      assert.strictEqual(state.elements.keepNavBtnEl, keepNavBtnNode, 'cacheOverlayElements() must cache state.elements.keepNavBtnEl');

      state.keepNavButtonsOnHide = true;
      overlayMod.syncKeepNavUi();
      assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), true);
      assert.strictEqual(keepNavBtnNode.classList.contains('active'), true);
      assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'true');
      assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 켜짐 (클릭하여 끄기)');

      state.keepNavButtonsOnHide = false;
      immersionCtrl.syncKeepNavOverlayState();
      assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), false);
      assert.strictEqual(keepNavBtnNode.classList.contains('active'), false);
      assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'false');
      assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐 (클릭하여 켜기)');

      state.keepNavButtonsOnHide = true;
      immersionCtrl.syncKeepNavOverlayState();
      assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), true);
      assert.strictEqual(keepNavBtnNode.classList.contains('active'), true);
      assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'true');
    });

    const latestCss = fs.readFileSync(path.join(__dirname, '../content.css'), 'utf8');
    assert(
      /\.disagall-btn-keep-nav\.active,\s*\.disagall-btn-fullscreen\.active\s*\{[^}]*background:\s*rgba\(59,\s*130,\s*246,\s*0\.3\)/s.test(latestCss),
      'content.css must style .disagall-btn-keep-nav.active alongside .disagall-btn-fullscreen.active'
    );
    assert(
      /#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-idle\s+\.disagall-nav-btn:not\(\.disabled\),\s*#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-ui-hidden:not\(\.disagall-ui-hidden-manual\)\s+\.disagall-nav-btn:not\(\.disabled\)\s*\{[^}]*opacity:\s*0\.35;[^}]*pointer-events:\s*auto;[^}]*cursor:\s*pointer\s*!important;/s.test(latestCss),
      'content.css must keep non-disabled nav buttons at opacity 0.35 with pointer-events: auto and cursor: pointer !important during idle/non-manual hidden UI'
    );
    assert(
      /#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-idle\s+\.disagall-nav-btn:not\(\.disabled\)\s*\*,\s*#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-ui-hidden:not\(\.disagall-ui-hidden-manual\)\s+\.disagall-nav-btn:not\(\.disabled\)\s*\*\s*\{[^}]*cursor:\s*pointer\s*!important;/s.test(latestCss),
      'content.css must override child * cursor to pointer !important inside kept nav buttons'
    );
    assert(
      /#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-idle\s+\.disagall-nav-btn:not\(\.disabled\):hover,\s*#disagall-viewer-overlay\.disagall-keep-nav-on-hide\.disagall-ui-hidden:not\(\.disagall-ui-hidden-manual\)\s+\.disagall-nav-btn:not\(\.disabled\):hover\s*\{[^}]*opacity:\s*1;/s.test(latestCss),
      'content.css must restore opacity: 1 on :hover for kept nav buttons'
    );

    const latestUserscript = fs.readFileSync(path.join(__dirname, '../disagall_viewer.user.js'), 'utf8');
    assert(
      latestUserscript.includes('.disagall-keep-nav-on-hide.disagall-idle .disagall-nav-btn:not(.disabled)'),
      'Built disagall_viewer.user.js must include ADR-09 injected CSS rule'
    );
  }
  console.log('✅ Test 40: ADR-09 Step 12 #disagall-btn-keep-nav markup, syncKeepNavUi(), content.css & built userscript CSS verified');

  // 41. REFACTOR-08: Coverage gaps & REFACTOR-06/REFACTOR-07 regressions
  // (1) popup.js line cap <= 300 & parsePaddingValue removal
  {
    const popupLineCount = fs.readFileSync(path.join(__dirname, '../popup.js'), 'utf8').trimEnd().split('\n').length;
    assert(popupLineCount <= 300, `popup.js must stay <= 300 lines (actual: ${popupLineCount})`);
    assert.strictEqual(popup.parsePaddingValue, undefined, 'popup.parsePaddingValue must be removed (REFACTOR-06)');
  }

  // (2) overlay.js syncKeepNavUi() null overlayEl guard & keepNavBtnEl === null getElementById fallback
  {
    const overlayMod = await import('../src/ui/overlay.js');
    await withControllerHarness(async ({ overlayNode, keepNavBtnNode }) => {
      state.elements.overlayEl = null;
      state.elements.keepNavBtnEl = null;
      state.keepNavButtonsOnHide = false;
      assert.doesNotThrow(() => overlayMod.syncKeepNavUi(), 'syncKeepNavUi must safely handle overlayEl === null');

      state.elements.overlayEl = overlayNode;
      state.elements.keepNavBtnEl = null;
      state.keepNavButtonsOnHide = false;
      overlayMod.syncKeepNavUi();
      assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), false);
      assert.strictEqual(keepNavBtnNode.classList.contains('active'), false, 'getElementById fallback must sync .active to false');
      assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'false');
      assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 꺼짐 (클릭하여 켜기)');

      state.keepNavButtonsOnHide = true;
      overlayMod.syncKeepNavUi();
      assert.strictEqual(overlayNode.classList.contains('disagall-keep-nav-on-hide'), true);
      assert.strictEqual(keepNavBtnNode.classList.contains('active'), true, 'getElementById fallback must sync .active to true');
      assert.strictEqual(keepNavBtnNode.getAttribute('aria-pressed'), 'true');
      assert.strictEqual(keepNavBtnNode.title, 'UI 숨김 시 사진 넘김 버튼 유지 켜짐 (클릭하여 끄기)');
    });
  }

  // (3) spec.md §5 / REFACTOR-07: Zoom > 1.0 locks image dimensions & infoBadge across slider input/change and resize rAF, then applies new padding on 1.0x reset
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      mainImgNode,
      infoBadgeNode,
      sliderNode,
      sliderValNode,
      mockDocument,
      mockWindow,
    }) => {
      const rafCallbacks = new Map();
      let nextRafId = 1;
      global.requestAnimationFrame = (cb) => {
        const id = nextRafId++;
        rafCallbacks.set(id, cb);
        return id;
      };
      global.cancelAnimationFrame = (id) => { rafCallbacks.delete(id); };
      const flushRaf = () => {
        while (rafCallbacks.size > 0) {
          const batch = Array.from(rafCallbacks.entries());
          rafCallbacks.clear();
          batch.forEach(([, cb]) => cb());
        }
      };

      await withMockPostImages(mockDocument, [{
        id: 'refactor07-zoom-lock-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=801',
        alt: 'zoom-lock',
      }], async () => {
        controller.initViewerBase();
        controller.openViewer();
        mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;
        controller.applyPaddingSetting(24);
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');
        assert.strictEqual(infoBadgeNode.textContent, '세로 사진 (1000x2000)');

        // Zoom in to 2.0x via dblclick
        mainImgNode.dispatchEvent('dblclick', { preventDefault() {} });
        flushRaf();
        assert.strictEqual(state.zoom.scale, 2.0);
        assert(infoBadgeNode.textContent.includes('🔍 확대: 200%'), 'dblclick must display zoom percentage in #disagall-info-badge');

        // Slider input & change while zoomed -> updates state & slider label, keeps image size locked and preserves zoom badge
        sliderNode.value = '60';
        sliderNode.dispatchEvent('input', { target: { value: '60' } });
        sliderNode.dispatchEvent('change', { target: { value: '60' } });
        flushRaf();
        assert.strictEqual(state.currentPadding, 60);
        assert.strictEqual(sliderValNode.textContent, '60px');
        assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Slider input/change while zoomed must NOT resize image');
        assert(infoBadgeNode.textContent.includes('🔍 확대: 200%'), 'Slider input/change while zoomed must NOT overwrite #disagall-info-badge');

        // Window resize rAF while zoomed -> keeps image size locked and preserves zoom badge
        mockWindow.dispatchEvent('resize');
        flushRaf();
        assert.strictEqual(mainImgNode.style.maxHeight, '662px', 'Resize rAF while zoomed must NOT resize image');
        assert(infoBadgeNode.textContent.includes('🔍 확대: 200%'), 'Resize rAF while zoomed must NOT overwrite #disagall-info-badge');

        // Reset zoom to 1.0x -> immediately applies new 60px padding (800 - 52 - 38 - 120 = 590px)
        mainImgNode.dispatchEvent('dblclick', { preventDefault() {} });
        flushRaf();
        assert.strictEqual(state.zoom.scale, 1.0);
        assert.strictEqual(mainImgNode.style.maxHeight, '590px', 'Returning to 1.0x must immediately refit using updated 60px padding');
        assert.strictEqual(infoBadgeNode.textContent, '세로 사진 (1000x2000)');

        timers.clearAll();
        controller.closeViewer();
      });
    });
  });

  // (4) fullscreen_controller.js / REFACTOR-07: webkitExitFullscreen + webkitfullscreenerror recovery & fallback fullscreenerror resilience
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [{
        id: 'refactor07-fs-err-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=802',
        alt: 'fs-err',
      }], async () => {
        controller.initViewerBase();
        controller.openViewer();
        mainImgNode.naturalWidth = 1000;
        mainImgNode.naturalHeight = 2000;
        controller.applyPaddingSetting(24);
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');

        const origReqFs = overlayNode.requestFullscreen;
        const origExitFs = mockDocument.exitFullscreen;

        // 4a. WebKit exit error recovery: webkitExitFullscreen() -> webkitfullscreenerror with !isOverlayFullscreenElement()
        delete overlayNode.requestFullscreen;
        delete mockDocument.exitFullscreen;
        mockDocument.fullscreenElement = undefined;
        mockDocument.webkitFullscreenElement = null;
        overlayNode.webkitRequestFullscreen = () => {
          mockDocument.webkitFullscreenElement = overlayNode;
          mockDocument.dispatchEvent('webkitfullscreenchange');
        };
        mockDocument.webkitExitFullscreen = () => {
          // Simulates Safari failing to synchronously emit webkitfullscreenchange before error
        };

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(mockDocument.webkitFullscreenElement, overlayNode);
        assert.strictEqual(mainImgNode.style.maxHeight, '800px');

        assert.strictEqual(controller.exitFullscreenSafely(), true, 'exitFullscreenSafely must initiate WebKit exit');
        mockDocument.webkitFullscreenElement = null;
        mockDocument.dispatchEvent('webkitfullscreenerror');
        assert.strictEqual(state.isFullscreenMode, false, 'webkitfullscreenerror with !isOverlayFullscreenElement() must recover visual state');
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);
        assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');

        // Re-entry and subsequent exitFullscreenSafely() must work (proving inFlightExitSeq was cleared)
        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        assert.strictEqual(state.isFullscreenMode, true);
        assert.strictEqual(mockDocument.webkitFullscreenElement, overlayNode);
        mockDocument.webkitExitFullscreen = () => {
          mockDocument.webkitFullscreenElement = null;
          mockDocument.dispatchEvent('webkitfullscreenchange');
        };
        assert.strictEqual(controller.exitFullscreenSafely(), true, 'Subsequent exitFullscreenSafely() must succeed after inFlightExitSeq reset');
        assert.strictEqual(state.isFullscreenMode, false);
        assert.strictEqual(mainImgNode.style.maxHeight, '662px');

        // 4b. Fallback fullscreen must NOT be broken by stray fullscreenerror
        delete overlayNode.webkitRequestFullscreen;
        delete mockDocument.webkitExitFullscreen;
        delete mockDocument.webkitFullscreenElement;
        mockDocument.fullscreenElement = null;
        overlayNode.requestFullscreen = () => Promise.reject(new Error('Fullscreen blocked'));
        mockDocument.exitFullscreen = origExitFs;

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, true, 'Fallback fullscreen must be active');
        assert.strictEqual(state.isFullscreenPaddingZero, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);

        mockDocument.dispatchEvent('fullscreenerror');
        assert.strictEqual(state.isFullscreenMode, true, 'fullscreenerror during fallback must NOT exit fallback fullscreen');
        assert.strictEqual(state.isFullscreenPaddingZero, true);
        assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), true);

        controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(state.isFullscreenMode, false, 'Manual F must still exit fallback cleanly after fullscreenerror');

        overlayNode.requestFullscreen = origReqFs;
        timers.clearAll();
        controller.closeViewer();
      });
    });
  });

  // (5) storage_sync.js / REFACTOR-07: sync throw defense, persistPaddingSetting rollback & MV3 Promise rapid keepNav toggle guard
  await withControllerHarness(async () => {
    const storageSync = await import('../src/controller/storage_sync.js');
    const origChrome = global.chrome;
    const origGmGet = global.GM_getValue;
    const origGmSet = global.GM_setValue;
    const origCurrentPadding = state.currentPadding;
    const origKeepNav = state.keepNavButtonsOnHide;

    try {
      delete global.GM_getValue;
      delete global.GM_setValue;

      // 5a. loadInitialSettings() sync throw defense (chrome.storage.sync.get & GM_getValue)
      global.chrome = {
        storage: {
          sync: {
            get() { throw new Error('Extension context invalidated'); },
          },
        },
      };
      assert.doesNotThrow(() => storageSync.loadInitialSettings(), 'loadInitialSettings must defend against sync chrome.storage.sync.get throw');

      delete global.chrome;
      global.GM_getValue = () => { throw new Error('GM_getValue unavailable'); };
      assert.doesNotThrow(() => storageSync.loadInitialSettings(), 'loadInitialSettings must defend against sync GM_getValue throw');
      delete global.GM_getValue;

      // 5b. persistPaddingSetting() rollback on sync throw and Promise rejection
      let onChangedListener = null;
      let syncSetImpl = () => Promise.resolve();
      global.chrome = {
        storage: {
          sync: {
            get(defaults, cb) { cb({ ...defaults, defaultPadding: 24, keepNavButtonsOnHide: true }); },
            set(payload) { return syncSetImpl(payload); },
          },
          onChanged: {
            addListener(fn) { onChangedListener = fn; },
          },
        },
      };
      storageSync.setStorageSyncCallbacks({
        isOverlayActive: () => true,
        isSliderInteracting: () => false,
        onKeepNavChange: (enabled) => { state.keepNavButtonsOnHide = Boolean(enabled); },
      });
      storageSync.initStorageSync();

      // Sync throw rollback: failed write(60) followed by success(70) must NOT suppress external onChanged(60)
      syncSetImpl = () => { throw new Error('Sync set threw'); };
      state.currentPadding = 60;
      assert.doesNotThrow(() => storageSync.persistPaddingSetting());
      syncSetImpl = () => Promise.resolve();
      state.currentPadding = 70;
      storageSync.persistPaddingSetting();
      onChangedListener({ defaultPadding: { newValue: 60 } }, 'sync');
      assert.strictEqual(state.currentPadding, 60, 'Rolled-back sync throw entry must NOT suppress external onChanged(60)');

      // Promise rejection rollback: rejected write(55) followed by success(75) must NOT suppress external onChanged(55)
      syncSetImpl = () => Promise.reject(new Error('Quota exceeded'));
      state.currentPadding = 55;
      storageSync.persistPaddingSetting();
      syncSetImpl = () => Promise.resolve();
      state.currentPadding = 75;
      storageSync.persistPaddingSetting();
      await Promise.resolve();
      await Promise.resolve();
      onChangedListener({ defaultPadding: { newValue: 55 } }, 'sync');
      assert.strictEqual(state.currentPadding, 55, 'Rolled-back Promise rejection entry must NOT suppress external onChanged(55)');

      // 5c. keepNavButtonsOnHide MV3 Promise rapid toggle (true -> false #1 -> true #2): suppress stale onChanged(false) while in-flight, accept external onChanged(false) after settle/reject
      const pendingKeepNavPromises = [];
      syncSetImpl = () => new Promise((resolve, reject) => { pendingKeepNavPromises.push({ resolve, reject }); });

      state.keepNavButtonsOnHide = false;
      storageSync.persistKeepNavSetting(false); // Promise #1
      state.keepNavButtonsOnHide = true;
      storageSync.persistKeepNavSetting(true);  // Promise #2
      assert.strictEqual(pendingKeepNavPromises.length, 2);

      onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
      assert.strictEqual(state.keepNavButtonsOnHide, true, 'Stale onChanged(false) from Promise #1 must be suppressed while Promise #2 is in flight');

      pendingKeepNavPromises[0].resolve();
      pendingKeepNavPromises[1].resolve();
      await Promise.resolve();
      await Promise.resolve();

      onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
      assert.strictEqual(state.keepNavButtonsOnHide, false, 'External popup onChanged(false) must apply after all in-flight Promises settle');

      // Also verify rejection cleans up inFlightKeepNavWrites counter cleanly
      state.keepNavButtonsOnHide = false;
      storageSync.persistKeepNavSetting(false); // Promise #3
      state.keepNavButtonsOnHide = true;
      storageSync.persistKeepNavSetting(true);  // Promise #4 (will reject)
      onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
      assert.strictEqual(state.keepNavButtonsOnHide, true, 'Stale onChanged(false) must be suppressed before Promise #4 rejects');

      pendingKeepNavPromises[2].resolve();
      pendingKeepNavPromises[3].reject(new Error('Write failed'));
      await Promise.resolve();
      await Promise.resolve();

      onChangedListener({ keepNavButtonsOnHide: { newValue: false } }, 'sync');
      assert.strictEqual(state.keepNavButtonsOnHide, false, 'External popup onChanged(false) must apply after in-flight Promise rejection');
    } finally {
      global.chrome = origChrome;
      global.GM_getValue = origGmGet;
      global.GM_setValue = origGmSet;
      state.currentPadding = origCurrentPadding;
      state.keepNavButtonsOnHide = origKeepNav;
      storageSync.resetStorageSyncGuards();
      storageSync.setStorageSyncCallbacks({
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
      });
    }
  });

  // (6) immersion_controller.js / REFACTOR-07: bindImmersionEvents() idempotency for overlay mousemove & header mouseenter/mouseleave
  await withControllerHarness(async () => {
    const freshOverlay = createMockDomNode('fresh-overlay');
    const freshHeader = createMockDomNode('fresh-header');
    const freshSlider = createMockDomNode('fresh-slider');
    freshOverlay.querySelector = (sel) => (sel === '.disagall-header' ? freshHeader : null);

    const overlayAdds = { mousemove: 0 };
    const headerAdds = { mouseenter: 0, mouseleave: 0 };
    const origOverlayAdd = freshOverlay.addEventListener;
    const origHeaderAdd = freshHeader.addEventListener;
    freshOverlay.addEventListener = (ev, fn, opts) => {
      if (ev in overlayAdds) overlayAdds[ev] += 1;
      origOverlayAdd(ev, fn, opts);
    };
    freshHeader.addEventListener = (ev, fn, opts) => {
      if (ev in headerAdds) headerAdds[ev] += 1;
      origHeaderAdd(ev, fn, opts);
    };

    immersionCtrl.bindImmersionEvents(freshOverlay, freshSlider);
    immersionCtrl.bindImmersionEvents(freshOverlay, freshSlider);
    immersionCtrl.bindImmersionEvents(freshOverlay, freshSlider);
    assert.strictEqual(overlayAdds.mousemove, 1, 'bindImmersionEvents must register overlay mousemove only once');
    assert.strictEqual(headerAdds.mouseenter, 1, 'bindImmersionEvents must register header mouseenter only once');
    assert.strictEqual(headerAdds.mouseleave, 1, 'bindImmersionEvents must register header mouseleave only once');
  });
  console.log('✅ Test 41: REFACTOR-08 coverage gaps & REFACTOR-06/REFACTOR-07 regression guards verified');

  // 42. DEFECT-07: storage_sync.js rollbackEntry() must not leave paddingWriteSeq blocking confirmed earlier onChanged, while still suppressing genuinely superseded echoes
  await withControllerHarness(async () => {
    const storageSync = await import('../src/controller/storage_sync.js');
    const origChrome = global.chrome;
    const origGmGet = global.GM_getValue;
    const origGmSet = global.GM_setValue;
    const origCurrentPadding = state.currentPadding;

    try {
      delete global.GM_getValue;
      delete global.GM_setValue;

      let onChangedListener = null;
      let syncSetImpl = () => Promise.resolve();
      global.chrome = {
        storage: {
          sync: {
            get(defaults, cb) { cb({ ...defaults, defaultPadding: 24 }); },
            set(payload) { return syncSetImpl(payload); },
          },
          onChanged: {
            addListener(fn) { onChangedListener = fn; },
          },
        },
      };
      storageSync.setStorageSyncCallbacks({
        isOverlayActive: () => true,
        isSliderInteracting: () => false,
      });
      storageSync.initStorageSync();

      // Case 1 (DEFECT-07): Write #1 (60) pending -> Write #2 (80) rejected (rollbackEntry) -> Write #1 confirms with onChanged(60)
      let resolveWrite1;
      syncSetImpl = () => new Promise((resolve) => { resolveWrite1 = resolve; });
      state.currentPadding = 60;
      storageSync.persistPaddingSetting();

      syncSetImpl = () => Promise.reject(new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded'));
      state.currentPadding = 80;
      storageSync.persistPaddingSetting();
      await Promise.resolve();
      await Promise.resolve();

      resolveWrite1();
      await Promise.resolve();
      onChangedListener({ defaultPadding: { oldValue: 24, newValue: 60 } }, 'sync');
      assert.strictEqual(state.currentPadding, 60, 'Case 1: confirmed Write #1 onChanged(60) after Write #2 rollback must sync state.currentPadding to 60');

      // Case 2 (Normal superseded): Write #1 (60) pending + Write #2 (80) still pending -> stale onChanged(60) must stay superseded at 80
      storageSync.initStorageSync();
      let resolvePending1;
      let resolvePending2;
      syncSetImpl = () => new Promise((resolve) => { resolvePending1 = resolve; });
      state.currentPadding = 60;
      storageSync.persistPaddingSetting();

      syncSetImpl = () => new Promise((resolve) => { resolvePending2 = resolve; });
      state.currentPadding = 80;
      storageSync.persistPaddingSetting();

      resolvePending1();
      await Promise.resolve();
      onChangedListener({ defaultPadding: { oldValue: 24, newValue: 60 } }, 'sync');
      assert.strictEqual(state.currentPadding, 80, 'Case 2: stale Write #1 onChanged(60) while Write #2 (80) is still pending must stay superseded at 80');

      resolvePending2();
      await Promise.resolve();
      onChangedListener({ defaultPadding: { oldValue: 60, newValue: 80 } }, 'sync');
      assert.strictEqual(state.currentPadding, 80, 'Case 2: Write #2 onChanged(80) settles cleanly at 80');
    } finally {
      global.chrome = origChrome;
      global.GM_getValue = origGmGet;
      global.GM_setValue = origGmSet;
      state.currentPadding = origCurrentPadding;
      storageSync.resetStorageSyncGuards();
      storageSync.setStorageSyncCallbacks({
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
      });
    }
  });
  console.log('✅ Test 42: DEFECT-07 rollbackEntry() confirmed onChanged sync & pending superseded suppression verified');

  // 43. DEFECT-08: popup.js self-echo queue prevents stale onChanged rollback on drag/keyboard bursts & handles MV3 storage.set rejection
  await withFakeTimers(async (timers) => {
    const origGlobalChrome = global.chrome;
    const origGlobalWindow = global.window;
    const popup = require('../popup.js');
    const unhandledRejections = [];
    const onUnhandled = (err) => { unhandledRejections.push(err); };
    process.on('unhandledRejection', onUnhandled);

    const makePopupHarness = (setImpl) => {
      let registeredOnChanged = null;
      global.chrome = {
        storage: {
          onChanged: {
            addListener(fn) { registeredOnChanged = fn; },
          },
        },
      };
      const mockWindow = createMockElement('window');
      global.window = mockWindow;

      const slider = createMockElement('padding-slider', { value: '24' });
      const valDisplay = createMockElement('padding-val', { textContent: '24px' });
      const autoHide = createMockElement('auto-hide-ui-toggle', { checked: true });
      const autoFullscreen = createMockElement('auto-fullscreen-toggle', { checked: false });
      const keepNav = createMockElement('keep-nav-on-hide-toggle', { checked: true });
      const mockDoc = {
        visibilityState: 'visible',
        getElementById(id) {
          if (id === 'padding-slider') return slider;
          if (id === 'padding-val') return valDisplay;
          if (id === 'auto-hide-ui-toggle') return autoHide;
          if (id === 'auto-fullscreen-toggle') return autoFullscreen;
          if (id === 'keep-nav-on-hide-toggle') return keepNav;
          return null;
        },
        addEventListener() {},
      };
      const storage = {
        get(_defaults, cb) { cb({ defaultPadding: 24, autoHideUi: true, autoFullscreen: false, keepNavButtonsOnHide: true }); },
        set(payload) { return setImpl(payload); },
      };
      popup.initPopup(mockDoc, storage);
      return { slider, valDisplay, registeredOnChanged };
    };

    try {
      // Case 1: Drag debounced commit(50) -> re-drag commit(80) -> delayed onChanged(50) keeps 80px
      {
        timers.clearAll();
        const writes = [];
        const { slider, valDisplay, registeredOnChanged } = makePopupHarness((payload) => {
          writes.push(payload.defaultPadding);
          return Promise.resolve();
        });

        slider.dispatchEvent('pointerdown');
        slider.value = '50';
        slider.dispatchEvent('input', { target: { value: '50' } });
        timers.runNext(); // debounced commit(50)
        slider.value = '80';
        slider.dispatchEvent('input', { target: { value: '80' } });
        slider.dispatchEvent('pointerup');
        slider.dispatchEvent('change', { target: { value: '80' } }); // commit(80)

        registeredOnChanged({ defaultPadding: { oldValue: 24, newValue: 50 } }, 'sync');
        assert.strictEqual(String(slider.value), '80', 'Case 1: delayed onChanged(50) after commit(80) must keep slider at 80');
        assert.strictEqual(valDisplay.textContent, '80px', 'Case 1: delayed onChanged(50) after commit(80) must keep label at 80px');
        assert.deepStrictEqual(writes, [50, 80]);

        registeredOnChanged({ defaultPadding: { oldValue: 50, newValue: 80 } }, 'sync');
        assert.strictEqual(String(slider.value), '80');
      }

      // Case 2: Keyboard consecutive 25 -> 26 -> 27 commits -> delayed onChanged(25) keeps 27, next step 28 commits 28
      {
        timers.clearAll();
        const writes = [];
        const { slider, valDisplay, registeredOnChanged } = makePopupHarness((payload) => {
          writes.push(payload.defaultPadding);
          return Promise.resolve();
        });

        for (const step of ['25', '26', '27']) {
          slider.value = step;
          slider.dispatchEvent('input', { target: { value: step } });
          slider.dispatchEvent('change', { target: { value: step } });
        }
        registeredOnChanged({ defaultPadding: { oldValue: 24, newValue: 25 } }, 'sync');
        assert.strictEqual(String(slider.value), '27', 'Case 2: delayed onChanged(25) must not roll back slider from 27');
        assert.strictEqual(valDisplay.textContent, '27px');

        slider.value = String(Number(slider.value) + 1);
        slider.dispatchEvent('input', { target: { value: slider.value } });
        slider.dispatchEvent('change', { target: { value: slider.value } });
        assert.deepStrictEqual(writes, [25, 26, 27, 28], 'Case 2: next keyboard step after suppressed echo must commit 28');
      }

      // Case 3: 1-arg storage.set(payload) rejected Promise -> 0 unhandled rejections & queue rollback lets confirmed onChanged apply
      {
        timers.clearAll();
        let shouldReject = false;
        const { slider, valDisplay, registeredOnChanged } = makePopupHarness(() => {
          return shouldReject
            ? Promise.reject(new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded'))
            : Promise.resolve();
        });

        // Write #1 (60) succeeds and stays pending echo -> Write #2 (80) rejects & rolls back
        slider.value = '60';
        slider.dispatchEvent('change', { target: { value: '60' } });

        shouldReject = true;
        slider.value = '80';
        slider.dispatchEvent('change', { target: { value: '80' } });
        await Promise.resolve();
        await Promise.resolve();

        // Confirmed Write #1 onChanged(60) arrives -> must NOT be suppressed by rolled-back 80
        registeredOnChanged({ defaultPadding: { oldValue: 24, newValue: 60 } }, 'sync');
        assert.strictEqual(Number(slider.value), 60, 'Case 3: confirmed onChanged(60) after Write #2 rollback must sync slider to 60');
        assert.strictEqual(valDisplay.textContent, '60px');

        // Also test boolean toggle 1-arg rejection safety
        assert.doesNotThrow(() => popup.saveAutoHideUi({ set() { return Promise.reject(new Error('Quota')); } }, false));
        await Promise.resolve();
        await Promise.resolve();
        assert.strictEqual(unhandledRejections.length, 0, 'Case 3: MV3 rejected storage.set Promise must produce 0 unhandled rejections');
      }
    } finally {
      process.off('unhandledRejection', onUnhandled);
      global.chrome = origGlobalChrome;
      global.window = origGlobalWindow;
    }
  });
  console.log('✅ Test 43: DEFECT-08 popup self-echo queue & MV3 storage.set rejection handling verified');

  // 44. DEFECT-09: handleAutoFullscreenDisabled() in-flight cancellation, Safari delayed webkitfullscreenchange hijack defense & Safari webkitExitFullscreen 300ms timeout recovery
  await withFakeTimers(async (timers) => {
    await withControllerHarness(async ({
      controller,
      overlayNode,
      mainImgNode,
      mockDocument,
    }) => {
      await withMockPostImages(mockDocument, [{
        id: 'defect09-body-img',
        url: 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=909',
        alt: 'defect09',
      }], async () => {
        const fsCtrl = await import('../src/controller/fullscreen_controller.js');
        controller.initViewerBase();
        controller.createOverlay();

        // Case A: enterAutoFullscreenOnOpen() pending -> handleAutoFullscreenDisabled() -> both reject & resolve stay non-fullscreen with UI restored
        {
          let rejectReq;
          let resolveReq;
          let exitCalls = 0;
          const origReq = overlayNode.requestFullscreen;
          const origExit = mockDocument.exitFullscreen;
          overlayNode.requestFullscreen = () => new Promise((res, rej) => { resolveReq = res; rejectReq = rej; });
          mockDocument.exitFullscreen = () => {
            exitCalls += 1;
            mockDocument.fullscreenElement = null;
            return Promise.resolve();
          };

          // A1: Reject path after handleAutoFullscreenDisabled()
          state.autoFullscreen = true;
          controller.openViewer();
          overlayNode.classList.add('disagall-ui-hidden');
          state.isUiHidden = true;
          fsCtrl.handleAutoFullscreenDisabled();
          assert.strictEqual(state.isUiHidden, false, 'Case A1: handleAutoFullscreenDisabled must restore UI while request is pending');
          assert.strictEqual(overlayNode.classList.contains('disagall-ui-hidden'), false);
          rejectReq(new Error('Permission denied'));
          await Promise.resolve();
          await Promise.resolve();
          assert.strictEqual(state.isFullscreenMode, false, 'Case A1: rejected stale autoFullscreen must stay false');
          assert.strictEqual(state.isFullscreenPaddingZero, false, 'Case A1: rejected stale autoFullscreen must keep padding override false');
          assert.strictEqual(state.isUiHidden, false);
          controller.closeViewer();

          // A2: Resolve path after handleAutoFullscreenDisabled()
          controller.openViewer();
          overlayNode.classList.add('disagall-ui-hidden');
          state.isUiHidden = true;
          fsCtrl.handleAutoFullscreenDisabled();
          mockDocument.fullscreenElement = overlayNode;
          resolveReq();
          await Promise.resolve();
          await Promise.resolve();
          assert.strictEqual(exitCalls, 1, 'Case A2: resolved stale autoFullscreen with OS fullscreen must call exitFullscreenSafely');
          assert.strictEqual(mockDocument.fullscreenElement, null);
          assert.strictEqual(state.isFullscreenMode, false, 'Case A2: resolved stale autoFullscreen must stay non-fullscreen');
          assert.strictEqual(state.isFullscreenPaddingZero, false);
          assert.strictEqual(state.isUiHidden, false);
          controller.closeViewer();

          overlayNode.requestFullscreen = origReq;
          mockDocument.exitFullscreen = origExit;
          state.autoFullscreen = false;
        }

        // Case B: Safari non-Promise webkitRequestFullscreen() -> closeViewer()/resetFullscreenState() -> reopen normal mode -> delayed webkitfullscreenchange must exit instead of hijacking
        {
          const origReq = overlayNode.requestFullscreen;
          const origExit = mockDocument.exitFullscreen;
          delete overlayNode.requestFullscreen;
          delete mockDocument.exitFullscreen;
          mockDocument.fullscreenElement = undefined;
          mockDocument.webkitFullscreenElement = null;

          let webkitExits = 0;
          overlayNode.webkitRequestFullscreen = () => undefined;
          mockDocument.webkitExitFullscreen = () => {
            webkitExits += 1;
            mockDocument.webkitFullscreenElement = null;
            return undefined;
          };

          controller.openViewer();
          controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
          controller.closeViewer();
          fsCtrl.resetFullscreenState();

          // Reopen in normal mode (autoFullscreen=false)
          state.autoFullscreen = false;
          controller.openViewer();
          assert.strictEqual(state.isFullscreenMode, false);

          // Delayed webkitfullscreenchange arrives from previous Safari request
          mockDocument.webkitFullscreenElement = overlayNode;
          mockDocument.dispatchEvent('webkitfullscreenchange');
          assert.strictEqual(webkitExits, 1, 'Case B: delayed webkitfullscreenchange after close+reopen must trigger exitFullscreenSafely');
          assert.strictEqual(state.isFullscreenMode, false, 'Case B: reopened viewer must NOT be hijacked into fullscreen mode');
          assert.strictEqual(state.isFullscreenPaddingZero, false);
          assert.strictEqual(overlayNode.classList.contains('disagall-fullscreen'), false);

          controller.closeViewer();
          overlayNode.requestFullscreen = origReq;
          mockDocument.exitFullscreen = origExit;
        }

        // Case C: Safari non-Promise webkitExitFullscreen() timeout recovery & normal webkitfullscreenchange timer cleanup
        {
          const origReq = overlayNode.requestFullscreen;
          const origExit = mockDocument.exitFullscreen;
          delete overlayNode.requestFullscreen;
          delete mockDocument.exitFullscreen;
          mockDocument.fullscreenElement = undefined;
          mockDocument.webkitFullscreenElement = null;

          let webkitExitCalls = 0;
          let autoClearOnExit = false;
          overlayNode.webkitRequestFullscreen = () => undefined;
          mockDocument.webkitExitFullscreen = () => {
            webkitExitCalls += 1;
            if (autoClearOnExit) mockDocument.webkitFullscreenElement = null;
            return undefined;
          };

          controller.openViewer();
          mainImgNode.naturalWidth = 1000;
          mainImgNode.naturalHeight = 2000;
          controller.clearIdleTimer();
          timers.clearAll();

          // Enter Safari fullscreen cleanly
          controller.handleKeyDown({ key: 'f', code: 'KeyF', preventDefault() {}, stopPropagation() {} });
          mockDocument.webkitFullscreenElement = overlayNode;
          mockDocument.dispatchEvent('webkitfullscreenchange');
          assert.strictEqual(state.isFullscreenMode, true);

          // First exit attempt via F: no webkitfullscreenchange arrives -> 300ms timeout must release inFlightExitSeq lock
          assert.strictEqual(fsCtrl.toggleFullscreen(), true);
          assert.strictEqual(webkitExitCalls, 1);
          assert.notStrictEqual(state.fullscreenFallbackTimer, null, 'Case C: non-Thenable webkitExitFullscreen must arm 300ms exit fallback timer');
          assert.strictEqual(fsCtrl.exitFullscreenSafely(), false, 'Case C: ESC while exit is in-flight before 300ms must be guarded');

          // Advance 300ms timeout (no OS exit event yet) -> lock released so F and ESC recover
          timers.runNext();
          assert.strictEqual(state.fullscreenFallbackTimer, null);
          assert.strictEqual(fsCtrl.toggleFullscreen(), true, 'Case C: after 300ms timeout, subsequent F must retry exitFullscreenSafely');
          assert.strictEqual(webkitExitCalls, 2);

          // Wait another 300ms timeout -> ESC (exitFullscreenSafely) also recovers cleanly
          timers.runNext();
          assert.strictEqual(fsCtrl.exitFullscreenSafely(), true, 'Case C: after 300ms timeout, subsequent ESC exitFullscreenSafely must succeed');
          assert.strictEqual(webkitExitCalls, 3);

          // Normal webkitfullscreenchange arrives before 300ms timeout -> clears exit timer and restores normal state
          assert.notStrictEqual(state.fullscreenFallbackTimer, null);
          mockDocument.webkitFullscreenElement = null;
          mockDocument.dispatchEvent('webkitfullscreenchange');
          assert.strictEqual(state.fullscreenFallbackTimer, null, 'Case C: normal webkitfullscreenchange must clear pending exit fallback timer');
          assert.strictEqual(state.isFullscreenMode, false);
          assert.strictEqual(state.isFullscreenPaddingZero, false);

          controller.closeViewer();
          overlayNode.requestFullscreen = origReq;
          mockDocument.exitFullscreen = origExit;
        }
      });
    });
  });
  console.log('✅ Test 44: DEFECT-09 autoFullscreen disable cancellation, Safari hijack defense & exit timeout recovery verified');

  console.log('\n🎉 ALL VIEWER IMMERSION UNIT TESTS PASSED! 🎉');
}

run().catch((err) => {
  console.error('❌ Viewer Immersion test failed:', err);
  process.exit(1);
});
