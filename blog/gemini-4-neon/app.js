(function () {
  const data = window.BLOG_DATA;
  const root = document.getElementById("app-root");
  const hero = document.getElementById("tank-hero");
  const progressBar = document.getElementById("reading-progress");
  const themeToggle = document.getElementById("theme-toggle");
  const themeLabel = document.getElementById("theme-label");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));

  const state = {
    category: "全部",
    query: "",
    projectGroup: "全部"
  };

  let tocObserver = null;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initTheme() {
    const saved = localStorage.getItem("cloudkkk_theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial = saved || (prefersDark ? "dark" : "light");
    applyTheme(initial, false);
  }

  function applyTheme(theme, persist) {
    document.documentElement.setAttribute("data-theme", theme);
    if (persist) {
      localStorage.setItem("cloudkkk_theme", theme);
    }
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
    }
    if (themeLabel) {
      themeLabel.textContent = theme === "dark" ? "日间模式" : "深海模式";
    }
    window.dispatchEvent(new CustomEvent("cloudkkk-theme-change", { detail: { theme } }));
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(current === "dark" ? "light" : "dark", true);
    });
  }

  function parseRoute() {
    const raw = window.location.hash.replace(/^#/, "") || "/";
    if (raw.startsWith("/post/")) {
      return { name: "post", slug: decodeURIComponent(raw.slice(6)) };
    }
    if (raw === "/projects") {
      return { name: "projects" };
    }
    if (raw === "/about") {
      return { name: "about" };
    }
    return { name: "home" };
  }

  function updateNavActive(routeName) {
    const mapped = routeName === "post" ? "home" : routeName;
    for (const link of navLinks) {
      const isMatch = link.getAttribute("data-route") === mapped;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  }

  function getFilteredPosts() {
    const q = state.query.trim().toLowerCase();
    return data.posts.filter((post) => {
      const catMatch = state.category === "全部" || post.category === state.category;
      if (!catMatch) return false;
      if (!q) return true;
      const haystack = [
        post.title,
        post.subtitle,
        post.category,
        ...post.tags,
        ...post.repos.map((r) => r.label),
        ...post.blocks.map((b) => b.text || b.title || (b.items ? b.items.join(" ") : ""))
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }

  function renderPostCard(post, isLead) {
    const tagsHtml = post.tags.map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`).join("");
    return `
      <article class="${isLead ? "lead-post" : "post-item"}">
        ${isLead ? '<span class="lead-badge">精选长文</span>' : ""}
        <div class="post-meta">
          <time class="post-date" datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
          <span class="post-cat-tag">${escapeHtml(post.category)}</span>
          <span>${escapeHtml(post.readTime)}</span>
        </div>
        <a href="#/post/${encodeURIComponent(post.slug)}" class="post-title-link">
          <h2 class="post-title">${escapeHtml(post.title)}</h2>
        </a>
        <p class="post-excerpt">${escapeHtml(post.subtitle)}</p>
        <div class="post-footer">
          <div class="post-tags">${tagsHtml}</div>
          <a href="#/post/${encodeURIComponent(post.slug)}" class="post-read-link">阅读全文</a>
        </div>
      </article>
    `;
  }

  function renderHome() {
    if (hero) hero.classList.remove("is-compact");
    if (progressBar) progressBar.style.width = "0";

    const categoryItems = data.categories
      .map((cat) => {
        const count =
          cat === "全部"
            ? data.posts.length
            : data.posts.filter((p) => p.category === cat).length;
        const activeClass = state.category === cat ? "is-active" : "";
        return `
          <li>
            <button type="button" class="category-btn ${activeClass}" data-category="${escapeHtml(cat)}">
              <span>${escapeHtml(cat)}</span>
              <span class="category-count">${count}</span>
            </button>
          </li>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="blog-layout">
        <aside class="sidebar-rail" aria-label="文章检索与分类">
          <div>
            <h2 class="rail-block-title">站内搜索</h2>
            <div class="search-wrap">
              <input
                type="search"
                id="post-search"
                class="search-input"
                placeholder="搜索文章、工具或技术栈"
                value="${escapeHtml(state.query)}"
                aria-label="搜索文章、工具或技术栈"
              />
              <button
                type="button"
                id="search-clear"
                class="search-clear ${state.query ? "is-visible" : ""}"
                aria-label="清空搜索"
              >×</button>
            </div>
          </div>

          <div>
            <h2 class="rail-block-title">专栏分类</h2>
            <ul class="category-list">
              ${categoryItems}
            </ul>
          </div>

          <div class="rail-summary">
            <p>收录 ${data.posts.length} 篇深度笔记与 ${data.projects.length} 个公开项目，均对照 GitHub 仓库源码与文档整理。</p>
            <a href="#/projects">浏览全部开源项目</a>
          </div>
        </aside>

        <section class="article-stream" id="article-stream" aria-label="文章列表"></section>
      </div>
    `;

    updateHomeStream();

    const searchInput = document.getElementById("post-search");
    const clearBtn = document.getElementById("search-clear");

    if (searchInput) {
      searchInput.addEventListener("input", (event) => {
        state.query = event.target.value;
        if (clearBtn) {
          clearBtn.classList.toggle("is-visible", Boolean(state.query));
        }
        updateHomeStream();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.query = "";
        if (searchInput) {
          searchInput.value = "";
          searchInput.focus();
        }
        clearBtn.classList.remove("is-visible");
        updateHomeStream();
      });
    }

    root.querySelectorAll(".category-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.getAttribute("data-category") || "全部";
        root.querySelectorAll(".category-btn").forEach((el) => {
          el.classList.toggle("is-active", el.getAttribute("data-category") === state.category);
        });
        updateHomeStream();
      });
    });
  }

  function updateHomeStream() {
    const streamEl = document.getElementById("article-stream");
    if (!streamEl) return;
    const filtered = getFilteredPosts();
    let streamContent = "";
    if (filtered.length === 0) {
      streamContent = `
        <div class="empty-state">
          <h3>没有匹配到相关文章</h3>
          <p>尝试换一个关键词，或者重置当前的分类筛选条件。</p>
          <button type="button" class="primary-btn" id="reset-filter-btn">查看全部文章</button>
        </div>
      `;
    } else {
      const showLead = state.category === "全部" && !state.query.trim();
      streamContent = filtered
        .map((post, idx) => renderPostCard(post, showLead && idx === 0 && post.featured))
        .join("");
    }
    streamEl.innerHTML = `
      <div class="stream-header">
        <h2 class="stream-heading">${state.category === "全部" ? "最新文章" : escapeHtml(state.category)}</h2>
        <span class="stream-count">共 ${filtered.length} 篇</span>
      </div>
      ${streamContent}
    `;
    const resetBtn = document.getElementById("reset-filter-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.category = "全部";
        state.query = "";
        renderHome();
      });
    }
  }

  function renderArticleBlock(block) {
    switch (block.type) {
      case "heading":
        return `<h2 id="${escapeHtml(block.id)}">${escapeHtml(block.text)}</h2>`;
      case "paragraph":
        return `<p>${escapeHtml(block.text)}</p>`;
      case "list":
        return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
      case "callout":
        return `
          <aside class="callout-note">
            <strong>${escapeHtml(block.title)}</strong>
            <span>${escapeHtml(block.text)}</span>
          </aside>
        `;
      case "diagram":
        return `
          <figure class="diagram-frame">
            ${block.svg}
            <figcaption class="diagram-caption">${escapeHtml(block.caption)}</figcaption>
          </figure>
        `;
      case "table": {
        const headers = block.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
        const rows = block.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
          )
          .join("");
        return `
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr>${headers}</tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        `;
      }
      case "code":
        return `
          <div class="code-figure">
            <div class="code-figure-bar">
              <span>${escapeHtml(block.label || block.lang || "代码")}</span>
              <button type="button" class="copy-code-btn">复制代码</button>
            </div>
            <pre><code>${escapeHtml(block.code)}</code></pre>
          </div>
        `;
      default:
        return "";
    }
  }

  function renderPost(slug) {
    const postIndex = data.posts.findIndex((p) => p.slug === slug);
    if (postIndex === -1) {
      window.location.hash = "#/";
      return;
    }

    if (hero) hero.classList.add("is-compact");

    const post = data.posts[postIndex];
    const prevPost = postIndex > 0 ? data.posts[postIndex - 1] : null;
    const nextPost = postIndex < data.posts.length - 1 ? data.posts[postIndex + 1] : null;
    const headings = post.blocks.filter((b) => b.type === "heading");

    const tocHtml = headings
      .map(
        (h, idx) => `
        <li>
          <a href="#${escapeHtml(h.id)}" class="toc-link ${idx === 0 ? "is-active" : ""}" data-heading-id="${escapeHtml(h.id)}">
            ${escapeHtml(h.text)}
          </a>
        </li>
      `
      )
      .join("");

    const repoLinksHtml = post.repos
      .map(
        (repo) => `
        <a href="${escapeHtml(repo.url)}" target="_blank" rel="noopener noreferrer" class="source-repo-link">
          <span>源码仓库：${escapeHtml(repo.label)}</span>
        </a>
      `
      )
      .join("");

    const bodyHtml = post.blocks.map(renderArticleBlock).join("");

    const pagerHtml = `
      <nav class="article-pager" aria-label="相邻文章导航">
        ${
          prevPost
            ? `<a href="#/post/${encodeURIComponent(prevPost.slug)}" class="pager-link">
                 <span class="pager-dir">上一篇</span>
                 <span class="pager-title">${escapeHtml(prevPost.title)}</span>
               </a>`
            : "<div></div>"
        }
        ${
          nextPost
            ? `<a href="#/post/${encodeURIComponent(nextPost.slug)}" class="pager-link">
                 <span class="pager-dir">下一篇</span>
                 <span class="pager-title">${escapeHtml(nextPost.title)}</span>
               </a>`
            : "<div></div>"
        }
      </nav>
    `;

    root.innerHTML = `
      <div class="article-shell">
        <aside class="article-toc-rail" aria-label="文章目录">
          <a href="#/" class="back-link">返回文章列表</a>
          <h2 class="toc-title">本篇目录</h2>
          <ul class="toc-list">${tocHtml}</ul>
        </aside>

        <article class="article-container">
          <header class="article-header">
            <div class="post-meta">
              <time class="post-date" datetime="${escapeHtml(post.date)}">${escapeHtml(post.date)}</time>
              <span class="post-cat-tag">${escapeHtml(post.category)}</span>
              <span>${escapeHtml(post.readTime)}</span>
            </div>
            <h1 class="article-title">${escapeHtml(post.title)}</h1>
            <p class="article-subtitle">${escapeHtml(post.subtitle)}</p>
            <div class="article-source-bar">${repoLinksHtml}</div>
          </header>

          <div class="article-body">
            ${bodyHtml}
          </div>

          ${pagerHtml}
        </article>
      </div>
    `;

    // Smooth jump for TOC links without altering the hash route
    root.querySelectorAll(".toc-link").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const targetId = link.getAttribute("data-heading-id");
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // Copy code actions
    root.querySelectorAll(".copy-code-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const codeEl = btn.closest(".code-figure")?.querySelector("pre code");
        if (!codeEl) return;
        try {
          await navigator.clipboard.writeText(codeEl.textContent || "");
          btn.textContent = "已复制";
          window.setTimeout(() => {
            btn.textContent = "复制代码";
          }, 1800);
        } catch {
          btn.textContent = "复制失败";
        }
      });
    });

    setupTocObserver();
    updateReadingProgress();
  }

  function setupTocObserver() {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    const headingEls = Array.from(root.querySelectorAll(".article-body h2[id]"));
    if (!headingEls.length || !("IntersectionObserver" in window)) return;

    tocObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (!visible.length) return;
        const activeId = visible[0].target.id;
        root.querySelectorAll(".toc-link").forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("data-heading-id") === activeId);
        });
      },
      { rootMargin: "-15% 0px -65% 0px", threshold: 0.1 }
    );

    headingEls.forEach((el) => tocObserver.observe(el));
  }

  function renderProjects() {
    if (hero) hero.classList.add("is-compact");
    if (progressBar) progressBar.style.width = "0";

    const groups = ["全部", "AI 工具", "协议与逆向", "创意与游戏", "工程实践"];
    const visibleProjects =
      state.projectGroup === "全部"
        ? data.projects
        : data.projects.filter((p) => p.group === state.projectGroup);

    const chipsHtml = groups
      .map(
        (group) => `
        <button type="button" class="filter-chip ${state.projectGroup === group ? "is-active" : ""}" data-group="${escapeHtml(group)}">
          ${escapeHtml(group)}
        </button>
      `
      )
      .join("");

    const rowsHtml = visibleProjects
      .map((project) => {
        const stackHtml = project.stack
          .map((item) => `<span class="tag-pill">${escapeHtml(item)}</span>`)
          .join("");
        return `
          <article class="project-row">
            <div class="project-name-col">
              <h3>${escapeHtml(project.name)}</h3>
              <span class="project-repo-slug">${escapeHtml(project.repo)}</span>
              <span class="project-group-pill">${escapeHtml(project.group)}</span>
            </div>
            <div class="project-desc-col">
              <p>${escapeHtml(project.description)}</p>
              <div class="post-tags">${stackHtml}</div>
            </div>
            <div class="project-actions-col">
              <a href="${escapeHtml(project.url)}" target="_blank" rel="noopener noreferrer" class="project-link-btn">查看源码</a>
              ${
                project.postSlug
                  ? `<a href="#/post/${encodeURIComponent(project.postSlug)}" class="project-link-btn is-note">相关笔记</a>`
                  : ""
              }
            </div>
          </article>
        `;
      })
      .join("");

    root.innerHTML = `
      <section aria-label="开源项目清单">
        <div class="page-intro">
          <h1 class="page-heading">开源项目与近期协作</h1>
          <p class="page-lead">从桌面端观测插件、IDE 流量调试工具到 Godot 独立小游戏和离线视频工作坊，均附带真实 GitHub 仓库链接。</p>
        </div>
        <div class="project-filter-bar">${chipsHtml}</div>
        <div class="project-list">${rowsHtml}</div>
      </section>
    `;

    root.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.projectGroup = chip.getAttribute("data-group") || "全部";
        renderProjects();
      });
    });
  }

  function renderAbout() {
    if (hero) hero.classList.add("is-compact");
    if (progressBar) progressBar.style.width = "0";

    const stackHtml = data.profile.coreStack
      .map((item) => `<span class="stack-item">${escapeHtml(item)}</span>`)
      .join("");

    const timelineHtml = data.recentCommits
      .map(
        (commit) => `
        <li class="commit-item">
          <div class="commit-head">
            <a href="${escapeHtml(commit.url)}" target="_blank" rel="noopener noreferrer" class="commit-repo">${escapeHtml(commit.repo)}</a>
            <time datetime="${escapeHtml(commit.date)}">${escapeHtml(commit.date)}</time>
          </div>
          <p class="commit-msg">${escapeHtml(commit.message)}</p>
        </li>
      `
      )
      .join("");

    root.innerHTML = `
      <section class="about-grid" aria-label="关于 Cloudkkk">
        <div class="about-prose">
          <h1 class="page-heading">关于 Cloudkkk</h1>
          <p>常驻北京的前端工程师，喜欢音乐与水族造景。日常主力技术栈围绕 TypeScript、React、Node.js 与 Electron 展开，同时也经常按问题边界选用 Python、Go、Rust/Tauri 或 Godot 写出小而可靠的本地工具。</p>

          <h2>常用技术栈</h2>
          <div class="stack-list">${stackHtml}</div>

          <h2>反复出现的几个工程习惯</h2>
          <p>翻看最近的开源仓库，会发现自己格外偏好「纯本地、少依赖、可复现」的实现路线：Codex Context Lens 只用 Python 标准库读取本地会话日志；专注工坊不接大模型而用确定性种子渲染 MP4；Estate Rise 自己写脚本合成 WAV 音效并坚持首次交互后再解锁声音；在 Easy Quant 里同样坚持绝不使用模拟行情掩盖数据缺失。</p>

          <h2>关于本站内容来源</h2>
          <p>本博客页面依据 <a href="https://github.com/Cloudkkk" target="_blank" rel="noopener noreferrer">github.com/Cloudkkk</a> 的个人主页 README、公开仓库文档（如 architecture.md、ANALYSIS.md）以及近期公开提交记录整理而成，不虚构未公开的履历或统计指标。</p>
        </div>

        <aside class="timeline-panel" aria-label="近期公开提交记录">
          <h2>近期公开提交</h2>
          <ol class="commit-timeline">${timelineHtml}</ol>
        </aside>
      </section>
    `;
  }

  function updateReadingProgress() {
    if (!progressBar) return;
    const route = parseRoute();
    if (route.name !== "post") {
      progressBar.style.width = "0";
      return;
    }
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = maxScroll > 0 ? Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)) : 0;
    progressBar.style.width = `${ratio.toFixed(1)}%`;
  }

  function renderRoute() {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    const route = parseRoute();
    updateNavActive(route.name);

    if (route.name === "post") {
      renderPost(route.slug);
      const post = data.posts.find((p) => p.slug === route.slug);
      document.title = post ? `${post.title} — Cloudkkk` : "Cloudkkk 个人技术博客";
    } else if (route.name === "projects") {
      renderProjects();
      document.title = "开源项目 — Cloudkkk";
    } else if (route.name === "about") {
      renderAbout();
      document.title = "关于 — Cloudkkk";
    } else {
      renderHome();
      document.title = "Cloudkkk — 前端工程、工具观测与独立开发笔记";
    }

    window.scrollTo({ top: 0, behavior: "auto" });
  }

  window.addEventListener("hashchange", renderRoute);
  window.addEventListener("scroll", updateReadingProgress, { passive: true });

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "INPUT" || activeTag === "TEXTAREA") return;
      const searchEl = document.getElementById("post-search");
      if (searchEl) {
        event.preventDefault();
        searchEl.focus();
      }
    } else if (event.key === "Escape") {
      const route = parseRoute();
      if (route.name === "post") {
        window.location.hash = "#/";
      }
    }
  });

  initTheme();
  renderRoute();
})();
