@echo off
setlocal
cd /d "%~dp0"
set "PORT=5173"
set "URL=http://localhost:%PORT%"

start "" "%URL%"
python -m http.server %PORT%
endlocal
