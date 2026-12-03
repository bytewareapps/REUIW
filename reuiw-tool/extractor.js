/**
 * REUIW Extractor - Uses Playwright to extract UI from a web page
 * Outputs structured JSON with DOM, styles, interactions, and assets
 */

export { extract };

import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const OUTPUT_DIR = join(__dirname, 'output');
const ASSETS_DIR = join(OUTPUT_DIR, 'assets');

if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
if (!existsSync(ASSETS_DIR)) mkdirSync(ASSETS_DIR, { recursive: true });

/**
 * Extract all computed styles for an element
 */
async function extractComputedStyles(page, elementHandle) {
  return await elementHandle.evaluate((el) => {
    const styles = window.getComputedStyle(el);
    const result = {};
    for (let i = 0; i < styles.length; i++) {
      const prop = styles[i];
      const value = styles.getPropertyValue(prop);
      if (value && value !== 'initial' && value !== 'inherit' && value !== 'unset') {
        result[prop] = value;
      }
    }
    return result;
  });
}

/**
 * Extract event listeners from an element
 */
async function extractEventListeners(page, elementHandle) {
  return await elementHandle.evaluate((el) => {
    const events = {};
    const getEventListeners = (el) => {
      // This is a best-effort approach since we can't directly access event listeners
      // We'll look for common event attributes and inline handlers
      const attrs = {};
      for (const attr of el.attributes) {
        if (attr.name.startsWith('on')) {
          attrs[attr.name] = attr.value;
        }
      }
      return attrs;
    };
    return getEventListeners(el);
  });
}

/**
 * Extract element data recursively
 */
async function extractElement(page, elementHandle, depth = 0, maxDepth = 10) {
  if (depth > maxDepth) return null;

  try {
    const tagName = await elementHandle.evaluate(el => el.tagName.toLowerCase());
    
    // Skip script, style, noscript, iframe (handle separately)
    if (['script', 'style', 'noscript', 'iframe'].includes(tagName)) {
      if (tagName === 'iframe') {
        // Try to extract iframe content
        return await extractIframe(page, elementHandle, depth);
      }
      return null;
    }

    const attributes = await elementHandle.evaluate(el => {
      const attrs = {};
      for (const attr of el.attributes) {
        attrs[attr.name] = attr.value;
      }
      return attrs;
    });

    const computedStyles = await extractComputedStyles(page, elementHandle);
    const eventListeners = await extractEventListeners(page, elementHandle);
    const boundingBox = await elementHandle.boundingBox();
    const innerText = await elementHandle.evaluate(el => el.innerText?.trim().substring(0, 500) || '');
    const innerHTML = await elementHandle.evaluate(el => el.innerHTML?.substring(0, 1000) || '');

    // Get children
    const children = await elementHandle.$$(':scope > *');
    const childData = [];
    for (const child of children) {
      const childResult = await extractElement(page, child, depth + 1, maxDepth);
      if (childResult) childData.push(childResult);
    }

    return {
      tagName,
      attributes,
      computedStyles,
      eventListeners,
      boundingBox,
      innerText,
      innerHTML: depth < 2 ? innerHTML : undefined, // Limit HTML to avoid huge output
      children: childData,
      xpath: await getXPath(page, elementHandle)
    };
  } catch (error) {
    console.warn(`Error extracting element at depth ${depth}:`, error.message);
    return null;
  }
}

/**
 * Get XPath for an element
 */
async function getXPath(page, elementHandle) {
  return await elementHandle.evaluate((el) => {
    if (el.id) return `//*[@id="${el.id}"]`;
    if (el === document.body) return '/html/body';
    
    const getXPathInternal = (element) => {
      if (element.id) return `//*[@id="${element.id}"]`;
      if (element === document.body) return '/html/body';
      
      let ix = 0;
      const siblings = element.parentNode?.children;
      if (siblings) {
        for (let i = 0; i < siblings.length; i++) {
          const sibling = siblings[i];
          if (sibling === element) return getXPathInternal(element.parentNode) + '/' + element.tagName.toLowerCase() + '[' + (ix + 1) + ']';
          if (sibling.tagName === element.tagName) ix++;
        }
      }
      return '';
    };
    
    return getXPathInternal(el);
  });
}

/**
 * Extract iframe content
 */
async function extractIframe(page, iframeHandle, depth) {
  try {
    const frame = await iframeHandle.contentFrame();
    if (!frame) return { tagName: 'iframe', attributes: {}, children: [], error: 'No frame access' };
    
    await frame.waitForLoadState('domcontentloaded', { timeout: 5000 });
    const body = await frame.$('body');
    if (!body) return { tagName: 'iframe', attributes: {}, children: [] };
    
    return await extractElement(frame, body, depth + 1);
  } catch (error) {
    return { tagName: 'iframe', attributes: {}, children: [], error: error.message };
  }
}

/**
 * Download and save asset (image, font, etc.)
 */
async function downloadAsset(page, url, baseUrl) {
  try {
    const absoluteUrl = new URL(url, baseUrl).href;
    const response = await page.request.get(absoluteUrl);
    if (!response.ok()) return null;
    
    const buffer = await response.body();
    const contentType = response.headers()['content-type'] || '';
    const ext = contentType.split('/')[1] || 'bin';
    const hash = await hashBuffer(buffer);
    const filename = `${hash}.${ext}`;
    const filepath = join(ASSETS_DIR, filename);
    
    writeFileSync(filepath, buffer);
    return { originalUrl: absoluteUrl, localPath: `assets/${filename}`, contentType, size: buffer.length };
  } catch (error) {
    return null;
  }
}

async function hashBuffer(buffer) {
  const crypto = await import('crypto');
  return crypto.createHash('md5').update(buffer).digest('hex').substring(0, 16);
}

/**
 * Extract all assets from page
 */
async function extractAssets(page, baseUrl) {
  const assets = [];
  
  // Images
  const images = await page.$$('img');
  for (const img of images) {
    const src = await img.getAttribute('src');
    if (src && !src.startsWith('data:')) {
      const asset = await downloadAsset(page, src, baseUrl);
      if (asset) assets.push({ ...asset, type: 'image', element: 'img' });
    }
    const srcset = await img.getAttribute('srcset');
    if (srcset) {
      for (const entry of srcset.split(',')) {
        const url = entry.trim().split(' ')[0];
        if (url && !url.startsWith('data:')) {
          const asset = await downloadAsset(page, url, baseUrl);
          if (asset) assets.push({ ...asset, type: 'image', element: 'img-srcset' });
        }
      }
    }
  }
  
  // Background images from styles
  const elementsWithBg = await page.$$('*');
  for (const el of elementsWithBg) {
    const bgImage = await el.evaluate(el => window.getComputedStyle(el).backgroundImage);
    if (bgImage && bgImage !== 'none') {
      const urls = bgImage.match(/url\(["']?([^"')]+)["']?\)/g);
      if (urls) {
        for (const match of urls) {
          const url = match.replace(/url\(["']?([^"')]+)["']?\)/, '$1');
          if (!url.startsWith('data:')) {
            const asset = await downloadAsset(page, url, baseUrl);
            if (asset) assets.push({ ...asset, type: 'background-image' });
          }
        }
      }
    }
  }
  
  // Fonts (from @font-face)
  const fonts = await page.evaluate(() => {
    const result = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules || []) {
          if (rule.type === CSSRule.FONT_FACE_RULE) {
            const src = rule.style.getPropertyValue('src');
            const family = rule.style.getPropertyValue('font-family');
            result.push({ family, src });
          }
        }
      } catch (e) {
        // Cross-origin stylesheet
      }
    }
    return result;
  });
  
  for (const font of fonts) {
    const urls = font.src.match(/url\(["']?([^"')]+)["']?\)/g);
    if (urls) {
      for (const match of urls) {
        const url = match.replace(/url\(["']?([^"')]+)["']?\)/, '$1');
        if (!url.startsWith('data:')) {
          const asset = await downloadAsset(page, url, baseUrl);
          if (asset) assets.push({ ...asset, type: 'font', family: font.family });
        }
      }
    }
  }
  
  return assets;
}

/**
 * Capture screenshots at multiple viewports
 */
async function captureScreenshots(page) {
  const viewports = [
    { name: 'mobile', width: 375, height: 667 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'wide', width: 1920, height: 1080 }
  ];
  
  const screenshots = {};
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(500);
    const buffer = await page.screenshot({ fullPage: true });
    const filename = `screenshot-${vp.name}.png`;
    writeFileSync(join(ASSETS_DIR, filename), buffer);
    screenshots[vp.name] = `assets/${filename}`;
  }
  
  // Reset to desktop
  await page.setViewportSize({ width: 1440, height: 900 });
  return screenshots;
}

/**
 * Main extraction function
 */
async function extract(url, options = {}) {
  const {
    waitUntil = 'networkidle',
    timeout = 60000,
    maxDepth = 8,
    captureScreenshots: doScreenshots = true,
    extractAssets: doAssets = true,
    userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 REUIW/1.0',
    onProgress
  } = options;

  const reportProgress = (status, message, percent) => {
    if (onProgress) onProgress({ status, message, percent });
    console.log(`  [${percent}%] ${message}`);
  };

  reportProgress('starting', `Starting extraction for: ${url}`, 5);
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'en-US'
  });
  
  const page = await context.newPage();
  
  // Enable CDP for advanced features
  const client = await context.newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Page.enable');
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  
  try {
    // Navigate
    reportProgress('navigating', 'Navigating to page...', 15);
    const response = await page.goto(url, { waitUntil, timeout });
    
    if (!response?.ok()) {
      throw new Error(`Failed to load page: ${response?.status()}`);
    }
    
    // Wait for dynamic content
    await page.waitForTimeout(2000);
    
    // Get final URL (after redirects)
    const finalUrl = page.url();
    reportProgress('loaded', `Page loaded: ${finalUrl}`, 25);
    
    // Extract page title and meta
    const title = await page.title();
    const meta = await page.evaluate(() => {
      const metas = {};
      for (const m of document.querySelectorAll('meta')) {
        const name = m.getAttribute('name') || m.getAttribute('property') || m.getAttribute('http-equiv');
        const content = m.getAttribute('content');
        if (name && content) metas[name] = content;
      }
      return metas;
    });
    
    // Extract DOM tree
    reportProgress('extracting-dom', 'Extracting DOM tree...', 35);
    const body = await page.$('body');
    const domTree = await extractElement(page, body, 0, maxDepth);
    
    // Extract assets
    let assets = [];
    if (doAssets) {
      reportProgress('extracting-assets', 'Downloading assets...', 55);
      assets = await extractAssets(page, finalUrl);
    }
    
    // Capture screenshots
    let screenshots = {};
    if (doScreenshots) {
      reportProgress('capturing-screenshots', 'Capturing screenshots...', 70);
      screenshots = await captureScreenshots(page);
    }
    
    // Extract CSS variables and key stylesheets
    reportProgress('extracting-styles', 'Extracting styles...', 80);
    const cssVars = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement);
      const vars = {};
      for (let i = 0; i < styles.length; i++) {
        const prop = styles[i];
        if (prop.startsWith('--')) {
          vars[prop] = styles.getPropertyValue(prop).trim();
        }
      }
      return vars;
    });
    
    // Extract all stylesheets
    const stylesheets = await page.evaluate(() => {
      const sheets = [];
      for (const sheet of document.styleSheets) {
        try {
          sheets.push({
            href: sheet.href,
            title: sheet.title,
            media: sheet.media?.mediaText,
            rules: Array.from(sheet.cssRules || []).map(r => r.cssText).join('\n')
          });
        } catch (e) {
          sheets.push({ href: sheet.href, error: 'Cross-origin or inaccessible' });
        }
      }
      return sheets;
    });
    
    const result = {
      metadata: {
        url: finalUrl,
        originalUrl: url,
        title,
        meta,
        extractedAt: new Date().toISOString(),
        viewport: { width: 1440, height: 900 },
        userAgent
      },
      dom: domTree,
      assets,
      screenshots,
      cssVars,
      stylesheets,
      stats: {
        totalElements: countElements(domTree),
        totalAssets: assets.length,
        totalStylesheets: stylesheets.length
      }
    };
    
    // Save JSON
    reportProgress('saving', 'Saving extraction data...', 90);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const domain = new URL(finalUrl).hostname.replace(/\./g, '-');
    const outputFile = join(OUTPUT_DIR, `extraction-${domain}-${timestamp}.json`);
    writeFileSync(outputFile, JSON.stringify(result, null, 2));
    
    reportProgress('complete', 'Extraction complete!', 100);
    console.log(`✅ Extraction complete!`);
    console.log(`   Elements: ${result.stats.totalElements}`);
    console.log(`   Assets: ${result.stats.totalAssets}`);
    console.log(`   Output: ${outputFile}`);
    
    return { result, outputFile };
    
  } finally {
    await browser.close();
  }
}

function countElements(node) {
  if (!node) return 0;
  let count = 1;
  if (node.children) {
    for (const child of node.children) {
      count += countElements(child);
    }
  }
  return count;
}

// CLI - only run when executed directly
const isMainModule = process.argv[1] && process.argv[1].endsWith('extractor.js');
if (isMainModule) {
  const url = process.argv[2];
  const options = {
    maxDepth: parseInt(process.argv[3]) || 8,
    waitUntil: process.argv[4] || 'networkidle'
  };

  if (!url) {
    console.error('Usage: node extractor.js <url> [maxDepth] [waitUntil]');
    console.error('Example: node extractor.js https://example.com 8 networkidle');
    process.exit(1);
  }

  extract(url, options).catch(console.error);
}