@echo off
setlocal
cd /d "%~dp0.."
if not exist "AkilliBayatDemo.exe" exit /b 1
start "" "AkilliBayatDemo.exe"
endlocal
