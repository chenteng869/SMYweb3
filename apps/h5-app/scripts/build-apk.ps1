# ================================================================
# WOPC H5 App - Android APK build script (Windows PowerShell)
# ================================================================
# Usage:
#   cd d:\3\system-project\trae_projects\SMYweb3.020260527\apps\h5-app
#   powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
#
# Output:
#   - apps/h5-app/android/app/build/outputs/apk/debug/app-debug.apk
#   - Copy to apps/h5-app/dist/wopc-h5-debug.apk
#
# First build downloads ~500MB of gradle/agp/kotlin/capacitor deps (5-10 min)
# ================================================================

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
# Use 'Continue' (not 'Stop') so npm/node stderr warnings don't abort the build
$ErrorActionPreference = 'Continue'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

$log = Join-Path $env:TEMP "wopc-apk-build.log"
"" | Out-File -FilePath $log -Encoding utf8

# Run shell command via cmd /c to bypass PowerShell's strict stderr handling
# (npm/node write warnings to stderr that PowerShell treats as errors)
function Run($cmd) {
  Write-Host "    > $cmd" -ForegroundColor DarkGray
  cmd /c "$cmd 2>&1" | Tee-Object -FilePath $log -Append
  if ($LASTEXITCODE -ne 0) {
    throw "Command failed (exit $LASTEXITCODE): $cmd`nSee log: $log"
  }
}

function Step($msg) {
  Write-Host "==> $msg" -ForegroundColor Cyan
}

function Done($msg) {
  Write-Host "    [OK] $msg" -ForegroundColor Green
}

# 1) Pre-flight
Step "1/6 Pre-flight checks"
$javaExe = $null
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
  $javaExe = Join-Path $env:JAVA_HOME "bin\java.exe"
} else {
  foreach ($p in $env:PATH -split ';') {
    if ($p -and (Test-Path (Join-Path $p "java.exe"))) {
      $javaExe = Join-Path $p "java.exe"
      break
    }
  }
}
if (-not $javaExe) {
  $guess = @("C:\Program Files\Eclipse Adoptium\jdk-17.0.18.8-hotspot\bin\java.exe")
  foreach ($g in $guess) { if (Test-Path $g) { $javaExe = $g; break } }
}
if (-not $javaExe) { throw "Java not found. Install JDK 17+ and set JAVA_HOME or PATH." }
$env:JAVA_HOME = Split-Path -Parent (Split-Path -Parent $javaExe)
Done "Java: $javaExe (JAVA_HOME=$env:JAVA_HOME)"

if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
  $sdk = "C:\src\android-sdk"
  if (Test-Path (Join-Path $sdk "platform-tools\adb.exe")) {
    $env:ANDROID_HOME = $sdk
    $env:ANDROID_SDK_ROOT = $sdk
    Done "Android SDK: $sdk (auto-detected)"
  } else {
    throw "ANDROID_HOME not set and $sdk not found"
  }
} else {
  Done "Android SDK: $($env:ANDROID_HOME)"
}

# 2) Install deps (skip if exists)
Step "2/6 Install/check npm deps"
if (-not (Test-Path "node_modules\@capacitor")) {
  Write-Host "    Installing... this may take 1-2 min"
  Run "npm install --no-audit --no-fund --loglevel=error"
  Done "npm install done"
} else {
  Done "node_modules already present, skip"
}

# 3) Build web
Step "3/6 Build web (vite build)"
Run "npm run build"
Done "Web build done: dist/"

# 4) Cap sync
Step "4/6 Sync to Android (cap sync)"
Run "npx cap sync android"
Done "Android assets updated"

# 5) Gradle assembleDebug
Step "5/6 Gradle assembleDebug (first run: 5-10 min download)"
Set-Location android
Run "gradlew.bat assembleDebug --no-daemon"
Set-Location ..
Done "APK build done"

# 6) Copy to dist/
$apkSrc = "android\app\build\outputs\apk\debug\app-debug.apk"
$apkDst = "dist\wopc-h5-debug.apk"
if (Test-Path $apkSrc) {
  Copy-Item $apkSrc $apkDst -Force
  $sizeMB = [math]::Round((Get-Item $apkDst).Length / 1MB, 2)
  Done "APK copied: $apkDst ($sizeMB MB)"
} else {
  throw "APK not generated. Check log: $log"
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  Build successful!" -ForegroundColor Green
Write-Host ""
Write-Host "  APK location:" -ForegroundColor Green
Write-Host "    $((Resolve-Path $apkDst).Path)" -ForegroundColor Yellow
Write-Host ""
Write-Host "  Install to phone via USB:" -ForegroundColor Green
Write-Host "    adb install $apkDst" -ForegroundColor Yellow
Write-Host ""
Write-Host "  Or serve via HTTP for QR download:" -ForegroundColor Green
Write-Host "    cd dist && python -m http.server 8000" -ForegroundColor Yellow
Write-Host "    Then visit: http://YOUR_IP:8000/wopc-h5-debug.apk" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Green
