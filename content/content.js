/**
 * YouTube Ad Skipper - Content Script
 * Lightweight, clean implementation with comprehensive edge case handling
 */

(function() {
  'use strict';

  // ============================================
  // CONFIGURATION
  // ============================================
  
  const CONFIG = {
    // Selectors for skip buttons (all known variants)
    skipButtonSelectors: [
      '.ytp-skip-ad-button',
      '.ytp-ad-skip-button',
      '.ytp-ad-skip-button-modern',
      '.ytp-ad-skip-button-slot button',
      '[id^="skip-button"]'
    ],
    
    // Selectors to detect ad is playing
    adIndicatorSelectors: [
      '.ad-showing',
      '.ytp-ad-player-overlay'
    ],
    
    // Selectors for ad containers
    adContainerSelector: '.video-ads.ytp-ad-module',
    
    // Performance settings
    checkInterval: 500,        // ms between checks
    debounceDelay: 100,        // ms debounce for mutations
    maxSpeedMultiplier: 16,    // max playback speed for unskippable ads
    
    // Storage keys
    storageKeys: {
      enabled: 'enabled',
      skipCount: 'skipCount',
      muteAds: 'muteAds',
      speedUpAds: 'speedUpAds'
    }
  };

  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  const state = {
    enabled: true,
    muteAds: true,
    speedUpAds: true,
    skipCount: 0,
    isAdPlaying: false,
    originalVolume: 1,
    originalPlaybackRate: 1,
    observer: null,
    checkIntervalId: null,
    initialized: false
  };

  // ============================================
  // UTILITY FUNCTIONS
  // ============================================
  
  /**
   * Safely query DOM element
   */
  function $(selector, context = document) {
    try {
      return context.querySelector(selector);
    } catch {
      return null;
    }
  }

  /**
   * Query with multiple selectors, return first match
   */
  function $any(selectors, context = document) {
    for (const selector of selectors) {
      const el = $(selector, context);
      if (el) return el;
    }
    return null;
  }

  /**
   * Check if element is visible and clickable
   */
  function isClickable(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && 
           style.visibility !== 'hidden' && 
           style.opacity !== '0' &&
           el.offsetParent !== null;
  }

  /**
   * Safe chrome runtime check
   */
  function isExtensionValid() {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }

  /**
   * Debounce function
   */
  function debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), delay);
    };
  }

  /**
   * Log with prefix (only in development)
   */
  function log(...args) {
    // Uncomment for debugging:
    // console.log('[YT Ad Skipper]', ...args);
  }

  // ============================================
  // CORE FUNCTIONALITY
  // ============================================
  
  /**
   * Check if an ad is currently playing
   */
  function isAdPlaying() {
    // Method 1: Check for ad-showing class on player
    const player = $('#movie_player');
    if (player?.classList.contains('ad-showing')) {
      return true;
    }
    
    // Method 2: Check for ad overlay
    if ($any(CONFIG.adIndicatorSelectors)) {
      return true;
    }
    
    // Method 3: Check ad container has content
    const adContainer = $(CONFIG.adContainerSelector);
    if (adContainer && adContainer.innerHTML.trim() !== '') {
      return true;
    }
    
    return false;
  }

  /**
   * Find and click skip button
   */
  function tryClickSkipButton() {
    const skipButton = $any(CONFIG.skipButtonSelectors);
    
    if (skipButton && isClickable(skipButton)) {
      skipButton.click();
      log('Clicked skip button');
      incrementSkipCount();
      return true;
    }
    
    return false;
  }

  /**
   * Skip ad by seeking to end (for unskippable ads)
   */
  function trySkipToEnd() {
    const video = $('video.html5-main-video');

    if (!video) return false;

    // Check if duration is valid
    if (!isFinite(video.duration) || video.duration <= 0) {
      return false;
    }

    // Seek to the very end to skip the ad
    video.currentTime = video.duration;
    log('Skipped to end');
    incrementSkipCount();
    return true;
  }

  /**
   * Speed up ad playback (deprecated - kept for compatibility)
   */
  function speedUpAd() {
    // No longer speeds up - we skip instead
    return;
  }

  /**
   * Mute ad
   */
  function muteAd() {
    if (!state.muteAds) return;
    
    const video = $('video.html5-main-video');
    if (!video) return;
    
    // Store original volume
    if (!video.muted && state.originalVolume === 1) {
      state.originalVolume = video.volume;
    }
    
    if (!video.muted) {
      video.muted = true;
      log('Muted ad');
    }
  }

  /**
   * Restore video settings after ad
   */
  function restoreVideoSettings() {
    const video = $('video.html5-main-video');
    if (!video) return;
    
    // Restore volume
    if (video.muted && state.muteAds) {
      video.muted = false;
      video.volume = state.originalVolume;
      log('Restored volume');
    }
    
    // Restore playback rate
    if (video.playbackRate !== 1 && state.speedUpAds) {
      video.playbackRate = 1;
      log('Restored playback rate');
    }
  }

  /**
   * Increment skip counter
   */
  function incrementSkipCount() {
    state.skipCount++;
    saveState();
    notifyPopup();
  }

  /**
   * Main ad handler - called when ad detected
   */
  function handleAd() {
    if (!state.enabled) return;

    // Try to click skip button first
    if (tryClickSkipButton()) {
      return;
    }

    // If no skip button, mute and skip to end immediately
    muteAd();
    trySkipToEnd();
  }

  /**
   * Main check function
   */
  function checkForAds() {
    if (!state.enabled) return;
    
    const adPlaying = isAdPlaying();
    
    // Ad just started
    if (adPlaying && !state.isAdPlaying) {
      state.isAdPlaying = true;
      log('Ad started');
      handleAd();
    }
    // Ad still playing
    else if (adPlaying && state.isAdPlaying) {
      handleAd();
    }
    // Ad ended
    else if (!adPlaying && state.isAdPlaying) {
      state.isAdPlaying = false;
      log('Ad ended');
      restoreVideoSettings();
    }
  }

  // ============================================
  // STORAGE & MESSAGING
  // ============================================
  
  /**
   * Load settings from storage
   */
  async function loadSettings() {
    if (!isExtensionValid()) return;
    
    try {
      const data = await chrome.storage.sync.get(Object.values(CONFIG.storageKeys));
      
      state.enabled = data.enabled !== false;
      state.muteAds = data.muteAds !== false;
      state.speedUpAds = data.speedUpAds !== false;
      state.skipCount = data.skipCount || 0;
      
      log('Settings loaded', state);
    } catch (e) {
      log('Failed to load settings', e);
    }
  }

  /**
   * Save state to storage
   */
  async function saveState() {
    if (!isExtensionValid()) return;
    
    try {
      await chrome.storage.sync.set({
        [CONFIG.storageKeys.skipCount]: state.skipCount
      });
    } catch (e) {
      log('Failed to save state', e);
    }
  }

  /**
   * Notify popup of state changes
   */
  function notifyPopup() {
    if (!isExtensionValid()) return;
    
    try {
      chrome.runtime.sendMessage({
        type: 'STATE_UPDATE',
        data: {
          skipCount: state.skipCount,
          isAdPlaying: state.isAdPlaying
        }
      }).catch(() => {});
    } catch {
      // Popup might not be open
    }
  }

  /**
   * Listen for messages from popup/background
   */
  function setupMessageListener() {
    if (!isExtensionValid()) return;
    
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      switch (message.type) {
        case 'GET_STATE':
          sendResponse({
            enabled: state.enabled,
            skipCount: state.skipCount,
            isAdPlaying: state.isAdPlaying
          });
          break;
          
        case 'SET_ENABLED':
          state.enabled = message.value;
          chrome.storage.sync.set({ enabled: message.value });
          sendResponse({ success: true });
          break;
          
        case 'SET_MUTE':
          state.muteAds = message.value;
          chrome.storage.sync.set({ muteAds: message.value });
          sendResponse({ success: true });
          break;
          
        case 'SET_SPEED':
          state.speedUpAds = message.value;
          chrome.storage.sync.set({ speedUpAds: message.value });
          sendResponse({ success: true });
          break;
          
        case 'RESET_COUNT':
          state.skipCount = 0;
          saveState();
          sendResponse({ success: true });
          break;
      }
      return true;
    });
  }

  /**
   * Listen for storage changes
   */
  function setupStorageListener() {
    if (!isExtensionValid()) return;
    
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      
      if (changes.enabled) state.enabled = changes.enabled.newValue;
      if (changes.muteAds) state.muteAds = changes.muteAds.newValue;
      if (changes.speedUpAds) state.speedUpAds = changes.speedUpAds.newValue;
    });
  }

  // ============================================
  // OBSERVERS & EVENT HANDLERS
  // ============================================
  
  /**
   * Setup MutationObserver for ad container
   */
  function setupObserver() {
    // Disconnect existing observer
    if (state.observer) {
      state.observer.disconnect();
    }
    
    const debouncedCheck = debounce(checkForAds, CONFIG.debounceDelay);
    
    state.observer = new MutationObserver((mutations) => {
      // Quick filter - only care about relevant mutations
      for (const mutation of mutations) {
        if (mutation.type === 'childList' || 
            (mutation.type === 'attributes' && mutation.attributeName === 'class')) {
          debouncedCheck();
          return;
        }
      }
    });
    
    // Observe player container or fallback to body
    const target = $('#movie_player') || $('ytd-player') || document.body;
    
    state.observer.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class']
    });
    
    log('Observer attached to', target.id || target.tagName);
  }

  /**
   * Setup interval check as fallback
   */
  function setupIntervalCheck() {
    if (state.checkIntervalId) {
      clearInterval(state.checkIntervalId);
    }
    
    state.checkIntervalId = setInterval(checkForAds, CONFIG.checkInterval);
  }

  /**
   * Handle YouTube SPA navigation
   */
  function setupNavigationHandler() {
    // YouTube fires this custom event on navigation
    document.addEventListener('yt-navigate-finish', () => {
      log('Navigation detected');
      setupObserver();
    });
    
    // Fallback: listen for URL changes
    let lastUrl = location.href;
    const urlObserver = new MutationObserver(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        log('URL changed');
        setupObserver();
      }
    });
    
    urlObserver.observe(document.body, { childList: true, subtree: true });
  }

  /**
   * Cleanup function
   */
  function cleanup() {
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    
    if (state.checkIntervalId) {
      clearInterval(state.checkIntervalId);
      state.checkIntervalId = null;
    }
    
    log('Cleanup complete');
  }

  // ============================================
  // INITIALIZATION
  // ============================================
  
  /**
   * Initialize the extension
   */
  async function init() {
    // Prevent duplicate initialization
    if (state.initialized || window.__YT_AD_SKIPPER__) {
      log('Already initialized');
      return;
    }
    
    window.__YT_AD_SKIPPER__ = true;
    state.initialized = true;
    
    log('Initializing...');
    
    // Load settings
    await loadSettings();
    
    // Setup message and storage listeners
    setupMessageListener();
    setupStorageListener();
    
    // Setup observers
    setupObserver();
    setupIntervalCheck();
    setupNavigationHandler();
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', cleanup);
    
    // Initial check
    checkForAds();
    
    log('Initialized successfully');
  }

  // Start when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
