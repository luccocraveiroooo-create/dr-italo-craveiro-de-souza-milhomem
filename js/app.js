(function () {
  "use strict";

  const STORAGE_KEYS = {
    products: "icsm_products_v1",
    movements: "icsm_movements_v1",
    settings: "icsm_settings_v1",
    cart: "icsm_cart_v1"
  };

  const CLINIC = window.ICSM_CLINIC_INFO;
  const CATEGORIES = window.ICSM_CATEGORIES;
  const GOALS = window.ICSM_GOALS || {};
  const INITIAL_PRODUCTS = window.ICSM_INITIAL_PRODUCTS;

  // ==================== ESTADO GLOBAL ====================
  const state = {
    products: [],
    movements: [],
    settings: {
      showPrices: false,
      showExactStock: false,
      pin: CLINIC.defaultPin
    },
    cart: [],
    isAdmin: false,
    activeCategory: "todos",
    activeGoal: null,
    searchQuery: "",
    onlyAvailable: false,
    adminTab: "inventory",
    adminSearch: "",
    adminStatusFilter: "all"
  };

  // ==================== PERSISTÊNCIA ====================
  function loadState() {
    try {
      const savedProducts = localStorage.getItem(STORAGE_KEYS.products);
      state.products = savedProducts ? JSON.parse(savedProducts) : structuredClone(INITIAL_PRODUCTS);

      const savedMovements = localStorage.getItem(STORAGE_KEYS.movements);
      state.movements = savedMovements ? JSON.parse(savedMovements) : [];

      const savedSettings = localStorage.getItem(STORAGE_KEYS.settings);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        // Migra senha antiga padrão (4106) automaticamente para a nova senha oficial
        if (!parsed.pin || parsed.pin === "4106") {
          parsed.pin = CLINIC.defaultPin;
          localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ ...state.settings, ...parsed }));
        }
        state.settings = { ...state.settings, ...parsed };
      }

      const savedCart = localStorage.getItem(STORAGE_KEYS.cart);
      state.cart = savedCart ? JSON.parse(savedCart) : [];
    } catch (err) {
      console.error("Erro ao carregar dados salvos:", err);
      state.products = structuredClone(INITIAL_PRODUCTS);
    }
  }

  function saveProducts() {
    localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(state.products));
  }

  function saveMovements() {
    localStorage.setItem(STORAGE_KEYS.movements, JSON.stringify(state.movements));
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
  }

  // ==================== HELPERS ====================
  function formatCurrency(val) {
    return Number(val || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function shouldShowPrice(product) {
    if (typeof product.showPrice === "boolean") {
      return product.showPrice;
    }
    return !!state.settings.showPrices;
  }

  function setShowPriceToggleUI(val) {
    const isYes = val === true || val === "true";
    document.getElementById("editShowPrice").value = isYes ? "true" : "false";
    document.getElementById("btnShowPriceYes").classList.toggle("active-yes", isYes);
    document.getElementById("btnShowPriceNo").classList.toggle("active-no", !isYes);
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return "—";
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getCategoryLabel(catId) {
    const found = CATEGORIES.find((c) => c.id === catId);
    return found ? found.label : "Protocolo";
  }

  function getStockStatus(product) {
    if (product.stock <= 0) {
      return { key: "out", label: "Sob encomenda", badgeClass: "badge-out" };
    }
    if (product.stock <= product.minStock) {
      return { key: "low", label: "Últimas doses", badgeClass: "badge-low" };
    }
    return { key: "ok", label: "Disponível", badgeClass: "badge-available" };
  }

  function getExpiryStatus(isoDate) {
    if (!isoDate) return { key: "none", label: "Sem data", days: 9999 };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(isoDate + "T00:00:00");
    const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { key: "expired", label: "Vencido", days: diffDays };
    if (diffDays <= 60) return { key: "soon", label: `Vence em ${diffDays}d`, days: diffDays };
    return { key: "valid", label: formatDateBR(isoDate), days: diffDays };
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(message) {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<span style="color: var(--gold-200);">✦</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3000);
  }

  function addMovement(product, type, qty, note) {
    state.movements.unshift({
      id: "mov_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toLocaleString("pt-BR"),
      productId: product.id,
      productName: `${product.name} (${product.concentration})`,
      type, // entrada | saida | ajuste
      qty,
      balanceAfter: product.stock,
      note: note || (type === "entrada" ? "Entrada rápida no painel" : "Saída rápida / Aplicação")
    });
    if (state.movements.length > 300) {
      state.movements = state.movements.slice(0, 300);
    }
    saveMovements();
  }

  // ==================== RENDER: CATÁLOGO PÚBLICO ====================
  function renderCategoryPills() {
    const wrap = document.getElementById("categoryPills");
    wrap.innerHTML = CATEGORIES.map((cat) => {
      const count =
        cat.id === "todos"
          ? state.products.filter((p) => p.visible !== false).length
          : state.products.filter((p) => p.visible !== false && p.category === cat.id).length;
      const active = state.activeCategory === cat.id ? "active" : "";
      return `<button class="cat-pill ${active}" data-cat="${cat.id}">${escapeHtml(cat.label)} (${count})</button>`;
    }).join("");
  }

  function renderGoalBanner() {
    const banner = document.getElementById("activeGoalBanner");
    document.querySelectorAll(".pillar-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.goal === state.activeGoal);
    });

    if (!state.activeGoal || !GOALS[state.activeGoal]) {
      banner.classList.add("hidden");
      banner.innerHTML = "";
      return;
    }

    const goal = GOALS[state.activeGoal];
    banner.classList.remove("hidden");
    banner.innerHTML = `
      <div>
        <strong>Filtro por Objetivo: ${escapeHtml(goal.label)}</strong>
        <span>${escapeHtml(goal.desc)}</span>
      </div>
      <button type="button" class="btn btn-outline btn-sm" id="clearGoalFilterBtn">Mostrar Todos (27)</button>
    `;

    document.getElementById("clearGoalFilterBtn").addEventListener("click", () => {
      state.activeGoal = null;
      renderGoalBanner();
      renderPublicCatalog();
    });
  }

  function renderPublicCatalog() {
    const grid = document.getElementById("productsGrid");
    const countText = document.getElementById("catalogCountText");
    const query = state.searchQuery.trim().toLowerCase();
    const goalObj = state.activeGoal ? GOALS[state.activeGoal] : null;

    const filtered = state.products.filter((p) => {
      if (p.visible === false) return false;
      if (goalObj && !goalObj.productIds.includes(p.id)) return false;
      if (state.activeCategory !== "todos" && p.category !== state.activeCategory) return false;
      if (state.onlyAvailable && p.stock <= 0) return false;
      if (query) {
        const haystack = [
          p.name,
          p.concentration,
          p.tagline,
          getCategoryLabel(p.category),
          ...(p.highlights || []),
          ...(p.benefits || []).map((b) => `${b.title} ${b.desc}`)
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    countText.textContent =
      filtered.length === 1
        ? "Exibindo 1 protocolo encontrado"
        : `Exibindo ${filtered.length} protocolos disponíveis no catálogo`;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 54px 20px; background: var(--bg-card); border: 1px solid var(--gold-border); border-radius: 20px;">
          <p style="font-size: 1.05rem; color: var(--gold-200); margin-bottom: 8px;">Nenhum protocolo encontrado para esse filtro.</p>
          <p style="font-size: 0.88rem; color: var(--text-secondary);">Tente buscar por outro termo ou selecione "Todos os Protocolos".</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const status = getStockStatus(p);
        const catLabel = getCategoryLabel(p.category);
        const chips = (p.highlights || []).slice(0, 3);
        const priceHtml = shouldShowPrice(p)
          ? `<span class="price-value">${formatCurrency(p.salePrice)}</span>`
          : `<span class="price-consult">Sob avaliação clínica</span>`;

        const stockHintHtml = state.settings.showExactStock
          ? `<span class="stock-hint">${p.stock} ${p.stock === 1 ? "dose" : "doses"} em estoque</span>`
          : `<span class="stock-hint">${p.sku}</span>`;

        return `
          <article class="product-card" data-id="${escapeHtml(p.id)}">
            <div class="product-media" data-action="detail" data-id="${escapeHtml(p.id)}">
              <div class="media-badges">
                <span class="badge badge-cat">${escapeHtml(catLabel)}</span>
                <span class="badge ${status.badgeClass}">● ${escapeHtml(status.label)}</span>
              </div>
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)} — ${escapeHtml(p.concentration)}" loading="lazy" />
            </div>

            <div class="product-body">
              <div class="product-sku-row">
                <span class="product-concentration">${escapeHtml(p.concentration)}</span>
              </div>
              <h3 class="product-name">${escapeHtml(p.name)}</h3>
              <p class="product-tagline">${escapeHtml(p.tagline)}</p>

              <div class="product-highlights">
                ${chips.map((c) => `<span class="highlight-chip">${escapeHtml(c)}</span>`).join("")}
              </div>

              <div class="product-footer">
                <div class="product-price-line">
                  ${priceHtml}
                  ${stockHintHtml}
                </div>
                <div class="product-actions">
                  <button class="btn btn-outline btn-sm" data-action="detail" data-id="${escapeHtml(p.id)}">
                    Ver Ficha
                  </button>
                  <button class="btn btn-gold btn-sm" data-action="add-cart" data-id="${escapeHtml(p.id)}">
                    + Incluir
                  </button>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ==================== MODAL: FICHA CLÍNICA ====================
  function openProductDetail(productId) {
    const p = state.products.find((item) => item.id === productId);
    if (!p) return;

    const status = getStockStatus(p);
    const modal = document.getElementById("productDetailModal");
    const content = document.getElementById("productDetailContent");

    const waText = encodeURIComponent(
      `Olá ${CLINIC.doctorName}! Tenho interesse no protocolo *${p.name} (${p.concentration})* do seu catálogo de suplementação injetável. Gostaria de mais informações e avaliação.`
    );

    const priceBlock = shouldShowPrice(p)
      ? `<div style="font-size: 1.35rem; font-weight: 800; color: var(--gold-200);">${formatCurrency(p.salePrice)} <span style="font-size: 0.78rem; font-weight: 500; color: var(--text-secondary);">/ aplicação</span></div>`
      : `<div style="font-size: 0.9rem; font-weight: 600; color: var(--gold-200);">Valor definido após avaliação clínica individualizada</div>`;

    content.innerHTML = `
      <div class="detail-poster">
        <img src="${escapeHtml(p.image)}" alt="Ficha oficial ${escapeHtml(p.name)}" id="detailPosterImg" style="cursor: zoom-in;" title="Clique para ampliar em tela cheia" />
        <span style="font-size: 0.76rem; color: var(--text-muted); margin-top: 10px;">🔍 Clique na arte oficial para ampliar</span>
      </div>
      <div class="detail-info">
        <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
          <span class="badge badge-cat">${escapeHtml(getCategoryLabel(p.category))}</span>
          <span class="badge ${status.badgeClass}">● ${escapeHtml(status.label)}</span>
          ${state.settings.showExactStock ? `<span class="badge badge-cat">${p.stock} doses</span>` : ""}
        </div>

        <div>
          <span class="product-concentration">${escapeHtml(p.concentration)} • ${escapeHtml(p.sku)}</span>
          <h3 style="font-family: var(--font-display); font-size: 1.65rem; margin-top: 4px; line-height: 1.2;">${escapeHtml(p.name)}</h3>
          <p style="color: var(--text-secondary); font-size: 0.92rem; margin-top: 6px;">${escapeHtml(p.tagline)}</p>
        </div>

        ${priceBlock}

        <div>
          <span class="section-tag" style="margin-bottom: 10px;">Principais Benefícios Clínicos</span>
          <div class="benefits-list">
            ${(p.benefits || [])
              .map(
                (b, idx) => `
              <div class="benefit-row">
                <div class="benefit-dot">${idx + 1}</div>
                <div>
                  <strong>${escapeHtml(b.title)}</strong>
                  <span>${escapeHtml(b.desc)}</span>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>

        <div class="clinical-note">
          <strong>Acompanhamento Profissional:</strong> Protocolo conduzido pelo ${escapeHtml(CLINIC.doctorName)} (${escapeHtml(CLINIC.crf)} | ${escapeHtml(CLINIC.rqe)}).
        </div>

        <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px;">
          <button class="btn btn-gold" id="detailAddCartBtn" style="flex: 1;">+ Adicionar à Minha Lista</button>
          <a href="https://wa.me/${CLINIC.whatsappNumber}?text=${waText}" target="_blank" rel="noopener" class="btn btn-whatsapp" style="flex: 1;">
            Consultar no WhatsApp
          </a>
        </div>
      </div>
    `;

    modal.classList.remove("hidden");

    document.getElementById("detailPosterImg").addEventListener("click", () => openLightbox(p.image));
    document.getElementById("detailAddCartBtn").addEventListener("click", () => {
      addToCart(p.id);
      modal.classList.add("hidden");
    });
  }

  function openLightbox(src) {
    const lb = document.getElementById("lightboxModal");
    document.getElementById("lightboxImage").src = src;
    lb.classList.remove("hidden");
  }

  // ==================== CARRINHO / LISTA DE PROTOCOLOS ====================
  function addToCart(productId) {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;

    const existing = state.cart.find((item) => item.id === productId);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ id: productId, qty: 1 });
    }
    saveCart();
    renderCart();
    showToast(`${prod.name} adicionado à sua lista!`);
  }

  function updateCartQty(productId, delta) {
    const idx = state.cart.findIndex((i) => i.id === productId);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }
    saveCart();
    renderCart();
  }

  function renderCart() {
    const badge = document.getElementById("cartCountBadge");
    const list = document.getElementById("cartItemsList");
    const summary = document.getElementById("cartSummaryRow");

    const totalQty = state.cart.reduce((acc, item) => acc + item.qty, 0);
    badge.textContent = String(totalQty);
    badge.classList.toggle("hidden", totalQty === 0);

    if (state.cart.length === 0) {
      list.innerHTML = `
        <div style="text-align: center; padding: 48px 16px; color: var(--text-secondary);">
          <div style="font-size: 2rem; margin-bottom: 10px;">💉</div>
          <p style="font-weight: 600; color: var(--text-primary); margin-bottom: 6px;">Sua lista está vazia</p>
          <p style="font-size: 0.84rem;">Inclua os protocolos de seu interesse para enviar tudo organizado no WhatsApp do Dr. Ítalo.</p>
        </div>
      `;
      summary.innerHTML = `<span>Total de itens</span><span style="color: var(--gold-200);">0</span>`;
      return;
    }

    let totalValue = 0;
    let hasVisiblePrices = false;
    list.innerHTML = state.cart
      .map((item) => {
        const p = state.products.find((prod) => prod.id === item.id);
        if (!p) return "";
        const showVal = shouldShowPrice(p);
        if (showVal) {
          hasVisiblePrices = true;
          totalValue += (p.salePrice || 0) * item.qty;
        }
        return `
          <div class="cart-item">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
            <div class="cart-item-info">
              <div class="cart-item-title">${escapeHtml(p.name)}</div>
              <div class="cart-item-sub">${escapeHtml(p.concentration)}</div>
              ${showVal ? `<div style="font-size: 0.8rem; color: var(--gold-200); margin-top: 2px;">${formatCurrency(p.salePrice * item.qty)}</div>` : `<div style="font-size: 0.76rem; color: var(--text-muted); margin-top: 2px;">Sob avaliação</div>`}
              <div class="qty-control">
                <button data-cart-dec="${escapeHtml(p.id)}">−</button>
                <span style="font-size: 0.84rem; font-weight: 700;">${item.qty}</span>
                <button data-cart-inc="${escapeHtml(p.id)}">+</button>
              </div>
            </div>
            <button style="color: #f87171; padding: 6px;" data-cart-del="${escapeHtml(p.id)}" title="Remover">✕</button>
          </div>
        `;
      })
      .join("");

    summary.innerHTML = hasVisiblePrices
      ? `<span>Estimativa (${totalQty} ${totalQty === 1 ? "dose" : "doses"})</span><span style="color: var(--gold-200);">${formatCurrency(totalValue)}</span>`
      : `<span>Protocolos selecionados</span><span style="color: var(--gold-200);">${totalQty} ${totalQty === 1 ? "item" : "itens"}</span>`;
  }

  function sendCartToWhatsApp() {
    if (state.cart.length === 0) {
      showToast("Adicione pelo menos um protocolo antes de enviar.");
      return;
    }

    const clientName = document.getElementById("clientNameInput").value.trim();
    const lines = [
      `Olá *${CLINIC.doctorName}*!`,
      clientName ? `Meu nome é *${clientName}*.` : "",
      "Montei minha lista no catálogo de *Suplementação Injetável* e gostaria de uma avaliação:",
      ""
    ].filter((l) => l !== "");

    let totalEst = 0;
    let hasVisiblePrices = false;
    state.cart.forEach((item, index) => {
      const p = state.products.find((prod) => prod.id === item.id);
      if (!p) return;
      const showVal = shouldShowPrice(p);
      if (showVal) {
        hasVisiblePrices = true;
        totalEst += (p.salePrice || 0) * item.qty;
      }
      const priceTxt = showVal ? ` — ${formatCurrency(p.salePrice * item.qty)}` : "";
      lines.push(`${index + 1}. *${p.name}* (${p.concentration}) — Qtd: ${item.qty}${priceTxt}`);
    });

    if (hasVisiblePrices) {
      lines.push("", `*Valor estimado (itens com preço):* ${formatCurrency(totalEst)}`);
    }
    lines.push("", "Poderia verificar disponibilidade e horários para atendimento?");

    const url = `https://wa.me/${CLINIC.whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener");
  }

  // ==================== PAINEL ADMINISTRATIVO (ESTOQUE) ====================
  function switchView(toAdmin) {
    state.isAdmin = toAdmin;
    document.getElementById("publicView").classList.toggle("hidden", toAdmin);
    document.getElementById("adminView").classList.toggle("hidden", !toAdmin);
    document.getElementById("publicNavLinks").classList.toggle("hidden", toAdmin);
    document.getElementById("toggleAdminBtnText").textContent = toAdmin
      ? "Ver Catálogo Público"
      : "PAINEL ADMIN";

    if (toAdmin) {
      renderAdminDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      renderCategoryPills();
      renderPublicCatalog();
      renderCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderAdminDashboard() {
    renderAdminKPIs();
    renderAdminTable();
    renderAdminMovements();
    syncSettingsUI();
  }

  function renderAdminKPIs() {
    const totalItems = state.products.length;
    const totalDoses = state.products.reduce((acc, p) => acc + Number(p.stock || 0), 0);
    const lowStockCount = state.products.filter((p) => p.stock <= p.minStock).length;
    const expiringCount = state.products.filter((p) => {
      const e = getExpiryStatus(p.expiry);
      return e.key === "expired" || e.key === "soon";
    }).length;
    const inventoryCost = state.products.reduce((acc, p) => acc + Number(p.stock || 0) * Number(p.costPrice || 0), 0);
    const inventoryPotential = state.products.reduce((acc, p) => acc + Number(p.stock || 0) * Number(p.salePrice || 0), 0);

    document.getElementById("adminKpis").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Protocolos Cadastrados</div>
        <div class="kpi-value">${totalItems}</div>
        <div class="kpi-sub">${totalDoses} doses totais em estoque</div>
      </div>
      <div class="kpi-card ${lowStockCount > 0 ? "alert-warn" : ""}">
        <div class="kpi-label">Alerta de Estoque Baixo</div>
        <div class="kpi-value" style="color: ${lowStockCount > 0 ? "#fbbf24" : "#4ade80"};">${lowStockCount}</div>
        <div class="kpi-sub">${lowStockCount > 0 ? "Itens precisando de reposição" : "Todos com estoque confortável"}</div>
      </div>
      <div class="kpi-card ${expiringCount > 0 ? "alert-danger" : ""}">
        <div class="kpi-label">Validade Próxima / Vencidos</div>
        <div class="kpi-value" style="color: ${expiringCount > 0 ? "#f87171" : "#4ade80"};">${expiringCount}</div>
        <div class="kpi-sub">Monitoramento de lotes (60 dias)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Valor em Estoque (Custo)</div>
        <div class="kpi-value" style="font-size: 1.45rem;">${formatCurrency(inventoryCost)}</div>
        <div class="kpi-sub">Potencial venda: ${formatCurrency(inventoryPotential)}</div>
      </div>
    `;
  }

  function renderAdminTable() {
    const tbody = document.getElementById("adminStockTableBody");
    const q = state.adminSearch.trim().toLowerCase();

    const filtered = state.products.filter((p) => {
      const st = getStockStatus(p);
      const exp = getExpiryStatus(p.expiry);

      if (state.adminStatusFilter === "low" && st.key === "ok") return false;
      if (state.adminStatusFilter === "ok" && st.key !== "ok") return false;
      if (state.adminStatusFilter === "expiring" && exp.key !== "soon" && exp.key !== "expired") return false;

      if (q) {
        const hay = `${p.name} ${p.concentration} ${p.sku} ${p.batch} ${getCategoryLabel(p.category)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 34px; color: var(--text-secondary);">Nenhum protocolo encontrado com esses filtros.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((p) => {
        const st = getStockStatus(p);
        const exp = getExpiryStatus(p.expiry);
        let expBadge = `<span style="color: var(--text-secondary); font-size: 0.78rem;">Val: ${formatDateBR(p.expiry)}</span>`;
        if (exp.key === "expired") {
          expBadge = `<span class="badge badge-out" style="font-size: 0.68rem;">Vencido (${formatDateBR(p.expiry)})</span>`;
        } else if (exp.key === "soon") {
          expBadge = `<span class="badge badge-low" style="font-size: 0.68rem;">${exp.label} (${formatDateBR(p.expiry)})</span>`;
        }

        return `
          <tr>
            <td>
              <div class="td-product">
                <img class="td-thumb" src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
                <div>
                  <strong style="display: block; color: var(--text-primary);">${escapeHtml(p.name)}</strong>
                  <span style="font-size: 0.76rem; color: var(--gold-300);">${escapeHtml(p.concentration)}</span>
                  <span style="font-size: 0.72rem; color: var(--text-muted); display: block;">${escapeHtml(p.sku)} • ${escapeHtml(getCategoryLabel(p.category))}</span>
                </div>
              </div>
            </td>
            <td>
              <div style="font-weight: 600; font-size: 0.82rem; margin-bottom: 4px;">${escapeHtml(p.batch || "Sem lote")}</div>
              ${expBadge}
            </td>
            <td>
              <div class="quick-stock-btns">
                <button class="quick-btn minus" data-quick-dec="${escapeHtml(p.id)}" title="Baixar 1 dose">−</button>
                <span class="stock-num">${p.stock}</span>
                <button class="quick-btn plus" data-quick-inc="${escapeHtml(p.id)}" title="Adicionar 1 dose">+</button>
              </div>
              <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 4px;">Mínimo: ${p.minStock}</div>
            </td>
            <td>
              <span class="badge ${st.badgeClass}">${escapeHtml(st.label)}</span>
            </td>
            <td>
              <div style="font-size: 0.78rem; color: var(--text-secondary);">Custo: ${formatCurrency(p.costPrice)}</div>
              <div style="font-weight: 700; color: var(--gold-200);">Venda: ${formatCurrency(p.salePrice)}</div>
              <div style="margin-top: 4px;">
                <span class="badge ${shouldShowPrice(p) ? "badge-available" : "badge-cat"}" style="font-size: 0.66rem; padding: 2px 8px;">
                  ${shouldShowPrice(p) ? "Valor: SIM" : "Valor: NÃO"}
                </span>
              </div>
            </td>
            <td>
              <button class="btn btn-sm ${p.visible !== false ? "btn-outline" : "btn-ghost"}" data-toggle-vis="${escapeHtml(p.id)}">
                ${p.visible !== false ? "👁 Visível" : "🚫 Oculto"}
              </button>
            </td>
            <td>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button class="btn btn-gold btn-sm" data-open-move="${escapeHtml(p.id)}" title="Registrar entrada ou aplicação">Movimentar</button>
                <button class="btn btn-ghost btn-sm" data-open-edit="${escapeHtml(p.id)}">Editar</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAdminMovements() {
    const tbody = document.getElementById("adminMovementsBody");
    if (state.movements.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 34px; color: var(--text-secondary);">Nenhuma movimentação registrada ainda. Use os botões "+", "−" ou "Movimentar" para registrar entradas e aplicações.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.movements
      .map((m) => {
        const badge =
          m.type === "entrada"
            ? `<span class="badge badge-available">+ Entrada</span>`
            : m.type === "saida"
            ? `<span class="badge badge-out">− Saída</span>`
            : `<span class="badge badge-cat">Ajuste</span>`;
        return `
          <tr>
            <td style="white-space: nowrap; color: var(--text-secondary);">${escapeHtml(m.timestamp)}</td>
            <td><strong>${escapeHtml(m.productName)}</strong></td>
            <td>${badge}</td>
            <td style="font-weight: 700;">${m.qty}</td>
            <td style="color: var(--gold-200); font-weight: 700;">${m.balanceAfter} doses</td>
            <td style="color: var(--text-secondary);">${escapeHtml(m.note)}</td>
          </tr>
        `;
      })
      .join("");
  }

  function syncSettingsUI() {
    document.getElementById("settingShowPrices").checked = !!state.settings.showPrices;
    document.getElementById("settingShowExactStock").checked = !!state.settings.showExactStock;
  }

  // ==================== MOVIMENTAÇÃO & CRUD ====================
  function quickAdjustStock(productId, delta) {
    const p = state.products.find((item) => item.id === productId);
    if (!p) return;
    if (delta < 0 && p.stock <= 0) {
      showToast("Estoque já está zerado.");
      return;
    }
    p.stock = Math.max(0, Number(p.stock || 0) + delta);
    saveProducts();
    addMovement(p, delta > 0 ? "entrada" : "saida", Math.abs(delta), delta > 0 ? "Entrada rápida (+1)" : "Baixa rápida de aplicação (−1)");
    renderAdminDashboard();
    showToast(`${p.name}: estoque atualizado para ${p.stock} doses.`);
  }

  function openMoveModal(productId) {
    const p = state.products.find((item) => item.id === productId);
    if (!p) return;
    document.getElementById("moveProductId").value = p.id;
    document.getElementById("moveModalTitle").textContent = p.name;
    document.getElementById("moveModalSub").textContent = `${p.concentration} • Estoque atual: ${p.stock} doses • Lote: ${p.batch || "—"}`;
    document.getElementById("moveQty").value = "1";
    document.getElementById("moveNote").value = "";
    document.getElementById("moveType").value = "saida";
    document.getElementById("moveStockModal").classList.remove("hidden");
  }

  function openEditModal(productId) {
    const catSelect = document.getElementById("editCategory");
    catSelect.innerHTML = CATEGORIES.filter((c) => c.id !== "todos")
      .map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`)
      .join("");

    const delBtn = document.getElementById("deleteProductBtn");

    if (!productId) {
      document.getElementById("editModalHeading").textContent = "Cadastrar Novo Protocolo";
      document.getElementById("editId").value = "";
      document.getElementById("editName").value = "";
      document.getElementById("editConcentration").value = "";
      document.getElementById("editSku").value = `ICSM-${String(state.products.length + 1).padStart(3, "0")}`;
      document.getElementById("editCategory").value = "vitaminas";
      document.getElementById("editStock").value = "10";
      document.getElementById("editMinStock").value = "5";
      document.getElementById("editBatch").value = "";
      document.getElementById("editExpiry").value = "2027-12-31";
      document.getElementById("editCost").value = "0";
      document.getElementById("editSale").value = "0";
      setShowPriceToggleUI(state.settings.showPrices);
      document.getElementById("editTagline").value = "";
      document.getElementById("editBenefits").value = "";
      document.getElementById("editImageCurrent").value = "assets/img/capa-suplementacao.jpg";
      document.getElementById("editImageFile").value = "";
      delBtn.classList.add("hidden");
    } else {
      const p = state.products.find((item) => item.id === productId);
      if (!p) return;
      document.getElementById("editModalHeading").textContent = `Editar — ${p.name}`;
      document.getElementById("editId").value = p.id;
      document.getElementById("editName").value = p.name;
      document.getElementById("editConcentration").value = p.concentration;
      document.getElementById("editSku").value = p.sku || "";
      document.getElementById("editCategory").value = p.category || "vitaminas";
      document.getElementById("editStock").value = p.stock;
      document.getElementById("editMinStock").value = p.minStock;
      document.getElementById("editBatch").value = p.batch || "";
      document.getElementById("editExpiry").value = p.expiry || "";
      document.getElementById("editCost").value = p.costPrice || 0;
      document.getElementById("editSale").value = p.salePrice || 0;
      setShowPriceToggleUI(shouldShowPrice(p));
      document.getElementById("editTagline").value = p.tagline || "";
      document.getElementById("editBenefits").value = (p.benefits || [])
        .map((b) => `${b.title} | ${b.desc}`)
        .join("\n");
      document.getElementById("editImageCurrent").value = p.image || "assets/img/capa-suplementacao.jpg";
      document.getElementById("editImageFile").value = "";
      delBtn.classList.remove("hidden");
    }

    document.getElementById("editProductModal").classList.remove("hidden");
  }

  function saveProductFromForm(imageDataUrl) {
    const id = document.getElementById("editId").value;
    const benefitsRaw = document.getElementById("editBenefits").value.trim();
    const benefits = benefitsRaw
      ? benefitsRaw
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [title, ...rest] = line.split("|");
            return {
              title: (title || "").trim(),
              desc: rest.join("|").trim() || "Benefício clínico associado ao protocolo."
            };
          })
      : [];

    const payload = {
      name: document.getElementById("editName").value.trim(),
      concentration: document.getElementById("editConcentration").value.trim(),
      sku: document.getElementById("editSku").value.trim() || "ICSM-NEW",
      category: document.getElementById("editCategory").value,
      stock: Math.max(0, parseInt(document.getElementById("editStock").value, 10) || 0),
      minStock: Math.max(0, parseInt(document.getElementById("editMinStock").value, 10) || 0),
      batch: document.getElementById("editBatch").value.trim(),
      expiry: document.getElementById("editExpiry").value,
      costPrice: parseFloat(document.getElementById("editCost").value) || 0,
      salePrice: parseFloat(document.getElementById("editSale").value) || 0,
      showPrice: document.getElementById("editShowPrice").value === "true",
      tagline: document.getElementById("editTagline").value.trim() || "Protocolo personalizado de suplementação injetável",
      benefits: benefits.length ? benefits : [{ title: "Protocolo Personalizado", desc: "Acompanhamento clínico individualizado." }],
      image: imageDataUrl || document.getElementById("editImageCurrent").value || "assets/img/capa-suplementacao.jpg"
    };

    if (id) {
      const idx = state.products.findIndex((p) => p.id === id);
      if (idx !== -1) {
        const oldStock = state.products[idx].stock;
        state.products[idx] = { ...state.products[idx], ...payload };
        if (oldStock !== payload.stock) {
          addMovement(state.products[idx], "ajuste", Math.abs(payload.stock - oldStock), `Ajuste manual de ${oldStock} para ${payload.stock} doses`);
        }
      }
      showToast(`Protocolo "${payload.name}" atualizado!`);
    } else {
      const newProd = {
        id: "prod_" + Date.now(),
        highlights: benefits.slice(0, 4).map((b) => b.title),
        visible: true,
        featured: false,
        ...payload
      };
      state.products.unshift(newProd);
      addMovement(newProd, "entrada", newProd.stock, "Cadastro inicial de novo protocolo");
      showToast(`Protocolo "${payload.name}" cadastrado com sucesso!`);
    }

    saveProducts();
    document.getElementById("editProductModal").classList.add("hidden");
    renderAdminDashboard();
  }

  // ==================== EXPORTAÇÃO CSV / BACKUP JSON ====================
  function exportCSV() {
    const headers = ["SKU", "Protocolo", "Concentração", "Categoria", "Lote", "Validade", "Estoque", "Estoque Mínimo", "Custo (R$)", "Aplicação (R$)", "Visível"];
    const rows = state.products.map((p) => [
      p.sku,
      p.name,
      p.concentration,
      getCategoryLabel(p.category),
      p.batch || "",
      formatDateBR(p.expiry),
      p.stock,
      p.minStock,
      Number(p.costPrice || 0).toFixed(2).replace(".", ","),
      Number(p.salePrice || 0).toFixed(2).replace(".", ","),
      p.visible !== false ? "Sim" : "Não"
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `estoque-dr-italo-milhomem-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Planilha CSV exportada com sucesso!");
  }

  function exportJSONBackup() {
    const backup = {
      exportedAt: new Date().toISOString(),
      clinic: CLINIC.doctorName,
      products: state.products,
      movements: state.movements,
      settings: state.settings
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-estoque-dr-italo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON baixado com sucesso!");
  }

  // ==================== EVENTOS ====================
  function bindEvents() {
    // Botões de objetivos na Hero (Mais Energia, Imunidade Forte, Saúde & Bem-Estar, Resultados Reais)
    document.getElementById("heroPillars").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-goal]");
      if (!btn) return;
      const goalKey = btn.dataset.goal;
      state.activeGoal = state.activeGoal === goalKey ? null : goalKey;
      state.activeCategory = "todos";
      state.searchQuery = "";
      document.getElementById("catalogSearchInput").value = "";
      renderCategoryPills();
      renderGoalBanner();
      renderPublicCatalog();
      const catSection = document.getElementById("catalogo");
      if (catSection) {
        catSection.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (state.activeGoal && GOALS[state.activeGoal]) {
        showToast(`Exibindo protocolos para ${GOALS[state.activeGoal].label}`);
      }
    });

    // Busca & filtros catálogo público
    document.getElementById("catalogSearchInput").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      if (state.searchQuery.trim() && state.activeGoal) {
        state.activeGoal = null;
        renderGoalBanner();
      }
      renderPublicCatalog();
    });

    document.getElementById("onlyAvailableCheck").addEventListener("change", (e) => {
      state.onlyAvailable = e.target.checked;
      renderPublicCatalog();
    });

    document.getElementById("categoryPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.activeCategory = btn.dataset.cat;
      if (state.activeGoal) {
        state.activeGoal = null;
        renderGoalBanner();
      }
      renderCategoryPills();
      renderPublicCatalog();
    });

    // Ações dos cards do catálogo
    document.getElementById("productsGrid").addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const { action, id } = actionEl.dataset;
      if (action === "detail") openProductDetail(id);
      if (action === "add-cart") addToCart(id);
    });

    // Pôster geral do catálogo
    const openPoster = () => openLightbox("assets/img/catalogo-geral.jpg");
    document.getElementById("openCatalogPosterBtn").addEventListener("click", openPoster);
    document.getElementById("posterCardTrigger").addEventListener("click", openPoster);

    // Fechar modais
    document.getElementById("closeDetailModal").addEventListener("click", () => {
      document.getElementById("productDetailModal").classList.add("hidden");
    });
    document.getElementById("productDetailModal").addEventListener("click", (e) => {
      if (e.target.id === "productDetailModal") e.target.classList.add("hidden");
    });

    document.getElementById("closeLightboxBtn").addEventListener("click", () => {
      document.getElementById("lightboxModal").classList.add("hidden");
    });
    document.getElementById("lightboxModal").addEventListener("click", (e) => {
      if (e.target.id === "lightboxModal") e.target.classList.add("hidden");
    });

    // Carrinho Drawer
    const cartDrawer = document.getElementById("cartDrawer");
    document.getElementById("openCartBtn").addEventListener("click", () => {
      renderCart();
      cartDrawer.classList.remove("hidden");
    });
    document.getElementById("closeCartBtn").addEventListener("click", () => cartDrawer.classList.add("hidden"));
    cartDrawer.addEventListener("click", (e) => {
      if (e.target.id === "cartDrawer") cartDrawer.classList.add("hidden");
    });

    document.getElementById("cartItemsList").addEventListener("click", (e) => {
      const inc = e.target.closest("[data-cart-inc]");
      const dec = e.target.closest("[data-cart-dec]");
      const del = e.target.closest("[data-cart-del]");
      if (inc) updateCartQty(inc.dataset.cartInc, 1);
      if (dec) updateCartQty(dec.dataset.cartDec, -1);
      if (del) {
        state.cart = state.cart.filter((i) => i.id !== del.dataset.cartDel);
        saveCart();
        renderCart();
      }
    });

    document.getElementById("sendWhatsAppCartBtn").addEventListener("click", sendCartToWhatsApp);
    document.getElementById("clearCartBtn").addEventListener("click", () => {
      state.cart = [];
      saveCart();
      renderCart();
      showToast("Lista de protocolos limpa.");
    });

    // Acesso Admin (PIN)
    const openAdminFlow = (e) => {
      if (e) e.preventDefault();
      if (state.isAdmin) {
        switchView(false);
        return;
      }
      if (sessionStorage.getItem("icsm_admin_auth") === "1") {
        switchView(true);
        return;
      }
      document.getElementById("pinInput").value = "";
      document.getElementById("pinErrorMsg").classList.add("hidden");
      document.getElementById("pinModal").classList.remove("hidden");
      setTimeout(() => document.getElementById("pinInput").focus(), 60);
    };

    document.getElementById("toggleAdminBtn").addEventListener("click", openAdminFlow);
    document.getElementById("footerAdminLink").addEventListener("click", openAdminFlow);
    document.getElementById("brandHomeLink").addEventListener("click", (e) => {
      if (state.isAdmin) {
        e.preventDefault();
        switchView(false);
      }
    });

    document.getElementById("closePinModal").addEventListener("click", () => {
      document.getElementById("pinModal").classList.add("hidden");
    });

    document.getElementById("pinForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const entered = document.getElementById("pinInput").value.trim();
      if (entered === state.settings.pin) {
        sessionStorage.setItem("icsm_admin_auth", "1");
        document.getElementById("pinModal").classList.add("hidden");
        switchView(true);
        showToast("Bem-vindo ao PAINEL ADMIN, Dr. Ítalo!");
      } else {
        document.getElementById("pinErrorMsg").classList.remove("hidden");
      }
    });

    document.getElementById("backToCatalogBtn").addEventListener("click", () => switchView(false));
    document.getElementById("logoutAdminBtn").addEventListener("click", () => {
      sessionStorage.removeItem("icsm_admin_auth");
      switchView(false);
      showToast("Sessão administrativa encerrada.");
    });

    // Abas do Admin
    document.querySelectorAll(".admin-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        state.adminTab = tab;
        document.querySelectorAll(".admin-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
        document.getElementById("tabInventory").classList.toggle("hidden", tab !== "inventory");
        document.getElementById("tabMovements").classList.toggle("hidden", tab !== "movements");
        document.getElementById("tabSettings").classList.toggle("hidden", tab !== "settings");
      });
    });

    // Filtros da tabela de estoque
    document.getElementById("adminSearchInput").addEventListener("input", (e) => {
      state.adminSearch = e.target.value;
      renderAdminTable();
    });

    document.getElementById("adminStatusFilter").addEventListener("change", (e) => {
      state.adminStatusFilter = e.target.value;
      renderAdminTable();
    });

    // Ações na tabela de estoque
    document.getElementById("adminStockTableBody").addEventListener("click", (e) => {
      const inc = e.target.closest("[data-quick-inc]");
      const dec = e.target.closest("[data-quick-dec]");
      const vis = e.target.closest("[data-toggle-vis]");
      const move = e.target.closest("[data-open-move]");
      const edit = e.target.closest("[data-open-edit]");

      if (inc) quickAdjustStock(inc.dataset.quickInc, 1);
      if (dec) quickAdjustStock(dec.dataset.quickDec, -1);
      if (vis) {
        const p = state.products.find((i) => i.id === vis.dataset.toggleVis);
        if (p) {
          p.visible = p.visible === false ? true : false;
          saveProducts();
          renderAdminTable();
          showToast(`${p.name} agora está ${p.visible ? "visível" : "oculto"} no catálogo.`);
        }
      }
      if (move) openMoveModal(move.dataset.openMove);
      if (edit) openEditModal(edit.dataset.openEdit);
    });

    // Modal Movimentar Estoque
    document.getElementById("closeMoveModal").addEventListener("click", () => {
      document.getElementById("moveStockModal").classList.add("hidden");
    });
    document.getElementById("moveStockForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("moveProductId").value;
      const type = document.getElementById("moveType").value;
      const qty = Math.max(1, parseInt(document.getElementById("moveQty").value, 10) || 1);
      const note = document.getElementById("moveNote").value.trim();

      const p = state.products.find((item) => item.id === id);
      if (!p) return;

      if (type === "saida" && p.stock < qty) {
        showToast(`Estoque insuficiente! Disponível: ${p.stock} doses.`);
        return;
      }

      p.stock = type === "entrada" ? Number(p.stock) + qty : Math.max(0, Number(p.stock) - qty);
      saveProducts();
      addMovement(p, type, qty, note || (type === "entrada" ? "Reposição de estoque" : "Aplicação clínica"));
      document.getElementById("moveStockModal").classList.add("hidden");
      renderAdminDashboard();
      showToast(`Movimentação registrada! Saldo de ${p.name}: ${p.stock} doses.`);
    });

    // Modal Criar/Editar Produto
    document.getElementById("addNewProductBtn").addEventListener("click", () => openEditModal(null));
    const closeEdit = () => document.getElementById("editProductModal").classList.add("hidden");
    document.getElementById("closeEditModal").addEventListener("click", closeEdit);
    document.getElementById("cancelEditBtn").addEventListener("click", closeEdit);

    // Toggle MOSTRAR VALOR? (SIM / NÃO) no modal de edição
    document.getElementById("editShowPriceGroup").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-show-price]");
      if (!btn) return;
      setShowPriceToggleUI(btn.dataset.showPrice === "true");
    });

    document.getElementById("editProductForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fileInput = document.getElementById("editImageFile");
      if (fileInput.files && fileInput.files[0]) {
        const reader = new FileReader();
        reader.onload = () => saveProductFromForm(reader.result);
        reader.readAsDataURL(fileInput.files[0]);
      } else {
        saveProductFromForm(null);
      }
    });

    document.getElementById("deleteProductBtn").addEventListener("click", () => {
      const id = document.getElementById("editId").value;
      const p = state.products.find((i) => i.id === id);
      if (!p) return;
      if (!confirm(`Deseja realmente excluir "${p.name}" do catálogo e estoque?`)) return;
      state.products = state.products.filter((i) => i.id !== id);
      saveProducts();
      closeEdit();
      renderAdminDashboard();
      showToast(`Protocolo "${p.name}" removido.`);
    });

    // Configurações & Backup
    document.getElementById("settingShowPrices").addEventListener("change", (e) => {
      const showAll = e.target.checked;
      state.settings.showPrices = showAll;
      state.products.forEach((p) => {
        p.showPrice = showAll;
      });
      saveProducts();
      saveSettings();
      renderAdminTable();
      showToast(showAll ? "Valores ativados para TODOS os protocolos no catálogo." : "Valores ocultados em TODOS os protocolos no catálogo.");
    });

    document.getElementById("settingShowExactStock").addEventListener("change", (e) => {
      state.settings.showExactStock = e.target.checked;
      saveSettings();
      showToast("Preferência de exibição de estoque atualizada.");
    });

    document.getElementById("savePinBtn").addEventListener("click", () => {
      const newPin = document.getElementById("newPinInput").value.trim();
      if (newPin.length < 4) {
        showToast("A senha deve ter pelo menos 4 caracteres.");
        return;
      }
      state.settings.pin = newPin;
      saveSettings();
      document.getElementById("newPinInput").value = "";
      showToast("Senha do PAINEL ADMIN atualizada com sucesso!");
    });

    document.getElementById("exportCsvBtn").addEventListener("click", exportCSV);
    document.getElementById("exportJsonBtn").addEventListener("click", exportJSONBackup);

    document.getElementById("importJsonInput").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!Array.isArray(parsed.products)) throw new Error("Formato inválido");
          state.products = parsed.products;
          state.movements = Array.isArray(parsed.movements) ? parsed.movements : [];
          if (parsed.settings) state.settings = { ...state.settings, ...parsed.settings };
          saveProducts();
          saveMovements();
          saveSettings();
          renderAdminDashboard();
          showToast("Backup restaurado com sucesso!");
        } catch (err) {
          showToast("Erro ao importar backup: arquivo JSON inválido.");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("clearHistoryBtn").addEventListener("click", () => {
      if (!confirm("Limpar todo o histórico de movimentações?")) return;
      state.movements = [];
      saveMovements();
      renderAdminMovements();
      showToast("Histórico de movimentações limpo.");
    });

    document.getElementById("resetCatalogBtn").addEventListener("click", () => {
      if (!confirm("Restaurar todos os 27 protocolos originais de fábrica? Isso substituirá as alterações atuais.")) return;
      state.products = structuredClone(INITIAL_PRODUCTS);
      saveProducts();
      renderAdminDashboard();
      showToast("Catálogo padrão restaurado!");
    });

    // Tecla ESC fecha modais abertos
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        ["productDetailModal", "pinModal", "moveStockModal", "editProductModal", "lightboxModal", "cartDrawer"].forEach((id) => {
          document.getElementById(id).classList.add("hidden");
        });
      }
    });
  }

  // ==================== INICIALIZAÇÃO ====================
  loadState();
  bindEvents();
  renderCategoryPills();
  renderPublicCatalog();
  renderCart();
})();
