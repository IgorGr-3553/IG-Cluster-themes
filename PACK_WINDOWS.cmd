@echo off
setlocal
cd /d "%~dp0"
echo Resuming packaging only. No Chrome rebuild. No upload.
where node >nul 2>nul || goto fail
where git >nul 2>nul || goto fail
where tar >nul 2>nul || goto fail
git rev-parse --verify HEAD >nul 2>nul || goto fail
node tools\ig_build_gate.js || goto fail
git diff --cached --quiet || goto fail
git rm --cached --ignore-unmatch -- IG_Cluster_Themes_Metric_330_Windows.zip IG_Cluster_Windows_Chrome_FIX_01.zip IG_Cluster_Windows_FIX_02.zip IG_Cluster_Windows_FIX_03.zip || goto fail
git add -- release/release.js .gitignore PACK_WINDOWS.cmd || goto fail
git diff --cached --quiet
if errorlevel 1 (
  git commit -m "Fix Windows archive extraction and exclude downloaded ZIPs" || goto fail
)
git diff --quiet HEAD -- || goto fail
node tools\ig_build_gate.js || goto fail
node -e "require('fs').rmSync('release/out',{recursive:true,force:true})" || goto fail
node release\release.js build vizualyse-cluster vizualyse_cluster || goto fail
echo.
echo PACK PASSED. Packages and local catalog: release\out\
echo No upload performed. Review PNG previews before publication.
echo Next: git push -u origin main
pause
exit /b 0
:fail
echo.
echo PACK FAILED. DO NOT PUBLISH. Copy the error above.
pause
exit /b 1
