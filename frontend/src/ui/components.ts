import { formatIDR, type OrderStatus, type Payment } from "../api";

export function renderToast(toast: { type: "success" | "error"; text: string } | null) {
  if (!toast) return "";
  const isSuccess = toast.type === "success";
  return `
    <div class="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border transition ${
      isSuccess
        ? "bg-emerald-900 text-emerald-50 border-emerald-700"
        : "bg-rose-900 text-rose-50 border-rose-700"
    }">
      ${toast.text}
    </div>
  `;
}

const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "WAITING_PAYMENT", label: "Bayar" },
  { key: "CONFIRMED", label: "Dikonfirmasi" },
  { key: "PICKED_UP", label: "Diproses/Jemput" },
  { key: "WASHING", label: "Dicuci" },
  { key: "READY", label: "Siap" },
  { key: "COMPLETED", label: "Selesai" },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  WAITING_PAYMENT: 0,
  CONFIRMED: 1,
  PICKED_UP: 2,
  WASHING: 3,
  READY: 4,
  COMPLETED: 5,
  CANCELLED: -1,
};

export function renderStepTracker(status: OrderStatus) {
  if (status === "CANCELLED") {
    return `<div class="mt-3 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">Pesanan dibatalkan</div>`;
  }
  const activeIdx = STATUS_INDEX[status] ?? 0;
  return `
    <div class="mt-3">
      <div class="grid grid-cols-6 gap-1.5">
        ${ORDER_STEPS.map((st, idx) => {
          const done = idx <= activeIdx;
          return `<div class="h-1.5 rounded-full ${done ? "bg-teal-600" : "bg-slate-200"}"></div>`;
        }).join("")}
      </div>
      <div class="grid grid-cols-6 gap-1 mt-1.5 text-[10px]">
        ${ORDER_STEPS.map((st, idx) => {
          const done = idx <= activeIdx;
          return `<span class="truncate ${done ? "text-teal-800 font-semibold" : "text-slate-400"}">${st.label}</span>`;
        }).join("")}
      </div>
    </div>
  `;
}

function paymentStatusBadge(status: Payment["status"]) {
  switch (status) {
    case "PAID":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "FAILED":
    case "EXPIRED":
      return "bg-rose-100 text-rose-800 border-rose-200";
    default:
      return "bg-amber-100 text-amber-800 border-amber-200";
  }
}

export function renderPaymentBox(
  payment: Payment | null | undefined,
  orderTotal: number,
  selectedMethod: Payment["method"],
  idempotencyKey: string
) {
  if (!payment) {
    return `
      <div class="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
        <div class="text-xs font-semibold text-slate-700">Metode Pembayaran</div>
        <select id="selectPayMethod" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium text-slate-800">
          <option value="QRIS" ${selectedMethod === "QRIS" ? "selected" : ""}>QRIS (Scan Instan — Gopay / OVO / Dana / Banking)</option>
          <option value="EWALLET" ${selectedMethod === "EWALLET" ? "selected" : ""}>E-Wallet</option>
          <option value="VIRTUAL_ACCOUNT" ${selectedMethod === "VIRTUAL_ACCOUNT" ? "selected" : ""}>Virtual Account Bank</option>
        </select>

        <div>
          <label class="block text-[11px] font-medium text-slate-500 mb-1">Idempotency Key (Opsional / Anti-Double Charge)</label>
          <input id="inputIdemKey" type="text" value="${idempotencyKey}" class="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white text-slate-600" />
        </div>

        <button id="btnCreatePay" type="button" class="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition cursor-pointer">
          Buat Tagihan Pembayaran (${formatIDR(orderTotal)})
        </button>
      </div>
    `;
  }

  const isPending = payment.status === "PENDING";

  return `
    <div class="border border-teal-200 rounded-xl p-4 bg-teal-50/30 space-y-3.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold text-slate-800">${payment.method} • <span class="font-mono text-teal-800">${payment.paymentCode}</span></span>
        <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${paymentStatusBadge(payment.status)}">${payment.status}</span>
      </div>

      <div class="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-medium text-slate-500">Kode Pembayaran / VA</span>
          <button
            type="button"
            data-copy-code="${payment.paymentCode}"
            class="btn-copy-code text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
          >
            Salin Kode
          </button>
        </div>
        <div class="font-mono text-base font-bold text-slate-900 tracking-wide">${payment.paymentCode}</div>
        <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
          <span class="text-slate-500">Total Tagihan</span>
          <span class="font-bold text-slate-900">${formatIDR(orderTotal)}</span>
        </div>
      </div>

      ${
        isPending
          ? `
            <div class="flex items-center justify-between text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              <span>Menunggu konfirmasi pembayaran gateway</span>
              <span class="font-mono font-semibold">Batas 15:00</span>
            </div>
            <button
              id="btnCheckPaymentStatus"
              type="button"
              class="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition cursor-pointer"
            >
              Saya Sudah Bayar / Perbarui Status
            </button>
          `
          : payment.status === "PAID"
          ? `
            <div class="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
              Pembayaran terverifikasi. Pesanan diteruskan ke proses outlet FFLaundry.
            </div>
          `
          : `
            <div class="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2.5">
              Tagihan ${payment.status.toLowerCase()}. Silakan buat ulang pesanan jika ingin mencoba kembali.
            </div>
          `
      }

      <details class="pt-1 border-t border-slate-200/80">
        <summary class="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer select-none">
          Sandbox Webhook Simulator (Khusus Testing)
        </summary>
        <div class="mt-2.5 p-3 rounded-xl bg-slate-100/90 border border-slate-200 space-y-2">
          <p class="text-[11px] text-slate-500">
            Simulasikan callback dari payment gateway untuk menguji perubahan status secara instan:
          </p>
          <div class="grid grid-cols-3 gap-2">
            <button data-outcome="PAID" type="button" class="btn-webhook py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition cursor-pointer">
              PAID
            </button>
            <button data-outcome="FAILED" type="button" class="btn-webhook py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition cursor-pointer">
              FAILED
            </button>
            <button data-outcome="EXPIRED" type="button" class="btn-webhook py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition cursor-pointer">
              EXPIRED
            </button>
          </div>
        </div>
      </details>
    </div>
  `;
}