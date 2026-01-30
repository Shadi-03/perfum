/* ============================================================
    db.js – Databasanslutning och hjälpfunktioner
   ------------------------------------------------------------
   Den här filen sköter all kommunikation med SQLite-databasen.
   Den exporterar tre hjälpfunktioner: `run`, `all` och `get`,
   som används i hela applikationen för att köra SQL-frågor.
   ============================================================ */

//  Importerar SQLite3 och aktiverar verbose-läge (visar detaljerade fel)
import sqlite3 from "sqlite3";
sqlite3.verbose();

/* ============================================================
    Skapar och ansluter till databasen
   ------------------------------------------------------------
   - Filen `perfume.sqlite` skapas automatiskt om den inte finns.
   - Alla tabeller (users, products, brands, categories, m.m.)
     lagras i denna databas.
   ============================================================ */
export const db = new sqlite3.Database("./perfume.sqlite");

/* ============================================================
    run(sql, params)
   ------------------------------------------------------------
   - Används för SQL-kommandon som **inte returnerar data**,
     t.ex. INSERT, UPDATE, DELETE.
   - Returnerar ett löfte (Promise) som löser när frågan är klar.
   - `this` innehåller info om exekveringen (t.ex. lastID, changes).
   ============================================================ */
export function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);  // vid fel: avvisa
      else resolve(this);    // annars returnera kontext (t.ex. last_insert_rowid)
    });
  });
}

/* ============================================================
    all(sql, params)
   ------------------------------------------------------------
   - Kör en SQL-fråga som returnerar **flera rader** (t.ex. SELECT * FROM).
   - Returnerar en array med alla träffade rader.
   ============================================================ */
export function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, function (err, rows) {
      if (err) reject(err);  // vid fel: avvisa
      else resolve(rows);    // annars returnera alla resultat
    });
  });
}

/* ============================================================
    get(sql, params)
   ------------------------------------------------------------
   - Kör en SQL-fråga som returnerar **en enda rad** (t.ex. SELECT ... WHERE id=?)
   - Returnerar ett objekt för den raden, eller `undefined` om ingen träff.
   ============================================================ */
export function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, function (err, row) {
      if (err) reject(err);  // vid fel: avvisa
      else resolve(row);     // annars returnera första (enda) raden
    });
  });
}