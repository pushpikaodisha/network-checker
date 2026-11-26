@echo off
title NetPulse Scanner Server
echo [1/3] Checking Node.js environment...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo Error: Node.js is not installed. Please install it from https://nodejs.org/
    pause
    exit /b
)

echo [2/3] Installing dependencies...
call npm install --production --silent

echo [3/3] Starting NetPulse on http://localhost:3000
start http://localhost:3000
node server.js
pause
