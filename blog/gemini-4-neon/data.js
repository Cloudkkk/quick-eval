window.BLOG_DATA = {
  profile: {
    handle: "Cloudkkk",
    avatarUrl: "https://avatars.githubusercontent.com/u/58101940?v=4",
    githubUrl: "https://github.com/Cloudkkk",
    location: "Beijing, China",
    tagline: "A Front end developer who loves music and aquarium.",
    coreStack: [
      "TypeScript",
      "React",
      "Node.js",
      "Electron",
      "Python",
      "Go",
      "Rust / Tauri",
      "Godot 4.5"
    ]
  },

  categories: ["全部", "AI 工具", "协议与逆向", "创意与游戏", "工程实践"],

  posts: [
    {
      slug: "codex-context-lens-local-architecture",
      featured: true,
      title: "在回复旁看清上下文占用：Codex Context Lens 的零依赖本地架构",
      subtitle: "只用 Python 标准库与原生 JavaScript，如何通过 Loopback CDP 和本地 JSONL 会话日志，把每一轮精确的上下文窗口占用画到桌面端消息栏旁边。",
      date: "2026-10-19",
      readTime: "7 分钟阅读",
      category: "AI 工具",
      tags: ["Codex 插件", "Python 标准库", "CDP", "Shadow DOM"],
      repos: [
        {
          label: "Cloudkkk/codex-context-lens",
          url: "https://github.com/Cloudkkk/codex-context-lens"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "why-local-overlay",
          text: "为什么要在回复旁边直接展示上下文占用"
        },
        {
          type: "paragraph",
          text: "在长对话和多轮工具调用场景里，最容易产生误判的往往不是总消耗的 token 数，而是当前这一轮请求真正塞进上下文窗口里的体积。Codex Context Lens 的目标很直接：不引入远程后端，也不增加额外的聊天工具调用，只读取本机的 ~/.codex/sessions 会话日志，在每条已完成回复的时间左侧渲染一个微型饼图入口，悬停即可看到分类占用，点击固定、按 Esc 关闭。"
        },
        {
          type: "diagram",
          caption: "Codex Context Lens 数据与界面流转路径（依据仓库 docs/architecture.md 整理）",
          svg: `<svg viewBox="0 0 680 180" width="100%" role="img" aria-label="Setup 初始化到 Python supervisor 读取会话日志并通过 Loopback CDP 挂载 Shadow DOM 悬停面板的数据流图">
            <defs>
              <marker id="flow-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 1 L 9 5 L 1 9 z" fill="currentColor" />
              </marker>
            </defs>
            <g font-family="Noto Sans SC, sans-serif" font-size="13" fill="currentColor">
              <rect x="14" y="24" width="154" height="54" rx="8" fill="var(--surface-subtle)" stroke="var(--hairline-strong)" />
              <text x="91" y="47" text-anchor="middle" font-weight="600">Setup 初始化</text>
              <text x="91" y="65" text-anchor="middle" font-size="12" fill="var(--ink-muted)">可选 SessionStart Hook</text>

              <rect x="220" y="24" width="184" height="54" rx="8" fill="var(--accent-tint)" stroke="var(--accent)" />
              <text x="312" y="47" text-anchor="middle" font-weight="600" fill="var(--accent)">Python Supervisor</text>
              <text x="312" y="65" text-anchor="middle" font-size="12" fill="var(--ink-secondary)">reader.py + routing.py</text>

              <rect x="462" y="24" width="204" height="54" rx="8" fill="var(--surface-subtle)" stroke="var(--hairline-strong)" />
              <text x="564" y="47" text-anchor="middle" font-weight="600">~/.codex/sessions</text>
              <text x="564" y="65" text-anchor="middle" font-size="12" fill="var(--ink-muted)">增量读取 rollout JSONL</text>

              <rect x="220" y="112" width="184" height="52" rx="8" fill="var(--surface-subtle)" stroke="var(--hairline-strong)" />
              <text x="312" y="135" text-anchor="middle" font-weight="600">Loopback CDP</text>
              <text x="312" y="152" text-anchor="middle" font-size="12" fill="var(--ink-muted)">cdp.py 标准库 WebSocket</text>

              <rect x="462" y="112" width="204" height="52" rx="8" fill="var(--moss-tint)" stroke="var(--moss)" />
              <text x="564" y="135" text-anchor="middle" font-weight="600" fill="var(--moss)">Shadow DOM 面板</text>
              <text x="564" y="152" text-anchor="middle" font-size="12" fill="var(--ink-secondary)">overlay.js + matching.js</text>

              <line x1="168" y1="51" x2="212" y2="51" stroke="var(--ink-muted)" stroke-width="1.6" marker-end="url(#flow-head)" />
              <line x1="462" y1="51" x2="412" y2="51" stroke="var(--ink-muted)" stroke-width="1.6" marker-end="url(#flow-head)" />
              <line x1="312" y1="78" x2="312" y2="104" stroke="var(--ink-muted)" stroke-width="1.6" marker-end="url(#flow-head)" />
              <line x1="404" y1="138" x2="454" y2="138" stroke="var(--ink-muted)" stroke-width="1.6" marker-end="url(#flow-head)" />
            </g>
          </svg>`
        },
        {
          type: "heading",
          id: "token-accounting",
          text: "口径边界：真实窗口占用与压缩重建"
        },
        {
          type: "paragraph",
          text: "很多上下文可视化工具容易混淆两个概念：全会话累计 token 消耗与当前请求窗口占用。Context Lens 明确采用该轮最后一次请求的 input_tokens 作为总量，优先读取 token_usage_record.usage 并兼容 event_msg.token_count.info.last_token_usage。其中 cached_input_tokens 是输入子项，reasoning_output_tokens 是输出子项，绝不重复叠加。"
        },
        {
          type: "list",
          items: [
            "压缩感知：一旦日志出现 compacted.replacement_history，就使用替换历史重建活跃上下文；若最新用量早于压缩事件，则直接展示未知，避免拿旧窗口数字误导判断。",
            "分类估算：按日志可见文本做启发式拆分（ASCII 约 4 字符/token，中文约 1 字符/token，其余约 2 字符/token），加密块和图片 base64 不参与文本长度估算，超出总量时按比例封顶，差额单独标注。",
            "整轮性能：每轮平均 TPS 使用去重后所有请求的 output_tokens 之和（含推理）除以 task_complete.duration_ms，历史回复悬停时回放该轮最后用量行与对应耗时。"
          ]
        },
        {
          type: "heading",
          id: "turn-matching",
          text: "不靠正文猜会话：真实 turn_id 与视图 token 校验"
        },
        {
          type: "paragraph",
          text: "桌面端存在虚拟列表重挂载、多窗口并行和会话切换等动态状态。为了让旧回复不会串台，matching.js 优先读取回复祖先节点的 data-content-search-turn-key，直接用真实 turn_id 在增量索引中定位日志，而不是按数组下标或文件修改时间去猜。当真实 ID 已出现但日志尚未落盘时，宁愿等待也不回退到脆弱的正文模糊匹配。"
        },
        {
          type: "callout",
          title: "多窗口防串台机制",
          text: "前后端每次同步都携带由 UI 标识和可见轮次集合生成的视图 token。切换聊天瞬间旧视图失效，多窗口共享日志索引却隔离各自的视图状态。"
        },
        {
          type: "heading",
          id: "graceful-restart",
          text: "一键初始化与安全重启策略"
        },
        {
          type: "paragraph",
          text: "因为调试端口参数属于当前桌面进程，initialize.py 只在用户主动运行 Setup 时创建重启请求：先通过 CODEX_THREAD_ID 确认当前活跃轮次，等本地可见任务连续空闲至少 3 秒后，再调用 NSRunningApplication.terminate 礼貌退出，并用 open 带回环调试参数重新拉起。遇到退出超时或状态不明时直接取消，不强杀也不陷入死循环。"
        },
        {
          type: "code",
          lang: "sh",
          label: "运行本地 Python 与 JS 回归测试",
          code: `git clone https://github.com/Cloudkkk/codex-context-lens.git
cd codex-context-lens
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=plugins/context-lens \\
  python3 -m unittest discover -s plugins/context-lens/tests -v
node --test plugins/context-lens/tests/test_matching.cjs`
        }
      ]
    },
    {
      slug: "shuerte-offline-video-studio",
      featured: false,
      title: "不接大模型，如何做一个纯本地的舒尔特方格视频编辑器",
      subtitle: "专注工坊（shuerte）用 Python、Pillow、NumPy 和 FFmpeg 搭起了一套零云端依赖的浏览器本地视频渲染工具，并支持不规则多边形布局与五种答案回放样式。",
      date: "2026-10-27",
      readTime: "6 分钟阅读",
      category: "创意与游戏",
      tags: ["Python", "Pillow", "NumPy 音频", "FFmpeg", "离线工具"],
      repos: [
        {
          label: "Cloudkkk/shuerte",
          url: "https://github.com/Cloudkkk/shuerte"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "no-llm-needed",
          text: "明确不需要大模型的事情，就交给确定性程序"
        },
        {
          type: "paragraph",
          text: "专注工坊是一个只在 127.0.0.1:8766 运行的本地视频编辑器，面向舒尔特方格、不规则多边形挑战、色词挑战与呼吸引导等专注力练习视频。整个工程没有 API Key、没有模型调用、也没有云端上传：题目与排布由算法按种子生成，Pillow 负责逐帧绘制，NumPy 合成环境音乐与提示音，最后交给 FFmpeg 封装为 30 FPS 的 H.264 / AAC MP4。"
        },
        {
          type: "heading",
          id: "irregular-polygons",
          text: "从规则 6×6 到 12—48 块不规则多边形"
        },
        {
          type: "paragraph",
          text: "除了经典的 6×6 舒尔特挑战（默认 3 秒准备、90 秒寻找、15 秒答案回放，总长 108 秒），irregular_board.py 引入了不规则图形舒尔特布局：默认 30 个多边形块，支持 12 到 48 块自由调整。同一题目种子、块数和片段顺序，在浏览器预览、导出的 JSON 配置和最终 MP4 渲染之间完全一致。"
        },
        {
          type: "list",
          items: [
            "安全字号适配：每个数字都会被精准安置在对应多边形的安全区域内部，依据多边形空间自动缩放字号，避免压边或溢出。",
            "零构建前端界面：web/ 目录直接提供无需打包步骤的浏览器编辑器，支持 720p/1080p、横竖屏切换、时间轴拖拽以及 8 秒音轨试听。",
            "独立导出目录：每次渲染落盘到 exports/<任务编号>/，同步保存 video.mp4、project.json、render.log 和 complete.json，重启服务后仍能找回最近完成的成品。"
          ]
        },
        {
          type: "heading",
          id: "replay-styles",
          text: "五种答案回放动画与可测试的几何约束"
        },
        {
          type: "paragraph",
          text: "为了让观众在 15 秒回放阶段既能看清顺序又不觉得视觉刺眼，编辑器抽象了五种可配置回放样式（review_style），同时写有 test_irregular.py 和 test_replay.py 来自动验证多边形覆盖率、不重叠、数字留白以及旧配置的向后兼容。"
        },
        {
          type: "table",
          headers: ["review_style 值", "样式名称", "视觉行为"],
          rows: [
            ["sequential_fade", "顺序渐隐（默认）", "按 1 到 N 逐块同步降低数字与图块透明度，避免先变黑再消失"],
            ["fade_out", "整体渐隐", "整图同步淡出，可选择仅淡出数字或连同图块一起淡出，无密集提示音"],
            ["spotlight", "聚焦高亮", "每次只高亮当前答案，其余区域降暗，无连线干扰"],
            ["highlight", "逐块高亮", "依次点亮答案并保留已经揭晓的标记"],
            ["path", "连线轨迹", "按顺序高亮并绘制路径连线，兼容旧版风格"]
          ]
        },
        {
          type: "code",
          lang: "sh",
          label: "命令行直接渲染示例配置并跑单元测试",
          code: `.venv/bin/python render_video.py \\
  --config examples/02_每日一练_30块.json \\
  --out challenge.mp4

.venv/bin/python -m unittest -v test_irregular test_replay`
        }
      ]
    },
    {
      slug: "easy-quant-engineering-discipline",
      featured: false,
      title: "日频量化研究工作台的工程克制：通达信数据、原子账本与 Tremor UI",
      subtitle: "梳理在 ChiruMori/easy_quant 近期提交中落地的几项关键改动：真实行情校验、通达信全量与增量恢复、数据库会话隔离以及面向研究工作台的界面重构。",
      date: "2026-10-19",
      readTime: "5 分钟阅读",
      category: "工程实践",
      tags: ["量化工作台", "Python", "React", "MariaDB", "Tremor UI"],
      repos: [
        {
          label: "ChiruMori/easy_quant",
          url: "https://github.com/ChiruMori/easy_quant"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "real-data-only",
          text: "研究系统的底线：不造假行情，也不悄悄降级"
        },
        {
          type: "paragraph",
          text: "Easy Quant 是一个面向少量受邀用户的日频股票研究与投资决策辅助平台，不连接券商也不自动下单。2026 年 10 月这一轮集中迭代里，最核心的一条工程原则是让回测和实盘建议始终站在确定性数据之上：回测页面只读取已导入的真实日线，数据缺失时明确阻断并提示同步区间，彻底拒绝生成模拟行情糊弄过关。"
        },
        {
          type: "heading",
          id: "tdx-pipeline",
          text: "通达信全量历史与盘后增量的断点恢复"
        },
        {
          type: "paragraph",
          text: "面对沪深京全量 A 股日线，网络抖动和来源修订是常态。我们在管理员 CLI 与定时任务中接入了通达信官方不复权日线的全量导入与盘后增量更新，采用批量事务、检查点恢复、缺日重试和覆盖统计，保证中断重跑后既不会丢交易日，也能对来源修订做核验。"
        },
        {
          type: "heading",
          id: "runtime-and-ledger",
          text: "线程级会话隔离与人工建议的原子落账"
        },
        {
          type: "list",
          items: [
            "数据库运行期隔离：按线程隔离 MariaDB 会话并在请求结束、初始化和 worker 轮询时及时释放，真实数据库下完成 12 个核心接口并发读取验证。",
            "人工操作原子提交：实盘建议经邮件或 ntfy 触达后，用户执行确认、拒绝或修正时，后端先校验可用资金与持仓再原子提交，并支持按用户隔离的幂等重试。",
            "Tremor 风格工作台：前端以 Tremor 视觉秩序重构量化研究工作台，将侧栏展开收起交互收纳进导航本身并补齐异步处理反馈，减少多页切换时的视觉跳动。"
          ]
        },
        {
          type: "code",
          lang: "sh",
          label: "仓库统一质量门禁（前端 TypeScript + 后端 Pyright/Ruff + Playwright）",
          code: `pnpm fix
pnpm check
pnpm test:e2e`
        }
      ]
    },
    {
      slug: "estate-rise-godot-web-game",
      featured: false,
      title: "用 Godot 4.5.1 做一款双语单线程 Web 小游戏：Estate Rise 开发复盘",
      subtitle: "从 100K 启动资金买下梦想豪宅的快节奏小游戏 quick-game，记录原创合成音效、128 BPM 背景音乐、内置 CJK 字体实时切语与无探针 Chrome 自动化验收。",
      date: "2026-10-02",
      readTime: "6 分钟阅读",
      category: "创意与游戏",
      tags: ["Godot 4.5", "WAV 合成", "WebAssembly", "双语切换", "独立游戏"],
      repos: [
        {
          label: "Cloudkkk/quick-game",
          url: "https://github.com/Cloudkkk/quick-game"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "core-loop",
          text: "一秒即一月：把交易节奏压缩到单指点击"
        },
        {
          type: "paragraph",
          text: "Estate Rise（街区大亨）是一个用 Godot 4.5.1 实现的房地产低买高卖小游戏：玩家从 100K 启动资金出发，点击白色挂牌房买入、点击橙色持有房卖出，随着房价周期起伏积攒现金，直到买下右上角的梦想豪宅。游戏里 1 秒等于 1 个月，同时针对移动端触摸做了单指一次主按下只触发一次交易的防误触约束。"
        },
        {
          type: "heading",
          id: "original-audio",
          text: "自己写脚本合成音效，自己改 WAV 头导入原创配乐"
        },
        {
          type: "paragraph",
          text: "我平时喜欢音乐，做小游戏时也不太想随便塞一套来路不明的第三方音效包。quick-game 里的六种交互音效（买入 pop、盈利金币音、亏损短音、资金不足 boop、按钮轻点、胜利庆祝）全部由 tools/make_sounds.py 纯程序合成。背景音乐 Little Property Parade 是一段 30 秒、48 kHz 立体声、16 小节 128 BPM 的原创循环乐段，在不改变 24-bit PCM 采样数据的前提下无损改写了 WAV 扩展头，以便 Godot 直接导入。"
        },
        {
          type: "callout",
          title: "听感与浏览器策略细节",
          text: "背景音乐固定以 -20 dB 播放，低于交易音效的 -8 dB，避免压过反馈声；所有音频严格等待首次点击、触摸或按键后解锁，绝不违规自动播放；普通音效之间保持至少 80 毫秒防抖间隔，静音与语言切换均不中断当前音乐实例。"
        },
        {
          type: "heading",
          id: "i18n-and-qa",
          text: "内置 Noto Sans CJK SC 与跨端自动化验证"
        },
        {
          type: "paragraph",
          text: "为了让 Web 导出版本在不同系统上都能稳定显示中文，项目随包内置了 OFL 1.1 许可的 Noto Sans CJK SC 字体，并支持顶部一键切换 EN / 中文：首次自动匹配浏览器语言，切换后持久化在 user:// 目录，既不重置进行中的局面，也在刷新页面后保留偏好。同时仓库维护了四套无头 Godot 自动化脚本（核心玩法、音画、触摸、双语）以及 Chrome 横竖屏无探针构建验收。"
        },
        {
          type: "code",
          lang: "sh",
          label: "运行 Godot Headless 专项验证套件",
          code: `mkdir -p evidence
godot --headless --path . --log-file evidence/core.log --script res://tests/core_test.gd
godot --headless --path . --log-file evidence/audio.log --script res://tests/audio_test.gd
godot --headless --path . --log-file evidence/touch.log --script res://tests/touch_test.gd
godot --headless --path . --log-file evidence/language.log --script res://tests/language_test.gd`
        }
      ]
    },
    {
      slug: "cursor-and-qoder-mitm-notes",
      featured: false,
      title: "从 Cursor 到 Qoder：两款 AI IDE 的流量架构与 MITM 观测笔记",
      subtitle: "结合 cursor-hijack 与 qoder-reverse 两个仓库的一线实践，对比 gRPC/Protobuf 与 HTTP/REST + SSE 两种 AI IDE 通信协议，并拆解 macOS 下可靠的代理注入方案。",
      date: "2026-06-05",
      readTime: "7 分钟阅读",
      category: "协议与逆向",
      tags: ["MITM", "gRPC", "Electron", "Go", "IDE 逆向"],
      repos: [
        {
          label: "Cloudkkk/cursor-hijack",
          url: "https://github.com/Cloudkkk/cursor-hijack"
        },
        {
          label: "Cloudkkk/qoder-reverse",
          url: "https://github.com/Cloudkkk/qoder-reverse"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "why-inspect-ides",
          text: "看懂 AI IDE 在后台发了什么"
        },
        {
          type: "paragraph",
          text: "做 AI 编程工具或调试复杂提示词时，黑盒猜测模型到底收到了哪些上下文效率很低。cursor-hijack 基于 burpheart/cursor-tap 增强，用 Go 代理与 Web UI 解密 TLS 并反序列化 protobuf，把 Cursor 对话流里的 BidiService/BidiAppend 与 AgentService/RunSSE 实时还原为可读 JSON；紧接着在 qoder-reverse 中，我用同样的方法论系统拆解了基于 VSCode 1.106.3 与 Electron 37.7.0 构建的 Qoder IDE (v1.1.1)。"
        },
        {
          type: "heading",
          id: "protocol-comparison",
          text: "协议差异：gRPC/Protobuf 对阵 HTTP/REST + SSE"
        },
        {
          type: "table",
          headers: ["观测维度", "Cursor (cursor-hijack)", "Qoder IDE (qoder-reverse)"],
          rows: [
            ["核心通信协议", "gRPC + Protobuf（需降级至 HTTP/1.1 便于 MITM）", "标准 HTTP/REST + SSE（原生支持 HTTP/1.1）"],
            ["主要 AI 域名", "api2.cursor.sh / api3.cursor.sh / *.api5.cursor.sh", "center.qoder.sh / api2.qoder.sh / repo1.qoder.sh"],
            ["关键载荷解析", "依据 .proto 定义反序列化双向流与 Agent 请求", "直接做 HTTP JSON 与 SSE 事件流解析"],
            ["独特架构模块", "Composer / Tab 补全与多区域节点分流", "内置 Lingma / Cosy 核心与 Canvas SDK（552KB 运行时 + Recipes）"]
          ]
        },
        {
          type: "heading",
          id: "macos-proxy-pitfall",
          text: "macOS 代理抓包的两个关键坑"
        },
        {
          type: "paragraph",
          text: "只改 IDE 设置里的 http.proxy 往往抓不到真正的 AI 对话流，因为 Electron 的 extension-host 子进程会绕过配置直连远端；另外，如果用 open -a 启动应用，macOS LaunchServices 会复用旧进程导致环境变量丢失。因此 cursor-hijack 的一键脚本 ./start.sh 自动化了整条链路：自动备份并改写 settings.json、通过 launchctl setenv 注入自签 CA 证书 NODE_EXTRA_CA_CERTS，最后直接执行二进制并附带 --proxy-server 参数，按 Ctrl+C 退出时再完整还原现场。"
        },
        {
          type: "code",
          lang: "bash",
          label: "cursor-hijack 一键启动与流量录制",
          code: `git clone https://github.com/Cloudkkk/cursor-hijack.git
cd cursor-hijack
./start.sh --project ~/my-project --upstream socks5://127.0.0.1:7890 --record`
        },
        {
          type: "callout",
          title: "Qoder 原生二进制的额外观察",
          text: "分析 Qoder 1.1.1 目录结构时注意到，除了 35MB 的 workbench 与 agents-window 前端包外，其内置的 92MB 原生二进制与 Region Discovery、健康检查及 IP 故障转移机制可能直接发起网络请求，因此拦截时还需额外核查原生子进程是否遵守 HTTP_PROXY。"
        }
      ]
    },
    {
      slug: "lightweight-desktop-and-cli-tools",
      featured: false,
      title: "轻量化桌面与效率工具实践：Tauri、git-cz-pro 与微信版本归档",
      subtitle: "除了大型框架与复杂系统，日常顺手的小工具同样讲究克制：用 Tauri 压低桌面内存占用，用 0.6 秒安装的 git-cz-pro 统一提交风格，以及用 Python + 7-Zip 做软件版本归档。",
      date: "2025-12-24",
      readTime: "4 分钟阅读",
      category: "工程实践",
      tags: ["Tauri", "Rust", "Git 工作流", "Python 脚本"],
      repos: [
        {
          label: "Cloudkkk/one-click-shout",
          url: "https://github.com/Cloudkkk/one-click-shout"
        },
        {
          label: "Cloudkkk/git-cz-pro",
          url: "https://github.com/Cloudkkk/git-cz-pro"
        },
        {
          label: "Cloudkkk/wechat-win-archive",
          url: "https://github.com/Cloudkkk/wechat-win-archive"
        }
      ],
      blocks: [
        {
          type: "heading",
          id: "tauri-piano",
          text: "峡谷钢琴家：为什么一个小工具值得换用 Tauri"
        },
        {
          type: "paragraph",
          text: "one-click-shout（峡谷钢琴家）是一个在游戏对局中实现一键喊话的跨平台小工具。游戏本身已经吃掉大量系统资源，如果辅助工具再背一个完整 Chromium 运行时就显得太重。把外壳换成 Rust + Tauri，界面依然保留熟悉的 React + Vite + TypeScript，既维持了前端开发手感，也把常驻内存压到了非常轻的体量。"
        },
        {
          type: "heading",
          id: "git-cz-style",
          text: "为什么我的提交记录里常出现 feat: 🎸"
        },
        {
          type: "paragraph",
          text: "翻看我的几个开源仓库提交历史，经常能看到带有吉他或虫子 emoji 的规范提交信息。git-cz-pro 保持了极简依赖，全局安装耗时不到一秒（对比动辄数百个依赖包的传统 changelog 套件），同时支持 changelog.config.js 自定义模板与 --non-interactive 命令行模式，写代码时顺手就能保持提交记录整洁。"
        },
        {
          type: "code",
          lang: "bash",
          label: "非交互模式快速生成规范提交",
          code: `git-cz --non-interactive --type=feat --subject="add onClick prop to component"`
        },
        {
          type: "heading",
          id: "wechat-archive",
          text: "用 Python + 7-Zip 给软件历史留档"
        },
        {
          type: "paragraph",
          text: "wechat-win-archive 是一组简单直接的 Python 脚本，用来收集 Windows 版微信 4.0 之后的历史安装包并通过 GitHub Releases 留档。脚本调用 7-Zip 解包提取版本号、比对 version.json，再自动推送新版本。在这个过程中也顺手记录下客户端的真实演进节点，例如 v4.0.3.19 前后脱离测试版转正，以及 2025-10-21 官方下载地址加入版本号标识的改动。"
        }
      ]
    }
  ],

  projects: [
    {
      name: "Codex Context Lens",
      repo: "Cloudkkk/codex-context-lens",
      url: "https://github.com/Cloudkkk/codex-context-lens",
      group: "AI 工具",
      description: "macOS Codex / ChatGPT 桌面端本地上下文占用悬停插件。纯 Python 标准库读取本机会话日志，经 Loopback CDP 注入 Shadow DOM 面板，支持压缩重建、历史轮次回放与整轮 TPS 统计。",
      stack: ["Python", "JavaScript", "CDP", "Shadow DOM", "macOS"],
      postSlug: "codex-context-lens-local-architecture"
    },
    {
      name: "专注工坊（shuerte）",
      repo: "Cloudkkk/shuerte",
      url: "https://github.com/Cloudkkk/shuerte",
      group: "创意与游戏",
      description: "纯本地、零模型 API 的舒尔特方格与不规则多边形挑战视频编辑器。支持 12—48 块多边形排布、5 种答案回放样式、NumPy 环境音合成与 FFmpeg 1080p MP4 导出。",
      stack: ["Python", "Pillow", "NumPy", "FFmpeg", "HTML/JS"],
      postSlug: "shuerte-offline-video-studio"
    },
    {
      name: "Estate Rise（quick-game）",
      repo: "Cloudkkk/quick-game",
      url: "https://github.com/Cloudkkk/quick-game",
      group: "创意与游戏",
      description: "Godot 4.5.1 房地产低买高卖小游戏。包含 6 种 Python 原创合成音效、30 秒 128 BPM 原创配乐 Little Property Parade、内置 CJK 字体实时中英切换与单线程 Web 导出。",
      stack: ["Godot 4.5", "GDScript", "Python Audio", "WebAssembly"],
      postSlug: "estate-rise-godot-web-game"
    },
    {
      name: "Cursor Hijack",
      repo: "Cloudkkk/cursor-hijack",
      url: "https://github.com/Cloudkkk/cursor-hijack",
      group: "协议与逆向",
      description: "基于 cursor-tap 增强的 Cursor IDE gRPC MITM 流量分析工具。解密 TLS、反序列化 protobuf，实时呈现 BidiService 与 AgentService 对话日志，提供一键启动与配置自动还原脚本。",
      stack: ["Go", "Protobuf", "gRPC", "React Web UI", "Shell"],
      postSlug: "cursor-and-qoder-mitm-notes"
    },
    {
      name: "Qoder Reverse",
      repo: "Cloudkkk/qoder-reverse",
      url: "https://github.com/Cloudkkk/qoder-reverse",
      group: "协议与逆向",
      description: "对通义灵码 / Qoder IDE (v1.1.1, Electron 37.7.0) 的逆向架构报告与 REST/SSE 流量代理工具，涵盖目录剖析、Canvas SDK、认证体系与 MITM 拦截方案。",
      stack: ["Electron Analysis", "HTTP/SSE Proxy", "Markdown Docs"],
      postSlug: "cursor-and-qoder-mitm-notes"
    },
    {
      name: "Easy Quant（协作贡献）",
      repo: "ChiruMori/easy_quant",
      url: "https://github.com/ChiruMori/easy_quant",
      group: "工程实践",
      description: "日频股票研究与投资决策辅助平台。近期负责通达信全量与盘后增量日线导入、线程级 MariaDB 会话修复、实盘建议原子落账以及 Tremor 风格量化研究工作台 UI 优化。",
      stack: ["Python", "React", "TypeScript", "MariaDB", "Playwright"],
      postSlug: "easy-quant-engineering-discipline"
    },
    {
      name: "峡谷钢琴家（one-click-shout）",
      repo: "Cloudkkk/one-click-shout",
      url: "https://github.com/Cloudkkk/one-click-shout",
      group: "工程实践",
      description: "基于 Rust + Tauri + React + Vite 构建的超轻内存跨平台游戏一键喊话桌面工具。",
      stack: ["Rust", "Tauri", "React", "Vite", "TypeScript"],
      postSlug: "lightweight-desktop-and-cli-tools"
    },
    {
      name: "git-cz-pro",
      repo: "Cloudkkk/git-cz-pro",
      url: "https://github.com/Cloudkkk/git-cz-pro",
      group: "工程实践",
      description: "轻量级 Commitizen 交互式提交工具，支持 emoji 模板定制、changelog.config.js 配置与非交互 CLI 参数。",
      stack: ["Node.js", "CLI", "Git"],
      postSlug: "lightweight-desktop-and-cli-tools"
    },
    {
      name: "WeChat Win Archive",
      repo: "Cloudkkk/wechat-win-archive",
      url: "https://github.com/Cloudkkk/wechat-win-archive",
      group: "工程实践",
      description: "基于 Python 与 7-Zip 自动识别并归档 Windows 版微信 4.0+ 历史版本安装包的采集与发布脚本。",
      stack: ["Python", "7-Zip", "GitHub Releases"],
      postSlug: "lightweight-desktop-and-cli-tools"
    },
    {
      name: "Practice-Toys",
      repo: "Cloudkkk/Practice-Toys",
      url: "https://github.com/Cloudkkk/Practice-Toys",
      group: "工程实践",
      description: "早期前端技术实验场，包含 html2canvas、useReducer、反向代理、CSS Modules 与 IntersectionObserver 打点监控器等独立 Demo。",
      stack: ["React", "JavaScript", "CSS Modules"],
      postSlug: null
    }
  ],

  recentCommits: [
    {
      date: "2026-10-19",
      repo: "ChiruMori/easy_quant",
      message: "fix(ui): 将展开收起移入侧栏并添加悬停提示",
      url: "https://github.com/ChiruMori/easy_quant/commit/e637e76d7c22ce2a526ca8956658e59d6ed7c38c"
    },
    {
      date: "2026-10-19",
      repo: "Cloudkkk/codex-context-lens",
      message: "Update README.md",
      url: "https://github.com/Cloudkkk/codex-context-lens/commit/2511a296fdcd1aa5b1ac12685e248b8fb3f97812"
    },
    {
      date: "2026-10-15",
      repo: "ChiruMori/easy_quant",
      message: "feat(ui): 采用 Tremor 风格优化量化研究工作台",
      url: "https://github.com/ChiruMori/easy_quant/commit/64db315177802ba377b2ddae090341b7979cb47e"
    },
    {
      date: "2026-10-09",
      repo: "Cloudkkk/codex-context-lens",
      message: "Add setup initialization with graceful restart and macOS installer",
      url: "https://github.com/Cloudkkk/codex-context-lens/commit/dd7a818292fe9ab2eed714876af67f4706537df2"
    },
    {
      date: "2026-10-02",
      repo: "Cloudkkk/quick-game",
      message: "Add seamless background music and simplify property visuals",
      url: "https://github.com/Cloudkkk/quick-game/commit/2c34abd4ba194933b7800cc764efa11288310fe5"
    },
    {
      date: "2026-10-02",
      repo: "ChiruMori/easy_quant",
      message: "feat(data): 接入通达信全量 A 股历史日线导入",
      url: "https://github.com/ChiruMori/easy_quant/commit/e9f98dc00833545d1387b1a7e84d5b823a6ae853"
    },
    {
      date: "2026-06-05",
      repo: "Cloudkkk/cursor-hijack",
      message: "feat: 优化一键启动脚本",
      url: "https://github.com/Cloudkkk/cursor-hijack/commit/e5e3d5628e749a62df4efd9af84b1a2fc2277ad4"
    },
    {
      date: "2026-05-28",
      repo: "Cloudkkk/qoder-reverse",
      message: "feat: 日志加开关与解析优化",
      url: "https://github.com/Cloudkkk/qoder-reverse/commit/ab10f7b29371704af019fcb25eac473535070ffb"
    }
  ]
};
