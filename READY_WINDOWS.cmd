@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
node tools\ig_build_windows.js --prepared
set "rc=%ERRORLEVEL%"
if not "%rc%"=="0" echo BUILD FAILED. DO NOT PUBLISH. If the graphics or calibration changed, run BUILD_WINDOWS.cmd.
pause
exit /b %rc%
:missing
echo Install Node.js 22 or later. Git and tar are also required.
pause
exit /b 1
