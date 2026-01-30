// Importerar nödvändiga moduler
import { Router } from "express";        // För att skapa rutter i Express
import { all, get, run } from "../db.js"; // Databashjälpare (SELECT, INSERT, UPDATE, DELETE)
import multer from "multer";              // Hanterar filuppladdningar (bilder)
import fs from "fs";                      // Filhantering (radera/lagra bilder)
import path from "path";                  // Sökvägshantering

// Skapar ny routerinstans för alla /products-rutter
const router = Router();

/* ============================================================
    Konfiguration av Multer (för bilduppladdningar)
   ------------------------------------------------------------
   - Lagrar filer i /public/uploads
   - Säkerställer unika filnamn
   - Begränsar filstorlek till 5 MB
   - Tillåter endast bildformat (image/*)
   ============================================================ */
const uploadsDir = path.join(process.cwd(), "public", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true }); // Skapar mappen om den inte finns

const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (_req, file, cb) => {
    // Ersätter mellanslag och lägger till tidsstämpel
    const safeName = Date.now() + "-" + file.originalname.replace(/\s+/g, "_");
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Max 5MB per fil
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/"))
      return cb(new Error("Only image files allowed"));
    cb(null, true);
  }
});

/* ============================================================
    requireAdmin – middleware
   ------------------------------------------------------------
   Säkerställer att endast användare med rollen "admin"
   får åtkomst till produktens admin-rutter (skapa, redigera, radera).
   ============================================================ */
const requireAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).render("unauthorized", { message: "Admins only." });
  }
  next();
};

/* ============================================================
    replaceProductCategories
   ------------------------------------------------------------
   Hanterar många-till-många-relationen mellan produkter och kategorier.
   1. Rensar tidigare kopplingar
   2. Lägger till de nya kategori-ID:n som valts i formuläret
   ============================================================ */
async function replaceProductCategories(productId, categoryIds) {
  const ids = Array.isArray(categoryIds)
    ? categoryIds
    : categoryIds
    ? [categoryIds]
    : [];
  await run(`DELETE FROM product_categories WHERE product_id=?`, [productId]);
  for (const cid of ids) {
    if (!cid) continue;
    await run(
      `INSERT OR IGNORE INTO product_categories(product_id, category_id) VALUES(?,?)`,
      [productId, cid]
    );
  }
}

/* ============================================================
    deleteLocalImage
   ------------------------------------------------------------
   Tar bort en bildfil från servern (om den finns i /uploads).
   Används när man uppdaterar eller raderar produkter.
   ============================================================ */
function deleteLocalImage(imagePath) {
  if (!imagePath || !imagePath.startsWith("/uploads/")) return;
  const abs = path.join(process.cwd(), "public", imagePath);
  if (fs.existsSync(abs)) fs.unlinkSync(abs);
}

/* ============================================================
    LIST – Visa alla produkter (med paginering)
   ------------------------------------------------------------
   GET /products
   - Hämtar produkter med deras brand och kategorier via JOIN
   - Visar 3 produkter per sida
   - Skickar resultatet till Handlebars-vyn "products/list"
   ============================================================ */
router.get("/", async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || "1", 10));
  const pageSize = 3;
  const offset = (page - 1) * pageSize;

  const products = await all(
    `
    SELECT
      p.id, p.name, p.price, p.image,
      b.name AS brand,
      REPLACE(GROUP_CONCAT(DISTINCT c.name), ',', ', ') AS categories
    FROM products p
    INNER JOIN brands b ON p.brand_id = b.id
    LEFT JOIN product_categories pc ON pc.product_id = p.id
    LEFT JOIN categories c ON c.id = pc.category_id
    GROUP BY p.id
    ORDER BY p.id DESC
    LIMIT ? OFFSET ?
    `,
    [pageSize, offset]
  );

  const [{ count }] = await all(`SELECT COUNT(*) AS count FROM products`);
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  res.render("products/list", { title: "Perfumes", products, page, totalPages, count });
});

/* ============================================================
    CREATE (form) – Visa formulär för att skapa ny produkt
   ------------------------------------------------------------
   GET /products/create/new
   Hämtar alla brands & kategorier och renderar formuläret.
   ============================================================ */
router.get("/create/new", requireAdmin, async (_req, res) => {
  const brands = await all(`SELECT * FROM brands ORDER BY name`);
  const categories = await all(`SELECT * FROM categories ORDER BY name`);
  res.render("products/create", { title: "Create Product", brands, categories });
});

/* ============================================================
    CREATE (submit) – Lägg till ny produkt i databasen
   ------------------------------------------------------------
   POST /products/create/new
   - Tar emot formulärdata + eventuellt uppladdad bild
   - Sparar bilden lokalt i /uploads
   - Lägger till produkt och kopplar till valda kategorier
   ============================================================ */
router.post("/create/new", requireAdmin, upload.single("image"), async (req, res) => {
  const { name, brand_id, price, stock, description } = req.body;
  const imagePath = req.file ? `/uploads/${req.file.filename}` : "/img/placeholder.png";

  try {
    await run(
      `INSERT INTO products(name, brand_id, price, stock, description, image)
       VALUES(?,?,?,?,?,?)`,
      [name, brand_id, price, stock || 0, description || "", imagePath]
    );

    const { id: newId } = await get(`SELECT last_insert_rowid() AS id`);
    await replaceProductCategories(newId, req.body.category_ids);

    req.session.flash = { type: "success", msg: "Product created successfully." };
  } catch (err) {
    if (req.file) deleteLocalImage(`/uploads/${req.file.filename}`);
    req.session.flash = { type: "error", msg: "Error creating product: " + err.message };
  }
  res.redirect("/products");
});

/* ============================================================
    EDIT (form) – Visa formulär för att redigera produkt
   ------------------------------------------------------------
   GET /products/edit/:id
   Hämtar produktinfo, brands och kategorier + markerar de valda.
   ============================================================ */
router.get("/edit/:id", requireAdmin, async (req, res) => {
  const product = await get(`SELECT * FROM products WHERE id=?`, [req.params.id]);
  if (!product) return res.status(404).render("unauthorized", { message: "Product not found" });

  const brands = await all(`SELECT * FROM brands ORDER BY name`);
  const categories = await all(`SELECT * FROM categories ORDER BY name`);

  // Hämtar de kategorier produkten redan tillhör
  const selected = await all(`SELECT category_id FROM product_categories WHERE product_id=?`, [
    req.params.id
  ]);
  const productCategoryIds = selected.map((r) => String(r.category_id));

  res.render("products/edit", {
    title: "Edit Product",
    product,
    brands,
    categories,
    productCategoryIds
  });
});

/* ============================================================
    EDIT (submit) – Uppdatera produkt
   ------------------------------------------------------------
   POST /products/edit/:id
   - Uppdaterar produktens info i databasen
   - Hanterar ny bild (tar bort gammal om den ersätts)
   ============================================================ */
router.post("/edit/:id", requireAdmin, upload.single("image"), async (req, res) => {
  const { name, brand_id, price, stock, description } = req.body;
  const old = await get(`SELECT image FROM products WHERE id=?`, [req.params.id]);

  if (!old) {
    if (req.file) deleteLocalImage(`/uploads/${req.file.filename}`);
    return res.status(404).render("unauthorized", { message: "Product not found" });
  }

  const imagePath = req.file ? `/uploads/${req.file.filename}` : old.image;

  try {
    await run(
      `UPDATE products
       SET name=?, brand_id=?, price=?, stock=?, description=?, image=?
       WHERE id=?`,
      [name, brand_id, price, stock || 0, description || "", imagePath, req.params.id]
    );

    await replaceProductCategories(req.params.id, req.body.category_ids);

    // Radera gammal bild om ny laddats upp
    if (req.file && old.image && old.image.startsWith("/uploads/")) deleteLocalImage(old.image);

    req.session.flash = { type: "success", msg: "Product updated successfully." };
  } catch (err) {
    if (req.file) deleteLocalImage(`/uploads/${req.file.filename}`);
    req.session.flash = { type: "error", msg: "Error updating product: " + err.message };
  }
  res.redirect("/products/" + req.params.id);
});

/* ============================================================
    DELETE – Radera produkt
   ------------------------------------------------------------
   POST /products/delete/:id
   Tar bort produkten och eventuell lokal bild.
   ============================================================ */
router.post("/delete/:id", requireAdmin, async (req, res) => {
  try {
    const product = await get(`SELECT image FROM products WHERE id=?`, [req.params.id]);
    await run(`DELETE FROM product_categories WHERE product_id=?`, [req.params.id]);
    await run(`DELETE FROM products WHERE id=?`, [req.params.id]);

    if (product && product.image && product.image.startsWith("/uploads/"))
      deleteLocalImage(product.image);

    req.session.flash = { type: "success", msg: "Product deleted successfully." };
  } catch (err) {
    req.session.flash = { type: "error", msg: "Error deleting product: " + err.message };
  }
  res.redirect("/products");
});

/* ============================================================
    DETAIL – Visa en specifik produkt
   ------------------------------------------------------------
   GET /products/:id
   Hämtar produktinfo + tillhörande brand och kategorier.
   Renderar detaljsidan "products/detail".
   ============================================================ */
router.get("/:id", async (req, res) => {
  const product = await get(
    `
    SELECT
      p.*, b.name AS brand,
      REPLACE(GROUP_CONCAT(DISTINCT c.name), ',', ', ') AS categories
    FROM products p
    INNER JOIN brands b ON p.brand_id = b.id
    LEFT JOIN product_categories pc ON pc.product_id = p.id
    LEFT JOIN categories c ON c.id = pc.category_id
    WHERE p.id = ?
    GROUP BY p.id
    `,
    [req.params.id]
  );

  if (!product)
    return res.status(404).render("unauthorized", { message: "Product not found" });

  res.render("products/detail", { title: product.name, product });
});

// Exporterar routern så den kan användas i app.js
export default router;