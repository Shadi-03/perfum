/* ============================================================
   seed.js – Initierar databasen med testdata (10 produkter)
   ============================================================ */

import { run, get, all } from "./db.js";
import bcrypt from "bcrypt";

/* Hjälpfunktion för flera INSERTS */
async function insertMany(sql, rows) {
  for (const row of rows) {
    await run(sql, row);
  }
}

async function seed() {
  console.log("🔧 Rebuilding schema...");

  // Rensa gamla tabeller
  await run("PRAGMA foreign_keys = OFF;");
  await run("DROP TABLE IF EXISTS product_categories;");
  await run("DROP TABLE IF EXISTS products;");
  await run("DROP TABLE IF EXISTS categories;");
  await run("DROP TABLE IF EXISTS brands;");
  await run("DROP TABLE IF EXISTS users;");
  await run("PRAGMA foreign_keys = ON;");

  /* USERS */
  await run(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','user')) DEFAULT 'user'
    );
  `);

  /* BRANDS */
  await run(`
    CREATE TABLE brands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
  `);

  /* CATEGORIES */
  await run(`
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );
  `);

  /* PRODUCTS */
  await run(`
    CREATE TABLE products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      brand_id INTEGER NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      description TEXT,
      image TEXT,
      category_id INTEGER NULL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    );
  `);

  /* PRODUCT_CATEGORIES */
  await run(`
    CREATE TABLE product_categories (
      product_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      PRIMARY KEY (product_id, category_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );
  `);

  /* Användare */
  console.log("👤 Creating users...");
  const adminPass = process.env.ADMIN_PASS || "wdf#2025";
  const adminHash = await bcrypt.hash(adminPass, 10);
  await run(`INSERT INTO users (username, password, role) VALUES (?, ?, 'admin')`, ["admin", adminHash]);

  const userRows = [];
  for (let i = 1; i <= 5; i++) {
    const hash = await bcrypt.hash(`user${i}#123`, 10);
    userRows.push([`user${i}`, hash, "user"]);
  }
  await insertMany(`INSERT INTO users (username, password, role) VALUES (?, ?, ?)`, userRows);
  console.log("✅ Users created.");

  /* Brands */
  console.log("🏷️ Creating brands...");
  const brands = [
    "Dior", "Chanel", "YSL", "Tom Ford", "Versace",
    "Gucci", "Armani", "Paco Rabanne", "Hugo Boss", "Calvin Klein"
  ];
  await insertMany(`INSERT INTO brands (name) VALUES (?)`, brands.map(b => [b]));
  console.log("✅ Brands created.");

  /* Categories */
  console.log("📚 Creating categories...");
  const categories = [
    "Citrus", "Floral", "Woody", "Fresh", "Vanilla",
    "Spicy", "Oriental", "Aquatic", "Amber", "Gourmand"
  ];
  await insertMany(`INSERT INTO categories (name) VALUES (?)`, categories.map(c => [c]));
  console.log("✅ Categories created.");

  /* Produkter (10 st) */
  console.log("🧴 Creating products...");
  const brandRows = await all(`SELECT id, name FROM brands`);
  const brandId = (name) => brandRows.find(b => b.name === name)?.id;

  const products = [
    {
      name: "Citrus Breeze",
      brand: "Dior",
      price: 89.00, stock: 25,
      image: "https://images.unsplash.com/photo-1615631648086-325025eb29ee?w=800",
      description: "Lemon and bergamot with a soft musk base."
    },
    {
      name: "Velvet Vanilla",
      brand: "Tom Ford",
      price: 135.00, stock: 15,
      image: "https://images.unsplash.com/photo-1585386959984-a4155223168d?w=800",
      description: "Sweet vanilla and amber warmth, cozy and inviting."
    },
    {
      name: "Ocean Mist",
      brand: "Versace",
      price: 79.00, stock: 30,
      image: "https://images.unsplash.com/photo-1594035910387-fea47794261f?w=800",
      description: "Fresh aquatic tones for summer and travel."
    },
    {
      name: "Rose Éclat",
      brand: "Chanel",
      price: 149.00, stock: 12,
      image: "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800",
      description: "Elegant rose and white floral notes for weddings."
    },
    {
      name: "Amber Noir",
      brand: "Armani",
      price: 119.00, stock: 20,
      image: "https://images.unsplash.com/photo-1571781923300-5c4b47e994f1?w=800",
      description: "Bold amber and woody spice, luxurious evening scent."
    },
    {
      name: "Coconut Shore",
      brand: "Paco Rabanne",
      price: 85.00, stock: 22,
      image: "https://images.unsplash.com/photo-1618220179428-22790b461013?w=800",
      description: "Tropical coconut and warm vanilla breeze."
    },
    {
      name: "Lavender Field",
      brand: "Gucci",
      price: 110.00, stock: 10,
      image: "https://images.unsplash.com/photo-1523292562811-8fa7962a78c8?w=800",
      description: "Lavender calmness, perfect for relaxing evenings."
    },
    {
      name: "Smoky Leather",
      brand: "YSL",
      price: 130.00, stock: 9,
      image: "https://images.unsplash.com/photo-1541643600914-78b084683601?w=800",
      description: "Strong leather and smoky notes, confident and masculine."
    },
    {
      name: "White Floral Bloom",
      brand: "Calvin Klein",
      price: 125.00, stock: 14,
      image: "https://images.unsplash.com/photo-1541643600914-78b084683602?w=800",
      description: "Soft white florals with powdery musk finish."
    },
    {
      name: "Café Gourmand",
      brand: "Hugo Boss",
      price: 128.00, stock: 11,
      image: "https://images.unsplash.com/photo-1541643600914-78b084683603?w=800",
      description: "Coffee, cocoa, and sweet vanilla for cozy evenings."
    }
  ];

  for (const p of products) {
    await run(
      `INSERT INTO products (name, brand_id, price, stock, description, image)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [p.name, brandId(p.brand), p.price, p.stock, p.description, p.image]
    );
  }

  const insertedProducts = await all(`SELECT id, name FROM products ORDER BY id`);
  console.log(`✅ ${insertedProducts.length} products created.`);

  /* Länka produkter till kategorier */
  console.log("🔗 Linking product_categories...");
  const catRows = await all(`SELECT id, name FROM categories`);
  const catId = (name) => catRows.find(c => c.name === name)?.id;

  const links = [
    ["Citrus Breeze", ["Citrus","Fresh"]],
    ["Velvet Vanilla", ["Vanilla","Amber"]],
    ["Ocean Mist", ["Aquatic","Fresh"]],
    ["Rose Éclat", ["Floral","Romantic"]],
    ["Amber Noir", ["Amber","Woody"]],
    ["Coconut Shore", ["Gourmand","Tropical"]],
    ["Lavender Field", ["Herbal","Fresh"]],
    ["Smoky Leather", ["Woody","Spicy"]],
    ["White Floral Bloom", ["Floral","Powdery"]],
    ["Café Gourmand", ["Gourmand","Amber"]]
  ];

  for (const [prodName, cats] of links) {
    const prod = insertedProducts.find(p => p.name === prodName);
    if (!prod) continue;
    for (const cname of cats) {
      const cid = catId(cname);
      if (cid) {
        await run(
          `INSERT OR IGNORE INTO product_categories (product_id, category_id) VALUES (?,?)`,
          [prod.id, cid]
        );
      }
    }
  }

  const pcCount = await get(`SELECT COUNT(*) AS c FROM product_categories`);
  console.log(`✅ Linked ${pcCount.c} product-category records.`);

  console.log(`🎉 Seed complete! Admin login: admin / ${adminPass}`);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});