
/* MOTORSPORT — aplicación, catálogo, cuentas y RACE POINTS */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://bszpcwlzogvkylnlropb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xqIh6YsAja_6mAh9QclbA_BwYoRQwg";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (selector) => document.querySelector(selector);

let currentUser = null;
let catalogItems = [];

function showMessage(message, error = false) {
  const output = $("#msAuthMessage");
  if (!output) return;
  output.textContent = message;
  output.style.color = error ? "#ff8585" : "#9fe3b0";
}

function ensureStyles() {
  if ($("#msAppStyles")) return;

  const style = document.createElement("style");
  style.id = "msAppStyles";
  style.textContent = `
    #msAuthModal {
      position:fixed; inset:0; z-index:99999;
      background:#050912ed; display:none;
      place-items:center; padding:16px;
    }
    #msAuthModal.ms-open { display:grid; }
    .ms-auth-card {
      width:min(100%,420px); background:#101a29;
      color:white; border:1px solid #315b91;
      border-radius:16px; padding:22px;
    }
    .ms-auth-card input,.ms-auth-card button {
      box-sizing:border-box; width:100%;
      padding:12px; margin:6px 0; border-radius:8px;
    }
    .ms-auth-card input {
      background:#080e17; color:white;
      border:1px solid #34445a;
    }
    .ms-auth-card button {
      background:#176bff; color:white;
      border:0; font-weight:800; cursor:pointer;
    }
    .ms-auth-card .secondary { background:#263449; }
    #msAccountBar {
      display:flex; gap:12px; align-items:center;
      flex-wrap:wrap; padding:12px; margin:12px 0;
      background:#0c1420; color:white;
      border:1px solid #315b91; border-radius:10px;
    }
    #msAccountBar[hidden] { display:none; }
    #msAccountBar button {
      padding:8px 12px; background:#263449;
      color:white; border:1px solid #43536b;
      border-radius:7px; cursor:pointer;
    }
    #msAdminTools {
      display:none; margin:15px 0; padding:15px;
      background:#0d1420; color:white;
      border:1px solid #315b91; border-radius:12px;
    }
    #msAdminTools input {
      box-sizing:border-box; width:100%; max-width:350px;
      padding:9px; margin:5px; background:#080e17;
      color:white; border:1px solid #34445a; border-radius:7px;
    }
    #msAdminTools button {
      padding:9px 12px; background:#176bff;
      color:white; border:0; border-radius:7px; cursor:pointer;
    }
    .ms-catalog-error {
      padding:18px; color:#ff9999;
      border:1px solid #713b45; border-radius:9px;
    }
    .ms-card-button { margin-top:10px; }
  `;
  document.head.appendChild(style);
}

/* -------------------- INICIO DE SESIÓN -------------------- */

function createLogin() {
  if ($("#msAuthModal")) return;

  const modal = document.createElement("div");
  modal.id = "msAuthModal";
  modal.innerHTML = `
    <div class="ms-auth-card">
      <h2>🏁 PILOTO / MOTORSPORT</h2>
      <p>Ingresa o crea tu cuenta.</p>

      <form id="msLoginForm">
        <input id="msEmail" type="email"
          placeholder="Correo electrónico" required>
        <input id="msPassword" type="password"
          minlength="6" placeholder="Contraseña" required>
        <button id="msLoginButton" type="submit">
          INICIAR SESIÓN
        </button>
      </form>

      <button id="msRegister" class="secondary" type="button">
        CREAR CUENTA
      </button>

      <button id="msClose" class="secondary" type="button">
        CERRAR
      </button>

      <p id="msAuthMessage" aria-live="polite"></p>
    </div>
  `;

  document.body.appendChild(modal);

  $("#msClose").addEventListener("click", () => {
    modal.classList.remove("ms-open");
  });

  $("#msLoginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = $("#msLoginButton");
    button.disabled = true;
    showMessage("Verificando cuenta...");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: $("#msEmail").value.trim(),
        password: $("#msPassword").value
      });

      if (error) {
        showMessage(error.message, true);
        return;
      }

      modal.classList.remove("ms-open");
      await refreshSession();

    } catch (error) {
      showMessage("No se pudo iniciar sesión: " + error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $("#msRegister").addEventListener("click", async () => {
    const email = $("#msEmail").value.trim();
    const password = $("#msPassword").value;

    if (!email || password.length < 6) {
      showMessage(
        "Escribe tu correo y una contraseña de mínimo 6 caracteres.",
        true
      );
      return;
    }

    showMessage("Creando cuenta...");

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      });

      if (error) {
        showMessage(error.message, true);
        return;
      }

      showMessage(
        data.session
          ? "Cuenta creada. Verifica que tu perfil esté configurado."
          : "Cuenta creada. Revisa tu correo para confirmar."
      );

    } catch (error) {
      showMessage("Error al crear cuenta: " + error.message, true);
    }
  });
}

/* -------------------- CUENTA DEL PILOTO -------------------- */

function createAccountBar() {
  if ($("#msAccountBar")) return;

  const bar = document.createElement("div");
  bar.id = "msAccountBar";
  bar.hidden = true;

  bar.innerHTML = `
    <strong id="msPilotName">PILOTO</strong>
    <span class="rp-balance">
      🏁 RACE POINTS:
      <strong id="msBalance">0</strong>
    </span>
    <button id="msLogout" type="button">
      CERRAR SESIÓN
    </button>
  `;

  const nav = $(".navright");

  if (nav) {
    nav.insertAdjacentElement("afterend", bar);
  } else {
    $("main")?.prepend(bar);
  }

  $("#msLogout").addEventListener("click", async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert("No se pudo cerrar sesión: " + error.message);
      return;
    }

    await refreshSession();
  });
}

/* -------------------- PANEL ADMINISTRADOR -------------------- */

function createAdminPanel() {
  if ($("#msAdminTools")) return;

  const panel = document.createElement("section");
  panel.id = "msAdminTools";

  panel.innerHTML = `
    <h3>🏁 ADMINISTRACIÓN · RACE POINTS</h3>
    <p>Ajustar saldo de un piloto</p>

    <input id="msTargetUser" placeholder="UUID del piloto">
    <input id="msAmount" type="number" step="1"
      placeholder="Cantidad (+/-)">
    <input id="msReason" placeholder="Motivo">

    <button id="msAdjustRp" type="button">APLICAR RP</button>
    <p id="msAdminMessage" aria-live="polite"></p>
  `;

  $("main")?.appendChild(panel);

  $("#msAdjustRp").addEventListener("click", async () => {
    const userId = $("#msTargetUser").value.trim();
    const amount = Number($("#msAmount").value);
    const reason =
      $("#msReason").value.trim() || "Ajuste administrativo";
    const output = $("#msAdminMessage");

    if (!userId || !Number.isInteger(amount) || amount === 0) {
      output.textContent = "Escribe un UUID y una cantidad válida.";
      return;
    }

    output.textContent = "Aplicando ajuste...";

    try {
      const { data, error } = await supabase.rpc("admin_adjust_rp", {
        p_user_id: userId,
        p_amount: amount,
        p_reason: reason
      });

      output.textContent = error
        ? "Error: " + error.message
        : "Nuevo saldo: " + data + " RP";

    } catch (error) {
      output.textContent = "Error: " + error.message;
    }
  });
}

/* -------------------- SESIÓN Y SALDO -------------------- */

async function refreshSession() {
  try {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    currentUser = data.user || null;

    const status = $("#authStatus");
    const loginButton = $("#authOpen");
    const bar = $("#msAccountBar");
    const admin = $("#msAdminTools");

    if (!currentUser) {
      if (status) status.textContent = "INVITADO";
      if (loginButton) loginButton.textContent = "PILOTO / LOGIN";
      if (bar) bar.hidden = true;
      if (admin) admin.style.display = "none";
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("user_id,display_name,role")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    const { data: wallet, error: walletError } = await supabase
      .from("wallets")
      .select("balance")
      .eq("user_id", currentUser.id)
      .maybeSingle();

    const name =
      profile?.display_name || currentUser.email || "PILOTO";

    if (status) status.textContent = name;
    if (loginButton) loginButton.textContent = "MI CUENTA";

    if (bar) {
      bar.hidden = false;
      $("#msPilotName").textContent = name;
      $("#msBalance").textContent =
        wallet?.balance ?? "Pendiente";
    }

    if (admin) {
      admin.style.display =
        profile?.role === "admin" ? "block" : "none";
    }

    if (profileError) {
      console.warn("Error leyendo perfil:", profileError.message);
    }

    if (walletError) {
      console.warn("Error leyendo saldo:", walletError.message);
    }

  } catch (error) {
    console.error("Error actualizando sesión:", error);
    showMessage("Error de sesión: " + error.message, true);
  }
}

/* -------------------- CATÁLOGO DE VEHÍCULOS -------------------- */

function createCatalogCard(item) {
  const card = document.createElement("article");
  card.className = "card";

  const photo = document.createElement("div");
  photo.className = "photo";

  const img = document.createElement("img");
  const imageNumber = String(Number(item.idx) + 1).padStart(2, "0");

  img.src = `${item.type}-${imageNumber}.webp`;
  img.alt = item.name;
  img.loading = "lazy";

  img.addEventListener("error", () => {
    img.style.display = "none";
    photo.style.background =
      "linear-gradient(135deg,#17283e,#080b11)";
  });

  photo.appendChild(img);

  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = item.category || item.type.toUpperCase();

  photo.appendChild(tag);

  const details = document.createElement("div");
  details.className = "details";

  const title = document.createElement("h3");
  title.textContent = item.name;

  const description = document.createElement("p");
  description.textContent = item.desc || "Modelo MOTORSPORT.";

  const meta = document.createElement("div");
  meta.className = "meta";

  const price = document.createElement("span");
  price.className = "price";
  price.textContent = item.price || "Precio por anunciar";

  meta.appendChild(price);

  const button = document.createElement("button");
  button.className = "smallbtn ms-card-button";
  button.type = "button";
  button.textContent = "SOLICITAR";

  button.addEventListener("click", () => {
    const form = $("#customRequestForm");
    const vehicle = $("#customVehicle");
    const theme = $("#customTheme");

    if (vehicle) vehicle.value = item.name;
    if (theme) theme.focus();

    if (form) {
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  details.append(title, description, meta, button);
  card.append(photo, details);

  return card;
}

function renderCatalog(items) {
  const containers = {
    car: $("#carGrid"),
    bike: $("#bikeGrid"),
    helmet: $("#helmetGrid")
  };

  Object.values(containers).forEach((container) => {
    if (container) container.replaceChildren();
  });

  const counts = { car: 0, bike: 0, helmet: 0 };

  items.forEach((item) => {
    const container = containers[item.type];

    if (!container) return;

    container.appendChild(createCatalogCard(item));
    counts[item.type]++;
  });

  const sections = [
    ["#cars .count", counts.car, "MODELOS"],
    ["#bikes .count", counts.bike, "MODELOS"],
    ["#helmets .count", counts.helmet, "DISEÑOS"]
  ];

  sections.forEach(([selector, count, label]) => {
    const element = $(selector);
    if (element) element.textContent = `${count} ${label}`;
  });

  applyCatalogFilters();
}

async function loadCatalog() {
  const containers = [
    $("#carGrid"),
    $("#bikeGrid"),
    $("#helmetGrid")
  ].filter(Boolean);

  try {
    const response = await fetch("./catalog.json", {
      cache: "no-cache"
    });

    if (!response.ok) {
      throw new Error("No se pudo cargar catalog.json.");
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("El formato del catálogo no es válido.");
    }

    catalogItems = data.filter((item) =>
      ["car", "bike", "helmet"].includes(item.type)
    );

    renderCatalog(catalogItems);

    console.log(
      "MOTORSPORT: catálogo cargado.",
      catalogItems.length,
      "modelos."
    );

  } catch (error) {
    console.error("Error del catálogo:", error);

    containers.forEach((container) => {
      container.innerHTML = "";
      const message = document.createElement("p");
      message.className = "ms-catalog-error";
      message.textContent =
        "No se pudo cargar el catálogo. Comprueba que catalog.json esté publicado junto a index.html.";
      container.appendChild(message);
    });
  }
}

/* -------------------- BÚSQUEDA Y FILTROS -------------------- */

function applyCatalogFilters() {
  const search = ($("#search")?.value || "").trim().toLowerCase();

  const activeFilter =
    document.querySelector("[data-filter].active")?.dataset.filter ||
    "all";

  const typeByFilter = {
    cars: "car",
    bikes: "bike",
    helmets: "helmet"
  };

  const visibleItems = catalogItems.filter((item) => {
    const matchesSearch =
      `${item.name} ${item.desc} ${item.category}`
        .toLowerCase()
        .includes(search);

    const matchesType =
      activeFilter === "all" ||
      item.type === typeByFilter[activeFilter];

    return matchesSearch && matchesType;
  });

  const containers = {
    car: $("#carGrid"),
    bike: $("#bikeGrid"),
    helmet: $("#helmetGrid")
  };

  Object.entries(containers).forEach(([type, container]) => {
    if (!container) return;

    container.querySelectorAll(".card").forEach((card) => {
      card.style.display = "none";
    });

    const section = container.closest(".section");

    if (section) {
      section.style.display =
        activeFilter === "all" || typeByFilter[activeFilter] === type
          ? ""
          : "none";
    }
  });

  visibleItems.forEach((item) => {
    const container = containers[item.type];
    if (!container) return;

    const card = [...container.children].find((element) =>
      element.querySelector("h3")?.textContent === item.name
    );

    if (card) card.style.display = "";
  });
}

function setupCatalogFilters() {
  $("#search")?.addEventListener("input", applyCatalogFilters);

  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((item) => {
        item.classList.remove("active");
      });

      button.classList.add("active");
      applyCatalogFilters();
    });
  });
}

/* -------------------- SOLICITUDES DE PERSONALIZACIÓN -------------------- */

async function submitCustomization(event) {
  event.preventDefault();

  if (!currentUser) {
    $("#msAuthModal")?.classList.add("ms-open");
    showMessage("Inicia sesión para enviar tu solicitud.", true);
    return;
  }

  const type = $("#customRequestType")?.value;
  const vehicle = $("#customVehicle")?.value.trim();
  const theme = $("#customTheme")?.value.trim();
  const output = $("#customRequestMessage");

  if (!vehicle || !theme || !output) return;

  output.textContent = "Enviando solicitud...";

  try {
    const { error } = await supabase
      .from("customization_requests")
      .insert({
        user_id: currentUser.id,
        vehicle_description: `${type} · ${vehicle}`,
        theme,
        status: "pending",
        proposed_price_rp:
          type === "DISEÑO BASIC" ? 10 : null,
        price_accepted: false
      });

    if (error) throw error;

    output.textContent =
      "¡Solicitud enviada! No se descontaron RP. Administración confirmará el precio antes de iniciar.";

    $("#customRequestForm").reset();

  } catch (error) {
    output.textContent = "Error: " + error.message;
  }
}

/* -------------------- ARRANQUE -------------------- */

async function startApp() {
  ensureStyles();
  createLogin();
  createAccountBar();
  createAdminPanel();

  const loginButton = $("#authOpen");

  if (loginButton) {
    loginButton.addEventListener("click", () => {
      $("#msAuthModal")?.classList.add("ms-open");
    });
  } else {
    console.error("No se encontró el botón #authOpen.");
  }

  $("#customRequestForm")?.addEventListener(
    "submit",
    submitCustomization
  );

  setupCatalogFilters();

  supabase.auth.onAuthStateChange(() => {
    setTimeout(() => refreshSession(), 0);
  });

  await Promise.all([
    loadCatalog(),
    refreshSession()
  ]);

  console.log("MOTORSPORT: aplicación iniciada.");
}

startApp().catch((error) => {
  console.error("Error iniciando MOTORSPORT:", error);
  alert("MOTORSPORT tuvo un error al iniciar: " + error.message);
});
