@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 LTS and restart this window.
  pause
  exit /b 1
)
node -e "require('playwright-core')" >nul 2>nul
if errorlevel 1 (
  echo Installing build-only browser driver...
  call npm install --no-save --package-lock=false --ignore-scripts playwright-core@1.56.1
  if errorlevel 1 (
    echo Browser driver install failed. Check internet and npm.
    pause
    exit /b 1
  )
)
node tools\ig_build_windows.js
set "BUILD_RC=%ERRORLEVEL%"
if not "%BUILD_RC%"=="0" echo BUILD FAILED. DO NOT PUBLISH. Copy the error above.
pause
exit /b %BUILD_RC%
