/**
 * REUIW Generator - Creates self-contained clickable HTML prototype from extraction JSON
 */

export { generate };

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join, dirname, basename, extname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, 'output');
const ASSETS_DIR = join(OUTPUT_DIR, 'assets');

/**
 * Convert extraction DOM to HTML string
 */
function domToHtml(node, options = {}) {
  if (!node) return '';
  
  const { 
    includeStyles = true, 
    includeDataAttrs = true,
    inlineAssets = true,
    assetMap = {} 
  } = options;
  
  const { tagName, attributes = {}, computedStyles = {}, children = [], innerText = '' } = node;
  
  // Skip certain elements
  if (['script', 'style', 'noscript'].includes(tagName)) return '';
  
  // Build attributes string
  let attrsStr = '';
  for (const [key, value] of Object.entries(attributes)) {
    // Skip event handlers (we'll recreate them)
    if (key.startsWith('on')) continue;
    // Skip style attribute (we'll use computed styles)
    if (key === 'style') continue;
    attrsStr += ` ${key}="${escapeHtml(value)}"`;
  }
  
  // Add data attributes for prototype functionality
  if (includeDataAttrs) {
    attrsStr += ` data-reuwi-tag="${tagName}"`;
    if (attributes.id) attrsStr += ` data-reuwi-id="${attributes.id}"`;
    if (attributes.class) attrsStr += ` data-reuwi-class="${attributes.class}"`;
  }
  
  // Build inline styles from computed styles
  let styleStr = '';
  if (includeStyles && Object.keys(computedStyles).length > 0) {
    const importantStyles = filterImportantStyles(computedStyles);
    if (Object.keys(importantStyles).length > 0) {
      styleStr = Object.entries(importantStyles)
        .map(([prop, val]) => `${kebabCase(prop)}: ${val};`)
        .join(' ');
      attrsStr += ` style="${escapeHtml(styleStr)}"`;
    }
  }
  
  // Handle self-closing tags
  const selfClosing = ['img', 'br', 'hr', 'input', 'meta', 'link', 'area', 'base', 'col', 'embed', 'param', 'source', 'track', 'wbr'];
  
  // Process children
  let childrenHtml = '';
  for (const child of children) {
    childrenHtml += domToHtml(child, options);
  }
  
  // Handle text content for leaf nodes
  if (children.length === 0 && innerText && !selfClosing.includes(tagName)) {
    // Only add text if no children and not self-closing
    childrenHtml = escapeHtml(innerText);
  }
  
  // Special handling for img - use local asset
  if (tagName === 'img' && inlineAssets && attributes.src) {
    const assetKey = attributes.src;
    if (assetMap[assetKey]) {
      attrsStr = attrsStr.replace(`src="${escapeHtml(attributes.src)}"`, `src="${assetMap[assetKey]}"`);
    }
  }
  
  if (selfClosing.includes(tagName)) {
    return `<${tagName}${attrsStr}>`;
  }
  
  return `<${tagName}${attrsStr}>${childrenHtml}</${tagName}>`;
}

/**
 * Filter computed styles to only include important/visible ones
 */
function filterImportantStyles(styles) {
  const important = [
    'display', 'position', 'top', 'right', 'bottom', 'left',
    'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
    'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
    'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'color', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat',
    'fontSize', 'fontFamily', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textAlign', 'textDecoration', 'textTransform',
    'border', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft',
    'borderRadius', 'borderColor', 'borderStyle', 'borderWidth',
    'boxShadow', 'opacity', 'visibility', 'overflow', 'overflowX', 'overflowY',
    'flex', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent', 'gap',
    'grid', 'gridTemplateColumns', 'gridTemplateRows', 'gridTemplateAreas',
    'zIndex', 'transform', 'transition', 'animation',
    'cursor', 'pointerEvents', 'userSelect',
    'whiteSpace', 'wordBreak', 'overflowWrap',
    'verticalAlign', 'float', 'clear'
  ];
  
  const result = {};
  for (const prop of important) {
    if (styles[prop] && styles[prop] !== 'initial' && styles[prop] !== 'inherit' && styles[prop] !== 'unset' && styles[prop] !== 'normal' && styles[prop] !== 'none' && styles[prop] !== '0px' && styles[prop] !== '0') {
      result[prop] = styles[prop];
    }
  }
  
  // Also include any custom properties (CSS variables)
  for (const [key, value] of Object.entries(styles)) {
    if (key.startsWith('--')) {
      result[key] = value;
    }
  }
  
  return result;
}

function kebabCase(str) {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generate CSS from stylesheets and CSS variables
 */
function generateCss(extraction) {
  let css = '';
  
  // CSS Variables
  if (extraction.cssVars && Object.keys(extraction.cssVars).length > 0) {
    css += ':root {\n';
    for (const [key, value] of Object.entries(extraction.cssVars)) {
      css += `  ${key}: ${value};\n`;
    }
    css += '}\n\n';
  }
  
  // Reset and base styles
  css += `
/* REUIW Prototype Base Styles */
*, *::before, *::after { box-sizing: border-box; }
html { font-size: 16px; -webkit-text-size-adjust: 100%; }
body { margin: 0; min-height: 100vh; }

/* Focus visible for accessibility */
:focus-visible { outline: 2px solid #0066cc; outline-offset: 2px; }

/* Selection */
::selection { background: #0066cc; color: white; }

/* Prototype interaction states */
[data-reuwi-interactive]:hover { cursor: pointer; }
[data-reuwi-interactive]:active { transform: scale(0.98); transition: transform 0.05s; }
`;
  
  // Add extracted stylesheets (simplified)
  if (extraction.stylesheets) {
    for (const sheet of extraction.stylesheets) {
      if (sheet.rules && !sheet.error) {
        // Only include non-media-query rules for simplicity
        const rules = sheet.rules.split('}').map(r => r.trim()).filter(r => r && !r.includes('@media') && !r.includes('@keyframes') && !r.includes('@font-face'));
        if (rules.length > 0) {
          css += `\n/* From: ${sheet.href || 'inline'} */\n`;
          css += rules.join('}\n') + '}\n';
        }
      }
    }
  }
  
  return css;
}

/**
 * Generate JavaScript for interactions
 */
function generateJs(extraction) {
  return `
/**
 * REUIW Prototype Interactions
 * Auto-generated from extracted page
 */

(function() {
  'use strict';
  
  // State management
  const state = {
    modals: new Set(),
    dropdowns: new Set(),
    tabs: new Map(),
    forms: new Map()
  };
  
  // Initialize all interactions
  function init() {
    initButtons();
    initLinks();
    initForms();
    initDropdowns();
    initModals();
    initTabs();
    initAccordions();
    initTooltips();
    initCarousels();
    initNavigation();
    console.log('🎯 REUIW Prototype initialized');
  }
  
  // Button interactions
  function initButtons() {
    document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]').forEach(btn => {
      btn.setAttribute('data-reuwi-interactive', 'true');
      btn.addEventListener('click', handleButtonClick);
      btn.addEventListener('mousedown', () => btn.style.transform = 'scale(0.98)');
      btn.addEventListener('mouseup', () => btn.style.transform = '');
      btn.addEventListener('mouseleave', () => btn.style.transform = '');
    });
  }
  
  function handleButtonClick(e) {
    const btn = e.currentTarget;
    const action = btn.getAttribute('data-action') || btn.getAttribute('onclick') || '';
    
    // Visual feedback
    btn.style.transition = 'transform 0.1s, box-shadow 0.1s';
    btn.style.transform = 'scale(0.96)';
    setTimeout(() => btn.style.transform = '', 100);
    
    // Handle common actions
    if (action.includes('modal') || btn.hasAttribute('data-modal')) {
      const modalId = btn.getAttribute('data-modal') || btn.getAttribute('aria-controls');
      if (modalId) openModal(modalId);
    }
    
    if (action.includes('dropdown') || btn.hasAttribute('aria-expanded')) {
      const dropdownId = btn.getAttribute('aria-controls') || btn.getAttribute('data-dropdown');
      if (dropdownId) toggleDropdown(dropdownId, btn);
    }
    
    // Log for debugging
    console.log('🔘 Button clicked:', btn.textContent?.trim() || btn.getAttribute('aria-label') || 'button');
  }
  
  // Link interactions
  function initLinks() {
    document.querySelectorAll('a[href]').forEach(link => {
      link.setAttribute('data-reuwi-interactive', 'true');
      link.addEventListener('click', handleLinkClick);
    });
  }
  
  function handleLinkClick(e) {
    const link = e.currentTarget;
    const href = link.getAttribute('href');
    
    // Internal links - prevent navigation, show toast
    if (href.startsWith('#') || href.startsWith('/') || href.startsWith('./')) {
      e.preventDefault();
      showToast(\`Navigation to "\${href}" (prototype mode)\`);
      console.log('🔗 Link clicked:', href);
      
      // Smooth scroll for anchors
      if (href.startsWith('#')) {
        const target = document.querySelector(href);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      }
    }
    // External links - allow but warn
    else if (href.startsWith('http')) {
      console.log('🔗 External link:', href);
    }
  }
  
  // Form interactions
  function initForms() {
    document.querySelectorAll('form').forEach(form => {
      form.addEventListener('submit', handleFormSubmit);
      form.querySelectorAll('input, select, textarea').forEach(input => {
        input.addEventListener('focus', () => input.setAttribute('data-focused', 'true'));
        input.addEventListener('blur', () => input.removeAttribute('data-focused'));
        input.addEventListener('input', () => validateInput(input));
      });
    });
  }
  
  function handleFormSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData);
    console.log('📝 Form submitted:', data);
    showToast('Form submitted (prototype mode) - Data logged to console');
  }
  
  function validateInput(input) {
    const valid = input.checkValidity();
    input.setAttribute('data-valid', valid);
    if (!valid) input.setAttribute('data-invalid', 'true');
    else input.removeAttribute('data-invalid');
  }
  
  // Dropdown interactions
  function initDropdowns() {
    document.querySelectorAll('[role="menu"], [role="listbox"], .dropdown-menu, [data-dropdown]').forEach(dd => {
      dd.style.display = 'none';
      dd.setAttribute('data-reuwi-dropdown', 'true');
    });
    
    document.querySelectorAll('[aria-haspopup="true"], [data-dropdown-toggle]').forEach(trigger => {
      trigger.setAttribute('data-reuwi-interactive', 'true');
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const dropdownId = trigger.getAttribute('aria-controls') || trigger.getAttribute('data-dropdown-toggle');
        if (dropdownId) toggleDropdown(dropdownId, trigger);
      });
    });
    
    // Close on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-reuwi-dropdown], [aria-haspopup="true"], [data-dropdown-toggle]')) {
        closeAllDropdowns();
      }
    });
  }
  
  function toggleDropdown(id, trigger) {
    const dropdown = document.getElementById(id) || document.querySelector(\`[data-dropdown="\${id}"]\`);
    if (!dropdown) return;
    
    const isOpen = dropdown.style.display !== 'none';
    closeAllDropdowns();
    
    if (!isOpen) {
      dropdown.style.display = 'block';
      dropdown.setAttribute('data-open', 'true');
      trigger.setAttribute('aria-expanded', 'true');
      state.dropdowns.add(dropdown);
      
      // Position dropdown
      positionDropdown(trigger, dropdown);
    } else {
      dropdown.style.display = 'none';
      dropdown.removeAttribute('data-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  }
  
  function closeAllDropdowns() {
    document.querySelectorAll('[data-reuwi-dropdown][data-open]').forEach(dd => {
      dd.style.display = 'none';
      dd.removeAttribute('data-open');
    });
    document.querySelectorAll('[aria-expanded="true"]').forEach(t => t.setAttribute('aria-expanded', 'false'));
    state.dropdowns.clear();
  }
  
  function positionDropdown(trigger, dropdown) {
    const rect = trigger.getBoundingClientRect();
    dropdown.style.position = 'fixed';
    dropdown.style.top = rect.bottom + window.scrollY + 'px';
    dropdown.style.left = rect.left + window.scrollX + 'px';
    dropdown.style.zIndex = '9999';
    dropdown.style.minWidth = rect.width + 'px';
  }
  
  // Modal interactions
  function initModals() {
    document.querySelectorAll('[role="dialog"], .modal, [data-modal]').forEach(modal => {
      modal.style.display = 'none';
      modal.setAttribute('data-reuwi-modal', 'true');
      
      // Close button
      modal.querySelectorAll('[data-close], .modal-close, [aria-label="Close"]').forEach(btn => {
        btn.addEventListener('click', () => closeModal(modal.id || modal.getAttribute('data-modal')));
      });
      
      // Close on backdrop click
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal.id || modal.getAttribute('data-modal'));
      });
    });
  }
  
  function openModal(id) {
    const modal = document.getElementById(id) || document.querySelector(\`[data-modal="\${id}"]\`);
    if (!modal) return;
    
    modal.style.display = 'flex';
    modal.setAttribute('data-open', 'true');
    modal.setAttribute('aria-modal', 'true');
    modal.removeAttribute('aria-hidden');
    state.modals.add(modal);
    
    // Trap focus
    trapFocus(modal);
    
    // ESC to close
    document.addEventListener('keydown', handleModalKeydown);
  }
  
  function closeModal(id) {
    const modal = document.getElementById(id) || document.querySelector(\`[data-modal="\${id}"]\`);
    if (!modal) return;
    
    modal.style.display = 'none';
    modal.removeAttribute('data-open');
    modal.setAttribute('aria-hidden', 'true');
    modal.removeAttribute('aria-modal');
    state.modals.delete(modal);
    
    document.removeEventListener('keydown', handleModalKeydown);
  }
  
  function handleModalKeydown(e) {
    if (e.key === 'Escape') {
      for (const modal of state.modals) closeModal(modal.id || modal.getAttribute('data-modal'));
    }
    if (e.key === 'Tab') trapFocusTab(e);
  }
  
  function trapFocus(modal) {
    const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable.length) focusable[0].focus();
  }
  
  function trapFocusTab(e) {
    for (const modal of state.modals) {
      const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    }
  }
  
  // Tab interactions
  function initTabs() {
    document.querySelectorAll('[role="tablist"], .tabs, [data-tabs]').forEach(tablist => {
      const tabs = tablist.querySelectorAll('[role="tab"], .tab, [data-tab]');
      const panels = tablist.querySelectorAll('[role="tabpanel"], .tab-panel, [data-tabpanel]');
      
      tabs.forEach((tab, index) => {
        tab.setAttribute('data-reuwi-interactive', 'true');
        tab.addEventListener('click', () => activateTab(tabs, panels, index));
        
        // Keyboard navigation
        tab.addEventListener('keydown', (e) => {
          let newIndex = index;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') newIndex = (index + 1) % tabs.length;
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') newIndex = (index - 1 + tabs.length) % tabs.length;
          if (e.key === 'Home') newIndex = 0;
          if (e.key === 'End') newIndex = tabs.length - 1;
          if (newIndex !== index) {
            e.preventDefault();
            tabs[newIndex].focus();
            activateTab(tabs, panels, newIndex);
          }
        });
      });
      
      // Activate first tab
      if (tabs.length) activateTab(tabs, panels, 0);
    });
  }
  
  function activateTab(tabs, panels, index) {
    tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', i === index);
      t.setAttribute('tabindex', i === index ? '0' : '-1');
    });
    panels.forEach((p, i) => {
      p.hidden = i !== index;
      p.setAttribute('aria-hidden', i !== index);
    });
  }
  
  // Accordion interactions
  function initAccordions() {
    document.querySelectorAll('[role="heading"] > [aria-expanded], .accordion-header, [data-accordion]').forEach(header => {
      header.setAttribute('data-reuwi-interactive', 'true');
      header.addEventListener('click', () => toggleAccordion(header));
      header.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleAccordion(header);
        }
      });
    });
  }
  
  function toggleAccordion(header) {
    const expanded = header.getAttribute('aria-expanded') === 'true';
    const panel = header.nextElementSibling || document.getElementById(header.getAttribute('aria-controls'));
    if (!panel) return;
    
    header.setAttribute('aria-expanded', !expanded);
    panel.hidden = expanded;
    panel.style.maxHeight = expanded ? '0' : panel.scrollHeight + 'px';
    panel.style.transition = 'max-height 0.3s ease, opacity 0.2s';
    panel.style.overflow = 'hidden';
    panel.style.opacity = expanded ? '0' : '1';
  }
  
  // Tooltip interactions
  function initTooltips() {
    document.querySelectorAll('[data-tooltip], [title]').forEach(el => {
      const text = el.getAttribute('data-tooltip') || el.getAttribute('title');
      if (!text) return;
      el.removeAttribute('title');
      
      let tooltip = null;
      el.addEventListener('mouseenter', () => {
        tooltip = document.createElement('div');
        tooltip.className = 'reuwi-tooltip';
        tooltip.textContent = text;
        tooltip.style.cssText = 'position:fixed;background:#333;color:white;padding:8px 12px;border-radius:4px;font-size:14px;z-index:10000;pointer-events:none;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.2)';
        document.body.appendChild(tooltip);
        positionTooltip(el, tooltip);
      });
      el.addEventListener('mouseleave', () => {
        if (tooltip) tooltip.remove();
        tooltip = null;
      });
      el.addEventListener('mousemove', () => {
        if (tooltip) positionTooltip(el, tooltip);
      });
    });
  }
  
  function positionTooltip(el, tooltip) {
    const rect = el.getBoundingClientRect();
    tooltip.style.left = rect.left + window.scrollX + (rect.width - tooltip.offsetWidth) / 2 + 'px';
    tooltip.style.top = rect.top + window.scrollY - tooltip.offsetHeight - 8 + 'px';
  }
  
  // Carousel/slider interactions
  function initCarousels() {
    document.querySelectorAll('[data-carousel], .carousel, .slider').forEach(carousel => {
      const slides = carousel.querySelectorAll('[data-slide], .slide, .carousel-item');
      const prevBtn = carousel.querySelector('[data-prev], .prev, .carousel-control-prev');
      const nextBtn = carousel.querySelector('[data-next], .next, .carousel-control-next');
      let current = 0;
      
      if (slides.length <= 1) return;
      
      function showSlide(index) {
        slides.forEach((s, i) => {
          s.style.display = i === index ? 'block' : 'none';
          s.setAttribute('aria-hidden', i !== index);
        });
        current = index;
      }
      
      if (prevBtn) {
        prevBtn.addEventListener('click', () => showSlide((current - 1 + slides.length) % slides.length));
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => showSlide((current + 1) % slides.length));
      }
      
      // Auto-play
      let interval = setInterval(() => showSlide((current + 1) % slides.length), 5000);
      carousel.addEventListener('mouseenter', () => clearInterval(interval));
      carousel.addEventListener('mouseleave', () => interval = setInterval(() => showSlide((current + 1) % slides.length), 5000));
      
      showSlide(0);
    });
  }
  
  // Navigation interactions (mobile menu, etc.)
  function initNavigation() {
    document.querySelectorAll('[data-nav-toggle], .navbar-toggler, .menu-toggle').forEach(toggle => {
      toggle.setAttribute('data-reuwi-interactive', 'true');
      toggle.addEventListener('click', () => {
        const targetId = toggle.getAttribute('data-target') || toggle.getAttribute('aria-controls');
        const target = document.getElementById(targetId);
        if (target) {
          const isOpen = target.style.display !== 'none';
          target.style.display = isOpen ? 'none' : 'block';
          toggle.setAttribute('aria-expanded', !isOpen);
        }
      });
    });
  }
  
  // Toast notifications
  function showToast(message, duration = 3000) {
    let container = document.getElementById('reuwi-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'reuwi-toast-container';
      container.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:10001;display:flex;flex-direction:column;gap:8px;pointer-events:none';
      document.body.appendChild(container);
    }
    
    const toast = document.createElement('div');
    toast.textContent = message;
    toast.style.cssText = 'background:#1a1a1a;color:white;padding:12px 20px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,0.3);font-size:14px;max-width:300px;animation:slideIn 0.3s ease';
    
    // Add animation keyframes if not exists
    if (!document.getElementById('reuwi-toast-style')) {
      const style = document.createElement('style');
      style.id = 'reuwi-toast-style';
      style.textContent = '@keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }';
      document.head.appendChild(style);
    }
    
    container.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
  }
  
  // Initialize when DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  
  // Expose for debugging
  window.REUIW = { state, showToast, openModal, closeModal };
})();
`;
}

/**
 * Generate the complete prototype HTML
 */
function generatePrototype(extraction, assetMap = {}) {
  const { metadata, dom, cssVars, stylesheets } = extraction;
  
  const htmlContent = domToHtml(dom, { 
    includeStyles: true, 
    includeDataAttrs: true,
    inlineAssets: true,
    assetMap
  });
  
  const css = generateCss(extraction);
  const js = generateJs(extraction);
  
  // Build asset map for inlining
  const assetLinks = [];
  if (extraction.assets) {
    for (const asset of extraction.assets) {
      if (asset.localPath && asset.contentType?.startsWith('image/')) {
        // For images, we'll use the local path
        assetLinks.push(`<link rel="preload" as="image" href="${asset.localPath}">`);
      } else if (asset.localPath && asset.contentType?.startsWith('font/')) {
        assetLinks.push(`<link rel="preload" as="font" type="${asset.contentType}" href="${asset.localPath}" crossorigin>`);
      }
    }
  }
  
  const prototypeHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="generator" content="REUIW v1.0">
  <meta name="source-url" content="${metadata.url}">
  <meta name="extracted-at" content="${metadata.extractedAt}">
  <title>${escapeHtml(metadata.title || 'REUIW Prototype')}</title>
  
  ${assetLinks.join('\n  ')}
  
  <style>
${css}
  </style>
</head>
<body>
${htmlContent}

  <script>
${js}
  </script>
</body>
</html>`;
  
  return prototypeHtml;
}

/**
 * Main generation function
 */
async function generate(extractionFile, outputFile) {
  console.log(`🔨 Generating prototype from: ${extractionFile}`);
  
  const extraction = JSON.parse(readFileSync(extractionFile, 'utf-8'));
  
  // Build asset map for inlining
  const assetMap = {};
  if (extraction.assets) {
    for (const asset of extraction.assets) {
      if (asset.originalUrl && asset.localPath) {
        assetMap[asset.originalUrl] = asset.localPath;
      }
    }
  }
  
  const prototypeHtml = generatePrototype(extraction, assetMap);
  
  writeFileSync(outputFile, prototypeHtml);
  
  console.log(`✅ Prototype generated: ${outputFile}`);
  console.log(`   Size: ${(prototypeHtml.length / 1024).toFixed(1)} KB`);
  
  return outputFile;
}

// CLI - only run when executed directly
const isMainModule = process.argv[1] && process.argv[1].endsWith('generator.js');
if (isMainModule) {
  const extractionFile = process.argv[2];
  const outputFile = process.argv[3] || extractionFile.replace('.json', '-prototype.html');

  if (!extractionFile) {
    console.error('Usage: node generator.js <extraction.json> [output.html]');
    process.exit(1);
  }

  if (!existsSync(extractionFile)) {
    console.error(`File not found: ${extractionFile}`);
    process.exit(1);
  }

  generate(extractionFile, outputFile).catch(console.error);
}