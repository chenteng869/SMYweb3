# ================================================================
# WOPC H5 App - Firewall config script (PowerShell)
#   Must be Run as Administrator
#   Right-click setup-firewall.ps1 > Run with PowerShell (Admin)
# ================================================================

#Requires -RunAsAdministrator

Write-Host "=== Adding WOPC firewall rules ===" -ForegroundColor Cyan

# Remove old rules if exist
Remove-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" -ErrorAction SilentlyContinue
Remove-NetFirewallRule -DisplayName "WOPC API Server (3001)" -ErrorAction SilentlyContinue

# Add 5275
New-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" `
    -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5275 `
    -Profile Any -Description "LAN phones access Vite dev server for WOPC H5 App" | Out-Null
if (Get-NetFirewallRule -DisplayName "WOPC Vite Dev (5275)" -ErrorAction SilentlyContinue) {
    Write-Host "    [OK] 5275 rule added" -ForegroundColor Green
} else {
    Write-Host "    [ERR] 5275 rule failed" -ForegroundColor Red
}

# Add 3001
New-NetFirewallRule -DisplayName "WOPC API Server (3001)" `
    -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3001 `
    -Profile Any -Description "LAN phones access NestJS API for WOPC H5 App" | Out-Null
if (Get-NetFirewallRule -DisplayName "WOPC API Server (3001)" -ErrorAction SilentlyContinue) {
    Write-Host "    [OK] 3001 rule added" -ForegroundColor Green
} else {
    Write-Host "    [ERR] 3001 rule failed" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== Current WOPC rules ===" -ForegroundColor Cyan
Get-NetFirewallRule -DisplayName "WOPC*" | Format-Table DisplayName, Enabled, Direction, Action -AutoSize

Write-Host ""
Write-Host "=== Done. Phone should now be able to access 192.168.8.3:5275 and :3001 ===" -ForegroundColor Green
Write-Host "Press any key to close..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
