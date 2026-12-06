@echo off
setlocal
cd /d "%~dp0" || exit /b 1

if not exist "dist\index.html" (
  echo Run SETUP.bat to build the desktop editor first.
  exit /b 1
)
if not exist "node_modules\.bin\electron.cmd" (
  echo Run SETUP.bat to install the desktop runtime first.
  exit /b 1
)
call npm run desktop:dev
exit /b %errorlevel%
