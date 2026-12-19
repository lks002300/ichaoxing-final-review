@echo off
set "APP_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath $env:APP_DIR -Recurse -File | Unblock-File"
echo.
echo Done. You can close this window and run the program again.
pause
