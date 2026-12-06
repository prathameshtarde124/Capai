@echo off
setlocal
cd /d "%~dp0" || exit /b 1

where git >nul 2>&1 || (
  echo Git is required to create the isolated editor profile.
  exit /b 1
)
where node >nul 2>&1 || (
  echo Install Node.js 24.22.1 or later in the Node 24 release line.
  exit /b 1
)
node -e "const [major,minor,patch]=process.versions.node.split('.').map(Number);process.exit(major===24&&(minor>22||(minor===22&&patch>=1))?0:1)"
if errorlevel 1 (
  echo Install Node.js 24.22.1 or later in the Node 24 release line.
  exit /b 1
)

if not exist ".env.local" copy ".env.example" ".env.local" >nul
call npm ci
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
call npm run desktop:build:main
if errorlevel 1 exit /b 1
echo Setup complete. Run START.bat to open Capai.
