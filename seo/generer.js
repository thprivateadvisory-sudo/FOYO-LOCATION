/* Génère les pages de référencement de chezfoyo.fr à partir du catalogue de index.html :
   une page par catégorie (/location-xxx/), une page par produit (/location/xxx/) et sitemap.xml.
   À relancer après chaque modification du catalogue ou des prix :  node seo/generer.js  */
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
    if (ch === '"' || ch === "'" || ch === "`") q = ch;
    else if (ch === "{" || ch === "[") depth++;
    else if ((ch === "}" || ch === "]") && --depth === 0) break;
  }
  return Function("return (" + html.slice(start + name.length + 7, i + 1) + ")")();
};
const P = grab("P"), COEF = grab("COEF"), RES = grab("RES"), CAT = grab("CAT"), IMG = grab("IMG"), COL = grab("COL");
const monthly = (price, d) => Math.ceil(price * COEF[d] * 100) / 100;
const eur = (v) => { const r = Math.round(v * 100) / 100; return r.toLocaleString("fr-FR", { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 }).replace(/ | /g, " ") + " €"; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const TODAY = new Date().toISOString().slice(0, 10);
const NOINSTALL = ["phone", "console", "pc", "aspirateur"];

/* --- Catégories : textes rédigés pour chaque recherche visée --- */
const CATS = [
  { slug: "location-telephone", cats: ["phone"], nav: "Téléphones",
    title: "Location de téléphone avec option d'achat : iPhone, Samsung, Pixel",
    h1: "Location de smartphone avec option d'achat",
    lead: "iPhone, Samsung Galaxy, Google Pixel ou Xiaomi : prenez un téléphone neuf dès aujourd'hui et payez-le par mois. À la fin du contrat, il est à vous si vous le souhaitez.",
    body: [
      ["Pourquoi louer son téléphone plutôt que l'acheter ?", "Un smartphone récent coûte souvent entre 400 et 1 300 €. Avec la location avec option d'achat, vous étalez ce montant sur 12, 24 ou 36 mois, sans apport : seul le premier loyer est prélevé à la signature. Vous savez dès le départ combien vous paierez au total et combien il faudra régler pour garder le téléphone."],
      ["Un téléphone neuf, livré chez vous", "Tous nos téléphones sont neufs, débloqués tous opérateurs et livrés à domicile. Les pannes sont couvertes pendant toute la durée du contrat : nous réparons ou remplaçons l'appareil."],
      ["Quel modèle choisir ?", "Pour la photo et la fluidité, l'iPhone 16 Pro et le Galaxy S25 sont au sommet. Pour un petit budget mensuel, le Galaxy A56 et le Redmi Note 14 Pro offrent un grand écran et une très bonne autonomie. Le conseiller Foyo vous aide à comparer, à toute heure."]],
  },
  { slug: "location-television", cats: ["tv"], nav: "Télévisions",
    title: "Location TV 4K, OLED et QLED avec option d'achat",
    h1: "Location de télévision 4K avec option d'achat",
    lead: "Samsung, LG, Sony, TCL, Hisense : une TV 4K de 43 à 65 pouces, livrée et installée, à payer par mois. À la fin, vous la gardez pour un petit montant fixé dès le départ.",
    body: [
      ["Quelle taille de TV pour votre salon ?", "Comptez environ 1,5 fois la diagonale entre l'écran et le canapé : une 43 pouces convient à 1,6 m, une 55 pouces à 2,1 m, une 65 pouces à 2,5 m. En studio ou en chambre, une 43 ou 50 pouces suffit largement."],
      ["Une TV adaptée à la PS5 ou à la Xbox", "Pour jouer en 4K à 120 images par seconde, choisissez un modèle 120 Hz ou 144 Hz avec HDMI 2.1, signalé par le badge « Jeu ». La TCL QLED 144 Hz est la plus abordable, la LG OLED série C est la référence des joueurs."],
      ["Livrée, installée, réglée", "Nous livrons la veille de votre arrivée si vous emménagez, installons la TV et reprenons l'ancienne le même jour. Les pannes sont couvertes pendant tout le contrat."]],
  },
  { slug: "location-console", cats: ["console"], nav: "Consoles",
    title: "Location console PS5, Xbox Series X et Switch 2 avec option d'achat",
    h1: "Location de console de jeux avec option d'achat",
    lead: "PS5 Slim, PS5 Pro, Xbox Series X ou Nintendo Switch 2 : jouez tout de suite et payez par mois. À la fin du contrat, la console est à vous si vous le voulez.",
    body: [
      ["PS5, Xbox ou Switch 2 ?", "La PS5 Slim est le meilleur choix pour les grandes exclusivités Sony. La PS5 Pro affine l'image en 4K pour ceux qui ont une TV haut de gamme. La Xbox Series X brille avec le Game Pass, et la Switch 2 se joue aussi bien au salon qu'en déplacement."],
      ["Associez-la à la bonne TV", "Une console récente donne le meilleur d'elle-même sur une TV 120 Hz avec HDMI 2.1. Vous pouvez louer les deux dans la même commande."],
      ["Sans apport, pannes couvertes", "Seul le premier loyer est prélevé à la signature. Si la console tombe en panne pendant le contrat, nous la réparons ou la remplaçons."]],
  },
  { slug: "location-ordinateur-portable", cats: ["pc"], nav: "Ordinateurs",
    title: "Location d'ordinateur portable avec option d'achat : MacBook, Lenovo",
    h1: "Location d'ordinateur portable avec option d'achat",
    lead: "MacBook Air ou PC portable Lenovo : un ordinateur neuf pour les études, le télétravail ou la maison, payé par mois et à vous à la fin si vous le souhaitez.",
    body: [
      ["Mac ou PC ?", "Le MacBook Air est silencieux, léger et tient près de 18 heures sur batterie. Le Lenovo IdeaPad 15 pouces offre un grand écran et 16 Go de mémoire pour un loyer plus doux, idéal pour la bureautique et les études."],
      ["Un budget maîtrisé", "Pas d'apport : seul le premier loyer est prélevé à la signature. Le coût total et le prix pour garder l'ordinateur sont affichés avant de vous engager."]],
  },
  { slug: "location-electromenager", cats: ["frigo", "lavelinge", "sechelinge", "lavevaisselle", "cuisson", "four", "microondes", "aspirateur"], nav: "Électroménager", hub: true,
    title: "Location d'électroménager avec option d'achat, livré et installé",
    h1: "Location d'électroménager avec option d'achat",
    lead: "Réfrigérateur, lave-linge, lave-vaisselle, four, plaque, micro-ondes, aspirateur : équipez votre logement sans avancer le prix, avec livraison, installation et reprise de l'ancien appareil.",
    body: [
      ["Idéal pour un emménagement", "Vous emménagez et le logement est vide ? Choisissez votre date d'arrivée : nous livrons et branchons tout la veille. Vous entrez dans un logement prêt à vivre, sans courir les magasins ni louer de camion."],
      ["Comment fonctionne la location avec option d'achat ?", "Vous payez une mensualité fixe pendant 12, 24 ou 36 mois. À la fin, vous gardez l'appareil en réglant un dernier montant fixé dès la signature, vous le rendez, ou vous passez à un modèle récent. Les pannes sont couvertes pendant toute la durée du contrat."],
      ["Des marques reconnues", "Bosch, Samsung, LG, Whirlpool, Beko, Dyson : nous ne proposons que des appareils neufs de marques connues, avec leur classe énergétique indiquée."]],
  },
  { slug: "location-refrigerateur", cats: ["frigo"], nav: "Réfrigérateurs", parent: "location-electromenager",
    title: "Location de réfrigérateur avec option d'achat, livré et installé",
    h1: "Location de réfrigérateur avec option d'achat",
    lead: "Combiné ou américain, de 300 à 635 litres : un réfrigérateur neuf livré, installé et branché, à payer par mois.",
    body: [
      ["Quelle capacité choisir ?", "Comptez environ 150 litres pour une personne et 100 litres par personne en plus. Un combiné 300 L suffit pour un couple, un 390 L pour une famille de 3 ou 4, et un américain 635 L pour les grandes familles."],
      ["Livraison, installation et reprise", "Nous installons le réfrigérateur et reprenons l'ancien le même jour pour qu'il soit recyclé. Les pannes sont couvertes pendant tout le contrat."]],
  },
  { slug: "location-lave-linge", cats: ["lavelinge", "sechelinge"], nav: "Lave-linge", parent: "location-electromenager",
    title: "Location de lave-linge et sèche-linge avec option d'achat",
    h1: "Location de lave-linge et sèche-linge avec option d'achat",
    lead: "Lave-linge 8 à 10 kg, lave-linge séchant ou sèche-linge pompe à chaleur : livré, raccordé et prêt à tourner, payé par mois.",
    body: [
      ["Quelle capacité pour votre foyer ?", "Un 8 kg convient à 1 ou 2 personnes, un 9 kg à une famille de 3 ou 4, et un 10 kg aux grandes familles. Pas de place pour deux appareils ? Le lave-linge séchant fait les deux."],
      ["Raccordé le jour de la livraison", "Nous branchons l'arrivée et l'évacuation d'eau, vérifions le fonctionnement et reprenons l'ancien appareil. Les pannes sont couvertes pendant toute la durée du contrat."]],
  },
  { slug: "location-lave-vaisselle", cats: ["lavevaisselle"], nav: "Lave-vaisselle", parent: "location-electromenager",
    title: "Location de lave-vaisselle avec option d'achat, livré et installé",
    h1: "Location de lave-vaisselle avec option d'achat",
    lead: "Un lave-vaisselle 13 ou 14 couverts, silencieux, livré et raccordé, à payer par mois.",
    body: [
      ["13 ou 14 couverts ?", "Les deux conviennent à une famille. Le modèle Bosch 14 couverts est plus silencieux (42 dB), classé B et se pilote depuis le téléphone."],
      ["Installation comprise", "Nous raccordons l'appareil à l'arrivée d'eau et à l'évacuation et reprenons l'ancien le même jour."]],
  },
  { slug: "location-four-plaque-micro-ondes", cats: ["cuisson", "four", "microondes"], nav: "Cuisson", parent: "location-electromenager",
    title: "Location de four, plaque induction et micro-ondes avec option d'achat",
    h1: "Location de four, plaque de cuisson et micro-ondes",
    lead: "Plaque induction, four multifonction ou vapeur, micro-ondes grill ou combiné : équipez votre cuisine et payez par mois.",
    body: [
      ["Équiper une cuisine vide", "Pour cuisiner au quotidien, une plaque induction et un micro-ondes suffisent souvent. Ajoutez un four multifonction à pyrolyse si vous aimez les plats mijotés et les gâteaux, ou un four vapeur pour une cuisine plus saine."],
      ["Installation par nos soins", "Les plaques et fours sont installés et branchés à la livraison. Les pannes sont couvertes pendant toute la durée du contrat."]],
  },
];

const FAQ = [
  ["Est-ce que je dois rendre l'appareil à la fin ?", "Non. Foyo est une location avec option d'achat : vous payez l'appareil en mensualités, et à la fin vous le gardez en réglant un dernier petit montant, fixé dès la signature (par exemple 3 % du prix sur 36 mois). Le rendre reste possible si vous le souhaitez, mais ce n'est jamais une obligation."],
  ["Qui peut louer chez Foyo ?", "Toute personne majeure résidant en France métropolitaine, avec une pièce d'identité valide et un compte bancaire en France pour les prélèvements. Le dossier est étudié par notre partenaire financier, qui peut l'accepter ou le refuser."],
  ["Que se passe-t-il si un appareil tombe en panne ?", "Les pannes sont couvertes pendant toute la durée du contrat. Nous réparons ou remplaçons l'appareil, déplacement compris."],
  ["Puis-je racheter avant la fin du contrat ?", "Oui. Le montant restant dû est indiqué dans votre espace client et vous pouvez solder à tout moment."],
];

/* --- Produits --- */
const full = (p) => p.name.startsWith(p.brand) ? p.name : p.brand + " " + p.name;
const prodSlug = (p) => slug(full(p));
const prodUrl = (p) => `/location/${prodSlug(p)}/`;
const imgOf = (p) => (IMG[p.id] && IMG[p.id].u) || null;
const catOf = (p) => CATS.find((c) => !c.hub && c.cats.includes(p.cat)) || CATS.find((c) => c.cats.includes(p.cat));
const from = (p) => monthly(p.price, 36);

/* --- Gabarit commun --- */
const LOGO = "/img/logo-foyo.png";
const head = ({ title, desc, url, image, ld }) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Foyo">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}${image || "/img/og-foyo.jpg"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#101A2C">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/pages.css">
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n")}
</head>
<body>
<header class="top"><div class="wrap"><a href="/" aria-label="Foyo, accueil"><img src="${LOGO}" alt="Foyo" width="67" height="30"></a>
<nav aria-label="Navigation principale">${CATS.filter((c) => !c.parent).map((c) => `<a href="/${c.slug}/">${c.nav}</a>`).join("")}<a class="btn btn-blue cta" href="/#packs">Composer mon pack</a></nav></div></header>
<main>`;

const crumbs = (items) => `<nav class="crumbs wrap" aria-label="Fil d'Ariane"><ol>${items.map(([n, u], i) => i < items.length - 1 ? `<li><a href="${u}">${esc(n)}</a></li>` : `<li aria-current="page">${esc(n)}</li>`).join("")}</ol></nav>`;
const crumbsLd = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITE + u })) });

const perks = (cats) => `<ul class="perks"><li>Sans apport</li><li>Livraison${cats.every((c) => NOINSTALL.includes(c)) ? "" : " et installation"} comprises</li><li>Pannes couvertes tout le contrat</li><li>À vous à la fin si vous le voulez</li></ul>`;

const faqBlock = () => `<section class="s"><div class="wrap"><h2>Questions fréquentes</h2><div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>`;

const foot = () => `</main>
<section class="final"><div class="wrap"><h2>Votre logement équipé, livré la veille de votre arrivée.</h2><a class="btn btn-blue" href="/#packs">Composer mon pack</a></div></section>
<footer class="ft"><div class="wrap">
<div class="cols">
<div><h4>Location par catégorie</h4><ul>${CATS.filter((c) => !c.parent).map((c) => `<li><a href="/${c.slug}/">${esc(c.h1.replace(/ avec option d'achat/, ""))}</a></li>`).join("")}</ul></div>
<div><h4>Électroménager</h4><ul>${CATS.filter((c) => c.parent).map((c) => `<li><a href="/${c.slug}/">${esc(c.h1.replace(/ avec option d'achat/, ""))}</a></li>`).join("")}</ul></div>
<div><h4>Foyo</h4><ul><li><a href="/#packs">Packs déménagement</a></li><li><a href="/#fonctionnement">Comment ça marche</a></li><li><a href="/#questions">Questions fréquentes</a></li><li><a href="/#aide">Service client</a></li></ul></div>
</div>
<div class="legal"><p class="warn">Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.</p>
<p>Location avec option d'achat sous réserve d'acceptation de votre dossier par notre partenaire financier. Mensualités indiquées hors assurance facultative, calculées sur la base du prix de l'appareil neuf. Vous disposez d'un délai de rétractation de 14 jours.</p>
<p>Photos des produits : © leurs marques respectives. Photos non contractuelles. Foyo est une marque du Groupe Cohesif.</p></div>
</div></footer>
</body>
</html>
`;

const card = (p) => { const u = imgOf(p);
  return `<article class="prod"><a href="${prodUrl(p)}"><div class="pic">${u ? `<img src="/${u.replace("img/", "img/sm/")}" alt="${esc(full(p))}" loading="lazy" decoding="async" width="800" height="600">` : ""}</div>
<div class="b"><div class="br">${esc(p.brand)}</div><h3>${esc(p.name)}</h3><p class="sp">${esc(p.spec)}</p><p class="pr">dès <b class="num">${eur(from(p))}</b> <small>/mois sur 36 mois</small></p></div></a></article>`; };

const write = (url, content) => { const f = path.join(ROOT, url, "index.html"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const urls = [["/", "1.0"]];

/* --- Pages catégories --- */
for (const c of CATS) {
  const items = P.filter((p) => c.cats.includes(p.cat));
  const min = Math.min(...items.map(from));
  const url = `/${c.slug}/`;
  const trail = [["Accueil", "/"], ...(c.parent ? [[CATS.find((x) => x.slug === c.parent).nav, `/${c.parent}/`]] : []), [c.nav, url]];
  const desc = `${c.h1} : dès ${eur(min)}/mois, sans apport. Livraison${c.cats.every((x) => NOINSTALL.includes(x)) ? "" : " et installation"} comprises, pannes couvertes, à vous à la fin.`;
  const ld = [crumbsLd(trail), { "@context": "https://schema.org", "@type": "ItemList", name: c.h1, itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + prodUrl(p), name: full(p) })) }];
  const subs = c.hub ? CATS.filter((x) => x.parent === c.slug) : [];
  const html = head({ title: c.title + " | Foyo", desc, url, image: imgOf(items[0]) ? "/" + imgOf(items[0]) : null, ld }) +
    crumbs(trail) +
    `<section class="hero"><div class="wrap"><h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p>${perks(c.cats)}</div></section>` +
    (subs.length ? `<section class="s w"><div class="wrap"><h2>Choisissez un type d'appareil</h2><ul class="cats">${subs.map((x) => `<li><a href="/${x.slug}/">${esc(x.nav)}</a></li>`).join("")}</ul></div></section>` : "") +
    `<section class="s${subs.length ? "" : " w"}"><div class="wrap"><h2>${items.length} modèle${items.length > 1 ? "s" : ""} disponible${items.length > 1 ? "s" : ""}, dès ${eur(min)} par mois</h2><div class="grid">${items.map(card).join("")}</div></div></section>` +
    `<section class="s w"><div class="wrap prose">${c.body.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join("")}</div></section>` +
    faqBlock() + foot();
  write(url, html); urls.push([url, c.parent ? "0.7" : "0.8"]);
}

/* --- Pages produits --- */
for (const p of P) {
  const c = catOf(p), url = prodUrl(p), u = imgOf(p), name = full(p);
  const cols = COL[p.id] || [];
  const trail = [["Accueil", "/"], ...(c.parent ? [[CATS.find((x) => x.slug === c.parent).nav, `/${c.parent}/`]] : []), [c.nav, `/${c.slug}/`], [name, url]];
  const rows = [12, 24, 36].map((d) => { const m = monthly(p.price, d), tot = Math.round(m * d), r = Math.round(p.price * RES[d]); return { d, m, tot, r }; });
  const m36 = rows[2].m;
  const specs = [["Marque", p.brand], ["Modèle", p.name], ["Catégorie", CAT[p.cat]], ["Format", p.dim.replace(/"$/, " pouces")]];
  if (p.cat === "tv") specs.push(["Fréquence d'affichage", p.hz + " Hz"], ["Adaptée aux consoles", p.gaming ? "Oui, 4K 120 Hz" : "Non"]);
  specs.push(["Points forts", p.spec]);
  if (cols.length) specs.push(["Coloris disponibles", cols.map((x) => x[0]).join(", ")]);
  specs.push(["Prix de l'appareil neuf", eur(p.price)]);
  const sim = P.filter((x) => x.cat === p.cat && x.id !== p.id).concat(P.filter((x) => c.cats.includes(x.cat) && x.cat !== p.cat)).slice(0, 4);
  const title = `Location ${name} dès ${eur(m36)}/mois | Foyo`;
  const desc = `Louez ${name} dès ${eur(m36)}/mois sur 36 mois, sans apport. Livraison${NOINSTALL.includes(p.cat) ? "" : " et installation"} comprises, pannes couvertes, à vous à la fin.`;
  const ld = [crumbsLd(trail)];
  const html = head({ title, desc, url, image: u ? "/" + u : null, ld }) +
    crumbs(trail) +
    `<div class="wrap pmain"><div class="pimg">${u ? `<img src="/${u}" alt="${esc(name)}" width="1600" height="1600" fetchpriority="high">` : ""}</div>
<div class="pbuy"><div class="br">${esc(p.brand)}</div><h1>Location ${esc(p.name)}</h1><p class="sp">${esc(p.spec)}.</p>
<span class="big num">${eur(m36)}</span><span>par mois pendant 36 mois, ou ${eur(rows[0].m)} par mois sur 12 mois</span>
${perks([p.cat])}
<div class="cta"><a class="btn btn-blue" href="/#produit/${p.id}">Louer ce modèle</a><a class="btn btn-line" href="/${c.slug}/">Voir les autres modèles</a></div>
<p class="fine">Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager. Sous réserve d'acceptation de votre dossier.</p></div></div>
<section class="s w"><div class="wrap"><h2>Combien coûte ${esc(name)} en location ?</h2>
<div class="tw"><table class="num"><thead><tr><th>Durée</th><th>Mensualité</th><th>Total des loyers</th><th>Pour le garder à la fin</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.d} mois</td><td>${eur(r.m)}</td><td>${eur(r.tot)}</td><td>${eur(r.r)}</td></tr>`).join("")}</tbody></table></div>
<p class="fine">Prix de l'appareil neuf : ${eur(p.price)}. Mensualités hors assurance facultative. À la fin du contrat, vous choisissez : vous le gardez en réglant le montant indiqué, vous le rendez sans rien payer de plus, ou vous passez à un modèle récent.</p></div></section>
<section class="s"><div class="wrap"><h2>Caractéristiques</h2><div class="tw"><table><tbody>${specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table></div></div></section>
${sim.length ? `<section class="s w"><div class="wrap"><h2>Vous pourriez aussi louer</h2><div class="grid">${sim.map(card).join("")}</div></div></section>` : ""}` +
    faqBlock() + foot();
  write(url, html); urls.push([url, "0.6"]);
}

/* --- Sitemap --- */
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, pr]) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><priority>${pr}</priority></url>`).join("\n")}
</urlset>
`);
console.log(`${CATS.length} pages catégories, ${P.length} pages produits, sitemap de ${urls.length} adresses.`);
