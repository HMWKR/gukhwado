@echo off
setlocal
cd /d "%~dp0gukhwado" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or later is required to open this local site.
  pause
  exit /b 1
)
node server.mjs --open
if errorlevel 1 pause
