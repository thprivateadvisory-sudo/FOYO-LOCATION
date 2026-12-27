/* Crée et tient à jour les liens de paiement Stripe (achat comptant, Klarna) de chaque produit et de chaque pack.
   À relancer après un changement de prix ou de catalogue :  node seo/stripe.js  puis  node seo/generer.js
   - L'état (identifiants Stripe) est gardé dans seo/stripe.json : rien n'est recréé inutilement.
   - Les liens sont écrits dans index.html (const BUY), lu ensuite par le site et par generer.js.
   - Tous les objets créés portent metadata site=chezfoyo.fr : les autres activités du compte ne sont jamais touchées.
   La clé API n'est pas dans ce fichier : elle est ajoutée aux requêtes par l'environnement (ou STRIPE_KEY). */
const { execFileSync } = require("child_process");
const { fs, path, ROOT, SITE, P, IMG, COL, PACKS, PACKS_ETU } = require("./catalogue.js");

const STATE = path.join(__dirname, "stripe.json");
const st = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { products: {}, links: {} };
const save = () => fs.writeFileSync(STATE, JSON.stringify(st, null, 1) + "\n"); // après chaque création : une erreur ne crée jamais de doublon
const VERSION_TECH = 4; // liens électronique (texte livraison avec suivi)
const VERSION = 2; // à incrémenter si les options des liens changent : tous les liens sont alors recréés

const flat = (o, pre = "", out = []) => { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}[${k}]` : k;
  if (v && typeof v === "object") flat(v, key, out); else if (v !== undefined) out.push([key, String(v)]); } return out; };
const api = (method, url, params = {}) => {
  const args = ["-s", "-X", method, "https://api.stripe.com/v1/" + url];
  if (process.env.STRIPE_KEY) args.push("-u", process.env.STRIPE_KEY + ":");
  for (const [k, v] of flat(params)) args.push("--data-urlencode", `${k}=${v}`);
  const r = JSON.parse(execFileSync("curl", args, { encoding: "utf8" }));
  if (r.error) throw new Error(`${method} ${url} : ${r.error.message}`);
  return r;
};
const META = { site: "chezfoyo.fr" };
const full = (p) => p.name.startsWith(p.brand) ? p.name : p.brand + " " + p.name;
const noInstall = (p) => ["phone", "console", "pc", "aspirateur"].includes(p.cat);

/* 1. Un produit et un prix Stripe par appareil */
for (const p of P) {
  let s = st.products[p.id];
  if (!s) {
    const img = IMG[p.id] && IMG[p.id].u;
    const pr = api("POST", "products", { name: full(p), description: p.spec, images: img ? [SITE + "/" + img] : undefined, metadata: { ...META, foyo_id: p.id }, shippable: true });
    s = st.products[p.id] = { product: pr.id };
    save(); console.log("produit créé :", full(p));
  }
  const amount = Math.round(p.price * 100);
  if (s.amount !== amount) {
    const price = api("POST", "prices", { product: s.product, currency: "eur", unit_amount: amount, metadata: { ...META, foyo_id: p.id } });
    api("POST", "products/" + s.product, { default_price: price.id });
    if (s.price) api("POST", "prices/" + s.price, { active: false });
    Object.assign(s, { price: price.id, amount }); save();
    console.log("prix :", full(p), p.price, "€");
  }
}

/* 2. Un lien de paiement par produit et par pack */
const groups = [
  ...P.map((p) => [p.id, [p.id], full(p)]),
  ...Object.entries(PACKS).flatMap(([f, F]) => F.list.map(([n, , , ids], i) => [`${f}:${i}`, ids, `Pack ${n} ${f === "petit" ? "studio et T2" : "famille"}`])),
  ...PACKS_ETU.map(([n, , ids], i) => [`etu:${i}`, ids, `Pack étudiant ${n}`]),
];
const BUY = {};
for (const [key, ids, label] of groups) {
  const items = ids.map((id) => P.find((p) => p.id === id));
  const sig = JSON.stringify([VERSION_TECH, ids.map((id) => st.products[id].price)]);
  let l = st.links[key];
  if (!l || l.sig !== sig) {
    const one = items.length === 1 ? items[0] : null;
    const cols = one && COL[one.id] && COL[one.id].length > 1 ? COL[one.id] : null;
    const fields = [];
    if (cols) fields.unshift({ key: "coloris", label: { type: "custom", custom: "Coloris" }, type: "dropdown",
      dropdown: { options: cols.map((c, i) => ({ label: c[0], value: "c" + i + c[0].normalize("NFD").replace(/[^A-Za-z0-9]/g, "").slice(0, 40) })) } });
    const install = "Livraison offerte";
    const link = api("POST", "payment_links", {
      line_items: items.map((p) => ({ price: st.products[p.id].price, quantity: 1 })),
      after_completion: { type: "redirect", redirect: { url: `${SITE}/merci/?commande={CHECKOUT_SESSION_ID}` } },
      shipping_address_collection: { allowed_countries: ["FR"] },
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      invoice_creation: { enabled: true, invoice_data: { description: `Foyo · ${label}`, footer: "Foyo · chezfoyo.fr · contact@chezfoyo.fr", metadata: META } },
      custom_fields: fields,
      custom_text: { submit: { message: `Foyo (chezfoyo.fr). ${install} à domicile en 3 à 7 jours ouvrés en France métropolitaine, avec suivi par e-mail. Droit de rétractation de 14 jours.` } },
      payment_intent_data: { description: `Foyo · ${label}`, metadata: { ...META, foyo: key } },
      metadata: { ...META, foyo: key },
    });
    if (l) api("POST", "payment_links/" + l.id, { active: false });
    l = st.links[key] = { id: link.id, url: link.url, sig }; save();
    console.log("lien :", label, link.url);
  }
  BUY[key] = l.url;
}

/* 2 bis. Meubles (seo/meubles.json) : un produit, un prix et un lien par meuble */
const MJ = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8"));
const MEUBLES = [...MJ.items, ...(MJ.packs || []).map((p) => ({ ...p, desc: p.desc + " Contenu : " + p.items.map((i) => MJ.items.find((x) => x.id === i).name).join(", ") + "." }))];
const MSG_MEUBLE = "Foyo (chezfoyo.fr). Livraison offerte à domicile en 3 à 7 jours ouvrés en France métropolitaine, avec suivi par e-mail. Meuble livré en kit avec notice. Droit de rétractation de 14 jours.";
for (const m of MEUBLES) {
  let s = st.products[m.id];
  if (!s) {
    const pr = api("POST", "products", { name: m.name, description: m.desc, images: [SITE + "/img/meubles/" + m.img[0]], metadata: { ...META, foyo_id: m.id, rayon: "meubles" }, shippable: true });
    s = st.products[m.id] = { product: pr.id }; save(); console.log("produit créé :", m.name);
  }
  const amount = Math.round(m.price * 100);
  if (s.amount !== amount) {
    const price = api("POST", "prices", { product: s.product, currency: "eur", unit_amount: amount, metadata: { ...META, foyo_id: m.id } });
    api("POST", "products/" + s.product, { default_price: price.id });
    if (s.price) api("POST", "prices/" + s.price, { active: false });
    Object.assign(s, { price: price.id, amount }); save(); console.log("prix :", m.name, m.price, "€");
  }
  const sig = JSON.stringify([VERSION, s.price, ...(m.kit === false ? ["sans-kit"] : [])]);
  let l = st.links[m.id];
  if (!l || l.sig !== sig) {
    const link = api("POST", "payment_links", {
      line_items: [{ price: s.price, quantity: 1 }],
      after_completion: { type: "redirect", redirect: { url: `${SITE}/merci/?commande={CHECKOUT_SESSION_ID}` } },
      shipping_address_collection: { allowed_countries: ["FR"] },
      phone_number_collection: { enabled: true },
      billing_address_collection: "auto",
      invoice_creation: { enabled: true, invoice_data: { description: `Foyo · ${m.name}`, footer: "Foyo · chezfoyo.fr · contact@chezfoyo.fr", metadata: META } },
      custom_text: { submit: { message: m.kit === false ? MSG_MEUBLE.replace(" Meuble livré en kit avec notice.", "") : MSG_MEUBLE } },
      payment_intent_data: { description: `Foyo · ${m.name}`, metadata: { ...META, foyo: m.id } },
      metadata: { ...META, foyo: m.id },
    });
    if (l) api("POST", "payment_links/" + l.id, { active: false });
    l = st.links[m.id] = { id: link.id, url: link.url, sig }; save();
    console.log("lien :", m.name, link.url);
  }
  BUY[m.id] = l.url;
}

/* 2 ter. Offre de bienvenue (seo/cadeaux.json) : un produit et un prix Stripe à 0,50 € par cadeau, SANS lien de paiement :
   ils ne se vendent que par le paiement intégré, qui vérifie que c'est la première commande du client (paiement/worker.js). */
const CJ = JSON.parse(fs.readFileSync(path.join(__dirname, "cadeaux.json"), "utf8"));
if (CJ.actif) for (const m of CJ.items) {
  let s = st.products[m.id];
  if (!s) {
    const pr = api("POST", "products", { name: m.name + " (offre de bienvenue)", description: m.desc, images: [SITE + "/img/cadeaux/" + m.img + ".webp"], metadata: { ...META, foyo_id: m.id, rayon: "bienvenue" }, shippable: true });
    s = st.products[m.id] = { product: pr.id }; save(); console.log("produit créé :", m.name);
  }
  /* Nom, description et photo tenus à jour dans Stripe (ils apparaissent sur la page de paiement et la facture) */
  const sigP = JSON.stringify([m.name, m.desc, m.img]);
  if (s.sig !== sigP) { api("POST", "products/" + s.product, { name: m.name + " (offre de bienvenue)", description: m.desc, images: [SITE + "/img/cadeaux/" + m.img + ".webp"] }); s.sig = sigP; save(); console.log("fiche Stripe à jour :", m.name); }
  const amount = Math.round(CJ.prix * 100);
  if (s.amount !== amount) {
    const price = api("POST", "prices", { product: s.product, currency: "eur", unit_amount: amount, metadata: { ...META, foyo_id: m.id } });
    api("POST", "products/" + s.product, { default_price: price.id });
    if (s.price) api("POST", "prices/" + s.price, { active: false });
    Object.assign(s, { price: price.id, amount }); save(); console.log("prix :", m.name, CJ.prix, "€");
  }
}

/* 3. Retire les liens qui ne correspondent plus à rien (produit ou pack supprimé) */
for (const [key, l] of Object.entries(st.links)) if (!BUY[key]) { api("POST", "payment_links/" + l.id, { active: false }); delete st.links[key]; console.log("lien désactivé :", key); }

save();
const f = path.join(ROOT, "index.html");
const html = fs.readFileSync(f, "utf8");
const line = `const BUY=${JSON.stringify(BUY)}; /* liens de paiement Stripe, écrits par seo/stripe.js */`;
const out = /^const BUY=.*$/m.test(html) ? html.replace(/^const BUY=.*$/m, line) : html.replace(/^(const PACKS_ETU=)/m, line + "\n$1");
fs.writeFileSync(f, out);
/* 4. Catalogue autorisé du service de paiement intégré (paiement/worker.js) */
const W = path.join(ROOT, "paiement", "worker.js");
const PRIX = Object.fromEntries(P.map((p) => [p.id, { price: st.products[p.id].price, name: full(p), install: !noInstall(p), img: IMG[p.id] ? IMG[p.id].u : "", amount: st.products[p.id].amount }]));
/* img : vignette JPEG 160 px de l'e-mail de confirmation (img/meubles/mail/, créée par seo/vignettes-mail.py) */
for (const m of MEUBLES) PRIX[m.id] = { price: st.products[m.id].price, name: m.name, install: false, meuble: true, ...(m.kit === false ? { kit: false } : {}), img: `img/meubles/mail/${m.id}.jpg`, amount: st.products[m.id].amount };
/* cadeau : produit de l'offre de bienvenue (un seul, première commande, compte obligatoire).
   fini : offre arrêtée ("actif": false dans cadeaux.json), refusé au paiement ; gardé ici pour afficher les anciennes commandes */
for (const m of CJ.items) PRIX[m.id] = { price: st.products[m.id].price, name: m.name + " (offre de bienvenue)", install: false, meuble: true, kit: false, cadeau: true, ...(CJ.actif ? {} : { fini: true }), img: `img/cadeaux/mail/${m.img}.jpg`, amount: st.products[m.id].amount };
fs.writeFileSync(W, fs.readFileSync(W, "utf8").replace(/\/\*PRIX\*\/.*\/\*\/PRIX\*\//, `/*PRIX*/const PRIX = ${JSON.stringify(PRIX)};/*/PRIX*/`));
console.log(`${Object.keys(BUY).length} liens de paiement à jour.`);
