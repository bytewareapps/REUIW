#!/usr/bin/env node
/**
 * REUIW Launcher - Starts the local server and opens the browser
 * Run with: node launch.js
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const SERVER_FILE = join(__dirname, 'server.js');
const PUBLIC_DIR = join(__dirname, 'public');

console.log(`
╔══════════════════════════════════════════════════════════════╗
║  REUIW Launcher v1.0                                        ║
║  ─────────────────────────────────────────────────────────  ║
║  Starting local server...                                   ║
╚══════════════════════════════════════════════════════════════╝
`);

// Check if server.js exists
if (!existsSync(SERVER_FILE)) {
  console.error('❌ server.js not found. Run from reuiw-tool directory.');
  process.exit(1);
}

// Check if public/index.html exists
if (!existsSync(join(PUBLIC_DIR, 'index.html'))) {
  console.error('❌ public/index.html not found. Run build first.');
  process.exit(1);
}

// Start the server
const server = spawn('node', [SERVER_FILE], {
  stdio: 'inherit',
  cwd: __dirname,
  env: { ...process.env, NODE_ENV: 'production' }
});

server.on('error', (err) => {
  console.error('❌ Failed to start server:', err.message);
  process.exit(1);
});

server.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`❌ Server exited with code ${code}`);
  }
  process.exit(code || 0);
});

// Handle shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  server.kill('SIGINT');
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
});

console.log('🚀 Server starting... (press Ctrl+C to stop)');