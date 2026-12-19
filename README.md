# nienie studio

[English](README.en.md)

[在线打开 nienie studio](https://blairlily2006-glitch.github.io/cuicui/)。从甜品、水果、动物三类共 12 款造型中挑一款，每款有两种变体。亲手配色、摆装饰、裹蜡，再捏碎自己做的脆皮。

[我的 DIY 作品](https://blairlily2006-glitch.github.io/cuicui/app/index.html#/collection) 只展示你在当前浏览器、当前站点制作的作品。

## 快速开始

在 GitHub 仓库页点 **Code → Download ZIP**，下载后**完整解压**，不要在压缩包里直接双击。

本地游玩请按下面的方式启动服务。直接双击 `app/index.html` 时，浏览器可能会阻止工作台加载 JavaScript 模块。

### Windows

双击根目录的 **`start.bat`**，浏览器会自动打开游戏。

- 选「开始制作」进入工作台，或从「我的 DIY 作品」打开自己的作品。
- 再次双击 `start.bat` 会重新打开正在运行的游戏，不会重复启动。
- 默认端口 8765 被占用时，会自动换一个端口，启动窗口里会显示新地址。
- 关闭那个黑色的启动窗口，游戏服务就停止了。

### macOS / Linux

需要 Python 3.7 或更新版本。在项目根目录运行：

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory app
```

然后在浏览器打开 <http://127.0.0.1:8765/>。

## 怎么玩

- **制作**。选款后按部位配色，添加装饰并拖到模型上，可以调整大小、旋转、撤销和重做。
- **内馅**。在配色时勾选「爆浆内馅」并选择颜色。巧克力和蛋挞默认带馅，也可以取消。轻按不会爆浆，持续按深才会喷出内馅。
- **裹蜡**。在模型上涂抹，转到背面和侧面继续画。覆盖主体表面积的 80% 后就能凝固。重复涂抹可以加厚或改色，面积只计一次。
- **保存与切换**。完成后可以取名、保存或直接捏压。捏压时点爱心保存。打开「我的 DIY 作品」可查看、编辑、重新裹蜡、捏压、导出 PNG 或删除。当前已完成但尚未保存的作品会排在最前面，切换前请先保存。清除站点数据会丢失作品，本地和线上各自保存。
- **鼠标 / 触屏**：按住主体或装饰就会往下压，松手后保留变形。点「重新捏一捏」或重新进入捏压会还原，收藏里保存的是未捏压的原作。
- **摄像头手势**：点顶部摄像头图标并允许访问。看到预览后，等手势识别加载完成。先握拳再张开，把捏捏拿起来；拇指对准想捏的位置，再慢慢握紧。

摄像头画面只在浏览器里处理，不会上传。识别程序和模型随项目提供，本地服务无需连接外网。请使用 HTTPS 或本机回环地址，允许浏览器和该站点访问摄像头。若内置浏览器不支持摄像头，请用独立浏览器打开。

## 发布到网上（GitHub Pages）

项目是纯静态网页，可以直接用 GitHub Pages 托管，别人用手机浏览器打开链接就能玩，触屏和摄像头都能用。

1. 进入仓库的 **Settings → Pages**。
2. **Source** 选 **Deploy from a branch**，分支选代码所在分支，目录选 **/(root)**，保存。
3. 等一两分钟，页面上会出现 `https://<用户名>.github.io/<仓库名>/` 形式的链接，发给朋友即可。

根目录的 `index.html` 会自动跳转到 `app/`。[GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 在手机上调试本地代码

想在手机上测试电脑里正在修改的代码时用这一节。手机和电脑连同一个 Wi-Fi。手机浏览器只在受信任的 HTTPS 连接下才允许打开摄像头，所以要先做一张本机证书。

1. 在电脑上安装 [mkcert](https://github.com/FiloSottile/mkcert#installation)，查到电脑的 Wi-Fi IPv4 地址。进入 `tools/mobile` 目录，运行下面的命令（把示例地址换成你自己的）：

   ```sh
   mkcert -cert-file cert.pem -key-file key.pem 192.168.1.20
   ```

2. 在电脑运行 `mkcert -CAROOT`，把该目录里的公有根证书 `rootCA.pem` 安装到测试手机上并设为信任。私钥只留在电脑上。[手机信任设置](https://github.com/FiloSottile/mkcert#mobile-devices)
3. 在 `tools/mobile` 目录运行 `python3 phone_server.py`；Windows 也可以双击 `tools/mobile/start-phone.bat`。用手机浏览器打开窗口里显示的地址，默认端口 `8443`。电脑防火墙询问时，允许它访问专用网络。

证书文件（`*.pem`）已在 `.gitignore` 里排除，不会被上传。

## 项目结构

```text
.
├── start.bat                 Windows 一键启动
├── index.html                GitHub Pages 首页，自动跳转到 app/
├── app/                      游戏网页本体（直接部署这个目录即可）
│   ├── index.html            游戏主页面
│   ├── style.css
│   ├── gesture-debug.html    手势识别诊断页，可单独打开
│   ├── src/
│   │   ├── main.js           捏压场景、重置与主循环
│   │   ├── studio/           DIY 造型、制作流程和作品库
│   │   ├── feedback.js       声音与震动反馈
│   │   ├── framing.js        镜头取景
│   │   ├── input/            鼠标、触屏、键盘与摄像头手势
│   │   ├── physics/          按压、软体网格、黏土、蜡壳与材质
│   │   └── toys/             旧版模型，仅供独立预览和回归测试
│   ├── previews/             苹果与桂花酿的独立模型预览（单文件，可直接下载打开）
│   └── vendor/               Three.js、Lucide、MediaPipe 和手部识别模型
├── assets/                   美术与建模素材（游戏运行时不读取这个目录）
│   ├── thumbnails/           六款玩具的缩略图
│   ├── apple/                红苹果切片的 GLB 模型和美术参考
│   ├── osmanthus/            桂花酿的 GLB 模型、参考图
│   │   └── modeling/         桂花酿的建模源码（Python）和预览页源码
│   └── seal/                 小海豹奶糖参考图
├── tools/
│   ├── local_server.ps1      start.bat 使用的本地服务
│   └── mobile/               手机局域网 HTTPS 调试
└── tests/                    物理与模型回归测试
```

## 开发

### 修改款式

DIY 造型与变体见 [`app/src/studio/models.js`](app/src/studio/models.js)，制作流程与作品库见 [`app/src/studio/studio.js`](app/src/studio/studio.js)。

调手势识别时可以单独打开 [`app/gesture-debug.html`](app/gesture-debug.html)（同样需要通过本地服务打开）。

### 模型预览

- [`app/previews/osmanthus.html`](app/previews/osmanthus.html)：桂花酿独立预览。由建模脚本生成，不要手动改。
- [`app/previews/apple-model.html`](app/previews/apple-model.html)：苹果模型的单文件预览，可单独下载。
- [`app/src/toys/apple/preview.html`](app/src/toys/apple/preview.html)：苹果预览的开发版，直接引用游戏源码，改完刷新就能看到当前模型和材质。

### 更新工作台

网站直接使用已提交的 `app/src/studio/workbench.js`。修改 3D 模型、视图、手势或物理脚本后，首次运行 `npm ci` 安装构建工具，再执行 `npm run build`，将生成文件和源码一起提交。`npm run check:build` 可检查两者是否同步。

### 运行测试

需要 Node.js（建议 20 或更新版本），不需要安装任何依赖。在项目根目录运行：

```sh
npm test
```

或者直接 `node --test`。测试覆盖软体物理、苹果拉伸、小番茄碎皮和桂花酿模型。

### 重新生成桂花酿模型

成品 `assets/osmanthus/osmanthus.glb` 和 `app/previews/osmanthus.html` 已经生成好，只有修改建模源码时才需要重建。在项目根目录运行：

```sh
python3 -m pip install -r assets/osmanthus/modeling/requirements.txt
python3 assets/osmanthus/modeling/build.py
```

- 重建会同时更新 GLB 和预览页。
- 只改了着色器或预览逻辑时，加上 `--viewer-only`，复用现有 GLB，只重新打包预览页。
- Windows 可以把 `python3` 换成 `py -3`。
- 建模要用中文字体画模型上的标签文字，默认找 Windows 上的楷体（`STKAITI.TTF`、`simkai.ttf`）。找不到时，在运行前把环境变量 `CUIPI_FONT` 设为本机中文字体文件的完整路径。

## 许可证

本项目以 [MIT 许可证](LICENSE) 发布：可以自由使用、修改和分发，只需保留版权声明。`app/vendor/` 里的第三方组件沿用各自的许可证，见下文。

## 第三方组件

- **Three.js r160（0.160.0）** 及 RoomEnvironment，MIT 许可证。[随附许可](app/vendor/three-r160/LICENSE) · [上游版本](https://github.com/mrdoob/three.js/tree/r160)
- **Lucide** 图标。[随附许可](app/vendor/lucide/LICENSE)
- **MediaPipe Tasks Vision 0.10.14** 与 Hand Landmarker 模型（float16 第 1 版）按需从本站加载，使用 Apache License 2.0。[运行库许可](app/vendor/mediapipe-0.10.14/LICENSE) · [模型许可](app/vendor/hand-landmarker/LICENSE) · [官方模型说明](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full)
