@echo off
chcp 65001 >nul
echo ========================================
echo   WOPC Samoa APK 一键构建脚本
echo ========================================
echo.

cd /d "%~dp0..\h5-app"

echo [1/6] 安装依赖...
call npm install --legacy-peer-deps
if errorlevel 1 (
    echo ❌ 依赖安装失败
    pause
    exit /b 1
)
echo ✅ 依赖安装完成

echo.
echo [2/6] 构建H5应用 (Vue + Vite)...
call npm run build
if errorlevel 1 (
    echo ❌ H5构建失败
    pause
    exit /b 1
)
echo ✅ H5构建完成

echo.
echo [3/6] 同步到Android平台...
npx cap sync android
if errorlevel 1 (
    echo ❌ Capacitor同步失败
    pause
    exit /b 1
)
echo ✅ Android同步完成

echo.
echo [4/6] 构建Debug APK...
cd android
call gradlew.bat assembleDebug
if errorlevel 1 (
    echo ❌ APK构建失败
    pause
    exit /b 1
)
echo ✅ Debug APK构建完成

echo.
echo [5/6] 复制APK到发布目录...
if not exist "..\dist\apk" mkdir "..\dist\apk"
copy /y "app\build\outputs\apk\debug\app-debug.apk" "..\dist\apk\WOPC-Samoa-Debug.apk"
echo ✅ APK已复制

echo.
echo [6/6] 构建信息...
echo ----------------------------------------
echo 📱 APK路径: dist\apk\WOPC-Samoa-Debug.apk
for %%A in ("..\dist\apk\WOPC-Samoa-Debug.apk") do echo 📦 文件大小: %%~zA bytes
echo 🎯 应用ID: com.smyweb3.app
echo 📅 构建时间: %date% %time%
echo ----------------------------------------

echo.
echo 🎉 APK构建成功！
echo.
echo 后续步骤:
echo   1. 将APK传输到安卓手机测试
echo   2. 测试通过后执行: npm run cap:build:release
echo   3. Release APK用于上架应用商店
echo.

pause
