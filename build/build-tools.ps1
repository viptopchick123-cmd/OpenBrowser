$ErrorActionPreference = "Stop"
$base = $PSScriptRoot
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

& $csc /nologo /codepage:65001 /target:winexe /optimize+ `
  /out:"$base\updater\OpenBrowserUpdater.exe" `
  /r:System.dll /r:System.Web.Extensions.dll `
  "$base\BuildInfo.cs" "$base\updater\Updater.cs"

if ($LASTEXITCODE -ne 0) { throw "Failed to build updater" }

Write-Host "Done: build\updater\OpenBrowserUpdater.exe"
