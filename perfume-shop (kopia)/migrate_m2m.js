/* ============================================================
    migrate_m2m.js – Migration för många-till-många (M2M)
   ------------------------------------------------------------
   Denna fil används för att uppgradera databasen så att produkter
   kan kopplas till flera kategorier istället för bara en.
   ============================================================ */

import { run } from "./db.js"; // 🧩 Importerar run() för att köra SQL-kommandon

/* ============================================================
    Huvudfunktion: migrate()
   ------------------------------------------------------------
   1️ Skapar länktabellen "product_categories" om den inte finns.
   2️ Flyttar (backfill) gamla data från kolumnen "products.category_id"
      till den nya tabellen, så att gamla kopplingar inte förloras.
   ============================================================ */
async function migrate() {
  // 1️ Skapa länktabell mellan produkter och kategorier (många-till-många)
  await run(`
    CREATE TABLE IF NOT EXISTS product_categories(
      product_id INTEGER NOT NULL,      -- koppling till produktens ID
      category_id INTEGER NOT NULL,     -- koppling till kategori-ID
      PRIMARY KEY (product_id, category_id), -- säkerställer unika par
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );
  `);

  // 2️ Kopiera befintliga kopplingar från products.category_id → product_categories
  // Detta steg körs bara om gamla tabellen hade en enda kategori per produkt.
  await run(`
    INSERT OR IGNORE INTO product_categories(product_id, category_id)
    SELECT id, category_id FROM products
    WHERE category_id IS NOT NULL;
  `);

  console.log("✅ Migration klar: product_categories skapad + data backfillad.");
}

/* ============================================================
    Kör migrationen
   ------------------------------------------------------------
   Om något går fel fångas felet, skrivs ut i konsolen och
   processen avslutas med felkod (1).
   ============================================================ */
migrate().catch((e) => {
  console.error(e);
  process.exit(1);
});