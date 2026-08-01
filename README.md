# 思维乐园 KidsBrainGames

面向 3-6 岁儿童的零文字纯图形化专注力思维训练安卓游戏合集。
**架构：原生壳（Java/WebView）+ H5 游戏引擎（HTML5/CSS3/原生 JS）**

## 项目结构（Android Studio 标准）

```
androidPro/
├── build.gradle               # AGP 4.2.2
├── settings.gradle
├── gradle.properties
├── gradlew / gradlew.bat
├── gradle/wrapper/            # Gradle 6.7.1
├── app/
│   ├── build.gradle           # compileSdk 30, minSdk 21, Java 1.8
│   └── src/
│       ├── main/
│       │   ├── AndroidManifest.xml
│       │   ├── java/com/kidsbrain/games/MainActivity.java   # 原生壳 + JS Bridge
│       │   ├── res/            # 布局/主题/图标（矢量）
│       │   └── assets/www/     # H5 游戏引擎（离线本地加载）
│       │       ├── index.html
│       │       ├── css/style.css + games.css
│       │       └── js/
│       │           ├── manager.js        # GameManager 单例（粒子/音效/引导手/能量条/关卡流转/进度）
│       │           ├── main.js           # 启动引导
│       │           └── games/            # 10 个游戏，每游戏独立文件
│       │               ├── common.js     # 工具函数
│       │               ├── game1.js 颜色分类小厨师   （15关）
│       │               ├── game2.js 动物影子配对     （20关）
│       │               ├── game3.js 记忆翻牌         （20关）
│       │               ├── game4.js 找不同           （20关）
│       │               ├── game5.js 宝宝走迷宫       （20关）
│       │               ├── game6.js 形状拼图         （20关）
│       │               ├── game7.js 打地鼠           （20关）
│       │               ├── game8.js 规律小侦探       （20关）
│       │               ├── game9.js 接水果           （20关）
│       │               └── game10.js 听声音找动物    （20关）
│       └── test/
└── test/
    ├── package.json           # 测试依赖（jsdom）
    └── run-tests.js           # 全量逻辑测试脚本
```

## 构建

```bash
# 需 JDK 1.8 + Android SDK（local.properties 已配置 sdk.dir）
./gradlew assembleDebug
# 产物：app/build/outputs/apk/debug/app-debug.apk
```

## 测试

```bash
node test/run-tests.js    # 逻辑层全量测试（10 游戏 × 全关卡 + 公共模块）
```

## 安装到设备

```bash
adb install app/build/outputs/apk/debug/app-debug.apk
```

## 原生壳能力（JS Bridge）

| 方法 | 说明 |
|------|------|
| `AndroidBridge.saveProgress(key, level)` | 保存游戏进度（SharedPreferences） |
| `AndroidBridge.loadProgress(key)` | 读取进度 |
| `AndroidBridge.clearAllProgress()` | 重置全部进度 |
| `AndroidBridge.vibrate()` | 正确反馈轻震 |

## 设计要点（对应 5 份需求文档）

- **零文字**：全界面仅 Emoji 图标（🏠⭐➡️🔊），无任何中英文单词
- **被动引导**：正确目标呼吸脉冲动画；静止 4 秒自动出现 👆 引导手演示
- **操作反馈**：正确=30+ 粒子爆炸+旋转胜利动画+合成音效+能量条+1；错误=仅静默摇头，不弹窗不报错
- **难度递进**：选项数 3→6、干扰项、速度/停留时间、步骤复杂度，每游戏 15-20 关平滑递增
- **庆祝关卡**：每 5 关满屏撒花+星星雨；全部通关=奖杯+烟花大结局画面
- **音效**：Web Audio API 全合成（五声音阶/胜利和弦/11 种动物叫声），零音频文件
- **进度持久化**：优先原生 SharedPreferences，H5 localStorage 兜底
- **家长隐藏功能**：主页 🧠 长按 3 秒可重置全部进度
