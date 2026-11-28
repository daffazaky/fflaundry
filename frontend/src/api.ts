const API_BASE = "/api";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "SUPERADMIN";
}

export interface Outlet {
  id: string;
  name: string;
  address: string;
  isOpen: boolean;
}

export interface Service {
  id: string;
  name: string;
  pricePerUnit: number;
  unit: "KG" | "PCS";
}

export interface Payment {
  id: string;
  orderId: string;
  method: "QRIS" | "VA_BCA" | "VA_MANDIRI" | "EWALLET";
  paymentCode: string;
  amount: number;
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED";
  expiresAt: string;
  paidAt: string | null;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  outletId: string;
  serviceId: string;
  fulfillment: "PICKUP_DELIVERY" | "SELF_DROPOFF";
  quantity: number;
  promoCode: string | null;
  discountAmount: number;
  totalAmount: number;
  status: string;
  createdAt: string;
  outlet?: Outlet;
  service?: Service;
  payment?: Payment | null;
  user?: { id: string; name: string; email: string };
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const rawText = await res.text();
  let data: unknown = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`Respons server bukan JSON valid (${res.status}): ${rawText.slice(0, 120)}`);
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof data === "object" && data !== null && "message" in data
        ? String((data as { message?: unknown }).message)
        : `Request gagal (${res.status})`;
    throw new Error(errMsg);
  }

  return (data ?? ({} as T)) as T;
}

export const api = {
  seed: () =>
    request<{ message: string; superadminCredentials: { email: string; password: string } }>("/auth/seed", {
      method: "POST",
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string) =>
    request<{ data: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),

  getCatalog: (token: string) =>
    request<{ outlets: Outlet[]; services: Service[] }>("/orders/catalog", {}, token),

  getMyOrders: (token: string) => request<{ data: Order[] }>("/orders/my", {}, token),

  createOrder: (
    token: string,
    payload: {
      outletId: string;
      serviceId: string;
      fulfillment: "PICKUP_DELIVERY" | "SELF_DROPOFF";
      quantity: number;
      promoCode?: string;
    }
  ) =>
    request<{
      message: string;
      pricingBreakdown: { subtotal: number; deliveryFee: number; discountAmount: number; totalAmount: number };
      data: Order;
    }>("/orders", { method: "POST", body: JSON.stringify(payload) }, token),

  createPayment: (token: string, orderId: string, method: Payment["method"], idempotencyKey?: string) =>
    request<{ message: string; idempotentReplay?: boolean; data: Payment }>(
      "/payments/create",
      {
        method: "POST",
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        body: JSON.stringify({ orderId, method }),
      },
      token
    ),

  simulateWebhook: (paymentId: string, outcome: "PAID" | "FAILED" | "EXPIRED") =>
    request<{ message: string; webhookEvent: string; payment: Payment; order: Order }>("/payments/webhook/simulate", {
      method: "POST",
      body: JSON.stringify({ paymentId, outcome }),
    }),

  adminGetOrders: (token: string) => request<{ data: Order[] }>("/admin/orders", {}, token),

  adminUpdateOrderStatus: (token: string, orderId: string, status: string) =>
    request<{ message: string; data: Order }>(
      `/admin/orders/${orderId}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) },
      token
    ),
};

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
