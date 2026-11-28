import { api, formatIDR } from "../../api";
import { ADMIN_STATUS_FLOW, state, statusBadgeClass } from "../../state";

interface SuperadminViewCallbacks {
  onRefresh: () => Promise<void>;
  onToast: (type: "success" | "error", text: string) => void;
}

export function renderSuperadminView(container: HTMLElement, callbacks: SuperadminViewCallbacks) {
  const { onRefresh, onToast } = callbacks;

  const waitingCount = state.orders.filter((o) => o.status === "WAITING_PAYMENT").length;
  const activeProcessCount = state.orders.filter((o) =>
    ["CONFIRMED", "PICKED_UP", "WASHING", "READY"].includes(o.status)
  ).length;
  const completedCount = state.orders.filter((o) => o.status === "COMPLETED").length;

  container.innerHTML = `
    <section class="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span class="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 mb-1">
            OPERASIONAL
          </span>
          <h2 class="text-xl font-bold text-slate-900">Superadmin — Monitoring & Proses Cucian</h2>
          <p class="text-sm text-slate-500 mt-0.5">Pantau status pembayaran dan update tahapan cucian secara langsung.</p>
        </div>
        <span class="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
          Total Order: ${state.orders.length}
        </span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-xs text-slate-500">Total Pesanan</div>
          <div class="text-xl font-bold text-slate-900 mt-0.5">${state.orders.length}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
          <div class="text-xs text-amber-800">Menunggu Bayar</div>
          <div class="text-xl font-bold text-amber-900 mt-0.5">${waitingCount}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
          <div class="text-xs text-sky-800">Sedang Diproses</div>
          <div class="text-xl font-bold text-sky-900 mt-0.5">${activeProcessCount}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
          <div class="text-xs text-emerald-800">Selesai</div>
          <div class="text-xl font-bold text-emerald-900 mt-0.5">${completedCount}</div>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="border-b border-slate-200 text-slate-500 text-xs uppercase">
              <th class="py-3 pr-4">Order</th>
              <th class="py-3 pr-4">Customer</th>
              <th class="py-3 pr-4">Layanan</th>
              <th class="py-3 pr-4">Total</th>
              <th class="py-3 pr-4">Payment</th>
              <th class="py-3 pr-4">Status</th>
              <th class="py-3">Update</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${
              state.orders.length === 0
                ? `<tr>
                    <td colspan="7" class="py-8 text-center text-sm text-slate-500">
                      Belum ada pesanan masuk di sistem.
                    </td>
                  </tr>`
                : state.orders
                    .map(
                      (ord) => `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-3 pr-4 font-mono text-xs font-semibold text-slate-800">${ord.orderCode}</td>
                  <td class="py-3 pr-4 text-slate-900">${ord.user?.name || ord.userId}</td>
                  <td class="py-3 pr-4 text-slate-700">${ord.service?.name || ""} (${ord.quantity}${ord.service?.unit || ""})</td>
                  <td class="py-3 pr-4 font-semibold text-slate-900">${formatIDR(ord.totalAmount)}</td>
                  <td class="py-3 pr-4 text-xs text-slate-600">${ord.payment ? `${ord.payment.method} • ${ord.payment.status}` : "Belum ada"}</td>
                  <td class="py-3 pr-4">
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full border ${statusBadgeClass(ord.status)}">${ord.status}</span>
                  </td>
                  <td class="py-3">
                    <select data-admin-order="${ord.id}" class="admin-status-select text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white cursor-pointer">
                      ${ADMIN_STATUS_FLOW.map(
                        (st) => `<option value="${st}" ${ord.status === st ? "selected" : ""}>${st}</option>`
                      ).join("")}
                    </select>
                  </td>
                </tr>`
                    )
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </section>
  `;

  document.querySelectorAll<HTMLSelectElement>(".admin-status-select").forEach((sel) => {
    sel.addEventListener("change", async () => {
      if (!state.token) return;
      const orderId = sel.dataset.adminOrder!;
      try {
        await api.adminUpdateOrderStatus(state.token, orderId, sel.value);
        onToast("success", `Status order diperbarui menjadi ${sel.value}`);
        await onRefresh();
      } catch (err) {
        onToast("error", (err as Error).message);
      }
    });
  });
}