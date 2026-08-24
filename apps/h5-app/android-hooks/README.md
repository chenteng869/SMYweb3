# Android Hooks 配置说明

## 概述

本目录包含 Capacitor Android 平台的自定义构建钩子和配置脚本。

## 目录结构

```
android-hooks/
├── README.md              # 本说明文件
├── before-build.js        # 构建前执行脚本
├── after-build.js         # 构建后执行脚本
└── config/                # 配置文件目录
    ├── build.json         # 构建配置
    └── signing.json        # 签名配置（不提交到版本控制）
```

## 使用方法

### 1. 安装依赖

```bash
npm install @capacitor/android @capacitor/cli
npx cap init "WOPC Samoa" com.smyweb3.app --web-dir dist
npx cap add android
```

### 2. 构建 H5 应用

```bash
# 先构建前端资源到 dist 目录
npm run build

# 同步到 Android 项目
npx cap sync android

# 打开 Android Studio
npx cap open android
```

### 3. 命令行打包 APK

```bash
# Debug 版本
cd android && ./gradlew assembleDebug

# Release 版本（需要签名配置）
cd android && ./gradlew assembleRelease
```

## 签名配置

在 `config/signing.json` 中配置签名信息：

```json
{
  "keystore": "../keys/release.keystore",
  "storePassword": "your_store_password",
  "keyAlias": "your_key_alias",
  "keyPassword": "your_key_password"
}
```

**注意**: 请勿将真实的签名密码提交到版本控制系统！

## 自定义钩子

### before-build.js

在 Android 构建前执行的脚本：
- 清理旧的构建产物
- 更新版本号
- 注入环境变量

### after-build.js

在 Android 构建后执行的脚本：
- 复制 APK 到输出目录
- 生成构建报告
- 可选：上传到分发服务器

## 环境变量

支持以下环境变量：

| 变量名 | 说明 | 示例 |
|--------|------|------|
| APP_ENV | 应用环境 | development / staging / production |
| API_BASE_URL | API 基础地址 | https://api.smyweb3.local |
| APP_VERSION | 应用版本号 | 1.0.0 |

## 注意事项

1. **Java 版本**: 需要 JDK 17+
2. **Android SDK**: 需要安装 Android SDK 34 (API 34)
3. **Gradle**: 使用项目自带的 Gradle Wrapper
4. **内存**: 建议至少分配 4GB 内存给 Gradle

## 故障排除

### 构建失败 - 内存不足

```bash
# 在 gradle.properties 中增加内存
org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=512m
```

### 签名错误

- 确保签名文件存在且路径正确
- 检查 keystore 密码是否正确
- 确认 key alias 存在于 keystore 中

## 相关文档

- [Capacitor 官方文档](https://capacitorjs.com/docs)
- [Android 发布指南](https://developer.android.com/studio/publish)
