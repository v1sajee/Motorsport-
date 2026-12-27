/* MOTORSPORT — app.js
   Public Supabase publishable key only. Never place a service-role key in browser code. */
const SUPABASE_URL = "https://bszpcwlzogvkylnlropb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_0xqIh6YsAja_6mAh9QclbA_BwYoRQwg";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let session = null, currentProfile = null, catalog = [], profiles = [], wallets = [], authMode = "login";
const money = n => `${Number(n || 0).toLocaleString("es-CO")} RP`;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message){const t=$("#toast");t.textContent=message;t.classList.remove("hidden");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add("hidden"),3500)}
function rankFor(n){n=Number(n||0);if(n>=800)return "MASTER";if(n>=500)return "ELITE DRIVER";if(n>=250)return "PRO DRIVER";if(n>=100)return "AMATEUR";return "ROOKIE"}
function imagePath(item){
  const n=String((item.idx ?? 0)+1).padStart(2,"0");

  if(item.type==="bike" || item.type==="helmet"){
    const modelName=item.name.replace(/\s*•\s*casco a juego$/i,"");
    const slug=modelName.normalize("NFD")
      .replace(/[\u0300-\u036f]/g,"")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g,"-")
      .replace(/^-|-$/g,"");

    return `./${item.type}_${n}_${slug}_azul.svg`;
  }

  return `./${item.type}-${n}.webp`;
}
function categoryFor(item){
  return item?.category || (
    item?.type==="helmet" ? "CASCO" :
    item?.type==="bike" ? "SPORT BIKE" :
    item?.type==="car" ? "CLASSIC CAR" : "OTROS"
  );
}function renderCatalog(){
   const q=$("#catalogSearch").value.trim().toLowerCase(), type=$("#catalogType").value, cls=$("#catalogClass").value;
 const list=catalog.filter(x=>(type==="all"||x.type===type)&&(!q||x.name.toLowerCase().includes(q))&&(cls==="all"||categoryFor(x)===cls));
 $("#catalogCount").textContent=`${list.length} MODELOS`;
 $("#catalogGrid").innerHTML=list.map(item=>{const src=imagePath(item);return `<article class="vehicle-card"><img src="${src}" alt="${esc(item.name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;placeholder&quot;>MOTORSPORT</div>'"><h3>${esc(item.name)}</h3><p>${esc(item.desc||"Modelo de catálogo MOTORSPORT.")}</p><div class="meta"><span>${categoryFor(item)}</span><span>${esc(item.price||"Consultar")}</span></div><button class="btn small request-buy" data-name="${esc(item.name)}" data-type="${esc(item.type)}">SOLICITAR COMPRA</button></article>`}).join("")||'<p class="muted">No hay modelos que coincidan con la búsqueda.</p>';
}
async function loadCatalog(){try{const r=await fetch("./catalog.json");if(!r.ok)throw new Error("No se pudo leer catalog.json");catalog=await r.json();renderCatalog()}catch(e){$("#catalogGrid").innerHTML='<p class="muted">No se pudo cargar el catálogo. Verifica que catalog.json esté en la misma carpeta que index.html.</p>';console.error(e)}}
function openAuth(){ $("#authModal").classList.remove("hidden"); }
function closeAuth(){ $("#authModal").classList.add("hidden"); }
function setAuthMode(mode){authMode=mode;$("#authTitle").textContent=mode==="login"?"INGRESAR":"CREAR CUENTA";$("#authSubmit").textContent=mode==="login"?"INGRESAR":"REGISTRARME";$("#displayNameLabel").classList.toggle("hidden",mode==="login");$("#switchAuth").textContent=mode==="login"?"¿No tienes cuenta? Regístrate":"¿Ya tienes cuenta? Inicia sesión";$("#authMessage").textContent="";}
async function refreshSession(){
 const {data:{session:s}}=await db.auth.getSession();session=s;
 if(!session){currentProfile=null;$("#authStatus").textContent="INVITADO";$("#authOpen").classList.remove("hidden");$("#logoutBtn").classList.add("hidden");$("#walletBalance").textContent="Inicia sesión para ver tu saldo";$("#heroBalance").textContent="— RP";$("#garageContent").innerHTML='<p class="muted">Inicia sesión para consultar tu garaje.</p>';$("#myRequests").innerHTML='<p class="muted">Inicia sesión para ver tus solicitudes.</p>';$("#admin").classList.add("hidden");return}
 const uid=session.user.id;
 const [{data:p,error:pe},{data:w,error:we}]=await Promise.all([db.from("profiles").select("*").eq("user_id",uid).maybeSingle(),db.from("wallets").select("balance").eq("user_id",uid).maybeSingle()]);
 if(pe)console.warn(pe);if(we)console.warn(we);
 currentProfile=p||{user_id:uid,display_name:session.user.email?.split("@")[0],role:"pilot"};
 const balance=w?.balance??0;
 $("#authStatus").textContent=currentProfile.display_name||"PILOTO";$("#authOpen").classList.add("hidden");$("#logoutBtn").classList.remove("hidden");
 $("#walletBalance").textContent=money(balance);$("#heroBalance").textContent=money(balance);
 const admin=currentProfile.role==="admin";$("#admin").classList.toggle("hidden",!admin);
 await Promise.all([loadGarage(),loadMyRequests(),loadRanking()]);
 if(admin)await loadAdmin();
}
async function loadGarage(){
 const {data,error}=await db.from("garage_items").select("id,custom_name,customization,acquired_at,catalog_item_id").eq("user_id",session.user.id).order("acquired_at",{ascending:false});
 if(error){$("#garageContent").textContent="No fue posible cargar el garaje.";return}
 $("#garageContent").innerHTML=data?.length?data.map(x=>`<div class="admin-row"><span><b>${esc(x.custom_name||"Vehículo MOTORSPORT")}</b><br><small>${esc(x.customization||"Sin personalización")}</small></span><small>${x.acquired_at?new Date(x.acquired_at).toLocaleDateString("es-CO"):""}</small></div>`).join(""):"<p class='muted'>Tu garaje está vacío por ahora. Solicita un artículo en Dealership.</p>";
}
async function loadMyRequests(){
 const [{data:p},{data:c}]=await Promise.all([db.from("motorsport_purchase_requests").select("*").eq("user_id",session.user.id).order("created_at",{ascending:false}),db.from("customization_requests").select("*").eq("user_id",session.user.id).order("created_at",{ascending:false})]);
 const purchases=(p||[]).map(x=>`<div class="admin-row"><span>COMPRA · ${esc(x.catalog_name)}<br><small>${esc(x.status||"pending")}</small></span><small>${x.price_rp?money(x.price_rp):"Por confirmar"}</small></div>`).join("");
 const customs=(c||[]).map(x=>`<div class="admin-row"><span>DISEÑO · ${esc(x.vehicle_description)}<br><small>${esc(x.status)} ${x.proposed_price_rp?`· ${money(x.proposed_price_rp)}`:""}</small></span>${x.proposed_price_rp&&!x.price_accepted&&x.status==="pending"?`<button class="btn small accept-price" data-id="${x.id}">ACEPTAR PRECIO</button>`:""}</div>`).join("");
 $("#myRequests").innerHTML=(purchases+customs)||"<p class='muted'>Todavía no tienes solicitudes.</p>";
}
async function loadRanking(){
 const [{data:p},{data:w}]=await Promise.all([db.from("profiles").select("user_id,display_name,role"),db.from("wallets").select("user_id,balance")]);
 if(!p||!w){$("#rankingBody").innerHTML="<tr><td colspan='4'>Ranking no disponible.</td></tr>";return}
 const list=p.map(x=>({...x,balance:w.find(y=>y.user_id===x.user_id)?.balance||0})).sort((a,b)=>b.balance-a.balance);
 $("#rankingBody").innerHTML=list.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.display_name||"Piloto")}</td><td>${rankFor(x.balance)}</td><td>${money(x.balance)}</td></tr>`).join("")||"<tr><td colspan='4'>Aún no hay pilotos.</td></tr>";
}
async function loadAdmin(){
 const [{data:p,error:pe},{data:w},{data:buy},{data:cus}]=await Promise.all([db.from("profiles").select("user_id,display_name,role").order("display_name"),db.from("wallets").select("user_id,balance"),db.from("motorsport_purchase_requests").select("*").order("created_at",{ascending:false}),db.from("customization_requests").select("*").order("created_at",{ascending:false})]);
 if(pe){toast("No se pudo consultar integrantes. Revisa las políticas SQL.");return}
 profiles=p||[];wallets=w||[];
 const opts=profiles.map(x=>`<option value="${x.user_id}">${esc(x.display_name||"Piloto")}</option>`).join("");
 $("#memberSelect").innerHTML='<option value="">Selecciona integrante</option>'+opts;
 $("#rpUserSelect").innerHTML='<option value="">Selecciona integrante</option>'+opts;
 ["#duelPilot1","#duelPilot2","#duelWinner"].forEach(sel=>$(sel).innerHTML=opts);
 $("#adminPurchases").innerHTML=(buy||[]).map(x=>`<div class="admin-row"><span>${esc(x.catalog_name)}<br><small>${esc(x.status)}</small></span><div>${x.status==="pending"?`<button class="btn small purchase-approve" data-id="${x.id}">APROBAR</button><button class="btn small ghost purchase-reject" data-id="${x.id}">RECHAZAR</button>`:""}</div></div>`).join("")||"Sin solicitudes de compra.";
 $("#adminCustom").innerHTML=(cus||[]).map(x=>`<div class="admin-row"><span>${esc(x.vehicle_description)}<br><small>${esc(x.status)} · ${x.proposed_price_rp?money(x.proposed_price_rp):"sin precio"}</small></span><div>${x.status==="pending"&&!x.proposed_price_rp?`<button class="btn small set-price" data-id="${x.id}">FIJAR PRECIO</button>`:""}${x.price_accepted&&x.status==="pending"?`<button class="btn small start-work" data-id="${x.id}">INICIAR</button>`:""}</div></div>`).join("")||"Sin solicitudes de personalización.";
}
$("#memberSelect").addEventListener("change",()=>{const p=profiles.find(x=>x.user_id===$("#memberSelect").value);$("#memberDisplayName").value=p?.display_name||""});
$("#editMemberForm").addEventListener("submit",async e=>{e.preventDefault();if(currentProfile?.role!=="admin")return;const uid=$("#memberSelect").value,name=$("#memberDisplayName").value.trim();if(!uid||!name)return toast("Selecciona un integrante y escribe el nombre.");const {error}=await db.from("profiles").update({display_name:name}).eq("user_id",uid);if(error)return toast("No se pudo guardar: "+error.message);toast("Nombre visible actualizado.");await loadAdmin();await loadRanking();if(uid===session.user.id)await refreshSession()});
$("#adjustRpForm").addEventListener("submit",async e=>{e.preventDefault();const user=$("#rpUserSelect").value,amount=Number($("#rpAmount").value),reason=$("#rpReason").value.trim();if(!user||!Number.isInteger(amount)||amount===0||!reason)return toast("Completa los datos del movimiento.");const {error}=await db.rpc("admin_adjust_rp",{p_user_id:user,p_amount:amount,p_reason:reason});if(error)return toast("No se pudo actualizar RP: "+error.message);toast("Race Points actualizados.");e.target.reset();await loadAdmin();await loadRanking();if(user===session.user.id)await refreshSession()});
$("#customForm").addEventListener("submit",async e=>{e.preventDefault();if(!session)return openAuth();const f=new FormData(e.target);const {error}=await db.from("customization_requests").insert({user_id:session.user.id,vehicle_description:String(f.get("vehicle_description")),theme:String(f.get("theme")),status:"pending",proposed_price_rp:null,price_accepted:false});if(error)return toast("No se pudo enviar: "+error.message);toast("Solicitud enviada. No se descontaron RP.");e.target.reset();await loadMyRequests()});
$("#duelForm").addEventListener("submit",async e=>{e.preventDefault();const a=$("#duelPilot1").value,b=$("#duelPilot2").value,w=$("#duelWinner").value;if(!a||!b||a===b||!w||![a,b].includes(w))return toast("Selecciona dos pilotos distintos y un ganador válido.");const {error}=await db.from("head_to_head_matches").insert({pilot_one:a,pilot_two:b,winner_id:w,note:$("#duelNote").value.trim(),season_code:"SEASON 001"});if(error)return toast("No se pudo registrar el duelo: "+error.message);toast("Duelo registrado.");e.target.reset();await loadCompetition()});
async function loadCompetition(){const {data}=await db.from("head_to_head_matches").select("*,one:profiles!head_to_head_matches_pilot_one_fkey(display_name),two:profiles!head_to_head_matches_pilot_two_fkey(display_name),winner:profiles!head_to_head_matches_winner_id_fkey(display_name)").order("created_at",{ascending:false}).limit(8);if(data?.length){$("#duelContent").innerHTML=data.map(x=>`<p>${esc(x.one?.display_name||"Piloto")} vs ${esc(x.two?.display_name||"Piloto")}<br><b>Ganador: ${esc(x.winner?.display_name||"—")}</b></p>`).join("");$("#championshipContent").textContent="Resultados registrados en SEASON 001.";}}
document.addEventListener("click",async e=>{
 const buy=e.target.closest(".request-buy");if(buy){if(!session)return openAuth();const item=catalog.find(x=>x.name===buy.dataset.name);const price=categoryFor(item)==="CLASSIC CAR"?100:categoryFor(item)==="SPORT BIKE"?150:categoryFor(item)==="SUPERCAR"?250:categoryFor(item)==="HYPER BIKE"?300:null;const {error}=await db.from("motorsport_purchase_requests").insert({user_id:session.user.id,catalog_name:item.name,item_type:item.type,category:categoryFor(item),price_rp:price,status:"pending"});if(error)return toast("No se pudo enviar la solicitud: "+error.message);toast("Solicitud de compra enviada.");await loadMyRequests()}
 const accept=e.target.closest(".accept-price");if(accept){const {error}=await db.rpc("pilot_accept_customization_price",{p_request_id:accept.dataset.id});if(error)return toast("No se pudo aceptar: "+error.message);toast("Precio aceptado. Falta que administración inicie el trabajo.");await loadMyRequests()}
 const set=e.target.closest(".set-price");if(set){const raw=prompt("Precio en Race Points para esta personalización:");if(raw===null)return;const price=Number(raw);if(!Number.isInteger(price)||price<1)return toast("Escribe un precio entero mayor que cero.");const {error}=await db.from("customization_requests").update({proposed_price_rp:price}).eq("id",set.dataset.id).eq("status","pending");if(error)return toast("No se pudo fijar el precio: "+error.message);toast("Precio enviado al piloto.");await loadAdmin()}
 const start=e.target.closest(".start-work");if(start){const {error}=await db.rpc("admin_start_customization",{p_request_id:start.dataset.id});if(error)return toast("No se pudo iniciar: "+error.message);toast("Trabajo iniciado y RP descontados.");await loadAdmin()}
 const approve=e.target.closest(".purchase-approve");if(approve){const {error}=await db.from("motorsport_purchase_requests").update({status:"approved"}).eq("id",approve.dataset.id);if(error)return toast(error.message);toast("Compra aprobada.");await loadAdmin()}
 const reject=e.target.closest(".purchase-reject");if(reject){const {error}=await db.from("motorsport_purchase_requests").update({status:"rejected"}).eq("id",reject.dataset.id);if(error)return toast(error.message);toast("Solicitud rechazada.");await loadAdmin()}
});
$("#authOpen").addEventListener("click",openAuth);$("#authClose").addEventListener("click",closeAuth);$("#authModal").addEventListener("click",e=>{if(e.target.id==="authModal")closeAuth()});$("#switchAuth").addEventListener("click",()=>setAuthMode(authMode==="login"?"register":"login"));
$("#authForm").addEventListener("submit",async e=>{e.preventDefault();const f=new FormData(e.target),email=String(f.get("email")).trim(),password=String(f.get("password")),display_name=String(f.get("display_name")||"").trim();$("#authMessage").textContent="Procesando…";let result;if(authMode==="login")result=await db.auth.signInWithPassword({email,password});else result=await db.auth.signUp({email,password,options:{data:{display_name}}});if(result.error){$("#authMessage").textContent=result.error.message;return}if(authMode==="register"&&!result.data.session){$("#authMessage").textContent="Cuenta creada. Revisa tu correo para confirmar el registro.";return}$("#authMessage").textContent="Acceso correcto.";closeAuth();await refreshSession();toast("Sesión iniciada.")});
$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();await refreshSession();toast("Sesión cerrada.")});
$("#catalogSearch").addEventListener("input",renderCatalog);$("#catalogType").addEventListener("change",renderCatalog);$("#catalogClass").addEventListener("change",renderCatalog);
$("#menuToggle").addEventListener("click",()=>$("#mainNav").classList.toggle("open"));$$("#mainNav a").forEach(a=>a.addEventListener("click",()=>$("#mainNav").classList.remove("open")));
db.auth.onAuthStateChange(()=>setTimeout(refreshSession,0));
(async()=>{await loadCatalog();await refreshSession();await loadCompetition();})();
