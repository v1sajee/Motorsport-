
/* MOTORSPORT — conexión con Supabase */
const SUPABASE_URL = "https://bszpcwlzogvkylnlropb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xqIh6YsAja_6mAh9QclbA_BwYoRQwg";

const { createClient } = await import(
  "https://esm.sh/@supabase/supabase-js@2"
);
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (s) => document.querySelector(s);
let currentUser = null;

function ensureStyles() {
  if ($("#msAppStyles")) return;
  const style = document.createElement("style");
  style.id = "msAppStyles";
  style.textContent = `
    #msAuthModal{position:fixed;inset:0;z-index:99999;background:#050912ed;display:none;place-items:center;padding:16px}
    #msAuthModal.ms-open{display:grid}
    .ms-auth-card{width:min(100%,420px);background:#101a29;color:white;border:1px solid #315b91;border-radius:16px;padding:22px}
    .ms-auth-card input,.ms-auth-card button{box-sizing:border-box;width:100%;padding:12px;margin:6px 0;border-radius:8px}
    .ms-auth-card input{background:#080e17;color:white;border:1px solid #34445a}
    .ms-auth-card button{background:#176bff;color:white;border:0;font-weight:800}
    .ms-auth-card .secondary{background:#263449}
    #msAccountBar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px;margin:12px 0;background:#0c1420;color:white;border:1px solid #315b91;border-radius:10px}
    #msAccountBar[hidden]{display:none}
    #msAdminTools{display:none;margin:15px 0;padding:15px;background:#0d1420;color:white;border:1px solid #315b91;border-radius:12px}
    #msAdminTools input{padding:9px;margin:5px;background:#080e17;color:white;border:1px solid #34445a;border-radius:7px}
    #msAdminTools button{padding:9px 12px;background:#176bff;color:white;border:0;border-radius:7px}
  `;
  document.head.appendChild(style);
}

function showMessage(text, error = false) {
  const el = $("#msAuthMessage");
  if (el) {
    el.textContent = text;
    el.style.color = error ? "#ff8585" : "#9fe3b0";
  }
}

function createLogin() {
  if ($("#msAuthModal")) return;

  const modal = document.createElement("div");
  modal.id = "msAuthModal";
  modal.innerHTML = `
    <div class="ms-auth-card">
      <h2>🏁 PILOTO / MOTORSPORT</h2>
      <p>Ingresa o crea tu cuenta.</p>
      <form id="msLoginForm">
        <input id="msEmail" type="email" placeholder="Correo electrónico" required>
        <input id="msPassword" type="password" minlength="6" placeholder="Contraseña" required>
        <button type="submit">INICIAR SESIÓN</button>
      </form>
      <button id="msRegister" class="secondary" type="button">CREAR CUENTA</button>
      <button id="msClose" class="secondary" type="button">CERRAR</button>
      <p id="msAuthMessage"></p>
    </div>
  `;
  document.body.appendChild(modal);

  $("#msClose").onclick = () => modal.classList.remove("ms-open");

  $("#msLoginForm").onsubmit = async (e) => {
    e.preventDefault();
    showMessage("Ingresando...");
    const { error } = await supabase.auth.signInWithPassword({
      email: $("#msEmail").value.trim(),
      password: $("#msPassword").value
    });
    if (error) return showMessage(error.message, true);
    modal.classList.remove("ms-open");
    await refreshSession();
  };

  $("#msRegister").onclick = async () => {
    const email = $("#msEmail").value.trim();
    const password = $("#msPassword").value;
    if (!email || password.length < 6) {
      return showMessage("Escribe tu correo y una contraseña de mínimo 6 caracteres.", true);
    }
    showMessage("Creando cuenta...");
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return showMessage(error.message, true);
    showMessage(
      data.session
        ? "Cuenta creada. Si falta el perfil, hay que configurar el registro en Supabase."
        : "Revisa tu correo para confirmar la cuenta."
    );
  };
}

function createAccountBar() {
  if ($("#msAccountBar")) return;
  const bar = document.createElement("div");
  bar.id = "msAccountBar";
  bar.hidden = true;
  bar.innerHTML = `
    <strong id="msPilotName">PILOTO</strong>
    <span>🏁 RP: <strong id="msBalance">0</strong></span>
    <button id="msLogout" type="button">CERRAR SESIÓN</button>
  `;
  const nav = $(".navright");
  if (nav) nav.insertAdjacentElement("afterend", bar);
  else $("main")?.prepend(bar);

  $("#msLogout").onclick = async () => {
    await supabase.auth.signOut();
    await refreshSession();
  };
}

function createAdminPanel() {
  if ($("#msAdminTools")) return;
  const panel = document.createElement("section");
  panel.id = "msAdminTools";
  panel.innerHTML = `
    <h3>🏁 ADMINISTRACIÓN · RACE POINTS</h3>
    <p>Ajustar saldo de un piloto</p>
    <input id="msTargetUser" placeholder="UUID del piloto">
    <input id="msAmount" type="number" step="1" placeholder="Cantidad (+/-)">
    <input id="msReason" placeholder="Motivo">
    <button id="msAdjustRp" type="button">APLICAR RP</button>
    <p id="msAdminMessage"></p>
  `;
  $("main")?.appendChild(panel);

  $("#msAdjustRp").onclick = async () => {
    const userId = $("#msTargetUser").value.trim();
    const amount = Number($("#msAmount").value);
    const reason = $("#msReason").value.trim() || "Ajuste administrativo";
    const output = $("#msAdminMessage");

    if (!userId || !Number.isInteger(amount) || amount === 0) {
      output.textContent = "Escribe el UUID y una cantidad válida.";
      return;
    }

    output.textContent = "Aplicando...";
    const { data, error } = await supabase.rpc("admin_adjust_rp", {
      p_user_id: userId,
      p_amount: amount,
      p_reason: reason
    });

    output.textContent = error ? error.message : `Nuevo saldo: ${data} RP`;
  };
}

async function refreshSession() {
  const { data } = await supabase.auth.getUser();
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("user_id,display_name,role")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  const { data: wallet } = await supabase
    .from("wallets")
    .select("balance")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  const name = profile?.display_name || currentUser.email || "PILOTO";

  if (status) status.textContent = name;
  if (loginButton) loginButton.textContent = "MI CUENTA";

  if (bar) {
    bar.hidden = false;
    $("#msPilotName").textContent = name;
    $("#msBalance").textContent = wallet?.balance ?? "Pendiente";
  }

  if (admin) {
    admin.style.display = profile?.role === "admin" ? "block" : "none";
  }
}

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

  if (!vehicle || !theme) return;

  output.textContent = "Enviando solicitud...";

  const { error } = await supabase
    .from("customization_requests")
    .insert({
      user_id: currentUser.id,
      vehicle_description: `${type} · ${vehicle}`,
      theme,
      status: "pending",
      proposed_price_rp: type === "DISEÑO BASIC" ? 10 : null,
      price_accepted: false
    });

  if (error) {
    output.textContent = "Error: " + error.message;
    return;
  }

  output.textContent =
    "¡Solicitud enviada! No se descontaron RP. Administración confirmará el precio antes de iniciar.";
  $("#customRequestForm").reset();
}

function startApp() {
  ensureStyles();
  createLogin();
  createAccountBar();
  createAdminPanel();

  $("#authOpen")?.addEventListener("click", () => {
    $("#msAuthModal")?.classList.add("ms-open");
  });

  $("#customRequestForm")?.addEventListener("submit", submitCustomization);

  supabase.auth.onAuthStateChange(() => {
    setTimeout(refreshSession, 0);
  });

  refreshSession();
}

startApp();
