@echo off
:: ================================================================
:: WOPC H5 App - Firewall config script
::   Adds 2 inbound rules to allow LAN access from phone:
::     5275 (Vite dev server)  - 3001 (API server)
::   Must be Run as Administrator (right-click > Run as administrator)
:: ================================================================

net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERR] Please right-click this file and select "Run as administrator"
    pause
    exit /b 1
)

echo === Adding WOPC firewall rules ===

netsh advfirewall firewall delete rule name="WOPC Vite Dev (5275)" >nul 2>&1
netsh advfirewall firewall delete rule name="WOPC API Server (3001)" >nul 2>&1

netsh advfirewall firewall add rule ^
    name="WOPC Vite Dev (5275)" ^
    dir=in action=allow protocol=TCP localport=5275 ^
    profile=any ^
    description="Allow LAN phones to access Vite dev server for WOPC H5 App testing"

if %errorlevel% equ 0 (echo    [OK] 5275 rule added) else (echo    [ERR] 5275 rule failed)

netsh advfirewall firewall add rule ^
    name="WOPC API Server (3001)" ^
    dir=in action=allow protocol=TCP localport=3001 ^
    profile=any ^
    description="Allow LAN phones to access NestJS API for WOPC H5 App testing"

if %errorlevel% equ 0 (echo    [OK] 3001 rule added) else (echo    [ERR] 3001 rule failed)

echo.
echo === Current WOPC rules ===
netsh advfirewall firewall show rule name="WOPC*"

echo.
echo === Done. Press any key to close ===
pause >nul
