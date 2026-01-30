/* ============================================================
   -Shadi FARHAT - fash24so@student.ju.se
   -Hekmat ALYOUNES - alhe24nf@student.ju.se

   -Target Grade - 5

   -Admin Login: admin
   -Admin Password: wdf#2025
   -Hashed password: $2b$10$P48Wj7UdaCKsbXe8eJ7luun60KHaVqbVEHE73QZazv0/te8/WnZei


   -För att utföra det här projektet har vi tagit hjälp av chatGPT som genererat kod åt oss.
   -Bilderna för parfymerna är hämtade från olika webbplatser som säljer parfymer. De är Lyko.se, Kicks.se, Nordicfeel.se och Parfym.se.
   

   ============================================================ */



/* ============================================================
    Perfume Shop – huvudserver (app.js)
   ------------------------------------------------------------
   Den här filen startar Express-applikationen, konfigurerar
   säkerhet, sessionshantering, vy-motorn (Handlebars),
   statiska filer, routes och global data.
   ============================================================ */

//  Importerar nödvändiga moduler
import express from "express";                    // Express-ramverket
import session from "express-session";            // Hantering av användarsessioner
import SQLiteStoreFactory from "connect-sqlite3"; // Lagrar sessioner i SQLite
import { engine } from "express-handlebars";      // Template engine (HTML-rendering)
import path from "path";                          // Hjälper med filvägar
import helmet from "helmet";                      // Säkerhetsmiddleware (CSP m.m.)
import dotenv from "dotenv";                      // Läser miljövariabler från .env

//  Import av alla routers (separata sidor/moduler)
import pagesRouter from "./routes/pages.js";
import authRouter from "./routes/auth.js";
import productsRouter from "./routes/products.js";
import usersRouter from "./routes/users.js";
import adminRouter from "./routes/admin.js";
import brandsRouter from "./routes/brands.js";
import categoriesRouter from "./routes/categories.js";

//  Laddar .env-filen (för t.ex. SESSION_SECRET)
dotenv.config();

//  Skapar Express-app och definierar port
const app = express();
const PORT = process.env.PORT || 3000;

//  Skapar en SQLite-baserad session store
const SQLiteStore = SQLiteStoreFactory(session);

/* ============================================================
    Helmet – säkerhetsinställningar
   ------------------------------------------------------------
   - Förhindrar vanliga attacker (t.ex. XSS)
   - Begränsar varifrån bilder får laddas (CSP)
   ============================================================ */
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        "img-src": ["'self'", "data:", "https:", "http:"] // Tillåt lokala + webbilder
      }
    }
  })
);

/* ============================================================
    Middleware för att hantera formulär och JSON-data
   ------------------------------------------------------------
   Gör att Express kan läsa POST-data (formulär / JSON)
   ============================================================ */
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

/* ============================================================
    Sessionshantering
   ------------------------------------------------------------
   - Lagrar användarens session i en SQLite-databas
   - Skyddas med SESSION_SECRET från .env
   - 1 timmes sessionstid (kan justeras)
   ============================================================ */
app.use(
  session({
    store: new SQLiteStore({ db: "sessions.sqlite", dir: "./" }),
    secret: process.env.SESSION_SECRET || "dev_secret_change_me",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 } // 1 timme (millisekunder)
  })
);

/* ============================================================
    Handlebars-konfiguration
   ------------------------------------------------------------
   - `.hbs` som filändelse
   - Egendefinierade helpers för logik i vyer (if, jämförelser, loopar)
   ============================================================ */
app.engine(
  "hbs",
  engine({
    extname: ".hbs",
    helpers: {
      //  Logiska & jämförelsehjälpare
      eq: (a, b) => a === b,                    // a == b
      not: (v) => !v,                           // negation
      add: (a, b) => Number(a) + Number(b),     // summering
      and: (a, b) => Boolean(a && b),           // logiskt "och"
      eqPath: (a, b) => a === b,                // används i navbar
      startsWith: (a, b) => typeof a === "string" && a.startsWith(b),

      //  Pagination helpers (för sidnumrering)
      gt: (a, b) => Number(a) > Number(b),
      lt: (a, b) => Number(a) < Number(b),
      range: (from, to) => {
        const start = Number(from);
        const end = Number(to);
        const arr = [];
        for (let i = start; i <= end; i++) arr.push(i);
        return arr; // returnerar array med sidnummer
      },

      //  Omvandlar textbeskrivning till HTML-paragrafer
      formatDescription: (text) => {
        if (!text) return "";
        return String(text)
          .split(/\r?\n+/)
          .map((p) => `<p>${p.trim()}</p>`)
          .join("");
      },

      //  Hjälpare för kategorier (checkboxar)
      includes: (arr, val) => Array.isArray(arr) && arr.includes(val),
      toString: (v) => String(v)
    }
  })
);

// Aktiverar Handlebars som vy-motor
app.set("view engine", "hbs");
app.set("views", path.join(process.cwd(), "views"));

/* ============================================================
    Statiska filer
   ------------------------------------------------------------
   Gör att filer i /public kan nås direkt (CSS, bilder, JS)
   ============================================================ */
app.use(express.static(path.join(process.cwd(), "public")));

/* ============================================================
    Globala variabler till vyer
   ------------------------------------------------------------
   - `user`: den inloggade användaren
   - `flash`: tillfälliga meddelanden (success/error)
   - `year`: används i footern
   - `currentPath`: används i navbar för aktiv länk
   ============================================================ */
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  res.locals.year = new Date().getFullYear();
  res.locals.currentPath = req.path.split("?")[0]; // Tar bort query params
  delete req.session.flash; // Rensar flash efter att det visats en gång
  next();
});

/* ============================================================
    Routes (koppling mellan URL:er och routerfiler)
   ------------------------------------------------------------
   Varje routerfil hanterar en egen del av applikationen:
   - pages.js → statiska sidor
   - auth.js → login/register
   - products.js → CRUD för parfymer
   - users.js → användarhantering (endast admin)
   - admin.js → dashboard/statistik
   - brands.js, categories.js → tabeller för märkning
   ============================================================ */
app.use("/", pagesRouter);
app.use("/", authRouter);
app.use("/products", productsRouter);
app.use("/users", usersRouter);
app.use("/admin", adminRouter);
app.use("/brands", brandsRouter);
app.use("/categories", categoriesRouter);

/* ============================================================
    404-fångare
   ------------------------------------------------------------
   Om ingen route matchar → rendera "Page not found"
   ============================================================ */
app.use((req, res) =>
  res.status(404).render("unauthorized", { message: "Page not found" })
);

/* ============================================================
    Startar servern
   ------------------------------------------------------------
   Appen körs på http://localhost:3000 som standard
   ============================================================ */
app.listen(PORT, () =>
  console.log(`✅ Perfume Shop running at http://localhost:${PORT}`)
);