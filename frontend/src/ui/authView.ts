import { api } from "../api";
import { state } from "../state";

interface AuthViewCallbacks {
  onRender: () => void;
  onAuthSuccess: () => Promise<void>;
}

export function renderAuthView(container: HTMLDivElement, callbacks: AuthViewCallbacks) {
  const { onRender, onAuthSuccess } = callbacks;

  container.innerHTML = `
    <div class="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
      <div class="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-5">
        <div class="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span class="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
              FFLAUNDRY â€¢ ORDER-AHEAD
            </span>
            <h1 class="text-2xl font-bold text-slate-900 mt-1.5">FFLaundry</h1>
            <p class="text-xs text-slate-500 mt-0.5">Pesan laundry cepat, bayar instan, pantau progres.</p>
          </div>
          <button
            id="btnSeed"
            type="button"
            class="text-xs font-semibold px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
          >
            Seed Data
          </button>
        </div>

        <div class="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            id="tabLogin"
            type="button"
            class="py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
              state.authMode === "login" ? "bg-white shadow-2xs text-slate-900" : "text-slate-600 hover:text-slate-900"
            }"
          >
            Login
          </button>
          <button
            id="tabRegister"
            type="button"
            class="py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
              state.authMode === "register" ? "bg-white shadow-2xs text-slate-900" : "text-slate-600 hover:text-slate-900"
            }"
          >
            Daftar Customer
          </button>
        </div>

        ${
          state.authNotice
            ? `<div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed">${state.authNotice}</div>`
            : ""
        }
        ${
          state.authError
            ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">${state.authError}</div>`
            : ""
        }

        <form id="authForm" class="space-y-3.5">
          ${
            state.authMode === "register"
              ? `<div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    id="authName"
                    name="name"
                    type="text"
                    placeholder="Rina Wijaya"
                    required
                    class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                  />
                 </div>`
              : ""
          }
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Email</label>
            <input
              id="authEmail"
              name="email"
              type="email"
              value="${state.authMode === "login" ? "superadmin@ffllaundry.local" : ""}"
              placeholder="${state.authMode === "register" ? "rina.customer@gmail.com" : "email@contoh.com"}"
              required
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block text-xs font-semibold text-slate-700">Password</label>
              <button
                id="btnTogglePass"
                type="button"
                class="text-[11px] font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
              >
                Lihat / Sembunyikan
              </button>
            </div>
            <input
              id="authPassword"
              name="password"
              type="password"
              value="${state.authMode === "login" ? "Admin123!" : ""}"
              placeholder="Minimal 6 karakter"
              required
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
            />
          </div>
          <button
            type="submit"
            ${state.loading ? "disabled" : ""}
            class="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm transition cursor-pointer"
          >
            ${state.loading ? "Memproses..." : state.authMode === "login" ? "Masuk ke Aplikasi" : "Buat Akun Customer"}
          </button>
        </form>

        <div class="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Demo Superadmin</span>
          <span class="font-mono text-slate-700">superadmin@ffllaundry.local</span>
        </div>
      </div>
    </div>
  `;

  document.getElementById("btnTogglePass")?.addEventListener("click", () => {
    const passInput = document.getElementById("authPassword") as HTMLInputElement | null;
    if (!passInput) return;
    passInput.type = passInput.type === "password" ? "text" : "password";
  });

  document.getElementById("btnSeed")?.addEventListener("click", async () => {
    state.authError = null;
    state.authNotice = null;
    try {
      const res = await api.seed();
      state.authNotice = `Seed siap! Superadmin: <span class="font-mono font-semibold">${res.superadminCredentials.email}</span> / <span class="font-mono font-semibold">${res.superadminCredentials.password}</span>`;
    } catch (err) {
      state.authError = (err as Error).message;
    }
    onRender();
  });

  document.getElementById("tabLogin")?.addEventListener("click", () => {
    state.authMode = "login";
    state.authError = null;
    onRender();
  });

  document.getElementById("tabRegister")?.addEventListener("click", () => {
    state.authMode = "register";
    state.authError = null;
    onRender();
  });

  document.getElementById("authForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const fd = new FormData(form);

    const emailVal = String(fd.get("email") ?? "").trim();
    const passVal = String(fd.get("password") ?? "");
    const nameVal = String(fd.get("name") ?? "").trim();

    state.authError = null;
    state.authNotice = null;
    state.loading = true;
    onRender();

    try {
      if (state.authMode === "register") {
        await api.register(nameVal, emailVal, passVal);
        state.authMode = "login";
        state.authNotice = "Registrasi CUSTOMER berhasil! Silakan login.";
      } else {
        const res = await api.login(emailVal, passVal);
        localStorage.setItem("ffl_token", res.token);
        localStorage.setItem("ffl_user", JSON.stringify(res.user));
        state.token = res.token;
        state.user = res.user;
        await onAuthSuccess();
        return;
      }
    } catch (err) {
      state.authError = (err as Error).message;
    } finally {
      state.loading = false;
      onRender();
    }
  });
}
