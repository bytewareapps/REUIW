@echo off
REM REUIW Launcher for Windows
REM Double-click this file to start REUIW

title REUIW - Rebuild UI from Web
color 0A

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║  REUIW - Rebuild UI from Web                              ║
║  ─────────────────────────────────────────────────────────  ║
echo ║  Starting local server...                                 ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

REM Check if Node.js is available
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check if we're in the right directory
if not exist "reuiw-tool\package.json" (
    echo ERROR: reuiw-tool\package.json not found
    echo Please run this from the REUIW project root
    pause
    exit /b 1
)

cd reuiw-tool

REM Check if node_modules exists
if not exist "node_modules" (
    echo Installing dependencies...
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
)

REM Check if Playwright browser is installed
if not exist "%USERPROFILE%\AppData\Local\ms-playwright\chromium-*" (
    echo Installing Playwright Chromium...
    npx playwright install chromium
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install Playwright
        pause
        exit /b 1
    )
)

echo.
echo Starting REUIW server...
echo Open http://localhost:3456 in your browser
echo Press Ctrl+C to stop
echo.

node launch.js

pause