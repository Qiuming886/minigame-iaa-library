(function () {
  const DATA = window.APP_DATA;
  const STORAGE_FAVS = "iaa_minigame_favs_v1";
  const STORAGE_THEME = "iaa_minigame_theme_v1";

  const state = {
    activeTab: "catalog", // catalog | top10 | gallery | research
    quickFilter: "all",   // all | top10 | favs
    difficulty: "all",    // all | 1 | 2 | 3
    sourceType: "all",
    category: "all",
    search: "",
    sortBy: "id-asc",     // id-asc | rating-desc | ecpm-desc | diff-asc
    viewMode: "grid",     // grid | list
    favorites: new Set(JSON.parse(localStorage.getItem(STORAGE_FAVS) || "[]")),
    theme: localStorage.getItem(STORAGE_THEME) || "dark",
    modalId: null
  };

  // Apply initial theme
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    const icon = document.getElementById("themeIcon");
    if (icon) icon.textContent = state.theme === "dark" ? "☀" : "☾";
  }

  function saveFavs() {
    localStorage.setItem(STORAGE_FAVS, JSON.stringify([...state.favorites]));
    updateTopFavCount();
  }

  function updateTopFavCount() {
    const el = document.getElementById("topFavCount");
    const btn = document.getElementById("topFavBtn");
    if (el) el.textContent = state.favorites.size;
    if (btn) btn.classList.toggle("active", state.quickFilter === "favs" && state.activeTab === "catalog");
  }

  function toggleFavorite(id, e) {
    if (e) e.stopPropagation();
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
    } else {
      state.favorites.add(id);
    }
    saveFavs();
    render();
    if (state.modalId === id) {
      updateModalFavBtn(id);
    }
  }

  function getCategoryName(catId) {
    const c = DATA.categories.find((x) => x.id === catId);
    return c ? c.name : catId;
  }

  function renderStars(rating) {
    const full = Math.round(rating);
    return "★".repeat(full) + "☆".repeat(Math.max(0, 5 - full));
  }

  function difficultyLabel(d) {
    if (d === 1) return "★ 极简";
    if (d === 2) return "★★ 适中";
    return "★★★ 进阶";
  }

  function parseMaxEcpm(str) {
    const m = str.match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : 0;
  }

  function getFilteredProposals() {
    let list = DATA.proposals.slice();

    if (state.quickFilter === "top10") {
      list = list.filter((p) => p.rank !== null);
    } else if (state.quickFilter === "favs") {
      list = list.filter((p) => state.favorites.has(p.id));
    }

    if (state.difficulty !== "all") {
      list = list.filter((p) => String(p.difficulty) === String(state.difficulty));
    }

    if (state.sourceType !== "all") {
      list = list.filter((p) => p.sourceType === state.sourceType);
    }

    if (state.category !== "all") {
      list = list.filter((p) => p.category === state.category);
    }

    const q = state.search.trim().toLowerCase();
    if (q) {
      list = list.filter((p) => {
        const hay = [
          p.id,
          "#" + p.id,
          p.title,
          p.subtitle,
          p.shortPitch,
          p.benchmark,
          p.artStyle,
          p.sourceType,
          getCategoryName(p.category)
        ].join(" ").toLowerCase();
        return hay.includes(q);
      });
    }

    if (state.sortBy === "id-asc") {
      list.sort((a, b) => a.id.localeCompare(b.id));
    } else if (state.sortBy === "rating-desc") {
      list.sort((a, b) => b.rating - a.rating || (a.rank || 99) - (b.rank || 99));
    } else if (state.sortBy === "ecpm-desc") {
      list.sort((a, b) => parseMaxEcpm(b.ecpm) - parseMaxEcpm(a.ecpm));
    } else if (state.sortBy === "diff-asc") {
      list.sort((a, b) => a.difficulty - b.difficulty || b.rating - a.rating);
    }

    return list;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderGameCard(p) {
    const isFav = state.favorites.has(p.id);
    const catName = getCategoryName(p.category);
    return `
      <article class="game-card" data-open-id="${p.id}">
        <div class="card-media">
          <div class="card-badges-left">
            <span class="id-badge">#${p.id}</span>
            ${p.rank ? `<span class="top-badge">TOP ${p.rank}</span>` : ""}
          </div>
          <button class="fav-btn ${isFav ? "active" : ""}" data-fav-id="${p.id}" title="${isFav ? "取消收藏" : "收藏立项"}">
            ${isFav ? "★" : "☆"}
          </button>
          <div class="card-phone-frame">
            <img src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy" />
          </div>
          <span class="iaa-pill-corner">IAA ${escapeHtml(p.iaaGrade)}</span>
        </div>
        <div class="card-body">
          <div class="card-header-row">
            <h3 class="card-title">${escapeHtml(p.title)}</h3>
            <span class="stars" title="综合评分 ${p.rating}">${renderStars(p.rating)}</span>
          </div>
          <p class="card-pitch">${escapeHtml(p.shortPitch)}</p>
          <div class="card-tags">
            <span class="tag">${escapeHtml(catName)}</span>
            <span class="tag emerald">${escapeHtml(p.sourceType)}</span>
          </div>
          <div class="card-footer">
            <span class="dev-days">${escapeHtml(p.devDays)} · eCPM ${escapeHtml(p.ecpm)}</span>
            <span class="detail-link">详情 →</span>
          </div>
        </div>
      </article>
    `;
  }

  function renderCatalogView() {
    const filtered = getFilteredProposals();
    const totalCount = DATA.proposals.length;
    const top10Count = DATA.proposals.filter((p) => p.rank !== null).length;

    const categoryButtons = DATA.categories
      .map((cat) => {
        const cnt = DATA.proposals.filter((p) => p.category === cat.id).length;
        return `
          <button class="cat-item ${state.category === cat.id ? "active" : ""}" data-cat="${cat.id}">
            <span class="cat-name"><span class="cat-idx">${cat.index}</span>${escapeHtml(cat.name)}</span>
            <span class="count-pill">${cnt}</span>
          </button>
        `;
      })
      .join("");

    const sourceChips = ["all", ...DATA.sourceTypes]
      .map((src) => {
        const label = src === "all" ? "全部" : src;
        return `<button class="filter-chip ${state.sourceType === src ? "active" : ""}" data-src="${escapeHtml(src)}">${escapeHtml(label)}</button>`;
      })
      .join("");

    const diffOptions = [
      { val: "all", label: "全部" },
      { val: "1", label: "★ 极简" },
      { val: "2", label: "★★ 适中" },
      { val: "3", label: "★★★ 进阶" }
    ];
    const diffChips = diffOptions
      .map((d) => `<button class="filter-chip ${String(state.difficulty) === d.val ? "active" : ""}" data-diff="${d.val}">${d.label}</button>`)
      .join("");

    const statsHtml = DATA.meta.stats
      .map(
        (s) => `
        <div class="stat-box ${s.highlight ? "highlight" : ""}">
          <div class="stat-val">${escapeHtml(s.value)}</div>
          <div class="stat-lbl">${escapeHtml(s.label)}</div>
        </div>
      `
      )
      .join("");

    const cardsHtml =
      filtered.length > 0
        ? filtered.map(renderGameCard).join("")
        : `<div class="empty-state">
            <div>当前筛选条件下暂无匹配的立项方案</div>
            <button id="resetFiltersBtn">重置全部筛选</button>
          </div>`;

    return `
      <div class="catalog-layout">
        <aside class="sidebar">
          <div class="filter-section">
            <div class="filter-label">快速筛选</div>
            <div class="quick-list">
              <button class="quick-item ${state.quickFilter === "all" ? "active" : ""}" data-quick="all">
                <span>全部方案</span>
                <span class="count-pill">${totalCount}</span>
              </button>
              <button class="quick-item ${state.quickFilter === "top10" ? "active" : ""}" data-quick="top10">
                <span>Top 10 立项推荐</span>
                <span class="count-pill">${top10Count}</span>
              </button>
              <button class="quick-item ${state.quickFilter === "favs" ? "active" : ""}" data-quick="favs">
                <span>我的立项收藏</span>
                <span class="count-pill">${state.favorites.size}</span>
              </button>
            </div>
          </div>

          <div class="filter-section">
            <div class="filter-label">开发难度</div>
            <div class="chip-group">${diffChips}</div>
          </div>

          <div class="filter-section">
            <div class="filter-label">立项来源</div>
            <div class="chip-group">${sourceChips}</div>
          </div>

          <div class="filter-section">
            <div class="filter-label">${DATA.categories.length} 大变现品类</div>
            <div class="cat-list">
              <button class="cat-item ${state.category === "all" ? "active" : ""}" data-cat="all">
                <span class="cat-name">全部 ${DATA.categories.length} 大品类</span>
                <span class="count-pill">${totalCount}</span>
              </button>
              ${categoryButtons}
            </div>
          </div>
        </aside>

        <section class="main-col">
          <div class="hero-card">
            <div class="hero-info">
              <h1 class="hero-title">${escapeHtml(DATA.meta.heroTitle)}</h1>
              <p class="hero-sub">${escapeHtml(DATA.meta.heroSubtitle)}</p>
            </div>
            <div class="hero-stats">${statsHtml}</div>
          </div>

          <div class="toolbar">
            <div class="result-count">共 <strong>${filtered.length}</strong> 款自研立项方案</div>
            <div class="toolbar-controls">
              <select class="sort-select" id="sortSelect">
                <option value="id-asc" ${state.sortBy === "id-asc" ? "selected" : ""}>编号 001 → 024</option>
                <option value="rating-desc" ${state.sortBy === "rating-desc" ? "selected" : ""}>综合推荐优先</option>
                <option value="ecpm-desc" ${state.sortBy === "ecpm-desc" ? "selected" : ""}>预估 eCPM 最高</option>
                <option value="diff-asc" ${state.sortBy === "diff-asc" ? "selected" : ""}>开发周期最短</option>
              </select>
              <div class="view-toggle">
                <button class="view-btn ${state.viewMode === "grid" ? "active" : ""}" data-view="grid" title="网格视图">⊞</button>
                <button class="view-btn ${state.viewMode === "list" ? "active" : ""}" data-view="list" title="列表视图">☰</button>
              </div>
            </div>
          </div>

          <div class="cards-grid ${state.viewMode === "list" ? "list-view" : ""}">
            ${cardsHtml}
          </div>
        </section>
      </div>
    `;
  }

  function renderTop10View() {
    const top10 = DATA.proposals
      .filter((p) => p.rank !== null)
      .sort((a, b) => a.rank - b.rank);

    const guidesHtml = DATA.decisionGuides
      .map(
        (g) => `
        <div class="decision-card">
          <span class="decision-badge ${g.color}">${escapeHtml(g.badge)}</span>
          <div class="decision-picks">
            ${g.picks.map((pk) => `<span class="pick-pill">${escapeHtml(pk)}</span>`).join("")}
          </div>
          <p class="decision-reason">${escapeHtml(g.reason)}</p>
        </div>
      `
      )
      .join("");

    const rowsHtml = top10
      .map(
        (p) => `
        <tr class="clickable" data-open-id="${p.id}">
          <td><span class="top-badge">TOP ${p.rank}</span></td>
          <td>
            <strong style="color:var(--text-primary)">${escapeHtml(p.title)}</strong>
            <div style="font-size:11.5px;color:var(--text-muted)">${escapeHtml(p.subtitle)}</div>
          </td>
          <td><span class="tag">${escapeHtml(getCategoryName(p.category))}</span></td>
          <td>${difficultyLabel(p.difficulty)}<div style="font-size:11px;color:var(--text-muted)">${escapeHtml(p.devDays)}</div></td>
          <td><span class="tag emerald">${escapeHtml(p.iaaGrade)}</span></td>
          <td style="color:var(--accent-bright);font-weight:700">${escapeHtml(p.ecpm)}</td>
          <td>${escapeHtml(p.adDepth)}</td>
          <td><span class="detail-link">查看策划 →</span></td>
        </tr>
      `
      )
      .join("");

    return `
      <div class="section-header">
        <h2>Top 10 高 ROI 自研立项决策矩阵</h2>
        <p>结合 2025–2026 海外 Steam 治愈增量爆款与国内微信 IAA 变现常青树，按“个人/2人可落地 + 变现深度 + 自然流吸量”综合排序</p>
      </div>

      <div class="decision-grid">${guidesHtml}</div>

      <div class="panel-card">
        <div class="panel-title">Top 10 横向决策对比表（点击任意行查看完整立项书）</div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>排名</th>
                <th>立项方案</th>
                <th>所属品类</th>
                <th>开发成本</th>
                <th>IAA 评级</th>
                <th>预估 eCPM</th>
                <th>人均日看激励</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>

      <div class="cards-grid">
        ${top10.map(renderGameCard).join("")}
      </div>
    `;
  }

  function renderGalleryView() {
    const recipesHtml = DATA.artRecipes
      .map(
        (r) => `
        <div class="recipe-card">
          <h4>${escapeHtml(r.title)}</h4>
          <div class="recipe-meta">${escapeHtml(r.cost)} · ${escapeHtml(r.fit)}</div>
          <p class="recipe-desc">${escapeHtml(r.desc)}</p>
        </div>
      `
      )
      .join("");

    const galleryHtml = DATA.proposals
      .map(
        (p) => `
        <div class="gallery-item" data-open-id="${p.id}">
          <div class="gallery-thumb">
            <img src="${p.image}" alt="${escapeHtml(p.title)}" loading="lazy" />
          </div>
          <div class="gallery-caption">
            <div class="g-title">#${p.id} ${escapeHtml(p.title)}</div>
            <div class="g-sub">${escapeHtml(p.subtitle)}</div>
          </div>
        </div>
      `
      )
      .join("");

    return `
      <div class="section-header">
        <h2>精选视觉壁纸墙 & 个人低成本美术配方</h2>
        <p>跳出暗黑剪影同质化！全库 24 款非暗黑清新治愈/波普/果冻竖屏实机概念预览，附单人极低成本统一画风的 4 套视觉公式</p>
      </div>

      <div class="recipe-grid">${recipesHtml}</div>

      <div class="gallery-grid">${galleryHtml}</div>
    `;
  }

  function renderResearchView() {
    const mr = DATA.marketResearch;

    const kpisHtml = mr.overview
      .map(
        (k) => `
        <div class="kpi-card">
          <div class="k-val">${escapeHtml(k.value)}</div>
          <div class="k-lbl">${escapeHtml(k.label)}</div>
          <div class="k-note">${escapeHtml(k.note)}</div>
        </div>
      `
      )
      .join("");

    const formulaHtml = mr.monetizationFormula
      .map(
        (f) => `
        <div class="formula-card">
          <div class="formula-stage">${escapeHtml(f.stage)}</div>
          <span class="formula-metric">${escapeHtml(f.metric)}</span>
          <p class="formula-text">${escapeHtml(f.tactics)}</p>
        </div>
      `
      )
      .join("");

    const benchRows = mr.genreBenchmarks
      .map(
        (b) => `
        <tr>
          <td><strong style="color:var(--text-primary)">${escapeHtml(b.genre)}</strong></td>
          <td style="color:var(--accent-bright);font-weight:700">${escapeHtml(b.ecpm)}</td>
          <td>${escapeHtml(b.adViews)}</td>
          <td>${escapeHtml(b.d1Retention)}</td>
          <td>${escapeHtml(b.devDifficulty)}</td>
          <td>${escapeHtml(b.comment)}</td>
        </tr>
      `
      )
      .join("");

    return `
      <div class="section-header">
        <h2>2025–2026 单机小游戏 IAA 变现与市场调研</h2>
        <p>聚焦微信、抖音与小红书三端小游戏广告变现（IAA）的核心数据基准、激励视频点位设计与个人开发者冷启动方法论</p>
      </div>

      <div class="kpi-grid">${kpisHtml}</div>

      <div class="panel-card">
        <div class="panel-title">IAA 爆款变现四段式黄金公式</div>
        <div class="formula-grid">${formulaHtml}</div>
      </div>

      <div class="panel-card">
        <div class="panel-title">五大核心品类 IAA 商业化基准对比</div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>赛道品类</th>
                <th>预估 eCPM</th>
                <th>人均日看激励</th>
                <th>次日留存基准</th>
                <th>单人开发难度</th>
                <th>2026 机会点评</th>
              </tr>
            </thead>
            <tbody>${benchRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function updateModalFavBtn(id) {
    const btn = document.getElementById("modalFavBtn");
    if (!btn) return;
    const isFav = state.favorites.has(id);
    btn.classList.toggle("active", isFav);
    btn.textContent = isFav ? "★ 已收藏立项" : "☆ 收藏立项";
  }

  function openModal(id) {
    const p = DATA.proposals.find((x) => x.id === id);
    if (!p) return;
    state.modalId = id;

    const headerLeft = document.getElementById("modalHeaderLeft");
    headerLeft.innerHTML = `
      <span class="id-badge">#${p.id}</span>
      ${p.rank ? `<span class="top-badge">TOP ${p.rank}</span>` : ""}
      <span class="modal-title">${escapeHtml(p.title)}</span>
      <span class="tag emerald">${escapeHtml(p.sourceType)}</span>
    `;

    updateModalFavBtn(id);

    const body = document.getElementById("modalBody");
    body.innerHTML = `
      <div class="modal-visual-col">
        <div class="modal-phone">
          <img src="${p.image}" alt="${escapeHtml(p.title)}" />
        </div>
        <div class="modal-metrics-box">
          <div>
            <div class="m-metric-lbl">IAA 变现评级</div>
            <div class="m-metric-val green">${escapeHtml(p.iaaGrade)}</div>
          </div>
          <div>
            <div class="m-metric-lbl">预估 eCPM</div>
            <div class="m-metric-val green">${escapeHtml(p.ecpm)}</div>
          </div>
          <div>
            <div class="m-metric-lbl">人均日看激励</div>
            <div class="m-metric-val">${escapeHtml(p.adDepth)}</div>
          </div>
          <div>
            <div class="m-metric-lbl">自研开发周期</div>
            <div class="m-metric-val">${escapeHtml(p.devDays)}</div>
          </div>
        </div>
      </div>

      <div class="modal-detail-col">
        <div class="detail-block">
          <h4>🎯 标杆竞品与已验证数据</h4>
          <p>${escapeHtml(p.benchmark)}</p>
        </div>

        <div class="detail-block">
          <h4>🎨 画风定位与低成本美术方案</h4>
          <p>${escapeHtml(p.artStyle)}</p>
        </div>

        <div class="detail-block">
          <h4>🎮 核心玩法循环</h4>
          <ul class="detail-list">
            ${p.coreLoop.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
          </ul>
        </div>

        <div class="detail-block iaa-highlight">
          <h4>💰 IAA 激励视频黄金变现点位</h4>
          <ul class="detail-list">
            ${p.iaaHooks.map((hook) => `<li>${escapeHtml(hook)}</li>`).join("")}
          </ul>
        </div>

        <div class="detail-block">
          <h4>📱 短视频 / 小红书 3 秒吸量钩子</h4>
          <p>${escapeHtml(p.viralHook)}</p>
        </div>

        <div class="detail-block">
          <h4>🛡 过审合规与个人落地建议</h4>
          <p>${escapeHtml(p.complianceNotes)}</p>
        </div>
      </div>
    `;

    const modal = document.getElementById("detailModal");
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    state.modalId = null;
    const modal = document.getElementById("detailModal");
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function bindDynamicEvents() {
    const root = document.getElementById("appRoot");

    root.querySelectorAll("[data-quick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quickFilter = btn.dataset.quick;
        render();
      });
    });

    root.querySelectorAll("[data-diff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.difficulty = btn.dataset.diff;
        render();
      });
    });

    root.querySelectorAll("[data-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sourceType = btn.dataset.src;
        render();
      });
    });

    root.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.cat;
        render();
      });
    });

    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) {
      sortSelect.addEventListener("change", (e) => {
        state.sortBy = e.target.value;
        render();
      });
    }

    root.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.view;
        render();
      });
    });

    const resetBtn = document.getElementById("resetFiltersBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.quickFilter = "all";
        state.difficulty = "all";
        state.sourceType = "all";
        state.category = "all";
        state.search = "";
        const searchInput = document.getElementById("searchInput");
        if (searchInput) searchInput.value = "";
        render();
      });
    }

    root.querySelectorAll("[data-fav-id]").forEach((btn) => {
      btn.addEventListener("click", (e) => toggleFavorite(btn.dataset.favId, e));
    });

    root.querySelectorAll("[data-open-id]").forEach((el) => {
      el.addEventListener("click", () => openModal(el.dataset.openId));
    });
  }

  function render() {
    const root = document.getElementById("appRoot");
    if (!root) return;

    document.querySelectorAll("#navTabs .nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    });
    updateTopFavCount();

    if (state.activeTab === "catalog") {
      root.innerHTML = renderCatalogView();
    } else if (state.activeTab === "top10") {
      root.innerHTML = renderTop10View();
    } else if (state.activeTab === "gallery") {
      root.innerHTML = renderGalleryView();
    } else if (state.activeTab === "research") {
      root.innerHTML = renderResearchView();
    }

    bindDynamicEvents();
  }

  // Global Static Event Bindings
  document.querySelectorAll("#navTabs .nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.dataset.tab;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  document.getElementById("brandHome").addEventListener("click", () => {
    state.activeTab = "catalog";
    state.quickFilter = "all";
    render();
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    if (state.activeTab !== "catalog") {
      state.activeTab = "catalog";
    }
    render();
  });

  document.getElementById("topFavBtn").addEventListener("click", () => {
    state.activeTab = "catalog";
    state.quickFilter = state.quickFilter === "favs" ? "all" : "favs";
    render();
  });

  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem(STORAGE_THEME, state.theme);
    applyTheme();
  });

  document.getElementById("modalCloseBtn").addEventListener("click", closeModal);
  document.getElementById("modalFavBtn").addEventListener("click", () => {
    if (state.modalId) toggleFavorite(state.modalId);
  });
  document.getElementById("detailModal").addEventListener("click", (e) => {
    if (e.target.id === "detailModal") closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.modalId) closeModal();
  });

  applyTheme();
  render();
})();
