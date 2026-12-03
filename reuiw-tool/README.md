# REUIW - Rebuild UI from Web

> Extract UI from any website and generate a **self-contained, clickable HTML prototype** — no database, no backend, zero-config.

## ✨ Features

- **🎯 Visual URL Wizard** - Paste a URL, click Extract, get a prototype
- **🌳 Full DOM Extraction** - Captures structure, computed styles, interactions
- **🖼️ Asset Download** - Images, fonts, media embedded locally
- **📸 Multi-viewport Screenshots** - Mobile, tablet, desktop, wide
- **🔘 Interactive Prototype** - Buttons, forms, dropdowns, modals, tabs, accordions work!
- **📦 Single HTML Output** - Works offline, no dependencies
- **🚀 Zero Config** - Double-click to run, no .env, no Docker, no API keys

## 🚀 Quick Start

### Option 1: Double-click to run (Windows)
```bash
# Run the launcher
node launch.js
```

### Option 2: Command line
```bash
# Install dependencies
cd reuiw-tool
npm install

# Install Playwright browser
npx playwright install chromium

# Start server (opens browser automatically)
node launch.js
```

### Option 3: Direct extraction (CLI)
```bash
# Extract a page
node extractor.js https://example.com

# Generate prototype from extraction
node generator.js output/extraction-example-com-2024-01-15.json
```

## 📁 Project Structure

```
reuiw-tool/
├── index.html           # Main UI (served at localhost:3456)
├── extractor.js         # Playwright-based extraction engine
├── generator.js         # HTML prototype generator
├── server.js            # Local API server (Express + WebSocket)
├── launch.js            # One-click launcher
├── package.json
├── public/              # Static files served by server
│   └── index.html
├── output/              # Generated extractions & prototypes
│   └── assets/          # Downloaded images, fonts, screenshots
└── node_modules/
```

## 🎮 How It Works

1. **Enter URL** - Paste any website URL in the visual wizard
2. **Configure** - Choose what to extract (assets, screenshots, interactions, styles)
3. **Extract** - Playwright navigates, captures DOM, styles, assets, screenshots
4. **Generate** - Creates a self-contained `prototype.html` with:
   - All computed CSS inlined
   - Assets embedded as local files
   - Interactive JavaScript for buttons, forms, dropdowns, modals, tabs, etc.
5. **Download** - Single HTML file, works offline in any browser

## 🛠️ Tech Stack

- **Extraction**: Playwright (Chromium) - same engine as REA
- **Server**: Express + WebSocket for real-time progress
- **UI**: Single HTML + Vanilla JS (Tier 1 - zero build)
- **Interactions**: Custom vanilla JS (no framework)
- **Styling**: CSS Variables, modern CSS

## 🔧 Configuration

Edit `extractor.js` options:
```javascript
{
  waitUntil: 'networkidle',  // 'load' | 'domcontentloaded' | 'networkidle'
  maxDepth: 8,               // DOM traversal depth
  captureScreenshots: true,  // Multi-viewport screenshots
  extractAssets: true,       // Download images, fonts
  userAgent: 'REUIW/1.0'
}
```

## 📋 Requirements

- Node.js 20+
- npm
- ~200MB for Playwright Chromium

## 🔒 Security

- Runs locally only - no data sent to external servers
- No authentication required
- No database, no backend
- All processing on your machine

## 📖 Based On

Built on top of the **REA (Reverse Engineer Anything)** codebase, leveraging its Playwright/CDP infrastructure for web inspection.

## 🎯 Roadmap

- [ ] SPA support (React, Vue, Svelte hydration detection)
- [ ] Authentication flow handling (cookie import)
- [ ] Batch extraction (multiple URLs)
- [ ] Component library export (React, Vue, HTML snippets)
- [ ] Visual diff comparison
- [ ] CI/CD integration

## 📄 License

MIT