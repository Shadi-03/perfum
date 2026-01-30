// Importerar Express Router för att skapa en separat modul för sidrutter (home, about, contact)
import { Router } from "express";

// Skapar en ny routerinstans
const router = Router();

/* ============================================================
   HOME – Startsidan
   ------------------------------------------------------------
   GET "/"
   Renderar vyn "home.hbs" och skickar in sidtiteln "Home".
   Detta är den första sidan användaren ser när de besöker webbplatsen.
   ============================================================ */
router.get("/", (_req, res) => res.render("home", { title: "Home" }));

/* ============================================================
   ABOUT – Om oss-sidan
   ------------------------------------------------------------
   GET "/about"
   Renderar vyn "about.hbs" och skickar in sidtiteln "About".
   Här kan information om företaget eller projektet stå.
   ============================================================ */
router.get("/about", (_req, res) => res.render("about", { title: "About" }));

/* ============================================================
   CONTACT – Kontaktsidan
   ------------------------------------------------------------
   GET "/contact"
   Renderar vyn "contact.hbs" och skickar in sidtiteln "Contact".
   Här kan man lägga kontaktformulär eller företagsinformation.
   ============================================================ */
router.get("/contact", (_req, res) => res.render("contact", { title: "Contact" }));

// Exporterar routern så att app.js kan använda den (mountas som "/")
export default router;