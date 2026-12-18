@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto missing_node
where npm.cmd >nul 2>nul
if errorlevel 1 goto missing_node
if not exist "apps\backend\.env" goto missing_env
if not exist "node_modules\.bin\vite.cmd" goto missing_modules
if not exist "apps\backend\node_modules\hono" goto missing_modules

echo Building AI Stylist...
call npm.cmd run build:api
if errorlevel 1 goto failed
echo Starting AI Stylist at http://127.0.0.1:3210/
set "OPEN_BROWSER=1"
call npm.cmd --prefix apps/backend start
goto finished

:missing_node
echo Node.js and npm are required. Install Node.js 24 or later.
goto finished
:missing_env
echo Missing apps\backend\.env. Configure the backend environment first.
goto finished
:missing_modules
echo Dependencies are missing. Run npm.cmd ci in the project root and apps\backend.
goto finished
:failed
echo Build failed. See the error above.
:finished
echo.
echo If the server reported EADDRINUSE, stop the old server with Ctrl+C first.
pause
