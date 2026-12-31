(function () {
  "use strict";

  const STORAGE_KEYS = {
    products: "icsm_products_v1",
    movements: "icsm_movements_v1",
    settings: "icsm_settings_v1",
    cart: "icsm_cart_v1",
    sales: "icsm_sales_v1",
    entries: "icsm_entries_v1",
    quotes: "icsm_quotes_v1",
    supplierPrices: "icsm_supplier_prices_v1",
    seedVersion: "icsm_seed_version",
    adminAuth: "icsm_admin_auth_v1",
    adminViewOpen: "icsm_admin_view_open_v1",
    adminLastTab: "icsm_admin_last_tab_v1"
  };

  const CLINIC = window.ICSM_CLINIC_INFO;
  const CATEGORIES = window.ICSM_CATEGORIES;
  const GOALS = window.ICSM_GOALS || {};
  const INITIAL_PRODUCTS = window.ICSM_INITIAL_PRODUCTS;

  // ==================== ESTADO GLOBAL ====================
  const state = {
    products: [],
    movements: [],
    sales: [],
    entries: [],
    quotes: [],
    supplierPrices: [],
    settings: {
      showPrices: false,
      showExactStock: false,
      hideAdminValues: false,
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
    adminStatusFilter: "all",
    quoteDraftItems: [],
    activeQuotePaper: null,
    saleDraftItems: [],
    salesPeriod: "all",
    salesDateFrom: "",
    salesDateTo: "",
    salesTypeFilter: "all",
    salesPaymentStatusFilter: "all",
    salesSearch: "",
    clientsFilter: "all",
    clientsSearch: "",
    clientsSort: "debt",
    supplierQuoteSearch: ""
  };

  // ==================== LOTES (FEFO) & MIGRAÇÃO ====================
  function sortBatchesFEFO(batches) {
    return [...(batches || [])].sort((a, b) => {
      const da = a.expiry || "9999-12-31";
      const db = b.expiry || "9999-12-31";
      return da.localeCompare(db);
    });
  }

  function normalizeProductBatches(p) {
    if (!Array.isArray(p.batches) || p.batches.length === 0) {
      p.batches = [
        {
          id: "bat_" + (p.id || Date.now()) + "_1",
          code: p.batch || "LOTE-UNICO",
          expiry: p.expiry || "",
          qty: Math.max(0, Number(p.stock || 0)),
          supplier: "",
          unitCost: Number(p.costPrice || 0)
        }
      ];
    } else {
      p.batches = p.batches.map((b, idx) => ({
        id: b.id || `bat_${p.id || "p"}_${idx}_${Date.now()}`,
        code: String(b.code || `LOTE-${idx + 1}`).trim(),
        expiry: b.expiry || "",
        qty: Math.max(0, parseInt(b.qty, 10) || 0),
        supplier: b.supplier ? String(b.supplier).trim() : "",
        unitCost: b.unitCost !== undefined ? Number(b.unitCost) : Number(p.costPrice || 0)
      }));
    }

    p.batches = sortBatchesFEFO(p.batches);
    p.stock = p.batches.reduce((sum, b) => sum + b.qty, 0);

    const activeWithStock = p.batches.filter((b) => b.qty > 0);
    const primary = activeWithStock[0] || p.batches[0];
    p.batch = primary ? primary.code : "";
    p.expiry = primary ? primary.expiry : "";
    return p;
  }

  function getProductWorstExpiry(p) {
    const active = (p.batches || []).filter((b) => b.qty > 0 && b.expiry);
    if (active.length === 0) return getExpiryStatus(p.expiry);
    const sorted = sortBatchesFEFO(active);
    return getExpiryStatus(sorted[0].expiry);
  }

  function normalizeSalePayment(s) {
    const normalized = {
      ...s,
      type: s.type === "cortesia" ? "doacao" : s.type || "venda"
    };
    const total = Math.max(0, Number(normalized.total || 0));

    if (normalized.type !== "venda") {
      normalized.paymentStatus = "nao_aplica";
      normalized.paidAmount = 0;
      normalized.pendingAmount = 0;
      normalized.payments = Array.isArray(normalized.payments) ? normalized.payments : [];
      return normalized;
    }

    let status = normalized.paymentStatus;
    let paid = normalized.paidAmount !== undefined ? Number(normalized.paidAmount || 0) : null;

    if (!status) {
      status = "pago";
    }
    if (status === "decidindo") {
      paid = Math.max(0, Math.min(total, Number(paid || 0)));
      normalized.paymentStatus = "decidindo";
      normalized.paidAmount = Number(paid.toFixed(2));
      normalized.pendingAmount = Number(Math.max(0, total - paid).toFixed(2));
      normalized.payments = Array.isArray(normalized.payments) ? normalized.payments : [];
      return normalized;
    }

    if (paid === null || Number.isNaN(paid)) {
      paid = status === "devendo" ? 0 : total;
    }
    paid = Math.max(0, Math.min(total, Number(paid)));
    const pending = Math.max(0, Number((total - paid).toFixed(2)));

    if (pending <= 0.009) {
      status = "pago";
      paid = total;
    } else if (paid > 0.009) {
      status = "parcial";
    } else {
      status = "devendo";
      paid = 0;
    }

    normalized.paymentStatus = status;
    normalized.paidAmount = Number(paid.toFixed(2));
    normalized.pendingAmount = Number(pending.toFixed(2));
    normalized.payments = Array.isArray(normalized.payments) ? normalized.payments : [];
    return normalized;
  }

  function buildOfficialSeedProducts() {
    const overrides = window.ICSM_STOCK_OVERRIDES || {};
    const baseProducts = structuredClone(INITIAL_PRODUCTS).map((p) => {
      const ov = overrides[p.id];
      const stk = ov ? Math.max(0, Number(ov.stock || 0)) : 0;
      const cPrice = ov && ov.costPrice !== null && ov.costPrice !== undefined ? Number(ov.costPrice) : Number(p.costPrice || 0);
      const sup = (ov && ov.lastSupplier) || "Planilha";
      return normalizeProductBatches({
        ...p,
        stock: stk,
        costPrice: cPrice,
        planilhaMeta: ov || null,
        batches: [
          {
            id: `bat_pl_${p.id}`,
            code: "SALDO-PLANILHA",
            expiry: "",
            qty: stk,
            supplier: sup,
            unitCost: cPrice
          }
        ]
      });
    });

    const extra = Array.isArray(window.ICSM_EXTRA_PRODUCTS)
      ? structuredClone(window.ICSM_EXTRA_PRODUCTS).map(normalizeProductBatches)
      : [];

    return [...baseProducts, ...extra];
  }

  function applyOfficialSpreadsheetSeed() {
    state.products = buildOfficialSeedProducts();
    state.entries = Array.isArray(window.ICSM_INITIAL_ENTRIES) ? structuredClone(window.ICSM_INITIAL_ENTRIES) : [];
    state.sales = Array.isArray(window.ICSM_INITIAL_SALES)
      ? structuredClone(window.ICSM_INITIAL_SALES).map(normalizeSalePayment)
      : [];
    state.movements = Array.isArray(window.ICSM_INITIAL_MOVEMENTS) ? structuredClone(window.ICSM_INITIAL_MOVEMENTS) : [];
    state.supplierPrices = Array.isArray(window.ICSM_INITIAL_SUPPLIER_PRICES)
      ? structuredClone(window.ICSM_INITIAL_SUPPLIER_PRICES)
      : [];
    state.quotes = [];
    state.cart = [];

    saveProducts();
    saveEntries();
    saveSales();
    saveMovements();
    saveSupplierPrices();
    saveQuotes();
    saveCart();
    if (window.ICSM_SEED_VERSION) {
      localStorage.setItem(STORAGE_KEYS.seedVersion, window.ICSM_SEED_VERSION);
    }
  }

  // ==================== PERSISTÊNCIA ====================
  function loadState() {
    try {
      const savedSettings = localStorage.getItem(STORAGE_KEYS.settings);
      if (savedSettings) {
        const parsed = JSON.parse(savedSettings);
        if (!parsed.pin || parsed.pin === "4106") {
          parsed.pin = CLINIC.defaultPin;
          localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify({ ...state.settings, ...parsed }));
        }
        state.settings = { ...state.settings, ...parsed };
      }

      // Se a versão oficial da planilha ainda não foi aplicada neste navegador,
      // limpa os dados fictícios antigos e carrega a base oficial auditada de VITAMINAS.xlsx
      const currentSeed = localStorage.getItem(STORAGE_KEYS.seedVersion);
      if (window.ICSM_SEED_VERSION && currentSeed !== window.ICSM_SEED_VERSION) {
        applyOfficialSpreadsheetSeed();
        return;
      }

      const savedProducts = localStorage.getItem(STORAGE_KEYS.products);
      const rawProducts = savedProducts ? JSON.parse(savedProducts) : buildOfficialSeedProducts();
      state.products = rawProducts.map(normalizeProductBatches);

      const savedMovements = localStorage.getItem(STORAGE_KEYS.movements);
      state.movements = savedMovements ? JSON.parse(savedMovements) : [];

      const savedSales = localStorage.getItem(STORAGE_KEYS.sales);
      state.sales = savedSales ? JSON.parse(savedSales).map(normalizeSalePayment) : [];

      const savedEntries = localStorage.getItem(STORAGE_KEYS.entries);
      state.entries = savedEntries ? JSON.parse(savedEntries) : [];

      const savedQuotes = localStorage.getItem(STORAGE_KEYS.quotes);
      state.quotes = savedQuotes ? JSON.parse(savedQuotes) : [];

      const savedSuppliers = localStorage.getItem(STORAGE_KEYS.supplierPrices);
      state.supplierPrices = savedSuppliers
        ? JSON.parse(savedSuppliers)
        : Array.isArray(window.ICSM_INITIAL_SUPPLIER_PRICES)
        ? structuredClone(window.ICSM_INITIAL_SUPPLIER_PRICES)
        : [];

      const savedCart = localStorage.getItem(STORAGE_KEYS.cart);
      state.cart = savedCart ? JSON.parse(savedCart) : [];
    } catch (err) {
      console.error("Erro ao carregar dados salvos:", err);
      applyOfficialSpreadsheetSeed();
    }
  }

  function saveProducts() {
    state.products.forEach(normalizeProductBatches);
    localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(state.products));
  }

  function saveMovements() {
    localStorage.setItem(STORAGE_KEYS.movements, JSON.stringify(state.movements));
  }

  function saveSales() {
    localStorage.setItem(STORAGE_KEYS.sales, JSON.stringify(state.sales));
  }

  function saveEntries() {
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(state.entries));
  }

  function saveQuotes() {
    localStorage.setItem(STORAGE_KEYS.quotes, JSON.stringify(state.quotes));
  }

  function saveSupplierPrices() {
    localStorage.setItem(STORAGE_KEYS.supplierPrices, JSON.stringify(state.supplierPrices));
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(state.cart));
  }

  // ==================== HELPERS ====================
  let bypassPrivacyMask = false;

  function formatMoneyRaw(val) {
    return Number(val || 0).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function formatCurrency(val) {
    if (!bypassPrivacyMask && state.isAdmin && state.settings.hideAdminValues) {
      return "R$ •••••";
    }
    return formatMoneyRaw(val);
  }

  function syncPrivacyToggleUI() {
    const hidden = !!state.settings.hideAdminValues;
    const eyeOpenSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
    const eyeOffSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

    document.querySelectorAll("[data-toggle-privacy]").forEach((btn) => {
      btn.classList.toggle("is-hidden-mode", hidden);
      const iconSlot = btn.querySelector(".eye-icon-slot");
      const labelSlot = btn.querySelector(".eye-label-slot");
      if (iconSlot) iconSlot.innerHTML = hidden ? eyeOffSvg : eyeOpenSvg;
      if (labelSlot) labelSlot.textContent = hidden ? "Mostrar Valores" : "Ocultar Valores";
      btn.setAttribute("aria-pressed", hidden ? "true" : "false");
    });
  }

  function toggleAdminValuesPrivacy() {
    state.settings.hideAdminValues = !state.settings.hideAdminValues;
    saveSettings();
    syncPrivacyToggleUI();
    renderAdminDashboard();
    showToast(state.settings.hideAdminValues ? "Valores financeiros ocultados (Modo Privacidade)." : "Valores financeiros visíveis novamente.");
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
    const parts = String(isoDate).slice(0, 10).split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(baseIso, days) {
    const d = new Date(baseIso + "T12:00:00");
    d.setDate(d.getDate() + Number(days || 7));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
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
    }, 3200);
  }

  function addMovement(product, type, qty, note) {
    state.movements.unshift({
      id: "mov_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      timestamp: new Date().toLocaleString("pt-BR"),
      productId: product.id,
      productName: `${product.name} (${product.concentration})`,
      type,
      qty,
      balanceAfter: product.stock,
      note: note || (type === "entrada" ? "Entrada rápida no painel" : "Saída rápida / Aplicação")
    });
    if (state.movements.length > 500) {
      state.movements = state.movements.slice(0, 500);
    }
    saveMovements();
  }

  function cleanPhone(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length === 10 || digits.length === 11) return "55" + digits;
    return digits;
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
      <button type="button" class="btn btn-outline btn-sm" id="clearGoalFilterBtn">Mostrar Todos (${state.products.filter((p) => p.visible !== false).length})</button>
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
          <p style="font-size: 0.84rem;">Inclua os protocolos de seu interesse para enviar tudo organizado no WhatsApp do Dr. Italo.</p>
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

  function isAuthenticated() {
    return localStorage.getItem(STORAGE_KEYS.adminAuth) === "1";
  }

  function updateAdminButtonLabel() {
    const labelEl = document.getElementById("toggleAdminBtnText");
    if (!labelEl) return;
    if (state.isAdmin) {
      labelEl.textContent = "Ver Catálogo Público";
    } else {
      labelEl.textContent = isAuthenticated() ? "PAINEL ADMIN ✓" : "PAINEL ADMIN";
    }
  }

  // ==================== PAINEL ADMIN: NAVEGAÇÃO & KPIS ====================
  function switchAdminTab(tab) {
    state.adminTab = tab;
    localStorage.setItem(STORAGE_KEYS.adminLastTab, tab);
    document.querySelectorAll(".admin-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.getElementById("tabInventory").classList.toggle("hidden", tab !== "inventory");
    document.getElementById("tabClients").classList.toggle("hidden", tab !== "clients");
    document.getElementById("tabSuppliers").classList.toggle("hidden", tab !== "suppliers");
    document.getElementById("tabQuotes").classList.toggle("hidden", tab !== "quotes");
    document.getElementById("tabSales").classList.toggle("hidden", tab !== "sales");
    document.getElementById("tabMovements").classList.toggle("hidden", tab !== "movements");
    document.getElementById("tabSettings").classList.toggle("hidden", tab !== "settings");

    if (tab === "quotes") {
      populateQuoteProductSelect();
      renderQuoteDraft();
      renderSavedQuotes();
    } else if (tab === "clients") {
      renderClientsDashboard();
    } else if (tab === "suppliers") {
      renderSuppliersDashboard();
    } else if (tab === "sales") {
      renderSalesReport();
    } else if (tab === "movements") {
      renderAdminMovements();
    } else if (tab === "inventory") {
      renderAdminTable();
    }
  }

  function switchView(toAdmin, pushHistory) {
    state.isAdmin = toAdmin;
    localStorage.setItem(STORAGE_KEYS.adminViewOpen, toAdmin ? "1" : "0");
    document.getElementById("publicView").classList.toggle("hidden", toAdmin);
    document.getElementById("adminView").classList.toggle("hidden", !toAdmin);
    document.getElementById("publicNavLinks").classList.toggle("hidden", toAdmin);
    updateAdminButtonLabel();

    if (pushHistory !== false) {
      const targetHash = toAdmin ? "#painel-admin" : "#inicio";
      if (window.location.hash !== targetHash) {
        try {
          history.replaceState(null, "", targetHash);
        } catch (err) {}
      }
    }

    if (toAdmin) {
      renderAdminDashboard();
      const savedTab = localStorage.getItem(STORAGE_KEYS.adminLastTab);
      if (savedTab && ["inventory", "clients", "sales", "suppliers", "quotes", "movements", "settings"].includes(savedTab)) {
        switchAdminTab(savedTab);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      renderCategoryPills();
      renderPublicCatalog();
      renderCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function renderAdminDashboard() {
    syncPrivacyToggleUI();
    renderAdminKPIs();
    renderAdminTable();
    renderClientsDashboard();
    renderSuppliersDashboard();
    renderAdminMovements();
    renderSavedQuotes();
    renderSalesReport();
    populateQuoteProductSelect();
    populateSuppliersDatalist();
    populateClientsDatalist();
    syncSettingsUI();
  }

  function populateClientsDatalist() {
    const dl = document.getElementById("clientsDatalist");
    if (!dl) return;
    const set = new Set();
    state.sales.forEach((s) => {
      if (s.clientName) set.add(String(s.clientName).trim());
    });
    dl.innerHTML = Array.from(set)
      .sort((a, b) => a.localeCompare(b, "pt-BR"))
      .map((c) => `<option value="${escapeHtml(c)}"></option>`)
      .join("");
  }

  function populateSuppliersDatalist() {
    const dl = document.getElementById("suppliersDatalist");
    if (!dl) return;
    const set = new Set();
    state.entries.forEach((e) => {
      if (e.supplier) set.add(e.supplier.trim());
    });
    state.products.forEach((p) => {
      (p.batches || []).forEach((b) => {
        if (b.supplier) set.add(b.supplier.trim());
      });
    });
    dl.innerHTML = Array.from(set)
      .sort()
      .map((s) => `<option value="${escapeHtml(s)}"></option>`)
      .join("");
  }

  function renderAdminKPIs() {
    const totalItems = state.products.length;
    const totalDoses = state.products.reduce((acc, p) => acc + Number(p.stock || 0), 0);
    const totalBatches = state.products.reduce((acc, p) => acc + (p.batches || []).filter((b) => b.qty > 0).length, 0);
    const lowStockCount = state.products.filter((p) => p.stock <= p.minStock).length;

    const vendasList = state.sales.filter((s) => s.type === "venda");
    const totalPaid = vendasList.reduce((acc, s) => acc + Number(s.paidAmount || 0), 0);
    const totalPending = vendasList.reduce((acc, s) => acc + Number(s.pendingAmount || 0), 0);
    const totalPurchases = state.entries.reduce((acc, e) => acc + Number(e.totalCost || 0), 0);
    const inventoryCost = state.products.reduce((acc, p) => acc + Number(p.stock || 0) * Number(p.costPrice || 0), 0);

    const clientsList = getClientsSummary();
    const debtorsCount = clientsList.filter((c) => c.totalPending > 0.009).length;
    const badgeEl = document.getElementById("debtorsTabBadge");
    if (badgeEl) {
      badgeEl.textContent = String(debtorsCount);
      badgeEl.classList.toggle("hidden", debtorsCount === 0);
    }

    document.getElementById("adminKpis").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Estoque &amp; Lotes Ativos</div>
        <div class="kpi-value">${totalDoses} <span style="font-size: 0.9rem; font-family: var(--font-sans); color: var(--text-secondary);">doses</span></div>
        <div class="kpi-sub">${totalItems} itens (${lowStockCount} baixos/zerados) • Custo: ${formatCurrency(inventoryCost)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Recebido (Pago)</div>
        <div class="kpi-value" style="font-size: 1.45rem; color: #4ade80;">${formatCurrency(totalPaid)}</div>
        <div class="kpi-sub">${vendasList.length} vendas registradas • ${totalBatches} lotes c/ saldo</div>
      </div>
      <div class="kpi-card ${totalPending > 0 ? "alert-danger" : ""}" style="cursor: pointer;" id="kpiOpenDebtorsCard" title="Clique para ver clientes devendo">
        <div class="kpi-label">Falta Pagar (A Receber)</div>
        <div class="kpi-value" style="font-size: 1.45rem; color: ${totalPending > 0 ? "#f87171" : "#4ade80"};">${formatCurrency(totalPending)}</div>
        <div class="kpi-sub">${debtorsCount} ${debtorsCount === 1 ? "cliente em aberto" : "clientes em aberto"} • Clique para cobrar/quitar</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Compras (Fornecedores)</div>
        <div class="kpi-value" style="font-size: 1.45rem; color: #38bdf8;">${formatCurrency(totalPurchases)}</div>
        <div class="kpi-sub">${state.entries.length} compras lançadas na base</div>
      </div>
    `;

    const openDebtorsCard = document.getElementById("kpiOpenDebtorsCard");
    if (openDebtorsCard) {
      openDebtorsCard.addEventListener("click", () => {
        state.clientsFilter = "devendo";
        document.querySelectorAll("[data-client-filter]").forEach((b) => b.classList.toggle("active", b.dataset.clientFilter === "devendo"));
        switchAdminTab("clients");
      });
    }
  }

  // ==================== PAINEL ADMIN: TABELA DE ESTOQUE & LOTES ====================
  function renderAdminTable() {
    const tbody = document.getElementById("adminStockTableBody");
    const q = state.adminSearch.trim().toLowerCase();

    const filtered = state.products.filter((p) => {
      const st = getStockStatus(p);
      const exp = getProductWorstExpiry(p);

      if (state.adminStatusFilter === "low" && st.key === "ok") return false;
      if (state.adminStatusFilter === "ok" && st.key !== "ok") return false;
      if (state.adminStatusFilter === "expiring" && exp.key !== "soon" && exp.key !== "expired") return false;

      if (q) {
        const batchStr = (p.batches || []).map((b) => b.code).join(" ");
        const hay = `${p.name} ${p.concentration} ${p.sku} ${batchStr} ${getCategoryLabel(p.category)}`.toLowerCase();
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
        const batches = sortBatchesFEFO(p.batches || []);
        const batchesHtml = batches
          .map((b) => {
            const exp = getExpiryStatus(b.expiry);
            let expTag = `<span style="color: var(--text-muted);">${formatDateBR(b.expiry)}</span>`;
            if (b.qty > 0 && exp.key === "expired") {
              expTag = `<span class="badge badge-out" style="font-size: 0.64rem; padding: 2px 6px;">Vencido ${formatDateBR(b.expiry)}</span>`;
            } else if (b.qty > 0 && exp.key === "soon") {
              expTag = `<span class="badge badge-low" style="font-size: 0.64rem; padding: 2px 6px;">${exp.label}</span>`;
            }
            return `
              <div class="batch-chip-line">
                <strong style="color: ${b.qty > 0 ? "var(--text-primary)" : "var(--text-muted)"};">${escapeHtml(b.code)}</strong>
                <span style="color: var(--gold-300);">(${b.qty}d)</span>
                ${expTag}
                ${b.supplier ? `<span style="font-size: 0.68rem; color: var(--text-muted);">• ${escapeHtml(b.supplier)}</span>` : ""}
              </div>
            `;
          })
          .join("");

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
              <div class="batch-chip-list">
                ${batchesHtml}
              </div>
            </td>
            <td>
              <div class="quick-stock-btns">
                <button class="quick-btn minus" data-quick-dec="${escapeHtml(p.id)}" title="Baixar 1 dose (lote FEFO)">−</button>
                <span class="stock-num">${p.stock}</span>
                <button class="quick-btn plus" data-quick-inc="${escapeHtml(p.id)}" title="Adicionar 1 dose">+</button>
              </div>
              <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 4px;">Mínimo: ${p.minStock} • ${batches.length} ${batches.length === 1 ? "lote" : "lotes"}</div>
              ${
                p.planilhaMeta
                  ? `<div class="planilha-trace-hint">Planilha: +${p.planilhaMeta.purchasedDoses} comp • −${
                      p.planilhaMeta.soldDoses + p.planilhaMeta.donatedDoses + p.planilhaMeta.decidingDoses
                    } saídas${p.planilhaMeta.rawBalance < 0 ? ` <span style="color:#fbbf24;">(dif. ${p.planilhaMeta.rawBalance})</span>` : ""}</div>`
                  : ""
              }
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
                <button class="btn btn-gold btn-sm" data-open-move="${escapeHtml(p.id)}" title="Entrada, novo lote ou saída">Movimentar</button>
                <button class="btn btn-ghost btn-sm" data-open-edit="${escapeHtml(p.id)}">Editar / Lotes</button>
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
      tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 34px; color: var(--text-secondary);">Nenhuma movimentação registrada ainda.</td></tr>`;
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

  // ==================== MOVIMENTAÇÃO POR LOTE ====================
  function quickAdjustStock(productId, delta) {
    const p = state.products.find((item) => item.id === productId);
    if (!p) return;
    normalizeProductBatches(p);

    if (delta < 0) {
      const targetBatch = p.batches.find((b) => b.qty > 0);
      if (!targetBatch) {
        showToast("Estoque já está zerado.");
        return;
      }
      targetBatch.qty = Math.max(0, targetBatch.qty - 1);
      saveProducts();
      addMovement(p, "saida", 1, `Baixa rápida (−1) • Lote ${targetBatch.code}`);
      renderAdminDashboard();
      showToast(`${p.name} (Lote ${targetBatch.code}): saldo ${p.stock} doses.`);
    } else {
      const targetBatch = p.batches[p.batches.length - 1];
      targetBatch.qty += 1;
      saveProducts();
      addMovement(p, "entrada", 1, `Entrada rápida (+1) • Lote ${targetBatch.code}`);
      renderAdminDashboard();
      showToast(`${p.name} (Lote ${targetBatch.code}): saldo ${p.stock} doses.`);
    }
  }

  function refreshMoveBatchOptions() {
    const id = document.getElementById("moveProductId").value;
    const type = document.getElementById("moveType").value;
    const select = document.getElementById("moveBatchSelect");
    const p = state.products.find((item) => item.id === id);
    if (!p) return;

    const batches = sortBatchesFEFO(p.batches || []);
    let opts = batches
      .map((b) => {
        const expTxt = b.expiry ? `Val: ${formatDateBR(b.expiry)}` : "Sem validade";
        return `<option value="${escapeHtml(b.id)}">${escapeHtml(b.code)} — ${b.qty} doses (${expTxt})</option>`;
      })
      .join("");

    if (type === "entrada") {
      opts = `<option value="__NEW__">+ Cadastrar Novo Lote...</option>` + opts;
    }

    select.innerHTML = opts;

    // Para saída, pré-seleciona o primeiro lote FEFO com saldo > 0
    if (type === "saida") {
      const firstAvail = batches.find((b) => b.qty > 0);
      if (firstAvail) select.value = firstAvail.id;
    } else {
      select.value = batches[0] ? batches[0].id : "__NEW__";
    }

    toggleMoveConditionalFields();
  }

  function toggleMoveConditionalFields() {
    const type = document.getElementById("moveType").value;
    const batchVal = document.getElementById("moveBatchSelect").value;
    const isEntrada = type === "entrada";
    const isNewBatch = isEntrada && batchVal === "__NEW__";

    document.getElementById("moveNewBatchCodeWrap").classList.toggle("hidden", !isNewBatch);
    document.getElementById("moveNewBatchExpiryWrap").classList.toggle("hidden", !isNewBatch);

    document.getElementById("moveSupplierWrap").classList.toggle("hidden", !isEntrada);
    document.getElementById("moveUnitCostWrap").classList.toggle("hidden", !isEntrada);
    document.getElementById("moveUpdateCostWrap").classList.toggle("hidden", !isEntrada);

    const isSaida = type === "saida";
    document.getElementById("moveRegisterSaleWrap").classList.toggle("hidden", !isSaida);
    const recordSale = isSaida && document.getElementById("moveAlsoRecordSale").checked;
    const saleType = document.getElementById("moveSaleType").value;
    document.getElementById("moveSaleTypeWrap").classList.toggle("hidden", !recordSale);
    document.getElementById("moveSalePriceWrap").classList.toggle("hidden", !recordSale || saleType !== "venda");
    document.getElementById("moveSalePaymentWrap").classList.toggle("hidden", !recordSale || saleType !== "venda");
    const statusWrap = document.getElementById("moveSaleStatusWrap");
    if (statusWrap) statusWrap.classList.toggle("hidden", !recordSale || saleType !== "venda");
  }

  function openMoveModal(productId) {
    const p = state.products.find((item) => item.id === productId);
    if (!p) return;
    normalizeProductBatches(p);
    document.getElementById("moveProductId").value = p.id;
    document.getElementById("moveModalTitle").textContent = p.name;
    document.getElementById("moveModalSub").textContent = `${p.concentration} • Estoque total: ${p.stock} doses em ${p.batches.length} ${p.batches.length === 1 ? "lote" : "lotes"}`;
    document.getElementById("moveQty").value = "1";
    document.getElementById("moveNote").value = "";
    document.getElementById("moveType").value = "saida";
    document.getElementById("moveAlsoRecordSale").checked = true;
    document.getElementById("moveSaleType").value = "venda";
    document.getElementById("moveSaleUnitPrice").value = p.salePrice || 0;
    document.getElementById("moveSupplier").value = (p.batches[0] && p.batches[0].supplier) || "";
    document.getElementById("moveUnitCost").value = Number(p.costPrice || 0).toFixed(2);
    document.getElementById("moveUpdateProductCost").checked = true;
    document.getElementById("moveNewBatchCode").value = "";
    document.getElementById("moveNewBatchExpiry").value = "";

    refreshMoveBatchOptions();
    document.getElementById("moveStockModal").classList.remove("hidden");
  }

  // ==================== ENTRADA DE PRODUTOS (FORNECEDOR & CUSTO) ====================
  function openEntryModal(preselectProductId) {
    const prodSel = document.getElementById("entryProductSelect");
    prodSel.innerHTML = state.products
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.concentration)}) — Estoque: ${p.stock}d</option>`)
      .join("");
    if (preselectProductId) prodSel.value = preselectProductId;

    document.getElementById("entryDate").value = getTodayISO();
    document.getElementById("entrySupplier").value = "";
    document.getElementById("entryQty").value = "10";
    document.getElementById("entryInvoice").value = "";
    document.getElementById("entryNotes").value = "";
    document.getElementById("entryNewBatchCode").value = "";
    document.getElementById("entryNewBatchExpiry").value = addDaysISO(getTodayISO(), 365);
    document.getElementById("entryUpdateCostCheck").checked = true;

    syncEntryProductFields();
    document.getElementById("entryModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("entrySupplier").focus(), 60);
  }

  function syncEntryProductFields() {
    const prodId = document.getElementById("entryProductSelect").value;
    const p = state.products.find((i) => i.id === prodId);
    if (!p) return;
    normalizeProductBatches(p);
    document.getElementById("entryUnitCost").value = Number(p.costPrice || 0).toFixed(2);

    const batchSel = document.getElementById("entryBatchSelect");
    const opts = p.batches
      .map((b) => `<option value="${escapeHtml(b.id)}">Somar no lote ${escapeHtml(b.code)} (${b.qty}d • Val ${formatDateBR(b.expiry)})</option>`)
      .join("");
    batchSel.innerHTML = `<option value="__NEW__">+ Cadastrar Novo Lote...</option>` + opts;
    batchSel.value = "__NEW__";
    toggleEntryNewBatchFields();
    updateEntryTotalDisplay();
  }

  function toggleEntryNewBatchFields() {
    const isNew = document.getElementById("entryBatchSelect").value === "__NEW__";
    document.getElementById("entryNewBatchCodeWrap").classList.toggle("hidden", !isNew);
    document.getElementById("entryNewBatchExpiryWrap").classList.toggle("hidden", !isNew);
  }

  function updateEntryTotalDisplay() {
    const qty = Math.max(0, parseInt(document.getElementById("entryQty").value, 10) || 0);
    const unit = Math.max(0, parseFloat(document.getElementById("entryUnitCost").value) || 0);
    document.getElementById("entryTotalDisplay").textContent = formatCurrency(qty * unit);
  }

  function recordEntryTransaction({ date, supplier, productId, batchId, newBatchCode, newBatchExpiry, qty, unitCost, updateProductCost, invoice, notes }) {
    const p = state.products.find((i) => i.id === productId);
    if (!p) return false;
    normalizeProductBatches(p);

    const cleanSupplier = String(supplier || "").trim() || "Fornecedor não informado";
    const numQty = Math.max(1, parseInt(qty, 10) || 1);
    const numCost = Math.max(0, parseFloat(unitCost) || 0);
    let targetBatch = null;

    if (batchId === "__NEW__") {
      const code = String(newBatchCode || "").trim();
      if (!code) {
        showToast("Informe o código do novo lote.");
        return false;
      }
      targetBatch = {
        id: "bat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        code,
        expiry: newBatchExpiry || "",
        qty: numQty,
        supplier: cleanSupplier,
        unitCost: numCost
      };
      p.batches.push(targetBatch);
    } else {
      targetBatch = p.batches.find((b) => b.id === batchId) || p.batches[0];
      targetBatch.qty += numQty;
      targetBatch.supplier = cleanSupplier;
      targetBatch.unitCost = numCost;
    }

    if (updateProductCost && numCost > 0) {
      p.costPrice = numCost;
    }

    normalizeProductBatches(p);
    saveProducts();

    const entryRecord = {
      id: "ent_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      date: date || getTodayISO(),
      timestamp: new Date().toLocaleString("pt-BR"),
      supplier: cleanSupplier,
      productId: p.id,
      productName: p.name,
      concentration: p.concentration,
      batchId: targetBatch.id,
      batchCode: targetBatch.code,
      batchExpiry: targetBatch.expiry || "",
      qty: numQty,
      unitCost: numCost,
      totalCost: numQty * numCost,
      invoice: String(invoice || "").trim(),
      notes: String(notes || "").trim()
    };

    state.entries.unshift(entryRecord);
    saveEntries();

    const extraInfo = [
      `Fornecedor: ${cleanSupplier}`,
      `Lote ${targetBatch.code}`,
      `Custo: ${formatCurrency(numCost)}/un (Total ${formatCurrency(entryRecord.totalCost)})`,
      entryRecord.invoice ? `NF: ${entryRecord.invoice}` : "",
      entryRecord.notes
    ]
      .filter(Boolean)
      .join(" • ");

    addMovement(p, "entrada", numQty, extraInfo);
    return true;
  }

  function refundEntry(entryId) {
    const idx = state.entries.findIndex((e) => e.id === entryId);
    if (idx === -1) return;
    const ent = state.entries[idx];
    if (!confirm(`Deseja estornar a entrada de ${ent.qty}x ${ent.productName} (${ent.supplier} — ${formatCurrency(ent.totalCost)})?`)) return;

    const p = state.products.find((i) => i.id === ent.productId);
    if (p) {
      normalizeProductBatches(p);
      const batch = p.batches.find((b) => b.id === ent.batchId) || p.batches.find((b) => b.code === ent.batchCode);
      if (batch) {
        batch.qty = Math.max(0, batch.qty - Number(ent.qty || 0));
        normalizeProductBatches(p);
        saveProducts();
        addMovement(p, "ajuste", ent.qty, `Estorno de entrada (${ent.supplier}) • Lote ${batch.code}`);
      }
    }

    state.entries.splice(idx, 1);
    saveEntries();
    renderAdminDashboard();
    showToast("Entrada estornada e estoque ajustado!");
  }

  // ==================== EDITOR DE MÚLTIPLOS LOTES NO MODAL DE PRODUTO ====================
  function updateEditTotalStockDisplay() {
    const rows = document.querySelectorAll("#editBatchesContainer .batch-row");
    let total = 0;
    rows.forEach((row) => {
      total += Math.max(0, parseInt(row.querySelector(".batch-qty-input").value, 10) || 0);
    });
    document.getElementById("editTotalStockDisplay").textContent = `${total} ${total === 1 ? "dose" : "doses"}`;
  }

  function appendBatchRow(batch) {
    const container = document.getElementById("editBatchesContainer");
    const row = document.createElement("div");
    row.className = "batch-row";
    row.dataset.batchId = batch.id || `bat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    row.innerHTML = `
      <input type="text" class="form-control batch-code-input" placeholder="Código do Lote" value="${escapeHtml(batch.code || "")}" required />
      <input type="date" class="form-control batch-expiry-input" value="${escapeHtml(batch.expiry || "")}" />
      <input type="number" class="form-control batch-qty-input" min="0" placeholder="Qtd" value="${Number(batch.qty || 0)}" required />
      <button type="button" class="btn btn-danger btn-sm remove-batch-btn" title="Remover lote" style="padding: 7px 10px;">✕</button>
    `;
    container.appendChild(row);
    updateEditTotalStockDisplay();
  }

  function openEditModal(productId) {
    const catSelect = document.getElementById("editCategory");
    catSelect.innerHTML = CATEGORIES.filter((c) => c.id !== "todos")
      .map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`)
      .join("");

    const delBtn = document.getElementById("deleteProductBtn");
    const batchesContainer = document.getElementById("editBatchesContainer");
    batchesContainer.innerHTML = "";

    if (!productId) {
      document.getElementById("editModalHeading").textContent = "Cadastrar Novo Protocolo";
      document.getElementById("editId").value = "";
      document.getElementById("editName").value = "";
      document.getElementById("editConcentration").value = "";
      document.getElementById("editSku").value = `ICSM-${String(state.products.length + 1).padStart(3, "0")}`;
      document.getElementById("editCategory").value = "vitaminas";
      document.getElementById("editMinStock").value = "5";
      document.getElementById("editCost").value = "0";
      document.getElementById("editSale").value = "0";
      setShowPriceToggleUI(state.settings.showPrices);
      document.getElementById("editTagline").value = "";
      document.getElementById("editBenefits").value = "";
      document.getElementById("editImageCurrent").value = "assets/img/capa-suplementacao.jpg";
      document.getElementById("editImageFile").value = "";
      appendBatchRow({ code: `LT-${new Date().getFullYear()}A01`, expiry: addDaysISO(getTodayISO(), 365), qty: 10 });
      delBtn.classList.add("hidden");
    } else {
      const p = state.products.find((item) => item.id === productId);
      if (!p) return;
      normalizeProductBatches(p);
      document.getElementById("editModalHeading").textContent = `Editar — ${p.name}`;
      document.getElementById("editId").value = p.id;
      document.getElementById("editName").value = p.name;
      document.getElementById("editConcentration").value = p.concentration;
      document.getElementById("editSku").value = p.sku || "";
      document.getElementById("editCategory").value = p.category || "vitaminas";
      document.getElementById("editMinStock").value = p.minStock;
      document.getElementById("editCost").value = p.costPrice || 0;
      document.getElementById("editSale").value = p.salePrice || 0;
      setShowPriceToggleUI(shouldShowPrice(p));
      document.getElementById("editTagline").value = p.tagline || "";
      document.getElementById("editBenefits").value = (p.benefits || [])
        .map((b) => `${b.title} | ${b.desc}`)
        .join("\n");
      document.getElementById("editImageCurrent").value = p.image || "assets/img/capa-suplementacao.jpg";
      document.getElementById("editImageFile").value = "";
      p.batches.forEach((b) => appendBatchRow(b));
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

    const batchRows = Array.from(document.querySelectorAll("#editBatchesContainer .batch-row"));
    const batches = batchRows
      .map((row, idx) => ({
        id: row.dataset.batchId || `bat_${Date.now()}_${idx}`,
        code: row.querySelector(".batch-code-input").value.trim() || `LOTE-${idx + 1}`,
        expiry: row.querySelector(".batch-expiry-input").value,
        qty: Math.max(0, parseInt(row.querySelector(".batch-qty-input").value, 10) || 0)
      }))
      .filter((b) => b.code);

    if (batches.length === 0) {
      showToast("Adicione pelo menos 1 lote para este protocolo.");
      return;
    }

    const totalStock = batches.reduce((s, b) => s + b.qty, 0);

    const payload = {
      name: document.getElementById("editName").value.trim(),
      concentration: document.getElementById("editConcentration").value.trim(),
      sku: document.getElementById("editSku").value.trim() || "ICSM-NEW",
      category: document.getElementById("editCategory").value,
      stock: totalStock,
      minStock: Math.max(0, parseInt(document.getElementById("editMinStock").value, 10) || 0),
      batches,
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
        state.products[idx] = normalizeProductBatches({ ...state.products[idx], ...payload });
        if (oldStock !== payload.stock) {
          addMovement(
            state.products[idx],
            "ajuste",
            Math.abs(payload.stock - oldStock),
            `Ajuste de lotes (${batches.length} lotes): de ${oldStock} para ${payload.stock} doses`
          );
        }
      }
      showToast(`Protocolo "${payload.name}" atualizado (${batches.length} ${batches.length === 1 ? "lote" : "lotes"})!`);
    } else {
      const newProd = normalizeProductBatches({
        id: "prod_" + Date.now(),
        highlights: benefits.slice(0, 4).map((b) => b.title),
        visible: true,
        featured: false,
        ...payload
      });
      state.products.unshift(newProd);
      addMovement(newProd, "entrada", newProd.stock, `Cadastro inicial (${batches.length} ${batches.length === 1 ? "lote" : "lotes"})`);
      showToast(`Protocolo "${payload.name}" cadastrado com sucesso!`);
    }

    saveProducts();
    document.getElementById("editProductModal").classList.add("hidden");
    renderAdminDashboard();
  }

  // ==================== GERADOR DE ORÇAMENTO EM PAPEL TIMBRADO ====================
  function populateQuoteProductSelect() {
    const sel = document.getElementById("quoteProductSelect");
    if (!sel) return;
    sel.innerHTML = state.products
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.concentration)}) — ${formatCurrency(p.salePrice)}</option>`)
      .join("");
    syncQuoteUnitPrice();
  }

  function syncQuoteUnitPrice() {
    const sel = document.getElementById("quoteProductSelect");
    if (!sel || !sel.value) return;
    const p = state.products.find((i) => i.id === sel.value);
    if (p) {
      document.getElementById("quoteItemPrice").value = Number(p.salePrice || 0).toFixed(2);
    }
  }

  function renderQuoteDraft() {
    const list = document.getElementById("quoteDraftItemsList");
    const discount = Math.max(0, parseFloat(document.getElementById("quoteDiscount").value) || 0);
    const subtotal = state.quoteDraftItems.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    const total = Math.max(0, subtotal - discount);

    document.getElementById("quoteDraftTotal").textContent = formatCurrency(total);

    if (state.quoteDraftItems.length === 0) {
      list.innerHTML = `<div style="text-align: center; padding: 18px; color: var(--text-muted); font-size: 0.84rem; border: 1px dashed var(--gold-border); border-radius: 12px;">Nenhum protocolo adicionado ainda. Escolha acima e clique em "+ Adicionar".</div>`;
      return;
    }

    list.innerHTML = state.quoteDraftItems
      .map(
        (item, idx) => `
      <div class="draft-item-row">
        <div>
          <strong style="color: var(--text-primary);">${escapeHtml(item.name)}</strong>
          <span style="font-size: 0.76rem; color: var(--gold-300); display: block;">${escapeHtml(item.concentration)} • ${item.qty}x ${formatCurrency(item.unitPrice)}</span>
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <strong style="color: var(--gold-200);">${formatCurrency(item.qty * item.unitPrice)}</strong>
          <button type="button" style="color: #f87171; padding: 4px 6px;" data-remove-quote-item="${idx}" title="Remover">✕</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  function generateQuote() {
    const clientName = document.getElementById("quoteClientName").value.trim();
    if (!clientName) {
      showToast("Informe o nome do paciente/cliente para gerar o orçamento.");
      document.getElementById("quoteClientName").focus();
      return;
    }
    if (state.quoteDraftItems.length === 0) {
      showToast("Adicione pelo menos 1 protocolo ao orçamento.");
      return;
    }

    const clientPhone = document.getElementById("quoteClientPhone").value.trim();
    const validityDays = Math.max(1, parseInt(document.getElementById("quoteValidityDays").value, 10) || 7);
    const payment = document.getElementById("quotePayment").value.trim() || "Pix, Dinheiro ou Cartão";
    const discount = Math.max(0, parseFloat(document.getElementById("quoteDiscount").value) || 0);
    const notes =
      document.getElementById("quoteNotes").value.trim() ||
      "Protocolo personalizado elaborado após avaliação clínica. Sujeito à disponibilidade de agenda e acompanhamento farmacêutico.";

    const subtotal = state.quoteDraftItems.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    const total = Math.max(0, subtotal - discount);
    const todayIso = getTodayISO();
    const validUntil = addDaysISO(todayIso, validityDays);
    const nextNum = String(state.quotes.length + 1).padStart(3, "0");

    const quote = {
      id: "orc_" + Date.now(),
      number: `ORC-${todayIso.slice(0, 4)}-${nextNum}`,
      date: todayIso,
      validUntil,
      validityDays,
      clientName,
      clientPhone,
      payment,
      notes,
      items: structuredClone(state.quoteDraftItems),
      subtotal,
      discount,
      total,
      status: "aberto"
    };

    state.quotes.unshift(quote);
    if (state.quotes.length > 200) state.quotes = state.quotes.slice(0, 200);
    saveQuotes();
    renderSavedQuotes();
    openQuotePaperModal(quote);
    showToast(`Orçamento ${quote.number} gerado com sucesso!`);
  }

  function renderSavedQuotes() {
    const box = document.getElementById("savedQuotesList");
    if (!box) return;
    if (state.quotes.length === 0) {
      box.innerHTML = `<div style="text-align: center; padding: 30px 14px; color: var(--text-muted); font-size: 0.84rem;">Nenhum orçamento gerado ainda.</div>`;
      return;
    }

    box.innerHTML = state.quotes
      .map(
        (q) => `
      <div class="saved-quote-card">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
          <strong style="color: var(--gold-200); font-size: 0.86rem;">${escapeHtml(q.number)}</strong>
          <span class="badge ${q.status === "aprovado" ? "badge-available" : "badge-cat"}" style="font-size: 0.66rem;">
            ${q.status === "aprovado" ? "✓ Aprovado / Baixado" : "Em aberto"}
          </span>
        </div>
        <div>
          <strong style="display: block; font-size: 0.92rem;">${escapeHtml(q.clientName)}</strong>
          <span style="font-size: 0.76rem; color: var(--text-secondary);">
            ${formatDateBR(q.date)} • ${q.items.length} ${q.items.length === 1 ? "protocolo" : "protocolos"} • <strong style="color: var(--gold-200);">${formatCurrency(q.total)}</strong>
          </span>
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <button type="button" class="btn btn-gold btn-sm" data-view-quote="${escapeHtml(q.id)}">📄 Abrir Papel</button>
          ${q.status !== "aprovado" ? `<button type="button" class="btn btn-outline btn-sm" data-approve-quote="${escapeHtml(q.id)}">✅ Dar Baixa</button>` : ""}
          <button type="button" class="btn btn-danger btn-sm" data-del-quote="${escapeHtml(q.id)}">Excluir</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  function openQuotePaperModal(quote) {
    bypassPrivacyMask = true;
    try {
      return _openQuotePaperModalInner(quote);
    } finally {
      bypassPrivacyMask = false;
    }
  }

  function _openQuotePaperModalInner(quote) {
    state.activeQuotePaper = quote;
    const doc = document.getElementById("quotePaperDocument");

    const rowsHtml = quote.items
      .map(
        (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>
          <strong>${escapeHtml(item.name)}</strong><br />
          <span style="font-size: 0.76rem; color: #6e5f44;">${escapeHtml(item.concentration)}</span>
        </td>
        <td style="text-align: center; font-weight: 700;">${item.qty}</td>
        <td style="text-align: right;">${formatCurrency(item.unitPrice)}</td>
        <td style="text-align: right; font-weight: 700;">${formatCurrency(item.qty * item.unitPrice)}</td>
      </tr>
    `
      )
      .join("");

    doc.innerHTML = `
      <div class="qp-header">
        <div class="qp-brand">
          <svg width="52" height="58" viewBox="0 0 100 110" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polygon points="50,4 94,29 94,81 50,106 6,81 6,29" stroke="#E5BF60" stroke-width="4" fill="#0B0B0F" />
            <polygon points="50,12 87,33 87,77 50,98 13,77 13,33" stroke="#E5BF60" stroke-width="1.5" stroke-opacity="0.55" fill="none" />
            <text x="50" y="65" text-anchor="middle" fill="#F3D78A" font-family="Cinzel, serif" font-size="27" font-weight="800">ICSM</text>
          </svg>
          <div>
            <div class="qp-doctor-name">${escapeHtml(CLINIC.doctorName)}</div>
            <div class="qp-doctor-sub">${escapeHtml(CLINIC.title)} • ${escapeHtml(CLINIC.crf)} | ${escapeHtml(CLINIC.rqe)}</div>
            <div class="qp-doctor-sub">WhatsApp: ${escapeHtml(CLINIC.whatsappDisplay)} • Instagram: ${escapeHtml(CLINIC.instagramHandle)}</div>
          </div>
        </div>
        <div class="qp-doc-badge">
          <strong>ORÇAMENTO CLÍNICO</strong>
          <span>Nº ${escapeHtml(quote.number)}</span>
        </div>
      </div>

      <div class="qp-body">
        <div class="qp-meta-grid">
          <div class="qp-meta-item">
            <span>Paciente / Cliente</span>
            <strong>${escapeHtml(quote.clientName)}</strong>
          </div>
          <div class="qp-meta-item">
            <span>Data de Emissão</span>
            <strong>${formatDateBR(quote.date)}</strong>
          </div>
          <div class="qp-meta-item">
            <span>Válido Até</span>
            <strong>${formatDateBR(quote.validUntil)} (${quote.validityDays} dias)</strong>
          </div>
        </div>

        <table class="qp-table">
          <thead>
            <tr>
              <th style="width: 40px;">#</th>
              <th>Protocolo / Suplementação Injetável</th>
              <th style="text-align: center; width: 70px;">Qtd</th>
              <th style="text-align: right; width: 120px;">Valor Unit.</th>
              <th style="text-align: right; width: 125px;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="qp-totals">
          <div class="qp-total-line">
            <span>Subtotal</span>
            <strong>${formatCurrency(quote.subtotal)}</strong>
          </div>
          ${
            quote.discount > 0
              ? `<div class="qp-total-line" style="color: #15803d;">
                  <span>Desconto Especial</span>
                  <strong>− ${formatCurrency(quote.discount)}</strong>
                </div>`
              : ""
          }
          <div class="qp-total-final">
            <span>VALOR TOTAL</span>
            <span style="color: #8f6716;">${formatCurrency(quote.total)}</span>
          </div>
        </div>

        <div class="qp-notes-box">
          <div><strong>Condições de Pagamento:</strong> ${escapeHtml(quote.payment)}</div>
          <div style="margin-top: 6px;"><strong>Observações Clínicas:</strong> ${escapeHtml(quote.notes)}</div>
        </div>

        <div class="qp-footer">
          <div style="font-size: 0.76rem; color: #6e5f44; max-width: 380px;">
            <strong>Cuide do seu corpo de dentro pra fora.</strong><br />
            Com ciência, segurança e resultados reais.<br />
            Atendimento via WhatsApp: ${escapeHtml(CLINIC.whatsappDisplay)}
          </div>
          <div class="qp-signature">
            <div class="qp-signature-line">${escapeHtml(CLINIC.doctorName)}</div>
            <span>${escapeHtml(CLINIC.title)} • ${escapeHtml(CLINIC.crf)} | ${escapeHtml(CLINIC.rqe)}</span>
          </div>
        </div>
      </div>
    `;

    document.getElementById("quotePaperModal").classList.remove("hidden");
  }

  // ==================== GERAR IMAGEM PNG HD DO PAPEL TIMBRADO (CANVAS 2D) ====================
  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || "").split(/\s+/);
    let line = "";
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  async function downloadOrShareQuotePNG(quote) {
    bypassPrivacyMask = true;
    try {
      return await _downloadOrShareQuotePNGInner(quote);
    } finally {
      bypassPrivacyMask = false;
    }
  }

  async function _downloadOrShareQuotePNGInner(quote) {
    if (!quote) return;
    const W = 1240;
    const rowHeight = 74;
    const baseHeight = 960 + quote.items.length * rowHeight;
    const H = Math.max(1380, baseHeight);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Fundo marfim elegante
    ctx.fillStyle = "#FDFBF6";
    ctx.fillRect(0, 0, W, H);

    // Moldura dourada externa
    ctx.strokeStyle = "#C99A32";
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.strokeStyle = "rgba(201,154,50,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    // Cabeçalho Obsidian + Dourado
    const grad = ctx.createLinearGradient(0, 0, W, 230);
    grad.addColorStop(0, "#0B0B0F");
    grad.addColorStop(1, "#1C1710");
    ctx.fillStyle = grad;
    ctx.fillRect(24, 24, W - 48, 215);

    ctx.fillStyle = "#D4A644";
    ctx.fillRect(24, 237, W - 48, 6);

    // Hexágono ICSM
    const cx = 115, cy = 132, r = 52;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + r * Math.cos(ang);
      const py = cy + r * Math.sin(ang);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#09090D";
    ctx.fill();
    ctx.strokeStyle = "#E9C46A";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#F5DC93";
    ctx.font = "bold 28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("ICSM", cx, cy + 10);

    // Dados do Dr. Italo
    ctx.textAlign = "left";
    ctx.fillStyle = "#F6DE97";
    ctx.font = "bold 32px Georgia, serif";
    ctx.fillText(CLINIC.doctorName.toUpperCase(), 190, 108);

    ctx.fillStyle = "#DFD5BF";
    ctx.font = "600 20px Arial, sans-serif";
    ctx.fillText(`${CLINIC.title}  •  ${CLINIC.crf}  |  ${CLINIC.rqe}`, 190, 144);
    ctx.fillStyle = "#C7B899";
    ctx.font = "500 18px Arial, sans-serif";
    ctx.fillText(`WhatsApp: ${CLINIC.whatsappDisplay}   •   Instagram: ${CLINIC.instagramHandle}`, 190, 176);

    // Selo Orçamento à direita
    ctx.textAlign = "right";
    ctx.fillStyle = "#F3D78A";
    ctx.font = "bold 28px Georgia, serif";
    ctx.fillText("ORÇAMENTO", W - 70, 118);
    ctx.fillStyle = "#DDD2BC";
    ctx.font = "600 20px Arial, sans-serif";
    ctx.fillText(`Nº ${quote.number}`, W - 70, 152);

    // Bloco Meta do Paciente
    ctx.textAlign = "left";
    ctx.fillStyle = "#F5EFE0";
    ctx.fillRect(70, 278, W - 140, 102);
    ctx.strokeStyle = "#E0CCA0";
    ctx.lineWidth = 2;
    ctx.strokeRect(70, 278, W - 140, 102);

    ctx.fillStyle = "#856E42";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.fillText("PACIENTE / CLIENTE", 96, 312);
    ctx.fillText("DATA DE EMISSÃO", 620, 312);
    ctx.fillText("VÁLIDO ATÉ", 910, 312);

    ctx.fillStyle = "#1C1914";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText(quote.clientName.slice(0, 34), 96, 350);
    ctx.fillText(formatDateBR(quote.date), 620, 350);
    ctx.fillText(formatDateBR(quote.validUntil), 910, 350);

    // Cabeçalho da Tabela
    let y = 415;
    ctx.fillStyle = "#171513";
    ctx.fillRect(70, y, W - 140, 50);

    ctx.fillStyle = "#F3D78A";
    ctx.font = "bold 16px Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("#", 92, y + 31);
    ctx.fillText("PROTOCOLO / SUPLEMENTAÇÃO INJETÁVEL", 140, y + 31);
    ctx.textAlign = "center";
    ctx.fillText("QTD", 760, y + 31);
    ctx.textAlign = "right";
    ctx.fillText("VALOR UNIT.", 960, y + 31);
    ctx.fillText("SUBTOTAL", W - 92, y + 31);

    y += 50;

    // Linhas dos itens
    quote.items.forEach((item, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? "#FFFFFF" : "#FAF5E8";
      ctx.fillRect(70, y, W - 140, rowHeight);

      ctx.strokeStyle = "#E8DEC4";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(70, y + rowHeight);
      ctx.lineTo(W - 70, y + rowHeight);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#7D6942";
      ctx.font = "bold 20px Arial, sans-serif";
      ctx.fillText(String(idx + 1), 92, y + 43);

      ctx.fillStyle = "#1C1914";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.fillText(item.name.slice(0, 40), 140, y + 34);

      ctx.fillStyle = "#756547";
      ctx.font = "500 17px Arial, sans-serif";
      ctx.fillText(String(item.concentration || "").slice(0, 48), 140, y + 58);

      ctx.textAlign = "center";
      ctx.fillStyle = "#1C1914";
      ctx.font = "bold 21px Arial, sans-serif";
      ctx.fillText(String(item.qty), 760, y + 44);

      ctx.textAlign = "right";
      ctx.font = "500 20px Arial, sans-serif";
      ctx.fillText(formatCurrency(item.unitPrice), 960, y + 44);

      ctx.font = "bold 21px Arial, sans-serif";
      ctx.fillText(formatCurrency(item.qty * item.unitPrice), W - 92, y + 44);

      y += rowHeight;
    });

    // Caixa de Totais
    y += 28;
    const totBoxW = 420;
    const totBoxX = W - 70 - totBoxW;
    const totBoxH = quote.discount > 0 ? 150 : 114;

    ctx.fillStyle = "#F5EFE0";
    ctx.fillRect(totBoxX, y, totBoxW, totBoxH);
    ctx.strokeStyle = "#D4A644";
    ctx.lineWidth = 2;
    ctx.strokeRect(totBoxX, y, totBoxW, totBoxH);

    let ty = y + 36;
    ctx.textAlign = "left";
    ctx.fillStyle = "#4F4432";
    ctx.font = "600 20px Arial, sans-serif";
    ctx.fillText("Subtotal:", totBoxX + 24, ty);
    ctx.textAlign = "right";
    ctx.fillText(formatCurrency(quote.subtotal), totBoxX + totBoxW - 24, ty);

    if (quote.discount > 0) {
      ty += 34;
      ctx.textAlign = "left";
      ctx.fillStyle = "#15803D";
      ctx.fillText("Desconto:", totBoxX + 24, ty);
      ctx.textAlign = "right";
      ctx.fillText("− " + formatCurrency(quote.discount), totBoxX + totBoxW - 24, ty);
    }

    ty += 16;
    ctx.strokeStyle = "#C99A32";
    ctx.beginPath();
    ctx.moveTo(totBoxX + 20, ty);
    ctx.lineTo(totBoxX + totBoxW - 20, ty);
    ctx.stroke();

    ty += 38;
    ctx.textAlign = "left";
    ctx.fillStyle = "#16130E";
    ctx.font = "bold 24px Georgia, serif";
    ctx.fillText("TOTAL:", totBoxX + 24, ty);
    ctx.textAlign = "right";
    ctx.fillStyle = "#8F6716";
    ctx.font = "bold 28px Arial, sans-serif";
    ctx.fillText(formatCurrency(quote.total), totBoxX + totBoxW - 24, ty);

    // Observações e Condições
    y += totBoxH + 34;
    ctx.fillStyle = "#F8F3E6";
    ctx.fillRect(70, y, W - 140, 145);
    ctx.fillStyle = "#C99A32";
    ctx.fillRect(70, y, 6, 145);

    ctx.textAlign = "left";
    ctx.fillStyle = "#3B3224";
    ctx.font = "bold 19px Arial, sans-serif";
    ctx.fillText(`Condições de Pagamento: ${quote.payment}`, 96, y + 36);
    ctx.font = "500 18px Arial, sans-serif";
    wrapCanvasText(ctx, `Observações: ${quote.notes}`, 96, y + 72, W - 190, 26);

    // Rodapé e Assinatura
    const footY = H - 145;
    ctx.strokeStyle = "#E2D3B0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(70, footY);
    ctx.lineTo(W - 70, footY);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#6E5F44";
    ctx.font = "bold 19px Georgia, serif";
    ctx.fillText("Cuide do seu corpo de dentro pra fora.", 70, footY + 42);
    ctx.font = "500 17px Arial, sans-serif";
    ctx.fillText(`Com ciência, segurança e resultados reais  •  WhatsApp ${CLINIC.whatsappDisplay}`, 70, footY + 72);

    // Assinatura à direita
    ctx.strokeStyle = "#7C6841";
    ctx.beginPath();
    ctx.moveTo(W - 430, footY + 52);
    ctx.lineTo(W - 70, footY + 52);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#1C1914";
    ctx.font = "bold 17px Georgia, serif";
    ctx.fillText(CLINIC.doctorName, W - 250, footY + 76);
    ctx.fillStyle = "#6E5F44";
    ctx.font = "500 15px Arial, sans-serif";
    ctx.fillText(`${CLINIC.title} • ${CLINIC.crf} | ${CLINIC.rqe}`, W - 250, footY + 98);

    const fileName = `orcamento-${quote.number.toLowerCase()}-${quote.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], fileName, { type: "image/png" });

      // No celular: compartilha direto para o WhatsApp via Web Share API!
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `Orçamento ${quote.number} — ${CLINIC.doctorName}`,
            text: `Olá ${quote.clientName}! Segue seu orçamento de Suplementação Injetável com o ${CLINIC.doctorName}.`
          });
          showToast("Orçamento pronto para compartilhar!");
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }

      // Fallback (PC ou navegador sem Web Share de arquivo): baixa o PNG em alta definição
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Imagem PNG do orçamento baixada! É só enviar no WhatsApp do cliente.");
    }, "image/png");
  }

  function sendQuoteTextWhatsApp(quote) {
    if (!quote) return;
    const phone = cleanPhone(quote.clientPhone);
    const lines = [
      `Olá *${quote.clientName}*!`,
      `Segue seu *Orçamento de Suplementação Injetável* (${quote.number}) preparado pelo *${CLINIC.doctorName}* (${CLINIC.crf}):`,
      ""
    ];
    quote.items.forEach((item, idx) => {
      lines.push(`${idx + 1}. *${item.name}* (${item.concentration}) — ${item.qty}x ${formatMoneyRaw(item.unitPrice)} = *${formatMoneyRaw(item.qty * item.unitPrice)}*`);
    });
    lines.push("");
    if (quote.discount > 0) {
      lines.push(`Subtotal: ${formatMoneyRaw(quote.subtotal)}`);
      lines.push(`Desconto especial: − ${formatMoneyRaw(quote.discount)}`);
    }
    lines.push(`*VALOR TOTAL: ${formatMoneyRaw(quote.total)}*`);
    lines.push(`Condições: ${quote.payment}`);
    lines.push(`Válido até: ${formatDateBR(quote.validUntil)}`);
    if (quote.notes) lines.push("", `_${quote.notes}_`);

    const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
    window.open(`${base}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  }

  // ==================== SAÍDAS DE MERCADORIA & RELATÓRIO DE VENDAS ====================
  function openSaleModal(prefillQuote) {
    state.saleDraftItems = [];
    document.getElementById("saleClientName").value = prefillQuote ? prefillQuote.clientName : "";
    document.getElementById("saleDate").value = getTodayISO();
    document.getElementById("saleType").value = "venda";
    document.getElementById("salePayment").value = "Pix";
    document.getElementById("saleDiscount").value = prefillQuote ? Number(prefillQuote.discount || 0) : "0";
    document.getElementById("salePaymentStatus").value = "pago";
    document.getElementById("salePaidAmount").value = "0";
    document.getElementById("saleNotes").value = prefillQuote ? `Ref. Orçamento ${prefillQuote.number}` : "";
    document.getElementById("saleModal").dataset.sourceQuoteId = prefillQuote ? prefillQuote.id : "";

    populateSaleProductSelect();

    if (prefillQuote && Array.isArray(prefillQuote.items)) {
      prefillQuote.items.forEach((qItem) => {
        const prod = state.products.find((p) => p.id === qItem.productId);
        if (!prod) return;
        normalizeProductBatches(prod);
        const batch = prod.batches.find((b) => b.qty >= qItem.qty) || prod.batches.find((b) => b.qty > 0) || prod.batches[0];
        state.saleDraftItems.push({
          productId: prod.id,
          name: prod.name,
          concentration: prod.concentration,
          batchId: batch ? batch.id : "",
          batchCode: batch ? batch.code : "—",
          qty: qItem.qty,
          unitCost: Number(prod.costPrice || 0),
          unitPrice: Number(qItem.unitPrice || prod.salePrice || 0)
        });
      });
    }

    renderSaleDraft();
    document.getElementById("saleModal").classList.remove("hidden");
  }

  function populateSaleProductSelect() {
    const sel = document.getElementById("saleProductSelect");
    if (!sel) return;
    sel.innerHTML = state.products
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${p.stock} doses)</option>`)
      .join("");
    syncSaleBatchAndPrice();
  }

  function syncSaleBatchAndPrice() {
    const prodId = document.getElementById("saleProductSelect").value;
    const batchSel = document.getElementById("saleBatchSelect");
    const p = state.products.find((i) => i.id === prodId);
    if (!p) return;
    normalizeProductBatches(p);
    batchSel.innerHTML = p.batches
      .map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.code)} (${b.qty}d • Val ${formatDateBR(b.expiry)})</option>`)
      .join("");
    const firstAvail = p.batches.find((b) => b.qty > 0);
    if (firstAvail) batchSel.value = firstAvail.id;

    const saleType = document.getElementById("saleType").value;
    document.getElementById("saleItemPrice").value = saleType === "venda" ? Number(p.salePrice || 0).toFixed(2) : "0.00";
    syncSalePaymentFields(false);
  }

  function syncSalePaymentFields(fromPaidInput) {
    const saleType = document.getElementById("saleType").value;
    const isSale = saleType === "venda";
    const statusWrap = document.getElementById("salePayStatusWrap");
    const paidWrap = document.getElementById("salePaidAmountWrap");
    const pendWrap = document.getElementById("salePendingSummaryWrap");
    if (statusWrap) statusWrap.classList.toggle("hidden", !isSale);
    if (paidWrap) paidWrap.classList.toggle("hidden", !isSale);
    if (pendWrap) pendWrap.classList.toggle("hidden", !isSale);
    if (!isSale) return;

    const discount = Math.max(0, parseFloat(document.getElementById("saleDiscount").value) || 0);
    const subtotal = state.saleDraftItems.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    const total = Math.max(0, subtotal - discount);

    const statusSel = document.getElementById("salePaymentStatus");
    const paidInput = document.getElementById("salePaidAmount");
    const pendDisplay = document.getElementById("salePendingDisplay");

    if (!fromPaidInput) {
      if (statusSel.value === "pago") {
        paidInput.value = total.toFixed(2);
        paidInput.readOnly = true;
      } else if (statusSel.value === "devendo" || statusSel.value === "decidindo") {
        paidInput.value = "0.00";
        paidInput.readOnly = true;
      } else {
        paidInput.readOnly = false;
        const cur = parseFloat(paidInput.value) || 0;
        if (cur >= total || cur <= 0) {
          paidInput.value = (total / 2).toFixed(2);
        }
      }
    }

    const paid = Math.max(0, Math.min(total, parseFloat(paidInput.value) || 0));
    const pending = Math.max(0, total - paid);
    pendDisplay.textContent = formatCurrency(pending);
    pendDisplay.style.color = pending > 0.009 ? "#f87171" : "#4ade80";
  }

  function renderSaleDraft() {
    const list = document.getElementById("saleDraftItemsList");
    const discount = Math.max(0, parseFloat(document.getElementById("saleDiscount").value) || 0);
    const subtotal = state.saleDraftItems.reduce((acc, i) => acc + i.qty * i.unitPrice, 0);
    const total = Math.max(0, subtotal - discount);

    document.getElementById("saleDraftTotal").textContent = formatCurrency(total);
    syncSalePaymentFields(false);

    if (state.saleDraftItems.length === 0) {
      list.innerHTML = `<div style="text-align: center; padding: 14px; color: var(--text-muted); font-size: 0.82rem; border: 1px dashed var(--gold-border); border-radius: 10px;">Selecione o protocolo e o lote acima e clique em "+ Item".</div>`;
      return;
    }

    list.innerHTML = state.saleDraftItems
      .map(
        (item, idx) => `
      <div class="draft-item-row">
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <span style="font-size: 0.75rem; color: var(--gold-300); display: block;">Lote: ${escapeHtml(item.batchCode)} • ${item.qty}x ${formatCurrency(item.unitPrice)}</span>
        </div>
        <div style="display: flex; align-items: center; gap: 10px;">
          <strong style="color: var(--gold-200);">${formatCurrency(item.qty * item.unitPrice)}</strong>
          <button type="button" style="color: #f87171;" data-remove-sale-item="${idx}">✕</button>
        </div>
      </div>
    `
      )
      .join("");
  }

  function recordSaleTransaction({ date, clientName, type, payment, paymentStatus, paidAmount, discount, notes, items, sourceQuoteId }) {
    // Validar estoque por lote antes de efetivar
    for (const item of items) {
      const p = state.products.find((prod) => prod.id === item.productId);
      if (!p) continue;
      normalizeProductBatches(p);
      const batch = p.batches.find((b) => b.id === item.batchId) || p.batches.find((b) => b.qty > 0);
      if (!batch || batch.qty < item.qty) {
        showToast(`Estoque insuficiente no lote ${batch ? batch.code : ""} de ${p.name} (disponível: ${batch ? batch.qty : 0}).`);
        return false;
      }
    }

    let totalCost = 0;
    let subtotal = 0;
    let retailEquivTotal = 0;

    items.forEach((item) => {
      const p = state.products.find((prod) => prod.id === item.productId);
      if (!p) return;
      const batch = p.batches.find((b) => b.id === item.batchId) || p.batches.find((b) => b.qty > 0);
      batch.qty = Math.max(0, batch.qty - item.qty);
      item.batchId = batch.id;
      item.batchCode = batch.code;
      item.unitCost = Number(batch.unitCost > 0 ? batch.unitCost : p.costPrice || 0);
      item.catalogSalePrice = Number(p.salePrice || 0);
      totalCost += item.unitCost * item.qty;
      subtotal += item.unitPrice * item.qty;
      retailEquivTotal += item.catalogSalePrice * item.qty;
      normalizeProductBatches(p);

      const tipoTxt =
        type === "venda"
          ? "Venda"
          : type === "doacao"
          ? "Doação/Cortesia"
          : type === "uso"
          ? "Uso Próprio"
          : "Perda/Venc.";
      addMovement(p, "saida", item.qty, `${tipoTxt} • ${clientName} • Lote ${batch.code}${notes ? " • " + notes : ""}`);
    });

    const finalTotal = type === "venda" ? Math.max(0, subtotal - Number(discount || 0)) : 0;
    const profit = type === "venda" ? finalTotal - totalCost : -totalCost;

    let payStatus = type === "venda" ? paymentStatus || "pago" : "nao_aplica";
    let paidVal = 0;
    if (type === "venda") {
      if (payStatus === "pago") paidVal = finalTotal;
      else if (payStatus === "devendo" || payStatus === "decidindo") paidVal = 0;
      else paidVal = Math.max(0, Math.min(finalTotal, Number(paidAmount || 0)));
    }
    const payments = [];
    if (type === "venda" && paidVal > 0.009) {
      payments.push({
        date: date || getTodayISO(),
        amount: Number(paidVal.toFixed(2)),
        method: payment || "Pix",
        note: payStatus === "parcial" ? "Entrada / Pagamento inicial" : "Pagamento integral"
      });
    }

    const saleRecord = normalizeSalePayment({
      id: "vnd_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      date: date || getTodayISO(),
      timestamp: new Date().toLocaleString("pt-BR"),
      clientName: clientName || "Cliente não informado",
      type: type || "venda",
      paymentStatus: payStatus,
      payment: type === "venda" ? payment || "Pix" : "Não se aplica",
      items: structuredClone(items),
      subtotal,
      discount: Number(discount || 0),
      total: finalTotal,
      paidAmount: paidVal,
      pendingAmount: Math.max(0, finalTotal - paidVal),
      payments,
      retailEquivTotal,
      totalCost,
      profit,
      notes: notes || ""
    });

    state.sales.unshift(saleRecord);
    saveProducts();
    saveSales();

    if (sourceQuoteId) {
      const q = state.quotes.find((item) => item.id === sourceQuoteId);
      if (q) {
        q.status = "aprovado";
        saveQuotes();
      }
    }
    return true;
  }

  function getPaymentStatusMeta(status) {
    if (status === "pago") return { label: "🟢 Pago", badge: "badge-available", short: "Pago" };
    if (status === "parcial") return { label: "🟡 Parcial", badge: "badge-partial", short: "Parcial" };
    if (status === "devendo") return { label: "🔴 Devendo", badge: "badge-out", short: "Devendo" };
    if (status === "decidindo") return { label: "🟣 Decidindo", badge: "badge-deciding", short: "Decidindo" };
    return { label: "—", badge: "badge-cat", short: "N/A" };
  }

  function getFilteredSales(opts) {
    const ignoreType = opts && opts.ignoreTypeFilter;
    const today = getTodayISO();
    const d7 = addDaysISO(today, -6);
    const monthStart = today.slice(0, 7) + "-01";
    const q = state.salesSearch.trim().toLowerCase();

    return state.sales.filter((s) => {
      if (!ignoreType && state.salesTypeFilter !== "all" && s.type !== state.salesTypeFilter) return false;
      if (!ignoreType && state.salesPaymentStatusFilter !== "all" && s.paymentStatus !== state.salesPaymentStatusFilter) return false;

      const sDate = String(s.date || "").slice(0, 10);
      if (state.salesDateFrom && sDate < state.salesDateFrom) return false;
      if (state.salesDateTo && sDate > state.salesDateTo) return false;

      if (!state.salesDateFrom && !state.salesDateTo) {
        if (state.salesPeriod === "today" && sDate !== today) return false;
        if (state.salesPeriod === "7d" && sDate < d7) return false;
        if (state.salesPeriod === "month" && sDate < monthStart) return false;
      }

      if (q) {
        const itemsTxt = (s.items || []).map((i) => `${i.name} ${i.rawName || ""} ${i.batchCode || ""}`).join(" ");
        const hay = `${s.clientName} ${s.payment} ${s.paymentStatus || ""} ${s.notes} ${itemsTxt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getSaleRetailEquiv(s) {
    if (s.retailEquivTotal !== undefined) return Number(s.retailEquivTotal || 0);
    return (s.items || []).reduce((acc, i) => {
      const prod = state.products.find((p) => p.id === i.productId);
      const unitSale = Number(i.catalogSalePrice || (prod ? prod.salePrice : 0) || i.unitPrice || 0);
      return acc + unitSale * Number(i.qty || 0);
    }, 0);
  }

  function getFilteredEntries() {
    const today = getTodayISO();
    const d7 = addDaysISO(today, -6);
    const monthStart = today.slice(0, 7) + "-01";
    const q = state.salesSearch.trim().toLowerCase();

    return state.entries.filter((e) => {
      const eDate = String(e.date || "").slice(0, 10);
      if (state.salesDateFrom && eDate < state.salesDateFrom) return false;
      if (state.salesDateTo && eDate > state.salesDateTo) return false;

      if (!state.salesDateFrom && !state.salesDateTo) {
        if (state.salesPeriod === "today" && eDate !== today) return false;
        if (state.salesPeriod === "7d" && eDate < d7) return false;
        if (state.salesPeriod === "month" && eDate < monthStart) return false;
      }

      if (q) {
        const hay = `${e.supplier} ${e.productName} ${e.batchCode} ${e.invoice} ${e.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getSaleTypeMeta(type) {
    if (type === "venda") return { label: "Venda", badge: "badge-available" };
    if (type === "doacao" || type === "cortesia") return { label: "Doação / Cortesia", badge: "badge-cat" };
    if (type === "uso") return { label: "Uso / Consumo", badge: "badge-low" };
    return { label: "Perda / Roubo", badge: "badge-out" };
  }

  function renderSalesReport() {
    const kpiBox = document.getElementById("salesKpis");
    const nonSaleBox = document.getElementById("nonSaleBreakdownGrid");
    const rankBox = document.getElementById("salesRankingBox");
    const tbody = document.getElementById("adminSalesTableBody");
    const entriesBody = document.getElementById("adminEntriesTableBody");
    if (!kpiBox || !tbody) return;

    const list = getFilteredSales();
    const entriesList = getFilteredEntries();

    const vendasList = list.filter((s) => s.type === "venda");
    const doacoesList = list.filter((s) => s.type === "doacao" || s.type === "cortesia");
    const usoList = list.filter((s) => s.type === "uso");
    const perdasList = list.filter((s) => s.type === "perda");
    const nonSaleList = list.filter((s) => s.type !== "venda");

    const sumDoses = (arr) => arr.reduce((a, s) => a + (s.items || []).reduce((b, i) => b + Number(i.qty || 0), 0), 0);
    const sumCost = (arr) => arr.reduce((a, s) => a + Number(s.totalCost || 0), 0);
    const sumRetail = (arr) => arr.reduce((a, s) => a + getSaleRetailEquiv(s), 0);

    const totalRevenue = vendasList.reduce((a, s) => a + Number(s.total || 0), 0);
    const totalPaid = vendasList.reduce((a, s) => a + Number(s.paidAmount || 0), 0);
    const totalPending = vendasList.reduce((a, s) => a + Number(s.pendingAmount || 0), 0);
    const pendingCount = vendasList.filter((s) => Number(s.pendingAmount || 0) > 0.009).length;
    const salesCost = sumCost(vendasList);
    const nonSaleCost = sumCost(nonSaleList);
    const nonSaleRetail = sumRetail(nonSaleList);
    // Lucro Estimado = SOMENTE lucro das vendas (Venda - Custo das Vendas), sem descontar doação/uso/perda
    const salesProfit = totalRevenue - salesCost;

    const totalPurchases = entriesList.reduce((a, e) => a + Number(e.totalCost || 0), 0);
    const totalPurchasedDoses = entriesList.reduce((a, e) => a + Number(e.qty || 0), 0);

    kpiBox.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Faturamento Total (Vendas)</div>
        <div class="kpi-value" style="color: var(--gold-200); font-size: 1.45rem;">${formatCurrency(totalRevenue)}</div>
        <div class="kpi-sub">${vendasList.length} atendimentos (${sumDoses(vendasList)} unid.) • Custo: ${formatCurrency(salesCost)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Já Recebido (Caixa / Pago)</div>
        <div class="kpi-value" style="color: #4ade80; font-size: 1.45rem;">${formatCurrency(totalPaid)}</div>
        <div class="kpi-sub">Lucro est. s/ vendas: ${formatCurrency(salesProfit)}</div>
      </div>
      <div class="kpi-card ${totalPending > 0 ? "alert-danger" : ""}">
        <div class="kpi-label">A Receber (Falta Pagar)</div>
        <div class="kpi-value" style="color: ${totalPending > 0 ? "#f87171" : "#4ade80"}; font-size: 1.45rem;">${formatCurrency(totalPending)}</div>
        <div class="kpi-sub">${pendingCount} ${pendingCount === 1 ? "venda em aberto" : "vendas em aberto"}</div>
      </div>
      <div class="kpi-card ${nonSaleCost > 0 ? "alert-warn" : ""}">
        <div class="kpi-label">Saídas Sem Venda (Separado)</div>
        <div class="kpi-value" style="color: ${nonSaleCost > 0 ? "#fbbf24" : "#4ade80"}; font-size: 1.45rem;">${formatCurrency(nonSaleCost)}</div>
        <div class="kpi-sub">${sumDoses(nonSaleList)} unid. (doação/uso/perda) • Eq: ${formatCurrency(nonSaleRetail)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Entradas / Compras (Fornecedores)</div>
        <div class="kpi-value" style="color: #38bdf8; font-size: 1.45rem;">${formatCurrency(totalPurchases)}</div>
        <div class="kpi-sub">${entriesList.length} compras • ${totalPurchasedDoses} unid. recebidas</div>
      </div>
    `;

    // Detalhamento clicável (filtro rápido) de Saídas Sem Venda (Doações, Uso/Consumo, Perda/Roubo)
    if (nonSaleBox) {
      const periodAllSales = getFilteredSales({ ignoreTypeFilter: true });
      const allDoacoes = periodAllSales.filter((s) => s.type === "doacao" || s.type === "cortesia");
      const allUso = periodAllSales.filter((s) => s.type === "uso");
      const allPerdas = periodAllSales.filter((s) => s.type === "perda");
      const allNonSaleCost = sumCost(allDoacoes) + sumCost(allUso) + sumCost(allPerdas);

      const doacaoCost = sumCost(allDoacoes);
      const doacaoRetail = sumRetail(allDoacoes);
      const doacaoDoses = sumDoses(allDoacoes);

      const usoCost = sumCost(allUso);
      const usoRetail = sumRetail(allUso);
      const usoDoses = sumDoses(allUso);

      const perdaCost = sumCost(allPerdas);
      const perdaRetail = sumRetail(allPerdas);
      const perdaDoses = sumDoses(allPerdas);

      const pct = (val) => (allNonSaleCost > 0 ? Math.round((val / allNonSaleCost) * 100) : 0);
      const activeType = state.salesTypeFilter;

      nonSaleBox.innerHTML = `
        <div class="nonsale-card type-doacao clickable-filter ${activeType === "doacao" ? "is-active" : ""}" data-filter-nonsale="doacao" role="button" tabindex="0" title="Clique para filtrar somente Doações / Cortesias">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="nonsale-title" style="color: #38bdf8;">🎁 Doações / Cortesias</span>
            <span style="font-size:0.75rem; font-weight:700; color:#7dd3fc;">${pct(doacaoCost)}%</span>
          </div>
          <div class="nonsale-cost" style="color: #7dd3fc;">${formatCurrency(doacaoCost)} <span style="font-size: 0.72rem; font-family: var(--font-sans); color: var(--text-secondary);">custo</span></div>
          <div class="nonsale-bar-track"><div class="nonsale-bar-fill" style="width:${pct(doacaoCost)}%; background:#38bdf8;"></div></div>
          <div class="nonsale-meta">${doacaoDoses} ${doacaoDoses === 1 ? "dose" : "doses"} (${allDoacoes.length} reg.) • Equiv. venda: <strong>${formatCurrency(doacaoRetail)}</strong></div>
          <div class="nonsale-filter-hint" style="color: #7dd3fc;">${activeType === "doacao" ? "✓ Filtro ativo (clique para mostrar tudo)" : "🔎 Clique para ver somente Doações"}</div>
        </div>
        <div class="nonsale-card type-uso clickable-filter ${activeType === "uso" ? "is-active" : ""}" data-filter-nonsale="uso" role="button" tabindex="0" title="Clique para filtrar somente Uso / Consumo Próprio">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="nonsale-title" style="color: #fbbf24;">💉 Uso / Consumo Próprio</span>
            <span style="font-size:0.75rem; font-weight:700; color:#fcd34d;">${pct(usoCost)}%</span>
          </div>
          <div class="nonsale-cost" style="color: #fcd34d;">${formatCurrency(usoCost)} <span style="font-size: 0.72rem; font-family: var(--font-sans); color: var(--text-secondary);">custo</span></div>
          <div class="nonsale-bar-track"><div class="nonsale-bar-fill" style="width:${pct(usoCost)}%; background:#f59e0b;"></div></div>
          <div class="nonsale-meta">${usoDoses} ${usoDoses === 1 ? "dose" : "doses"} (${allUso.length} reg.) • Equiv. venda: <strong>${formatCurrency(usoRetail)}</strong></div>
          <div class="nonsale-filter-hint" style="color: #fcd34d;">${activeType === "uso" ? "✓ Filtro ativo (clique para mostrar tudo)" : "🔎 Clique para ver somente Uso Próprio"}</div>
        </div>
        <div class="nonsale-card type-perda clickable-filter ${activeType === "perda" ? "is-active" : ""}" data-filter-nonsale="perda" role="button" tabindex="0" title="Clique para filtrar somente Perda / Roubo / Vencimento">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="nonsale-title" style="color: #f87171;">⚠️ Perda / Roubo / Venc.</span>
            <span style="font-size:0.75rem; font-weight:700; color:#fca5a5;">${pct(perdaCost)}%</span>
          </div>
          <div class="nonsale-cost" style="color: #fca5a5;">${formatCurrency(perdaCost)} <span style="font-size: 0.72rem; font-family: var(--font-sans); color: var(--text-secondary);">custo</span></div>
          <div class="nonsale-bar-track"><div class="nonsale-bar-fill" style="width:${pct(perdaCost)}%; background:#ef4444;"></div></div>
          <div class="nonsale-meta">${perdaDoses} ${perdaDoses === 1 ? "dose" : "doses"} (${allPerdas.length} reg.) • Deixou de faturar: <strong>${formatCurrency(perdaRetail)}</strong></div>
          <div class="nonsale-filter-hint" style="color: #fca5a5;">${activeType === "perda" ? "✓ Filtro ativo (clique para mostrar tudo)" : "🔎 Clique para ver somente Perdas/Quebras"}</div>
        </div>
      `;
    }

    // Ranking mais saídos
    const mapRank = {};
    list.forEach((s) => {
      (s.items || []).forEach((i) => {
        const key = i.name;
        if (!mapRank[key]) mapRank[key] = { name: i.name, qty: 0, revenue: 0 };
        mapRank[key].qty += Number(i.qty || 0);
        if (s.type === "venda") mapRank[key].revenue += Number(i.qty || 0) * Number(i.unitPrice || 0);
      });
    });
    const ranked = Object.values(mapRank)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    if (ranked.length === 0) {
      rankBox.innerHTML = `<span style="font-size: 0.84rem; color: var(--text-muted);">Nenhuma saída registrada no período selecionado.</span>`;
    } else {
      rankBox.innerHTML = ranked
        .map(
          (r, idx) => `
        <div class="ranking-card">
          <div style="font-size: 0.72rem; color: var(--gold-300); font-weight: 700;">#${idx + 1} MAIOR SAÍDA</div>
          <strong style="display: block; margin-top: 2px; font-size: 0.9rem;">${escapeHtml(r.name)}</strong>
          <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 4px;">
            <strong style="color: var(--text-primary);">${r.qty} ${r.qty === 1 ? "dose" : "doses"}</strong> • <span style="color: #4ade80;">${formatCurrency(r.revenue)}</span>
          </div>
        </div>
      `
        )
        .join("");
    }

    // Tabela de Saídas
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 34px; color: var(--text-secondary);">Nenhuma saída ou venda registrada ainda. Clique em <strong>+ Registrar Saída / Venda</strong> para começar!</td></tr>`;
    } else {
      tbody.innerHTML = list
        .map((s) => {
          const meta = getSaleTypeMeta(s.type);
          const payMeta = getPaymentStatusMeta(s.paymentStatus);
          const retailEquiv = getSaleRetailEquiv(s);
          const itemsHtml = (s.items || [])
            .map(
              (i) =>
                `<div style="font-size: 0.8rem;">• <strong>${i.qty}x</strong> ${escapeHtml(i.name)}${
                  i.concentration ? ` <span style="color: var(--text-muted);">(${escapeHtml(i.concentration)})</span>` : ""
                }</div>`
            )
            .join("");

          const hasPending = s.type === "venda" && (Number(s.pendingAmount || 0) > 0.009 || s.paymentStatus === "decidindo");

          const valueCell =
            s.type === "venda"
              ? `<div><span style="font-weight: 800; color: ${hasPending ? "var(--gold-200)" : "#4ade80"};">${formatCurrency(s.total)}</span></div>
                 <div style="font-size: 0.72rem; color: #4ade80;">Pago: ${formatCurrency(s.paidAmount)}</div>
                 ${
                   Number(s.pendingAmount || 0) > 0.009
                     ? `<div style="font-size: 0.72rem; color: #f87171; font-weight: 700;">Falta: ${formatCurrency(s.pendingAmount)}</div>`
                     : ""
                 }`
              : `<span style="color: var(--text-muted); font-size: 0.78rem;">R$ 0,00 (sem venda)</span><span style="display: block; font-size: 0.74rem; color: var(--gold-300);">Tabela: ${formatCurrency(retailEquiv)}</span>`;

          const impactCell =
            s.type === "venda"
              ? `<span style="font-weight: 700; color: ${s.profit >= 0 ? "var(--gold-200)" : "#f87171"};">${s.profit >= 0 ? "+" : ""}${formatCurrency(s.profit)}</span>`
              : `<span style="font-weight: 700; color: #f87171;">− ${formatCurrency(s.totalCost)}</span><span style="display: block; font-size: 0.7rem; color: var(--text-muted);">Custo perdido</span>`;

          return `
            <tr>
              <td style="white-space: nowrap;">
                <strong>${formatDateBR(s.date)}</strong>
                <span style="display: block; font-size: 0.72rem; color: var(--text-muted);">${escapeHtml(String(s.timestamp || "").split(",")[1] || "")}</span>
              </td>
              <td>
                <strong style="cursor: pointer; text-decoration: underline dotted rgba(212,166,68,0.45);" data-open-client="${escapeHtml(s.clientName)}" title="Ver ficha completa do cliente">${escapeHtml(s.clientName)}</strong>
                ${s.notes ? `<span style="display: block; font-size: 0.74rem; color: var(--text-muted);">${escapeHtml(s.notes)}</span>` : ""}
              </td>
              <td>${itemsHtml}</td>
              <td>
                <span class="badge ${meta.badge}">${escapeHtml(meta.label)}</span>
                ${
                  s.type === "venda"
                    ? `<div style="margin-top: 4px;"><span class="badge ${payMeta.badge}" style="font-size: 0.68rem;">${escapeHtml(payMeta.label)}</span></div>`
                    : ""
                }
                <div style="font-size: 0.73rem; color: var(--text-secondary); margin-top: 3px;">${escapeHtml(s.payment)}</div>
              </td>
              <td style="color: var(--text-secondary);">${formatCurrency(s.totalCost)}</td>
              <td>${valueCell}</td>
              <td>${impactCell}</td>
              <td>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                  ${
                    hasPending
                      ? `<button type="button" class="btn btn-gold btn-sm" data-receive-sale="${escapeHtml(s.id)}" title="Registrar pagamento / quitar">💵 Receber</button>`
                      : ""
                  }
                  <button type="button" class="btn btn-danger btn-sm" data-refund-sale="${escapeHtml(s.id)}" title="Estornar e devolver doses ao lote">Estornar</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    // Tabela de Entradas / Compras por Fornecedor
    if (entriesBody) {
      if (entriesList.length === 0) {
        entriesBody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 30px; color: var(--text-secondary);">Nenhuma entrada/compra de fornecedor registrada no período. Clique em <strong>📥 Registrar Entrada</strong> para lançar!</td></tr>`;
      } else {
        entriesBody.innerHTML = entriesList
          .map(
            (e) => `
          <tr>
            <td style="white-space: nowrap;"><strong>${formatDateBR(e.date)}</strong></td>
            <td><strong style="color: var(--gold-200);">${escapeHtml(e.supplier)}</strong></td>
            <td>
              <strong>${escapeHtml(e.productName)}</strong>
              <span style="display: block; font-size: 0.75rem; color: var(--text-secondary);">Lote: ${escapeHtml(e.batchCode)} ${e.batchExpiry ? `• Val: ${formatDateBR(e.batchExpiry)}` : ""}</span>
            </td>
            <td style="font-weight: 700;">+${e.qty}</td>
            <td style="color: var(--text-secondary);">${formatCurrency(e.unitCost)}</td>
            <td style="font-weight: 800; color: #38bdf8;">${formatCurrency(e.totalCost)}</td>
            <td style="font-size: 0.78rem; color: var(--text-secondary);">
              ${e.invoice ? `<div><strong>NF:</strong> ${escapeHtml(e.invoice)}</div>` : ""}
              ${e.notes ? `<div>${escapeHtml(e.notes)}</div>` : !e.invoice ? "—" : ""}
            </td>
            <td>
              <button type="button" class="btn btn-danger btn-sm" data-refund-entry="${escapeHtml(e.id)}">Estornar</button>
            </td>
          </tr>
        `
          )
          .join("");
      }
    }
  }

  function refundSale(saleId) {
    const idx = state.sales.findIndex((s) => s.id === saleId);
    if (idx === -1) return;
    const s = state.sales[idx];
    if (!confirm(`Deseja estornar a saída de "${s.clientName}" (${formatCurrency(s.total)}) e devolver as doses ao estoque?`)) return;

    (s.items || []).forEach((item) => {
      const p = state.products.find((prod) => prod.id === item.productId);
      if (!p) return;
      normalizeProductBatches(p);
      const batch = p.batches.find((b) => b.id === item.batchId) || p.batches[0];
      if (batch) {
        batch.qty += Number(item.qty || 0);
        normalizeProductBatches(p);
        addMovement(p, "entrada", item.qty, `Estorno de saída (${s.clientName}) • Lote ${batch.code}`);
      }
    });

    state.sales.splice(idx, 1);
    saveProducts();
    saveSales();
    renderAdminDashboard();
    showToast("Saída estornada e doses devolvidas ao estoque!");
  }

  function exportSalesCSV() {
    const list = getFilteredSales();
    if (list.length === 0) {
      showToast("Não há saídas no período selecionado para exportar.");
      return;
    }

    const headers = ["Data", "Paciente / Destino", "Tipo", "Situação Pagto", "Forma de Pagamento", "Protocolo", "Lote", "Qtd Doses", "Custo Unit (R$)", "Venda Unit (R$)", "Total Venda (R$)", "Valor Pago (R$)", "Falta Pagar (R$)", "Impacto Financeiro / Lucro (R$)", "Observações"];
    const rows = [];

    list.forEach((s) => {
      const meta = getSaleTypeMeta(s.type);
      const payMeta = getPaymentStatusMeta(s.paymentStatus);
      (s.items || []).forEach((i, idx) => {
        rows.push([
          formatDateBR(s.date),
          s.clientName,
          meta.label,
          payMeta.short,
          s.payment,
          `${i.name}${i.concentration ? ` (${i.concentration})` : ""}`,
          i.batchCode || "",
          i.qty,
          Number(i.unitCost || 0).toFixed(2).replace(".", ","),
          Number(i.unitPrice || 0).toFixed(2).replace(".", ","),
          idx === 0 ? Number(s.total || 0).toFixed(2).replace(".", ",") : "",
          idx === 0 ? Number(s.paidAmount || 0).toFixed(2).replace(".", ",") : "",
          idx === 0 ? Number(s.pendingAmount || 0).toFixed(2).replace(".", ",") : "",
          idx === 0 ? Number(s.profit || 0).toFixed(2).replace(".", ",") : "",
          s.notes || ""
        ]);
      });
    });

    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-financeiro-saidas-dr-italo-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Relatório financeiro de saídas exportado para Excel (CSV)!");
  }

  function exportEntriesCSV() {
    const list = getFilteredEntries();
    if (list.length === 0) {
      showToast("Não há entradas/compras no período selecionado para exportar.");
      return;
    }

    const headers = ["Data", "Fornecedor", "Protocolo", "Concentração", "Lote", "Validade", "Qtd Doses", "Custo Unit (R$)", "Total Compra (R$)", "NF / Pedido", "Observações"];
    const rows = list.map((e) => [
      formatDateBR(e.date),
      e.supplier,
      e.productName,
      e.concentration || "",
      e.batchCode,
      formatDateBR(e.batchExpiry),
      e.qty,
      Number(e.unitCost || 0).toFixed(2).replace(".", ","),
      Number(e.totalCost || 0).toFixed(2).replace(".", ","),
      e.invoice || "",
      e.notes || ""
    ]);

    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-compras-fornecedores-dr-italo-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Relatório de compras por fornecedor exportado (CSV)!");
  }

  function openSalesPrintModal() {
    bypassPrivacyMask = true;
    try {
      return _openSalesPrintModalInner();
    } finally {
      bypassPrivacyMask = false;
    }
  }

  function _openSalesPrintModalInner() {
    const list = getFilteredSales();
    const entriesList = getFilteredEntries();

    const vendasList = list.filter((s) => s.type === "venda");
    const doacoesList = list.filter((s) => s.type === "doacao" || s.type === "cortesia");
    const usoList = list.filter((s) => s.type === "uso");
    const perdasList = list.filter((s) => s.type === "perda");

    const sumCost = (arr) => arr.reduce((a, s) => a + Number(s.totalCost || 0), 0);
    const sumRetail = (arr) => arr.reduce((a, s) => a + getSaleRetailEquiv(s), 0);

    const totalRevenue = vendasList.reduce((a, s) => a + Number(s.total || 0), 0);
    const totalPaid = vendasList.reduce((a, s) => a + Number(s.paidAmount || 0), 0);
    const totalPending = vendasList.reduce((a, s) => a + Number(s.pendingAmount || 0), 0);
    const salesCost = sumCost(vendasList);
    const doacaoCost = sumCost(doacoesList);
    const usoCost = sumCost(usoList);
    const perdaCost = sumCost(perdasList);
    const nonSaleCost = doacaoCost + usoCost + perdaCost;
    const salesProfit = totalRevenue - salesCost;
    const totalPurchases = entriesList.reduce((a, e) => a + Number(e.totalCost || 0), 0);
    const totalDoses = list.reduce((a, s) => a + (s.items || []).reduce((b, i) => b + Number(i.qty || 0), 0), 0);

    const periodLabel =
      state.salesDateFrom || state.salesDateTo
        ? `${formatDateBR(state.salesDateFrom)} até ${formatDateBR(state.salesDateTo)}`
        : state.salesPeriod === "today"
        ? `Hoje (${formatDateBR(getTodayISO())})`
        : state.salesPeriod === "7d"
        ? "Últimos 7 dias"
        : state.salesPeriod === "month"
        ? "Mês Atual"
        : "Todo o Período";

    const rowsHtml = list.length
      ? list
          .map((s) => {
            const meta = getSaleTypeMeta(s.type);
            return `
          <tr>
            <td>${formatDateBR(s.date)}</td>
            <td><strong>${escapeHtml(s.clientName)}</strong></td>
            <td>${(s.items || []).map((i) => `${i.qty}x ${escapeHtml(i.name)} (${escapeHtml(i.batchCode || "—")})`).join("<br/>")}</td>
            <td>${escapeHtml(meta.label)}<br/><span style="font-size:0.72rem;color:#6e5f44;">${escapeHtml(s.payment)}</span></td>
            <td style="text-align: right;">${formatCurrency(s.totalCost)}</td>
            <td style="text-align: right; font-weight: 700;">${s.type === "venda" ? formatCurrency(s.total) : `<span style="color:#7c6841;">Tab: ${formatCurrency(getSaleRetailEquiv(s))}</span>`}</td>
            <td style="text-align: right; font-weight: 700; color: ${s.profit >= 0 ? "#15803d" : "#b91c1c"};">${s.profit >= 0 ? "+" : ""}${formatCurrency(s.profit)}</td>
          </tr>
        `;
          })
          .join("")
      : `<tr><td colspan="7" style="text-align: center; padding: 20px;">Nenhuma saída registrada no período selecionado.</td></tr>`;

    const entriesRowsHtml = entriesList.length
      ? entriesList
          .map(
            (e) => `
          <tr>
            <td>${formatDateBR(e.date)}</td>
            <td><strong>${escapeHtml(e.supplier)}</strong></td>
            <td>${escapeHtml(e.productName)} (Lote ${escapeHtml(e.batchCode)})</td>
            <td style="text-align: center;">+${e.qty}</td>
            <td style="text-align: right;">${formatCurrency(e.unitCost)}</td>
            <td style="text-align: right; font-weight: 700;">${formatCurrency(e.totalCost)}</td>
          </tr>
        `
          )
          .join("")
      : `<tr><td colspan="6" style="text-align: center; padding: 16px;">Nenhuma compra de fornecedor registrada no período.</td></tr>`;

    document.getElementById("salesPrintDocument").innerHTML = `
      <div class="qp-header">
        <div class="qp-brand">
          <div>
            <div class="qp-doctor-name">${escapeHtml(CLINIC.doctorName)}</div>
            <div class="qp-doctor-sub">${escapeHtml(CLINIC.title)} • ${escapeHtml(CLINIC.crf)} | ${escapeHtml(CLINIC.rqe)}</div>
          </div>
        </div>
        <div class="qp-doc-badge">
          <strong>RELATÓRIO FINANCEIRO &amp; ESTOQUE</strong>
          <span>Emitido em ${formatDateBR(getTodayISO())}</span>
        </div>
      </div>

      <div class="qp-body">
        <div class="qp-meta-grid">
          <div class="qp-meta-item">
            <span>Período Analisado</span>
            <strong>${escapeHtml(periodLabel)}</strong>
          </div>
          <div class="qp-meta-item">
            <span>Faturamento / Compras</span>
            <strong>Vendas: ${formatCurrency(totalRevenue)} | Compras: ${formatCurrency(totalPurchases)}</strong>
          </div>
          <div class="qp-meta-item">
            <span>Lucro Estimado das Vendas (${totalDoses} doses)</span>
            <strong>${formatCurrency(salesProfit)}</strong>
          </div>
        </div>

        <div class="qp-notes-box" style="margin-top: 0; margin-bottom: 18px;">
          <strong>Quadro Separado — Saídas Sem Venda (não descontadas do lucro das vendas):</strong><br />
          • Doações / Cortesias: <strong>${formatCurrency(doacaoCost)}</strong> (Equiv. venda: ${formatCurrency(sumRetail(doacoesList))})<br />
          • Uso / Consumo Próprio: <strong>${formatCurrency(usoCost)}</strong> (Equiv. venda: ${formatCurrency(sumRetail(usoList))})<br />
          • Perda / Roubo / Vencimento: <strong>${formatCurrency(perdaCost)}</strong> (Deixou de faturar: ${formatCurrency(sumRetail(perdasList))})<br />
          • <strong>Total em Saídas Sem Venda (Custo): ${formatCurrency(nonSaleCost)}</strong>
        </div>

        <table class="qp-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Paciente / Destino</th>
              <th>Protocolos &amp; Lotes</th>
              <th>Tipo / Pagto</th>
              <th style="text-align: right;">Custo</th>
              <th style="text-align: right;">Venda / Tabela</th>
              <th style="text-align: right;">Impacto</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <h4 style="margin: 18px 0 8px; font-family: var(--font-display); color: #1c1914;">Entradas &amp; Compras por Fornecedor</h4>
        <table class="qp-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Fornecedor</th>
              <th>Protocolo &amp; Lote</th>
              <th style="text-align: center;">Qtd</th>
              <th style="text-align: right;">Custo Unit.</th>
              <th style="text-align: right;">Total Compra</th>
            </tr>
          </thead>
          <tbody>${entriesRowsHtml}</tbody>
        </table>

        <div class="qp-totals">
          <div class="qp-total-line"><span>Faturamento Total (Vendas):</span><strong>${formatCurrency(totalRevenue)}</strong></div>
          <div class="qp-total-line" style="color: #15803d;"><span>Já Recebido (Pago):</span><strong>${formatCurrency(totalPaid)}</strong></div>
          <div class="qp-total-line" style="color: #b91c1c;"><span>A Receber (Devendo):</span><strong>${formatCurrency(totalPending)}</strong></div>
          <div class="qp-total-line"><span>Custo das Vendas:</span><strong>− ${formatCurrency(salesCost)}</strong></div>
          <div class="qp-total-final"><span>LUCRO ESTIMADO (VENDAS):</span><span style="color: #8f6716;">${formatCurrency(salesProfit)}</span></div>
          <div class="qp-total-line" style="color: #b91c1c; margin-top: 6px; padding-top: 6px; border-top: 1px dashed #d6c397;"><span>Saídas Sem Venda (separado):</span><strong>${formatCurrency(nonSaleCost)}</strong></div>
          <div class="qp-total-line"><span>Compras (Fornecedores):</span><strong>${formatCurrency(totalPurchases)}</strong></div>
        </div>
      </div>
    `;

    document.getElementById("salesPrintModal").classList.remove("hidden");
  }

  // ==================== EXPORTAÇÃO ESTOQUE CSV / BACKUP JSON ====================
  function exportCSV() {
    const headers = ["SKU", "Protocolo", "Concentração", "Categoria", "Lotes & Validades", "Estoque Total", "Estoque Mínimo", "Custo (R$)", "Aplicação (R$)", "Mostrar Valor", "Visível"];
    const rows = state.products.map((p) => [
      p.sku,
      p.name,
      p.concentration,
      getCategoryLabel(p.category),
      (p.batches || []).map((b) => `${b.code} (${b.qty}d - Val ${formatDateBR(b.expiry)})`).join(" | "),
      p.stock,
      p.minStock,
      Number(p.costPrice || 0).toFixed(2).replace(".", ","),
      Number(p.salePrice || 0).toFixed(2).replace(".", ","),
      shouldShowPrice(p) ? "Sim" : "Não",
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
    a.download = `estoque-dr-italo-milhomem-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Planilha de estoque CSV exportada com sucesso!");
  }

  function exportJSONBackup() {
    const backup = {
      exportedAt: new Date().toISOString(),
      clinic: CLINIC.doctorName,
      seedVersion: window.ICSM_SEED_VERSION || "v2",
      products: state.products,
      movements: state.movements,
      sales: state.sales,
      entries: state.entries,
      quotes: state.quotes,
      supplierPrices: state.supplierPrices,
      settings: state.settings
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-completo-dr-italo-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup completo (estoque, lotes, orçamentos e vendas) baixado!");
  }

  // ==================== CLIENTES, CONTAS A RECEBER & DEVEDORES ====================
  function getClientsSummary() {
    const map = {};
    state.sales.forEach((s) => {
      const rawName = String(s.clientName || "Cliente não informado").trim();
      const key = rawName.toUpperCase();
      if (!map[key]) {
        map[key] = {
          key,
          name: rawName,
          visits: 0,
          doses: 0,
          totalBought: 0,
          totalPaid: 0,
          totalPending: 0,
          hasPartial: false,
          hasDeciding: false,
          donationCount: 0,
          lastDate: "",
          sales: []
        };
      }
      const c = map[key];
      c.visits += 1;
      c.doses += (s.items || []).reduce((acc, i) => acc + Number(i.qty || 0), 0);
      if (s.type === "venda") {
        c.totalBought += Number(s.total || 0);
        c.totalPaid += Number(s.paidAmount || 0);
        c.totalPending += Number(s.pendingAmount || 0);
        if (s.paymentStatus === "parcial") c.hasPartial = true;
        if (s.paymentStatus === "decidindo") c.hasDeciding = true;
      } else if (s.type === "doacao" || s.type === "cortesia") {
        c.donationCount += 1;
      }
      const d = String(s.date || "");
      if (d && d > c.lastDate) c.lastDate = d;
      c.sales.push(s);
    });

    return Object.values(map).map((c) => {
      c.totalBought = Number(c.totalBought.toFixed(2));
      c.totalPaid = Number(c.totalPaid.toFixed(2));
      c.totalPending = Number(c.totalPending.toFixed(2));
      if (c.totalPending > 0.009) {
        c.statusKey = c.hasPartial || c.totalPaid > 0.009 && c.sales.some((s) => s.paymentStatus === "parcial") ? "parcial" : "devendo";
      } else if (c.hasDeciding) {
        c.statusKey = "decidindo";
      } else if (c.totalBought > 0.009) {
        c.statusKey = "pago";
      } else {
        c.statusKey = "doacao";
      }
      return c;
    });
  }

  function renderClientsDashboard() {
    const kpiBox = document.getElementById("clientsKpis");
    const tbody = document.getElementById("adminClientsTableBody");
    if (!kpiBox || !tbody) return;

    const all = getClientsSummary();
    const debtors = all.filter((c) => c.totalPending > 0.009);
    const deciding = all.filter((c) => c.hasDeciding);
    const totalPaid = all.reduce((a, c) => a + c.totalPaid, 0);
    const totalPending = all.reduce((a, c) => a + c.totalPending, 0);
    const totalBought = all.reduce((a, c) => a + c.totalBought, 0);

    kpiBox.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Clientes Cadastrados</div>
        <div class="kpi-value">${all.length}</div>
        <div class="kpi-sub">Total comprado: ${formatCurrency(totalBought)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Já Pago (Recebido)</div>
        <div class="kpi-value" style="color: #4ade80; font-size: 1.45rem;">${formatCurrency(totalPaid)}</div>
        <div class="kpi-sub">${all.filter((c) => c.totalPending <= 0.009 && c.totalBought > 0).length} clientes 100% quitados</div>
      </div>
      <div class="kpi-card ${totalPending > 0 ? "alert-danger" : ""}">
        <div class="kpi-label">Total que Falta Pagar (Devendo)</div>
        <div class="kpi-value" style="color: ${totalPending > 0 ? "#f87171" : "#4ade80"}; font-size: 1.45rem;">${formatCurrency(totalPending)}</div>
        <div class="kpi-sub">${debtors.length} ${debtors.length === 1 ? "cliente com saldo em aberto" : "clientes com saldo em aberto"}</div>
      </div>
      <div class="kpi-card ${deciding.length > 0 ? "alert-warn" : ""}">
        <div class="kpi-label">Decidindo / Em Avaliação</div>
        <div class="kpi-value" style="color: #d8b4fe; font-size: 1.45rem;">${deciding.length}</div>
        <div class="kpi-sub">${all.filter((c) => c.donationCount > 0).length} clientes com registro de doação</div>
      </div>
    `;

    const q = state.clientsSearch.trim().toLowerCase();
    let filtered = all.filter((c) => {
      if (state.clientsFilter === "devendo" && c.totalPending <= 0.009) return false;
      if (state.clientsFilter === "parcial" && !c.hasPartial) return false;
      if (state.clientsFilter === "decidindo" && !c.hasDeciding) return false;
      if (state.clientsFilter === "pago" && (c.totalPending > 0.009 || c.totalBought <= 0.009)) return false;
      if (state.clientsFilter === "doacao" && c.donationCount === 0) return false;

      if (q) {
        const itemsHay = c.sales.map((s) => (s.items || []).map((i) => `${i.name} ${i.rawName || ""}`).join(" ")).join(" ");
        const hay = `${c.name} ${itemsHay}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.clientsSort === "debt") {
        if (b.totalPending !== a.totalPending) return b.totalPending - a.totalPending;
        if (b.hasDeciding !== a.hasDeciding) return (b.hasDeciding ? 1 : 0) - (a.hasDeciding ? 1 : 0);
        return b.totalBought - a.totalBought;
      }
      if (state.clientsSort === "total") return b.totalBought - a.totalBought;
      if (state.clientsSort === "recent") return (b.lastDate || "").localeCompare(a.lastDate || "");
      return a.name.localeCompare(b.name, "pt-BR");
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 34px; color: var(--text-secondary);">Nenhum cliente encontrado com esse filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((c) => {
        let statusBadge = `<span class="badge badge-available">🟢 Quitado</span>`;
        if (c.totalPending > 0.009 && c.hasPartial) statusBadge = `<span class="badge badge-partial">🟡 Parcial</span>`;
        else if (c.totalPending > 0.009) statusBadge = `<span class="badge badge-out">🔴 Devendo</span>`;
        else if (c.hasDeciding) statusBadge = `<span class="badge badge-deciding">🟣 Decidindo</span>`;
        else if (c.totalBought <= 0.009) statusBadge = `<span class="badge badge-cat">🎁 Doação</span>`;

        const canReceive = c.totalPending > 0.009 || c.hasDeciding;
        return `
          <tr>
            <td>
              <strong style="color: var(--text-primary);">${escapeHtml(c.name)}</strong>
              <span style="display: block; font-size: 0.72rem; color: var(--text-muted);">Última data: ${formatDateBR(c.lastDate)}</span>
            </td>
            <td>
              <strong>${c.visits}</strong> ${c.visits === 1 ? "atendimento" : "atendimentos"}
              <span style="display: block; font-size: 0.73rem; color: var(--text-secondary);">${c.doses} unid./doses${c.donationCount ? ` • ${c.donationCount} doação` : ""}</span>
            </td>
            <td style="font-weight: 700; color: var(--gold-200);">${formatCurrency(c.totalBought)}</td>
            <td style="font-weight: 700; color: #4ade80;">${formatCurrency(c.totalPaid)}</td>
            <td style="font-weight: 800; color: ${c.totalPending > 0.009 ? "#f87171" : "var(--text-muted)"};">${formatCurrency(c.totalPending)}</td>
            <td>${statusBadge}</td>
            <td>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                <button type="button" class="btn btn-outline btn-sm" data-client-detail="${escapeHtml(c.key)}">👁 Detalhes</button>
                ${
                  canReceive
                    ? `<button type="button" class="btn btn-gold btn-sm" data-client-receive="${escapeHtml(c.key)}">💵 Receber</button>`
                    : ""
                }
                ${
                  c.totalPending > 0.009
                    ? `<button type="button" class="btn btn-whatsapp btn-sm" data-client-wa="${escapeHtml(c.key)}" title="Enviar resumo da pendência via WhatsApp">📱 Cobrar</button>`
                    : ""
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function openClientDetailModal(clientKeyOrName) {
    const key = String(clientKeyOrName || "").trim().toUpperCase();
    const client = getClientsSummary().find((c) => c.key === key);
    if (!client) return;

    const sortedSales = [...client.sales].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const cardsHtml = sortedSales
      .map((s) => {
        const meta = getSaleTypeMeta(s.type);
        const payMeta = getPaymentStatusMeta(s.paymentStatus);
        const isOpen = s.type === "venda" && (Number(s.pendingAmount || 0) > 0.009 || s.paymentStatus === "decidindo");
        const itemsHtml = (s.items || [])
          .map(
            (i) =>
              `<div style="font-size: 0.82rem; color: var(--text-secondary);">• <strong>${i.qty}x</strong> ${escapeHtml(i.name)}${
                i.concentration ? ` (${escapeHtml(i.concentration)})` : ""
              }${i.lineTotal > 0 ? ` — <span style="color: var(--gold-200);">${formatCurrency(i.lineTotal)}</span>` : ""}</div>`
          )
          .join("");

        const payHistHtml =
          Array.isArray(s.payments) && s.payments.length > 0
            ? `<div style="margin-top: 8px; padding-top: 6px; border-top: 1px dashed rgba(212,166,68,0.2); font-size: 0.74rem; color: var(--text-muted);">
                <strong style="color: #4ade80;">Pagamentos registrados:</strong>
                ${s.payments.map((p) => `<div>✓ ${formatDateBR(p.date)} — ${formatCurrency(p.amount)} (${escapeHtml(p.method)})${p.note ? ` • ${escapeHtml(p.note)}` : ""}</div>`).join("")}
               </div>`
            : "";

        return `
          <div class="client-history-card ${isOpen ? "is-debt" : ""}">
            <div class="client-history-head">
              <div>
                <strong>${formatDateBR(s.date)}</strong>
                <span class="badge ${meta.badge}" style="margin-left: 6px;">${escapeHtml(meta.label)}</span>
                ${s.type === "venda" ? `<span class="badge ${payMeta.badge}" style="margin-left: 4px;">${escapeHtml(payMeta.label)}</span>` : ""}
              </div>
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                ${
                  s.type === "venda"
                    ? `<span style="font-size: 0.82rem;">Total: <strong style="color: var(--gold-200);">${formatCurrency(s.total)}</strong> • Pago: <strong style="color: #4ade80;">${formatCurrency(s.paidAmount)}</strong>${
                        s.pendingAmount > 0.009 ? ` • Falta: <strong style="color: #f87171;">${formatCurrency(s.pendingAmount)}</strong>` : ""
                      }</span>`
                    : `<span style="font-size: 0.8rem; color: var(--text-muted);">Sem cobrança</span>`
                }
                ${
                  isOpen
                    ? `<button type="button" class="btn btn-gold btn-sm" data-modal-receive-sale="${escapeHtml(s.id)}">💵 Receber / Quitar</button>`
                    : ""
                }
              </div>
            </div>
            ${itemsHtml}
            ${payHistHtml}
          </div>
        `;
      })
      .join("");

    document.getElementById("clientDetailContent").innerHTML = `
      <span class="section-tag">Ficha Completa do Cliente</span>
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px;">
        <div>
          <h3 class="section-title" style="font-size: 1.5rem; margin: 0;">${escapeHtml(client.name)}</h3>
          <span style="font-size: 0.82rem; color: var(--text-secondary);">${client.visits} atendimentos • ${client.doses} unidades/doses • Última visita: ${formatDateBR(client.lastDate)}</span>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          ${
            client.totalPending > 0.009
              ? `<button type="button" class="btn btn-gold btn-sm" data-modal-receive-client="${escapeHtml(client.key)}">💵 Receber / Abater Dívida</button>
                 <button type="button" class="btn btn-whatsapp btn-sm" data-modal-wa-client="${escapeHtml(client.key)}">📱 Cobrar no WhatsApp</button>`
              : ""
          }
        </div>
      </div>

      <div class="payment-summary-cards">
        <div class="payment-mini-card">
          <span>Total Comprado</span>
          <strong style="color: var(--gold-200);">${formatCurrency(client.totalBought)}</strong>
        </div>
        <div class="payment-mini-card">
          <span>Quanto Já Pagou</span>
          <strong style="color: #4ade80;">${formatCurrency(client.totalPaid)}</strong>
        </div>
        <div class="payment-mini-card">
          <span>Quanto Falta Pagar</span>
          <strong style="color: ${client.totalPending > 0.009 ? "#f87171" : "#4ade80"};">${formatCurrency(client.totalPending)}</strong>
        </div>
      </div>

      <div class="client-history-list">${cardsHtml}</div>
    `;

    document.getElementById("clientDetailModal").classList.remove("hidden");
  }

  function openReceivePaymentModal(mode, targetId) {
    document.getElementById("receivePayMode").value = mode;
    document.getElementById("receivePayTargetId").value = targetId;
    document.getElementById("receivePayDate").value = getTodayISO();
    document.getElementById("receivePayMethod").value = "Pix";
    document.getElementById("receivePayNote").value = "";

    const setTotalWrap = document.getElementById("receivePaySetTotalWrap");
    const setTotalInput = document.getElementById("receivePaySetTotal");
    setTotalWrap.classList.add("hidden");
    setTotalInput.value = "";

    let total = 0;
    let paid = 0;
    let pending = 0;

    if (mode === "sale") {
      const s = state.sales.find((item) => item.id === targetId);
      if (!s) return;
      total = Number(s.total || 0);
      paid = Number(s.paidAmount || 0);
      pending = Number(s.pendingAmount || 0);
      document.getElementById("receivePayTitle").textContent = `Receber — ${s.clientName}`;
      document.getElementById("receivePaySub").textContent = `Atendimento de ${formatDateBR(s.date)} • ${(s.items || []).map((i) => `${i.qty}x ${i.name}`).join(", ")}`;
      if (s.paymentStatus === "decidindo" && total <= 0) {
        setTotalWrap.classList.remove("hidden");
        setTotalInput.value = "";
      }
    } else {
      const client = getClientsSummary().find((c) => c.key === targetId);
      if (!client) return;
      if (client.totalPending <= 0.009 && client.hasDeciding) {
        const decSale = client.sales.find((s) => s.paymentStatus === "decidindo");
        if (decSale) {
          openReceivePaymentModal("sale", decSale.id);
          return;
        }
      }
      total = client.totalBought;
      paid = client.totalPaid;
      pending = client.totalPending;
      document.getElementById("receivePayTitle").textContent = `Receber de ${client.name}`;
      document.getElementById("receivePaySub").textContent = `Abate automaticamente nas vendas em aberto mais antigas deste cliente.`;
    }

    document.getElementById("receivePaySummary").innerHTML = `
      <div class="payment-mini-card"><span>Total</span><strong style="color: var(--gold-200);">${formatCurrency(total)}</strong></div>
      <div class="payment-mini-card"><span>Já Pago</span><strong style="color: #4ade80;">${formatCurrency(paid)}</strong></div>
      <div class="payment-mini-card"><span>Falta Pagar</span><strong style="color: #f87171;">${formatCurrency(pending)}</strong></div>
    `;
    document.getElementById("receivePayAmount").value = pending > 0 ? pending.toFixed(2) : "";
    document.getElementById("receivePaymentModal").dataset.maxPending = String(pending);
    document.getElementById("receivePaymentModal").classList.remove("hidden");
    setTimeout(() => document.getElementById("receivePayAmount").focus(), 60);
  }

  function applyReceivePayment() {
    const mode = document.getElementById("receivePayMode").value;
    const targetId = document.getElementById("receivePayTargetId").value;
    const amount = Number(parseFloat(document.getElementById("receivePayAmount").value) || 0);
    const date = document.getElementById("receivePayDate").value || getTodayISO();
    const method = document.getElementById("receivePayMethod").value || "Pix";
    const note = document.getElementById("receivePayNote").value.trim();
    const customTotal = Number(parseFloat(document.getElementById("receivePaySetTotal").value) || 0);

    if (amount <= 0) {
      showToast("Informe um valor recebido maior que R$ 0,00.");
      return false;
    }

    if (mode === "sale") {
      const idx = state.sales.findIndex((s) => s.id === targetId);
      if (idx === -1) return false;
      const s = state.sales[idx];
      if (s.paymentStatus === "decidindo" && Number(s.total || 0) <= 0) {
        const agreed = customTotal > 0 ? customTotal : amount;
        s.total = Number(agreed.toFixed(2));
        s.subtotal = s.total;
        s.profit = Number((s.total - Number(s.totalCost || 0)).toFixed(2));
        s.paymentStatus = "devendo";
      }
      const maxAllow = Math.max(0, Number((s.total - Number(s.paidAmount || 0)).toFixed(2)));
      const applied = Math.min(amount, maxAllow > 0 ? maxAllow : amount);
      s.paidAmount = Number((Number(s.paidAmount || 0) + applied).toFixed(2));
      s.pendingAmount = Number(Math.max(0, s.total - s.paidAmount).toFixed(2));
      s.payment = method;
      if (!Array.isArray(s.payments)) s.payments = [];
      s.payments.push({ date, amount: Number(applied.toFixed(2)), method, note });
      state.sales[idx] = normalizeSalePayment(s);
    } else {
      let remaining = amount;
      const openSales = state.sales
        .filter((s) => s.type === "venda" && String(s.clientName || "").trim().toUpperCase() === targetId && Number(s.pendingAmount || 0) > 0.009)
        .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

      if (openSales.length === 0) {
        showToast("Este cliente não possui saldo pendente em aberto.");
        return false;
      }

      openSales.forEach((s) => {
        if (remaining <= 0.009) return;
        const payNow = Math.min(remaining, Number(s.pendingAmount || 0));
        s.paidAmount = Number((Number(s.paidAmount || 0) + payNow).toFixed(2));
        s.pendingAmount = Number(Math.max(0, Number(s.total || 0) - s.paidAmount).toFixed(2));
        s.payment = method;
        if (!Array.isArray(s.payments)) s.payments = [];
        s.payments.push({ date, amount: Number(payNow.toFixed(2)), method, note: note || "Recebimento consolidado" });
        const sIdx = state.sales.findIndex((item) => item.id === s.id);
        if (sIdx !== -1) state.sales[sIdx] = normalizeSalePayment(s);
        remaining = Number((remaining - payNow).toFixed(2));
      });
    }

    saveSales();
    renderAdminDashboard();
    document.getElementById("receivePaymentModal").classList.add("hidden");
    const detailModal = document.getElementById("clientDetailModal");
    if (detailModal && !detailModal.classList.contains("hidden")) {
      if (mode === "client") openClientDetailModal(targetId);
      else {
        const s = state.sales.find((i) => i.id === targetId);
        if (s) openClientDetailModal(s.clientName);
      }
    }
    showToast(`Pagamento de ${formatCurrency(amount)} registrado com sucesso!`);
    return true;
  }

  function sendDebtWhatsApp(clientKey) {
    const client = getClientsSummary().find((c) => c.key === clientKey);
    if (!client || client.totalPending <= 0.009) return;

    const openSales = client.sales
      .filter((s) => s.type === "venda" && Number(s.pendingAmount || 0) > 0.009)
      .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

    const lines = [
      `Olá, *${client.name}*! Tudo bem?`,
      `Aqui é da clínica *${CLINIC.doctorName}*.`,
      `Segue o resumo dos atendimentos em aberto:`,
      ""
    ];
    openSales.forEach((s) => {
      const itemsTxt = (s.items || []).map((i) => `${i.qty}x ${i.name}`).join(" + ");
      lines.push(`• ${formatDateBR(s.date)}: ${itemsTxt} — Falta: *${formatMoneyRaw(s.pendingAmount)}*`);
    });
    lines.push("", `*TOTAL EM ABERTO: ${formatMoneyRaw(client.totalPending)}*`, "", "Qualquer dúvida estou à disposição!");
    window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  }

  function exportClientsCSV() {
    const list = getClientsSummary().sort((a, b) => b.totalPending - a.totalPending || b.totalBought - a.totalBought);
    if (list.length === 0) {
      showToast("Não há clientes registrados para exportar.");
      return;
    }
    const headers = ["Cliente", "Última Data", "Atendimentos", "Qtd Doses", "Total Comprado (R$)", "Quanto Pagou (R$)", "Falta Pagar (R$)", "Situação"];
    const rows = list.map((c) => [
      c.name,
      formatDateBR(c.lastDate),
      c.visits,
      c.doses,
      c.totalBought.toFixed(2).replace(".", ","),
      c.totalPaid.toFixed(2).replace(".", ","),
      c.totalPending.toFixed(2).replace(".", ","),
      c.totalPending > 0.009 ? (c.hasPartial ? "Parcial" : "Devendo") : c.hasDeciding ? "Decidindo" : c.totalBought > 0 ? "Quitado" : "Doação"
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes-contas-a-receber-dr-italo-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Relatório de clientes e devedores exportado (CSV)!");
  }

  // ==================== FORNECEDORES & COTAÇÃO DE PREÇOS ====================
  function renderSuppliersDashboard() {
    const spendBox = document.getElementById("suppliersSpendGrid");
    const tbody = document.getElementById("supplierPricesTableBody");
    if (!spendBox || !tbody) return;

    const spendMap = {};
    state.entries.forEach((e) => {
      const sup = String(e.supplier || "Não informado").trim().toUpperCase();
      if (!spendMap[sup]) spendMap[sup] = { supplier: sup, count: 0, total: 0 };
      spendMap[sup].count += 1;
      spendMap[sup].total += Number(e.totalCost || 0);
    });
    const rankedSup = Object.values(spendMap).sort((a, b) => b.total - a.total);
    if (rankedSup.length === 0) {
      spendBox.innerHTML = `<span style="font-size: 0.84rem; color: var(--text-muted);">Nenhuma compra registrada ainda.</span>`;
    } else {
      spendBox.innerHTML = rankedSup
        .map(
          (s, idx) => `
          <div class="ranking-card">
            <div style="font-size: 0.7rem; color: var(--gold-300); font-weight: 700;">#${idx + 1} FORNECEDOR</div>
            <strong style="display: block; margin-top: 2px; font-size: 0.92rem;">${escapeHtml(s.supplier)}</strong>
            <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 4px;">
              <strong style="color: #38bdf8;">${formatCurrency(s.total)}</strong> • ${s.count} ${s.count === 1 ? "item" : "itens"}
            </div>
          </div>
        `
        )
        .join("");
    }

    const q = state.supplierQuoteSearch.trim().toLowerCase();
    const list = state.supplierPrices.filter((item) => !q || String(item.name || "").toLowerCase().includes(q));
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; padding: 30px; color: var(--text-secondary);">Nenhuma cotação encontrada.</td></tr>`;
      return;
    }

    const cols = ["alphamed", "pineda", "granfarma", "holtec", "phd"];
    const colLabels = { alphamed: "ALPHAMED", pineda: "PINEDA", granfarma: "GRAN-FARMA", holtec: "HOLTEC", phd: "PHD" };

    tbody.innerHTML = list
      .map((item) => {
        const valid = cols
          .map((k) => ({ key: k, val: item[k] }))
          .filter((x) => x.val !== null && x.val !== undefined && Number(x.val) > 0);
        const minObj = valid.length ? valid.reduce((m, cur) => (cur.val < m.val ? cur : m), valid[0]) : null;
        const minVal = minObj ? minObj.val : null;

        const cell = (k) => {
          const v = item[k];
          if (v === null || v === undefined || v === "") return `<span style="color: var(--text-muted);">—</span>`;
          const isBest = minVal !== null && Math.abs(Number(v) - Number(minVal)) < 0.005;
          return isBest
            ? `<span class="badge-best-price">${formatCurrency(v)}</span>`
            : `<span style="color: var(--text-secondary);">${formatCurrency(v)}</span>`;
        };

        const bestText = minObj
          ? `<strong style="color: #4ade80;">${formatCurrency(minObj.val)}</strong><span style="display:block; font-size:0.7rem; color:var(--text-muted);">${colLabels[minObj.key]}</span>`
          : `<span style="color: var(--text-muted);">—</span>`;

        const vendaVal = item.venda !== null && item.venda !== undefined && Number(item.venda) > 0 ? Number(item.venda) : null;
        const marginTxt =
          vendaVal && minVal
            ? `<span style="display:block; font-size:0.7rem; color:#4ade80;">+${Math.round(((vendaVal - minVal) / minVal) * 100)}%</span>`
            : "";

        return `
          <tr>
            <td><strong>${escapeHtml(item.name)}</strong></td>
            <td>${cell("alphamed")}</td>
            <td>${cell("pineda")}</td>
            <td>${cell("granfarma")}</td>
            <td>${cell("holtec")}</td>
            <td>${cell("phd")}</td>
            <td>${bestText}</td>
            <td>${vendaVal ? `<strong style="color: var(--gold-200);">${formatCurrency(vendaVal)}</strong>${marginTxt}` : `<span style="color: var(--text-muted);">—</span>`}</td>
            <td><button type="button" class="btn btn-ghost btn-sm" data-edit-sq="${escapeHtml(item.id)}">✏️ Editar</button></td>
          </tr>
        `;
      })
      .join("");
  }

  function openSupplierQuoteModal(sqId) {
    const item = sqId ? state.supplierPrices.find((i) => i.id === sqId) : null;
    document.getElementById("supplierQuoteModalTitle").textContent = item ? "Editar Cotação" : "Nova Cotação de Fornecedor";
    document.getElementById("sqId").value = item ? item.id : "";
    document.getElementById("sqName").value = item ? item.name : "";
    document.getElementById("sqAlphamed").value = item && item.alphamed !== null ? item.alphamed : "";
    document.getElementById("sqPineda").value = item && item.pineda !== null ? item.pineda : "";
    document.getElementById("sqGranfarma").value = item && item.granfarma !== null ? item.granfarma : "";
    document.getElementById("sqHoltec").value = item && item.holtec !== null ? item.holtec : "";
    document.getElementById("sqPhd").value = item && item.phd !== null ? item.phd : "";
    document.getElementById("sqVenda").value = item && item.venda !== null ? item.venda : "";
    document.getElementById("deleteSupplierQuoteBtn").classList.toggle("hidden", !item);
    document.getElementById("supplierQuoteModal").classList.remove("hidden");
  }

  // ==================== EVENTOS ====================
  function bindEvents() {
    // Botões de objetivos na Hero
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
      if (catSection) catSection.scrollIntoView({ behavior: "smooth", block: "start" });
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

    // Fechar modais públicos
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

    // Acesso Admin (Senha persistente — só desloga ao clicar em "Sair")
    const openAdminFlow = (e) => {
      if (e) e.preventDefault();
      if (state.isAdmin) {
        switchView(false);
        return;
      }
      if (isAuthenticated()) {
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
        localStorage.setItem(STORAGE_KEYS.adminAuth, "1");
        document.getElementById("pinModal").classList.add("hidden");
        switchView(true);
        showToast("Bem-vindo ao PAINEL ADMIN, Dr. Italo!");
      } else {
        document.getElementById("pinErrorMsg").classList.remove("hidden");
      }
    });

    document.getElementById("backToCatalogBtn").addEventListener("click", () => switchView(false));
    document.getElementById("logoutAdminBtn").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.adminAuth);
      localStorage.setItem(STORAGE_KEYS.adminViewOpen, "0");
      switchView(false);
      showToast("Sessão administrativa encerrada.");
    });

    // Mantém sessão ativa caso o usuário use voltar/avançar do navegador
    window.addEventListener("popstate", () => {
      if (isAuthenticated() && window.location.hash === "#painel-admin" && !state.isAdmin) {
        switchView(true, false);
      }
    });

    // Botões Olhinho (Modo Privacidade — ocultar/mostrar valores R$)
    document.querySelectorAll("[data-toggle-privacy]").forEach((btn) => {
      btn.addEventListener("click", toggleAdminValuesPrivacy);
    });

    // Atalhos rápidos no topo do Admin
    document.getElementById("quickEntryBtn").addEventListener("click", () => openEntryModal(null));
    document.getElementById("quickSaleBtn").addEventListener("click", () => openSaleModal(null));
    document.getElementById("quickQuoteBtn").addEventListener("click", () => switchAdminTab("quotes"));

    // Abas do Admin
    document.querySelectorAll(".admin-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchAdminTab(btn.dataset.tab));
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

    // Modal Movimentar Estoque (por lote, com fornecedor/custo na entrada e finalidade na saída)
    document.getElementById("closeMoveModal").addEventListener("click", () => {
      document.getElementById("moveStockModal").classList.add("hidden");
    });
    document.getElementById("moveType").addEventListener("change", refreshMoveBatchOptions);
    document.getElementById("moveBatchSelect").addEventListener("change", toggleMoveConditionalFields);
    document.getElementById("moveAlsoRecordSale").addEventListener("change", toggleMoveConditionalFields);
    document.getElementById("moveSaleType").addEventListener("change", toggleMoveConditionalFields);

    document.getElementById("moveStockForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("moveProductId").value;
      const type = document.getElementById("moveType").value;
      const qty = Math.max(1, parseInt(document.getElementById("moveQty").value, 10) || 1);
      const batchId = document.getElementById("moveBatchSelect").value;
      const note = document.getElementById("moveNote").value.trim();

      const p = state.products.find((item) => item.id === id);
      if (!p) return;
      normalizeProductBatches(p);

      if (type === "entrada") {
        const supplier = document.getElementById("moveSupplier").value.trim();
        const unitCost = parseFloat(document.getElementById("moveUnitCost").value) || 0;
        const updateCost = document.getElementById("moveUpdateProductCost").checked;
        if (!supplier) {
          showToast("Informe o fornecedor da entrada.");
          return;
        }
        const ok = recordEntryTransaction({
          date: getTodayISO(),
          supplier,
          productId: p.id,
          batchId,
          newBatchCode: document.getElementById("moveNewBatchCode").value.trim(),
          newBatchExpiry: document.getElementById("moveNewBatchExpiry").value,
          qty,
          unitCost,
          updateProductCost: updateCost,
          invoice: "",
          notes: note
        });
        if (!ok) return;
        showToast(`Entrada de ${qty} doses registrada (${supplier} • ${formatCurrency(qty * unitCost)})!`);
      } else {
        const batch = p.batches.find((b) => b.id === batchId);
        if (!batch || batch.qty < qty) {
          showToast(`Saldo insuficiente no lote ${batch ? batch.code : ""}! Disponível: ${batch ? batch.qty : 0} doses.`);
          return;
        }
        const alsoSale = document.getElementById("moveAlsoRecordSale").checked;
        if (alsoSale) {
          const saleType = document.getElementById("moveSaleType").value;
          const unitPrice = saleType === "venda" ? parseFloat(document.getElementById("moveSaleUnitPrice").value) || 0 : 0;
          const payment = document.getElementById("moveSalePayment").value;
          const movePayStatus = (document.getElementById("moveSalePaymentStatus") && document.getElementById("moveSalePaymentStatus").value) || "pago";
          recordSaleTransaction({
            date: getTodayISO(),
            clientName: note || (saleType === "venda" ? "Paciente (baixa rápida)" : getSaleTypeMeta(saleType).label),
            type: saleType,
            payment,
            paymentStatus: movePayStatus,
            paidAmount: movePayStatus === "pago" ? unitPrice * qty : 0,
            discount: 0,
            notes: "",
            items: [
              {
                productId: p.id,
                name: p.name,
                concentration: p.concentration,
                batchId: batch.id,
                batchCode: batch.code,
                qty,
                unitCost: Number(batch.unitCost > 0 ? batch.unitCost : p.costPrice || 0),
                unitPrice
              }
            ]
          });
          showToast(`Saída (${getSaleTypeMeta(saleType).label}) registrada no Painel Financeiro!`);
        } else {
          batch.qty = Math.max(0, batch.qty - qty);
          normalizeProductBatches(p);
          saveProducts();
          addMovement(p, "saida", qty, `Saída Lote ${batch.code}${note ? " • " + note : ""}`);
          showToast(`Saída registrada no lote ${batch.code}! Saldo: ${p.stock} doses.`);
        }
      }

      document.getElementById("moveStockModal").classList.add("hidden");
      renderAdminDashboard();
    });

    // Modal dedicado: Registrar Entrada de Produto (Fornecedor & Custo)
    const closeEntryModal = () => document.getElementById("entryModal").classList.add("hidden");
    document.getElementById("closeEntryModal").addEventListener("click", closeEntryModal);
    document.getElementById("cancelEntryModalBtn").addEventListener("click", closeEntryModal);
    document.getElementById("entryProductSelect").addEventListener("change", syncEntryProductFields);
    document.getElementById("entryBatchSelect").addEventListener("change", toggleEntryNewBatchFields);
    document.getElementById("entryQty").addEventListener("input", updateEntryTotalDisplay);
    document.getElementById("entryUnitCost").addEventListener("input", updateEntryTotalDisplay);

    document.getElementById("entryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const ok = recordEntryTransaction({
        date: document.getElementById("entryDate").value || getTodayISO(),
        supplier: document.getElementById("entrySupplier").value.trim(),
        productId: document.getElementById("entryProductSelect").value,
        batchId: document.getElementById("entryBatchSelect").value,
        newBatchCode: document.getElementById("entryNewBatchCode").value.trim(),
        newBatchExpiry: document.getElementById("entryNewBatchExpiry").value,
        qty: document.getElementById("entryQty").value,
        unitCost: document.getElementById("entryUnitCost").value,
        updateProductCost: document.getElementById("entryUpdateCostCheck").checked,
        invoice: document.getElementById("entryInvoice").value.trim(),
        notes: document.getElementById("entryNotes").value.trim()
      });
      if (ok) {
        closeEntryModal();
        renderAdminDashboard();
        showToast("Entrada com fornecedor e custo registrada com sucesso!");
      }
    });

    // Modal Criar/Editar Produto + Múltiplos Lotes
    document.getElementById("addNewProductBtn").addEventListener("click", () => openEditModal(null));
    const closeEdit = () => document.getElementById("editProductModal").classList.add("hidden");
    document.getElementById("closeEditModal").addEventListener("click", closeEdit);
    document.getElementById("cancelEditBtn").addEventListener("click", closeEdit);

    document.getElementById("addBatchRowBtn").addEventListener("click", () => {
      const count = document.querySelectorAll("#editBatchesContainer .batch-row").length + 1;
      appendBatchRow({
        code: `LT-${new Date().getFullYear()}L${String(count).padStart(2, "0")}`,
        expiry: addDaysISO(getTodayISO(), 365),
        qty: 0
      });
    });

    document.getElementById("editBatchesContainer").addEventListener("input", (e) => {
      if (e.target.classList.contains("batch-qty-input")) updateEditTotalStockDisplay();
    });

    document.getElementById("editBatchesContainer").addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-batch-btn");
      if (!btn) return;
      const rows = document.querySelectorAll("#editBatchesContainer .batch-row");
      if (rows.length <= 1) {
        showToast("Mantenha pelo menos 1 lote cadastrado (você pode zerar a quantidade se acabou).");
        return;
      }
      btn.closest(".batch-row").remove();
      updateEditTotalStockDisplay();
    });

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

    // Eventos Aba ORÇAMENTOS
    document.getElementById("quoteProductSelect").addEventListener("change", syncQuoteUnitPrice);
    document.getElementById("quoteDiscount").addEventListener("input", renderQuoteDraft);

    document.getElementById("quoteAddItemBtn").addEventListener("click", () => {
      const prodId = document.getElementById("quoteProductSelect").value;
      const p = state.products.find((i) => i.id === prodId);
      if (!p) return;
      const qty = Math.max(1, parseInt(document.getElementById("quoteItemQty").value, 10) || 1);
      const unitPrice = Math.max(0, parseFloat(document.getElementById("quoteItemPrice").value) || 0);

      const existing = state.quoteDraftItems.find((i) => i.productId === p.id && i.unitPrice === unitPrice);
      if (existing) {
        existing.qty += qty;
      } else {
        state.quoteDraftItems.push({
          productId: p.id,
          name: p.name,
          concentration: p.concentration,
          qty,
          unitPrice
        });
      }
      document.getElementById("quoteItemQty").value = "1";
      renderQuoteDraft();
    });

    document.getElementById("quoteDraftItemsList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-quote-item]");
      if (!btn) return;
      state.quoteDraftItems.splice(parseInt(btn.dataset.removeQuoteItem, 10), 1);
      renderQuoteDraft();
    });

    document.getElementById("generateQuoteBtn").addEventListener("click", generateQuote);
    document.getElementById("clearQuoteDraftBtn").addEventListener("click", () => {
      state.quoteDraftItems = [];
      document.getElementById("quoteClientName").value = "";
      document.getElementById("quoteClientPhone").value = "";
      document.getElementById("quoteDiscount").value = "0";
      document.getElementById("quoteNotes").value = "";
      renderQuoteDraft();
    });

    document.getElementById("savedQuotesList").addEventListener("click", (e) => {
      const viewBtn = e.target.closest("[data-view-quote]");
      const approveBtn = e.target.closest("[data-approve-quote]");
      const delBtn = e.target.closest("[data-del-quote]");

      if (viewBtn) {
        const q = state.quotes.find((i) => i.id === viewBtn.dataset.viewQuote);
        if (q) openQuotePaperModal(q);
      }
      if (approveBtn) {
        const q = state.quotes.find((i) => i.id === approveBtn.dataset.approveQuote);
        if (q) openSaleModal(q);
      }
      if (delBtn) {
        if (!confirm("Remover este orçamento do histórico?")) return;
        state.quotes = state.quotes.filter((i) => i.id !== delBtn.dataset.delQuote);
        saveQuotes();
        renderSavedQuotes();
      }
    });

    // Modal Papel Timbrado do Orçamento
    document.getElementById("closeQuotePaperModal").addEventListener("click", () => {
      document.getElementById("quotePaperModal").classList.add("hidden");
    });
    document.getElementById("shareQuoteImageBtn").addEventListener("click", () => {
      downloadOrShareQuotePNG(state.activeQuotePaper);
    });
    document.getElementById("printQuotePdfBtn").addEventListener("click", () => window.print());
    document.getElementById("sendQuoteWhatsAppBtn").addEventListener("click", () => {
      sendQuoteTextWhatsApp(state.activeQuotePaper);
    });
    document.getElementById("convertQuoteToSaleBtn").addEventListener("click", () => {
      if (!state.activeQuotePaper) return;
      document.getElementById("quotePaperModal").classList.add("hidden");
      openSaleModal(state.activeQuotePaper);
    });

    // Eventos Aba FINANCEIRO, ENTRADAS & SAÍDAS
    document.getElementById("salesTabEntryBtn").addEventListener("click", () => openEntryModal(null));
    document.getElementById("salesTabNewBtn").addEventListener("click", () => openSaleModal(null));
    document.getElementById("exportSalesCsvBtn").addEventListener("click", exportSalesCSV);
    document.getElementById("exportEntriesCsvBtn").addEventListener("click", exportEntriesCSV);
    document.getElementById("printSalesReportBtn").addEventListener("click", openSalesPrintModal);
    document.getElementById("closeSalesPrintModal").addEventListener("click", () => {
      document.getElementById("salesPrintModal").classList.add("hidden");
    });
    document.getElementById("triggerPrintSalesBtn").addEventListener("click", () => window.print());

    document.querySelectorAll("[data-sales-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.salesPeriod = btn.dataset.salesPeriod;
        state.salesDateFrom = "";
        state.salesDateTo = "";
        document.getElementById("salesDateFrom").value = "";
        document.getElementById("salesDateTo").value = "";
        document.querySelectorAll("[data-sales-period]").forEach((b) => b.classList.toggle("active", b === btn));
        renderSalesReport();
      });
    });

    document.getElementById("salesDateFrom").addEventListener("change", (e) => {
      state.salesDateFrom = e.target.value;
      document.querySelectorAll("[data-sales-period]").forEach((b) => b.classList.remove("active"));
      renderSalesReport();
    });
    document.getElementById("salesDateTo").addEventListener("change", (e) => {
      state.salesDateTo = e.target.value;
      document.querySelectorAll("[data-sales-period]").forEach((b) => b.classList.remove("active"));
      renderSalesReport();
    });
    document.getElementById("salesTypeFilter").addEventListener("change", (e) => {
      state.salesTypeFilter = e.target.value;
      renderSalesReport();
    });

    // Clique nos 3 cards de Saídas Sem Venda (Doação, Uso Próprio, Perda/Roubo) para filtrar rapidamente
    const nonSaleGrid = document.getElementById("nonSaleBreakdownGrid");
    if (nonSaleGrid) {
      const handleNonSaleFilterClick = (card) => {
        const type = card.dataset.filterNonsale;
        const nextType = state.salesTypeFilter === type ? "all" : type;
        state.salesTypeFilter = nextType;
        state.salesPaymentStatusFilter = "all";
        const typeSel = document.getElementById("salesTypeFilter");
        if (typeSel) typeSel.value = nextType;
        const paySel = document.getElementById("salesPaymentStatusFilter");
        if (paySel) paySel.value = "all";
        renderSalesReport();
        if (nextType !== "all") {
          const tableEl = document.getElementById("adminSalesTableBody");
          if (tableEl) tableEl.closest(".table-wrap").scrollIntoView({ behavior: "smooth", block: "start" });
          showToast(`Filtrado: somente ${getSaleTypeMeta(nextType).label}`);
        } else {
          showToast("Filtro limpo: exibindo todas as saídas.");
        }
      };
      nonSaleGrid.addEventListener("click", (e) => {
        const card = e.target.closest("[data-filter-nonsale]");
        if (card) handleNonSaleFilterClick(card);
      });
      nonSaleGrid.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          const card = e.target.closest("[data-filter-nonsale]");
          if (card) {
            e.preventDefault();
            handleNonSaleFilterClick(card);
          }
        }
      });
    }
    const payFilterEl = document.getElementById("salesPaymentStatusFilter");
    if (payFilterEl) {
      payFilterEl.addEventListener("change", (e) => {
        state.salesPaymentStatusFilter = e.target.value;
        renderSalesReport();
      });
    }
    document.getElementById("salesSearchInput").addEventListener("input", (e) => {
      state.salesSearch = e.target.value;
      renderSalesReport();
    });

    document.getElementById("adminSalesTableBody").addEventListener("click", (e) => {
      const recBtn = e.target.closest("[data-receive-sale]");
      const cliBtn = e.target.closest("[data-open-client]");
      const btn = e.target.closest("[data-refund-sale]");
      if (recBtn) openReceivePaymentModal("sale", recBtn.dataset.receiveSale);
      else if (cliBtn) openClientDetailModal(cliBtn.dataset.openClient);
      else if (btn) refundSale(btn.dataset.refundSale);
    });

    // Eventos Aba CLIENTES & DEVEDORES
    document.querySelectorAll("[data-client-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.clientsFilter = btn.dataset.clientFilter;
        document.querySelectorAll("[data-client-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderClientsDashboard();
      });
    });
    document.getElementById("clientsSearchInput").addEventListener("input", (e) => {
      state.clientsSearch = e.target.value;
      renderClientsDashboard();
    });
    document.getElementById("clientsSortSelect").addEventListener("change", (e) => {
      state.clientsSort = e.target.value;
      renderClientsDashboard();
    });
    document.getElementById("exportClientsCsvBtn").addEventListener("click", exportClientsCSV);

    document.getElementById("adminClientsTableBody").addEventListener("click", (e) => {
      const det = e.target.closest("[data-client-detail]");
      const rec = e.target.closest("[data-client-receive]");
      const wa = e.target.closest("[data-client-wa]");
      if (det) openClientDetailModal(det.dataset.clientDetail);
      else if (rec) openReceivePaymentModal("client", rec.dataset.clientReceive);
      else if (wa) sendDebtWhatsApp(wa.dataset.clientWa);
    });

    // Modal Ficha do Cliente
    document.getElementById("closeClientDetailModal").addEventListener("click", () => {
      document.getElementById("clientDetailModal").classList.add("hidden");
    });
    document.getElementById("clientDetailContent").addEventListener("click", (e) => {
      const recSale = e.target.closest("[data-modal-receive-sale]");
      const recCli = e.target.closest("[data-modal-receive-client]");
      const waCli = e.target.closest("[data-modal-wa-client]");
      if (recSale) openReceivePaymentModal("sale", recSale.dataset.modalReceiveSale);
      else if (recCli) openReceivePaymentModal("client", recCli.dataset.modalReceiveClient);
      else if (waCli) sendDebtWhatsApp(waCli.dataset.modalWaClient);
    });

    // Modal Receber / Quitar Pagamento
    const closeReceiveModal = () => document.getElementById("receivePaymentModal").classList.add("hidden");
    document.getElementById("closeReceivePayModal").addEventListener("click", closeReceiveModal);
    document.getElementById("cancelReceivePayBtn").addEventListener("click", closeReceiveModal);
    document.getElementById("receivePayFillFullBtn").addEventListener("click", () => {
      const maxP = Number(document.getElementById("receivePaymentModal").dataset.maxPending || 0);
      const customT = Number(parseFloat(document.getElementById("receivePaySetTotal").value) || 0);
      const targetVal = maxP > 0 ? maxP : customT;
      if (targetVal > 0) document.getElementById("receivePayAmount").value = targetVal.toFixed(2);
    });
    document.getElementById("receivePaymentForm").addEventListener("submit", (e) => {
      e.preventDefault();
      applyReceivePayment();
    });

    // Eventos Aba FORNECEDORES & COTAÇÃO
    document.getElementById("suppliersTabEntryBtn").addEventListener("click", () => openEntryModal(null));
    document.getElementById("supplierQuoteSearch").addEventListener("input", (e) => {
      state.supplierQuoteSearch = e.target.value;
      renderSuppliersDashboard();
    });
    document.getElementById("addSupplierQuoteBtn").addEventListener("click", () => openSupplierQuoteModal(null));
    document.getElementById("supplierPricesTableBody").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-edit-sq]");
      if (btn) openSupplierQuoteModal(btn.dataset.editSq);
    });
    const closeSqModal = () => document.getElementById("supplierQuoteModal").classList.add("hidden");
    document.getElementById("closeSupplierQuoteModal").addEventListener("click", closeSqModal);
    document.getElementById("cancelSupplierQuoteBtn").addEventListener("click", closeSqModal);
    document.getElementById("supplierQuoteForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("sqId").value;
      const numOrNull = (elId) => {
        const v = document.getElementById(elId).value.trim();
        return v === "" ? null : Number(parseFloat(v).toFixed(2));
      };
      const record = {
        id: id || "sup_" + Date.now(),
        name: document.getElementById("sqName").value.trim(),
        alphamed: numOrNull("sqAlphamed"),
        pineda: numOrNull("sqPineda"),
        granfarma: numOrNull("sqGranfarma"),
        holtec: numOrNull("sqHoltec"),
        phd: numOrNull("sqPhd"),
        venda: numOrNull("sqVenda")
      };
      if (id) {
        const idx = state.supplierPrices.findIndex((i) => i.id === id);
        if (idx !== -1) state.supplierPrices[idx] = record;
      } else {
        state.supplierPrices.unshift(record);
      }
      saveSupplierPrices();
      closeSqModal();
      renderSuppliersDashboard();
      showToast("Cotação de fornecedor salva!");
    });
    document.getElementById("deleteSupplierQuoteBtn").addEventListener("click", () => {
      const id = document.getElementById("sqId").value;
      if (!id || !confirm("Excluir esta linha da tabela de cotação?")) return;
      state.supplierPrices = state.supplierPrices.filter((i) => i.id !== id);
      saveSupplierPrices();
      closeSqModal();
      renderSuppliersDashboard();
      showToast("Cotação removida.");
    });

    document.getElementById("adminEntriesTableBody").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-refund-entry]");
      if (btn) refundEntry(btn.dataset.refundEntry);
    });

    // Modal Registrar Saída / Venda
    const closeSaleModal = () => document.getElementById("saleModal").classList.add("hidden");
    document.getElementById("closeSaleModal").addEventListener("click", closeSaleModal);
    document.getElementById("cancelSaleModalBtn").addEventListener("click", closeSaleModal);
    document.getElementById("saleProductSelect").addEventListener("change", syncSaleBatchAndPrice);
    document.getElementById("saleType").addEventListener("change", syncSaleBatchAndPrice);
    document.getElementById("saleDiscount").addEventListener("input", renderSaleDraft);
    document.getElementById("salePaymentStatus").addEventListener("change", () => syncSalePaymentFields(false));
    document.getElementById("salePaidAmount").addEventListener("input", () => syncSalePaymentFields(true));

    document.getElementById("saleAddItemBtn").addEventListener("click", () => {
      const prodId = document.getElementById("saleProductSelect").value;
      const batchId = document.getElementById("saleBatchSelect").value;
      const p = state.products.find((i) => i.id === prodId);
      if (!p) return;
      const batch = (p.batches || []).find((b) => b.id === batchId);
      const qty = Math.max(1, parseInt(document.getElementById("saleItemQty").value, 10) || 1);
      const unitPrice = Math.max(0, parseFloat(document.getElementById("saleItemPrice").value) || 0);

      if (!batch || batch.qty < qty) {
        showToast(`Lote selecionado possui apenas ${batch ? batch.qty : 0} doses.`);
        return;
      }

      state.saleDraftItems.push({
        productId: p.id,
        name: p.name,
        concentration: p.concentration,
        batchId: batch.id,
        batchCode: batch.code,
        qty,
        unitCost: Number(p.costPrice || 0),
        unitPrice
      });
      document.getElementById("saleItemQty").value = "1";
      renderSaleDraft();
    });

    document.getElementById("saleDraftItemsList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-sale-item]");
      if (!btn) return;
      state.saleDraftItems.splice(parseInt(btn.dataset.removeSaleItem, 10), 1);
      renderSaleDraft();
    });

    document.getElementById("saleForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (state.saleDraftItems.length === 0) {
        showToast("Adicione pelo menos 1 item para registrar a saída.");
        return;
      }
      const ok = recordSaleTransaction({
        date: document.getElementById("saleDate").value || getTodayISO(),
        clientName: document.getElementById("saleClientName").value.trim(),
        type: document.getElementById("saleType").value,
        payment: document.getElementById("salePayment").value,
        paymentStatus: document.getElementById("salePaymentStatus").value,
        paidAmount: parseFloat(document.getElementById("salePaidAmount").value) || 0,
        discount: parseFloat(document.getElementById("saleDiscount").value) || 0,
        notes: document.getElementById("saleNotes").value.trim(),
        items: state.saleDraftItems,
        sourceQuoteId: document.getElementById("saleModal").dataset.sourceQuoteId || null
      });
      if (ok) {
        closeSaleModal();
        renderAdminDashboard();
        showToast("Saída registrada e estoque atualizado com sucesso!");
      }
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
          state.products = parsed.products.map(normalizeProductBatches);
          state.movements = Array.isArray(parsed.movements) ? parsed.movements : [];
          state.sales = Array.isArray(parsed.sales) ? parsed.sales.map(normalizeSalePayment) : [];
          state.entries = Array.isArray(parsed.entries) ? parsed.entries : [];
          state.quotes = Array.isArray(parsed.quotes) ? parsed.quotes : [];
          if (Array.isArray(parsed.supplierPrices)) state.supplierPrices = parsed.supplierPrices;
          if (parsed.settings) state.settings = { ...state.settings, ...parsed.settings };
          saveProducts();
          saveMovements();
          saveSales();
          saveEntries();
          saveQuotes();
          saveSupplierPrices();
          saveSettings();
          renderAdminDashboard();
          showToast("Backup completo restaurado com sucesso!");
        } catch (err) {
          showToast("Erro ao importar backup: arquivo JSON inválido.");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    document.getElementById("clearHistoryBtn").addEventListener("click", () => {
      if (!confirm("Limpar todo o histórico geral de movimentações?")) return;
      state.movements = [];
      saveMovements();
      renderAdminMovements();
      showToast("Histórico de movimentações limpo.");
    });

    document.getElementById("reloadSpreadsheetBtn").addEventListener("click", () => {
      if (!confirm("Recarregar 100% da base oficial da planilha VITAMINAS.xlsx (estoque, compras, vendas, devedores e cotações)?")) return;
      applyOfficialSpreadsheetSeed();
      renderAdminDashboard();
      showToast("Base oficial da planilha VITAMINAS.xlsx recarregada!");
    });

    document.getElementById("wipeAllDataBtn").addEventListener("click", () => {
      if (!confirm("ATENÇÃO: Isso vai ZERAR todo o estoque, vendas, compras, clientes e movimentações. Deseja continuar?")) return;
      state.products = structuredClone(INITIAL_PRODUCTS).map((p) =>
        normalizeProductBatches({ ...p, stock: 0, batches: [{ id: `bat_zero_${p.id}`, code: "ZERADO", expiry: "", qty: 0, supplier: "", unitCost: p.costPrice }] })
      );
      state.movements = [];
      state.sales = [];
      state.entries = [];
      state.quotes = [];
      state.cart = [];
      saveProducts();
      saveMovements();
      saveSales();
      saveEntries();
      saveQuotes();
      saveCart();
      renderAdminDashboard();
      showToast("Toda a base foi zerada com sucesso!");
    });

    document.getElementById("resetCatalogBtn").addEventListener("click", () => {
      if (!confirm("Restaurar todos os 27 protocolos originais?")) return;
      state.products = buildOfficialSeedProducts();
      saveProducts();
      renderAdminDashboard();
      showToast("Catálogo restaurado!");
    });

    // Tecla ESC fecha modais abertos
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        [
          "productDetailModal",
          "pinModal",
          "moveStockModal",
          "entryModal",
          "saleModal",
          "editProductModal",
          "quotePaperModal",
          "salesPrintModal",
          "receivePaymentModal",
          "clientDetailModal",
          "supplierQuoteModal",
          "lightboxModal",
          "cartDrawer"
        ].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.classList.add("hidden");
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
  updateAdminButtonLabel();

  // Se o Dr. Italo já estava logado no PAINEL ADMIN, restaura direto na tela onde parou
  if (isAuthenticated() && (localStorage.getItem(STORAGE_KEYS.adminViewOpen) === "1" || window.location.hash === "#painel-admin")) {
    switchView(true, false);
  }
})();
