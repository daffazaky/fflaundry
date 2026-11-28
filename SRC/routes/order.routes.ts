import { Router } from "express";
import { prisma } from "../prisma";
import { AuthRequest, requireAuth } from "../middlewares/auth";

const router = Router();

// Lihat daftar outlet & layanan laundry (bisa diakses setelah login)
router.get("/catalog", requireAuth, async (_req, res) => {
  try {
    const [outlets, services] = await Promise.all([
      prisma.outlet.findMany({ where: { isOpen: true } }),
      prisma.laundryService.findMany(),
    ]);

    return res.json({ outlets, services });
  } catch (err) {
    return res.status(500).json({ message: "Gagal memuat katalog.", error: String(err) });
  }
});

// Buat pesanan FFLaundry (pilih outlet, layanan, mode pickup/dropoff, quantity, & promo opsional)
router.post("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { outletId, serviceId, fulfillment, quantity, promoCode } = req.body;
    const qty = Number(quantity);

    if (!outletId || !serviceId || !fulfillment || Number.isNaN(qty) || qty <= 0) {
      return res.status(400).json({
        message: "outletId, serviceId, fulfillment (PICKUP_DELIVERY / SELF_DROPOFF), dan quantity (> 0) wajib diisi.",
      });
    }

    if (!["PICKUP_DELIVERY", "SELF_DROPOFF"].includes(fulfillment)) {
      return res.status(400).json({
        message: "fulfillment harus bernilai PICKUP_DELIVERY atau SELF_DROPOFF.",
      });
    }

    const [outlet, service] = await Promise.all([
      prisma.outlet.findUnique({ where: { id: outletId } }),
      prisma.laundryService.findUnique({ where: { id: serviceId } }),
    ]);

    if (!outlet || !outlet.isOpen) {
      return res.status(404).json({ message: "Outlet tidak ditemukan atau sedang tutup." });
    }
    if (!service) {
      return res.status(404).json({ message: "Layanan laundry tidak ditemukan." });
    }

    const subtotal = Math.round(service.pricePerUnit * qty);
    const deliveryFee = fulfillment === "PICKUP_DELIVERY" ? 10000 : 0;

    // Hitung diskon promo sederhana (bagus buat skenario QA boundary & minimum order)
    let discountAmount = 0;
    const normalizedPromo = promoCode ? String(promoCode).trim().toUpperCase() : null;

    if (normalizedPromo === "KENANGAN10") {
      if (subtotal < 20000) {
        return res.status(400).json({ message: "Promo KENANGAN10 minimal transaksi Rp 20.000." });
      }
      discountAmount = Math.min(Math.round(subtotal * 0.1), 15000);
    } else if (normalizedPromo === "HEMAT15K") {
      if (subtotal < 50000) {
        return res.status(400).json({ message: "Promo HEMAT15K minimal transaksi Rp 50.000." });
      }
      discountAmount = 15000;
    } else if (normalizedPromo) {
      return res.status(400).json({ message: "Kode promo tidak valid." });
    }

    const totalAmount = Math.max(subtotal + deliveryFee - discountAmount, 0);
    const orderCode = `LND-${Date.now()}`;

    const order = await prisma.order.create({
      data: {
        orderCode,
        userId: req.user!.userId,
        outletId,
        serviceId,
        fulfillment,
        quantity: qty,
        promoCode: normalizedPromo,
        discountAmount,
        totalAmount,
        status: "WAITING_PAYMENT",
      },
      include: {
        outlet: true,
        service: true,
      },
    });

    return res.status(201).json({
      message: "Pesanan berhasil dibuat. Silakan lanjutkan pembayaran.",
      pricingBreakdown: { subtotal, deliveryFee, discountAmount, totalAmount },
      data: order,
    });
  } catch (err) {
    return res.status(500).json({ message: "Gagal membuat pesanan.", error: String(err) });
  }
});

// Lihat daftar pesanan milik customer yang sedang login
router.get("/my", requireAuth, async (req: AuthRequest, res) => {
  try {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.userId },
      include: { outlet: true, service: true, payment: true },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ data: orders });
  } catch (err) {
    return res.status(500).json({ message: "Gagal mengambil riwayat pesanan.", error: String(err) });
  }
});

export default router;
