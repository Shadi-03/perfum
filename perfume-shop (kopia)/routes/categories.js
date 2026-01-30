// Importerar Express Router för att skapa en separat modul för kategorirutter
import { Router } from "express";
// Importerar databasfunktioner:
//  - all()  → hämta flera rader
//  - get()  → hämta en specifik rad
//  - run()  → köra en SQL-sats (INSERT, UPDATE, DELETE)
import { all, get, run } from "../db.js";

// Skapar en ny routerinstans för alla /categories-vägar
const router = Router();

/* ============================================================
   requireAdmin – middleware för att skydda admin-sidor
   ------------------------------------------------------------
   Kollar om användaren är inloggad och har rollen "admin".
   Om inte → renderar en 403-sida ("Admins only").
   ============================================================ */
const requireAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "admin")
    return res.status(403).render("unauthorized", { message: "Admins only." });
  next(); // tillåt vidare om användaren är admin
};

/* ============================================================
   LIST – Visa alla kategorier
   ------------------------------------------------------------
   GET /categories
   Hämtar alla kategorier från databasen och sorterar efter namn.
   Renderar vyn "categories/list" med resultatet.
   ============================================================ */
router.get("/", requireAdmin, async (_req, res) => {
  const items = await all(`SELECT * FROM categories ORDER BY name`);
  res.render("categories/list", { title: "Categories", items });
});

/* ============================================================
   CREATE (GET) – Visa formulär för ny kategori
   ------------------------------------------------------------
   GET /categories/create
   Renderar en vy där admin kan skriva in ett nytt kategorinamn.
   ============================================================ */
router.get("/create", requireAdmin, (_req, res) =>
  res.render("categories/create", { title: "Create Category" })
);

/* ============================================================
   CREATE (POST) – Lägg till ny kategori i databasen
   ------------------------------------------------------------
   POST /categories/create
   Tar emot formulärdata och skapar ny kategori i tabellen "categories".
   Om lyckat → visar meddelande "Category created".
   Om fel → visar felmeddelande via flash.
   ============================================================ */
router.post("/create", requireAdmin, async (req, res) => {
  try {
    await run(`INSERT INTO categories(name) VALUES(?)`, [req.body.name]);
    req.session.flash = { type: "success", msg: "Category created." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error: " + e.message };
  }
  res.redirect("/categories"); // tillbaka till listan
});

/* ============================================================
   EDIT (GET) – Visa formulär för att redigera kategori
   ------------------------------------------------------------
   GET /categories/edit/:id
   Hämtar en kategori baserat på id och visar dess namn i ett formulär.
   Om ingen kategori hittas → visar "Category not found".
   ============================================================ */
router.get("/edit/:id", requireAdmin, async (req, res) => {
  const item = await get(`SELECT * FROM categories WHERE id=?`, [req.params.id]);
  if (!item) return res.status(404).render("unauthorized", { message: "Category not found" });
  res.render("categories/edit", { title: "Edit Category", item });
});

/* ============================================================
   EDIT (POST) – Uppdatera kategori i databasen
   ------------------------------------------------------------
   POST /categories/edit/:id
   Uppdaterar namnet på vald kategori baserat på id.
   Om lyckat → flash "Category updated".
   Om fel → flash med felmeddelande.
   ============================================================ */
router.post("/edit/:id", requireAdmin, async (req, res) => {
  try {
    await run(`UPDATE categories SET name=? WHERE id=?`, [req.body.name, req.params.id]);
    req.session.flash = { type: "success", msg: "Category updated." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error: " + e.message };
  }
  res.redirect("/categories");
});

/* ============================================================
   DELETE – Ta bort kategori
   ------------------------------------------------------------
   POST /categories/delete/:id
   Försöker radera kategorin från databasen.
   Om den används av någon produkt → visas ett felmeddelande
   (pga foreign key-restriktion).
   ============================================================ */
router.post("/delete/:id", requireAdmin, async (req, res) => {
  try {
    await run(`DELETE FROM categories WHERE id=?`, [req.params.id]);
    req.session.flash = { type: "success", msg: "Category deleted." };
  } catch (e) {
    req.session.flash = {
      type: "error",
      msg: "Delete failed. Ensure no products use this category (foreign key)."
    };
  }
  res.redirect("/categories");
});

// Exporterar routern så att app.js kan använda den (mountas som /categories)
export default router;