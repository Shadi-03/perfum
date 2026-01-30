// routes/admin.js
import { Router } from "express";
import { all } from "../db.js";

const router = Router();

// Admin-skydd
const requireAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).render("unauthorized", { message: "Admins only." });
  }
  next();
};

// Dashboard (statistik)
router.get("/", requireAdmin, async (_req, res) => {
  const [{ pcount }] = await all(`SELECT COUNT(*) AS pcount FROM products`);
  const [{ bcount }] = await all(`SELECT COUNT(*) AS bcount FROM brands`);
  const [{ ccount }] = await all(`SELECT COUNT(*) AS ccount FROM categories`);
  const [{ ucount }] = await all(`SELECT COUNT(*) AS ucount FROM users`);

  res.render("admin/dashboard", {
    title: "Admin",
    stats: { products: pcount, brands: bcount, categories: ccount, users: ucount }
  });
});

/**
 * INNER JOIN-rapport över 4 tabeller:
 * products → brands → product_categories → categories
 * Visar en rad per (produkt, kategori).
 */
router.get("/report/products-full", requireAdmin, async (_req, res) => {
  const rows = await all(`
    SELECT 
      p.id        AS product_id,
      p.name      AS product_name,
      b.name      AS brand_name,
      c.name      AS category_name
    FROM products p
    INNER JOIN brands b 
      ON p.brand_id = b.id
    INNER JOIN product_categories pc 
      ON pc.product_id = p.id
    INNER JOIN categories c 
      ON c.id = pc.category_id
    ORDER BY p.id DESC, c.name ASC
  `);

  res.render("admin/join-report", {
    title: "INNER JOIN Report",
    rows
  });
});

export default router;