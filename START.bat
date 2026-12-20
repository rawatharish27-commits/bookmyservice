@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js missing from PATH. Install Node 24 LTS with npm, reopen this folder and retry.
  pause
  exit /b 1
)
node scripts/start.mjs %*
set "result=%ERRORLEVEL%"
if not defined CI if not "%result%"=="0" pause
exit /b %result%
