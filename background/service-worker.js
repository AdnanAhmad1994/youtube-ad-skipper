/**
 * YouTube Ad Skipper - Service Worker
 * Minimal background script for Manifest V3
 */

// Default settings
const DEFAULT_SETTINGS = {
  enabled: true,
  muteAds: true,
  speedUpAds: true,
  skipCount: 0
};

/**
 * Initialize default settings on install
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
    console.log('[YT Ad Skipper] Extension installed, defaults set');
  }
});

/**
 * Handle messages from content script/popup
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Forward messages between popup and content scripts if needed
  if (message.type === 'GET_ACTIVE_TAB_STATE') {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (tabs[0]?.id) {
        try {
          const response = await chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_STATE' });
          sendResponse(response);
        } catch {
          sendResponse({ error: 'No content script' });
        }
      }
    });
    return true; // Will respond asynchronously
  }
  
  return false;
});

/**
 * Badge update on tab change (optional visual feedback)
 */
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url?.includes('youtube.com')) {
      chrome.action.setBadgeBackgroundColor({ color: '#ff0000' });
      chrome.action.setBadgeText({ text: 'ON' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch {
    // Tab might not exist
  }
});

/**
 * Update badge when navigating
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    if (tab.url?.includes('youtube.com')) {
      chrome.action.setBadgeBackgroundColor({ color: '#ff0000' });
      chrome.action.setBadgeText({ text: 'ON' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  }
});
