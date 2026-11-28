import { api, formatIDR, type Payment } from "../../api";
import { getPreviewPrice, state, statusBadgeClass } from "../../state";
import { renderPaymentBox, renderStepTracker } from "../components";

interface CustomerViewCallbacks {
  onRender: () => void;
  onRefresh: () => Promise<void>;
  onToast: (type: "success" | "error", text: string) => void;
}

function formatOutletName(rawName: string) {
  const cleaned = rawName
    .replace(/\bfflaundry\s*kopken\s*point\s*-?\s*/gi, "FFLaundry - ")
    .replace(/\bkopken\s*point\s*-?\s*/gi, "FFLaundry - ")
    .replace(/\bkopken\s*point\b/gi, "")
    .replace(/\bkopken\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || "FFLaundry Outlet";
}

function cleanBrandLabel(value: string, fallback: string) {
  const result = value
    .replace(/\bfflaundry\s*kopken\s*point\s*-?\s*/gi, "FFLaundry - ")
    .replace(/\bkopken\s*point\s*-?\s*/gi, "FFLaundry - ")
    .replace(/\bkopken\s*point\b/gi, "")
    .replace(/\bkopken\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s*-\s*|\s*-\s*$/g, "")
    .trim();

  if (!result) return fallback;
  if (!/^fflaundry\b/i.test(result) && fallback.startsWith("FFLaundry")) {
    return `FFLaundry - ${result}`;
  }
  return result;
}

export function renderCustomerView(container: HTMLElement, callbacks: CustomerViewCallbacks) {
  const { onRender, onRefresh, onToast } = callbacks;
  const price = getPreviewPrice();

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section class="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-5">
        <div class="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span class="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 mb-1">
              ORDER-AHEAD
            </span>
            <h2 class="text-lg font-bold text-slate-900">Buat Pesanan Laundry FFLaundry</h2>
            <p class="text-xs text-slate-500 mt-0.5">Pilih outlet terdekat, metode ambil/antar, paket cuci, lalu bayar.</p>
          </div>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
            ${state.fulfillment === "PICKUP_DELIVERY" ? "Antar-Jemput" : "Drop-off"}
          </span>
        </div>

        <form id="orderForm" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-2">1. Pilih Outlet FFLaundry</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${state.outlets
                .map((o) => {
                  const active = o.id === state.selectedOutletId;
                  const outletTitle = cleanBrandLabel(o.name, "FFLaundry Outlet");
                  const outletAddr = cleanBrandLabel(o.address, "");
                  return `
                    <button type="button" data-outlet-id="${o.id}" class="outlet-card text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      active
                        ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-sm text-slate-900">${outletTitle}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">BUKA</span>
                      </div>
                      <div class="text-xs text-slate-500 mt-1">${outletAddr}</div>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-2">2. Mode Layanan</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button type="button" data-fulfillment="PICKUP_DELIVERY" class="fulfillment-card text-left p-3.5 rounded-xl border transition cursor-pointer ${
                state.fulfillment === "PICKUP_DELIVERY"
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                  : "border-slate-200 hover:bg-slate-50"
              }">
                <div class="font-semibold text-sm text-slate-900">Antar-Jemput Kurir</div>
                <div class="text-xs text-slate-500 mt-0.5">Dijemput & diantar • +Rp 10.000</div>
              </button>
              <button type="button" data-fulfillment="SELF_DROPOFF" class="fulfillment-card text-left p-3.5 rounded-xl border transition cursor-pointer ${
                state.fulfillment === "SELF_DROPOFF"
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                  : "border-slate-200 hover:bg-slate-50"
              }">
                <div class="font-semibold text-sm text-slate-900">Drop-off Mandiri</div>
                <div class="text-xs text-slate-500 mt-0.5">Antar ke outlet • Gratis ongkir</div>
              </button>
            </div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-2">3. Pilih Paket Layanan</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${state.services
                .map((s) => {
                  const active = s.id === state.selectedServiceId;
                  return `
                    <button type="button" data-service-id="${s.id}" class="service-card text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      active
                        ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }">
                      <div class="font-semibold text-sm text-slate-900">${s.name}</div>
                      <div class="text-xs font-semibold text-teal-700 mt-1">${formatIDR(s.pricePerUnit)} / ${s.unit}</div>
                    </button>
                  `;
                })
                .join("")}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">4. Jumlah (${price.unit})</label>
              <input id="inputQty" type="number" step="0.5" min="0.5" value="${state.quantity}" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Kode Promo (FFHEMAT10 / HEMAT15K)</label>
              <input id="inputPromo" type="text" value="${state.promoCode}" placeholder="FFHEMAT10" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase bg-white" />
            </div>
          </div>

          <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 text-sm">
            <div class="text-xs font-semibold text-slate-500 pb-1 border-b border-slate-200/80">
              Ringkasan: ${price.serviceName || "Pilih paket"} (${state.quantity || 0} ${price.unit})
            </div>
            <div class="flex justify-between text-slate-600"><span>Subtotal</span><span>${formatIDR(price.subtotal)}</span></div>
            <div class="flex justify-between text-slate-600"><span>Ongkir</span><span>${formatIDR(price.deliveryFee)}</span></div>
            <div class="flex justify-between text-emerald-700 font-medium"><span>Diskon Promo</span><span>- ${formatIDR(price.discount)}</span></div>
            <div class="flex justify-between font-bold text-base pt-2 border-t border-slate-200 text-slate-900">
              <span>Total Bayar</span>
              <span class="text-teal-700">${formatIDR(price.total)}</span>
            </div>
          </div>

          <button type="submit" class="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition cursor-pointer">
            Buat Pesanan & Lanjut Bayar
          </button>
        </form>
      </section>

      <section class="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-4 h-fit">
        <div class="border-b border-slate-100 pb-3">
          <h2 class="text-lg font-bold text-slate-900">Payment Gateway Simulator</h2>
          <p class="text-xs text-slate-500 mt-0.5">Buat tagihan lalu simulasikan hasil pembayaran.</p>
        </div>

        ${
          !state.activeOrder
            ? `<div class="text-sm text-slate-500 bg-slate-50 p-6 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                <div class="font-medium text-slate-700">Belum ada pesanan aktif</div>
                <div class="text-xs">Buat pesanan di sebelah kiri atau pilih pesanan dari riwayat di bawah.</div>
              </div>`
            : `<div class="space-y-4">
                <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div class="flex justify-between items-center gap-2">
                    <span class="font-mono text-xs font-bold text-slate-800">${state.activeOrder.orderCode}</span>
                    <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusBadgeClass(state.activeOrder.status)}">${state.activeOrder.status}</span>
                  </div>
                  <div class="text-xl font-bold text-slate-900 mt-1.5">${formatIDR(state.activeOrder.totalAmount)}</div>
                  <div class="text-xs text-slate-500 mt-0.5">
                    ${state.activeOrder.outlet?.name || ""} • ${
                      state.activeOrder.fulfillment === "PICKUP_DELIVERY" ? "Antar-Jemput Kurir" : "Drop-off Mandiri"
                    }
                  </div>
                  ${renderStepTracker(state.activeOrder.status)}
                </div>
                ${renderPaymentBox(state.activeOrder.payment, state.activeOrder.totalAmount)}
              </div>`
        }
      </section>

      <section class="lg:col-span-12 bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="font-bold text-base text-slate-900">Riwayat Pesanan Saya</h3>
            <p class="text-xs text-slate-500">Klik salah satu pesanan untuk membuka detail pembayaran & progresnya.</p>
          </div>
          <span class="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            ${state.orders.length} Pesanan
          </span>
        </div>

        ${
          state.orders.length === 0
            ? `<div class="text-sm text-slate-500 bg-slate-50 p-5 rounded-xl border border-dashed border-slate-200 text-center">
                Riwayat pesanan masih kosong. Yuk buat pesanan pertamamu!
              </div>`
            : `<div class="divide-y divide-slate-100">
                ${state.orders
                  .map((ord) => {
                    const isSelected = state.activeOrder?.id === ord.id;
                    return `
                      <div data-order-id="${ord.id}" class="order-row py-3.5 px-3 rounded-xl transition cursor-pointer ${
                        isSelected ? "bg-teal-50/50 ring-1 ring-teal-200" : "hover:bg-slate-50"
                      }">
                        <div class="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div class="font-mono text-xs font-bold text-slate-800">${ord.orderCode}</div>
                            <div class="text-sm font-medium text-slate-900 mt-0.5">
                              ${ord.service?.name || ""} (${ord.quantity} ${ord.service?.unit || ""}) • ${ord.outlet?.name || ""}
                            </div>
                          </div>
                          <div class="flex items-center gap-3">
                            <span class="font-bold text-sm text-slate-900">${formatIDR(ord.totalAmount)}</span>
                            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full border ${statusBadgeClass(ord.status)}">${ord.status}</span>
                          </div>
                        </div>
                        ${renderStepTracker(ord.status)}
                      </div>
                    `;
                  })
                  .join("")}
              </div>`
        }
      </section>
    </div>
  `;

  document.querySelectorAll<HTMLButtonElement>(".outlet-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedOutletId = btn.dataset.outletId!;
      onRender();
    });
  });

  document.querySelectorAll<HTMLButtonElement>(".fulfillment-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.fulfillment = btn.dataset.fulfillment as "PICKUP_DELIVERY" | "SELF_DROPOFF";
      onRender();
    });
  });

  document.querySelectorAll<HTMLButtonElement>(".service-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedServiceId = btn.dataset.serviceId!;
      onRender();
    });
  });

  document.getElementById("inputQty")?.addEventListener("input", (e) => {
    state.quantity = parseFloat((e.target as HTMLInputElement).value);
    onRender();
  });

  document.getElementById("inputPromo")?.addEventListener("input", (e) => {
    state.promoCode = (e.target as HTMLInputElement).value;
    onRender();
  });

  document.getElementById("orderForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.token) return;
    try {
      const res = await api.createOrder(state.token, {
        outletId: state.selectedOutletId,
        serviceId: state.selectedServiceId,
        fulfillment: state.fulfillment,
        quantity: state.quantity,
        promoCode: state.promoCode.trim() || undefined,
      });
      state.activeOrder = res.data;
      state.idempotencyKey = `idem-${res.data.id}-${Date.now()}`;
      onToast("success", `Order ${res.data.orderCode} dibuat.`);
      await onRefresh();
    } catch (err) {
      onToast("error", (err as Error).message);
    }
  });

  document.getElementById("selectPayMethod")?.addEventListener("change", (e) => {
    state.paymentMethod = (e.target as HTMLSelectElement).value as Payment["method"];
    onRender();
  });

  document.getElementById("inputIdemKey")?.addEventListener("input", (e) => {
    state.idempotencyKey = (e.target as HTMLInputElement).value;
  });

  document.getElementById("btnCreatePay")?.addEventListener("click", async () => {
    if (!state.token || !state.activeOrder) return;
    try {
      const res = await api.createPayment(
        state.token,
        state.activeOrder.id,
        state.paymentMethod,
        state.idempotencyKey
      );
      onToast(
        "success",
        res.idempotentReplay ? "Idempotent replay: tagihan sama dikembalikan." : `Tagihan ${res.data.paymentCode} dibuat.`
      );
      await onRefresh();
    } catch (err) {
      onToast("error", (err as Error).message);
    }
  });

  document.querySelectorAll<HTMLButtonElement>(".btn-webhook").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!state.activeOrder?.payment) return;
      const outcome = btn.dataset.outcome as "PAID" | "FAILED" | "EXPIRED";
      try {
        const res = await api.simulateWebhook(state.activeOrder.payment.id, outcome);
        onToast("success", res.message);
        await onRefresh();
      } catch (err) {
        onToast("error", (err as Error).message);
      }
    });
  });

  document.querySelectorAll<HTMLDivElement>(".order-row").forEach((row) => {
    row.addEventListener("click", () => {
      const found = state.orders.find((o) => o.id === row.dataset.orderId) || null;
      state.activeOrder = found;
      if (found) state.idempotencyKey = `idem-${found.id}`;
      onRender();
    });
  });
}




