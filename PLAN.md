# REUIW Project Plan

## Vision
**REUIW** (Rebuild UI from Web) - A lightweight tool that takes a URL, extracts its UI (DOM, styles, interactions), and outputs a self-contained, clickable HTML prototype — no database, no backend, zero-config.

## Principles (from Inaam's workflow)
- **UI-first**: Start with interface, build extraction to support it
- **Lightweight by default**: HTML + vanilla JS → HTMX/Alpine.js only if needed
- **Zero-config**: No .env, Docker, terminal, API keys
- **Browser-first**: Double-click to run, works offline after extraction
- **Intake-friendly**: Visual form wizard for URL input

## Architecture

### Tier 1: Static HTML + Vanilla JS (Primary)
- Single `index.html` file - the main UI
- `extractor.js` - Playwright-based extraction script (run via Node.js)
- `generator.js` - HTML prototype generator
- `prototype.html` - Output template

### Tier 2: Alpine.js (if interactions needed)
- For interactive prototype features (tabs, modals, dropdowns)

## Core Components

### 1. Input UI (`index.html`)
- Visual form wizard: "Paste a URL → Click Extract → Get Prototype"
- Progress indicators
- Drag-drop for HTML files too
- Preview of extracted UI before generating

### 2. Extraction Engine (`extractor.js`)
- Uses Playwright (already in REA deps)
- Navigates to URL
- Captures:
  - Full DOM tree
  - Computed styles for each element
  - Event handlers (click, hover, input, etc.)
  - Network requests (for assets)
  - Screenshots at multiple viewports
- Outputs structured JSON

### 3. Prototype Generator (`generator.js`)
- Takes extraction JSON
- Generates self-contained `prototype.html`
- Inlines all CSS
- Recreates interactions with vanilla JS/Alpine.js
- Handles responsive breakpoints
- Preserves assets (images, fonts) as data URIs or local files

### 4. Output: `prototype.html`
- Single file, works offline
- Clickable interactions (buttons, links, forms, dropdowns, modals)
- Responsive
- No external dependencies

## Implementation Phases

### Phase 1: Core Extraction (Week 1)
- [ ] Set up Playwright extraction script
- [ ] Capture DOM + computed styles
- [ ] Capture event handlers
- [ ] Save assets (images, fonts)
- [ ] Output structured JSON

### Phase 2: Prototype Generation (Week 1-2)
- [ ] Build HTML generator from JSON
- [ ] Inline CSS generation
- [ ] Interaction recreation (click, hover, form input)
- [ ] Asset embedding (data URIs)
- [ ] Responsive handling

### Phase 3: Input UI (Week 2)
- [ ] Build `index.html` wizard
- [ ] URL input + validation
- [ ] Progress UI during extraction
- [ ] Preview extracted components
- [ ] Download prototype button

### Phase 4: Polish & Harden (Week 2-3)
- [ ] Error handling & user feedback
- [ ] Cross-browser testing
- [ ] Performance optimization
- [ ] Documentation
- [ ] Security review (per Inaam's workflow)

## Tech Stack
- **Runtime**: Node.js (for extraction) + Browser (for UI)
- **Extraction**: Playwright (from REA deps)
- **UI**: Single HTML + Vanilla JS (Tier 1)
- **Interactions**: Alpine.js v3 (Tier 2, ~15KB) if needed
- **Styling**: Vanilla CSS, CSS Variables
- **Build**: None (zero-config)

## Security Gates (per Inaam's workflow)
- bandit SAST
- pip-audit (for any Python)
- trufflehog3/detect-secrets
- prompt-injection tests
- hypothesis input-validation
- mypy --strict (for TS)
- ruff (for Python)

## Project Structure
```
REUIW/
├── index.html           # Main UI - URL input wizard
├── extractor.js         # Playwright extraction (Node.js)
├── generator.js         # Prototype generator (Node.js)
├── prototype-template.html  # Template for output
├── assets/              # Extracted assets (images, fonts)
├── output/              # Generated prototypes
├── package.json         # Minimal deps (playwright, alpinejs)
└── README.md
```

## Questions for Inaam

1. **Target URLs**: Any specific types? (SPA, static sites, React/Vue apps, legacy)
2. **Interaction fidelity**: Full JS recreation or visual clone with basic interactions?
3. **Asset handling**: Embed all as data URIs (large files) or separate assets folder?
4. **Authentication**: Handle login-required pages? (cookies, auth flow)
5. **Output format**: Single HTML file or folder with assets?
6. **Batch processing**: Multiple URLs at once?