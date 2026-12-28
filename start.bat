@echo off
setlocal
cd /d "%~dp0"

rem One-click launcher for Subway Surfers 3D (Windows).
rem Starts server\serve.py, which serves the project root on http://localhost:8080
rem and opens the default browser. Extra args are passed through, e.g.:
rem   start.bat 9000        use port 9000
rem   start.bat --no-open   do not open the browser

where py >nul 2>nul
if not errorlevel 1 (
  py -3 server\serve.py %*
  goto :end
)

where python >nul 2>nul
if not errorlevel 1 (
  python server\serve.py %*
  goto :end
)

echo.
echo [ERROR] Python 3 not found.
echo Install Python 3.7+ from https://www.python.org/downloads/ and try again.
echo.
pause
exit /b 1

:end
if errorlevel 1 (
  echo.
  echo Server exited with an error.
  pause
)
