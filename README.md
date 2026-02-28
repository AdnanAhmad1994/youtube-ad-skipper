# YouTube Ad Skipper

A lightweight Chrome extension that automatically skips ads on YouTube. **Not an ad blocker** - it simply automates clicking the skip button, supporting content creators while saving you time.

## ✨ Features

- **Auto-Skip Ads**: Automatically clicks the skip button when available
- **Speed Up Unskippable Ads**: Plays non-skippable ads at 16x speed
- **Mute Ads**: Silences ads while they play
- **Skip Counter**: Tracks how many ads have been skipped
- **Per-Option Toggle**: Enable/disable features individually
- **Lightweight**: Minimal resource usage, clean codebase

## 🚀 Installation

### From Chrome Web Store
*(Coming soon)*

### Manual Installation (Developer Mode)
1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (top right toggle)
4. Click "Load unpacked"
5. Select the `youtube-ad-skipper` folder

## 📁 Project Structure

```
youtube-ad-skipper/
├── manifest.json          # Extension configuration
├── background/
│   └── service-worker.js  # Background service worker
├── content/
│   └── content.js         # Main ad skipper logic
├── popup/
│   ├── popup.html         # Popup UI markup
│   ├── popup.css          # Popup styles
│   └── popup.js           # Popup controller
└── icons/
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

## 🔧 How It Works

1. **Content Script** runs on YouTube pages
2. **MutationObserver** watches for ad indicators
3. When an ad is detected:
   - Attempts to click skip button (if available)
   - Speeds up playback to 16x (for unskippable ads)
   - Mutes the ad audio
4. After ad ends, restores normal playback

## ⚙️ Permissions

This extension requires minimal permissions:

| Permission | Reason |
|------------|--------|
| `storage` | Save your preferences and skip count |
| `*://*.youtube.com/*` | Run on YouTube pages only |

## 🛡️ Privacy

- **No data collection**: We don't collect any personal data
- **No remote code**: All code runs locally
- **No network requests**: Extension works offline
- **Open source**: Fully auditable code

## 🤝 Why This Isn't an Ad Blocker

This extension:
- ✅ Clicks the skip button (like you would manually)
- ✅ Lets ads load and play (just faster)
- ✅ Supports creator revenue (ads are "watched")
- ❌ Does NOT block ad requests
- ❌ Does NOT hide ad elements
- ❌ Does NOT modify network traffic

## 📋 Chrome Web Store Compliance

- ✅ Manifest V3
- ✅ Minimal permissions
- ✅ Clear, accurate description
- ✅ No deceptive behavior
- ✅ Privacy compliant

## 🐛 Troubleshooting

**Extension not working?**
1. Make sure you're on youtube.com
2. Check if the extension is enabled
3. Try refreshing the page
4. Check if the extension icon shows "ON"

**Ads not skipping?**
- YouTube may have updated their UI
- Please report issues with the specific ad type

## 📝 License

MIT License - see LICENSE file

## 🙏 Credits

Made with ❤️ for a better YouTube experience.

---

**Disclaimer**: This extension is not affiliated with or endorsed by YouTube or Google.
