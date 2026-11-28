import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "rahasia-super-aman-laundry-qa-2026";

// Register Customer baru
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "Nama, email, dan password wajib diisi." });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "Email sudah terdaftar." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        password: hashedPassword,
        role: "CUSTOMER",
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });

    return res.status(201).json({ message: "Registrasi berhasil.", data: user });
  } catch (err) {
    return res.status(500).json({ message: "Terjadi kesalahan server.", error: String(err) });
  }
});

// Login (Customer & Superadmin)
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email dan password wajib diisi." });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });
    if (!user) {
      return res.status(401).json({ message: "Email atau password salah." });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ message: "Email atau password salah." });
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.json({
      message: "Login berhasil.",
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    return res.status(500).json({ message: "Terjadi kesalahan server.", error: String(err) });
  }
});

// Seed data awal untuk testing & demo (Superadmin + Outlet + Layanan)
router.post("/seed", async (_req, res) => {
  try {
    const adminEmail = "superadmin@ffl laundry.local".replace(" ", "");
    const adminPass = await bcrypt.hash("Admin123!", 10);

    const superadmin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        name: "Super Admin FFLaundry",
        email: adminEmail,
        password: adminPass,
        role: "SUPERADMIN",
      },
      select: { id: true, name: true, email: true, role: true },
    });

    const outletCount = await prisma.outlet.count();
    if (outletCount === 0) {
      await prisma.outlet.createMany({
        data: [
          { name: "FFLaundry KopKen Point - Sudirman", address: "Jl. Jend. Sudirman No. 12", isOpen: true },
          { name: "FFLaundry KopKen Point - Kemang", address: "Jl. Kemang Raya No. 45", isOpen: true },
        ],
      });
    }

    const serviceCount = await prisma.laundryService.count();
    if (serviceCount === 0) {
      await prisma.laundryService.createMany({
        data: [
          { name: "Cuci Komplit Reguler (2 Hari)", pricePerUnit: 8000, unit: "KG" },
          { name: "Cuci Komplit Express 6 Jam", pricePerUnit: 15000, unit: "KG" },
          { name: "Cuci Kering Lipat", pricePerUnit: 6000, unit: "KG" },
          { name: "Dry Clean Jas / Blazer", pricePerUnit: 25000, unit: "PCS" },
        ],
      });
    }

    return res.json({
      message: "Seed data berhasil disiapkan.",
      superadminCredentials: { email: adminEmail, password: "Admin123!" },
      superadmin,
    });
  } catch (err) {
    return res.status(500).json({ message: "Gagal seed data.", error: String(err) });
  }
});

export default router;