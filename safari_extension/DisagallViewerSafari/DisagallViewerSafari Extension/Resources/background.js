// Chrome Service Worker for Disagall Viewer
const VIEWER_MENU_ID = "open_dc_photo_viewer";

function createViewerContextMenu() {
  chrome.contextMenus.create(
    {
      id: VIEWER_MENU_ID,
      title: "📷 디시 사진 뷰어로 화면 맞춤 보기",
      contexts: ["image", "page"],
      documentUrlPatterns: ["https://*.dcinside.com/*"]
    },
    () => {
      void chrome.runtime?.lastError;
    }
  );
}

function ensureViewerContextMenu() {
  // Create context menu item for images and pages on DC Inside
  if (typeof chrome.contextMenus.removeAll === "function") {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime?.lastError;
      createViewerContextMenu();
    });
  } else {
    createViewerContextMenu();
  }
}

chrome.runtime.onInstalled.addListener(ensureViewerContextMenu);
chrome.runtime.onStartup?.addListener?.(ensureViewerContextMenu);

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info && info.menuItemId === VIEWER_MENU_ID && tab && typeof tab.id === "number" && tab.id >= 0) {
    const ret = chrome.tabs.sendMessage(
      tab.id,
      {
        action: "open_viewer",
        srcUrl: info.srcUrl || null
      },
      () => {
        const err = chrome.runtime?.lastError;
        if (err) {
          console.warn("Disagall Viewer: Content script message sending failed:", err);
        }
      }
    );
    if (typeof ret?.then === "function" && typeof ret?.catch === "function") {
      ret.catch((err) => {
        console.warn("Disagall Viewer: Content script message sending failed:", err);
      });
    }
  }
});
