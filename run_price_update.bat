@echo off
setlocal
title KarParts360 - Price Update Processor

rem ---- always run from the folder this .bat lives in ----
cd /d "%~dp0"

echo ========================================
echo   KarParts360 Price Update Processor
echo ========================================
echo.

rem ---- 1. Check Node is installed ----
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not on PATH.
  echo Download the LTS installer from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

rem ---- 1b. Check the required files are present next to this .bat ----
if not exist "price_update.js" (
  echo [ERROR] price_update.js is missing from this folder.
  echo Keep run_price_update.bat, price_update.js and dashboard.js together.
  echo.
  pause
  exit /b 1
)
if not exist "dashboard.js" (
  echo [ERROR] dashboard.js is missing from this folder.
  echo.
  pause
  exit /b 1
)

rem ---- 2. Ensure the Excel libraries are available ----
if not exist "package.json" (
  echo {"name":"karparts-price-update","private":true}> package.json
)
if not exist "node_modules\xlsx-js-style" (
  echo First run: installing required libraries...
  call npm install xlsx-js-style --no-audit --no-fund
)
if not exist "node_modules\xlsx-js-style" (
  echo [ERROR] Could not install required libraries.
  echo Check your internet connection and try again.
  echo.
  pause
  exit /b 1
)

rem ---- 3. Make sure the input folder exists ----
if not exist "input" (
  mkdir "input"
  echo Created an "input" folder.
  echo Put your CA, Pricelist, and Partslink .xlsx files in there, then run again.
  echo.
  pause
  exit /b 0
)

rem ---- 4. Run the engine ----
node price_update.js
set RC=%errorlevel%

echo.
if %RC% neq 0 (
  echo Finished with errors. See the message above.
) else (
  echo Success. Check the "output" folder for your file and dashboard.
)
echo.
pause
endlocal
