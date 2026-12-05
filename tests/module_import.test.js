// Unit test verifying direct imports from src/ modules
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SAFARI_RESOURCES_DIR = path.join(
  ROOT,
  'safari_extension/DisagallViewerSafari/DisagallViewerSafari Extension/Resources'
);
const EXTENSION_ASSETS = [
  'manifest.json',
  'background.js',
  'content.js',
  'content.css',
  'popup.html',
  'popup.js',
  'icon16.png',
  'icon48.png',
  'icon128.png',
];

async function run() {
  console.log('🧪 Starting Modular src/ Import & Unit Tests...');

  // 1. Test image_parser
  const imageParser = await import('../src/parser/image_parser.js');
  assert.strictEqual(
    imageParser.getCleanOriginalUrl('https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=123&s=thumb&type=view'),
    'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=123'
  );
  assert.strictEqual(imageParser.isDcIconOrUiAsset(null, 'https://nstatic.dcinside.com/dc/w/images/nik.gif'), true);
  assert.strictEqual(imageParser.isDcIconOrUiAsset(null, 'https://dcimg7.dcinside.co.kr/viewimage.php?id=hit&no=123'), false);
  console.log('✅ image_parser module functions verified');

  // 2. Test post_navigator
  const postNavigator = await import('../src/parser/post_navigator.js');
  assert.strictEqual(postNavigator.extractPostNo('https://gall.dcinside.com/board/view/?id=superheroes&no=12345'), '12345');
  assert.strictEqual(postNavigator.extractPostNo('https://m.dcinside.com/board/superheroes/67890'), '67890');
  console.log('✅ post_navigator module functions verified');

  // 3. Test recommend_parser
  const recommendParser = await import('../src/parser/recommend_parser.js');
  assert(recommendParser.RECOMMEND_BUTTON_SELECTORS.includes('button.btn_recom_up'));
  console.log('✅ recommend_parser module functions verified');

  // 4. DEFECT-01: Quick-launcher CSS & Safari Extension Resources bundle parity
  const contentCss = fs.readFileSync(path.join(ROOT, 'content.css'), 'utf8');
  assert(
    /#disagall-quick-launcher\s*\{[\s\S]*?position:\s*fixed;/.test(contentCss),
    'content.css must define #disagall-quick-launcher with fixed positioning'
  );
  assert(
    /#disagall-quick-launcher:hover\s*\{/.test(contentCss),
    'content.css must define #disagall-quick-launcher:hover styles'
  );

  const userscript = fs.readFileSync(path.join(ROOT, 'disagall_viewer.user.js'), 'utf8');
  assert(
    userscript.includes('#disagall-quick-launcher {') || userscript.includes('#disagall-quick-launcher{'),
    'disagall_viewer.user.js must include injected #disagall-quick-launcher CSS'
  );

  for (const asset of EXTENSION_ASSETS) {
    const rootAsset = fs.readFileSync(path.join(ROOT, asset));
    const safariAsset = fs.readFileSync(path.join(SAFARI_RESOURCES_DIR, asset));
    assert(
      rootAsset.equals(safariAsset),
      `Safari Extension Resources/${asset} must be synced identically with root ${asset}`
    );
  }
  console.log('✅ DEFECT-01 quick-launcher CSS and Safari Extension Resources parity verified');

  // 5. DEFECT-02 (1): background.js Safari callback sendMessage, lastError, TAB_ID_NONE, onInstalled removeAll
  {
    const backgroundCode = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');

    function loadBackground({ hasRemoveAll = true, sendMessageImpl, runtimeLastError = undefined }) {
      const events = { onInstalled: [], onClicked: [] };
      const calls = [];
      const createdOpts = [];
      const warnings = [];
      const chromeMock = {
        runtime: {
          lastError: runtimeLastError,
          onInstalled: { addListener: (fn) => events.onInstalled.push(fn) },
        },
        contextMenus: {
          ...(hasRemoveAll
            ? {
                removeAll: (cb) => {
                  calls.push('removeAll');
                  if (typeof cb === 'function') cb();
                },
              }
            : {}),
          create: (opts, cb) => {
            calls.push(`create:${opts.id}`);
            createdOpts.push(opts);
            if (typeof cb === 'function') cb();
          },
          onClicked: { addListener: (fn) => events.onClicked.push(fn) },
        },
        tabs: {
          sendMessage: sendMessageImpl,
        },
      };
      const sandbox = {
        chrome: chromeMock,
        console: {
          warn: (...args) => warnings.push(args.join(' ')),
          log: () => {},
          error: () => {},
        },
      };
      vm.createContext(sandbox);
      vm.runInContext(backgroundCode, sandbox);
      return { events, calls, createdOpts, warnings, chromeMock };
    }

    // 5A: onInstalled calls removeAll before create and checks lastError in create callback
    let getLastErrorCount = 0;
    const bgWithRemoveAll = loadBackground({
      hasRemoveAll: true,
      sendMessageImpl: () => undefined,
    });
    Object.defineProperty(bgWithRemoveAll.chromeMock.runtime, 'lastError', {
      get() {
        getLastErrorCount++;
        return { message: 'duplicate id' };
      },
      configurable: true,
    });
    bgWithRemoveAll.events.onInstalled[0]();
    assert.deepStrictEqual(
      bgWithRemoveAll.calls,
      ['removeAll', 'create:open_dc_photo_viewer'],
      'onInstalled must call contextMenus.removeAll before contextMenus.create'
    );
    assert(getLastErrorCount >= 1, 'onInstalled create callback must inspect chrome.runtime.lastError');
    assert.deepStrictEqual(
      Array.from(bgWithRemoveAll.createdOpts[0].documentUrlPatterns || []),
      ['https://*.dcinside.com/*'],
      'contextMenus.create must restrict documentUrlPatterns to DC Inside'
    );

    // 5B: onInstalled works when contextMenus.removeAll is unavailable
    const bgNoRemoveAll = loadBackground({
      hasRemoveAll: false,
      sendMessageImpl: () => undefined,
    });
    bgNoRemoveAll.events.onInstalled[0]();
    assert.deepStrictEqual(bgNoRemoveAll.calls, ['create:open_dc_photo_viewer']);

    // 5C: onClicked ignores TAB_ID_NONE (-1) and non-number tab.id; handles callback-based undefined return
    const sentMessages = [];
    const bgSafari = loadBackground({
      sendMessageImpl: (tabId, payload, cb) => {
        sentMessages.push({ tabId, payload, hasCb: typeof cb === 'function' });
        if (typeof cb === 'function') cb();
        return undefined;
      },
    });
    assert.doesNotThrow(() => {
      bgSafari.events.onClicked[0]({ menuItemId: 'open_dc_photo_viewer' }, { id: -1 });
      bgSafari.events.onClicked[0]({ menuItemId: 'open_dc_photo_viewer' }, { id: null });
      bgSafari.events.onClicked[0]({ menuItemId: 'open_dc_photo_viewer', srcUrl: 'https://img.test/1.jpg' }, { id: 0 });
    }, 'Safari undefined return from chrome.tabs.sendMessage must not throw TypeError');
    assert.strictEqual(sentMessages.length, 1, 'Only non-negative numeric tab.id (>= 0) may call sendMessage');
    assert.strictEqual(sentMessages[0].tabId, 0);
    assert.strictEqual(sentMessages[0].hasCb, true, 'sendMessage must pass callback for chrome.runtime.lastError');
    assert.strictEqual(bgSafari.warnings.length, 0);

    // 5D: lastError inside sendMessage callback logs console.warn
    bgSafari.chromeMock.runtime.lastError = { message: 'Receiving end does not exist' };
    bgSafari.events.onClicked[0]({ menuItemId: 'open_dc_photo_viewer' }, { id: 42 });
    assert.strictEqual(bgSafari.warnings.length, 1, 'chrome.runtime.lastError must trigger console.warn');

    // 5E: Promise-returning sendMessage rejection is also caught via .catch()
    const bgPromiseReject = loadBackground({
      sendMessageImpl: () => Promise.reject(new Error('Tab closed')),
    });
    bgPromiseReject.events.onClicked[0]({ menuItemId: 'open_dc_photo_viewer' }, { id: 7 });
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(bgPromiseReject.warnings.length, 1, 'Promise rejection from sendMessage must trigger console.warn');
    console.log('✅ DEFECT-02(1) background.js Safari sendMessage callback, lastError, TAB_ID_NONE & removeAll verified');
  }

  function createUserscriptVmHarness(
    userscriptCode,
    { url = 'https://gall.dcinside.com/board/view/?id=test&no=1', buildBody } = {}
  ) {
    const docListeners = { capture: {}, bubble: {} };
    const winListeners = {};
    const allElements = [];
    const alerts = [];

    function makeClassList(el) {
      const classes = new Set(el._initialClasses || []);
      el._classes = classes;
      return {
        add: (...names) => names.forEach((n) => classes.add(n)),
        remove: (...names) => names.forEach((n) => classes.delete(n)),
        toggle: (name, force) => {
          const next = force === undefined ? !classes.has(name) : Boolean(force);
          if (next) classes.add(name);
          else classes.delete(name);
          return next;
        },
        contains: (name) => classes.has(name),
      };
    }

    function matchesSingle(el, sel) {
      const s = sel.trim();
      if (!s || !el) return false;
      if (s.startsWith('#')) return el.id === s.slice(1);
      if (s.startsWith('.')) return el.classList.contains(s.slice(1));
      if (s.includes(' ')) {
        const parts = s.split(/\s+/);
        if (!matchesSingle(el, parts[parts.length - 1])) return false;
        let cur = el.parentElement;
        for (let i = parts.length - 2; i >= 0; i--) {
          while (cur && !matchesSingle(cur, parts[i])) cur = cur.parentElement;
          if (!cur) return false;
          cur = cur.parentElement;
        }
        return true;
      }
      return el.tagName === s.toUpperCase();
    }

    function matchesList(el, list) {
      return Boolean(list) && list.split(',').some((p) => matchesSingle(el, p));
    }

    function createEl(tag, id = '', classNames = []) {
      const attrs = {};
      const listeners = {};
      const el = {
        tagName: tag.toUpperCase(),
        id,
        _initialClasses: classNames,
        children: [],
        parentElement: null,
        style: {},
        dataset: {},
        src: '',
        currentSrc: '',
        alt: '',
        value: '24',
        textContent: '',
        title: '',
        naturalWidth: 1200,
        naturalHeight: 900,
        offsetHeight: 50,
        addEventListener: (ev, fn) => {
          if (!listeners[ev]) listeners[ev] = [];
          listeners[ev].push(fn);
        },
        setAttribute: (k, v) => {
          attrs[k] = String(v);
          if (k === 'id') el.id = String(v);
          if (k === 'href') el.href = String(v);
        },
        getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
        hasAttribute: (k) => Object.prototype.hasOwnProperty.call(attrs, k),
        appendChild: (c) => {
          c.parentElement = el;
          el.children.push(c);
          return c;
        },
        closest: (sel) => {
          let cur = el;
          while (cur) {
            if (matchesList(cur, sel)) return cur;
            cur = cur.parentElement;
          }
          return null;
        },
        querySelector: (sel) => {
          const stack = [...el.children];
          while (stack.length) {
            const node = stack.shift();
            if (matchesList(node, sel)) return node;
            stack.unshift(...node.children);
          }
          return null;
        },
        querySelectorAll: (sel) => {
          const out = [];
          const walk = (n) => {
            for (const c of n.children) {
              if (matchesList(c, sel)) out.push(c);
              walk(c);
            }
          };
          walk(el);
          return out;
        },
        matches: () => false,
        blur: () => {},
      };
      el.classList = makeClassList(el);
      allElements.push(el);
      return el;
    }

    const head = createEl('head');
    const body = createEl('body');
    if (typeof buildBody === 'function') buildBody({ body, createEl });

    const doc = {
      readyState: 'complete',
      activeElement: body,
      head,
      body,
      createElement: (tag) => {
        const node = createEl(tag);
        let htmlCache = '';
        Object.defineProperty(node, 'innerHTML', {
          get: () => htmlCache,
          set: (html) => {
            htmlCache = html;
            if (html.includes('disagall-header')) {
              const header = createEl('div', '', ['disagall-header']);
              for (const [t, id, cls] of [
                ['div', 'disagall-counter', ['disagall-counter']],
                ['div', 'disagall-info-badge', ['disagall-info-badge']],
                ['input', 'disagall-slider', ['disagall-slider']],
                ['span', 'disagall-slider-val', ['disagall-padding-val']],
                ['button', 'disagall-btn-recommend', ['disagall-btn']],
                ['button', 'disagall-btn-keep-nav', ['disagall-btn']],
                ['button', 'disagall-btn-fullscreen', ['disagall-btn']],
                ['button', 'disagall-close-btn', ['disagall-btn']],
              ]) header.appendChild(createEl(t, id, cls));
              const stage = createEl('div', 'disagall-stage', ['disagall-stage']);
              const wrapper = createEl('div', 'disagall-img-wrapper', ['disagall-img-wrapper']);
              wrapper.appendChild(createEl('img', 'disagall-main-img', ['disagall-img']));
              stage.appendChild(createEl('div', 'disagall-prev-btn', ['disagall-nav-btn']));
              stage.appendChild(createEl('div', 'disagall-loader', ['disagall-loader']));
              stage.appendChild(wrapper);
              stage.appendChild(createEl('div', 'disagall-next-btn', ['disagall-nav-btn']));
              node.appendChild(header);
              node.appendChild(stage);
              node.appendChild(createEl('div', 'disagall-toast', ['disagall-toast']));
              node.appendChild(createEl('div', '', ['disagall-footer']));
            }
          },
        });
        return node;
      },
      getElementById: (id) => allElements.find((el) => el.id === id) || null,
      querySelector: (sel) => allElements.find((el) => matchesList(el, sel)) || null,
      querySelectorAll: (sel) => allElements.filter((el) => matchesList(el, sel)),
      addEventListener: (ev, fn, useCapture = false) => {
        const b = useCapture ? docListeners.capture : docListeners.bubble;
        if (!b[ev]) b[ev] = [];
        b[ev].push(fn);
      },
    };
    const parsedUrl = new URL(url);
    const win = {
      innerWidth: 1280,
      innerHeight: 800,
      location: { protocol: parsedUrl.protocol, origin: parsedUrl.origin, href: url },
      addEventListener: (ev, fn) => {
        if (!winListeners[ev]) winListeners[ev] = [];
        winListeners[ev].push(fn);
      },
      removeEventListener: () => {},
    };
    const sandbox = {
      window: win,
      document: doc,
      Event: class { constructor(type) { this.type = type; } },
      Image: class {
        set src(v) {
          this._src = v;
          if (typeof this.onload === 'function') this.onload();
        }
        get src() { return this._src; }
      },
      requestAnimationFrame: () => 1,
      cancelAnimationFrame: () => {},
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      alert: (msg) => { alerts.push(msg); },
      GM_addStyle: () => {},
      GM_getValue: (_k, d) => d,
      GM_setValue: () => {},
      GM_registerMenuCommand: () => {},
      URL,
      console,
    };
    vm.createContext(sandbox);
    vm.runInContext(userscriptCode, sandbox);

    return {
      doc,
      win,
      alerts,
      getOverlay: () => doc.getElementById('disagall-viewer-overlay'),
      fireCaptureClick(target, props = {}) {
        let prevented = Boolean(props.defaultPrevented);
        let stopped = false;
        const ev = {
          type: 'click',
          target,
          button: 0,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
          ...props,
          get defaultPrevented() { return prevented; },
          preventDefault() { prevented = true; },
          stopPropagation() { stopped = true; },
        };
        (docListeners.capture.click || []).forEach((fn) => fn(ev));
        return { prevented, stopped };
      },
      fireWindowKeydown(props = {}) {
        let prevented = Boolean(props.defaultPrevented);
        let stopped = false;
        const ev = {
          type: 'keydown',
          target: body,
          repeat: false,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          ...props,
          get defaultPrevented() { return prevented; },
          preventDefault() { prevented = true; },
          stopPropagation() { stopped = true; },
        };
        (winListeners.keydown || []).forEach((fn) => fn(ev));
        return { prevented, stopped };
      },
    };
  }

  // 6. DEFECT-02 (2): Userscript <a>-wrapped image click interception & modifier/button/defaultPrevented guards
  {
    let postImg;
    const harness = createUserscriptVmHarness(userscript, {
      buildBody: ({ body, createEl }) => {
        const writeDiv = createEl('div', '', ['write_div']);
        const anchor = createEl('a');
        anchor.setAttribute('href', 'https://gall.dcinside.com/board/view/?id=test&no=999');
        postImg = createEl('img');
        postImg.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=777';
        postImg.setAttribute('src', postImg.src);
        anchor.appendChild(postImg);
        writeDiv.appendChild(anchor);
        body.appendChild(writeDiv);
      },
    });

    for (const bypassProps of [
      { defaultPrevented: true },
      { button: 1 },
      { button: 2 },
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
    ]) {
      const res = harness.fireCaptureClick(postImg, bypassProps);
      const overlay = harness.getOverlay();
      assert.strictEqual(
        Boolean(overlay && overlay.classList.contains('active')),
        false,
        `Click with ${JSON.stringify(bypassProps)} must NOT open viewer`
      );
      assert.strictEqual(res.stopped, false, `Bypassed click ${JSON.stringify(bypassProps)} must not stopPropagation`);
    }

    const leftClickRes = harness.fireCaptureClick(postImg, { button: 0 });
    const overlay = harness.getOverlay();
    assert(overlay && overlay.classList.contains('active'), 'Left-click on <a>-wrapped post image must open viewer');
    assert.strictEqual(leftClickRes.prevented, true, 'Left-click must call preventDefault() to stop <a> navigation');
    assert.strictEqual(leftClickRes.stopped, true, 'Left-click must call stopPropagation() when viewer opens');
    console.log('✅ DEFECT-02(2) userscript <a>-wrapped image click interception & guards verified');
  }

  // 7. DEFECT-02 (3): @grant GM.getValue/GM.setValue banner & storage_sync.js async GM.* fallback
  {
    assert(userscript.includes('// @grant        GM.getValue'), 'disagall_viewer.user.js must declare @grant GM.getValue');
    assert(userscript.includes('// @grant        GM.setValue'), 'disagall_viewer.user.js must declare @grant GM.setValue');

    const { CONFIG } = await import('../src/config.js');
    const { state } = await import('../src/state.js');
    const storageSync = await import('../src/controller/storage_sync.js');

    const origChrome = global.chrome;
    const origGmGet = global.GM_getValue;
    const origGmSet = global.GM_setValue;
    const origGm = global.GM;
    const origPadding = state.currentPadding;
    const origAutoFullscreen = state.autoFullscreen;

    try {
      delete global.chrome;
      delete global.GM_getValue;
      delete global.GM_setValue;

      const gmStore = {
        [CONFIG.STORAGE_KEY_PADDING]: 44,
        [CONFIG.STORAGE_KEY_AUTO_HIDE_UI]: false,
        [CONFIG.STORAGE_KEY_AUTO_FULLSCREEN]: true,
      };
      const setCalls = [];
      let autoHideSeen = null;

      storageSync.setStorageSyncCallbacks({
        onAutoHideChange: (v) => { autoHideSeen = v; },
        onAutoFullscreenChange: () => {},
        onRetroactiveAutoFullscreen: () => {},
        isOverlayActive: () => false,
      });

      global.GM = {
        getValue: (key, defVal) => Promise.resolve(Object.prototype.hasOwnProperty.call(gmStore, key) ? gmStore[key] : defVal),
        setValue: (key, val) => {
          setCalls.push([key, val]);
          return Promise.resolve();
        },
      };

      storageSync.loadInitialSettings();
      await new Promise((r) => setTimeout(r, 0));
      assert.strictEqual(state.currentPadding, 44, 'Async GM.getValue must load defaultPadding=44');
      assert.strictEqual(autoHideSeen, false, 'Async GM.getValue must load autoHideUi=false');
      assert.strictEqual(state.autoFullscreen, true, 'Async GM.getValue must load autoFullscreen=true');

      // Stale seq guard: slower #1 must not overwrite newer #2
      let resolveSlow;
      global.GM.getValue = (key, defVal) => {
        if (key === CONFIG.STORAGE_KEY_PADDING) {
          return new Promise((resolve) => { resolveSlow = resolve; });
        }
        return Promise.resolve(defVal);
      };
      storageSync.loadInitialSettings();
      global.GM.getValue = (key, defVal) => Promise.resolve(key === CONFIG.STORAGE_KEY_PADDING ? 60 : defVal);
      storageSync.loadInitialSettings();
      await new Promise((r) => setTimeout(r, 0));
      assert.strictEqual(state.currentPadding, 60);
      resolveSlow(12);
      await new Promise((r) => setTimeout(r, 0));
      assert.strictEqual(state.currentPadding, 60, 'Stale GM.getValue load must be ignored via initialSettingsLoadSeq');

      // Rejection in GM.getValue and GM.setValue must be swallowed silently without unhandled rejection
      global.GM = {
        getValue: () => Promise.reject(new Error('GM.getValue failed')),
        setValue: (key, val) => {
          setCalls.push([key, val]);
          return Promise.reject(new Error('GM.setValue failed'));
        },
      };
      storageSync.loadInitialSettings();
      state.currentPadding = 52;
      storageSync.persistPaddingSetting();
      await new Promise((r) => setTimeout(r, 10));
      assert.deepStrictEqual(setCalls, [[CONFIG.STORAGE_KEY_PADDING, 52]]);
    } finally {
      global.chrome = origChrome;
      global.GM_getValue = origGmGet;
      global.GM_setValue = origGmSet;
      if (origGm === undefined) delete global.GM;
      else global.GM = origGm;
      state.currentPadding = origPadding;
      state.autoFullscreen = origAutoFullscreen;
    }
    console.log('✅ DEFECT-02(3) @grant GM.getValue/GM.setValue & async storage_sync fallback verified');
  }

  // 8. REFACTOR-02: package.json metadata, CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS & userscript DOM null guards
  {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.strictEqual(pkg.license, 'MIT', 'package.json license must match LICENSE (MIT)');
    assert(
      typeof pkg.description === 'string' && pkg.description.trim().length > 0,
      'package.json description must be non-empty'
    );
    assert(
      !pkg.description.includes('![') && !pkg.description.includes('img.shields.io'),
      'package.json description must not contain README markdown badges'
    );

    const { CONFIG } = await import('../src/config.js');
    assert.strictEqual(
      CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS,
      1000,
      'CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS must be defined as 1000'
    );

    const viewerController = await import('../src/controller/viewer_controller.js');
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;
    const controllerDelays = [];
    try {
      global.setTimeout = (_fn, delay) => {
        controllerDelays.push(delay);
        return 123;
      };
      global.clearTimeout = () => {};
      viewerController.scheduleQuickLauncherFallback(() => {});
      assert.deepStrictEqual(
        controllerDelays,
        [CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS],
        'scheduleQuickLauncherFallback default delay must match CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS'
      );
      viewerController.clearQuickLauncherTimer();
    } finally {
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    }

    function runUserscriptNullDomCase({ hasDocumentElement }) {
      const appendedStyles = [];
      const fallbackDelays = [];
      const docEl = hasDocumentElement
        ? { appendChild: (el) => { appendedStyles.push(el); return el; } }
        : null;
      const docMock = {
        readyState: 'complete',
        head: null,
        documentElement: docEl,
        body: null,
        createElement: (tag) => ({ tagName: tag.toUpperCase(), textContent: '', innerHTML: '', style: {}, addEventListener: () => {} }),
        querySelector: () => ({ tagName: 'DIV' }),
        getElementById: () => null,
        addEventListener: () => {},
      };
      const winMock = {
        location: { protocol: 'https:', origin: 'https://gall.dcinside.com', href: 'https://gall.dcinside.com/board/view/?id=test&no=1' },
        addEventListener: () => {},
      };
      const sandbox = {
        window: winMock,
        document: docMock,
        setTimeout: (_fn, delay) => {
          fallbackDelays.push(delay);
          return 1;
        },
        clearTimeout: () => {},
        addEventListener: () => {},
        console,
      };
      vm.createContext(sandbox);
      assert.doesNotThrow(() => {
        vm.runInContext(userscript, sandbox);
      }, `Userscript startup must not throw when document.head=null, document.body=null, documentElement=${hasDocumentElement}`);
      return { appendedStyles, fallbackDelays };
    }

    const withDocEl = runUserscriptNullDomCase({ hasDocumentElement: true });
    assert.strictEqual(
      withDocEl.appendedStyles.length,
      1,
      'Style element must fall back to document.documentElement when document.head is null'
    );
    assert(
      withDocEl.fallbackDelays.includes(CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS),
      'Userscript must schedule quick launcher fallback with CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS'
    );

    const withoutDocEl = runUserscriptNullDomCase({ hasDocumentElement: false });
    assert.strictEqual(withoutDocEl.appendedStyles.length, 0);
    console.log('✅ REFACTOR-02 package.json metadata, CONFIG constant & userscript DOM null guards verified');
  }

  // 9. Chrome Web Store Purple Potassium guard: manifest.json must request only actively used permissions
  {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
    assert.deepStrictEqual(
      manifest.permissions,
      ['contextMenus', 'storage'],
      'manifest.json must request only actively used permissions (contextMenus, storage) without unused activeTab'
    );
    assert.strictEqual(
      manifest.permissions.includes('activeTab'),
      false,
      'manifest.json must not request unused activeTab permission'
    );
    assert.deepStrictEqual(
      manifest.content_scripts[0].matches,
      ['https://*.dcinside.com/*'],
      'manifest.json content_scripts matches must be deduplicated to https://*.dcinside.com/*'
    );
    console.log('✅ Manifest least-privilege permissions (contextMenus, storage; no activeTab) & matches verified');
  }

  // 10. DEFECT-03: Non-post thumbnails & text-only outer links must not be hijacked; post body <a><img></a> still opens viewer
  {
    // 10A: Non-post page (no post body container)
    let listThumbImg;
    const nonPostHarness = createUserscriptVmHarness(userscript, {
      url: 'https://www.dcinside.com/',
      buildBody: ({ body, createEl }) => {
        const listWrap = createEl('div', '', ['thumb_list']);
        const anchor = createEl('a');
        anchor.setAttribute('href', 'https://gall.dcinside.com/board/view/?id=hit&no=101');
        listThumbImg = createEl('img');
        listThumbImg.src = 'https://dccdn11.dcinside.co.kr/viewimage.php?id=hit&no=101';
        listThumbImg.setAttribute('src', listThumbImg.src);
        anchor.appendChild(listThumbImg);
        listWrap.appendChild(anchor);
        body.appendChild(listWrap);
      },
    });
    const nonPostClick = nonPostHarness.fireCaptureClick(listThumbImg, { button: 0 });
    assert.strictEqual(nonPostClick.prevented, false, 'Non-post thumbnail click must not call preventDefault()');
    assert.strictEqual(nonPostClick.stopped, false, 'Non-post thumbnail click must not call stopPropagation()');
    assert.strictEqual(nonPostHarness.alerts.length, 0, 'Non-post thumbnail click must not trigger alert()');
    assert.strictEqual(
      Boolean(nonPostHarness.getOverlay() && nonPostHarness.getOverlay().classList.contains('active')),
      false,
      'Non-post thumbnail click must not open viewer'
    );
    nonPostHarness.fireWindowKeydown({ key: 'v', code: 'KeyV' });
    nonPostHarness.fireWindowKeydown({ key: 'V', code: 'KeyV' });
    assert.strictEqual(nonPostHarness.alerts.length, 0, 'Global V shortcut on non-post page must not trigger alert()');
    assert.strictEqual(
      Boolean(nonPostHarness.getOverlay() && nonPostHarness.getOverlay().classList.contains('active')),
      false,
      'Global V shortcut on non-post page must not open viewer'
    );

    // 10B: Text-only post (.write_div with 0 images) + click on outer <a><img></a>
    let outerImg;
    const textOnlyHarness = createUserscriptVmHarness(userscript, {
      url: 'https://gall.dcinside.com/board/view/?id=test&no=202',
      buildBody: ({ body, createEl }) => {
        const writeDiv = createEl('div', '', ['write_div']);
        const paragraph = createEl('p');
        paragraph.textContent = '텍스트만 있는 게시글';
        writeDiv.appendChild(paragraph);
        body.appendChild(writeDiv);

        const outerPromo = createEl('div', '', ['promo_banner']);
        const outerAnchor = createEl('a');
        outerAnchor.setAttribute('href', 'https://gall.dcinside.com/board/view/?id=promo&no=303');
        outerImg = createEl('img');
        outerImg.src = 'https://dccdn11.dcinside.co.kr/viewimage.php?id=promo&no=303';
        outerImg.setAttribute('src', outerImg.src);
        outerAnchor.appendChild(outerImg);
        outerPromo.appendChild(outerAnchor);
        body.appendChild(outerPromo);
      },
    });
    const outerClick = textOnlyHarness.fireCaptureClick(outerImg, { button: 0 });
    assert.strictEqual(outerClick.prevented, false, 'Outer <a><img></a> click on text-only post must not call preventDefault()');
    assert.strictEqual(outerClick.stopped, false, 'Outer <a><img></a> click on text-only post must not call stopPropagation()');
    assert.strictEqual(textOnlyHarness.alerts.length, 0, 'Outer <a><img></a> click on text-only post must not trigger alert()');
    assert.strictEqual(
      Boolean(textOnlyHarness.getOverlay() && textOnlyHarness.getOverlay().classList.contains('active')),
      false,
      'Outer <a><img></a> click on text-only post must not open viewer'
    );

    // 10C: Post body .write_div internal <a><img></a> click still opens viewer & prevents navigation
    let innerImg;
    const postBodyHarness = createUserscriptVmHarness(userscript, {
      url: 'https://gall.dcinside.com/board/view/?id=test&no=404',
      buildBody: ({ body, createEl }) => {
        const writeDiv = createEl('div', '', ['write_div']);
        const innerAnchor = createEl('a');
        innerAnchor.setAttribute('href', 'https://gall.dcinside.com/board/view/?id=test&no=404');
        innerImg = createEl('img');
        innerImg.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=404';
        innerImg.setAttribute('src', innerImg.src);
        innerAnchor.appendChild(innerImg);
        writeDiv.appendChild(innerAnchor);
        body.appendChild(writeDiv);
      },
    });
    const innerClick = postBodyHarness.fireCaptureClick(innerImg, { button: 0 });
    assert.strictEqual(postBodyHarness.alerts.length, 0, 'Post body image click must not trigger alert()');
    assert(
      postBodyHarness.getOverlay() && postBodyHarness.getOverlay().classList.contains('active'),
      'Post body .write_div <a><img></a> click must open viewer'
    );
    assert.strictEqual(innerClick.prevented, true, 'Post body <a><img></a> click must call preventDefault()');
    assert.strictEqual(innerClick.stopped, true, 'Post body <a><img></a> click must call stopPropagation()');
    console.log('✅ DEFECT-03 non-post & text-only outer link preservation and post body viewer open verified');
  }

  // 11. DEFECT-04: background.js registers chrome.runtime.onStartup to restore context menu on Safari restart
  {
    const backgroundCode = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');

    function runBackgroundStartupProbe(onStartupMode) {
      const listeners = { onInstalled: [], onStartup: [], onClicked: [] };
      const calls = [];
      const createdOpts = [];
      let lastErrorReads = 0;

      const runtimeMock = {
        onInstalled: { addListener: (fn) => listeners.onInstalled.push(fn) },
      };
      Object.defineProperty(runtimeMock, 'lastError', {
        get() {
          lastErrorReads += 1;
          return { message: 'mock lastError' };
        },
        configurable: true,
      });
      if (onStartupMode === 'present') {
        runtimeMock.onStartup = { addListener: (fn) => listeners.onStartup.push(fn) };
      } else if (onStartupMode === 'noAddListener') {
        runtimeMock.onStartup = {};
      }

      const sandbox = {
        chrome: {
          runtime: runtimeMock,
          contextMenus: {
            removeAll: (cb) => {
              calls.push('removeAll');
              if (typeof cb === 'function') cb();
            },
            create: (opts, cb) => {
              calls.push(`create:${opts.id}`);
              createdOpts.push(opts);
              if (typeof cb === 'function') cb();
            },
            onClicked: { addListener: (fn) => listeners.onClicked.push(fn) },
          },
          tabs: { sendMessage: () => undefined },
        },
        console,
      };
      vm.createContext(sandbox);
      vm.runInContext(backgroundCode, sandbox);
      return {
        listeners,
        calls,
        createdOpts,
        getLastErrorReads: () => lastErrorReads,
      };
    }

    // 11A: onStartup listener registered alongside onInstalled and restores menu cleanly
    const withStartup = runBackgroundStartupProbe('present');
    assert.strictEqual(withStartup.listeners.onInstalled.length, 1, 'onInstalled listener must be registered');
    assert.strictEqual(withStartup.listeners.onStartup.length, 1, 'onStartup listener must be registered');
    withStartup.listeners.onStartup[0]();
    assert.deepStrictEqual(
      withStartup.calls,
      ['removeAll', 'create:open_dc_photo_viewer'],
      'onStartup must call contextMenus.removeAll before recreating open_dc_photo_viewer'
    );
    assert(withStartup.getLastErrorReads() >= 2, 'onStartup removeAll & create callbacks must check lastError');
    assert.strictEqual(withStartup.createdOpts[0].id, 'open_dc_photo_viewer');
    assert.deepStrictEqual(
      Array.from(withStartup.createdOpts[0].documentUrlPatterns || []),
      ['https://*.dcinside.com/*']
    );

    // 11B: Missing chrome.runtime.onStartup (undefined / no addListener) must not throw
    for (const mode of ['undefined', 'noAddListener']) {
      assert.doesNotThrow(() => {
        const res = runBackgroundStartupProbe(mode);
        assert.strictEqual(res.listeners.onInstalled.length, 1);
        assert.strictEqual(res.listeners.onStartup.length, 0);
        res.listeners.onInstalled[0]();
        assert.deepStrictEqual(res.calls, ['removeAll', 'create:open_dc_photo_viewer']);
      }, `background.js must not throw when chrome.runtime.onStartup is ${mode}`);
    }
    console.log('✅ DEFECT-04 background.js chrome.runtime.onStartup registration & missing-API guard verified');
  }

  console.log('🎉 ALL MODULAR IMPORT TESTS PASSED SUCCESSFULLY! 🎉');
}

run().catch((err) => {
  console.error('❌ Modular test failed:', err);
  process.exit(1);
});
