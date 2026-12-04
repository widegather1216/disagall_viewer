// Unit & Regression tests for core-viewer (Disagall Viewer)
const assert = require('assert');
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function createMockDom() {
  const docListeners = { capture: {}, bubble: {} };
  const winListeners = {};
  const allElements = [];

  function matchesSingleSelector(el, sel) {
    const s = sel.trim();
    if (!s || !el) return false;
    if (s.startsWith('#')) {
      return el.id === s.slice(1);
    }
    if (s.startsWith('.')) {
      return el.classList.contains(s.slice(1));
    }
    if (s.startsWith('[') && s.endsWith(']')) {
      const attrMatch = s.match(/^\[([^\]*="$]+)\*="([^"]+)"\]$/);
      if (attrMatch) {
        const [, attr, needle] = attrMatch;
        const val = attr === 'id'
          ? el.id
          : attr === 'class'
            ? Array.from(el._classes || el._initialClasses || []).join(' ')
            : el.getAttribute(attr);
        return typeof val === 'string' && val.includes(needle);
      }
      return false;
    }
    if (s.includes(' ')) {
      const parts = s.trim().split(/\s+/);
      const last = parts[parts.length - 1];
      if (!matchesSingleSelector(el, last)) return false;
      let cur = el.parentElement;
      for (let i = parts.length - 2; i >= 0; i--) {
        while (cur && !matchesSingleSelector(cur, parts[i])) {
          cur = cur.parentElement;
        }
        if (!cur) return false;
        cur = cur.parentElement;
      }
      return true;
    }
    return el.tagName === s.toUpperCase();
  }

  function matchesSelectorList(el, selectorList) {
    if (!selectorList) return false;
    return selectorList.split(',').some((part) => matchesSingleSelector(el, part));
  }

  function createClassList(el) {
    const classes = new Set(el._initialClasses || []);
    el._classes = classes;
    return {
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
    };
  }

  function createElement(tagName, id = '', classNames = []) {
    const elListeners = {};
    const attrs = {};
    const el = {
      tagName: tagName.toUpperCase(),
      id,
      _initialClasses: classNames,
      _listeners: elListeners,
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
        if (!elListeners[ev]) elListeners[ev] = [];
        elListeners[ev].push(fn);
      },
      dispatchEvent: (evObj) => {
        const ev = typeof evObj === 'string' ? { type: evObj } : evObj;
        let stopped = false;
        const origStop = ev.stopPropagation;
        ev.stopPropagation = () => {
          stopped = true;
          if (typeof origStop === 'function') origStop.call(ev);
        };
        if (!ev.target) ev.target = el;
        let cur = el;
        while (cur && !stopped) {
          (cur._listeners?.[ev.type] || []).forEach((fn) => fn(ev));
          cur = ev.bubbles ? cur.parentElement : null;
        }
      },
      setAttribute: (k, v) => {
        attrs[k] = String(v);
        if (k === 'id') el.id = String(v);
      },
      getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
      hasAttribute: (k) => Object.prototype.hasOwnProperty.call(attrs, k),
      appendChild: (child) => {
        child.parentElement = el;
        el.children.push(child);
        return child;
      },
      closest: (selectorList) => {
        let cur = el;
        while (cur) {
          if (matchesSelectorList(cur, selectorList)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelector: (selectorList) => {
        const found = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (matchesSelectorList(child, selectorList)) found.push(child);
            walk(child);
          }
        };
        walk(el);
        return found[0] || null;
      },
      querySelectorAll: (selectorList) => {
        const found = [];
        const walk = (node) => {
          for (const child of node.children) {
            if (matchesSelectorList(child, selectorList)) found.push(child);
            walk(child);
          }
        };
        walk(el);
        return found;
      },
      blur: () => {},
      matches: () => false,
    };
    el.classList = createClassList(el);
    allElements.push(el);
    return el;
  }

  const head = createElement('head');
  const body = createElement('body');
  body.style.overflow = 'auto';

  const doc = {
    readyState: 'complete',
    activeElement: body,
    head,
    body,
    createElement: (tag) => {
      const node = createElement(tag);
      let htmlCache = '';
      Object.defineProperty(node, 'innerHTML', {
        get: () => htmlCache,
        set: (html) => {
          htmlCache = html;
          if (html.includes('disagall-header')) {
            const header = createElement('div', '', ['disagall-header']);
            const counter = createElement('div', 'disagall-counter', ['disagall-counter']);
            const infoBadge = createElement('div', 'disagall-info-badge', ['disagall-info-badge']);
            const slider = createElement('input', 'disagall-slider', ['disagall-slider']);
            const sliderVal = createElement('span', 'disagall-slider-val', ['disagall-padding-val']);
            const recBtn = createElement('button', 'disagall-btn-recommend', ['disagall-btn']);
            const fsBtn = createElement('button', 'disagall-btn-fullscreen', ['disagall-btn']);
            const closeBtn = createElement('button', 'disagall-close-btn', ['disagall-btn']);
            header.appendChild(counter);
            header.appendChild(infoBadge);
            header.appendChild(slider);
            header.appendChild(sliderVal);
            header.appendChild(recBtn);
            header.appendChild(fsBtn);
            header.appendChild(closeBtn);

            const stage = createElement('div', 'disagall-stage', ['disagall-stage']);
            const prevBtn = createElement('div', 'disagall-prev-btn', ['disagall-nav-btn']);
            const loader = createElement('div', 'disagall-loader', ['disagall-loader']);
            const wrapper = createElement('div', 'disagall-img-wrapper', ['disagall-img-wrapper']);
            const mainImg = createElement('img', 'disagall-main-img', ['disagall-img']);
            const nextBtn = createElement('div', 'disagall-next-btn', ['disagall-nav-btn']);
            wrapper.appendChild(mainImg);
            stage.appendChild(prevBtn);
            stage.appendChild(loader);
            stage.appendChild(wrapper);
            stage.appendChild(nextBtn);

            const toast = createElement('div', 'disagall-toast', ['disagall-toast']);
            const footer = createElement('div', '', ['disagall-footer']);
            node.appendChild(header);
            node.appendChild(stage);
            node.appendChild(toast);
            node.appendChild(footer);
          }
        },
      });
      return node;
    },
    getElementById: (id) => allElements.find((el) => el.id === id) || null,
    querySelector: (selectorList) => allElements.find((el) => matchesSelectorList(el, selectorList)) || null,
    querySelectorAll: (selectorList) => allElements.filter((el) => matchesSelectorList(el, selectorList)),
    addEventListener: (ev, fn, useCapture = false) => {
      const bucket = useCapture ? docListeners.capture : docListeners.bubble;
      if (!bucket[ev]) bucket[ev] = [];
      bucket[ev].push(fn);
    },
    dispatchClick: (target) => {
      const ev = {
        type: 'click',
        target,
        preventDefault() {},
        stopPropagation() {},
      };
      (docListeners.capture.click || []).forEach((fn) => fn(ev));
      if (target && typeof target.dispatchEvent === 'function') {
        target.dispatchEvent(ev);
      }
      (docListeners.bubble.click || []).forEach((fn) => fn(ev));
    },
    dispatchContextMenu: (target) => {
      const ev = {
        type: 'contextmenu',
        target,
        preventDefault() {},
        stopPropagation() {},
      };
      (docListeners.capture.contextmenu || []).forEach((fn) => fn(ev));
      (docListeners.bubble.contextmenu || []).forEach((fn) => fn(ev));
    },
  };

  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    location: { protocol: 'https:', origin: 'https://gall.dcinside.com', href: 'https://gall.dcinside.com/board/view/?id=test&no=1' },
    addEventListener: (ev, fn) => {
      if (!winListeners[ev]) winListeners[ev] = [];
      winListeners[ev].push(fn);
    },
    removeEventListener: (ev, fn) => {
      if (!winListeners[ev]) return;
      winListeners[ev] = winListeners[ev].filter((item) => item !== fn);
    },
    dispatchEvent: (evObj) => {
      const ev = typeof evObj === 'string' ? { type: evObj } : evObj;
      (winListeners[ev.type] || []).slice().forEach((fn) => fn(ev));
    },
    getListenerCount: (ev) => (winListeners[ev] || []).length,
    hasListener: (ev, fn) => Boolean(fn && (winListeners[ev] || []).includes(fn)),
  };

  return { doc, win, body, createElement };
}

async function bundleUserscript() {
  const result = await esbuild.build({
    entryPoints: [path.join(ROOT, 'src/userscript.js')],
    bundle: true,
    format: 'iife',
    target: ['chrome100', 'firefox100', 'safari15'],
    define: { __INJECTED_CSS__: JSON.stringify('') },
    write: false,
  });
  return result.outputFiles[0].text;
}

async function run() {
  console.log('🧪 Starting Core Viewer Unit & Regression Tests...\n');

  // Test 1 (DEFECT-01 Parser layer): #disagall-viewer-overlay images must be excluded by isPostBodyImage
  {
    const imageParser = await import('../src/parser/image_parser.js');
    const { body, createElement } = createMockDom();
    const overlay = createElement('div', 'disagall-viewer-overlay', ['active']);
    const mainImg = createElement('img', 'disagall-main-img', ['disagall-img']);
    mainImg.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=999';
    overlay.appendChild(mainImg);
    body.appendChild(overlay);

    assert.strictEqual(
      imageParser.isPostBodyImage(mainImg),
      false,
      'DEFECT-01: #disagall-main-img inside #disagall-viewer-overlay must not be classified as post body image'
    );
    console.log('✅ Test 1: DEFECT-01 parser exclusion (#disagall-viewer-overlay) verified');
  }

  // Test 2 (DEFECT-01 Controller layer): repeated openViewer() while active must preserve previousBodyOverflow
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const postImg = dom.createElement('img');
    postImg.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=101';
    writeDiv.appendChild(postImg);
    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      // Reset cached elements for clean test run
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';

      const controller = await import('../src/controller/viewer_controller.js');
      dom.body.style.overflow = 'auto';

      controller.openViewer();
      assert.strictEqual(dom.body.style.overflow, 'hidden');
      assert.strictEqual(state.previousBodyOverflow, 'auto');

      // Simulate duplicate openViewer() while already active
      controller.openViewer();
      assert.strictEqual(
        state.previousBodyOverflow,
        'auto',
        'DEFECT-01: duplicate openViewer() while active must not overwrite previousBodyOverflow with "hidden"'
      );

      controller.closeViewer();
      assert.strictEqual(
        dom.body.style.overflow,
        'auto',
        'DEFECT-01: closeViewer() must restore original body.style.overflow ("auto") after duplicate openViewer()'
      );
      console.log('✅ Test 2: DEFECT-01 openViewer() active guard & body overflow restoration verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 3 (DEFECT-01 Userscript capture click re-entry & non-Element target guard)
  {
    const userscriptCode = await bundleUserscript();
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const postImg = dom.createElement('img');
    postImg.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=202';
    writeDiv.appendChild(postImg);
    dom.body.appendChild(writeDiv);
    dom.body.style.overflow = 'scroll';

    const sandbox = {
      window: dom.win,
      document: dom.doc,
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
      alert: () => {},
      GM_addStyle: () => {},
      GM_getValue: (_k, def) => def,
      GM_setValue: () => {},
      GM_registerMenuCommand: () => {},
      URL,
      console,
    };
    vm.createContext(sandbox);
    vm.runInContext(userscriptCode, sandbox);

    // Clicking a non-Element target (no .closest) must not throw TypeError
    dom.doc.dispatchClick({ tagName: undefined });

    // First click on post body image opens viewer
    dom.doc.dispatchClick(postImg);
    const overlay = dom.doc.getElementById('disagall-viewer-overlay');
    const mainImg = dom.doc.getElementById('disagall-main-img');
    assert(overlay && overlay.classList.contains('active'), 'Viewer must open on post body image click');
    assert.strictEqual(dom.body.style.overflow, 'hidden');

    // Track if showImage/loader resets on re-click inside overlay
    const loader = dom.doc.getElementById('disagall-loader');
    loader.style.display = 'none';
    let srcWrites = 0;
    let currentSrcVal = mainImg.src;
    Object.defineProperty(mainImg, 'src', {
      get: () => currentSrcVal,
      set: (v) => {
        srcWrites++;
        currentSrcVal = v;
      },
      configurable: true,
    });

    // Click inside #disagall-viewer-overlay on #disagall-main-img (e.g. double-click / drag end)
    dom.doc.dispatchClick(mainImg);
    assert.strictEqual(
      srcWrites,
      0,
      'DEFECT-01: clicking #disagall-main-img inside overlay must NOT re-trigger openViewer()/showImage()'
    );

    // Close viewer via close button and ensure scroll is restored to 'scroll'
    const closeBtn = dom.doc.getElementById('disagall-close-btn');
    closeBtn.dispatchEvent({ type: 'click', preventDefault() {}, stopPropagation() {} });
    assert.strictEqual(overlay.classList.contains('active'), false, 'Viewer must close on close button click');
    assert.strictEqual(
      dom.body.style.overflow,
      'scroll',
      'DEFECT-01: body.style.overflow must restore to "scroll" after clicking #disagall-main-img and closing'
    );
    console.log('✅ Test 3: DEFECT-01 userscript capture click guard & non-Element safety verified');
  }

  // Test 4 (DEFECT-02): stale tempImg.onload/onerror must not overwrite newer navigation or closed viewer
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const img1 = dom.createElement('img');
    img1.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=101';
    img1.alt = 'First';
    const img2 = dom.createElement('img');
    img2.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=102';
    img2.alt = 'Second';
    writeDiv.appendChild(img1);
    writeDiv.appendChild(img2);
    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    const pendingImages = [];
    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    global.Image = class {
      set src(v) {
        this._src = v;
        pendingImages.push(this);
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.zoom.scale = 1.0;

      const controller = await import('../src/controller/viewer_controller.js');
      controller.openViewer();
      assert.strictEqual(pendingImages.length, 1);

      // Rapidly navigate to 2nd image before 1st tempImg settles
      controller.navigate(1);
      assert.strictEqual(pendingImages.length, 2);
      assert.strictEqual(state.elements.counterEl.textContent, '2 / 2');

      // Fast 2nd image finishes first
      pendingImages[1].onload();
      assert.strictEqual(state.elements.mainImgEl.src, img2.src);
      assert.strictEqual(state.elements.loaderEl.style.display, 'none');

      // Slow 1st image settles late -> must be discarded!
      pendingImages[0].onload();
      assert.strictEqual(
        state.elements.mainImgEl.src,
        img2.src,
        'DEFECT-02: stale tempImg.onload from previous index must not overwrite current mainImgEl.src'
      );
      assert.strictEqual(state.elements.counterEl.textContent, '2 / 2');

      // Navigate back to 1st image, then close viewer before tempImg settles
      controller.navigate(-1);
      assert.strictEqual(pendingImages.length, 3);
      assert.strictEqual(state.elements.loaderEl.style.display, 'flex');
      assert.strictEqual(state.elements.mainImgEl.style.opacity, '0');

      controller.closeViewer();
      pendingImages[2].onerror();
      assert.strictEqual(
        state.elements.mainImgEl.src,
        img2.src,
        'DEFECT-02: tempImg.onerror firing after closeViewer() must not mutate mainImgEl.src'
      );
      assert.strictEqual(
        state.elements.mainImgEl.style.opacity,
        '0',
        'DEFECT-02: tempImg callback after closeViewer() must not reveal mainImgEl'
      );

      // Reopen viewer at index 0, close before settling, reopen at index 1, and ensure pre-close onload cannot leak
      controller.openViewer(img1.src);
      assert.strictEqual(pendingImages.length, 4);
      controller.closeViewer();

      controller.openViewer(img2.src);
      assert.strictEqual(pendingImages.length, 5);
      pendingImages[4].onload();
      pendingImages[3].onload();
      assert.strictEqual(
        state.elements.mainImgEl.src,
        img2.src,
        'DEFECT-02: pre-close tempImg callback must not leak into reopened viewer session'
      );
      controller.closeViewer();
      console.log('✅ Test 4: DEFECT-02 stale tempImg.onload/onerror & closeViewer race defense verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 5 (DEFECT-02): onerror fallback with initially uncached naturalWidth=0 must refit on mainImgEl load
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const img1 = dom.createElement('img');
    img1.src = 'https://dcimg7.dcinside.co.kr/fallback_1.jpg';
    img1.setAttribute('data-original', 'https://dcimg7.dcinside.co.kr/original_1.jpg');
    img1.alt = 'Uncached Fallback';
    const img2 = dom.createElement('img');
    img2.src = 'https://dcimg7.dcinside.co.kr/fallback_2.jpg';
    img2.alt = 'Second';
    writeDiv.appendChild(img1);
    writeDiv.appendChild(img2);
    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    const pendingImages = [];
    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    global.Image = class {
      set src(v) {
        this._src = v;
        pendingImages.push(this);
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.zoom.scale = 1.0;

      const controller = await import('../src/controller/viewer_controller.js');
      controller.openViewer();

      const { mainImgEl, infoBadgeEl } = state.elements;
      // Simulate uncached image: naturalWidth/naturalHeight are 0 when src is assigned
      mainImgEl.naturalWidth = 0;
      mainImgEl.naturalHeight = 0;
      infoBadgeEl.textContent = '화면 맞춤';

      pendingImages[0].onerror();
      assert.strictEqual(mainImgEl.src, img1.src, 'onerror must fall back to original img.src');
      assert.strictEqual(infoBadgeEl.textContent, '화면 맞춤', 'Before load, naturalWidth=0 returns early');

      // Browser finishes loading fallbackSrc into mainImgEl
      mainImgEl.naturalWidth = 800;
      mainImgEl.naturalHeight = 1600;
      mainImgEl.dispatchEvent({ type: 'load', preventDefault() {}, stopPropagation() {} });

      assert.strictEqual(
        infoBadgeEl.textContent,
        '세로 사진 (800x1600)',
        'DEFECT-02: mainImgEl load event must re-run applyFittingAndPadding() for uncached fallback URL'
      );
      assert.strictEqual(mainImgEl.classList.contains('portrait'), true);
      assert(mainImgEl.style.maxWidth && mainImgEl.style.maxHeight, 'Fallback image dimensions must be fitted');

      // Stale mainImgEl load event after navigating to next image must be ignored
      controller.navigate(1);
      mainImgEl.naturalWidth = 2000;
      mainImgEl.naturalHeight = 1000;
      mainImgEl.dispatchEvent({ type: 'load', preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        infoBadgeEl.textContent,
        '세로 사진 (800x1600)',
        'DEFECT-02: stale mainImgEl load during next pending tempImg must not refit old dimensions'
      );

      controller.closeViewer();
      console.log('✅ Test 5: DEFECT-02 onerror uncached fallback refit & stale load guard verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 6 (DEFECT-03): Releasing zoom pan drag outside mainImgEl must NOT close viewer as backdrop click,
  // while subsequent genuine backdrop clicks still close the viewer.
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const img1 = dom.createElement('img');
    img1.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=301';
    const img2 = dom.createElement('img');
    img2.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=302';
    writeDiv.appendChild(img1);
    writeDiv.appendChild(img2);
    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.zoom.scale = 1.0;
      state.zoom.panX = 0;
      state.zoom.panY = 0;
      state.zoom.isDragging = false;
      state.zoom.pendingDragRelease = false;
      state.zoom.suppressNextBackdropClick = false;
      if (state.zoom.suppressClickTimer !== null) {
        clearTimeout(state.zoom.suppressClickTimer);
        state.zoom.suppressClickTimer = null;
      }

      const controller = await import('../src/controller/viewer_controller.js');
      controller.openViewer();

      const overlay = dom.doc.getElementById('disagall-viewer-overlay');
      const stage = dom.doc.getElementById('disagall-stage');
      const wrapper = dom.doc.getElementById('disagall-img-wrapper');
      const mainImg = dom.doc.getElementById('disagall-main-img');
      assert.strictEqual(overlay.classList.contains('active'), true);

      // 6.1 Zoom in > 1.0, start drag on mainImg, move, release on stage -> synthetic click on stage must NOT close viewer
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      assert(state.zoom.scale > 1.0, 'Wheel zoom must increase scale > 1.0');

      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 100, clientY: 100, preventDefault() {} });
      assert.strictEqual(state.zoom.isDragging, true);
      dom.win.dispatchEvent({ type: 'mousemove', clientX: 160, clientY: 140 });
      dom.win.dispatchEvent({ type: 'mouseup', clientX: 160, clientY: 140 });
      assert.strictEqual(state.zoom.isDragging, false);

      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        true,
        'DEFECT-03: Drag release outside zoomed image (#disagall-stage click) must NOT close viewer'
      );

      // 6.2 Subsequent genuine click on #disagall-stage without dragging MUST close viewer
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        false,
        'DEFECT-03: Genuine backdrop click after drag must still close viewer'
      );

      // 6.3 Reopen, zoom, drag, release on #disagall-img-wrapper -> must NOT close; then genuine wrapper click MUST close
      controller.openViewer();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 50, clientY: 50, preventDefault() {} });
      dom.win.dispatchEvent({ type: 'mouseup', clientX: 20, clientY: 20 });
      wrapper.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        true,
        'DEFECT-03: Drag release on #disagall-img-wrapper must NOT close viewer'
      );

      wrapper.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        false,
        'DEFECT-03: Subsequent genuine click on #disagall-img-wrapper must close viewer'
      );

      // 6.4 Reopen, zoom, drag, release on mainImg itself (click target=mainImg) -> subsequent genuine stage click MUST still close
      controller.openViewer();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 10, clientY: 10, preventDefault() {} });
      dom.win.dispatchEvent({ type: 'mouseup', clientX: 15, clientY: 15 });
      mainImg.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlay.classList.contains('active'), true);

      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        false,
        'DEFECT-03: Click on mainImg after drag must consume suppression so next backdrop click closes viewer'
      );

      // 6.5 Reopen, zoom, drag, release outside overlay (no click reaches overlay) -> after macrotask turn, backdrop click MUST close
      controller.openViewer();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 10, clientY: 10, preventDefault() {} });
      dom.win.dispatchEvent({ type: 'mouseup', clientX: 9999, clientY: 9999 });
      await new Promise((resolve) => setTimeout(resolve, 10));
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        false,
        'DEFECT-03: Suppression flag must auto-expire if mouseup occurred outside overlay without reaching backdrop click'
      );

      // 6.6 Non-left mouseup (e.button === 2) during left drag must NOT terminate drag or consume suppression early
      controller.openViewer();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 20, clientY: 20, preventDefault() {} });
      dom.win.dispatchEvent({ type: 'mouseup', button: 2, clientX: 30, clientY: 30 });
      assert.strictEqual(state.zoom.isDragging, true, 'DEFECT-03: Right-click mouseup must not cancel left-click drag');
      await new Promise((resolve) => setTimeout(resolve, 10));
      dom.win.dispatchEvent({ type: 'mouseup', button: 0, clientX: 200, clientY: 200 });
      assert.strictEqual(state.zoom.isDragging, false);
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        true,
        'DEFECT-03: Left-click drag release on stage after right-click interference must still suppress backdrop close'
      );
      controller.closeViewer();

      // 6.7 Keyboard navigate() during zoomed drag resets zoom while preserving drag-release suppression until mouseup
      controller.openViewer();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 30, clientY: 30, preventDefault() {} });
      controller.navigate(1);
      assert.strictEqual(state.zoom.scale, 1.0, 'navigate() must reset zoom to 1.0');
      assert.strictEqual(state.zoom.isDragging, false);
      assert.strictEqual(state.zoom.pendingDragRelease, true);
      await new Promise((resolve) => setTimeout(resolve, 10));
      dom.win.dispatchEvent({ type: 'mouseup', button: 0, clientX: 250, clientY: 250 });
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        true,
        'DEFECT-03: Mouseup on stage after navigate() during drag must NOT close viewer'
      );
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlay.classList.contains('active'), false, 'Subsequent genuine stage click closes viewer');

      console.log('✅ Test 6: DEFECT-03 zoomed drag-release backdrop click suppression verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 7 (DEFECT-04): Right-clicking lazy-loaded images must store resolved best URL
  // and open the exact target index even when Chrome context menu sends placeholder info.srcUrl
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);

    const img1 = dom.createElement('img');
    img1.src = 'https://nstatic.dcinside.com/dc/w/images/gallview_loading_ori.gif';
    img1.setAttribute('data-original', 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=401');

    const img2 = dom.createElement('img');
    img2.src = 'https://nstatic.dcinside.com/dc/w/images/gallview_loading_ori.gif';
    img2.setAttribute('data-original', 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=402');

    const img3 = dom.createElement('img');
    img3.src = 'https://nstatic.dcinside.com/dc/w/images/blank.gif';
    img3.setAttribute('data-src', 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=403&s=1');

    const commentBox = dom.createElement('div', '', ['comment_box']);
    const dcconImg = dom.createElement('img');
    dcconImg.src = 'https://dcimg5.dcinside.com/dccon.php?no=999';
    commentBox.appendChild(dcconImg);

    writeDiv.appendChild(img1);
    writeDiv.appendChild(img2);
    writeDiv.appendChild(img3);
    dom.body.appendChild(writeDiv);
    dom.body.appendChild(commentBox);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = () => 1;
    global.cancelAnimationFrame = () => {};
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.lastRightClickedImgSrc = null;
      state.zoom.scale = 1.0;

      const controller = await import('../src/controller/viewer_controller.js');
      controller.initViewerBase();

      // 7.1 Right-click 2nd lazy image (gallview_loading_ori.gif) -> openViewer() without srcUrl
      dom.doc.dispatchContextMenu(img2);
      assert.strictEqual(
        state.lastRightClickedImgSrc,
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=402',
        'DEFECT-04: contextmenu must store resolved getBestImgUrl() instead of placeholder target.src'
      );

      controller.openViewer();
      assert.strictEqual(
        state.currentIndex,
        1,
        'DEFECT-04: openViewer() after right-clicking 2nd lazy image must open index 1'
      );
      assert.strictEqual(state.elements.counterEl.textContent, '2 / 3');
      assert.strictEqual(
        state.elements.mainImgEl.src,
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=402'
      );
      controller.closeViewer();

      // 7.2 Right-click 3rd lazy image (blank.gif + data-src with &s=1) -> Chrome context menu sends placeholder srcUrl
      const placeholderSrc3 = img3.src;
      dom.doc.dispatchContextMenu(img3);
      assert.strictEqual(
        state.lastRightClickedImgSrc,
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=403'
      );

      controller.openViewer(placeholderSrc3);
      assert.strictEqual(
        state.currentIndex,
        2,
        'DEFECT-04: openViewer(placeholderSrc) from Chrome context menu must fall back to lastRightClickedImgSrc (index 2)'
      );
      assert.strictEqual(state.elements.counterEl.textContent, '3 / 3');
      assert.strictEqual(
        state.elements.mainImgEl.src,
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=403'
      );
      controller.closeViewer();

      // 7.3 Right-click excluded dccon / non-image clears lastRightClickedImgSrc and opens index 0
      dom.doc.dispatchContextMenu(dcconImg);
      assert.strictEqual(state.lastRightClickedImgSrc, null);
      controller.openViewer('https://nstatic.dcinside.com/dc/w/images/gallview_loading_ori.gif');
      assert.strictEqual(state.currentIndex, 0);
      controller.closeViewer();

      console.log('✅ Test 7: DEFECT-04 lazy-loaded contextmenu tracking & target index matching verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 8 (REFACTOR-01): closeViewer() storage exception resilience, rAF lifecycle cancellation,
  // inactive zoom event guards, and duplicate setupZoomEvents() idempotency
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const img1 = dom.createElement('img');
    img1.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=501';
    writeDiv.appendChild(img1);
    dom.body.appendChild(writeDiv);
    dom.body.style.overflow = 'auto';

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;
    const origChrome = global.chrome;

    const rafQueue = new Map();
    const cancelledRafIds = [];
    let nextRafId = 100;

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    };
    global.cancelAnimationFrame = (id) => {
      cancelledRafIds.push(id);
      rafQueue.delete(id);
    };
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };
    global.chrome = {
      storage: {
        sync: {
          set: () => {
            throw new Error('Extension context invalidated');
          },
        },
      },
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.resizeRafId = null;
      state.zoom.scale = 1.0;
      state.zoom.panX = 0;
      state.zoom.panY = 0;
      state.zoom.isDragging = false;
      state.zoom.pendingDragRelease = false;
      state.zoom.transformRafId = null;

      const controller = await import('../src/controller/viewer_controller.js');
      const { setupZoomEvents } = await import('../src/ui/zoom_pan.js');
      controller.initViewerBase();
      controller.openViewer();

      const overlay = dom.doc.getElementById('disagall-viewer-overlay');
      const slider = dom.doc.getElementById('disagall-slider');
      const mainImg = dom.doc.getElementById('disagall-main-img');
      const infoBadge = dom.doc.getElementById('disagall-info-badge');
      assert.strictEqual(overlay.classList.contains('active'), true);
      assert.strictEqual(dom.body.style.overflow, 'hidden');

      // (a) Verify input handler falls back to slider.value when e.target is missing, then trigger debounced padding save
      slider.value = '36';
      assert.doesNotThrow(() => slider._listeners.input[0]({}));
      assert.strictEqual(state.currentPadding, 36);
      slider.dispatchEvent({ type: 'input', target: { value: '48' } });

      // (b) Queue both resize rAF and zoom transform rAF before closing
      dom.win.dispatchEvent({ type: 'resize' });
      assert.notStrictEqual(state.resizeRafId, null, 'REFACTOR-01: resize must register state.resizeRafId');

      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      assert.notStrictEqual(state.zoom.transformRafId, null, 'REFACTOR-01: zoom must register state.zoom.transformRafId');
      assert(state.zoom.scale > 1.0);

      const capturedResizeRafId = state.resizeRafId;
      const capturedTransformRafId = state.zoom.transformRafId;
      const staleCallbacks = Array.from(rafQueue.values());

      // closeViewer() must survive storage exception, remove .active, restore overflow, and cancel both rAFs
      controller.closeViewer();
      assert.strictEqual(overlay.classList.contains('active'), false, 'REFACTOR-01: .active must be removed despite storage error');
      assert.strictEqual(dom.body.style.overflow, 'auto', 'REFACTOR-01: body.style.overflow must be restored despite storage error');
      assert.strictEqual(state.resizeRafId, null, 'REFACTOR-01: closeViewer() must cancel and null state.resizeRafId');
      assert.strictEqual(state.zoom.transformRafId, null, 'REFACTOR-01: closeViewer() must cancel and null state.zoom.transformRafId');
      assert(cancelledRafIds.includes(capturedResizeRafId), 'REFACTOR-01: cancelAnimationFrame must be called for resizeRafId');
      assert(cancelledRafIds.includes(capturedTransformRafId), 'REFACTOR-01: cancelAnimationFrame must be called for transformRafId');
      assert.strictEqual(rafQueue.size, 0, 'REFACTOR-01: no pending rAF may survive closeViewer()');
      assert.strictEqual(mainImg.style.transform, 'translate(0px, 0px) scale(1)');
      assert.strictEqual(mainImg.style.cursor, 'default');

      // Invoking stale captured rAF callbacks on closed DOM must be a complete no-op
      mainImg.style.transform = 'sentinel-transform';
      mainImg.style.maxWidth = 'sentinel-width';
      infoBadge.textContent = 'sentinel-badge';
      staleCallbacks.forEach((cb) => cb());
      assert.strictEqual(mainImg.style.transform, 'sentinel-transform', 'REFACTOR-01: stale zoom rAF must not touch closed DOM');
      assert.strictEqual(mainImg.style.maxWidth, 'sentinel-width', 'REFACTOR-01: stale resize rAF must not touch closed DOM');
      assert.strictEqual(infoBadge.textContent, 'sentinel-badge', 'REFACTOR-01: stale rAF must not mutate badge on closed DOM');

      // (c) setupZoomEvents must ignore wheel/mousedown/dblclick while !active
      state.zoom.scale = 1.0;
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      assert.strictEqual(state.zoom.scale, 1.0, 'REFACTOR-01: wheel must be ignored when overlay is inactive');
      assert.strictEqual(rafQueue.size, 0);

      mainImg.dispatchEvent({ type: 'dblclick', preventDefault() {} });
      assert.strictEqual(state.zoom.scale, 1.0, 'REFACTOR-01: dblclick must be ignored when overlay is inactive');
      assert.strictEqual(rafQueue.size, 0);

      state.zoom.scale = 2.0;
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 10, clientY: 10, preventDefault() {} });
      assert.strictEqual(state.zoom.isDragging, false, 'REFACTOR-01: mousedown must be ignored when overlay is inactive');
      state.zoom.scale = 1.0;

      // Duplicate setupZoomEvents(mainImg) must be guarded by WeakSet (wheel delta applies only once)
      setupZoomEvents(null);
      setupZoomEvents(mainImg);
      setupZoomEvents(mainImg);
      overlay.classList.add('active');
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      assert.strictEqual(
        Number(state.zoom.scale.toFixed(2)),
        1.15,
        'REFACTOR-01: duplicate setupZoomEvents(mainImg) must not attach duplicate wheel listeners'
      );
      controller.closeViewer();

      console.log('✅ Test 8: REFACTOR-01 storage fault tolerance, rAF cleanup, !active guard & WeakSet idempotency verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
      global.chrome = origChrome;
    }
  }

  // Test 9 (REFACTOR-03): Zoom upper clamp (5.0x), pan drag transform/cursor/badge with flushing rAF,
  // landscape image fitting, showViewerToast/dismissViewerToast timer race, and image_parser relative/javascript: URLs
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const landscapeImg = dom.createElement('img');
    landscapeImg.src = '/viewimage.php?id=hit&no=1&s=thumb';
    landscapeImg.alt = 'Landscape Photo';
    writeDiv.appendChild(landscapeImg);

    const jsAnchor = dom.createElement('a');
    jsAnchor.href = 'javascript:void(0)';
    const jsAnchorImg = dom.createElement('img');
    jsAnchorImg.src = 'https://nstatic.dcinside.com/dc/w/images/gallview_loading_ori.gif';
    jsAnchor.appendChild(jsAnchorImg);
    writeDiv.appendChild(jsAnchor);

    const jsDirectAnchor = dom.createElement('a');
    jsDirectAnchor.href = 'javascript:alert(1)';
    const jsDirectImg = dom.createElement('img');
    jsDirectImg.src = 'javascript:alert(2)';
    jsDirectAnchor.appendChild(jsDirectImg);
    writeDiv.appendChild(jsDirectAnchor);

    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;

    const rafQueue = new Map();
    let nextRafId = 1;
    const flushRaf = () => {
      while (rafQueue.size > 0) {
        const entries = Array.from(rafQueue.entries());
        rafQueue.clear();
        for (const [, cb] of entries) {
          cb(0);
        }
      }
    };

    let fakeNow = 0;
    let nextTimerId = 1;
    const fakeTimers = new Map();
    const advanceTimersBy = (ms) => {
      const targetTime = fakeNow + ms;
      while (true) {
        let nextEntry = null;
        for (const entry of fakeTimers.values()) {
          if (entry.fireAt <= targetTime && (!nextEntry || entry.fireAt < nextEntry.fireAt || (entry.fireAt === nextEntry.fireAt && entry.id < nextEntry.id))) {
            nextEntry = entry;
          }
        }
        if (!nextEntry) break;
        fakeTimers.delete(nextEntry.id);
        fakeNow = nextEntry.fireAt;
        nextEntry.cb();
      }
      fakeNow = targetTime;
    };

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    };
    global.cancelAnimationFrame = (id) => {
      rafQueue.delete(id);
    };
    global.setTimeout = (cb, delay = 0) => {
      const id = nextTimerId++;
      fakeTimers.set(id, { id, cb, fireAt: fakeNow + Math.max(0, Number(delay) || 0) });
      return id;
    };
    global.clearTimeout = (id) => {
      fakeTimers.delete(id);
    };
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { CONFIG } = await import('../src/config.js');
      const { state } = await import('../src/state.js');
      const imageParser = await import('../src/parser/image_parser.js');
      const overlayUi = await import('../src/ui/overlay.js');
      const controller = await import('../src/controller/viewer_controller.js');

      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.currentPadding = CONFIG.DEFAULT_PADDING;
      state.isFullscreenMode = false;
      state.isUiHidden = false;
      state.resizeRafId = null;
      state.toastTimer = null;
      state.zoom.scale = 1.0;
      state.zoom.panX = 0;
      state.zoom.panY = 0;
      state.zoom.isDragging = false;
      state.zoom.pendingDragRelease = false;
      state.zoom.transformRafId = null;
      state.zoom.suppressNextBackdropClick = false;
      state.zoom.suppressClickTimer = null;

      // (a) image_parser.js relative URL resolution & javascript: anchor rejection
      assert.strictEqual(
        imageParser.getCleanOriginalUrl('/viewimage.php?id=hit&no=1&s=thumb'),
        'https://gall.dcinside.com/viewimage.php?id=hit&no=1',
        'REFACTOR-03: relative URL must resolve against origin and strip thumb query params'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(landscapeImg),
        'https://gall.dcinside.com/viewimage.php?id=hit&no=1'
      );
      assert.strictEqual(imageParser.isPostBodyImage(landscapeImg), true);

      assert.strictEqual(imageParser.getCleanOriginalUrl('javascript:void(0)'), '');
      assert.strictEqual(imageParser.isPostBodyImage(jsAnchorImg), false);
      assert.strictEqual(imageParser.getBestImgUrl(jsDirectImg), '');
      assert.strictEqual(imageParser.isPostBodyImage(jsDirectImg), false);

      const extracted = imageParser.extractPostImages(dom.doc);
      assert.strictEqual(extracted.length, 1);
      assert.strictEqual(extracted[0].url, 'https://gall.dcinside.com/viewimage.php?id=hit&no=1');

      // (b) Landscape image fitting (1600x900)
      controller.createOverlay();
      state.elements.mainImgEl.naturalWidth = 1600;
      state.elements.mainImgEl.naturalHeight = 900;
      controller.openViewer();
      flushRaf();

      const { mainImgEl, infoBadgeEl, toastEl } = state.elements;
      assert.strictEqual(mainImgEl.classList.contains('landscape'), true);
      assert.strictEqual(mainImgEl.classList.contains('portrait'), false);
      assert.strictEqual(infoBadgeEl.textContent, '가로 사진 (1600x900)');

      // (c) Wheel zoom upper clamp (5.0x) & pan drag transform/cursor/badge via flushing rAF
      for (let i = 0; i < 35; i++) {
        mainImgEl.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      }
      flushRaf();
      assert.strictEqual(state.zoom.scale, 5.0);
      assert.strictEqual(mainImgEl.style.cursor, 'grab');
      assert.strictEqual(mainImgEl.style.transform, 'translate(0px, 0px) scale(5.00)');
      assert(infoBadgeEl.textContent.startsWith('🔍 확대: 500%'));

      mainImgEl.dispatchEvent({ type: 'mousedown', button: 0, clientX: 100, clientY: 100, preventDefault() {} });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, true);
      assert.strictEqual(mainImgEl.style.cursor, 'grabbing');

      dom.win.dispatchEvent({ type: 'mousemove', clientX: 160, clientY: 140 });
      flushRaf();
      assert.strictEqual(state.zoom.panX, 60);
      assert.strictEqual(state.zoom.panY, 40);
      assert.strictEqual(mainImgEl.style.transform, 'translate(60px, 40px) scale(5.00)');
      assert.strictEqual(mainImgEl.style.cursor, 'grabbing');

      dom.win.dispatchEvent({ type: 'mouseup', button: 0, clientX: 160, clientY: 140 });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, false);
      assert.strictEqual(mainImgEl.style.cursor, 'grab');
      assert.strictEqual(mainImgEl.style.transform, 'translate(60px, 40px) scale(5.00)');
      assert(infoBadgeEl.textContent.startsWith('🔍 확대: 500%'));

      // (d) showViewerToast auto-hide after CONFIG.TOAST_DURATION (1800ms) & dismissViewerToast race invalidation
      assert.strictEqual(CONFIG.TOAST_DURATION, 1800);
      overlayUi.showViewerToast('첫 번째 토스트');
      assert.strictEqual(toastEl.textContent, '첫 번째 토스트');
      assert.strictEqual(toastEl.classList.contains('show'), true);
      const staleToastTimer = Array.from(fakeTimers.values()).find((t) => t.fireAt === fakeNow + CONFIG.TOAST_DURATION);
      assert(staleToastTimer, 'Toast timer must be scheduled for CONFIG.TOAST_DURATION (1800ms)');

      advanceTimersBy(CONFIG.TOAST_DURATION - 1);
      assert.strictEqual(toastEl.classList.contains('show'), true, 'Toast must stay visible before 1800ms elapses');
      advanceTimersBy(1);
      assert.strictEqual(toastEl.classList.contains('show'), false, 'Toast must auto-hide after 1800ms');
      assert.strictEqual(state.toastTimer, null);

      overlayUi.showViewerToast('경합 토스트');
      const raceTimerEntry = Array.from(fakeTimers.values()).find((t) => t.fireAt === fakeNow + CONFIG.TOAST_DURATION);
      assert(raceTimerEntry);
      overlayUi.dismissViewerToast();
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      overlayUi.showViewerToast('새 토스트');
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.textContent, '새 토스트');
      // Even if a stale pre-dismiss callback executes out-of-order, toastSeq invalidation must keep the new toast visible
      raceTimerEntry.cb();
      assert.strictEqual(toastEl.classList.contains('show'), true, 'dismissViewerToast must invalidate stale toast callbacks');
      assert.notStrictEqual(state.toastTimer, null);

      advanceTimersBy(CONFIG.TOAST_DURATION);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      controller.closeViewer();
      flushRaf();
      advanceTimersBy(0);

      console.log('✅ Test 9: REFACTOR-03 zoom clamp/pan rAF, landscape fit, toast timer race & relative/javascript: URLs verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    }
  }

  // Test 10 (DEFECT-05): Real DC DOM sidebar/captcha/empty-src exclusion, primary body priority, and scoped fallback
  {
    const imageParser = await import('../src/parser/image_parser.js');

    // Case A: Text-only post with empty .write_div and .right_content > .r_timebest sidebar thumbnail
    {
      const dom = createMockDom();
      const writeDiv = dom.createElement('div', '', ['write_div']);
      const rightContent = dom.createElement('section', '', ['right_content']);
      const timebest = dom.createElement('div', '', ['content_box', 'r_timebest']);
      const sidebarImg = dom.createElement('img');
      sidebarImg.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=dcbest&no=777';
      timebest.appendChild(sidebarImg);
      rightContent.appendChild(timebest);
      dom.body.appendChild(writeDiv);
      dom.body.appendChild(rightContent);

      assert.strictEqual(
        imageParser.isPostBodyImage(sidebarImg),
        false,
        'DEFECT-05 Case A: sidebar image inside .right_content > .r_timebest must be excluded'
      );
      assert.deepStrictEqual(
        imageParser.extractPostImages(dom.doc),
        [],
        'DEFECT-05 Case A: text-only post with empty .write_div must return [] instead of falling back to sidebar thumbnails'
      );
    }

    // Case B: Nested .view_content_wrap > .gallview_contents with .write_div (1 real photo) + .recommend_kapcode > img.kcaptcha
    {
      const dom = createMockDom();
      const wrap = dom.createElement('div', '', ['view_content_wrap']);
      const contents = dom.createElement('div', '', ['gallview_contents']);
      const writeDiv = dom.createElement('div', '', ['write_div']);
      const realPhoto = dom.createElement('img');
      realPhoto.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=digitalpicture&no=1001';
      writeDiv.appendChild(realPhoto);

      const kapcode = dom.createElement('div', '', ['recommend_kapcode']);
      const kcaptchaImg = dom.createElement('img', 'kcaptcha_recommend_1', ['kcaptcha']);
      kcaptchaImg.src = 'https://gall.dcinside.com/kcaptcha/kcaptcha_image.php?t=123';
      kapcode.appendChild(kcaptchaImg);

      contents.appendChild(writeDiv);
      contents.appendChild(kapcode);
      wrap.appendChild(contents);
      dom.body.appendChild(wrap);

      assert.strictEqual(
        imageParser.isPostBodyImage(kcaptchaImg),
        false,
        'DEFECT-05 Case B: .recommend_kapcode > img.kcaptcha must be excluded'
      );
      const extracted = imageParser.extractPostImages(dom.doc);
      assert.strictEqual(
        extracted.length,
        1,
        'DEFECT-05 Case B: nested DC DOM must extract only the 1 real post photo without captcha'
      );
      assert.strictEqual(extracted[0].url, 'https://dcimg6.dcinside.co.kr/viewimage.php?id=digitalpicture&no=1001');
    }

    // Case C: <img src=""> inside .write_div where browser resolves img.src to current page URL
    {
      const dom = createMockDom();
      const writeDiv = dom.createElement('div', '', ['write_div']);
      const emptySrcImg = dom.createElement('img');
      emptySrcImg.setAttribute('src', '');
      emptySrcImg.src = 'https://gall.dcinside.com/mgallery/board/view/?id=digitalpicture&no=1968506';
      writeDiv.appendChild(emptySrcImg);
      dom.body.appendChild(writeDiv);

      assert.strictEqual(
        imageParser.getBestImgUrl(emptySrcImg),
        '',
        'DEFECT-05 Case C: getBestImgUrl must return "" for <img src=""> even when img.src resolves to page URL'
      );
      assert.deepStrictEqual(
        imageParser.extractPostImages(dom.doc),
        [],
        'DEFECT-05 Case C: extractPostImages must not collect page URL from <img src="">'
      );
    }

    // Case D: Minimal/legacy DOM without any post body container (1 body photo + 1 .right_content thumbnail)
    {
      const dom = createMockDom();
      const bodyPhoto = dom.createElement('img');
      bodyPhoto.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=legacy&no=555';
      const rightContent = dom.createElement('div', '', ['right_content']);
      const sidebarThumb = dom.createElement('img');
      sidebarThumb.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=legacy&no=999';
      rightContent.appendChild(sidebarThumb);
      dom.body.appendChild(bodyPhoto);
      dom.body.appendChild(rightContent);

      const extracted = imageParser.extractPostImages(dom.doc);
      assert.strictEqual(
        extracted.length,
        1,
        'DEFECT-05 Case D: legacy DOM fallback must extract only body photo and exclude .right_content'
      );
      assert.strictEqual(extracted[0].url, 'https://dcimg6.dcinside.co.kr/viewimage.php?id=legacy&no=555');
    }

    console.log('✅ Test 10: DEFECT-05 real DC sidebar/captcha/empty-src exclusion & primary body priority verified');
  }

  // Test 11 (DEFECT-06): Consecutive keyboard navigation during drag preserves pendingDragRelease,
  // mousemove with missing left-button bit (e.buttons === 0) clears stale drag while preserving
  // e.buttons === undefined compatibility, and window blur cleans up drag state/listeners/cursor.
  {
    const dom = createMockDom();
    const writeDiv = dom.createElement('div', '', ['write_div']);
    const img1 = dom.createElement('img');
    img1.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=601';
    const img2 = dom.createElement('img');
    img2.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=602';
    const img3 = dom.createElement('img');
    img3.src = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=603';
    writeDiv.appendChild(img1);
    writeDiv.appendChild(img2);
    writeDiv.appendChild(img3);
    dom.body.appendChild(writeDiv);

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;

    const rafQueue = new Map();
    let nextRafId = 1;
    const flushRaf = () => {
      while (rafQueue.size > 0) {
        const entries = Array.from(rafQueue.entries());
        rafQueue.clear();
        for (const [, cb] of entries) {
          cb(0);
        }
      }
    };

    global.window = dom.win;
    global.document = dom.doc;
    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = (cb) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    };
    global.cancelAnimationFrame = (id) => {
      rafQueue.delete(id);
    };
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { state } = await import('../src/state.js');
      Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
      state.previousBodyOverflow = '';
      state.postImages = [];
      state.currentIndex = 0;
      state.resizeRafId = null;
      state.zoom.scale = 1.0;
      state.zoom.panX = 0;
      state.zoom.panY = 0;
      state.zoom.isDragging = false;
      state.zoom.pendingDragRelease = false;
      state.zoom.transformRafId = null;
      state.zoom.suppressNextBackdropClick = false;
      if (state.zoom.suppressClickTimer !== null) {
        clearTimeout(state.zoom.suppressClickTimer);
        state.zoom.suppressClickTimer = null;
      }

      const controller = await import('../src/controller/viewer_controller.js');
      const zoomPan = await import('../src/ui/zoom_pan.js');
      controller.openViewer();
      flushRaf();

      const overlay = dom.doc.getElementById('disagall-viewer-overlay');
      const stage = dom.doc.getElementById('disagall-stage');
      const mainImg = dom.doc.getElementById('disagall-main-img');
      assert.strictEqual(overlay.classList.contains('active'), true);

      // Case 1: Consecutive ArrowRight -> ArrowLeft navigation during zoomed drag preserves pendingDragRelease
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      flushRaf();
      assert(state.zoom.scale > 1.0);

      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 40, clientY: 40, preventDefault() {} });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, true);
      assert.strictEqual(dom.win.hasListener('mousemove', zoomPan.onWindowMouseMove), true);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), true);

      dom.win.dispatchEvent({ type: 'keydown', key: 'ArrowRight', preventDefault() {}, stopPropagation() {} });
      flushRaf();
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(state.zoom.isDragging, false);
      assert.strictEqual(state.zoom.pendingDragRelease, true);
      assert.strictEqual(dom.win.hasListener('mousemove', zoomPan.onWindowMouseMove), false);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), true);

      dom.win.dispatchEvent({ type: 'keydown', key: 'ArrowLeft', preventDefault() {}, stopPropagation() {} });
      flushRaf();
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(state.zoom.isDragging, false);
      assert.strictEqual(
        state.zoom.pendingDragRelease,
        true,
        'DEFECT-06 Case 1: consecutive keyboard navigation during drag must preserve pendingDragRelease'
      );
      assert.strictEqual(
        dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp),
        true,
        'DEFECT-06 Case 1: onWindowMouseUp must stay attached across consecutive keyboard navigation'
      );

      dom.win.dispatchEvent({ type: 'mouseup', button: 0, clientX: 250, clientY: 250 });
      flushRaf();
      assert.strictEqual(state.zoom.pendingDragRelease, false);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), false);
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), false);

      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(
        overlay.classList.contains('active'),
        true,
        'DEFECT-06 Case 1: mouseup after consecutive keyboard nav during drag must suppress backdrop close'
      );
      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlay.classList.contains('active'), false, 'Subsequent genuine stage click must close viewer');

      // Case 2: Re-enter mousemove with e.buttons === 0 terminates stale drag & restores style/cursor,
      // while synthetic mousemove without e.buttons (undefined) keeps panning normally.
      controller.openViewer();
      flushRaf();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      flushRaf();
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 100, clientY: 100, preventDefault() {} });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, true);
      assert.strictEqual(mainImg.style.cursor, 'grabbing');

      dom.win.dispatchEvent({ type: 'mousemove', clientX: 130, clientY: 120 });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, true, 'e.buttons === undefined must preserve synthetic pan drag');
      assert.strictEqual(state.zoom.panX, 30);
      assert.strictEqual(state.zoom.panY, 20);
      assert.strictEqual(mainImg.style.cursor, 'grabbing');
      assert.strictEqual(mainImg.style.transform, 'translate(30px, 20px) scale(1.15)');

      dom.win.dispatchEvent({ type: 'mousemove', buttons: 0, clientX: 500, clientY: 500 });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, false, 'DEFECT-06 Case 2: e.buttons === 0 must clear stale isDragging');
      assert.strictEqual(state.zoom.pendingDragRelease, false);
      assert.strictEqual(state.zoom.panX, 30, 'DEFECT-06 Case 2: stale mousemove must not update panX');
      assert.strictEqual(state.zoom.panY, 20, 'DEFECT-06 Case 2: stale mousemove must not update panY');
      assert.strictEqual(dom.win.hasListener('mousemove', zoomPan.onWindowMouseMove), false);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), false);
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), false);
      assert.strictEqual(mainImg.style.cursor, 'grab', 'DEFECT-06 Case 2: cursor must restore to grab');
      assert.strictEqual(mainImg.style.transform, 'translate(30px, 20px) scale(1.15)');

      stage.dispatchEvent({ type: 'click', bubbles: true, preventDefault() {}, stopPropagation() {} });
      assert.strictEqual(overlay.classList.contains('active'), false, 'Genuine stage click closes viewer cleanly');

      // Case 3: window blur during drag (and during pendingDragRelease) clears state, listeners & cursor
      controller.openViewer();
      flushRaf();
      mainImg.dispatchEvent({ type: 'wheel', deltaY: -120, preventDefault() {} });
      flushRaf();
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 100, clientY: 100, preventDefault() {} });
      flushRaf();
      assert.strictEqual(typeof zoomPan.onWindowBlur, 'function', 'DEFECT-06 Case 3: onWindowBlur must be defined');
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), true);
      dom.win.dispatchEvent({ type: 'mousemove', buttons: 1, clientX: 145, clientY: 135 });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, true);
      assert.strictEqual(state.zoom.panX, 45);
      assert.strictEqual(state.zoom.panY, 35);
      assert.strictEqual(mainImg.style.cursor, 'grabbing');

      dom.win.dispatchEvent({ type: 'blur' });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, false, 'DEFECT-06 Case 3: window blur must clear isDragging');
      assert.strictEqual(state.zoom.pendingDragRelease, false);
      assert.strictEqual(dom.win.hasListener('mousemove', zoomPan.onWindowMouseMove), false);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), false);
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), false);
      assert.strictEqual(mainImg.style.cursor, 'grab', 'DEFECT-06 Case 3: window blur must restore cursor to grab');
      assert.strictEqual(mainImg.style.transform, 'translate(45px, 35px) scale(1.15)');

      // Also verify blur clears pendingDragRelease when mouse button was held across keyboard nav
      mainImg.dispatchEvent({ type: 'mousedown', button: 0, clientX: 100, clientY: 100, preventDefault() {} });
      flushRaf();
      dom.win.dispatchEvent({ type: 'keydown', key: 'ArrowRight', preventDefault() {}, stopPropagation() {} });
      flushRaf();
      assert.strictEqual(state.zoom.pendingDragRelease, true);
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), true);
      dom.win.dispatchEvent({ type: 'blur' });
      flushRaf();
      assert.strictEqual(state.zoom.isDragging, false);
      assert.strictEqual(state.zoom.pendingDragRelease, false, 'DEFECT-06 Case 3: blur must clear pendingDragRelease');
      assert.strictEqual(dom.win.hasListener('mousemove', zoomPan.onWindowMouseMove), false);
      assert.strictEqual(dom.win.hasListener('mouseup', zoomPan.onWindowMouseUp), false);
      assert.strictEqual(dom.win.hasListener('blur', zoomPan.onWindowBlur), false);

      controller.closeViewer();
      flushRaf();

      console.log('✅ Test 11: DEFECT-06 consecutive nav pendingDragRelease, e.buttons===0 stale drag & window blur cleanup verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
    }
  }

  // Test 12 (REFACTOR-04): image_parser.js 4 core branches (hasDcIconAttributes 7 cases,
  // getAnchorImageUrl recovery vs unsafe/non-image ignore, img.dataset candidates, isNestedContainer single-scan)
  {
    const imageParser = await import('../src/parser/image_parser.js');

    // Branch 1: hasDcIconAttributes 7 conditions + clean control image
    {
      const dom = createMockDom();
      const writeDiv = dom.createElement('div', '', ['write_div']);
      const baseUrl = 'https://dcimg7.dcinside.co.kr/viewimage.php?id=test&no=';

      const c1 = dom.createElement('img', '', ['written_dccon']);
      c1.src = `${baseUrl}201`;
      const c2 = dom.createElement('img', '', ['dccon']);
      c2.src = `${baseUrl}202`;
      const c3 = dom.createElement('img', '', ['kcaptcha']);
      c3.src = `${baseUrl}203`;
      const c4 = dom.createElement('img');
      c4.setAttribute('conalt', '');
      c4.src = `${baseUrl}204`;
      const c5 = dom.createElement('img');
      c5.setAttribute('detail', '1');
      c5.src = `${baseUrl}205`;
      const c6 = dom.createElement('img');
      c6.dataset.dcconoverstatus = 'false';
      c6.src = `${baseUrl}206`;
      const c7 = dom.createElement('img');
      c7.title = '작성자 갤로그로 이동';
      c7.src = `${baseUrl}207`;
      const cleanImg = dom.createElement('img');
      cleanImg.src = `${baseUrl}208`;

      for (const el of [c1, c2, c3, c4, c5, c6, c7, cleanImg]) {
        writeDiv.appendChild(el);
      }
      dom.body.appendChild(writeDiv);

      assert.strictEqual(imageParser.isDcIconOrUiAsset(null, `${baseUrl}200`), false);
      for (const [label, el] of [
        ['written_dccon', c1],
        ['dccon', c2],
        ['kcaptcha', c3],
        ['conalt', c4],
        ['detail', c5],
        ['dataset.dcconoverstatus', c6],
        ['title 갤로그', c7],
      ]) {
        assert.strictEqual(
          imageParser.isDcIconOrUiAsset(el, el.src),
          true,
          `REFACTOR-04 Branch 1: hasDcIconAttributes(${label}) must mark element as DC icon/UI`
        );
        assert.strictEqual(
          imageParser.isPostBodyImage(el),
          false,
          `REFACTOR-04 Branch 1: isPostBodyImage must exclude ${label}`
        );
      }

      assert.strictEqual(imageParser.isDcIconOrUiAsset(cleanImg, cleanImg.src), false);
      assert.strictEqual(imageParser.isPostBodyImage(cleanImg), true);
      const extracted = imageParser.extractPostImages(dom.doc);
      assert.strictEqual(extracted.length, 1);
      assert.strictEqual(extracted[0].url, `${baseUrl}208`);
    }

    // Branch 2: getAnchorImageUrl recovery for placeholder img vs ignoring non-image / javascript: anchors
    {
      const dom = createMockDom();
      const writeDiv = dom.createElement('div', '', ['write_div']);

      const validAnchor = dom.createElement('a');
      validAnchor.href = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=anchor&no=301&s=thumb&type=view';
      const placeholderImgA = dom.createElement('img');
      placeholderImgA.src = 'https://nstatic.dcinside.com/dc/w/images/gallview_loading.gif';
      validAnchor.appendChild(placeholderImgA);

      const relAnchor = dom.createElement('a');
      relAnchor.href = '/upload/photo.webp';
      const placeholderImgB = dom.createElement('img');
      placeholderImgB.src = 'https://gall.dcinside.com/images/blank.gif';
      relAnchor.appendChild(placeholderImgB);

      const nonImgAnchor = dom.createElement('a');
      nonImgAnchor.href = 'https://gall.dcinside.com/board/view/?id=test&no=999';
      const placeholderImgC = dom.createElement('img');
      placeholderImgC.src = 'https://nstatic.dcinside.com/dc/w/images/blank.gif';
      nonImgAnchor.appendChild(placeholderImgC);

      const jsAnchor = dom.createElement('a');
      jsAnchor.href = 'javascript:alert(1)';
      const placeholderImgD = dom.createElement('img');
      placeholderImgD.src = 'https://nstatic.dcinside.com/dc/w/images/blank.gif';
      jsAnchor.appendChild(placeholderImgD);

      const emptyImgJsAnchorWrap = dom.createElement('a');
      emptyImgJsAnchorWrap.href = 'javascript:void(0)';
      const emptyImgE = dom.createElement('img');
      emptyImgE.setAttribute('src', '');
      emptyImgJsAnchorWrap.appendChild(emptyImgE);

      const directAnchor = dom.createElement('a');
      directAnchor.href = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=anchor&no=999';
      const directImgF = dom.createElement('img');
      directImgF.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=direct&no=302';
      directAnchor.appendChild(directImgF);

      for (const a of [validAnchor, relAnchor, nonImgAnchor, jsAnchor, emptyImgJsAnchorWrap, directAnchor]) {
        writeDiv.appendChild(a);
      }
      dom.body.appendChild(writeDiv);

      assert.strictEqual(
        imageParser.getBestImgUrl(placeholderImgA),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=anchor&no=301',
        'REFACTOR-04 Branch 2: placeholder img must recover cleaned image URL from parent <a>'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(placeholderImgB),
        'https://gall.dcinside.com/upload/photo.webp',
        'REFACTOR-04 Branch 2: placeholder img must recover relative image URL from parent <a>'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(placeholderImgC),
        'https://nstatic.dcinside.com/dc/w/images/blank.gif',
        'REFACTOR-04 Branch 2: non-image parent <a> href must be ignored'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(placeholderImgD),
        'https://nstatic.dcinside.com/dc/w/images/blank.gif',
        'REFACTOR-04 Branch 2: unsafe javascript: parent <a> href must be ignored'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(emptyImgE),
        '',
        'REFACTOR-04 Branch 2: empty img with unsafe javascript: parent <a> must resolve to ""'
      );
      assert.strictEqual(
        imageParser.getBestImgUrl(directImgF),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=direct&no=302',
        'REFACTOR-04 Branch 2: valid non-placeholder img URL must take precedence over parent <a>'
      );

      const extracted = imageParser.extractPostImages(dom.doc);
      assert.deepStrictEqual(
        extracted.map((item) => item.url),
        [
          'https://dcimg6.dcinside.co.kr/viewimage.php?id=anchor&no=301',
          'https://gall.dcinside.com/upload/photo.webp',
          'https://dcimg6.dcinside.co.kr/viewimage.php?id=direct&no=302',
        ]
      );
    }

    // Branch 3: img.dataset (original, src, url) candidate extraction & undefined dataset safety
    {
      const dom = createMockDom();

      const imgOriginal = dom.createElement('img');
      imgOriginal.dataset = { original: 'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=401&s=thumb' };
      assert.strictEqual(
        imageParser.getBestImgUrl(imgOriginal),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=401'
      );

      const imgSrc = dom.createElement('img');
      imgSrc.dataset = { src: 'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=402&type=view' };
      assert.strictEqual(
        imageParser.getBestImgUrl(imgSrc),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=402'
      );

      const imgUrl = dom.createElement('img');
      imgUrl.dataset = { url: 'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=403' };
      assert.strictEqual(
        imageParser.getBestImgUrl(imgUrl),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=403'
      );

      const imgMixed = dom.createElement('img');
      imgMixed.dataset = {
        original: 'https://gall.dcinside.com/images/blank.gif',
        url: 'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=404',
      };
      assert.strictEqual(
        imageParser.getBestImgUrl(imgMixed),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=404'
      );

      const imgNoDataset = dom.createElement('img');
      imgNoDataset.dataset = undefined;
      imgNoDataset.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=405';
      assert.strictEqual(
        imageParser.getBestImgUrl(imgNoDataset),
        'https://dcimg6.dcinside.co.kr/viewimage.php?id=ds&no=405'
      );
    }

    // Branch 4: isNestedContainer single-scan (nested .write_div & .view_content_wrap > .write_div / .gallview_contents)
    {
      // 4A: Nested .write_div inside outer .write_div
      const domA = createMockDom();
      const outerWriteDiv = domA.createElement('div', '', ['write_div']);
      const innerWriteDiv = domA.createElement('div', '', ['write_div']);
      const photo1 = domA.createElement('img');
      photo1.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=501';
      const photo2 = domA.createElement('img');
      photo2.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=502';
      innerWriteDiv.appendChild(photo2);
      outerWriteDiv.appendChild(photo1);
      outerWriteDiv.appendChild(innerWriteDiv);
      domA.body.appendChild(outerWriteDiv);

      let outerQueryCount = 0;
      let innerQueryCount = 0;
      const origOuterQsa = outerWriteDiv.querySelectorAll;
      const origInnerQsa = innerWriteDiv.querySelectorAll;
      outerWriteDiv.querySelectorAll = (sel) => { outerQueryCount++; return origOuterQsa(sel); };
      innerWriteDiv.querySelectorAll = (sel) => { innerQueryCount++; return origInnerQsa(sel); };

      const extractedA = imageParser.extractPostImages(domA.doc);
      assert.deepStrictEqual(
        extractedA.map((item) => item.url),
        [
          'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=501',
          'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=502',
        ]
      );
      assert.strictEqual(outerQueryCount, 1, 'REFACTOR-04 Branch 4A: outer .write_div must be scanned once');
      assert.strictEqual(innerQueryCount, 0, 'REFACTOR-04 Branch 4A: nested .write_div must not be re-scanned');

      // 4B: Outer .view_content_wrap containing .write_div scans only .write_div once
      const domB = createMockDom();
      const wrapB = domB.createElement('div', '', ['view_content_wrap']);
      const outerWrapImg = domB.createElement('img');
      outerWrapImg.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=599';
      const writeDivB = domB.createElement('div', '', ['write_div']);
      const bodyPhotoB = domB.createElement('img');
      bodyPhotoB.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=503';
      writeDivB.appendChild(bodyPhotoB);
      wrapB.appendChild(outerWrapImg);
      wrapB.appendChild(writeDivB);
      domB.body.appendChild(wrapB);

      let wrapBQueryCount = 0;
      let writeDivBQueryCount = 0;
      const origWrapBQsa = wrapB.querySelectorAll;
      const origWriteDivBQsa = writeDivB.querySelectorAll;
      wrapB.querySelectorAll = (sel) => { wrapBQueryCount++; return origWrapBQsa(sel); };
      writeDivB.querySelectorAll = (sel) => { writeDivBQueryCount++; return origWriteDivBQsa(sel); };

      const extractedB = imageParser.extractPostImages(domB.doc);
      assert.deepStrictEqual(
        extractedB.map((item) => item.url),
        ['https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=503']
      );
      assert.strictEqual(writeDivBQueryCount, 1, 'REFACTOR-04 Branch 4B: .write_div inside .view_content_wrap must be scanned once');
      assert.strictEqual(wrapBQueryCount, 0, 'REFACTOR-04 Branch 4B: outer .view_content_wrap must not be scanned when .write_div exists');

      // 4C: Fallback nested containers (.view_content_wrap > .gallview_contents) without .write_div
      const domC = createMockDom();
      const wrapC = domC.createElement('div', '', ['view_content_wrap']);
      const contentsC = domC.createElement('div', '', ['gallview_contents']);
      const fallbackPhotoC = domC.createElement('img');
      fallbackPhotoC.src = 'https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=504';
      contentsC.appendChild(fallbackPhotoC);
      wrapC.appendChild(contentsC);
      domC.body.appendChild(wrapC);

      let wrapCQueryCount = 0;
      let contentsCQueryCount = 0;
      const origWrapCQsa = wrapC.querySelectorAll;
      const origContentsCQsa = contentsC.querySelectorAll;
      wrapC.querySelectorAll = (sel) => { wrapCQueryCount++; return origWrapCQsa(sel); };
      contentsC.querySelectorAll = (sel) => { contentsCQueryCount++; return origContentsCQsa(sel); };

      const extractedC = imageParser.extractPostImages(domC.doc);
      assert.deepStrictEqual(
        extractedC.map((item) => item.url),
        ['https://dcimg6.dcinside.co.kr/viewimage.php?id=nest&no=504']
      );
      assert.strictEqual(wrapCQueryCount, 1, 'REFACTOR-04 Branch 4C: outer fallback container must be scanned once');
      assert.strictEqual(contentsCQueryCount, 0, 'REFACTOR-04 Branch 4C: nested fallback container must not be re-scanned');
    }

    console.log('✅ Test 12: REFACTOR-04 image_parser.js hasDcIconAttributes, getAnchorImageUrl, dataset & isNestedContainer verified');
  }

  // 13. ADR-05 Step 5: CONFIG.LAST_IMAGE_TOAST_DURATION constant specification
  {
    const { CONFIG } = await import('../src/config.js');
    assert.strictEqual(
      typeof CONFIG.LAST_IMAGE_TOAST_DURATION,
      'number',
      'ADR-05 Step 5: CONFIG.LAST_IMAGE_TOAST_DURATION must be a number'
    );
    assert.strictEqual(
      Number.isInteger(CONFIG.LAST_IMAGE_TOAST_DURATION),
      true,
      'ADR-05 Step 5: CONFIG.LAST_IMAGE_TOAST_DURATION must be an integer (ms)'
    );
    assert.strictEqual(
      CONFIG.LAST_IMAGE_TOAST_DURATION,
      1400,
      'ADR-05 Step 5: CONFIG.LAST_IMAGE_TOAST_DURATION must be 1400ms'
    );
    assert.strictEqual(
      CONFIG.TOAST_DURATION,
      1800,
      'ADR-05 Step 5: existing CONFIG.TOAST_DURATION (1800ms) must remain unchanged'
    );
    assert(
      CONFIG.LAST_IMAGE_TOAST_DURATION > 0 && CONFIG.LAST_IMAGE_TOAST_DURATION < CONFIG.TOAST_DURATION,
      'ADR-05 Step 5: LAST_IMAGE_TOAST_DURATION must be shorter than default TOAST_DURATION'
    );
    console.log('✅ Test 13: ADR-05 Step 5 CONFIG.LAST_IMAGE_TOAST_DURATION (1400ms) verified');
  }

  // 14. ADR-05 Step 7: image_loader.js navigate() last-image toast trigger & dismissal
  {
    const { createFakeTimerEnv } = require('./helpers/fake_timer_env.js');
    const timerEnv = createFakeTimerEnv();

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;

    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = timerEnv.requestAnimationFrameFn;
    global.cancelAnimationFrame = timerEnv.cancelAnimationFrameFn;
    global.setTimeout = timerEnv.setTimeoutFn;
    global.clearTimeout = timerEnv.clearTimeoutFn;
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { CONFIG } = await import('../src/config.js');
      const { state } = await import('../src/state.js');
      const controller = await import('../src/controller/viewer_controller.js');

      const resetStateForDom = (urls) => {
        const dom = createMockDom();
        const writeDiv = dom.createElement('div', '', ['write_div']);
        const imgs = urls.map((url) => {
          const img = dom.createElement('img');
          img.src = url;
          writeDiv.appendChild(img);
          return img;
        });
        dom.body.appendChild(writeDiv);

        global.window = dom.win;
        global.document = dom.doc;

        Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
        state.previousBodyOverflow = '';
        state.postImages = [];
        state.currentIndex = 0;
        state.currentPadding = CONFIG.DEFAULT_PADDING;
        state.lastRightClickedImgSrc = null;
        state.autoHideUi = true;
        state.autoFullscreen = false;
        state.isFullscreenMode = false;
        state.isUiHidden = false;
        state.resizeRafId = null;
        state.toastTimer = null;
        state.idleTimer = null;
        state.zoom.scale = 1.0;
        state.zoom.panX = 0;
        state.zoom.panY = 0;
        state.zoom.isDragging = false;
        state.zoom.pendingDragRelease = false;
        state.zoom.transformRafId = null;
        state.zoom.suppressNextBackdropClick = false;
        state.zoom.suppressClickTimer = null;

        return { dom, imgs };
      };

      // Case A~F: Multi-image post (3 images)
      const multiUrls = [
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05&no=1',
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05&no=2',
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05&no=3',
      ];
      resetStateForDom(multiUrls);

      // Case A: Forward navigate(1) to last image shows "마지막 사진입니다 (3 / 3)" for 1400ms
      controller.openViewer(multiUrls[0]);
      const { overlayEl, counterEl, toastEl } = state.elements;
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(toastEl.classList.contains('show'), false);

      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(counterEl.textContent, '2 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), false);

      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(counterEl.textContent, '3 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.textContent, '마지막 사진입니다 (3 / 3)');
      assert.notStrictEqual(state.toastTimer, null);

      timerEnv.advanceBy(CONFIG.LAST_IMAGE_TOAST_DURATION - 1);
      assert.strictEqual(toastEl.classList.contains('show'), true, 'ADR-05 Step 7: toast must remain visible at 1399ms');
      timerEnv.advanceBy(1);
      assert.strictEqual(toastEl.classList.contains('show'), false, 'ADR-05 Step 7: toast must auto-hide at 1400ms');
      assert.strictEqual(state.toastTimer, null);

      // Case B: Reverse wrap navigate(-1) from index 0 to last image shows identical toast
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(toastEl.classList.contains('show'), false);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(counterEl.textContent, '3 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.textContent, '마지막 사진입니다 (3 / 3)');
      assert.notStrictEqual(state.toastTimer, null);

      // Case C: Leaving last image via navigate(1) (wrap to 0) or navigate(-1) (to 1) dismisses toast immediately
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 0, 'ADR-05 Step 7: circular wrap to index 0 must remain intact');
      assert.strictEqual(counterEl.textContent, '1 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('show'), true);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(counterEl.textContent, '2 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      // Case D: Direct openViewer(last image URL) must NOT show toast
      controller.closeViewer();
      controller.openViewer(multiUrls[2]);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(counterEl.textContent, '3 / 3');
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      // Case E: navigate() when overlay is inactive (!active) must NOT show toast
      controller.closeViewer();
      assert.strictEqual(overlayEl.classList.contains('active'), false);
      state.currentIndex = 1;
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      state.currentIndex = 0;
      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      // Case F: Single-image post (total === 1) navigate() must NOT show toast
      resetStateForDom(['https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05&no=99']);
      controller.openViewer();
      const singleToastEl = state.elements.toastEl;
      assert.strictEqual(state.postImages.length, 1);
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(singleToastEl.classList.contains('show'), false);

      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(singleToastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(singleToastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      controller.closeViewer();
      timerEnv.advanceBy(0);
      console.log('✅ Test 14: ADR-05 Step 7 navigate() last-image toast trigger, dismissal & boundary guards verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    }
  }

  // 15. ADR-05 Step 8: Compact toast class toggle, tag-based dismissViewerToast protection,
  // closeViewer() full cleanup, and CSS/userscript bundle inclusion
  {
    const { createFakeTimerEnv } = require('./helpers/fake_timer_env.js');
    const timerEnv = createFakeTimerEnv();

    const origWindow = global.window;
    const origDocument = global.document;
    const origImage = global.Image;
    const origEvent = global.Event;
    const origRAF = global.requestAnimationFrame;
    const origCAF = global.cancelAnimationFrame;
    const origSetTimeout = global.setTimeout;
    const origClearTimeout = global.clearTimeout;

    global.Event = class { constructor(type) { this.type = type; } };
    global.requestAnimationFrame = timerEnv.requestAnimationFrameFn;
    global.cancelAnimationFrame = timerEnv.cancelAnimationFrameFn;
    global.setTimeout = timerEnv.setTimeoutFn;
    global.clearTimeout = timerEnv.clearTimeoutFn;
    global.Image = class {
      set src(v) {
        this._src = v;
        if (typeof this.onload === 'function') this.onload();
      }
      get src() { return this._src; }
    };

    try {
      const { CONFIG } = await import('../src/config.js');
      const { state } = await import('../src/state.js');
      const overlayUi = await import('../src/ui/overlay.js');
      const controller = await import('../src/controller/viewer_controller.js');

      const multiUrls = [
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05s8&no=1',
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05s8&no=2',
        'https://dcimg7.dcinside.co.kr/viewimage.php?id=adr05s8&no=3',
      ];

      const setupDom = (urls) => {
        const dom = createMockDom();
        const writeDiv = dom.createElement('div', '', ['write_div']);
        urls.forEach((url) => {
          const img = dom.createElement('img');
          img.src = url;
          writeDiv.appendChild(img);
        });
        dom.body.appendChild(writeDiv);

        global.window = dom.win;
        global.document = dom.doc;

        Object.keys(state.elements).forEach((k) => { state.elements[k] = null; });
        state.previousBodyOverflow = '';
        state.postImages = [];
        state.currentIndex = 0;
        state.currentPadding = CONFIG.DEFAULT_PADDING;
        state.lastRightClickedImgSrc = null;
        state.autoHideUi = true;
        state.autoFullscreen = false;
        state.isFullscreenMode = false;
        state.isUiHidden = false;
        state.resizeRafId = null;
        state.toastTimer = null;
        state.idleTimer = null;
        state.zoom.scale = 1.0;
        state.zoom.panX = 0;
        state.zoom.panY = 0;
        state.zoom.isDragging = false;
        state.zoom.pendingDragRelease = false;
        state.zoom.transformRafId = null;
        state.zoom.suppressNextBackdropClick = false;
        state.zoom.suppressClickTimer = null;
        return dom;
      };

      setupDom(multiUrls);
      controller.openViewer(multiUrls[1]);
      const { toastEl } = state.elements;
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);

      // (a) TC-HP-06: Reaching last image attaches .disagall-toast-compact; expiry removes both .show and compact class
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);
      assert.strictEqual(toastEl.textContent, '마지막 사진입니다 (3 / 3)');
      assert.notStrictEqual(state.toastTimer, null);

      timerEnv.advanceBy(CONFIG.LAST_IMAGE_TOAST_DURATION);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);
      assert.strictEqual(state.toastTimer, null);

      // (b) Subsequent normal showViewerToast() while compact toast is active automatically strips .disagall-toast-compact
      controller.navigate(-1);
      controller.navigate(1);
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);

      overlayUi.showViewerToast('개념글 추천이 완료되었습니다! 👍');
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(
        toastEl.classList.contains('disagall-toast-compact'),
        false,
        'ADR-05 Step 8: normal showViewerToast must clear .disagall-toast-compact'
      );
      assert.strictEqual(toastEl.textContent, '개념글 추천이 완료되었습니다! 👍');

      // (c) TC-NG-03: Navigating away while an untagged or differently-tagged toast is active preserves it
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 0);
      assert.strictEqual(
        toastEl.classList.contains('show'),
        true,
        'ADR-05 Step 8: dismissViewerToast("last-image") must preserve untagged toast'
      );
      assert.strictEqual(toastEl.textContent, '개념글 추천이 완료되었습니다! 👍');
      assert.notStrictEqual(state.toastTimer, null);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);

      overlayUi.showViewerToast('커스텀 태그 토스트', 2000, { compact: false, tag: 'other-feature' });
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(
        toastEl.classList.contains('show'),
        true,
        'ADR-05 Step 8: dismissViewerToast("last-image") must preserve other-tag toast'
      );
      assert.strictEqual(toastEl.textContent, '커스텀 태그 토스트');
      assert.notStrictEqual(state.toastTimer, null);

      timerEnv.advanceBy(2000);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(state.toastTimer, null);

      // (d) TC-BD-03: Leaving last image while last-image compact toast is active clears .show, .disagall-toast-compact, and toastTimer
      controller.navigate(1);
      assert.strictEqual(state.currentIndex, 2);
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);
      assert.notStrictEqual(state.toastTimer, null);

      controller.navigate(-1);
      assert.strictEqual(state.currentIndex, 1);
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(
        toastEl.classList.contains('disagall-toast-compact'),
        false,
        'ADR-05 Step 8: leaving last image must remove .disagall-toast-compact immediately'
      );
      assert.strictEqual(state.toastTimer, null);

      // (e) closeViewer() calls dismissViewerToast() (no arg) to clear any toast regardless of tag/compact class
      controller.navigate(1);
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);
      assert.notStrictEqual(state.toastTimer, null);

      controller.closeViewer();
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);
      assert.strictEqual(state.toastTimer, null);

      controller.openViewer(multiUrls[2]);
      assert.strictEqual(toastEl.classList.contains('show'), false, 'TC-BD-04: direct openViewer on last image must not show compact toast');
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);
      overlayUi.showViewerToast('종료 테스트 토스트', 2000, { compact: true, tag: 'custom-tag' });
      assert.strictEqual(toastEl.classList.contains('show'), true);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), true);
      assert.notStrictEqual(state.toastTimer, null);

      controller.closeViewer();
      assert.strictEqual(toastEl.classList.contains('show'), false);
      assert.strictEqual(toastEl.classList.contains('disagall-toast-compact'), false);
      assert.strictEqual(state.toastTimer, null);

      // (f) content.css and built disagall_viewer.user.js include .disagall-toast.disagall-toast-compact
      const contentCss = fs.readFileSync(path.join(ROOT, 'content.css'), 'utf8');
      assert(
        contentCss.includes('.disagall-toast.disagall-toast-compact'),
        'content.css must define .disagall-toast.disagall-toast-compact'
      );
      assert(
        contentCss.includes('padding: 5px 12px;') && contentCss.includes('font-size: 12px;') && contentCss.includes('border-radius: 16px;'),
        'content.css .disagall-toast.disagall-toast-compact must match spec §4 dimensions'
      );

      const builtUserscript = fs.readFileSync(path.join(ROOT, 'disagall_viewer.user.js'), 'utf8');
      assert(
        builtUserscript.includes('.disagall-toast.disagall-toast-compact'),
        'Built disagall_viewer.user.js must include .disagall-toast.disagall-toast-compact style'
      );

      timerEnv.advanceBy(0);
      console.log('✅ Test 15: ADR-05 Step 8 compact toast class, tag protection, closeViewer cleanup & CSS/bundle inclusion verified');
    } finally {
      global.window = origWindow;
      global.document = origDocument;
      global.Image = origImage;
      global.Event = origEvent;
      global.requestAnimationFrame = origRAF;
      global.cancelAnimationFrame = origCAF;
      global.setTimeout = origSetTimeout;
      global.clearTimeout = origClearTimeout;
    }
  }

  console.log('\n🎉 ALL CORE VIEWER TESTS PASSED SUCCESSFULLY! 🎉');
}

run().catch((err) => {
  console.error('❌ Core viewer test failed:', err);
  process.exit(1);
});
