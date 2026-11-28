import "./style.css";
import { loadWorkspace, resetWorkspaceState, state } from "./state";
import { renderAuthView } from "./ui/authView";
import { renderToast } from "./ui/components";
import { renderCustomerView } from "./ui/customer/customerView";
import { renderSuperadminView } from "./ui/superadmin/superadminView";

function setToast(type: "success" | "error", text: string) {
  state.toast = { type, text };
  render();
}

async function refreshWorkspace() {
  await loadWorkspace((msg) => setToast("error", msg), render);
}

function handleLogout() {
  localStorage.removeItem("ffl_token");
  localStorage.removeItem("ffl_user");
  state.token = null;
  state.user = null;
  state.activeOrder = null;
  state.orders = [];
  resetWorkspaceState();
  render();
}

function renderWorkspaceShell(appEl: HTMLDivElement) {
  if (!state.user) return;

  appEl.innerHTML = `
    <div class="min-h-screen bg-slate-50 text-slate-900">
      <header class="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div class="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="font-bold text-lg text-teal-700">FFLaundry</span>
            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">${state.user.role}</span>
            <span class="text-xs text-slate-500 hidden sm:inline">${state.user.email}</span>
          </div>
          <div class="flex items-center gap-2">
            <button id="btnRefresh" type="button" class="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 cursor-pointer">Refresh</button>
            <button id="btnLogout" type="button" class="text-xs font-medium px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer">Logout</button>
          </div>
        </div>
      </header>

      ${renderToast()}

      <main id="roleContent" class="max-w-6xl mx-auto px-4 py-6"></main>
    </div>
  `;

  document.getElementById("btnRefresh")?.addEventListener("click", () => void refreshWorkspace());
  document.getElementById("btnLogout")?.addEventListener("click", handleLogout);
  document.getElementById("btnCloseToast")?.addEventListener("click", () => {
    state.toast = null;
    render();
  });

  const roleContent = document.getElementById("roleContent");
  if (!roleContent) return;

  if (state.user.role === "SUPERADMIN") {
    renderSuperadminView(roleContent, {
      onRefresh: refreshWorkspace,
      onToast: setToast,
    });
  } else {
    renderCustomerView(roleContent, {
      onRender: render,
      onRefresh: refreshWorkspace,
      onToast: setToast,
    });
  }
}

function render() {
  const appEl = document.querySelector<HTMLDivElement>("#app");
  if (!appEl) return;

  if (!state.token || !state.user) {
    renderAuthView(appEl, {
      onRender: render,
      onAuthSuccess: refreshWorkspace,
    });
    return;
  }

  renderWorkspaceShell(appEl);
}

if (state.token && state.user) {
  void refreshWorkspace();
} else {
  render();
}