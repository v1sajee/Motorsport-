```javascript
/* MOTORSPORT — app.js
   Uses only the Supabase publishable key in the browser.
   Administrative operations are delegated to protected database RPCs. */
(() => {
  "use strict";

  const SUPABASE_URL = "https://bszpcwlzogvkylnlropb.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_0xqIh6YsAja_6mAh9QclbA_BwYoRQwg";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const state = {
    session: null,
    profile: null,
    catalog: [],
    catalogColors: {},
    pilots: [],
    authMode: "login",
    toastTimer: null
  };

  const COIN = "./MOTORSPORT_RP_COIN.webp";
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  const money = (amount) =>
    `${Number(amount ?? 0).toLocaleString("es-CO")} RP`;

  const moneyHTML = (amount) =>
    `<span class="rp-amount"><img src="${COIN}" alt="" class="rp-coin" onerror="this.style.display='none'"> ${money(amount)}</span>`;

  function toast(message) {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.classList.remove("hidden");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => node.classList.add("hidden"), 3500);
  }

  function rankFor(balance) {
    const value = Number(balance || 0);
    if (value >= 800) return "MASTER";
    if (value >= 500) return "ELITE DRIVER";
    if (value >= 250) return "PRO DRIVER";
    if (value >= 100) return "AMATEUR";
    return "ROOKIE";
  }

  function categoryLabel(category) {
    const labels = {
      classic_car: "CLASSIC CAR",
      sport_bike: "SPORT BIKE",
      supercar: "SUPERCAR",
      hyper_bike: "HYPER BIKE",
      helmet: "HELMET"
    };
    return labels[String(category || "").toLowerCase()] || String(category || "OTROS").replaceAll("_", " ").toUpperCase();
  }

  function catalogType(category) {
    const value = String(category || "").toLowerCase();
    if (value.includes("bike")) return "bike";
    if (value.includes("helmet")) return "helmet";
    return "car";
  }

  function renderCatalog() {
    const grid = $("#catalogGrid");
    if (!grid) return;

    const query = ($("#catalogSearch")?.value || "").trim().toLowerCase();
    const type = $("#catalogType")?.value || "all";
    const category = $("#catalogClass")?.value || "all";

    const items = state.catalog.filter((item) => {
      const itemType = catalogType(item.category);
      return (type === "all" || type === itemType) &&
        (category === "all" || category === categoryLabel(item.category)) &&
        (!query || `${item.name} ${item.description || ""}`.toLowerCase().includes(query));
    });

    if ($("#catalogCount")) $("#catalogCount").textContent = `${items.length} MODELOS`;

    const colorOptions = [
      { key: "azul", label: "Azul", hex: "#168cff" },
      { key: "blanco", label: "Blanco", hex: "#f4f4f4" },
      { key: "negro", label: "Negro", hex: "#20242b" },
      { key: "rojo", label: "Rojo", hex: "#e53945" },
      { key: "rosado", label: "Rosado", hex: "#f08ab5" },
      { key: "verde", label: "Verde", hex: "#35a86b" }
    ];

    grid.innerHTML = items.map((item) => {
      const supportsColors = /_azul\.svg$/i.test(item.image_url || "") &&
        ["sport_bike", "hyper_bike", "helmet"].includes(String(item.category || "").toLowerCase());
      const selectedColor = supportsColors
        ? (state.catalogColors[item.id] || "azul")
        : null;
      const imageUrl = supportsColors
        ? item.image_url.replace(/_azul\.svg$/i, `_${selectedColor}.svg`)
        : item.image_url;

      return `
        <article class="vehicle-card">
          ${imageUrl
            ? `<img src="${esc(imageUrl)}" alt="${esc(item.name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;placeholder&quot;>MOTORSPORT</div>'">`
            : `<div class="placeholder">MOTORSPORT</div>`}
          ${supportsColors ? `
            <div class="catalog-colors" role="group" aria-label="Elegir color para ${esc(item.name)}"
              style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px;">
              ${colorOptions.map((color) => `
                <button type="button"
                  class="catalog-color"
                  data-id="${esc(item.id)}"
                  data-color="${color.key}"
                  aria-label="Color ${color.label}"
                  aria-pressed="${selectedColor === color.key}"
                  title="${color.label}"
                  style="width:25px;height:25px;border-radius:50%;padding:0;border:2px solid ${selectedColor === color.key ? "#168cff" : "#777"};background:${color.hex};box-shadow:${selectedColor === color.key ? "0 0 0 2px rgba(22,140,255,.25)" : "none"};cursor:pointer;">
                </button>
              `).join("")}
            </div>
          ` : ""}
          <h3>${esc(item.name)}</h3>
          <p>${esc(item.description || "Modelo oficial del catálogo MOTORSPORT.")}</p>
          <div class="meta"><span>${esc(categoryLabel(item.category))}</span><span>${moneyHTML(item.price_rp)}</span></div>
          <button class="btn small request-buy" data-id="${esc(item.id)}" ${item.is_active ? "" : "disabled"}>SOLICITAR COMPRA</button>
        </article>
      `;
    }).join("") || '<p class="muted">No hay modelos que coincidan con la búsqueda.</p>';
  }

  async function loadCatalog() {
    const grid = $("#catalogGrid");
    if (grid) grid.innerHTML = '<p class="muted">Cargando catálogo…</p>';
    const { data, error } = await db.from("catalog_items")
      .select("id,name,category,price_rp,image_url,description,is_active")
      .eq("is_active", true)
      .order("name");
    if (error) {
      console.error("loadCatalog:", error);
      if (grid) grid.innerHTML = '<p class="muted">No se pudo cargar el catálogo.</p>';
      return;
    }
    state.catalog = data || [];
    renderCatalog();
  }

  async function loadSpecialCatalog() {
    const grid = $("#specialGrid");
    if (!grid) return;
    const { data, error } = await db.from("special_catalog_items")
      .select("id,name,description,category,price_rp,image_url,owner_user_id,visibility")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("loadSpecialCatalog:", error);
      grid.innerHTML = '<p class="muted">No se pudo cargar el catálogo especial.</p>';
      return;
    }
    const visible = (data || []).filter((item) =>
      item.visibility === "public" || item.visibility === "published" ||
      (state.session && item.owner_user_id === state.session.user.id)
    );
    grid.innerHTML = visible.map((item) => `
      <article class="vehicle-card">
        ${item.image_url ? `<img src="${esc(item.image_url)}" alt="${esc(item.name)}" loading="lazy">` : '<div class="placeholder">SPECIAL</div>'}
        <h3>${esc(item.name)}</h3>
        <p>${esc(item.description || "")}</p>
        <div class="meta"><span>${esc(categoryLabel(item.category))}</span><span>${moneyHTML(item.price_rp)}</span></div>
      </article>
    `).join("") || '<p class="muted">Los artículos especiales aparecerán aquí cuando sean publicados.</p>';
  }

  function openAuth() { $("#authModal")?.classList.remove("hidden"); }
  function closeAuth() { $("#authModal")?.classList.add("hidden"); }

  function setAuthMode(mode) {
    state.authMode = mode;
    $("#authTitle").textContent = mode === "login" ? "INGRESAR" : "CREAR CUENTA";
    $("#authSubmit").textContent = mode === "login" ? "INGRESAR" : "REGISTRARME";
    $("#displayNameLabel").classList.toggle("hidden", mode === "login");
    $("#switchAuth").textContent = mode === "login"
      ? "¿No tienes cuenta? Regístrate"
      : "¿Ya tienes cuenta? Inicia sesión";
    $("#authMessage").textContent = "";
  }
  async function refreshSession() {
    const { data, error } = await db.auth.getSession();
    if (error) console.error("getSession:", error);
    state.session = data?.session || null;

    if (!state.session) {
      state.profile = null;
      $("#authStatus").textContent = "INVITADO";
      $("#authOpen").classList.remove("hidden");
      $("#logoutBtn").classList.add("hidden");
      $("#walletBalance").textContent = "Inicia sesión para ver tu saldo";
      $("#heroBalance").textContent = "— RP";
      $("#garageContent").innerHTML = '<p class="muted">Inicia sesión para consultar tu garaje.</p>';
      $("#myRequests").innerHTML = '<p class="muted">Inicia sesión para ver tus solicitudes.</p>';
      $("#rankingBody").innerHTML = '<tr><td colspan="4">Inicia sesión para consultar el ranking.</td></tr>';
      $("#admin").classList.add("hidden");
      await loadSpecialCatalog();
      return;
    }

    const userId = state.session.user.id;
    const [{ data: profile, error: profileError }, { data: wallet, error: walletError }] =
      await Promise.all([
        db.from("profiles").select("user_id,display_name,role").eq("user_id", userId).maybeSingle(),
        db.from("wallets").select("balance").eq("user_id", userId).maybeSingle()
      ]);

    if (profileError) console.error("profile:", profileError);
    if (walletError) console.error("wallet:", walletError);

    state.profile = profile || {
      user_id: userId,
      display_name: state.session.user.email?.split("@")[0] || "Piloto",
      role: "pilot"
    };

    const balance = wallet?.balance ?? 0;
    $("#authStatus").textContent = state.profile.display_name || "PILOTO";
    $("#authOpen").classList.add("hidden");
    $("#logoutBtn").classList.remove("hidden");
    $("#walletBalance").innerHTML = moneyHTML(balance);
    $("#heroBalance").innerHTML = moneyHTML(balance);

    const isAdmin = state.profile.role === "admin";
    $("#admin").classList.toggle("hidden", !isAdmin);

    await Promise.all([
      loadGarage(),
      loadMyRequests(),
      loadRanking(),
      loadSpecialCatalog()
    ]);

    if (isAdmin) await loadAdmin();
  }

  async function loadGarage() {
    if (!state.session) return;

    const { data, error } = await db.from("garage_items")
      .select("id,custom_name,customization,acquired_at,catalog_item_id")
      .eq("user_id", state.session.user.id)
      .order("acquired_at", { ascending: false });

    if (error) {
      console.error("loadGarage:", error);
      $("#garageContent").textContent = "No fue posible cargar el garaje.";
      return;
    }

    $("#garageContent").innerHTML = data?.length
      ? data.map((item) => `
          <div class="admin-row">
            <span><b>${esc(item.custom_name || "Vehículo MOTORSPORT")}</b><br><small>${esc(item.customization || "Sin personalización")}</small></span>
            <small>${item.acquired_at ? new Date(item.acquired_at).toLocaleDateString("es-CO") : ""}</small>
          </div>`).join("")
      : '<p class="muted">Tu garaje está vacío por ahora. Solicita un artículo en Dealership.</p>';
  }

  async function loadMyRequests() {
    if (!state.session) return;

    const [{ data: purchases, error: purchaseError }, { data: customs, error: customError }] =
      await Promise.all([
        db.from("purchase_requests").select("id,catalog_item_id,status,created_at")
          .eq("user_id", state.session.user.id).order("created_at", { ascending: false }),
        db.from("customization_requests").select("id,vehicle_description,theme,service_type,status,proposed_price_rp,price_accepted,created_at")
          .eq("user_id", state.session.user.id).order("created_at", { ascending: false })
      ]);

    if (purchaseError) console.error("my purchases:", purchaseError);
    if (customError) console.error("my customizations:", customError);

    const purchaseRows = (purchases || []).map((request) => {
      const item = state.catalog.find((entry) => entry.id === request.catalog_item_id);
      return `<div class="admin-row"><span>COMPRA · ${esc(item?.name || "Artículo del catálogo")}<br><small>${esc(request.status || "pending")}</small></span><small>${item ? money(item.price_rp) : "Precio de catálogo"}</small></div>`;
    }).join("");

    const customRows = (customs || []).map((request) => `
      <div class="admin-row">
        <span>DISEÑO · ${esc(request.vehicle_description)}<br>
          <small>${esc(request.service_type || "Servicio")} · ${esc(request.status || "pending")}${request.proposed_price_rp !== null ? ` · ${money(request.proposed_price_rp)}` : ""}</small>
        </span>
        ${request.status === "pending" && request.proposed_price_rp !== null && !request.price_accepted
          ? `<button class="btn small accept-price" data-id="${esc(request.id)}">ACEPTAR PRECIO</button>` : ""}
      </div>`).join("");

    $("#myRequests").innerHTML = (purchaseRows + customRows) ||
      '<p class="muted">Todavía no tienes solicitudes.</p>';
  }

  async function loadRanking() {
    // Ranking público pendiente de una consulta segura.
    $("#rankingBody").innerHTML =
      '<tr><td colspan="4">Ranking público pendiente de habilitar mediante una consulta segura.</td></tr>';
  }

  async function loadAdmin() {
    if (state.profile?.role !== "admin") return;

    const [
      { data: pilots, error: pilotsError },
      { data: purchases, error: purchasesError },
      { data: customs, error: customsError }
    ] = await Promise.all([
      db.rpc("admin_list_pilots"),
      db.rpc("admin_list_purchase_requests"),
      db.rpc("admin_list_customization_requests")
    ]);

    if (pilotsError) {
      console.error("admin_list_pilots:", pilotsError);
      toast("No se pudieron cargar los integrantes.");
      return;
    }

    if (purchasesError) console.error("admin_list_purchase_requests:", purchasesError);
    if (customsError) console.error("admin_list_customization_requests:", customsError);

    state.pilots = pilots || [];

    const options = state.pilots.map((pilot) =>
      `<option value="${esc(pilot.pilot_id)}">${esc(pilot.pilot_name || "Piloto")}</option>`
    ).join("");

    $("#memberSelect").innerHTML = '<option value="">Selecciona integrante</option>' + options;
    $("#rpUserSelect").innerHTML = '<option value="">Selecciona integrante</option>' + options;

    $("#duelPilot1").innerHTML = options;
    $("#duelPilot2").innerHTML = options;
    $("#duelWinner").innerHTML = options;

    renderAdminPurchases(purchases || []);
    renderAdminCustomizations(customs || []);
  }

  function renderAdminPurchases(requests) {
    $("#adminPurchases").innerHTML = requests.map((request) => `
      <div class="admin-row">
        <span>
          ${esc(request.pilot_name)} · ${esc(request.vehicle_name)}
          <br><small>${esc(request.request_status)}</small>
        </span>
        <div>
          ${request.request_status === "pending"
            ? `<button class="btn small purchase-approve" data-id="${esc(request.request_id)}">APROBAR</button>
               <button class="btn small ghost purchase-reject" data-id="${esc(request.request_id)}">RECHAZAR</button>`
            : ""}
        </div>
      </div>
    `).join("") || "Sin solicitudes de compra.";
  }

  function renderAdminCustomizations(requests) {
    $("#adminCustom").innerHTML = requests.map((request) => `
      <div class="admin-row">
        <span>
          ${esc(request.vehicle_description)}
          <br><small>${esc(request.status)} · ${request.proposed_price_rp !== null ? money(request.proposed_price_rp) : "sin precio"}</small>
        </span>
        <div>
          ${request.status === "pending" && request.proposed_price_rp === null
            ? `<button class="btn small set-price" data-id="${esc(request.id)}">FIJAR PRECIO</button>`
            : ""}
          ${request.status === "pending" && request.price_accepted
            ? `<button class="btn small start-work" data-id="${esc(request.id)}">INICIAR</button>`
            : ""}
          ${request.status === "pending"
            ? `<button class="btn small ghost custom-reject" data-id="${esc(request.id)}">RECHAZAR</button>`
            : ""}
        </div>
      </div>
    `).join("") || "Sin solicitudes de personalización.";
  }
  // EDITAR NOMBRE DE UN INTEGRANTE
  $("#memberSelect").addEventListener("change", () => {
    const pilot = state.pilots.find(
      (item) => item.pilot_id === $("#memberSelect").value
    );
    $("#memberDisplayName").value = pilot?.pilot_name || "";
  });

  $("#editMemberForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (state.profile?.role !== "admin") {
      return toast("Acceso no autorizado.");
    }

    const userId = $("#memberSelect").value;
    const name = $("#memberDisplayName").value.trim();

    if (!userId || !name) {
      return toast("Selecciona un integrante y escribe el nombre.");
    }

    const { error } = await db.rpc("admin_update_pilot_name", {
      p_user_id: userId,
      p_display_name: name
    });

    if (error) {
      console.error(error);
      return toast("No se pudo actualizar el nombre: " + error.message);
    }

    toast("Nombre visible actualizado.");
    await loadAdmin();
    await loadRanking();

    if (userId === state.session.user.id) {
      await refreshSession();
    }
  });

  // GESTIONAR RACE POINTS
  $("#adjustRpForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (state.profile?.role !== "admin") {
      return toast("Acceso no autorizado.");
    }

    const userId = $("#rpUserSelect").value;
    const amount = Number($("#rpAmount").value);
    const reason = $("#rpReason").value.trim();

    if (!userId || !Number.isInteger(amount) || amount === 0 || !reason) {
      return toast("Completa correctamente los datos del movimiento.");
    }

    const { error } = await db.rpc("admin_adjust_rp", {
      p_user_id: userId,
      p_amount: amount,
      p_reason: reason
    });

    if (error) {
      console.error(error);
      return toast("No se pudieron actualizar los RP: " + error.message);
    }

    toast("Race Points actualizados.");
    event.target.reset();

    await loadAdmin();
    await loadRanking();

    if (userId === state.session.user.id) {
      await refreshSession();
    }
  });

  // ENVIAR SOLICITUD DE PERSONALIZACIÓN
  $("#customForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!state.session) return openAuth();

    const form = new FormData(event.target);

    const vehicle = String(form.get("vehicle_description") || "").trim();
    const theme = String(form.get("theme") || "").trim();
    const serviceType = String(form.get("service_type") || "BASIC");

    if (!vehicle || !theme) {
      return toast("Completa el vehículo y la temática.");
    }

    if (!["BASIC", "PRO", "VINYL"].includes(serviceType)) {
      return toast("Tipo de servicio no válido.");
    }

    const { error } = await db.from("customization_requests").insert({
      user_id: state.session.user.id,
      vehicle_description: vehicle,
      theme,
      service_type: serviceType,
      status: "pending",
      proposed_price_rp: null,
      price_accepted: false
    });

    if (error) {
      console.error(error);
      return toast("No se pudo enviar la solicitud: " + error.message);
    }

    toast("Solicitud enviada. No se descontaron RP.");
    event.target.reset();
    await loadMyRequests();
  });

  // SOLICITAR COMPRA
  async function requestPurchase(itemId) {
    if (!state.session) return openAuth();

    const item = state.catalog.find((entry) => entry.id === itemId);
    if (!item) return toast("No se encontró el artículo.");

    const { error } = await db.from("purchase_requests").insert({
      user_id: state.session.user.id,
      catalog_item_id: item.id,
      status: "pending"
    });

    if (error) {
      console.error(error);
      return toast("No se pudo enviar la solicitud: " + error.message);
    }

    toast("Solicitud de compra enviada.");
    await loadMyRequests();
  }

  // ACCIONES DEL ADMINISTRADOR Y DEL PILOTO
  document.addEventListener("click", async (event) => {
    const colorButton = event.target.closest(".catalog-color");

    if (colorButton) {
      const itemId = colorButton.dataset.id;
      const color = colorButton.dataset.color;
      const allowedColors = ["azul", "blanco", "negro", "rojo", "rosado", "verde"];

      if (itemId && allowedColors.includes(color)) {
        state.catalogColors[itemId] = color;
        renderCatalog();
      }
      return;
    }

    const buyButton = event.target.closest(".request-buy");

    if (buyButton) {
      await requestPurchase(buyButton.dataset.id);
      return;
    }

    const acceptButton = event.target.closest(".accept-price");

    if (acceptButton) {
      if (!state.session) return openAuth();

      const { error } = await db.rpc("pilot_accept_customization_price", {
        p_request_id: acceptButton.dataset.id
      });

      if (error) {
        console.error(error);
        return toast("No se pudo aceptar el precio: " + error.message);
      }

      toast("Precio aceptado. Falta que administración inicie el trabajo.");
      await loadMyRequests();
      return;
    }

    const setPriceButton = event.target.closest(".set-price");

    if (setPriceButton) {
      if (state.profile?.role !== "admin") {
        return toast("Acceso no autorizado.");
      }

      const rawPrice = prompt("Precio en Race Points para esta personalización:");
      if (rawPrice === null) return;

      const price = Number(rawPrice);

      if (!Number.isInteger(price) || price < 0) {
        return toast("Introduce un precio entero válido.");
      }

      const { error } = await db.rpc("admin_approve_customization", {
        p_request_id: setPriceButton.dataset.id,
        p_price_rp: price
      });

      if (error) {
        console.error(error);
        return toast("No se pudo proponer el precio: " + error.message);
      }

      toast("Precio propuesto al piloto.");
      await loadAdmin();
      return;
    }

    const startButton = event.target.closest(".start-work");

    if (startButton) {
      if (state.profile?.role !== "admin") {
        return toast("Acceso no autorizado.");
      }

      const confirmed = confirm(
        "¿Iniciar este trabajo? Los RP acordados se descontarán ahora."
      );

      if (!confirmed) return;

      const { error } = await db.rpc("admin_start_customization", {
        p_request_id: startButton.dataset.id
      });

      if (error) {
        console.error(error);
        return toast("No se pudo iniciar el trabajo: " + error.message);
      }

      toast("Trabajo iniciado.");
      await loadAdmin();
      await loadMyRequests();
      await refreshSession();
      return;
    }
         const rejectCustomButton = event.target.closest(".custom-reject");

    if (rejectCustomButton) {
      if (state.profile?.role !== "admin") {
        return toast("Acceso no autorizado.");
      }

      if (!confirm("¿Rechazar esta solicitud de personalización?")) return;

      const { error } = await db.rpc("admin_reject_customization", {
        p_request_id: rejectCustomButton.dataset.id
      });

      if (error) {
        console.error(error);
        return toast("No se pudo rechazar la solicitud: " + error.message);
      }

      toast("Solicitud rechazada.");
      await loadAdmin();
      return;
    }

    const approvePurchaseButton = event.target.closest(".purchase-approve");

    if (approvePurchaseButton) {
      if (state.profile?.role !== "admin") {
        return toast("Acceso no autorizado.");
      }

      if (!confirm("¿Aprobar esta compra y descontar los RP correspondientes?")) {
        return;
      }

      const { data, error } = await db.rpc("admin_approve_purchase", {
        p_request_id: approvePurchaseButton.dataset.id
      });

      if (error) {
        console.error(error);
        return toast("No se pudo aprobar la compra: " + error.message);
      }

      if (data?.success === false) {
        return toast(data.message || "No se pudo completar la compra.");
      }

      toast("Compra aprobada.");
      await loadAdmin();
      await loadMyRequests();
      await refreshSession();
      return;
    }

    const rejectPurchaseButton = event.target.closest(".purchase-reject");

    if (rejectPurchaseButton) {
      if (state.profile?.role !== "admin") {
        return toast("Acceso no autorizado.");
      }

      if (!confirm("¿Rechazar esta solicitud de compra?")) return;

      const { error } = await db.rpc("admin_reject_purchase", {
        p_request_id: rejectPurchaseButton.dataset.id
      });

      if (error) {
        console.error(error);
        return toast("No se pudo rechazar la compra: " + error.message);
      }

      toast("Solicitud de compra rechazada.");
      await loadAdmin();
      await loadMyRequests();
    }
  });

  // AUTENTICACIÓN
  $("#authOpen").addEventListener("click", openAuth);
  $("#authClose").addEventListener("click", closeAuth);

  $("#authModal").addEventListener("click", (event) => {
    if (event.target.id === "authModal") closeAuth();
  });

  $("#switchAuth").addEventListener("click", () => {
    setAuthMode(state.authMode === "login" ? "register" : "login");
  });

  $("#authForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const form = new FormData(event.target);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const displayName = String(form.get("display_name") || "").trim();

    $("#authMessage").textContent = "Procesando…";

    let result;

    if (state.authMode === "login") {
      result = await db.auth.signInWithPassword({
        email,
        password
      });
    } else {
      result = await db.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName
          }
        }
      });
    }

    if (result.error) {
      console.error("Authentication:", result.error);
      $("#authMessage").textContent = result.error.message;
      return;
    }

    if (state.authMode === "register" && !result.data.session) {
      $("#authMessage").textContent =
        "Cuenta creada. Revisa tu correo para confirmar el registro.";
      return;
    }

    $("#authMessage").textContent = "Acceso correcto.";
    closeAuth();

    await refreshSession();
    toast("Sesión iniciada.");
  });

  $("#logoutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();

    if (error) {
      console.error("Sign out:", error);
      return toast("No se pudo cerrar la sesión.");
    }

    await refreshSession();
    toast("Sesión cerrada.");
  });

  // FILTROS DEL CATÁLOGO
  $("#catalogSearch").addEventListener("input", renderCatalog);
  $("#catalogType").addEventListener("change", renderCatalog);
  $("#catalogClass").addEventListener("change", renderCatalog);

  // MENÚ DE NAVEGACIÓN
  $("#menuToggle").addEventListener("click", () => {
    $("#mainNav").classList.toggle("open");
  });

  $$("#mainNav a").forEach((link) => {
    link.addEventListener("click", () => {
      $("#mainNav").classList.remove("open");
    });
  });

  // COMPETENCIAS
  async function loadCompetition() {
    $("#duelContent").innerHTML =
      '<p class="muted">Los duelos estarán disponibles cuando se configure su sistema de registros.</p>';

    $("#championshipContent").textContent =
      "SEASON 001 — THE FIRST GRID · ENERO A JUNIO DE 2027.";

    $("#hallContent").textContent =
      "El Hall of Fame estará disponible cuando se habiliten los resultados oficiales.";
  }

  $("#duelForm").addEventListener("submit", (event) => {
    event.preventDefault();
    toast("El registro de duelos todavía no está habilitado.");
  });

  // CAMBIOS DE AUTENTICACIÓN
  db.auth.onAuthStateChange(() => {
    queueMicrotask(() => {
      refreshSession().catch((error) => {
        console.error("Session refresh:", error);
      });
    });
  });

  // INICIALIZACIÓN GENERAL
  async function init() {
    try {
      setAuthMode("login");

      await loadCatalog();
      await refreshSession();
      await loadCompetition();

      console.log("MOTORSPORT iniciado correctamente.");
    } catch (error) {
      console.error("MOTORSPORT initialization:", error);
      toast("Ocurrió un error al iniciar MOTORSPORT.");
    }
  }

  init();

})();
