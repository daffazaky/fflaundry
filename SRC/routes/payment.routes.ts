import { Router } from "express";
import { prisma } from "../prisma";
import { AuthRequest, requireAuth } from "../middlewares/auth";

const router = Router();

function generatePaymentCode(method: string): string {
  const randomPart = Math.floor(100000000 + Math.random() * 900000000);
  if (method === "VA_BCA") return `8801${randomPart}`;
  if (method === "VA_MANDIRI") return `8902${randomPart}`;
  if (method === "QRIS") return `QRIS-${randomPart}`;
  return `EW-${randomPart}`;
}

// Buat transaksi payment gateway untuk sebuah order (mendukung Idempotency-Key)
router.post("/create", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { orderId, method } = req.body;
    const idempotencyKey = req.header("Idempotency-Key") || null;

    if (!orderId || !method) {
      return res.status(400).json({ message: "orderId dan method wajib diisi." });
    }

    if (!["QRIS", "VA_BCA", "VA_MANDIRI", "EWALLET"].includes(method)) {
      return res.status(400).json({ message: "Metode pembayaran tidak didukung." });
    }

    // Cek jika Idempotency-Key sudah pernah dipakai
    if (idempotencyKey) {
      const existingByKey = await prisma.payment.findUnique({
        where: { idempotencyKey },
      });
      if (existingByKey) {
        return res.status(200).json({
          message: "Mengembalikan pembayaran yang sudah diproses (idempotent).",
          idempotentReplay: true,
          data: existingByKey,
        });
      }
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });

    if (!order) {
      return res.status(404).json({ message: "Order tidak ditemukan." });
    }
    if (order.userId !== req.user!.userId && req.user!.role !== "SUPERADMIN") {
      return res.status(403).json({ message: "Tidak berhak mengakses order ini." });
    }
    if (order.payment) {
      return res.status(409).json({
        message: "Order ini sudah memiliki tagihan pembayaran.",
        data: order.payment,
      });
    }

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // berlaku 15 menit
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        method,
        paymentCode: generatePaymentCode(method),
        amount: order.totalAmount,
        status: "PENDING",
        idempotencyKey,
        expiresAt,
      },
    });

    return res.status(201).json({
      message: "Tagihan Payment Gateway berhasil dibuat.",
      data: payment,
    });
  } catch (err) {
    return res.status(500).json({ message: "Gagal membuat pembayaran.", error: String(err) });
  }
});

// Simulasi Webhook / Callback dari Payment Gateway (PAID | FAILED | EXPIRED)
router.post("/webhook/simulate", async (req, res) => {
  try {
    const { paymentId, outcome } = req.body;

    if (!paymentId || !["PAID", "FAILED", "EXPIRED"].includes(outcome)) {
      return res.status(400).json({
        message: "paymentId dan outcome (PAID | FAILED | EXPIRED) wajib diisi.",
      });
    }

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true },
    });

    if (!payment) {
      return res.status(404).json({ message: "Payment tidak ditemukan." });
    }

    // Cegah perubahan status ilegal jika sudah PAID atau EXPIRED
    if (payment.status === "PAID") {
      return res.status(409).json({
        message: "Pembayaran sudah berstatus PAID dan tidak bisa diubah lagi.",
        data: payment,
      });
    }

    const now = new Date();
    const isExpired = now > payment.expiresAt && outcome === "PAID";
    const finalOutcome = isExpired ? "EXPIRED" : outcome;

    const updatedPayment = await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: finalOutcome,
        paidAt: finalOutcome === "PAID" ? now : null,
      },
    });

    let nextOrderStatus = payment.order.status;
    if (finalOutcome === "PAID") {
      nextOrderStatus = "CONFIRMED";
    } else if (finalOutcome === "FAILED" || finalOutcome === "EXPIRED") {
      nextOrderStatus = "CANCELLED";
    }

    const updatedOrder = await prisma.order.update({
      where: { id: payment.orderId },
      data: { status: nextOrderStatus },
    });

    return res.json({
      message: isExpired
        ? "Tagihan sudah melewati batas waktu (EXPIRED), pembayaran ditolak."
        : `Webhook ${finalOutcome} berhasil diproses.`,
      webhookEvent: `payment.${finalOutcome.toLowerCase()}`,
      payment: updatedPayment,
      order: updatedOrder,
    });
  } catch (err) {
    return res.status(500).json({ message: "Gagal memproses webhook.", error: String(err) });
  }
});

export default router;