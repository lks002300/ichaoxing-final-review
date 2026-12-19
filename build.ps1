$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    py -3 -m venv .venv
}
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple

if (Test-Path "build") { Remove-Item "build" -Recurse -Force }
if (Test-Path "dist") { Remove-Item "dist" -Recurse -Force }

.\.venv\Scripts\pyinstaller.exe --noconfirm --clean --windowed `
    --name "ichaoxing期末复习" `
    --icon "assets\icon.ico" `
    --add-data "web;web" `
    --add-data "assets;assets" `
    --hidden-import "clr_loader" `
    app.py

Copy-Item "使用说明.txt" "dist\ichaoxing期末复习\使用说明.txt" -Force
Copy-Item "报错就运行这个再试试.bat" "dist\ichaoxing期末复习\报错就运行这个再试试.bat" -Force
Write-Host "构建完成：dist\ichaoxing期末复习\ichaoxing期末复习.exe"
