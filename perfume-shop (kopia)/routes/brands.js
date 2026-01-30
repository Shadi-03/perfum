// Importerar Express Router för att kunna skapa separata rutter
import { Router } from "express";
// Importerar databasfunktioner:
//  - all()  → hämtar flera rader
//  - get()  → hämtar en specifik rad
//  - run()  → kör SQL (INSERT, UPDATE, DELETE)
import { all, get, run } from "../db.js";

// Skapar en ny routerinstans för /brands
const router = Router();

/* ============================================================
   requireAdmin – middleware för åtkomstkontroll
   ------------------------------------------------------------
   Kontrollerar att användaren är inloggad och har rollen "admin".
   Om inte, renderas en 403-sida med meddelandet "Admins only".
   Används för att skydda alla /brands-rutter.
   ============================================================ */
const requireAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).render("unauthorized", { message: "Admins only." });
  }
  next(); // Fortsätt om användaren är admin
};

/* ============================================================
   LIST – Visa alla brands
   ------------------------------------------------------------
   GET /brands
   Hämtar alla varumärken från databasen och sorterar dem alfabetiskt.
   Renderar vyn "brands/list" och skickar med listan av varumärken.
   ============================================================ */
router.get("/", requireAdmin, async (_req, res) => {
  const items = await all(`SELECT * FROM brands ORDER BY name`);
  res.render("brands/list", { title: "Brands", items });
});

/* ============================================================
   CREATE – Visa formulär för att skapa nytt brand
   ------------------------------------------------------------
   GET /brands/create
   Renderar en enkel vy där admin kan lägga till nytt varumärke.
   ============================================================ */
router.get("/create", requireAdmin, (_req, res) =>
  res.render("brands/create", { title: "Create Brand" })
);

/* ============================================================
   CREATE – Skapa nytt brand (formulär skickat)
   ------------------------------------------------------------
   POST /brands/create
   Hämtar brand-namnet från formuläret och lägger till det i databasen.
   Om lyckat → visar "Brand created".
   Om fel → visar felmeddelande via flash.
   ============================================================ */
router.post("/create", requireAdmin, async (req, res) => {
  try {
    await run(`INSERT INTO brands(name) VALUES(?)`, [req.body.name]);
    req.session.flash = { type: "success", msg: "Brand created." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error: " + e.message };
  }
  res.redirect("/brands"); // Tillbaka till listan efter skapande
});

/* ============================================================
   EDIT – Visa formulär för att redigera ett brand
   ------------------------------------------------------------
   GET /brands/edit/:id
   Hämtar brand baserat på id och visar i ett redigeringsformulär.
   Om id inte finns → renderar "Brand not found".
   ============================================================ */
router.get("/edit/:id", requireAdmin, async (req, res) => {
  const item = await get(`SELECT * FROM brands WHERE id=?`, [req.params.id]);
  if (!item) return res.status(404).render("unauthorized", { message: "Brand not found" });
  res.render("brands/edit", { title: "Edit Brand", item });
});

/* ============================================================
   EDIT – Uppdatera brand (formulär skickat)
   ------------------------------------------------------------
   POST /brands/edit/:id
   Uppdaterar brandets namn i databasen.
   Om lyckat → flash "Brand updated".
   Om fel → flash med felmeddelande.
   ============================================================ */
router.post("/edit/:id", requireAdmin, async (req, res) => {
  try {
    await run(`UPDATE brands SET name=? WHERE id=?`, [req.body.name, req.params.id]);
    req.session.flash = { type: "success", msg: "Brand updated." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error: " + e.message };
  }
  res.redirect("/brands");
});

/* ============================================================
   DELETE – Radera ett brand
   ------------------------------------------------------------
   POST /brands/delete/:id
   Försöker ta bort brandet från databasen.
   Om brandet används av en produkt → visas ett felmeddelande.
   Om lyckat → flash "Brand deleted".
   ============================================================ */
router.post("/delete/:id", requireAdmin, async (req, res) => {
  try {
    await run(`DELETE FROM brands WHERE id=?`, [req.params.id]);
    req.session.flash = { type: "success", msg: "Brand deleted." };
  } catch (e) {
    // Om branden används av produkter, hindras borttagning pga FOREIGN KEY
    req.session.flash = {
      type: "error",
      msg: "Delete failed. Ensure no products use this brand (foreign key)."
    };
  }
  res.redirect("/brands");
});

// Exporterar routern så den kan användas i app.js under /brands
export default router;