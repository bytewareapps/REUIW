/**
 * REUIW Server - Local API server for extraction and generation
 * Run with: node server.js
 */

import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import { extract } from './extractor.js';
import { generate } from './generator.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3456;
const PUBLIC_DIR = join(__dirname, 'public');

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.static(PUBLIC_DIR));

// WebSocket for progress updates
wss.on('connection', (ws) => {
  console.log('📡 Client connected');
  ws.on('close', () => console.log('📡 Client disconnected'));
});

function broadcastProgress(data) {
  const message = JSON.stringify({ type: 'progress', ...data });
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(message);
  });
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0' });
});

// Extract endpoint
app.post('/api/extract', async (req, res) => {
  const { url, options = {} } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }
  
  console.log(`🔍 Extraction requested for: ${url}`);
  
  try {
    // Broadcast progress
    broadcastProgress({ status: 'starting', message: 'Initializing browser...', percent: 5 });
    
    const result = await extract(url, {
      ...options,
      onProgress: (progress) => broadcastProgress(progress)
    });
    
    broadcastProgress({ status: 'complete', message: 'Extraction complete!', percent: 100 });
    
    res.json({ 
      success: true, 
      extractionFile: result.outputFile,
      stats: result.result.stats
    });
  } catch (error) {
    console.error('Extraction error:', error);
    broadcastProgress({ status: 'error', message: error.message, percent: 0 });
    res.status(500).json({ error: error.message });
  }
});

// Generate endpoint
app.post('/api/generate', async (req, res) => {
  const { extractionFile, outputFile } = req.body;
  
  if (!extractionFile || !existsSync(extractionFile)) {
    return res.status(400).json({ error: 'Valid extraction file required' });
  }
  
  console.log(`🔨 Generation requested for: ${extractionFile}`);
  
  try {
    broadcastProgress({ status: 'generating', message: 'Generating prototype...', percent: 10 });
    
    const output = await generate(extractionFile, outputFile);
    
    broadcastProgress({ status: 'complete', message: 'Prototype generated!', percent: 100 });
    
    res.json({ 
      success: true, 
      prototypeFile: output,
      downloadUrl: `/api/download?file=${encodeURIComponent(output)}`
    });
  } catch (error) {
    console.error('Generation error:', error);
    broadcastProgress({ status: 'error', message: error.message, percent: 0 });
    res.status(500).json({ error: error.message });
  }
});

// Download endpoint
app.get('/api/download', (req, res) => {
  const file = req.query.file;
  if (!file || !existsSync(file)) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  res.download(file, 'reuwi-prototype.html');
});

// Serve index.html for all other routes (SPA fallback)
app.get('/{*any}', (req, res) => {
  const indexPath = join(PUBLIC_DIR, 'index.html');
  if (existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Not found');
  }
});

// Start server
server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║  REUIW Server v1.0                                          ║
║  ─────────────────────────────────────────────────────────  ║
║  🌐 Server:   http://localhost:${PORT}                        ║
║  📡 WebSocket: ws://localhost:${PORT}                        ║
║  📁 Public:   ${PUBLIC_DIR}                              ║
╚══════════════════════════════════════════════════════════════╝
  `);
  
  // Auto-open browser
  setTimeout(() => {
    import('open').then(({ default: open }) => open(`http://localhost:${PORT}`)).catch(() => {});
  }, 500);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  server.close(() => process.exit(0));
});

export { app, server, wss };