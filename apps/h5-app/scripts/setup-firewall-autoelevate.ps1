# ================================================================
# WOPC H5 App - Firewall config script (PowerShell, auto-elevate)
#   Just double-click this file. If not admin, it will auto-elevate
#   via UAC prompt.
# ================================================================

# Self-elevation: if not admin, re-launch as admin and exit
$currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "[INFO] Not admin, re-launching with elevation..." -ForegroundColor Yellow
    Start-Process -FilePath "powershell" -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"" -Verb RunAs
    exit
}

Write-Host "=== Admin: Adding WOPC firewall rules ===" -ForegroundColor Cyan

# Remove old rules if exist
Remove-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName "WOPC API Server (3001)" -ErrorAction SilentlyContinue

# Add 5275 (Vite dev)
New-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" `
    -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5275 `
    -Profile Any -Description "LAN phones access Vite dev server for WOPC H5 App" | Out-Null
$ok1 = (Get-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" -ErrorAction SilentlyContinue) -ne $null

# Add 3001 (API)
New-NetFirewallRule -DisplayName "WOPC API Server (3001)" `
    -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3001 `
    -Profile Any -Description "LAN phones access NestJS API for WOPC H5 App" | Out-Null
$ok2 = (Get-NetFirewallRule -DisplayName "WOPC API Server (3001)" -ErrorAction SilentlyContinue) -ne $null

if ($ok1) { Write-Host "    [OK] 5275 rule added" -ForegroundColor Green } else { Write-Host "    [ERR] 5275 rule failed" -ForegroundColor Red }
if ($ok2) { Write-Host "    [OK] 3001 rule added" -ForegroundColor Green } else { Write-Host "    [ERR] 3001 rule failed" -ForegroundColor Red }

Write-Host ""
Write-Host "=== Current WOPC rules ===" -ForegroundColor Cyan
Get-NetFirewallRule -DisplayName "WOPC*" | Format-Table DisplayName, Enabled, Direction, Action -AutoSize

Write-Host ""
if ($ok1 -and $ok2) {
    Write-Host "[SUCCESS] Phone should now be able to access 192.168.8.3:5275 and :3001" -ForegroundColor Green
} else {
    Write-Host "[WARN] Some rules failed. Check above." -ForegroundColor Yellow
}
Write-Host ""
Write-Host "Press any key to close..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
