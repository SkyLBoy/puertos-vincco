import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, getDocs, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { SEED } from "./seed-data.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const COLL = "puertos";

// State
let allPorts = {};
let editingId = null;
let activeCamp = "all";

const campClass = {
  "BPO": "camp-bpo",
  "SIRIUSXM / BPOAS": "camp-sirius",
  "Deudas Libres": "camp-deudas",
  "Espacios Libres": "camp-espacios"
};

// Init
async function init() {
  const snap = await getDocs(collection(db, COLL));
  if (snap.empty) {
    showToast("Cargando datos iniciales...", "");
    for (const p of SEED) {
      await setDoc(doc(db, COLL, p.code), p);
    }
  }
  listenPorts();
  buildCampChips();
}

function listenPorts() {
  onSnapshot(collection(db, COLL), snap => {
    allPorts = {};
    snap.forEach(d => { allPorts[d.id] = d.data(); });
    updateStats();
    updateStackFilter();
    render();
    document.getElementById("conn-dot").style.background = "var(--green)";
    document.getElementById("header-meta").textContent = "Zacatecas · " + new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  });
}

function updateStats() {
  const ports = Object.values(allPorts);
  document.getElementById("stat-total").textContent = ports.length;
  document.getElementById("stat-on").textContent = ports.filter(p => p.enabled).length;
  document.getElementById("stat-off").textContent = ports.filter(p => !p.enabled).length;
}

function updateStackFilter() {
  const sel = document.getElementById("filter-stack");
  const current = sel.value;
  const stacks = [...new Set(Object.values(allPorts).map(p => p.stack).filter(Boolean))].sort((a, b) => {
    const [a1, a2] = a.split("/").map(Number);
    const [b1, b2] = b.split("/").map(Number);
    return a1 !== b1 ? a1 - b1 : a2 - b2;
  });
  sel.innerHTML = '<option value="all">Todos los switches</option><option value="unassigned">Sin asignar</option>';
  stacks.forEach(s => {
    const o = document.createElement("option");
    o.value = s; o.textContent = "Stack " + s;
    sel.appendChild(o);
  });
  sel.value = current;
}

function buildCampChips() {
  const camps = ["all", "BPO", "SIRIUSXM / BPOAS", "Deudas Libres", "Espacios Libres"];
  const labels = { "all": "Todas", "BPO": "BPO", "SIRIUSXM / BPOAS": "SIRIUSXM", "Deudas Libres": "Deudas Libres", "Espacios Libres": "Espacios Libres" };
  const wrap = document.getElementById("camp-chips");
  wrap.innerHTML = "";
  camps.forEach(c => {
    const el = document.createElement("div");
    el.className = "chip" + (c === activeCamp ? " active" : "");
    el.textContent = labels[c];
    el.onclick = () => { activeCamp = c; buildCampChips(); render(); };
    wrap.appendChild(el);
  });
}

function getFiltered() {
  const q = document.getElementById("search").value.trim().toLowerCase();
  const status = document.getElementById("filter-status").value;
  const stack = document.getElementById("filter-stack").value;
  return Object.values(allPorts).filter(p => {
    if (activeCamp !== "all" && p.campaign !== activeCamp) return false;
    if (q && !p.code.toLowerCase().includes(q) && !p.campaign.toLowerCase().includes(q) && !p.stack.toLowerCase().includes(q)) return false;
    if (status === "on" && !p.enabled) return false;
    if (status === "off" && p.enabled) return false;
    if (stack === "unassigned" && p.stack) return false;
    if (stack !== "all" && stack !== "unassigned" && p.stack !== stack) return false;
    return true;
  }).sort((a, b) => a.code.localeCompare(b.code));
}

function render() {
  const filtered = getFiltered();
  const container = document.getElementById("ports-container");
  const label = document.getElementById("results-label");
  label.textContent = filtered.length + " puerto" + (filtered.length !== 1 ? "s" : "") + " encontrado" + (filtered.length !== 1 ? "s" : "");

  if (!filtered.length) {
    container.innerHTML = '<div class="empty"><svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><p>No se encontraron puertos con esos filtros.</p></div>';
    return;
  }
  container.innerHTML = "";
  const grid = document.createElement("div");
  grid.className = "ports-grid";
  filtered.forEach(p => {
    const cc = campClass[p.campaign] || "";
    const card = document.createElement("div");
    card.className = `port-card ${p.enabled ? "enabled" : "disabled"} ${cc}`;
    card.onclick = () => openEditModal(p.code);
    card.innerHTML = `
      <div class="port-code">${p.code}</div>
      <div class="port-campaign">${p.campaign}</div>
      <div class="port-footer">
        <span class="badge ${p.enabled ? "on" : "off"}">${p.enabled ? "● Activo" : "○ Inactivo"}</span>
        ${p.stack ? `<span class="stack-badge">${p.stack}</span>` : `<span class="stack-empty">—</span>`}
      </div>`;
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

// Modal
window.openEditModal = (code) => {
  const p = allPorts[code];
  if (!p) return;
  editingId = code;
  document.getElementById("modal-title").textContent = code;
  document.getElementById("f-code").value = p.code;
  document.getElementById("f-code").disabled = true;
  document.getElementById("f-campaign").value = p.campaign;
  document.getElementById("f-stack").value = p.stack || "";
  document.getElementById("f-enabled").checked = p.enabled;
  document.getElementById("modal").classList.add("open");
};

window.openAddModal = () => {
  editingId = null;
  document.getElementById("modal-title").textContent = "Nuevo puerto";
  document.getElementById("f-code").value = "";
  document.getElementById("f-code").disabled = false;
  document.getElementById("f-campaign").value = "BPO";
  document.getElementById("f-stack").value = "";
  document.getElementById("f-enabled").checked = false;
  document.getElementById("modal").classList.add("open");
};

window.closeModal = () => {
  document.getElementById("modal").classList.remove("open");
  editingId = null;
};

window.savePort = async () => {
  const code = document.getElementById("f-code").value.trim().toUpperCase();
  const campaign = document.getElementById("f-campaign").value;
  const stack = document.getElementById("f-stack").value.trim();
  const enabled = document.getElementById("f-enabled").checked;
  if (!code) { showToast("El código no puede estar vacío", "error"); return; }
  const stackValid = !stack || /^\d+\/\d+$/.test(stack);
  if (!stackValid) { showToast("Formato de stack inválido. Usa X/Y, ej. 2/14", "error"); return; }
  try {
    await setDoc(doc(db, COLL, code), { code, campaign, stack, enabled });
    closeModal();
    showToast(`${code} guardado correctamente`, "success");
  } catch (e) { showToast("Error al guardar: " + e.message, "error"); }
};

// Toast
function showToast(msg, type) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast " + (type || "");
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => t.classList.remove("show"), 3000);
}

// Events
document.getElementById("search").addEventListener("input", render);
document.getElementById("filter-status").addEventListener("change", render);
document.getElementById("filter-stack").addEventListener("change", render);
document.getElementById("modal").addEventListener("click", e => { if (e.target === document.getElementById("modal")) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

// Boot
document.getElementById("ports-container").innerHTML = '<div class="loading"><div class="spinner"></div>Conectando con Firebase...</div>';
init().catch(e => {
  document.getElementById("conn-dot").style.background = "var(--red)";
  document.getElementById("ports-container").innerHTML = `<div class="empty"><p style="color:var(--red)">Error de conexión: ${e.message}</p></div>`;
});