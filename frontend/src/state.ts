import { api, type Order, type Outlet, type Payment, type Service, type User } from "./api";

export const ADMIN_STATUS_FLOW = [
  "WAITING_PAYMENT",
  "CONFIRMED",
  "PICKED_UP",
  "WASHING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

export const ORDER_STEPS = [
  { key: "WAITING_PAYMENT", label: "Bayar" },
  { key: "CONFIRMED", label: "Dikonfirmasi" },
  { key: "PICKED_UP", label: "Diproses/Jemput" },
  { key: "WASHING", label: "Dicuci" },
  { key: "READY", label: "Siap" },
  { key: "COMPLETED", label: "Selesai" },
];

export interface AppState {
  token: string | null;
  user: User | null;
  authMode: "login" | "register";
  authNotice: string | null;
  authError: string | null;
  outlets: Outlet[];
  services: Service[];
  selectedOutletId: string;
  selectedServiceId: string;
  fulfillment: "PICKUP_DELIVERY" | "SELF_DROPOFF";
  quantity: number;
  promoCode: string;
  orders: Order[];
  activeOrder: Order | null;
  paymentMethod: Payment["method"];
  idempotencyKey: string;
  toast: { type: "success" | "error"; text: string } | null;
  loading: boolean;
}

function parseSavedUser(): User | null {
  try {
    const raw = localStorage.getItem("ffl_user");
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function resetWorkspaceState() {
  state.outlets = [];
  state.services = [];
  state.selectedOutletId = "";
  state.selectedServiceId = "";
  state.orders = [];
  state.activeOrder = null;
  state.idempotencyKey = "";
}

export const state: AppState = {
  token: localStorage.getItem("ffl_token"),
  user: parseSavedUser(),
  authMode: "login",
  authNotice: null,
  authError: null,
  outlets: [],
  services: [],
  selectedOutletId: "",
  selectedServiceId: "",
  fulfillment: "PICKUP_DELIVERY",
  quantity: 3,
  promoCode: "",
  orders: [],
  activeOrder: null,
  paymentMethod: "QRIS",
  idempotencyKey: "",
  toast: null,
  loading: false,
};

export function statusBadgeClass(status: string) {
  switch (status) {
    case "PAID":
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800 border-emerald-200";
    case "CONFIRMED":
    case "PICKED_UP":
    case "WASHING":
    case "READY":
      return "bg-sky-100 text-sky-800 border-sky-200";
    case "WAITING_PAYMENT":
    case "PENDING":
      return "bg-amber-100 text-amber-800 border-amber-200";
    default:
      return "bg-rose-100 text-rose-800 border-rose-200";
  }
}

export function getPreviewPrice() {
  const srv = state.services.find((s) => s.id === state.selectedServiceId);
  if (!srv) {
    return { subtotal: 0, deliveryFee: 0, discount: 0, total: 0, unit: "KG", serviceName: "" };
  }
  const qty = Number.isFinite(state.quantity) && state.quantity > 0 ? state.quantity : 0;
  const subtotal = Math.round(srv.pricePerUnit * qty);
  const deliveryFee = state.fulfillment === "PICKUP_DELIVERY" ? 10000 : 0;
  const code = state.promoCode.trim().toUpperCase();
  let discount = 0;
  if (code === "FFHEMAT10" && subtotal >= 20000) {
    discount = Math.min(Math.round(subtotal * 0.1), 15000);
  } else if (code === "HEMAT15K" && subtotal >= 50000) {
    discount = 15000;
  }
  return {
    subtotal,
    deliveryFee,
    discount,
    total: Math.max(subtotal + deliveryFee - discount, 0),
    unit: srv.unit,
    serviceName: srv.name,
  };
}

export async function loadWorkspace(onError: (msg: string) => void, onUpdate: () => void) {
  if (!state.token || !state.user) return;
  state.loading = true;
  onUpdate();
  try {
    if (state.user.role === "SUPERADMIN") {
      const res = await api.adminGetOrders(state.token);
      state.orders = res.data;
    } else {
      const [catRes, ordRes] = await Promise.all([
        api.getCatalog(state.token),
        api.getMyOrders(state.token),
      ]);
      state.outlets = catRes.outlets;
      state.services = catRes.services;
      if (!state.selectedOutletId && catRes.outlets[0]) {
        state.selectedOutletId = catRes.outlets[0].id;
      }
      if (!state.selectedServiceId && catRes.services[0]) {
        state.selectedServiceId = catRes.services[0].id;
      }
      state.orders = ordRes.data;
      if (state.activeOrder) {
        state.activeOrder = ordRes.data.find((o) => o.id === state.activeOrder?.id) || null;
      }
    }
  } catch (err) {
    onError((err as Error).message);
  } finally {
    state.loading = false;
    onUpdate();
  }
}

