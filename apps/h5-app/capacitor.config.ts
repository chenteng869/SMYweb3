import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.smyweb3.app',
  appName: 'WOPC Samoa',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // 局域网 IP：让 APK 装到手机后能直接访问电脑 dev server
    // 手机和电脑必须在同一 WiFi（192.168.8.x 网段）
    // 切换到生产环境时，把这行删掉，走 dist 离线打包
    url: 'http://192.168.8.3:5276',
    // 允许 dev server 的 HTTP 流量（明文）
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#1a1a2e',
      showSpinner: true,
      spinnerColor: '#ffffff',
      androidScaleType: 'CENTER_CROP',
      launchAutoHide: true,
      backgroundColor: '#16213e',
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'dark',
      backgroundColor: '#1a1a2e',
      overlaysWebView: false,
    },
    Network: {
      // 网络状态变化时刷新页面
    },
    Keyboard: {
      resize: 'body',
      style: 'dark',
      resizeOnFullScreen: true,
    },
    CapacitorHttp: {
      enabled: true,
    },
    App: {
      // 应用退出行为
      exitApp: true,
    },
  },
  android: {
    allowMixedContent: true,
    // 添加必要的权限
    // captureInput: true,  // 允许捕获输入
    // webContentsDebuggingEnabled: true,  // 调试模式（Release版本需关闭）
  },
};

export default config;
