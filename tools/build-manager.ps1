$ErrorActionPreference = "Stop"
$base = $PSScriptRoot
$root = Split-Path $base -Parent
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

& $csc /nologo /codepage:65001 /target:winexe /optimize+ /win32icon:"$root\build\icon.ico" `
  /out:"$base\OpenBrowserManager.exe" `
  /r:System.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Core.dll `
  "$base\OpenBrowserManager.cs"

if ($LASTEXITCODE -ne 0) { throw "Не удалось собрать центр обновлений" }
Write-Host "Готово: $base\OpenBrowserManager.exe"
