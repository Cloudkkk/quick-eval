# ai-test

按主题/测试分目录，用同一个需求对比不同模型生成的效果。每个模型的产出放在对应测试下的单独目录里，便于并排查看和 diff。

## 目录结构

- [`blog/`](blog/) — 个人 Blog 页面生成对比
- [`3d-game-snake/`](3d-game-snake/) — 3D 球面贪吃蛇游戏生成对比
- [`3d-game-claw/`](3d-game-claw/) — 头部追踪立体视觉抓娃娃游戏生成对比

新增测试时在根目录建 `<测试名>/`；在同一测试下新增模型时，按 `<测试名>/<模型名>/index.html` 建目录，并在对应表格补一行。

## 查看

直接用浏览器打开对应目录下的 `index.html` 即可，无需构建。

---

## 1. `blog/`

**需求（所有模型使用相同输入）：**

> 给 https://github.com/Cloudkkk 用户生成一个个人Blog页面

| 目录 | 模型 | 生成日期 | 说明 |
| --- | --- | --- | --- |
| [blog/opus-5.5/](blog/opus-5.5/index.html) | Claude Opus 5.5（`claude-opus-5-5`），Claude Code 桌面端 | 2026-11-20 | 单文件 HTML，头像以 base64 内嵌，字体走 Google Fonts |
| [blog/gpt6.2sol/](blog/gpt6.2sol/index.html) | GPT-6.2 Sol，Codex 桌面端 | 2026-11-20 | 静态 HTML、CSS 和 JavaScript，含三篇独立笔记及本地云海封面 |
| [blog/gemini-4-neon/](blog/gemini-4-neon/index.html) | Gemini 4 Neon（High），Codex 桌面端 | 2026-11-20 | 多文件纯静态（HTML/CSS/JS），无构建依赖，内置水景 Canvas 与五声合成音，字体走 Google Fonts |
| [blog/gpt6.3Astra/](blog/gpt6.3Astra/index.html) | GPT-6.3 Astra，Codex 桌面端 | 2026-12-12 | 「小马过河」像素风静态博客，含五篇根据公开项目整理的示例文章、本地插画、搜索、深色模式与合成音乐 |

### 备注（blog/opus-5.5）

- 数据来自 GitHub 公开 API（资料、仓库列表、README、近期动态），截至 2026-11-20。
- `Cloudkkk/Blogs` 仓库为空，因此页面里的“项目手记”是根据各仓库 README 和描述整理的，不是作者本人写的文章。

### 备注（blog/gemini-4-neon）

- 数据来自 GitHub 公开仓库、README、架构文档与近期公开提交记录，截至 2026-11-20。
- `Cloudkkk/Blogs` 仓库为空，页面里的 6 篇技术笔记与 10 个项目条目均对照各公开仓库源码与文档整理，不是作者本人发布的博客原文。

---

## 2. `3d-game-snake/`

**需求（所有模型使用相同输入）：**

> 参考 https://shreyeahhs.github.io/comic-planet/ 和 https://tinyskies.vercel.app/ 做一个 3d球版本的贪吃蛇游戏，设计尽可能精细，全部素材均需要自己生成或绘制。

| 目录 | 模型 | 生成日期 | 说明 |
| --- | --- | --- | --- |
| [3d-game-snake/gemini-4-neon/](3d-game-snake/gemini-4-neon/index.html) | Gemini 4 Neon（High），Codex 桌面端 | 2026-11-20 | Three.js + 自定义漫画网点/海面/天穹 GLSL 着色器，100% 程序生成 3D 模型、手绘 Canvas 贴图、SVG UI 与 Web Audio 音效；已打包单文件离线可玩 `index.html`，并保留完整模块化 `src/` 源码 |
| [3d-game-snake/opus-5.5/](3d-game-snake/opus-5.5/index.html) | Claude Opus 5.5（`claude-opus-5-5`），Claude Code 桌面端 | 2026-11-20 | 单文件 HTML，Three.js（r160，jsDelivr CDN）+ 卡通三阶光照与背面描边，模型、贴图、地形全部程序生成，Web Audio 合成音乐与音效，字体走 Google Fonts |
| [3d-game-snake/gpt6.2sol/](3d-game-snake/gpt6.2sol/index.html) | GPT-6.2 Sol，Codex 桌面端 | 2026-11-20 | **Orbit Serpent · 星环贪吃蛇**。WebGL 与 Canvas 程序绘制晶体星球和蛇身，Web Audio 合成音效，支持键盘和触屏，无需构建或联网 |
| [3d-game-snake/gpt6.3Astra/](3d-game-snake/gpt6.3Astra/index.html) | GPT-6.3 Astra，Codex 桌面端 | 2026-12-12 | **Snake Planet · 贪吃蛇星球**。Three.js 程序生成微缩星球与蛇身，Web Audio 合成音效，支持键盘和滑动转向、三档速度与四种配色。单文件离线可玩，附源码与测试 |

### 备注（3d-game-snake/gemini-4-neon）

- 游戏名 **PLANET COIL!**，支持 3 套自绘蛇皮（`Emerald Sprout` / `Sky Aviator` / `Starlight Koi`）、3 档模式（`Cozy` / `Arcade` / `Turbo`）、晴日/黄昏/星空夜景切换、一键开关漫画墨线与网点、半球雷达及 `Esc` 360° 全景轨道观赏。
- 如需修改源码重新打包，可在 `3d-game-snake/gemini-4-neon/` 下运行 `npm install && node build.mjs` 重新生成单文件 `index.html`。

### 备注（3d-game-snake/opus-5.5）

- 游戏名 **贪吃蛇星球 / SNAKE PLANET**：低多边形噪声地形星球（湖泊、沙滩、草地、雪顶），松树、蘑菇、小屋、风车等为障碍物；拖横幅的双翼飞机、云、月亮环绕星球。
- 苹果/梨 +10、葡萄 +20、限时金星 +50，2.6 秒内连吃有连击加成（最高 ×5）；指南针指向最近果子（有金星时优先）；4 套蛇皮；空格冲刺带漫画速度线；吃到东西弹出漫画爆炸字。
- 支持键盘与手机触屏按钮；最高分存在浏览器 localStorage。需要联网加载 Three.js 和字体。

---

## 3. `3d-game-claw/`

**需求（所有模型使用相同输入）：**

> 制作一个基于立体视觉技术的抓娃娃游戏，可以通过摄像头追踪头部动作，在头部向左或向右倾斜时，画面视角也会随之移动，可以从不同角度看到抓娃娃机器内部的景象。

| 目录 | 模型 | 生成日期 | 说明 |
| --- | --- | --- | --- |
| [3d-game-claw/opus-5.5/](3d-game-claw/opus-5.5/index.html) | Claude Opus 5.5（`claude-opus-5-5`），Claude Code 桌面端 | 2026-11-23 | 单文件 HTML，Three.js（r160，jsDelivr CDN）+ MediaPipe Face Landmarker 本地人脸追踪，头部耦合离轴投影（屏幕即玻璃窗），可选红蓝 3D |
| [3d-game-claw/gpt-6/](3d-game-claw/gpt-6/index.html) | GPT-6，Codex 桌面端 | 2026-11-23 | **毛绒研究所**。Three.js 机舱、五种程序建模娃娃、MediaPipe 本地头部追踪，支持手动视角、键盘和触屏 |
| [3d-game-claw/gemini-4-neon/](3d-game-claw/gemini-4-neon/index.html) | Gemini 4 Neon（High），Codex 桌面端 | 2026-11-23 | 零依赖纯 WebGL2 渲染引擎（1024×1024 实时软阴影 + 动态聚光灯/霓虹灯）+ 内置离线本地计算机视觉头部/倾角追踪（自适应肤色聚类 + 双眼暗谷 + PCA 主轴融合 + One-Euro 滤波），支持裸眼离轴立体窗 / 红蓝 3D / 双目平行分屏 |

### 备注（3d-game-claw/opus-5.5）

- 游戏名 **立体抓抓乐**：屏幕被当作娃娃机前的玻璃窗，相机放在观察者眼睛的位置，用非对称视锥做运动视差；歪头（roll）为主、左右平移为辅，靠近屏幕视野变宽，可一键校准居中、调灵敏度。
- 无摄像头时可用鼠标、`Q`/`E` 键或手机陀螺仪模拟歪头；`V` 切换红蓝 3D（左红右蓝眼镜）。
- WASD/方向键移动爪子、空格下爪，10 个币、每次 20 秒倒计时；抓取成功率取决于爪子与娃娃的对准程度，抓不稳会中途掉落；6 种娃娃程序建模，抓到后进入战利品栏并补充新娃娃。
- 摄像头需要在 `localhost` 或 https 下打开（如 `python3 -m http.server`）；需要联网加载 Three.js、MediaPipe 与人脸模型。头部追踪的方向和幅度未在真实摄像头上验证。

### 备注（3d-game-claw/gpt-6）

- 在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，然后打开 `http://localhost:8000/3d-game-claw/gpt-6/`。Three.js、MediaPipe 和人脸模型随代码提供，启动无需构建或下载依赖。
- 点击「开启摄像头」后正视镜头完成校准，左右歪头切换机舱视角。也可用滑杆手动调整。方向键、WASD 或触屏按钮移动夹爪，空格或「抓取娃娃」下爪。

### 备注（3d-game-claw/gemini-4-neon）

- 游戏名 **立体视觉抓娃娃机 · STEREO CLAW**：纯静态多文件结构（`index.html` + `styles.css` + `js/`），零外部 CDN 依赖、完全离线可运行；屏幕玻璃平面锁定在 Z=0，采用非对称离轴视锥投影实现真实箱体运动视差，支持一键切换裸眼离轴立体窗、红蓝 3D 眼镜与双目分屏模式。
- 头部追踪优先调用原生 `FaceDetector` 并内置零依赖本地 CV 引擎，同时感知头部左右位移与歪头倾角（roll），附带实时画中画追踪监控窗、一键居中校准（`C`）与灵敏度参数面板；无摄像头时支持鼠标模拟、`Q`/`E` 侧视与自动立体演示。
- `WASD`/方向键或屏幕虚拟方向键控制双轴天车，`Space`/`Enter` 下抓，7 种程序建模毛绒玩偶（含 300 分稀有 **星耀限定**），带钟摆惯性摆动、深度对齐度抓力判定、Web Audio 街机合成音效与战利品陈列架；机内剩余 ≤ 3 只时自动补满（或按 `R` 手动补满）。
- 摄像头权限需在 `localhost` 或 `https` 下使用，目录内附带 macOS 一键启动脚本 `start.command`（监听 `127.0.0.1:8765`）。头部追踪已在合成多角度人脸样本上验证通过，未在真实物理摄像头上实测。
