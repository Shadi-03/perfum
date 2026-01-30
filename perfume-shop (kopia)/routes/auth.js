// Importerar Express Router för att kunna skapa separata routes (inloggning/registrering)
import { Router } from "express";
// Importerar DB-funktioner: "get" (hämta en rad) och "run" (utför SQL)
import { get, run } from "../db.js";
// Importerar bcrypt för att hash:a och jämföra lösenord säkert
import bcrypt from "bcrypt";

// Skapar en ny routerinstans
const router = Router();

/* ============================================================
   LOGIN (GET)
   ------------------------------------------------------------
   Visar inloggningssidan (login.hbs).
   ============================================================ */
router.get("/login", (_req, res) => {
  res.render("auth/login", { title: "Login" });
});

/* ============================================================
   LOGIN (POST)
   ------------------------------------------------------------
   Hanterar inloggningsformuläret.
   - Hämtar användarnamn & lösenord från formuläret
   - Kontrollerar om användaren finns i databasen
   - Jämför lösenordet med bcrypt
   - Om rätt: loggar in och sparar session
   - Om fel: visar felmeddelande via flash
   ============================================================ */
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    // Kontroll: båda fälten måste fyllas i
    if (!username || !password) {
      req.session.flash = { type: "error", msg: "Please enter username and password." };
      return res.redirect("/login");
    }

    // Hämtar användaren från databasen baserat på username
    const user = await get(
      `SELECT id, username, password, role FROM users WHERE username = ?`,
      [username]
    );

    // Om ingen användare hittades
    if (!user || !user.password) {
      req.session.flash = { type: "error", msg: "Invalid username or password." };
      return res.redirect("/login");
    }

    // Jämför inskrivet lösenord med hashat lösenord i databasen
    const ok = await bcrypt.compare(password, user.password).catch(() => false);
    if (!ok) {
      req.session.flash = { type: "error", msg: "Invalid username or password." };
      return res.redirect("/login");
    }

    // Sparar användarinformation i sessionen
    req.session.user = { id: user.id, username: user.username, role: user.role };
    req.session.flash = { type: "success", msg: `Welcome, ${user.username}!` };

    // Om admin -> till /admin, annars -> till startsidan
    return user.role === "admin" ? res.redirect("/admin") : res.redirect("/");
  } catch (err) {
    console.error("Login error:", err);
    req.session.flash = { type: "error", msg: "Login failed. Please try again." };
    return res.redirect("/login");
  }
});

/* ============================================================
   REGISTER (GET)
   ------------------------------------------------------------
   Visar registreringsformuläret (register.hbs).
   ============================================================ */
router.get("/register", (_req, res) => {
  res.render("auth/register", { title: "Register" });
});

/* ============================================================
   REGISTER (POST)
   ------------------------------------------------------------
   Hanterar registreringsformuläret.
   - Validerar användarnamn och lösenord
   - Kontrollerar om användarnamnet redan finns
   - Hashar lösenordet med bcrypt
   - Lägger till användaren i databasen med rollen "user"
   - Loggar in användaren automatiskt efter registrering
   ============================================================ */
router.post("/register", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    // Enkel validering av fälten
    if (!username || !password) {
      req.session.flash = { type: "error", msg: "Username and password are required." };
      return res.redirect("/register");
    }
    if (String(username).length < 3) {
      req.session.flash = { type: "error", msg: "Username must be at least 3 characters." };
      return res.redirect("/register");
    }
    if (String(password).length < 6) {
      req.session.flash = { type: "error", msg: "Password must be at least 6 characters." };
      return res.redirect("/register");
    }

    // Kontrollera om användarnamnet redan finns i databasen
    const exists = await get(`SELECT id FROM users WHERE username = ?`, [username]);
    if (exists) {
      req.session.flash = { type: "error", msg: "Username is already taken." };
      return res.redirect("/register");
    }

    // Hashar lösenordet med bcrypt innan lagring
    const hash = await bcrypt.hash(password, 10);

    // Skapar ny användare (default role = "user")
    await run(
      `INSERT INTO users (username, password, role) VALUES (?,?, 'user')`,
      [username, hash]
    );

    // Hämtar den skapade användaren för auto-login
    const created = await get(
      `SELECT id, username, role FROM users WHERE username = ?`,
      [username]
    );

    // Sparar användardata i sessionen och loggar in automatiskt
    req.session.user = { id: created.id, username: created.username, role: created.role };
    req.session.flash = { type: "success", msg: "Account created. Welcome!" };

    // Skickar användaren till startsidan
    return res.redirect("/");
  } catch (err) {
    console.error("Register error:", err);
    req.session.flash = { type: "error", msg: "Registration failed. Please try again." };
    return res.redirect("/register");
  }
});

/* ============================================================
   LOGOUT
   ------------------------------------------------------------
   Tar bort (förstör) sessionen och skickar användaren till startsidan.
   ============================================================ */
router.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// Exporterar routern så att app.js kan använda den under /auth-rutter
export default router;