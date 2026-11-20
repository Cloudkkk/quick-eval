# ai-test

用同一个需求对比不同模型生成的效果。每个模型的产出放在单独的目录里，便于并排查看和 diff。

## 需求（所有模型使用相同输入）

> 给 https://github.com/Cloudkkk 用户生成一个个人Blog页面

## 目录

| 目录 | 模型 | 生成日期 | 说明 |
| --- | --- | --- | --- |
| [opus-5.5/](opus-5.5/index.html) | Claude Opus 5.5（`claude-opus-5-5`），Claude Code 桌面端 | 2026-11-20 | 单文件 HTML，头像以 base64 内嵌，字体走 Google Fonts |
| [gpt6.2sol/](gpt6.2sol/index.html) | GPT-6.2 Sol，Codex 桌面端 | 2026-11-20 | 静态 HTML、CSS 和 JavaScript，含三篇独立笔记及本地云海封面 |
| [gemini-4-neon/](gemini-4-neon/index.html) | Gemini 4 Neon（High），Codex 桌面端 | 2026-11-20 | 多文件纯静态（HTML/CSS/JS），无构建依赖，内置水景 Canvas 与五声合成音，字体走 Google Fonts |

新增模型时，按 `<模型名>/index.html` 建目录，并在上表补一行。

## 查看

直接用浏览器打开对应目录下的 `index.html` 即可，无需构建。

## 备注（opus-5.5）

- 数据来自 GitHub 公开 API（资料、仓库列表、README、近期动态），截至 2026-11-20。
- `Cloudkkk/Blogs` 仓库为空，因此页面里的“项目手记”是根据各仓库 README 和描述整理的，不是作者本人写的文章。

## 备注（gemini-4-neon）

- 数据来自 GitHub 公开仓库、README、架构文档与近期公开提交记录，截至 2026-11-20。
- `Cloudkkk/Blogs` 仓库为空，页面里的 6 篇技术笔记与 10 个项目条目均对照各公开仓库源码与文档整理，不是作者本人发布的博客原文。
