/* Lecture du catalogue, des tarifs et des packs dans index.html (une seule source de vérité).
   Utilisé par generer.js (pages) et stripe.js (liens de paiement). */
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SITE = "https://chezfoyo.fr";
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

/* --- Lecture du catalogue et des tarifs dans index.html (une seule source de vérité) --- */
const grab = (name) => {
  const start = html.indexOf("const " + name + "=");
  if (start < 0) throw new Error("Introuvable dans index.html : " + name);
  let i = start + name.length + 7, depth = 0, q = null;
  for (; i < html.length; i++) { // lit l'objet jusqu'à son accolade (ou crochet) fermante
    const ch = html[i];
    if (q) { if (ch === "\\") i++; else if (ch === q) q = null; continue; }
    if (ch === "/" && html[i + 1] === "/") { i = html.indexOf("\n", i); continue; } // commentaire de fin de ligne
    if (ch === "/" && html[i + 1] === "*") { i = html.indexOf("*/", i) + 1; continue; }
    if (ch === '"' || ch === "'" || ch === "`") q = ch;
    else if (ch === "{" || ch === "[") depth++;
    else if ((ch === "}" || ch === "]") && --depth === 0) break;
  }
  return Function("return (" + html.slice(start + name.length + 7, i + 1) + "\n)")();
};
const P = grab("P"), COEF = grab("COEF"), RES = grab("RES"), CAT = grab("CAT"), IMG = grab("IMG"), COL = grab("COL");
const monthly = (price, d) => Math.ceil(Math.round(price * COEF[d] * 1e6) / 1e4) / 100;
const PACKS = grab("PACKS");
const eur = (v) => { const r = Math.round(v * 100) / 100; return r.toLocaleString("fr-FR", { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 }).replace(/ | /g, " ") + " €"; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const TODAY = new Date().toISOString().slice(0, 10);
const NOINSTALL = ["phone", "console", "pc", "aspirateur"];
module.exports = { fs, path, ROOT, SITE, html, grab, P, COEF, RES, CAT, IMG, COL, monthly, PACKS, PACKS_ETU: grab("PACKS_ETU"), CONFIG: grab("CONFIG"), BUY: html.includes("const BUY=") ? grab("BUY") : {}, eur, esc, slug, TODAY, NOINSTALL };
