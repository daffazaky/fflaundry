import { Router } from "express";
import { prisma } from "../prisma";
import { requireAuth, requireSuperAdmin } from "../middlewares/auth";

const router = Router();

const ALLOWED_ORDER_STATUSES = [
  "WAITING_PAYMENT",
  "CONFIRMED",
  "PICKED_UP",
  "WASHING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

// SUPERADMIN: Lihat seluruh order di semua outlet
router.get("/orders", requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const orders = await prisma.order.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        outlet: true,
        service: true,
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ data: orders });
  } catch (err) {
    return res.status(500).json({ message: "Gagal memuat daftar order admin.", error: String(err) });
  }
});

// SUPERADMIN: Update status proses laundry
router.patch("/orders/:id/status", requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!ALLOWED_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Status tidak valid. Pilihan: ${ALLOWED_ORDER_STATUSES.join(", ")}`,
      });
    }

    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) {
      return res.status(404).json({ message: "Order tidak ditemukan." });
    }

    // Aturan bisnis: order belum dibayar tidak bisa langsung masuk proses cuci/selesai
    if (
      order.status === "WAITING_PAYMENT" &&
      ["PICKED_UP", "WASHING", "READY", "COMPLETED"].includes(status)
    ) {
      return res.status(400).json({
        message: "Order belum dibayar (WAITING_PAYMENT) tidak bisa diproses ke tahap laundry.",
      });
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status },
    });

    return res.json({ message: "Status order berhasil diperbarui.", data: updated });
  } catch (err) {
    return res.status(500).json({ message: "Gagal memperbarui status order.", error: String(err) });
  }
});

export default router;