import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createFireModel, createStudioLights } from "./models3d.js";

const DB_KEY = "ogneshit_v2_db";
const THEME_KEY = "ogneshit_v2_theme";
const ORDER_STATUS = {
  new: { label: "Новый", cls: "danger" },
  confirmed: { label: "Подтверждён", cls: "info" },
  packing: { label: "В сборке", cls: "warn" },
  shipped: { label: "Отгружен", cls: "info" },
  done: { label: "Выполнен", cls: "ok" }
};

function seedDB() {
  return {
    products: [
      { id: "p-1", sku: "OGN-101", name: "Огнетушитель порошковый ОП-5", category: "Огнетушители", price: 1490, stock: 42, model: "extinguisher", color: "#c8282b", cert: "ГОСТ Р 51057", weight: "7.2 кг", desc: "Универсальный закачной для классов A, B, C, E до 1000 В." },
      { id: "p-2", sku: "OGN-102", name: "Огнетушитель углекислотный ОУ-3", category: "Огнетушители", price: 2850, stock: 19, model: "extinguisher", color: "#8f1d21", cert: "ГОСТ Р 51057", weight: "9.8 кг", desc: "Чистое тушение для серверных, архивов и электрощитовых." },
      { id: "p-3", sku: "OGN-201", name: "Извещатель дымовой ИП-212", category: "Извещатели", price: 420, stock: 180, model: "detector", color: "#eef2f6", cert: "ГОСТ Р 53325", weight: "0.18 кг", desc: "Оптико-электронный датчик дыма с LED-индикацией." },
      { id: "p-4", sku: "OGN-301", name: "Шкаф пожарный ШПК-310", category: "Пожарные шкафы", price: 6900, stock: 14, model: "cabinet", color: "#c8282b", cert: "ГОСТ Р 51844", weight: "16.5 кг", desc: "Стальной шкаф со стеклом под рукав 51 мм и два ОП-5." },
      { id: "p-5", sku: "OGN-401", name: "Прибор ППКОП «Сигнал-8»", category: "Автоматика", price: 11400, stock: 8, model: "panel", color: "#cbd5e1", cert: "ГОСТ Р 53325", weight: "2.4 кг", desc: "8 шлейфов сигнализации, АКБ 12 В, ЖК-индикация." },
      { id: "p-6", sku: "OGN-501", name: "Оповещатель «Маяк-12-С»", category: "Оповещение", price: 790, stock: 64, model: "siren", color: "#1e293b", cert: "ГОСТ Р 53325", weight: "0.32 кг", desc: "Свето-звуковой 105 дБ, строб-вспышка, IP54." },
      { id: "p-7", sku: "OGN-402", name: "Спринклер водяной СВН-12", category: "Автоматика", price: 610, stock: 95, model: "sprinkler", color: "#d4a843", cert: "ГОСТ Р 51043", weight: "0.14 кг", desc: "Латунный корпус, стеклянная колба 68 °C." },
      { id: "p-8", sku: "OGN-601", name: "Щит пожарный закрытый ЩП-З", category: "Пожарные шкафы", price: 5400, stock: 11, model: "shield", color: "#b91c1c", cert: "ППР РФ", weight: "22 кг", desc: "Комплектация: лом, багор, лопата, конусное ведро." }
    ],
    orders: [
      { id: "ORD-2026-014", date: new Date(Date.now() - 3600000 * 2).toISOString(), customer: "ООО «СеверЛогистик»", phone: "+7 (916) 512-40-18", delivery: "Курьер", total: 14900, status: "confirmed", items: [{ name: "ОП-5", qty: 10, price: 1490 }] },
      { id: "ORD-2026-013", date: new Date(Date.now() - 3600000 * 10).toISOString(), customer: "Гимназия №5", phone: "+7 (496) 540-21-33", delivery: "Самовывоз", total: 12600, status: "new", items: [{ name: "ИП-212", qty: 30, price: 420 }] }
    ],
    cart: [],
    favorites: [],
    compare: []
  };
}

let db = null;
const ui = { mode: "catalog", adminTab: "products", search: "", category: "all", sort: "default", inStock: false, promo: "", viewerProduct: null, viewerWire: false, viewerSpin: true, viewerLight: "studio" };
const cardLoops = [];

function loadDB() { try { const r = localStorage.getItem(DB_KEY); db = r ? JSON.parse(r) : seedDB(); if (!r) saveDB(); } catch { db = seedDB(); } }
const saveDB = () => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} };
const esc = (v) => String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fmtRub = (n) => Number(n || 0).toLocaleString("ru-RU") + " ₽";
const fmtDate = (iso) => new Date(iso).toLocaleString("ru-RU", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" });
const toast = (m) => { const el = document.createElement("div"); el.className = "toast"; el.textContent = m; document.getElementById("toastWrap").appendChild(el); setTimeout(() => el.remove(), 3000); };
const openModal = (id) => document.getElementById(id).classList.add("modal--open");
const closeModal = (id) => document.getElementById(id).classList.remove("modal--open");

function disposeCardRenderers() {
  while (cardLoops.length) {
    const item = cardLoops.pop();
    cancelAnimationFrame(item.raf);
    item.renderer.dispose();
  }
}

function mountCard3D(canvas, product) {
  const w = canvas.clientWidth || 300, h = canvas.clientHeight || 225;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
  camera.position.set(0, 0.65, 4.3);
  createStudioLights(scene, "studio");

  const model = createFireModel(product.model, product.color, false);
  scene.add(model);

  const entry = { renderer, raf: 0, hover: false };
  canvas.parentElement.addEventListener("pointerenter", () => (entry.hover = true));
  canvas.parentElement.addEventListener("pointerleave", () => (entry.hover = false));

  let angle = 0.55;
  const loop = () => {
    angle += entry.hover ? 0.025 : 0.005;
    model.rotation.y = angle;
    renderer.render(scene, camera);
    entry.raf = requestAnimationFrame(loop);
  };
  loop();
  cardLoops.push(entry);
}

// Modal Viewer (Three.js + OrbitControls)
let viewer = null;
function initViewer() {
  const canvas = document.getElementById("viewerCanvas");
  const box = document.getElementById("viewerBox");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1.3, 0.1, 50);
  camera.position.set(2.2, 1.6, 3.8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 2.0;

  createStudioLights(scene, "studio");
  const grid = new THREE.GridHelper(6, 12, 0x64748b, 0x94a3b8);
  grid.position.y = -1.12;
  grid.material.opacity = 0.25; grid.material.transparent = true;
  scene.add(grid);

  viewer = { renderer, scene, camera, controls, box, model: null };
  const animate = () => {
    requestAnimationFrame(animate);
    if (!document.getElementById("viewerModal").classList.contains("modal--open")) return;
    controls.autoRotate = ui.viewerSpin;
    controls.update();
    if (viewer.model) {
      const t = performance.now() * 0.004;
      viewer.model.traverse((o) => { if (o.userData.pulse && o.material) o.material.emissiveIntensity = 0.8 + Math.sin(t) * 0.6; });
    }
    renderer.render(scene, camera);
  };
  animate();
}

function openViewer(productId) {
  const p = db.products.find((x) => x.id === productId);
  if (!p) return;
  if (!viewer) initViewer();
  ui.viewerProduct = p;
  ui.viewerWire = false;
  document.getElementById("viewerTitle").textContent = p.name;
  document.getElementById("viewerSpecs").innerHTML = `
    <span class="badge badge--info" style="align-self:flex-start">${esc(p.category)}</span>
    <p style="font-size:0.86rem;color:var(--text-2)">${esc(p.desc)}</p>
    <div class="viewer3d__row"><span>Артикул</span><strong class="mono">${esc(p.sku)}</strong></div>
    <div class="viewer3d__row"><span>Стандарт</span><strong>${esc(p.cert || "ГОСТ Р")}</strong></div>
    <div class="viewer3d__row"><span>Масса</span><strong>${esc(p.weight || "—")}</strong></div>
    <div class="viewer3d__row"><span>Остаток</span><span class="badge ${p.stock > 0 ? "badge--ok" : "badge--danger"}">${p.stock > 0 ? p.stock + " шт." : "Нет в наличии"}</span></div>
    <div style="font-size:1.45rem;font-weight:700;margin-top:0.25rem" class="tabular">${fmtRub(p.price)}</div>
    <div style="font-size:0.74rem;color:var(--muted)">ЛКМ — вращение 360°, колёсико — зум, ПКМ — сдвиг.</div>
  `;
  if (viewer.model) viewer.scene.remove(viewer.model);
  viewer.model = createFireModel(p.model, p.color, ui.viewerWire);
  viewer.scene.add(viewer.model);
  openModal("viewerModal");
  setTimeout(() => {
    const w = viewer.box.clientWidth || 500, h = viewer.box.clientHeight || 420;
    viewer.renderer.setSize(w, h, false);
    viewer.camera.aspect = w / h;
    viewer.camera.updateProjectionMatrix();
    viewer.camera.position.set(2.2, 1.5, 3.8);
    viewer.controls.reset();
  }, 40);
}

// ---------- Views ----------
function updateBadges() {
  document.getElementById("cartCount").textContent = db.cart.reduce((s, i) => s + i.qty, 0);
  document.getElementById("favCount").textContent = db.favorites.length;
  document.getElementById("cmpCount").textContent = db.compare.length;
  document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("btn--active", b.dataset.mode === ui.mode));
}

function render() {
  disposeCardRenderers();
  updateBadges();
  const root = document.getElementById("appRoot");
  if (ui.mode === "admin") return renderAdmin(root);
  if (ui.mode === "compare") return renderCompare(root);
  if (ui.mode === "favorites") return renderCatalog(root, true);
  renderCatalog(root, false);
}

function renderCatalog(root, favOnly) {
  const cats = ["all", ...new Set(db.products.map((p) => p.category))];
  const q = ui.search.trim().toLowerCase();
  const list = db.products
    .filter((p) => !favOnly || db.favorites.includes(p.id))
    .filter((p) => ui.category === "all" || p.category === ui.category)
    .filter((p) => !ui.inStock || p.stock > 0)
    .filter((p) => !q || [p.name, p.sku, p.category, p.desc].join(" ").toLowerCase().includes(q))
    .sort((a, b) => ui.sort === "price-asc" ? a.price - b.price : ui.sort === "price-desc" ? b.price - a.price : 0);

  const totalStock = db.products.reduce((s, p) => s + Number(p.stock || 0), 0);

  root.innerHTML = `
    ${!favOnly ? `
    <section class="hero">
      <div>
        <h1 class="hero__title">Оборудование для пожарных систем в 3D</h1>
        <p class="hero__sub">Сертифицированные огнетушители, датчики АПС, шкафы и автоматика. Осматривайте каждую модель в PBR 3D, сравнивайте характеристики и оформляйте заказ за минуту.</p>
      </div>
      <div class="hero__stats">
        <div><div class="hero__stat-val">${db.products.length}</div><div class="hero__stat-lbl">Позиций</div></div>
        <div><div class="hero__stat-val">${totalStock}</div><div class="hero__stat-lbl">На складе</div></div>
        <div><div class="hero__stat-val">POZH10</div><div class="hero__stat-lbl">Промо −10%</div></div>
      </div>
    </section>` : ""}

    <div class="pills">
      ${cats.map((c) => `<button class="pill ${ui.category === c ? "pill--active" : ""}" data-cat="${esc(c)}" type="button">${c === "all" ? "Все категории" : esc(c)}</button>`).join("")}
    </div>

    <div class="toolbar">
      <div class="toolbar__group">
        <input class="toolbar__input" id="catSearch" type="search" value="${esc(ui.search)}" placeholder="Поиск по названию, артикулу, ГОСТу...">
        <select class="toolbar__select" id="catSort">
          <option value="default" ${ui.sort === "default" ? "selected" : ""}>По умолчанию</option>
          <option value="price-asc" ${ui.sort === "price-asc" ? "selected" : ""}>Сначала дешевле</option>
          <option value="price-desc" ${ui.sort === "price-desc" ? "selected" : ""}>Сначала дороже</option>
        </select>
        <label style="display:flex;align-items:center;gap:0.35rem;font-size:0.82rem;cursor:pointer">
          <input type="checkbox" id="chkStock" ${ui.inStock ? "checked" : ""}> Только в наличии
        </label>
      </div>
      <span style="font-size:0.8rem;color:var(--muted)">Найдено: ${list.length}</span>
    </div>

    <div class="product-grid">
      ${list.length ? list.map((p) => {
        const isFav = db.favorites.includes(p.id);
        const isCmp = db.compare.includes(p.id);
        return `
        <article class="product-card">
          <div class="product-card__stage" data-view-3d="${esc(p.id)}">
            <span class="product-card__badge">3D PBR</span>
            <div class="product-card__top-actions">
              <button class="product-card__icon-btn ${isFav ? "product-card__icon-btn--on" : ""}" data-fav="${esc(p.id)}" title="В избранное" type="button">${isFav ? "♥" : "♡"}</button>
              <button class="product-card__icon-btn ${isCmp ? "product-card__icon-btn--on" : ""}" data-cmp="${esc(p.id)}" title="Сравнить" type="button">⇄</button>
            </div>
            <canvas class="product-card__canvas" data-card-cv="${esc(p.id)}"></canvas>
          </div>
          <div class="product-card__body">
            <div class="product-card__cat">${esc(p.category)} · ${esc(p.sku)}</div>
            <h3 class="product-card__title">${esc(p.name)}</h3>
            <p class="product-card__desc">${esc(p.desc)}</p>
            <div class="product-card__price-row">
              <span class="product-card__price">${fmtRub(p.price)}</span>
              <span class="badge ${p.stock > 0 ? "badge--ok" : "badge--danger"}">${p.stock > 0 ? p.stock + " шт." : "Нет"}</span>
            </div>
          </div>
          <div class="product-card__foot">
            <button class="btn btn--secondary btn--sm" style="flex:1" data-view-3d="${esc(p.id)}" type="button">3D-осмотр</button>
            <button class="btn btn--primary btn--sm" style="flex:1" data-add-cart="${esc(p.id)}" type="button" ${p.stock <= 0 ? "disabled" : ""}>В корзину</button>
          </div>
        </article>`;
      }).join("") : `<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--muted)">Товары не найдены.</div>`}
    </div>
  `;

  root.querySelectorAll("[data-card-cv]").forEach((cv) => {
    const p = db.products.find((x) => x.id === cv.dataset.cardCv);
    if (p) mountCard3D(cv, p);
  });
}

function renderCompare(root) {
  const items = db.products.filter((p) => db.compare.includes(p.id));
  if (!items.length) {
    root.innerHTML = `<div class="panel" style="padding:3rem;text-align:center;color:var(--muted)">Нажмите «⇄» на карточках товаров (до 3 позиций), чтобы сравнить их.</div>`;
    return;
  }
  const rows = [
    ["Артикул", (p) => p.sku], ["Категория", (p) => p.category], ["Цена", (p) => fmtRub(p.price)],
    ["Остаток", (p) => p.stock + " шт."], ["Стандарт", (p) => p.cert || "—"], ["Масса", (p) => p.weight || "—"], ["Описание", (p) => p.desc]
  ];
  root.innerHTML = `
    <div class="panel">
      <div class="panel__head"><div class="panel__title">Сравнение оборудования (${items.length})</div><button class="btn btn--secondary btn--sm" id="btnClearCmp" type="button">Очистить</button></div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Параметр</th>${items.map((p) => `<th>${esc(p.name)}</th>`).join("")}</tr></thead>
          <tbody>${rows.map(([lbl, fn]) => `<tr><td><strong>${lbl}</strong></td>${items.map((p) => `<td>${esc(fn(p))}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAdmin(root) {
  const rev = db.orders.reduce((s, o) => s + Number(o.total || 0), 0);
  const stock = db.products.reduce((s, p) => s + Number(p.stock || 0), 0);
  const newOrd = db.orders.filter((o) => o.status === "new").length;
  const catStats = {};
  db.products.forEach((p) => (catStats[p.category] = (catStats[p.category] || 0) + p.stock));
  const maxStock = Math.max(1, ...Object.values(catStats));

  root.innerHTML = `
    <section class="kpi-row">
      <div class="kpi"><div class="kpi__label">Позиций в каталоге</div><div class="kpi__val">${db.products.length}</div></div>
      <div class="kpi"><div class="kpi__label">Остаток на складе</div><div class="kpi__val">${stock} шт.</div></div>
      <div class="kpi"><div class="kpi__label">Новые заказы</div><div class="kpi__val" style="color:var(--accent)">${newOrd}</div></div>
      <div class="kpi"><div class="kpi__label">Оборот заказов</div><div class="kpi__val">${fmtRub(rev)}</div></div>
    </section>

    <div class="chart-grid">
      <div class="panel">
        <div class="panel__head"><div class="panel__title">Остатки по категориям</div></div>
        <div class="bar-row">
          ${Object.entries(catStats).map(([k, v]) => `<div><div class="bar-row__meta"><span>${esc(k)}</span><strong>${v} шт.</strong></div><div class="bar-row__track"><div class="bar-row__fill" style="width:${Math.round((v/maxStock)*100)}%"></div></div></div>`).join("")}
        </div>
      </div>
      <div class="panel">
        <div class="panel__head"><div class="panel__title">Заказы по статусам</div></div>
        <div class="bar-row">
          ${Object.entries(ORDER_STATUS).map(([k, meta]) => {
            const c = db.orders.filter((o) => o.status === k).length;
            const pct = db.orders.length ? Math.round((c / db.orders.length) * 100) : 0;
            return `<div><div class="bar-row__meta"><span>${meta.label}</span><strong>${c}</strong></div><div class="bar-row__track"><div class="bar-row__fill" style="width:${pct}%;background:#2563eb"></div></div></div>`;
          }).join("")}
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel__head">
        <div class="panel__tabs">
          <button class="btn btn--secondary btn--sm ${ui.adminTab === "products" ? "btn--active" : ""}" data-admin-tab="products" type="button">Товары (${db.products.length})</button>
          <button class="btn btn--secondary btn--sm ${ui.adminTab === "orders" ? "btn--active" : ""}" data-admin-tab="orders" type="button">Заказы (${db.orders.length})</button>
        </div>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
          <button class="btn btn--secondary btn--sm" id="btnExportCsv" type="button">CSV</button>
          <button class="btn btn--secondary btn--sm" id="btnResetDb" type="button">Сброс демо</button>
          ${ui.adminTab === "products" ? `<button class="btn btn--primary btn--sm" id="btnNewProd" type="button">+ Товар</button>` : ""}
        </div>
      </div>
      <div class="table-wrap">
        ${ui.adminTab === "products" ? `
          <table class="table">
            <thead><tr><th>Артикул</th><th>Товар</th><th>Категория</th><th>3D</th><th>Цена</th><th>Остаток</th><th></th></tr></thead>
            <tbody>${db.products.map((p) => `<tr>
              <td class="mono">${esc(p.sku)}</td>
              <td><strong>${esc(p.name)}</strong></td>
              <td>${esc(p.category)}</td>
              <td><span class="badge badge--info">${esc(p.model)}</span></td>
              <td class="tabular">${fmtRub(p.price)}</td>
              <td class="tabular">
                <button class="btn btn--secondary btn--sm" data-stk="${esc(p.id)}|-1" type="button">−</button>
                <span style="padding:0 0.4rem">${p.stock}</span>
                <button class="btn btn--secondary btn--sm" data-stk="${esc(p.id)}|1" type="button">+</button>
              </td>
              <td style="white-space:nowrap">
                <button class="btn btn--secondary btn--sm" data-view-3d="${esc(p.id)}" type="button">3D</button>
                <button class="btn btn--secondary btn--sm" data-edit-prod="${esc(p.id)}" type="button">Изм.</button>
                <button class="btn btn--danger btn--sm" data-del-prod="${esc(p.id)}" type="button">Уд.</button>
              </td>
            </tr>`).join("")}</tbody>
          </table>
        ` : `
          <table class="table">
            <thead><tr><th>№ заказа</th><th>Дата</th><th>Покупатель</th><th>Доставка</th><th>Сумма</th><th>Статус</th></tr></thead>
            <tbody>${db.orders.map((o) => `<tr>
              <td class="mono"><strong>${esc(o.id)}</strong></td>
              <td>${esc(fmtDate(o.date))}</td>
              <td>${esc(o.customer)}<div style="font-size:0.74rem;color:var(--muted)" class="mono">${esc(o.phone)}</div></td>
              <td>${esc(o.delivery || "Курьер")}</td>
              <td class="tabular"><strong>${fmtRub(o.total)}</strong></td>
              <td><select class="toolbar__select" data-ord-st="${esc(o.id)}" style="padding:0.25rem 0.45rem;font-size:0.78rem">${Object.entries(ORDER_STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></td>
            </tr>`).join("")}</tbody>
          </table>
        `}
      </div>
    </div>
  `;
}

function openCart() {
  const body = document.getElementById("cartBody");
  if (!db.cart.length) {
    body.innerHTML = `<div style="text-align:center;padding:2rem;color:var(--muted)">Корзина пуста.</div>`;
  } else {
    const subtotal = db.cart.reduce((s, i) => s + i.price * i.qty, 0);
    const discount = ui.promo.toUpperCase() === "POZH10" ? Math.round(subtotal * 0.1) : 0;
    const total = subtotal - discount;
    body.innerHTML = `
      <table class="table" style="margin-bottom:0.85rem">
        <thead><tr><th>Товар</th><th>Кол-во</th><th>Сумма</th><th></th></tr></thead>
        <tbody>${db.cart.map((i) => `<tr>
          <td>${esc(i.name)}</td>
          <td class="tabular"><button class="btn btn--secondary btn--sm" data-qty="${esc(i.id)}|-1" type="button">−</button> <span style="padding:0 0.35rem">${i.qty}</span> <button class="btn btn--secondary btn--sm" data-qty="${esc(i.id)}|1" type="button">+</button></td>
          <td class="tabular">${fmtRub(i.price * i.qty)}</td>
          <td><button class="btn btn--danger btn--sm" data-rem-cart="${esc(i.id)}" type="button">✕</button></td>
        </tr>`).join("")}</tbody>
      </table>
      <div style="display:flex;gap:0.5rem;margin-bottom:0.85rem;align-items:center">
        <input class="form__input" id="promoInput" value="${esc(ui.promo)}" placeholder="Промокод (POZH10)" style="max-width:200px">
        <button class="btn btn--secondary btn--sm" id="btnApplyPromo" type="button">Применить</button>
        ${discount ? `<span class="badge badge--ok">Скидка −${fmtRub(discount)}</span>` : ""}
      </div>
      <div style="text-align:right;font-size:1.15rem;font-weight:700;margin-bottom:1rem">Итого: ${fmtRub(total)}</div>
      <form id="checkoutForm" class="form">
        <div class="form__field"><label class="form__label">Организация / ФИО *</label><input class="form__input" id="ordName" required></div>
        <div class="form__field"><label class="form__label">Телефон *</label><input class="form__input" id="ordPhone" required placeholder="+7 (916) 123-45-67"></div>
        <div class="form__field form__field--full"><label class="form__label">Способ получения</label><select class="form__select" id="ordDelivery"><option>Курьер (Сергиев Посад / МО)</option><option>Самовывоз со склада</option><option>Транспортная компания</option></select></div>
        <div class="form__field form__field--full" style="flex-direction:row;justify-content:flex-end;gap:0.5rem">
          <button class="btn btn--secondary" type="button" data-close="cartModal">Закрыть</button>
          <button class="btn btn--primary" type="submit">Оформить заказ</button>
        </div>
      </form>
    `;
  }
  openModal("cartModal");
}

function addToCart(id) {
  const p = db.products.find((x) => x.id === id);
  if (!p || p.stock <= 0) return;
  const f = db.cart.find((x) => x.id === id);
  if (f) f.qty += 1; else db.cart.push({ id: p.id, name: p.name, price: p.price, qty: 1 });
  saveDB(); updateBadges(); toast(`Добавлено: ${p.name}`);
}

function openProductModal(p = null) {
  document.getElementById("productModalTitle").textContent = p ? `Редактирование ${p.sku}` : "Новый товар";
  document.getElementById("productForm").reset();
  document.getElementById("pId").value = p ? p.id : "";
  if (p) {
    ["pName","pCat","pModel","pPrice","pStock","pSku","pColor","pCert","pWeight","pDesc"].forEach((k) => {
      const map = { pName:"name", pCat:"category", pModel:"model", pPrice:"price", pStock:"stock", pSku:"sku", pColor:"color", pCert:"cert", pWeight:"weight", pDesc:"desc" };
      document.getElementById(k).value = p[map[k]] ?? "";
    });
  }
  openModal("productModal");
}

// ---------- Events ----------
document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { ui.mode = b.dataset.mode; render(); }));
document.getElementById("btnTheme").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
});
document.getElementById("btnCart").addEventListener("click", openCart);
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));

document.getElementById("btnSpin").addEventListener("click", () => { ui.viewerSpin = !ui.viewerSpin; toast(ui.viewerSpin ? "Автоповорот включён" : "Автоповорот выключен"); });
document.getElementById("btnWire").addEventListener("click", () => {
  if (!viewer || !ui.viewerProduct) return;
  ui.viewerWire = !ui.viewerWire;
  viewer.scene.remove(viewer.model);
  viewer.model = createFireModel(ui.viewerProduct.model, ui.viewerProduct.color, ui.viewerWire);
  viewer.scene.add(viewer.model);
});
document.getElementById("btnLight").addEventListener("click", (e) => {
  if (!viewer) return;
  const order = ["studio", "warm", "cool"];
  const labels = { studio: "Студия", warm: "Тёплый", cool: "Холодный" };
  ui.viewerLight = order[(order.indexOf(ui.viewerLight) + 1) % order.length];
  createStudioLights(viewer.scene, ui.viewerLight);
  e.target.textContent = "Свет: " + labels[ui.viewerLight];
});
document.getElementById("btnShot").addEventListener("click", () => {
  if (!viewer) return;
  viewer.renderer.render(viewer.scene, viewer.camera);
  const a = document.createElement("a");
  a.href = viewer.renderer.domElement.toDataURL("image/png");
  a.download = (ui.viewerProduct?.sku || "model") + "_3d.png";
  a.click();
});
document.getElementById("btnResetCam").addEventListener("click", () => { if (viewer) { viewer.camera.position.set(2.2, 1.5, 3.8); viewer.controls.reset(); } });
document.getElementById("viewerAddCart").addEventListener("click", () => { if (ui.viewerProduct) addToCart(ui.viewerProduct.id); closeModal("viewerModal"); });

document.addEventListener("click", (e) => {
  const fav = e.target.closest("[data-fav]");
  if (fav) {
    e.stopPropagation();
    const id = fav.dataset.fav;
    db.favorites = db.favorites.includes(id) ? db.favorites.filter((x) => x !== id) : [...db.favorites, id];
    saveDB(); return render();
  }
  const cmp = e.target.closest("[data-cmp]");
  if (cmp) {
    e.stopPropagation();
    const id = cmp.dataset.cmp;
    if (db.compare.includes(id)) db.compare = db.compare.filter((x) => x !== id);
    else if (db.compare.length >= 3) return toast("Можно сравнить максимум 3 товара.");
    else db.compare.push(id);
    saveDB(); return render();
  }
  const v3 = e.target.closest("[data-view-3d]"); if (v3) return openViewer(v3.dataset.view3d);
  const ac = e.target.closest("[data-add-cart]"); if (ac) return addToCart(ac.dataset.addCart);
  const cat = e.target.closest("[data-cat]"); if (cat) { ui.category = cat.dataset.cat; return render(); }
  const at = e.target.closest("[data-admin-tab]"); if (at) { ui.adminTab = at.dataset.adminTab; return render(); }
  if (e.target.id === "btnClearCmp") { db.compare = []; saveDB(); return render(); }
  if (e.target.id === "btnNewProd") return openProductModal(null);
  const ep = e.target.closest("[data-edit-prod]"); if (ep) return openProductModal(db.products.find((x) => x.id === ep.dataset.editProd));
  const dp = e.target.closest("[data-del-prod]"); if (dp && confirm("Удалить товар?")) { db.products = db.products.filter((x) => x.id !== dp.dataset.delProd); saveDB(); render(); toast("Удалено."); }
  const stk = e.target.closest("[data-stk]"); if (stk) {
    const [id, d] = stk.dataset.stk.split("|");
    const p = db.products.find((x) => x.id === id);
    if (p) { p.stock = Math.max(0, p.stock + Number(d)); saveDB(); render(); }
  }
  const qty = e.target.closest("[data-qty]"); if (qty) {
    const [id, d] = qty.dataset.qty.split("|");
    const it = db.cart.find((x) => x.id === id);
    if (it) { it.qty += Number(d); if (it.qty <= 0) db.cart = db.cart.filter((x) => x.id !== id); saveDB(); openCart(); updateBadges(); }
  }
  const rc = e.target.closest("[data-rem-cart]"); if (rc) { db.cart = db.cart.filter((x) => x.id !== rc.dataset.remCart); saveDB(); openCart(); updateBadges(); }
  if (e.target.id === "btnApplyPromo") { ui.promo = document.getElementById("promoInput").value.trim(); openCart(); }
  if (e.target.id === "btnResetDb" && confirm("Сбросить базу?")) { db = seedDB(); saveDB(); render(); toast("База сброшена."); }
  if (e.target.id === "btnExportCsv") {
    const rows = [["SKU","Название","Категория","3D","Цена","Остаток"].join(";"), ...db.products.map(p => [p.sku,p.name,p.category,p.model,p.price,p.stock].join(";"))];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8" })); a.download = "ogneshit_v2.csv"; a.click();
    toast("CSV выгружен.");
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "catSearch") { ui.search = e.target.value; render(); const el = document.getElementById("catSearch"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "catSort") { ui.sort = e.target.value; render(); }
  if (e.target.id === "chkStock") { ui.inStock = e.target.checked; render(); }
  if (e.target.dataset.ordSt) {
    const o = db.orders.find((x) => x.id === e.target.dataset.ordSt);
    if (o) { o.status = e.target.value; saveDB(); toast(`Заказ ${o.id} обновлён.`); }
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "checkoutForm") {
    e.preventDefault();
    const customer = document.getElementById("ordName").value.trim();
    const phone = document.getElementById("ordPhone").value.trim();
    if (!customer || phone.replace(/\D/g, "").length < 10) return toast("Проверьте ФИО и телефон.");
    const sub = db.cart.reduce((s, i) => s + i.price * i.qty, 0);
    const total = ui.promo.toUpperCase() === "POZH10" ? Math.round(sub * 0.9) : sub;
    const ord = { id: "ORD-2026-" + String(db.orders.length + 15).padStart(3, "0"), date: new Date().toISOString(), customer, phone, delivery: document.getElementById("ordDelivery").value, items: [...db.cart], total, status: "new" };
    db.orders.unshift(ord); db.cart = []; ui.promo = ""; saveDB(); closeModal("cartModal"); render(); toast(`Заказ ${ord.id} оформлен!`);
  }
  if (e.target.id === "productForm") {
    e.preventDefault();
    const id = document.getElementById("pId").value;
    const payload = {
      name: document.getElementById("pName").value.trim(),
      category: document.getElementById("pCat").value,
      model: document.getElementById("pModel").value,
      price: Number(document.getElementById("pPrice").value) || 0,
      stock: Number(document.getElementById("pStock").value) || 0,
      sku: document.getElementById("pSku").value.trim() || "OGN-" + Math.floor(200 + Math.random() * 799),
      color: document.getElementById("pColor").value,
      cert: document.getElementById("pCert").value.trim() || "ГОСТ Р",
      weight: document.getElementById("pWeight").value.trim() || "—",
      desc: document.getElementById("pDesc").value.trim()
    };
    if (id) { const i = db.products.findIndex((x) => x.id === id); if (i !== -1) db.products[i] = { ...db.products[i], ...payload }; }
    else db.products.unshift({ id: "p-" + Date.now(), ...payload });
    saveDB(); closeModal("productModal"); render(); toast("Товар сохранён.");
  }
});

document.documentElement.setAttribute("data-theme", localStorage.getItem(THEME_KEY) || "light");
loadDB();
render();
