/**
 * YouTube Ad Skipper - Popup Script
 * Clean, minimal UI controller
 */

(function() {
  'use strict';

  // ============================================
  // DOM ELEMENTS
  // ============================================
  
  const elements = {
    enableToggle: document.getElementById('enableToggle'),
    muteToggle: document.getElementById('muteToggle'),
    speedToggle: document.getElementById('speedToggle'),
    skipCount: document.getElementById('skipCount'),
    statusText: document.getElementById('statusText'),
    resetBtn: document.getElementById('resetBtn')
  };

  // ============================================
  // STATE
  // ============================================
  
  let state = {
    enabled: true,
    muteAds: true,
    speedUpAds: true,
    skipCount: 0
  };

  // ============================================
  // STORAGE FUNCTIONS
  // ============================================
  
  /**
   * Load settings from storage
   */
  async function loadSettings() {
    try {
      const data = await chrome.storage.sync.get([
        'enabled',
        'muteAds',
        'speedUpAds',
        'skipCount'
      ]);
      
      state.enabled = data.enabled !== false;
      state.muteAds = data.muteAds !== false;
      state.speedUpAds = data.speedUpAds !== false;
      state.skipCount = data.skipCount || 0;
      
      updateUI();
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  }

  /**
   * Save a single setting
   */
  async function saveSetting(key, value) {
    try {
      await chrome.storage.sync.set({ [key]: value });
    } catch (e) {
      console.error('Failed to save setting:', e);
    }
  }

  // ============================================
  // UI FUNCTIONS
  // ============================================
  
  /**
   * Update UI to reflect current state
   */
  function updateUI() {
    // Update toggles
    elements.enableToggle.checked = state.enabled;
    elements.muteToggle.checked = state.muteAds;
    elements.speedToggle.checked = state.speedUpAds;
    
    // Update skip count with animation
    const currentCount = parseInt(elements.skipCount.textContent) || 0;
    if (currentCount !== state.skipCount) {
      animateNumber(elements.skipCount, currentCount, state.skipCount);
    }
    
    // Update status text
    elements.statusText.textContent = state.enabled ? 'Active' : 'Paused';
    elements.statusText.classList.toggle('inactive', !state.enabled);
    
    // Update body class for styling
    document.body.classList.toggle('disabled', !state.enabled);
  }

  /**
   * Animate number change
   */
  function animateNumber(element, from, to) {
    const duration = 300;
    const start = performance.now();
    
    function update(currentTime) {
      const elapsed = currentTime - start;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      
      element.textContent = current.toLocaleString();
      
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }
    
    requestAnimationFrame(update);
    
    // Add pulse animation to stats card
    const statsCard = element.closest('.stats-card');
    if (statsCard) {
      statsCard.classList.add('pulse');
      setTimeout(() => statsCard.classList.remove('pulse'), 300);
    }
  }

  // ============================================
  // MESSAGE FUNCTIONS
  // ============================================
  
  /**
   * Send message to content script
   */
  async function sendToContentScript(message) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab?.id && tab.url?.includes('youtube.com')) {
        await chrome.tabs.sendMessage(tab.id, message);
      }
    } catch (e) {
      // Content script might not be loaded
    }
  }

  /**
   * Get state from content script
   */
  async function getContentScriptState() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab?.id && tab.url?.includes('youtube.com')) {
        const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_STATE' });
        if (response) {
          state.skipCount = response.skipCount || state.skipCount;
          updateUI();
        }
      }
    } catch (e) {
      // Content script might not be loaded
    }
  }

  // ============================================
  // EVENT HANDLERS
  // ============================================
  
  /**
   * Handle enable toggle change
   */
  function handleEnableToggle() {
    state.enabled = elements.enableToggle.checked;
    saveSetting('enabled', state.enabled);
    sendToContentScript({ type: 'SET_ENABLED', value: state.enabled });
    updateUI();
  }

  /**
   * Handle mute toggle change
   */
  function handleMuteToggle() {
    state.muteAds = elements.muteToggle.checked;
    saveSetting('muteAds', state.muteAds);
    sendToContentScript({ type: 'SET_MUTE', value: state.muteAds });
  }

  /**
   * Handle speed toggle change
   */
  function handleSpeedToggle() {
    state.speedUpAds = elements.speedToggle.checked;
    saveSetting('speedUpAds', state.speedUpAds);
    sendToContentScript({ type: 'SET_SPEED', value: state.speedUpAds });
  }

  /**
   * Handle reset button click
   */
  async function handleReset() {
    state.skipCount = 0;
    await saveSetting('skipCount', 0);
    sendToContentScript({ type: 'RESET_COUNT' });
    updateUI();
  }

  /**
   * Setup all event listeners
   */
  function setupEventListeners() {
    elements.enableToggle.addEventListener('change', handleEnableToggle);
    elements.muteToggle.addEventListener('change', handleMuteToggle);
    elements.speedToggle.addEventListener('change', handleSpeedToggle);
    elements.resetBtn.addEventListener('click', handleReset);
    
    // Listen for storage changes (from content script)
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      
      if (changes.skipCount) {
        state.skipCount = changes.skipCount.newValue;
        updateUI();
      }
    });
  }

  // ============================================
  // INITIALIZATION
  // ============================================
  
  async function init() {
    await loadSettings();
    setupEventListeners();
    getContentScriptState();
  }

  // Start
  init();

})();
