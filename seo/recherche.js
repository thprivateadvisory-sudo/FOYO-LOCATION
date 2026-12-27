/* Index de la barre de recherche du site (/recherche.json), lu par /recherche.js.
   Sources : le catalogue de index.html (appareils, packs) et seo/meubles.json (meubles, packs meubles).
   Appelé par generer.js ; se lance aussi seul :  node seo/recherche.js  */
const { fs, path, ROOT, P, CAT, IMG, PACKS, PACKS_ETU, CONFIG, monthly, eur, slug } = require("./catalogue.js");
const LOA = !!CONFIG.LOA;
const full = (p) => p.name.startsWith(p.brand) ? p.name : p.brand + " " + p.name;
const prix = (n) => LOA ? eur(monthly(n, 36)) + "/mois" : eur(n);

/* Mots que les clients tapent, en plus du nom du produit */
const MOTS = {
  phone: "telephone smartphone portable mobile gsm",
  tv: "tele television tv ecran smart tv 4k",
  console: "console jeux video jeu gaming manette",
  frigo: "frigo refrigerateur congelateur combine froid cuisine",
  lavelinge: "lave linge machine a laver laverie lessive",
  lavevaisselle: "lave vaisselle cuisine",
  cuisson: "plaque cuisson induction cuisiniere feux cuisine",
  four: "four cuisson cuisine",
  microondes: "micro ondes microonde cuisine",
  sechelinge: "seche linge sechoir",
  aspirateur: "aspirateur menage balai sans fil",
  pc: "ordinateur ordi pc portable laptop informatique",
};
const MOTS_ID = { ps5: "playstation", ps5p: "playstation", xsx: "xbox", sw2: "switch" };
const MOTS_MB = {
  offre: "promo promotion cadeau", canape: "sofa salon", "canape-angle": "canape sofa angle salon", fauteuil: "salon siege",
  "meuble-tv": "television tele salon", "pied-tv": "support television tele", "table-basse": "salon", table: "salle a manger chaise",
  lit: "chambre sommier", coiffeuse: "chambre maquillage", "banc-pouf": "assise", armoire: "penderie dressing rangement chambre",
  commode: "rangement tiroirs chambre", chevet: "chambre", buffet: "rangement salle a manger", bibliotheque: "etagere rangement livres",
  chaussures: "range chaussures entree", miroir: "glace", "salle-de-bain": "sdb", bureau: "travail teletravail", luminaire: "lampe lumiere eclairage",
  "tv-son": "television tele televiseur ecran projecteur videoprojecteur enceinte musique son", electromenager: "electromenager appareil cuisine menage maison aspirateur",
  entree: "console couloir vestibule meuble", animaux: "chat griffoir arbre niche animal",
  enfant: "bebe chambre", exterieur: "jardin terrasse balcon", cuisine: "electromenager", tapis: "salon", deco: "decoration plante", literie: "matelas couette oreiller",
};

const items = [];
const add = (o) => items.push(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== "" && v != null)));

/* Rayons : une ligne « Tous les … » en tête des résultats */
[
  ["Téléphones", "/location-telephone/", "telephone smartphone portable mobile iphone samsung"],
  ["Télévisions", "/location-television/", "tele television tv ecran"],
  ["Consoles", "/location-console/", "console jeux video playstation xbox switch"],
  ["Ordinateurs portables", "/location-ordinateur-portable/", "ordinateur ordi pc laptop"],
  ["Électroménager", "/location-electromenager/", "electromenager cuisine"],
  ["Réfrigérateurs", "/location-refrigerateur/", "frigo refrigerateur congelateur"],
  ["Lave-linge et sèche-linge", "/location-lave-linge/", "lave linge machine a laver seche linge"],
  ["Lave-vaisselle", "/location-lave-vaisselle/", "lave vaisselle"],
  ["Fours, plaques et micro-ondes", "/location-four-plaque-micro-ondes/", "four plaque cuisson induction micro ondes"],
  ["Meubles", "/meubles/", "meuble meubles mobilier decoration"],
  ["Packs déménagement", "/pack-demenagement/", "pack demenagement emmenagement"],
  ["Vendre un produit", "/vendre/", "vendre vente revendre reprise"],
].forEach(([t, u, k]) => add({ y: "c", t, s: "Rayon", u, k }));

/* Appareils : sur la page d'accueil, le lien ouvre la fiche sans recharger (h) */
for (const p of P) {
  const i = IMG[p.id] && IMG[p.id].u;
  add({ y: "p", t: full(p), s: [CAT[p.cat], p.dim].filter(Boolean).join(" · "), p: prix(p.price), i: i ? "/" + i.replace("img/", "img/xs/").replace(/\.jpg$/, ".webp") : "",
    u: `/location/${slug(full(p))}/`, h: p.id, k: [MOTS[p.cat], MOTS_ID[p.id], p.spec].filter(Boolean).join(" ") });
}

/* Packs électroménager */
const des = (lists) => Math.min(...lists.map((ids) => ids.reduce((s, id) => s + P.find((p) => p.id === id).price, 0)));
const PK = [["Pack déménagement studio et T2", "pack-demenagement-studio-t2", PACKS.petit, "studio t1 t2 appartement"],
  ["Pack déménagement famille et maison", "pack-demenagement-famille", PACKS.famille, "famille maison t3 t4"]];
for (const [t, s, F, k] of PK) add({ y: "k", t, s: F.list.map((l) => l[0]).join(", "), p: "dès " + prix(des(F.list.map((l) => l[3]))), u: `/${s}/`,
  k: "pack demenagement emmenagement electromenager " + k });
add({ y: "k", t: "Pack rentrée étudiant", s: PACKS_ETU.map((l) => l[0]).join(", "), p: "dès " + prix(des(PACKS_ETU.map((l) => l[2]))), u: "/pack-etudiant/",
  k: "pack etudiant etudiante rentree studio crous" });

/* Meubles et packs meubles */
const M = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8"));
for (const m of M.items.filter((m) => !m.draft))
  add({ y: "m", t: m.name, s: M.cats[m.cat] || "Meuble", p: eur(m.price), i: m.img && m.img[0] ? "/img/meubles/xs/" + m.img[0] : "", u: `/meubles/${m.id}/`,
    k: ["meuble", M.cats[m.cat], MOTS_MB[m.cat], m.tag].filter(Boolean).join(" ") });
for (const m of M.packs || [])
  add({ y: "k", t: m.name, s: `Pack meubles · ${m.items.length} meubles assortis`, p: eur(m.price), i: m.img && m.img[0] ? "/img/meubles/xs/" + m.img[0] : "", u: `/meubles/${m.id}/`,
    k: "pack meubles " + (m.tag || "") });

fs.writeFileSync(path.join(ROOT, "recherche.json"), JSON.stringify(items));
console.log(`Recherche : ${items.length} entrées dans recherche.json.`);
