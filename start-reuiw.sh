#!/usr/bin/env bash
# REUIW Launcher for Linux/macOS
# Run with: ./start-reuiw.sh

set -e

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  REUIW - Rebuild UI from Web                              ║"
echo "║  ─────────────────────────────────────────────────────────  ║"
echo "║  Starting local server...                                 ║"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# Check if Node.js is available
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js not found in PATH"
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "reuiw-tool/package.json" ]; then
    echo "ERROR: reuiw-tool/package.json not found"
    echo "Please run this from the REUIW project root"
    exit 1
fi

cd reuiw-tool

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Check if Playwright browser is installed
if [ ! -d "$HOME/.cache/ms-playwright" ] && [ ! -d "$HOME/Library/Caches/ms-playwright" ]; then
    echo "Installing Playwright Chromium..."
    npx playwright install chromium
fi

echo ""
echo "Starting REUIW server..."
echo "Open http://localhost:3456 in your browser"
echo "Press Ctrl+C to stop"
echo ""

node launch.js