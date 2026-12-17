$ErrorActionPreference = "Stop"
$base = $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

& $csc /nologo /codepage:65001 /target:winexe /optimize+ /win32icon:"$base\icon.ico" `
  /out:"$base\installer\OpenBrowserSetup.exe" `
  /r:System.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll `
  /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll `
  "$base\BuildInfo.cs" "$base\installer\Installer.cs"

if ($LASTEXITCODE -ne 0) { throw "Не удалось собрать установщик" }

& $csc /nologo /codepage:65001 /target:winexe /optimize+ `
  /out:"$base\updater\OpenBrowserUpdater.exe" `
  /r:System.dll /r:System.Web.Extensions.dll `
  "$base\BuildInfo.cs" "$base\updater\Updater.cs"

if ($LASTEXITCODE -ne 0) { throw "Не удалось собрать обновлятор" }

Copy-Item "$base\updater\OpenBrowserUpdater.exe" "$base\installer\OpenBrowserUpdater.exe" -Force
Write-Host "Готово: build\installer\OpenBrowserSetup.exe"
