// Importerar nödvändiga moduler
import { Router } from "express";        // Express router för att skapa endpoints
import { all, get, run } from "../db.js"; // Databashjälpare (SELECT, UPDATE, DELETE)
import bcrypt from "bcrypt";              // För att hasha lösenord

// Skapar en ny routerinstans för alla /users-rutter
const router = Router();

/* ============================================================
    requireAdmin – middleware
   ------------------------------------------------------------
   Kontrollerar att användaren är inloggad och har rollen "admin".
   Om inte → renderar en "unauthorized"-sida (403).
   ============================================================ */
const requireAdmin = (req, res, next) => {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).render("unauthorized", { message: "Admins only." });
  }
  next(); // Tillåt åtkomst om användaren är admin
};

/* ============================================================
    countAdmins – hjälpmetod
   ------------------------------------------------------------
   Räknar hur många användare som har rollen "admin".
   Används för att skydda mot att sista admin tas bort eller degraderas.
   ============================================================ */
async function countAdmins() {
  const rows = await all(`SELECT COUNT(*) AS c FROM users WHERE role = 'admin'`);
  return rows?.[0]?.c || 0;
}

/* ============================================================
    LIST – Visa alla användare
   ------------------------------------------------------------
   GET /users
   Hämtar alla användare från databasen och visar dem i listvy.
   Endast admin har åtkomst till sidan.
   ============================================================ */
router.get("/", requireAdmin, async (req, res) => {
  const users = await all(`SELECT id, username, role FROM users ORDER BY id DESC`);
  res.render("users/list", { title: "Users", users });
});

/* ============================================================
    CREATE (form) – Visa formulär
   ------------------------------------------------------------
   GET /users/create
   Renderar en vy med ett formulär där admin kan skapa ny användare.
   ============================================================ */
router.get("/create", requireAdmin, (_req, res) => {
  res.render("users/create", { title: "Create User" });
});

/* ============================================================
    CREATE (submit) – Skapa ny användare
   ------------------------------------------------------------
   POST /users/create
   Tar emot formulärdata (username, password, role)
   → Hashar lösenordet med bcrypt
   → Sparar användaren i databasen.
   ============================================================ */
router.post("/create", requireAdmin, async (req, res) => {
  const { username, password, role } = req.body;
  try {
    const hash = await bcrypt.hash(password, 10);
    await run(
      `INSERT INTO users (username, password, role) VALUES (?,?,?)`,
      [username, hash, role || "user"]
    );
    req.session.flash = { type: "success", msg: "User created." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error creating user: " + e.message };
  }
  res.redirect("/users");
});

/* ============================================================
    EDIT (form) – Visa formulär för redigering
   ------------------------------------------------------------
   GET /users/edit/:id
   Hämtar en användare via id och visar dess data i ett redigeringsformulär.
   Skickar även med `selfId` för att kunna jämföra med inloggad admin.
   ============================================================ */
router.get("/edit/:id", requireAdmin, async (req, res) => {
  const user = await get(`SELECT id, username, role FROM users WHERE id = ?`, [req.params.id]);
  if (!user) {
    return res.status(404).render("unauthorized", { message: "User not found" });
  }
  res.render("users/edit", { title: "Edit User", user, selfId: req.session.user.id });
});

/* ============================================================
    EDIT (submit) – Uppdatera användare
   ------------------------------------------------------------
   POST /users/edit/:id
   - Tillåter admin att ändra användarnamn, roll och eventuellt lösenord
   - Skyddar mot att den sista adminen degraderas till "user"
   ============================================================ */
router.post("/edit/:id", requireAdmin, async (req, res) => {
  const targetId = Number(req.params.id);
  const { username, password, role } = req.body;

  try {
    // Hämta användaren som ska ändras
    const target = await get(`SELECT id, username, role FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      req.session.flash = { type: "error", msg: "User not found." };
      return res.redirect("/users");
    }

    const adminCount = await countAdmins();

    // Förhindrar att sista admin degraderas
    if (target.role === "admin" && role === "user" && adminCount <= 1) {
      req.session.flash = {
        type: "error",
        msg: "Cannot demote the last remaining admin."
      };
      return res.redirect(`/users/edit/${targetId}`);
    }

    // Bygger SQL-frågan dynamiskt beroende på om lösenordet ändras
    let sql = `UPDATE users SET username = ?, role = ?`;
    const params = [username, role];

    if (password && password.trim().length > 0) {
      const hash = await bcrypt.hash(password.trim(), 10);
      sql += `, password = ?`;
      params.push(hash);
    }

    sql += ` WHERE id = ?`;
    params.push(targetId);

    await run(sql, params);
    req.session.flash = { type: "success", msg: "User updated." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error updating user: " + e.message };
  }

  res.redirect("/users");
});

/* ============================================================
    DELETE – Ta bort användare
   ------------------------------------------------------------
   POST /users/delete/:id
   - Tar bort användaren från databasen
   - Skyddar mot att sista admin raderas
   ============================================================ */
router.post("/delete/:id", requireAdmin, async (req, res) => {
  const targetId = Number(req.params.id);
  try {
    const target = await get(`SELECT id, role FROM users WHERE id = ?`, [targetId]);
    if (!target) {
      req.session.flash = { type: "error", msg: "User not found." };
      return res.redirect("/users");
    }

    const adminCount = await countAdmins();
    // Förhindrar att sista admin tas bort
    if (target.role === "admin" && adminCount <= 1) {
      req.session.flash = { type: "error", msg: "Cannot delete the last admin." };
      return res.redirect("/users");
    }

    await run(`DELETE FROM users WHERE id=?`, [targetId]);
    req.session.flash = { type: "success", msg: "User deleted." };
  } catch (e) {
    req.session.flash = { type: "error", msg: "Error deleting user: " + e.message };
  }
  res.redirect("/users");
});

// Exporterar routern så att app.js kan använda den (mountas som /users)
export default router;