// Disagall Viewer - Safari / Tampermonkey Userscript Entry
import { CONFIG } from './config.js';
import {
  openViewer,
  initViewerBase,
  hasPostBodyContainer,
  openViewerForImageTarget,
  handleGlobalViewerShortcut,
  scheduleQuickLauncherFallback
} from './controller/viewer_controller.js';

(function () {
  'use strict';

  // Injected CSS Styles (will be injected at build time or fallback)
  if (typeof __INJECTED_CSS__ !== 'undefined') {
    if (typeof GM_addStyle !== 'undefined') {
      GM_addStyle(__INJECTED_CSS__);
    } else {
      const style = document.createElement('style');
      style.textContent = __INJECTED_CSS__;
      const styleTarget = document.head || document.documentElement;
      if (styleTarget) styleTarget.appendChild(style);
    }
  }

  // Floating Quick Launcher Button
  function initQuickLauncher() {
    if (!document.body) return;
    if (!hasPostBodyContainer()) return;
    if (document.getElementById('disagall-quick-launcher')) return;

    const launcher = document.createElement('button');
    launcher.id = 'disagall-quick-launcher';
    launcher.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
        <circle cx="12" cy="13" r="4"></circle>
      </svg>
      📷 뷰어 열기 (V)
    `;
    launcher.title = '디시 사진 뷰어로 화면 맞춤 원본 감상 (단축키: V)';
    launcher.addEventListener('click', () => openViewer());
    document.body.appendChild(launcher);
  }

  // Press V key to open viewer
  window.addEventListener('keydown', handleGlobalViewerShortcut);

  // Direct image click listener
  document.addEventListener('click', (e) => {
    if (!e || e.defaultPrevented) return;
    if (typeof e.button === 'number' && e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (openViewerForImageTarget(e.target)) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (typeof e.stopPropagation === 'function') e.stopPropagation();
    }
  }, true);

  // GM Menu Command
  if (typeof GM_registerMenuCommand !== 'undefined') {
    GM_registerMenuCommand('📷 디시 사진 뷰어 실행', () => openViewer());
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', initQuickLauncher);
  } else {
    initQuickLauncher();
  }
  scheduleQuickLauncherFallback(initQuickLauncher, CONFIG.QUICK_LAUNCHER_FALLBACK_DELAY_MS);

  // Initialize base listeners and auto-open
  initViewerBase();
})();
