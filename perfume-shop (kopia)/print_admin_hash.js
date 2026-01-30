// =============================================================
// Visar admin lösenordet hashat, denna script är länkad till perfume.sqlite och
// skriver ut bcrypt hash för admin användaren.
// =============================================================

import { get } from "./db.js";

(async () => {
  try {
    const row = await get(
      "SELECT id, username, password FROM users WHERE username = ?",
      ["admin"]
    );

    if (!row) {
      console.log("❌ No admin user found in the database.");
    } else {
      console.log("✅ Admin found:");
      console.log("ID:", row.id);
      console.log("Username:", row.username);
      console.log("Hashed password:", row.password);
    }
  } catch (err) {
    console.error("Error reading database:", err.message);
  }
})();