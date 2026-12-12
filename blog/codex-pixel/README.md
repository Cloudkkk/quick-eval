# Cloudkkk 的个人博客

解压后直接用浏览器打开 `index.html`。所有插图、图标和音乐都在本地运行，只有前往 GitHub 的链接需要联网。部署时，将 `index.html`、`style.css`、`posts.js`、`app.js` 与 `assets` 文件夹放在同一个静态站点目录中即可。路由使用 URL 片段，打开文章或刷新页面都不需要服务器重写规则。

## 更新内容

- 在 `posts.js` 的 `projects` 数组中维护项目，`posts` 数组中维护文章。首页展示各自的前三项，新增文章请放在最前面。每篇文章需要唯一的 `slug`，其 `repo` 对应一项项目。
- `sections` 数组里每一组的第一项为小标题，后面是各段正文。文本由站点作者维护，只填入可信内容。当前五篇文章均为根据公开仓库编写的示例稿，日期使用仓库公开推送日期。正式发表前请核对正文、自述与日期。
- `app.js` 控制导航、搜索、音乐合成和主题。按 `/` 或 `⌘ K`（Windows 用 `Ctrl K`）搜索，用 `Esc` 退出。背景旋律由 Web Audio 播放，需主动点击音符开启。
- 个人介绍参考 [GitHub 主页](https://github.com/Cloudkkk) 与 [个人 README](https://github.com/Cloudkkk/Cloudkkk)。项目卡片和文章末尾链接到对应仓库。所有内容为静态快照。

## 插画

内置 ImageGen 生成了 `assets/river.webp` 的横幅原图和三篇文章的封面原图，封面按三等份分为 `assets/studio.webp`、`assets/context.webp`、`assets/town.webp`。站点使用 WebP 压缩版本。`assets/cloud.svg` 和标题像素字为站点内绘制的图形。

### 横幅提示词

Generate an extremely wide panoramic 3.5:1 pixel art landscape background illustration for a personal website. Entire canvas is artwork, NO text, no interface, no borders. Polished, sunny, charming Japanese 16-bit console adventure game background with chunky square pixels, deliberate clusters, crisp stair steps, limited pastel palette. Composition is very specific: upper 20% entire width is EMPTY very pale light cyan-blue sky (#def5ff). Left half of the image is almost entirely empty pale blue sky as well, from top down to 76% of image height: generous clean negative space for adding words later, no objects at all there. Terrain stays along bottom. The visual focus is on the RIGHT: at x=73% y=65%, a single adorable chestnut brown little pony with a cream muzzle and dark brown mane, dark pixel outline, wearing a vivid little red scarf blowing to the right, facing LEFT in side view, heroically taking a step splashing across a shallow winding clear turquoise-blue river. The pony should be medium-large, about 34% of canvas height. White splashes, ripples and pixel reflections. Behind it to the right build a charming layered world: a large green tree canopy and trunk frames the far right edge, stepped grassy banks, wildflower meadows and boulders, clusters of trees in shades of jade, pistachio and teal. Faraway blue and turquoise rolling mountain peaks rise on the right half. Soft towering puffy pixel white cumulus clouds with light blue undersides build up behind just the right half of the mountains, starting at 50% canvas width. A few very small flying birds in the sky on right. Along the bottom left edge a near bank with little white daisies, yellow flowers and tall grass gently slopes down to the river in the bottom center. Keep the entire upper left field very airy and clear for type. Bright joyful spring midday light, lush vivid greens, sparkling cerulean water with white highlights, nostalgic cozy exquisite pixel artistry. Pixel art must be crisp, flat colors, no painterly brush strokes, no photorealism, no blur. No writing, no letters, no logos, no watermark. Wide wide horizontal panorama.

### 封面提示词

Create a sprite sheet of THREE distinct full-bleed pixel art illustrations stacked VERTICALLY in exactly three equal horizontal strips, edge to edge, no gutters or borders between. Overall 2:3 portrait aspect ratio, each horizontal illustration approximately 2:1. Use exactly one third of the image height for each of the 3 separate scenes. Each will be cropped out as a different blog cover. Charming polished Japanese 16-bit console game pixel art, consistent style all three. Beautiful intentional crisp chunky visible square pixels, dark outlines, vibrant pastel colors, light reflections, cozy and nostalgic, simple clearly readable focal subjects in the center. No text, no words, no labels or logos.

TOP THIRD: a cozy closeup of a chunky cream colored vintage Macintosh computer and beige keyboard, on a sunlit wooden desk. Screen shows a big mint green PLAY triangle in a dark teal media player with a short thin scrub bar. The computer sits in the center. Little green succulent in terracotta pot, hot mug and three colorful books, lush dewy green leaves frame the corners, tall window behind with bright sunbeams. Mint teal, fresh spring greens, pale honey sunshine highlights.

MIDDLE THIRD: a dreamy lavender and periwinkle twilight sky full of fluffy peach-pink and light purple clouds, twinkling yellow stars and a small pale golden crescent moon in the upper right. Centered in the sky, floating, a single large stylized deep indigo retro computer terminal window with a thick pale lavender title bar with three small colored dots, on its dark screen a simple large luminous mint colored >_ prompt mark. Purple blue and lilac color palette, magical, clean and bold. No desk here.

BOTTOM THIRD: a sunny golden orange and coral sunset over a cozy hillside town of pretty small cream cottages and red tiled roofs. A prominent charming little two-story house with orange roof, front garden and dormer windows sits center foreground, flanked by trees, distant city skyline silhouettes and large bright setting sun on left, golden rim light, clouds tinted tangerine in the peach sky. A couple of tiny birds. Inviting miniature game world. No computer here.

Do not repeat images. No whitespace. Keep all subjects centered within their own wide horizontal strip. Three equal height full width horizontal pictures filling one vertically oriented image. Pixel art only.
