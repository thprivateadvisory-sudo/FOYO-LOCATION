/* Génère les pages de référencement de chezfoyo.fr à partir du catalogue de index.html :
   une page par catégorie (/location-xxx/), une page par produit (/location/xxx/) et sitemap.xml.
   À relancer après chaque modification du catalogue ou des prix :  node seo/generer.js  */
const { fs, path, ROOT, SITE, html, grab, P, COEF, RES, CAT, IMG, COL, monthly, PACKS, PACKS_ETU, CONFIG: CONF, BUY, eur, esc, slug, TODAY, NOINSTALL } = require("./catalogue.js");
const LOA = !!CONF.LOA; // false : achat comptant et Klarna en avant, location « bientôt » (CONFIG.LOA dans index.html)
const KLARNA = "En une fois, ou en 3 ou 4 fois avec Klarna ou Scalapay";
const payLink = (ids) => `/#paiement/${ids.join(",")}`;
const soonPill = (m) => `<span class="soon-pill"><b>Bientôt disponible</b> · location avec option d’achat dès ${eur(m)}/mois</span>`;
const buyOf = (ids) => { if (ids.length === 1) return BUY[ids[0]] || null; const k = [...ids].sort().join();
  for (const [f, F] of Object.entries(PACKS)) for (let i = 0; i < F.list.length; i++) if ([...F.list[i][3]].sort().join() === k) return BUY[f + ":" + i] || null;
  for (let i = 0; i < PACKS_ETU.length; i++) if ([...PACKS_ETU[i][2]].sort().join() === k) return BUY["etu:" + i] || null; return null; };

/* --- Catégories : textes rédigés pour chaque recherche visée --- */
const CATS = [
  { slug: "location-telephone", quip: "L’écran fissuré depuis deux ans, on en parle ?", cats: ["phone"], nav: "Téléphones",
    title: "Location de téléphone avec option d'achat : iPhone, Samsung, Pixel",
    h1: "Location de smartphone avec option d'achat",
    lead: "iPhone, Samsung Galaxy, Google Pixel ou Xiaomi : prenez un téléphone neuf dès aujourd'hui et payez-le par mois. À la fin du contrat, il est à vous si vous le souhaitez.",
    body: [
      ["Pourquoi louer son téléphone plutôt que l'acheter ?", "Un smartphone récent coûte souvent entre 400 et 1 300 €. Avec la location avec option d'achat, vous étalez ce montant sur 12, 24 ou 36 mois, sans apport : seul le premier loyer est prélevé à la signature. Vous savez dès le départ combien vous paierez au total et combien il faudra régler pour garder le téléphone."],
      ["Un téléphone neuf, livré chez vous", "Tous nos téléphones sont neufs, débloqués tous opérateurs et livrés à domicile. Les pannes sont couvertes pendant toute la durée du contrat : nous réparons ou remplaçons l'appareil."],
      ["Quel modèle choisir ?", "Pour la photo et la fluidité, l'iPhone 16 Pro et le Galaxy S25 sont au sommet. Pour un petit budget mensuel, le Galaxy A56 et le Redmi Note 14 Pro offrent un grand écran et une très bonne autonomie. Le conseiller Foyo vous aide à comparer, à toute heure."]],
  },
  { slug: "location-television", quip: "Le match sur un écran de 6 pouces, c’est terminé.", cats: ["tv"], nav: "Télévisions",
    title: "Location TV 4K, OLED et QLED avec option d'achat",
    h1: "Location de télévision 4K avec option d'achat",
    lead: "Samsung, LG, Sony, TCL, Hisense : une TV 4K de 43 à 65 pouces, livrée chez vous, à payer par mois. À la fin, vous la gardez pour un petit montant fixé dès le départ.",
    body: [
      ["Quelle taille de TV pour votre salon ?", "Comptez environ 1,5 fois la diagonale entre l'écran et le canapé : une 43 pouces convient à 1,6 m, une 55 pouces à 2,1 m, une 65 pouces à 2,5 m. En studio ou en chambre, une 43 ou 50 pouces suffit largement."],
      ["Une TV adaptée à la PS5 ou à la Xbox", "Pour jouer en 4K à 120 images par seconde, choisissez un modèle 120 Hz ou 144 Hz avec HDMI 2.1, signalé par le badge « Jeu ». La TCL QLED 144 Hz est la plus abordable, la LG OLED série C est la référence des joueurs."],
      ["Livrée la veille de votre arrivée", "Si vous emménagez, commandez au moins 15 jours avant : nous livrons la veille. Les pannes sont couvertes pendant tout le contrat."]],
  },
  { slug: "location-console", quip: "« Encore une partie. » On ne juge pas.", cats: ["console"], nav: "Consoles",
    title: "Location console PS5, Xbox Series X et Switch 2 avec option d'achat",
    h1: "Location de console de jeux avec option d'achat",
    lead: "PS5 Slim, PS5 Pro, Xbox Series X ou Nintendo Switch 2 : jouez tout de suite et payez par mois. À la fin du contrat, la console est à vous si vous le voulez.",
    body: [
      ["PS5, Xbox ou Switch 2 ?", "La PS5 Slim est le meilleur choix pour les grandes exclusivités Sony. La PS5 Pro affine l'image en 4K pour ceux qui ont une TV haut de gamme. La Xbox Series X brille avec le Game Pass, et la Switch 2 se joue aussi bien au salon qu'en déplacement."],
      ["Associez-la à la bonne TV", "Une console récente donne le meilleur d'elle-même sur une TV 120 Hz avec HDMI 2.1. Vous pouvez louer les deux dans la même commande."],
      ["Sans apport, pannes couvertes", "Seul le premier loyer est prélevé à la signature. Si la console tombe en panne pendant le contrat, nous la réparons ou la remplaçons."]],
  },
  { slug: "location-ordinateur-portable", quip: "Le ventilateur qui décolle à chaque onglet ouvert peut prendre sa retraite.", cats: ["pc"], nav: "Ordinateurs",
    title: "Location d'ordinateur portable avec option d'achat : MacBook, Lenovo",
    h1: "Location d'ordinateur portable avec option d'achat",
    lead: "MacBook Air ou PC portable Lenovo : un ordinateur neuf pour les études, le télétravail ou la maison, payé par mois et à vous à la fin si vous le souhaitez.",
    body: [
      ["Mac ou PC ?", "Le MacBook Air est silencieux, léger et tient près de 18 heures sur batterie. Le Lenovo IdeaPad 15 pouces offre un grand écran et 16 Go de mémoire pour un loyer plus doux, idéal pour la bureautique et les études."],
      ["Un budget maîtrisé", "Pas d'apport : seul le premier loyer est prélevé à la signature. Le coût total et le prix pour garder l'ordinateur sont affichés avant de vous engager."]],
  },
  { slug: "location-electromenager", quip: "Le premier soir, on veut un frigo. Pas une glacière.", cats: ["frigo", "lavelinge", "sechelinge", "lavevaisselle", "cuisson", "four", "microondes", "aspirateur"], nav: "Électroménager", hub: true,
    title: "Location d'électroménager avec option d'achat, livré chez vous",
    h1: "Location d'électroménager avec option d'achat",
    lead: "Réfrigérateur, lave-linge, lave-vaisselle, four, plaque, micro-ondes, aspirateur : équipez votre logement sans avancer le prix, livraison comprise.",
    body: [
      ["Idéal pour un emménagement", "Vous emménagez et le logement est vide ? Choisissez votre date d'arrivée : nous livrons tout la veille. Vous entrez dans un logement équipé, sans courir les magasins ni louer de camion."],
      ["Comment fonctionne la location avec option d'achat ?", "Vous payez une mensualité fixe pendant 12, 24 ou 36 mois. À la fin, vous gardez l'appareil en réglant un dernier montant fixé dès la signature, vous le rendez, ou vous passez à un modèle récent. Les pannes sont couvertes pendant toute la durée du contrat."],
      ["Des marques reconnues", "Bosch, Samsung, LG, Whirlpool, Beko, Dyson : nous ne proposons que des appareils neufs de marques connues, avec leur classe énergétique indiquée."]],
  },
  { slug: "location-refrigerateur", quip: "Un frigo vide, ça arrive. Pas de frigo du tout, c’est autre chose.", cats: ["frigo"], nav: "Réfrigérateurs", parent: "location-electromenager",
    title: "Location de réfrigérateur avec option d'achat, livré chez vous",
    h1: "Location de réfrigérateur avec option d'achat",
    lead: "Combiné ou américain, de 300 à 635 litres : un réfrigérateur neuf livré chez vous, à payer par mois.",
    body: [
      ["Quelle capacité choisir ?", "Comptez environ 150 litres pour une personne et 100 litres par personne en plus. Un combiné 300 L suffit pour un couple, un 390 L pour une famille de 3 ou 4, et un américain 635 L pour les grandes familles."],
      ["Livraison et reprise", "Votre réfrigérateur est livré à la date choisie. La reprise gratuite de l'ancien, pour qu'il soit recyclé, s'organise avec nous. Les pannes sont couvertes pendant tout le contrat."]],
  },
  { slug: "location-lave-linge", quip: "La laverie du dimanche soir, c’est fini.", cats: ["lavelinge", "sechelinge"], nav: "Lave-linge", parent: "location-electromenager",
    title: "Location de lave-linge et sèche-linge avec option d'achat",
    h1: "Location de lave-linge et sèche-linge avec option d'achat",
    lead: "Lave-linge 8 à 10 kg, lave-linge séchant ou sèche-linge pompe à chaleur : livré chez vous, payé par mois.",
    body: [
      ["Quelle capacité pour votre foyer ?", "Un 8 kg convient à 1 ou 2 personnes, un 9 kg à une famille de 3 ou 4, et un 10 kg aux grandes familles. Pas de place pour deux appareils ? Le lave-linge séchant fait les deux."],
      ["Livré à la date choisie", "Votre lave-linge arrive la veille de votre emménagement si vous commandez au moins 15 jours avant. Les pannes sont couvertes pendant toute la durée du contrat."]],
  },
  { slug: "location-lave-vaisselle", quip: "Qui fait la vaisselle ce soir ? Lui.", cats: ["lavevaisselle"], nav: "Lave-vaisselle", parent: "location-electromenager",
    title: "Location de lave-vaisselle avec option d'achat, livré chez vous",
    h1: "Location de lave-vaisselle avec option d'achat",
    lead: "Un lave-vaisselle 13 ou 14 couverts, silencieux, livré chez vous, à payer par mois.",
    body: [
      ["13 ou 14 couverts ?", "Les deux conviennent à une famille. Le modèle Bosch 14 couverts est plus silencieux (42 dB), classé B et se pilote depuis le téléphone."],
      ["Livraison comprise", "Le lave-vaisselle est livré à la date choisie, partout en France métropolitaine."]],
  },
  { slug: "location-four-plaque-micro-ondes", quip: "Les pâtes au micro-ondes, c’est un choix. Plus une obligation.", cats: ["cuisson", "four", "microondes"], nav: "Cuisson", parent: "location-electromenager",
    title: "Location de four, plaque induction et micro-ondes avec option d'achat",
    h1: "Location de four, plaque de cuisson et micro-ondes",
    lead: "Plaque induction, four multifonction ou vapeur, micro-ondes grill ou combiné : équipez votre cuisine et payez par mois.",
    body: [
      ["Équiper une cuisine vide", "Pour cuisiner au quotidien, une plaque induction et un micro-ondes suffisent souvent. Ajoutez un four multifonction à pyrolyse si vous aimez les plats mijotés et les gâteaux, ou un four vapeur pour une cuisine plus saine."],
      ["Livraison comprise", "Plaques, fours et micro-ondes sont livrés à la date choisie. Le raccordement électrique d'une plaque ou d'un four encastrable se confie à un électricien. Les pannes sont couvertes pendant toute la durée du contrat."]],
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
const LOGO = "/img/logo-foyo-h.webp";
/* Google coupe vers 60-65 caractères (titre) et 155-160 (description) */
const fitT = (t) => (t.length > 65 && t.endsWith(" | Foyo") ? t.slice(0, -7) : t);
const fitD = (d) => { d = String(d).replace(/\s+/g, " ").trim(); if (d.length <= 160) return d;
  const c = d.slice(0, 158), dot = c.lastIndexOf(". "); return dot > 90 ? c.slice(0, dot + 1) : c.slice(0, c.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…"; };
const head = ({ title, desc, url, image, ld }) => (title = fitT(title), desc = fitD(desc), `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<script src="/verrou.js"></script>
<script src="/compte.js" defer></script>
<script src="/avis.js" defer></script>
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
<link rel="preload" href="/fonts/sora.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/plus-jakarta-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="dns-prefetch" href="https://foyo-paiement.muddy-fog-dddb.workers.dev"><link rel="dns-prefetch" href="https://js.stripe.com">
<style>@font-face{font-family:"Sora";src:url(/fonts/sora.woff2) format("woff2");font-weight:100 800;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}@font-face{font-family:"Plus Jakarta Sans";src:url(/fonts/plus-jakarta-sans.woff2) format("woff2");font-weight:200 800;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}</style>
<link rel="stylesheet" href="/pages.css">
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join("\n")}
<script src="/recherche.js" defer></script>
</head>
<body>
<header class="top"><div class="wrap"><a href="/" aria-label="Foyo, accueil"><img src="${LOGO}" alt="Foyo" width="67" height="30"></a>
<nav aria-label="Navigation principale"><a href="/pack-demenagement/">Packs</a><a href="/meubles/">Meubles</a>${CATS.filter((c) => !c.parent).map((c) => `<a href="/${c.slug}/">${c.nav}</a>`).join("")}<a class="btn btn-blue cta" href="/#packs">Composer mon pack</a></nav></div></header>
${LOA ? "" : `<div class="soon"><div class="wrap">Achetez au prix affiché, en une fois ou <b>en 3 ou 4 fois avec Klarna ou Scalapay</b>. La location avec option d'achat arrive bientôt.</div></div>`}
<main>`);

const crumbs = (items) => `<nav class="crumbs wrap" aria-label="Fil d'Ariane"><ol>${items.map(([n, u], i) => i < items.length - 1 ? `<li><a href="${u}">${esc(n)}</a></li>` : `<li aria-current="page">${esc(n)}</li>`).join("")}</ol></nav>`;
const crumbsLd = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([n, u], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: SITE + u })) });

const perks = (cats) => LOA ? `<ul class="perks"><li>Sans apport</li><li>Livraison${cats.every((c) => NOINSTALL.includes(c)) ? " comprise" : " comprise"}</li><li>Pannes couvertes tout le contrat</li><li>À vous à la fin si vous le voulez</li></ul>`
  : `<ul class="perks"><li>Livraison${cats.every((c) => NOINSTALL.includes(c)) ? " comprise" : " comprise"}</li><li>En 3 ou 4 fois avec Klarna ou Scalapay</li><li>Neuf, garantie 2 ans</li><li>Location avec option d'achat bientôt</li></ul>`;

const faqBlock = () => `<section class="s"><div class="wrap"><h2>Questions fréquentes</h2><div class="faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>`;

const foot = () => `</main>
<section class="final"><div class="wrap"><h2>Votre logement équipé, livré la veille de votre arrivée.</h2><a class="btn btn-blue" href="/#packs">Composer mon pack</a></div></section>
<footer class="ft"><div class="wrap">
<div class="cols">
<div><p class="fh">Location par catégorie</p><ul>${CATS.filter((c) => !c.parent).map((c) => `<li><a href="/${c.slug}/">${esc(c.h1.replace(/ avec option d'achat/, ""))}</a></li>`).join("")}</ul></div>
<div><p class="fh">Électroménager</p><ul>${CATS.filter((c) => c.parent).map((c) => `<li><a href="/${c.slug}/">${esc(c.h1.replace(/ avec option d'achat/, ""))}</a></li>`).join("")}</ul></div>
<div><p class="fh">Foyo</p><ul><li><a href="/meubles/">Meubles livrés en 3 à 7 jours</a></li><li><a href="/vendre/">Vends ton produit</a></li><li><a href="/qui-sommes-nous/">Qui sommes-nous</a></li><li><a href="/pack-demenagement/">Packs déménagement</a></li><li><a href="/pack-demenagement-studio-t2/">Pack studio et T2</a></li><li><a href="/pack-demenagement-famille/">Pack famille et maison</a></li><li><a href="/pack-etudiant/">Pack rentrée étudiant</a></li><li><a href="/guides/">Guides emménagement</a></li><li><a href="/partenaires/">Partenaires</a></li><li><a href="/#fonctionnement">Comment ça marche</a></li><li><a href="/#questions">Questions fréquentes</a></li><li><a href="/#aide">Service client</a></li></ul></div>
</div>
<div class="pay-foot"><span class="pay-t">🔒 Paiement sécurisé</span><div class="pay-logos" aria-label="Moyens de paiement acceptés"><span class="pl"><img src="/img/paiement/visa.svg" alt="Visa" width="31" height="13" loading="lazy" decoding="async"></span><span class="pl"><img src="/img/paiement/mastercard.svg" alt="Mastercard" width="22" height="14" loading="lazy" decoding="async"></span><img class="pl-k" src="/img/paiement/applepay.svg" alt="Apple Pay" width="37" height="24" loading="lazy" decoding="async"><span class="pl"><img src="/img/paiement/googlepay.svg" alt="Google Pay" width="28" height="13" loading="lazy" decoding="async"></span><img class="pl-k" src="/img/paiement/klarna.svg" alt="Klarna" width="57" height="24" loading="lazy" decoding="async"><span class="pl"><img src="/img/paiement/scalapay.png" alt="Scalapay" width="62" height="12" loading="lazy" decoding="async"></span></div></div>
<div class="legal"><p class="warn">Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.</p>
<p>Location avec option d'achat sous réserve d'acceptation de votre dossier par notre partenaire financier. Mensualités indiquées hors assurance facultative, calculées sur la base du prix de l'appareil neuf. Vous disposez d'un délai de rétractation de 14 jours.</p>
<p>Contact : <a href="mailto:contact@chezfoyo.fr">contact@chezfoyo.fr</a></p>
<p>Photos des produits : © leurs marques respectives. Photos non contractuelles. © Foyo.</p></div>
</div></footer>
</body>
</html>
`;

const card = (p) => { const u = imgOf(p);
  return `<article class="prod"><a href="${prodUrl(p)}"><div class="pic">${u ? `<img src="/${u.replace("img/", "img/sm/").replace(/\.jpg$/, ".webp")}" srcset="/${u.replace("img/", "img/xs/").replace(/\.jpg$/, ".webp")} 400w, /${u.replace("img/", "img/sm/").replace(/\.jpg$/, ".webp")} 800w" sizes="(min-width:1000px) 300px, 50vw" alt="${esc(full(p))}" loading="lazy" decoding="async" width="800" height="600">` : ""}</div>
<div class="b"><div class="br">${esc(p.brand)}</div><h3>${esc(p.name)}</h3><p class="sp">${esc(p.spec)}</p>${p.dl ? `<p class="sp" style="color:#9A4A06;font-weight:700">Livraison jusqu’à 2 semaines</p>` : ""}${LOA ? `<p class="pr">dès <b class="num">${eur(from(p))}</b> <small>/mois sur 36 mois</small></p>` : `<p class="pr"><b class="num">${eur(p.price)}</b> <small>livraison comprise</small></p>${soonPill(from(p))}`}</div></a></article>`; };

const SOON = [["Vous pourriez aussi louer", "Vous aimerez aussi"], ["à payer par mois", "à payer en une fois ou en 3 ou 4 fois"], ["et payez par mois", "et payez en une fois ou en 3 ou 4 fois"], ["Vous payez par mois, sans apport.", "Vous payez en une fois, ou en 3 ou 4 fois avec Klarna ou Scalapay."], ["et vous payez par mois, sans apport.", "et vous payez en une fois, ou en 3 ou 4 fois avec Klarna ou Scalapay."], ["que vous payez par mois. À la fin du contrat, tout est à vous.", "que vous payez en une fois ou en 3 ou 4 fois, et bientôt par mois."], ["payé par mois et sans apport", "payé en une fois ou en 3 ou 4 fois"], ["payé par mois, sans apport", "payé en une fois ou en 3 ou 4 fois"]];
const write = (url, content) => { if (!LOA) for (const [a, b] of SOON) content = content.split(a).join(b); const f = path.join(ROOT, url, "index.html"); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const urls = [["/", "1.0"]];

/* Produit épuisé affiché sur la page Consoles (sans achat) */
const SOLD_CARD = `<article class="prod sold"><a href="mailto:contact@chezfoyo.fr?subject=${encodeURIComponent("Prévenez-moi : GTA VI")}"><div class="pic" style="position:relative"><img src="/img/sm/gta6.webp" alt="GTA VI PS5 et Xbox Series, épuisé" loading="lazy" decoding="async" width="800" height="640" style="filter:grayscale(.55);opacity:.75"><span class="sold-stamp">Épuisé</span></div>
<div class="b"><div class="br">Rockstar Games</div><h3>GTA VI · PS5 et Xbox Series</h3><p class="pr"><b class="num">40 €</b> <small style="color:#D33A1C">rupture de stock</small></p><p class="sold-joke">Il était là. À 40 €. Il est parti.<small>Moralité : la prochaine fois, on commande avant de « réfléchir encore un peu ».</small></p><p class="sp" style="margin-top:6px;text-decoration:underline">Prévenez-moi s’il revient</p></div></a></article>`;

/* --- Articles de la boutique (seo/meubles.json) proposés aussi sur les pages Télévisions, Électroménager et Cuisson --- */
const BOUTIQUE = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8")).items.filter((m) => !m.draft && m.price);
const boutiqueBlock = (c) => { const cat = c.cats.includes("tv") ? "tv-son" : c.hub ? "electromenager" : null, list = BOUTIQUE.filter((m) => cat && m.cat === cat); if (!list.length) return "";
  return `<section class="s"><div class="wrap"><h2>Petits prix, livraison offerte en 3 à 7 jours ouvrés</h2><div class="grid">${list.map((m) => `<article class="prod"><a href="/meubles/${m.id}/"><div class="pic"><img src="/img/meubles/sm/${m.img[0]}" srcset="/img/meubles/xs/${m.img[0]} 320w, /img/meubles/sm/${m.img[0]} 600w" sizes="(min-width:1000px) 300px, 50vw" alt="${esc(m.name)}" loading="lazy" decoding="async" width="600" height="600"></div>
<div class="b"><h3>${esc(m.name)}</h3><p class="sp">${esc(m.tag)}</p><p class="pr"><b class="num">${eur(m.price)}</b> <small>livraison offerte</small></p></div></a></article>`).join("")}</div></div></section>`; };

/* --- Pages catégories --- */
for (const c of CATS) {
  const items = P.filter((p) => c.cats.includes(p.cat));
  const min = Math.min(...items.map(from));
  const url = `/${c.slug}/`;
  const trail = [["Accueil", "/"], ...(c.parent ? [[CATS.find((x) => x.slug === c.parent).nav, `/${c.parent}/`]] : []), [c.nav, url]];
  const desc = !LOA ? `${c.h1.replace(/ avec option d'achat/, "")} : appareils neufs dès ${eur(Math.min(...items.map((p) => p.price)))}, livraison${c.cats.every((x) => NOINSTALL.includes(x)) ? " comprise" : " comprise"}, en 3 ou 4 fois avec Klarna ou Scalapay. Location avec option d'achat bientôt.` : `${c.h1} : dès ${eur(min)}/mois, sans apport. Livraison${c.cats.every((x) => NOINSTALL.includes(x)) ? " comprise" : " comprise"}, pannes couvertes, à vous à la fin.`;
  const ld = [crumbsLd(trail), { "@context": "https://schema.org", "@type": "ItemList", name: c.h1, itemListElement: items.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + prodUrl(p), name: full(p) })) }];
  const subs = c.hub ? CATS.filter((x) => x.parent === c.slug) : [];
  const html = head({ title: c.title + " | Foyo", desc, url, image: imgOf(items[0]) ? "/" + imgOf(items[0]) : null, ld }) +
    crumbs(trail) +
    `<section class="hero"><div class="wrap"><p class="kick">${esc(c.quip)}</p><h1>${esc(c.h1)}</h1><p class="lead">${esc(c.lead)}</p>${perks(c.cats)}</div></section>` +
    (subs.length ? `<section class="s w"><div class="wrap"><h2>Choisissez un type d'appareil</h2><ul class="cats">${subs.map((x) => `<li><a href="/${x.slug}/">${esc(x.nav)}</a></li>`).join("")}</ul></div></section>` : "") +
    `<section class="s${subs.length ? "" : " w"}"><div class="wrap"><h2>${items.length} modèle${items.length > 1 ? "s" : ""} disponible${items.length > 1 ? "s" : ""}, dès ${LOA ? eur(min) + " par mois" : eur(Math.min(...items.map((p) => p.price)))}</h2><div class="grid">${items.map(card).join("")}${c.cats.includes("console") ? SOLD_CARD : ""}</div></div></section>` +
    boutiqueBlock(c) + `<section class="s w"><div class="wrap prose">${c.body.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join("")}</div></section>` +
    faqBlock() + foot();
  write(url, html); urls.push([url, c.parent ? "0.7" : "0.8"]);
}

/* --- Meuble TV recommandé sous chaque télévision (règle : seo/meubles-tv.js) --- */
const MTV = require("./meubles-tv.js");
const MEUBLES_TV = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8")).items.filter((m) => m.tv && !m.tv.angle && !m.draft); // meuble d’angle : pas de conseil par largeur
const meubleBlock = (p) => { if (p.cat !== "tv") return ""; const list = MTV.forInch(MEUBLES_TV, p.inch).slice(0, 2); if (!list.length) return "";
  return `
<section class="s w" id="meuble-tv"><div class="wrap"><h2>Le meuble TV qui va avec</h2><p class="mtv-lead">Choisi pour cet écran de ${MTV.tvWidth(p.inch)} cm de large : la télévision ne dépasse pas, et il reste de la place pour la box et la console.</p>
<div class="mtv">${list.map((m, i) => `<a class="mtv-c" href="/meubles/${m.id}/"><img src="/img/meubles/sm/${m.img[0]}" alt="${esc(m.name)}" width="600" height="600" loading="lazy" decoding="async"><span class="mtv-b">${i ? "" : `<span class="mtv-k">Notre conseil</span>`}<b>${esc(m.name)}</b><span>${esc(MTV.why(m, p.inch))}</span><span class="mtv-p num">${eur(m.price)} <small>livraison offerte, en 3 à 7 jours</small></span><span class="mtv-go">Voir le meuble →</span></span></a>`).join("")}</div>
<p class="fine">Les meubles sont expédiés séparément de la télévision. <a href="/meubles/#meubles">Tous les meubles TV</a></p></div></section>`; };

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
  const title = LOA ? `Location ${name} dès ${eur(m36)}/mois | Foyo` : `${name} neuf à ${eur(p.price)}, livraison offerte | Foyo`; // pas de prix « par mois » annoncé tant que la location n’est pas ouverte
  const desc = !LOA ? `${name} neuf à ${eur(p.price)}, livraison${NOINSTALL.includes(p.cat) ? " comprise" : " comprise"}, en une fois ou en 3 ou 4 fois avec Klarna ou Scalapay. Location avec option d'achat bientôt.` : `Louez ${name} dès ${eur(m36)}/mois sur 36 mois, sans apport. Livraison${NOINSTALL.includes(p.cat) ? " comprise" : " comprise"}, pannes couvertes, à vous à la fin.`;
  const ld = [crumbsLd(trail)];
  const html = head({ title, desc, url, image: u ? "/" + u : null, ld }) +
    crumbs(trail) +
    `<div class="wrap pmain"><div class="pimg">${u ? `<img src="/${u.replace(/\.jpg$/, ".webp")}" srcset="/${u.replace("img/", "img/sm/").replace(/\.jpg$/, ".webp")} 800w, /${u.replace(/\.jpg$/, ".webp")} 1600w" sizes="(min-width:900px) 560px, 100vw" alt="${esc(name)}" width="1600" height="1600" fetchpriority="high">` : ""}</div>
<div class="pbuy"><div class="br">${esc(p.brand)}</div><h1>${LOA ? "Location " : ""}${esc(p.name)}</h1><p class="sp">${esc(p.spec)}.</p>${p.dl ? `<p class="sp" style="color:#9A4A06;font-weight:700">Livraison jusqu’à 2 semaines : forte demande, réassort en cours.</p>` : ""}
${LOA ? `<span class="big num">${eur(m36)}</span><span>par mois pendant 36 mois, ou ${eur(rows[0].m)} par mois sur 12 mois</span>` : `<span class="big num">${eur(p.price)}</span><span>livraison${NOINSTALL.includes(p.cat) ? " comprise" : " comprise"}. ${KLARNA}, selon éligibilité.</span>`}
${LOA ? "" : soonPill(m36)}
${perks([p.cat])}
<div class="cta">${LOA || !buyOf([p.id]) ? `<a class="btn btn-blue" href="/#produit/${p.id}">${LOA ? "Louer ce modèle" : "Commander"}</a>` : `<a class="btn btn-blue" href="${payLink([p.id])}">Acheter · ${eur(p.price)}</a>`}<a class="btn btn-line" href="/${c.slug}/">Voir les autres modèles</a></div>
<p class="fine">${LOA ? "" : "Paiement sécurisé par Stripe. Paiement en plusieurs fois sous réserve d'acceptation par Klarna ou Scalapay. "}Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.</p></div></div>
<section class="s w"><div class="wrap"><h2>Combien coûte ${esc(name)} en location ?</h2>${LOA ? "" : `<p style="margin:-6px 0 14px"><span class="tag-soon">Bientôt disponible</span> La location avec option d'achat arrive bientôt. Aperçu des mensualités :</p>`}
<div class="tw"><table class="num"><thead><tr><th>Durée</th><th>Mensualité</th><th>Total des loyers</th><th>Pour le garder à la fin</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.d} mois</td><td>${eur(r.m)}</td><td>${eur(r.tot)}</td><td>${eur(r.r)}</td></tr>`).join("")}</tbody></table></div>
<p class="fine">Prix de l'appareil neuf : ${eur(p.price)}. Mensualités hors assurance facultative. À la fin du contrat, vous choisissez : vous le gardez en réglant le montant indiqué, vous le rendez sans rien payer de plus, ou vous passez à un modèle récent.</p></div></section>
<section class="s"><div class="wrap"><h2>Caractéristiques</h2><div class="tw"><table><tbody>${specs.map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table></div></div></section>${meubleBlock(p)}
${sim.length ? `<section class="s w"><div class="wrap"><h2>Vous pourriez aussi louer</h2><div class="grid">${sim.map(card).join("")}</div></div></section>` : ""}` +
    faqBlock() + foot();
  write(url, html); urls.push([url, "0.6"]);
}

/* --- Pages packs déménagement --- */
const FMT = {
  petit: { slug: "pack-demenagement-studio-t2", quip: "Le premier appart. Sans la glacière ni la laverie.", nav: "Studio et T2", label: "Pour un studio ou un T2", more: "Tout savoir sur les packs studio et T2",
    title: "Pack déménagement studio et T2 : électroménager et TV en location",
    h1: "Pack déménagement studio et T2",
    lead: "Étudiant, jeune actif ou couple : l'électroménager de votre studio ou de votre T2, livré la veille de votre arrivée, à payer par mois.",
    body: [
      ["Pour qui ?", "Ces packs sont pensés pour un logement d'une ou deux pièces, pour une ou deux personnes : premier appartement, studio étudiant, mutation, installation en couple."],
      ["Un pack qui s'adapte", "Chaque pack se personnalise : vous retirez un appareil que vous avez déjà, ou vous en changez un pour un autre modèle. La mensualité se recalcule aussitôt."]],
    faq: [["Je suis étudiant, puis-je louer un pack ?", "Oui, si vous êtes majeur, résidez en France métropolitaine et avez un compte bancaire en France. Comme pour tout dossier, notre partenaire financier étudie la demande et peut l'accepter ou la refuser."],
          ["Mon studio est meublé, le pack est-il utile ?", "Un logement meublé fournit souvent le strict minimum. Vous pouvez louer seulement ce qui manque, par exemple un lave-linge ou une TV, en personnalisant le pack."]] },
  famille: { slug: "pack-demenagement-famille", quip: "Toute la maison équipée. Le chien, on vous le laisse.", nav: "Famille et maison", label: "Pour une famille, en maison ou grand appartement", more: "Tout savoir sur les packs famille et maison",
    title: "Pack déménagement famille et maison : électroménager en location",
    h1: "Pack déménagement famille et maison",
    lead: "Lave-vaisselle, sèche-linge, four, grande TV : équipez toute la maison d'un coup, avec des packs pensés pour une famille, livrés la veille de votre arrivée.",
    body: [
      ["Pour qui ?", "Ces packs sont pensés pour une famille de 3 personnes ou plus, en maison ou en appartement de trois pièces et plus : le lave-vaisselle est inclus dès le premier pack, et le sèche-linge à partir du Confort."],
      ["Tout le même jour", "Une seule livraison : tous les appareils arrivent ensemble, la veille de votre arrivée. Vous gagnez des jours de démarches et de magasins."]],
    faq: [["Pouvez-vous reprendre nos anciens appareils ?", "Oui, la reprise de vos anciens appareils équivalents est gratuite. On l'organise avec vous après la commande, et les appareils repris partent dans une filière de recyclage."],
          ["Peut-on ajouter un appareil plus tard ?", "Oui, vous pouvez louer un appareil supplémentaire à tout moment, avec son propre contrat."]] },
};
const PACK_FAQ = [
  ["Quand le pack est-il livré ?", "Vous choisissez votre date d'emménagement : nous livrons tout la veille, pour que le logement soit équipé dès votre arrivée. Commandez au moins 15 jours avant."],
  ["L'installation est-elle comprise ?", "Pas pour le moment : nous livrons, le branchement reste à faire. Un frigo se branche en 2 minutes, un lave-linge en 15. Pour une plaque ou un four encastrable, faites appel à un électricien."],
  ...FAQ.slice(0, 3),
];
const listFr = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1];
const packsOf = (fmt) => PACKS[fmt].list.map(([name, prio, desc, ids], i) => {
  const items = ids.map((id) => P.find((p) => p.id === id));
  return { name, desc, items, feat: i === 1, m24: items.reduce((s, p) => s + monthly(p.price, 24), 0), m36: items.reduce((s, p) => s + monthly(p.price, 36), 0), neuf: items.reduce((s, p) => s + p.price, 0) };
});
const packCard = (k, d = 24) => { const a = d === 36 ? k.m36 : k.m24, b = d === 36 ? k.m24 : k.m36, e = d === 36 ? 24 : 36;
  return `<article class="pk${k.feat ? " feat" : ""}">${k.feat ? '<span class="tag">Recommandé</span>' : ""}<h3>${esc(k.name)}</h3><p class="sp">${esc(k.desc)}</p>
${LOA ? `<p class="pr"><b class="num">${eur(a)}</b> <small>/mois sur ${d} mois</small></p><p class="fine" style="margin-top:2px">ou ${eur(b)}/mois sur ${e} mois · ${k.items.length} appareils</p>`
  : `<p class="pr"><b class="num">${eur(k.neuf)}</b> <small>livraison comprise</small></p><p class="fine" style="margin-top:2px">${KLARNA} · ${k.items.length} appareils</p>${soonPill(k.m36)}`}
<ul>${k.items.map((p) => `<li><a href="${prodUrl(p)}">${esc(full(p))}</a></li>`).join("")}</ul>
<a class="btn ${k.feat ? "btn-blue" : "btn-line"}" href="${!LOA && buyOf(k.items.map((p) => p.id)) ? payLink(k.items.map((p) => p.id)) : `/#louer/${k.items.map((p) => p.id).join(",")}/${d}`}">${LOA ? "Louer ce pack" : "Acheter ce pack"}</a></article>`; };
const steps = `<section class="s w"><div class="wrap"><h2>Comment ça marche</h2><ol class="steps">
<li><b>Choisissez votre date</b>La date de votre emménagement, tout simplement.</li>
<li><b>Composez votre pack</b>Partez d'un pack et retirez ou changez les appareils.</li>
${LOA ? "<li><b>Validez votre dossier</b>Sans apport : seul le premier loyer est prélevé à la signature.</li>" : "<li><b>Payez en ligne</b>En une fois, ou en 3 ou 4 fois avec Klarna ou Scalapay, sans quitter le site.</li>"}
<li><b>Livré la veille</b>Tous les appareils arrivent ensemble, avant vous.</li></ol></div></section>`;
const faqOf = (list) => `<section class="s"><div class="wrap"><h2>Questions fréquentes</h2><div class="faq">${list.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>`;
const faqLd = (list) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });

{ // page principale
  const url = "/pack-demenagement/", trail = [["Accueil", "/"], ["Packs déménagement", url]];
  const all = { petit: packsOf("petit"), famille: packsOf("famille") };
  const min = Math.min(...all.petit.map((k) => k.m36)), ess = all.petit[0], fam = all.famille[0];
  const html = head({ title: "Pack déménagement : électroménager et TV livrés la veille | Foyo", url, ld: [crumbsLd(trail), faqLd(PACK_FAQ)],
      desc: `Équipez votre logement avant d'y entrer : électroménager et TV en pack, livrés la veille de votre arrivée. Dès ${eur(min)}/mois, sans apport.` }) +
    crumbs(trail) +
    `<section class="hero"><div class="wrap"><p class="kick">Le jour J, vous portez les cartons. Pas le frigo.</p><h1>Pack déménagement : votre logement équipé la veille de votre arrivée</h1><p class="lead">Réfrigérateur, lave-linge, plaque, micro-ondes, TV et plus : choisissez un pack, indiquez votre date, et tout est livré avant que vous ne posiez vos cartons. Vous payez par mois, sans apport.</p>${perks(["frigo"])}</div></section>` +
    Object.entries(all).map(([f, ks], i) => `<section class="s${i ? "" : " w"}"><div class="wrap"><h2>${FMT[f].label}</h2><div class="packs">${ks.map((k) => packCard(k)).join("")}</div><p style="margin-top:18px"><a href="/${FMT[f].slug}/">${esc(FMT[f].more)} →</a></p></div></section>`).join("") +
    steps +
    `<section class="s"><div class="wrap prose"><h2>Pourquoi louer plutôt qu'acheter en déménageant ?</h2>
<p>Un déménagement coûte déjà cher : caution, premier loyer, frais d'agence, camion. Équiper un studio avec le pack Essentiel représente ${eur(ess.neuf)} d'achats en magasin, et ${eur(fam.neuf)} pour une maison familiale. Avec Foyo, vous étalez cette somme : ${eur(ess.m24)} par mois pour le studio, ${eur(fam.m24)} pour la famille, sur 24 mois.</p>
<p>Vous évitez aussi les allers-retours en magasin, la location d'un utilitaire et les après-midi de branchement. Et à la fin du contrat, les appareils sont à vous si vous le souhaitez, pour un dernier montant fixé dès la signature.</p></div></section>` +
    faqOf(PACK_FAQ) + foot();
  write(url, html); urls.push([url, "0.9"]);
}
for (const [f, F] of Object.entries(FMT)) { // pages par format de logement
  const url = `/${F.slug}/`, trail = [["Accueil", "/"], ["Packs déménagement", "/pack-demenagement/"], [F.nav, url]];
  const ks = packsOf(f), other = Object.entries(FMT).find(([g]) => g !== f)[1];
  const cats = [...new Set(ks.flatMap((k) => k.items.map((p) => p.cat)))];
  const fq = [...F.faq, ...PACK_FAQ.slice(0, 2)];
  const html = head({ title: F.title + " | Foyo", url, ld: [crumbsLd(trail), faqLd(fq)], image: imgOf(ks[1].items.find((p) => p.cat === "tv") || ks[1].items[0]) ? "/" + imgOf(ks[1].items.find((p) => p.cat === "tv") || ks[1].items[0]) : null,
      desc: `${F.h1} : électroménager et TV livrés la veille de votre arrivée. Dès ${eur(Math.min(...ks.map((k) => k.m36)))}/mois, sans apport, pannes couvertes.` }) +
    crumbs(trail) +
    `<section class="hero"><div class="wrap"><p class="kick">${esc(F.quip)}</p><h1>${esc(F.h1)}</h1><p class="lead">${esc(F.lead)}</p>${perks(["frigo"])}</div></section>` +
    `<section class="s w"><div class="wrap"><h2>Trois packs, dès ${eur(Math.min(...ks.map((k) => k.m24)))} par mois sur 24 mois</h2><div class="packs">${ks.map((k) => packCard(k)).join("")}</div></div></section>` +
    `<section class="s"><div class="wrap"><h2>Ce que contient chaque pack</h2><div class="tw"><table><thead><tr><th>Appareil</th>${ks.map((k) => `<th>${esc(k.name)}</th>`).join("")}</tr></thead><tbody>${cats.map((c) => `<tr><th scope="row">${esc(CAT[c])}</th>${ks.map((k) => { const p = k.items.find((x) => x.cat === c); return `<td>${p ? `<a href="${prodUrl(p)}">${esc(full(p))}</a>` : "—"}</td>`; }).join("")}</tr>`).join("")}
<tr><th scope="row">Prix total en magasin</th>${ks.map((k) => `<td class="num">${eur(k.neuf)}</td>`).join("")}</tr><tr><th scope="row">Par mois sur 24 mois</th>${ks.map((k) => `<td class="num"><b>${eur(k.m24)}</b></td>`).join("")}</tr></tbody></table></div></div></section>` +
    steps +
    `<section class="s"><div class="wrap prose">${[F.body[0], ["Essentiel, Confort ou Premium ?", ks.map((k) => `Pack ${k.name}, ${eur(k.m24)} par mois. ${k.desc}`).join(" ")], ...F.body.slice(1)].map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join("")}<p style="margin-top:18px"><a href="/${other.slug}/">Voir aussi : ${esc(other.h1.toLowerCase().replace("pack déménagement", "packs"))} →</a></p></div></section>` +
    faqOf(fq) + foot();
  write(url, html); urls.push([url, "0.8"]);
}

/* --- Page Qui sommes-nous --- */
{
  const url = "/qui-sommes-nous/", trail = [["Accueil", "/"], ["Qui sommes-nous", url]];
  const st = packsOf("petit")[0], fa = packsOf("famille")[1];
  const brands = [...new Set(P.map((p) => p.brand))];
  const ld = [crumbsLd(trail), { "@context": "https://schema.org", "@type": "AboutPage", name: "Qui sommes-nous", url: SITE + url,
    mainEntity: { "@type": "Organization", name: "Foyo", url: SITE + "/", logo: SITE + "/img/logo-foyo.png", email: "contact@chezfoyo.fr",
      address: { "@type": "PostalAddress", streetAddress: "200 rue de la Croix-Nivert", postalCode: "75015", addressLocality: "Paris", addressCountry: "FR" } } }];
  const html = head({ title: "Qui sommes-nous : Foyo, l'équipement du logement payé par mois | Foyo", url, ld,
      desc: "Foyo est une entreprise française basée à Paris. Nous équipons votre logement en électroménager, TV et high-tech, payés par mois et à vous à la fin du contrat." }) +
    crumbs(trail) +
    `<section class="hero"><div class="wrap"><h1>Équiper son logement ne devrait pas coûter un mois de salaire d'un coup</h1><p class="lead">Foyo est une entreprise française, basée à Paris. Nous livrons l'électroménager, la TV et le high-tech de votre logement, que vous payez par mois. À la fin du contrat, tout est à vous.</p></div></section>
<section class="s w"><div class="wrap prose"><h2>Pourquoi Foyo existe</h2>
<p>Un emménagement arrive toujours avec une pile de dépenses : dépôt de garantie, premier loyer, frais d'agence, camion. Et le logement est vide. Équiper un studio du strict nécessaire coûte déjà ${eur(st.neuf)} en magasin ; une maison familiale bien équipée, plus de ${eur(Math.floor(fa.neuf / 100) * 100)}.</p>
<p>Beaucoup se rabattent alors sur des appareils d'occasion sans garantie, ou sur un crédit à la consommation compliqué à comprendre. Nous avons créé Foyo pour une solution plus simple : des appareils neufs, livrés avant votre arrivée, une mensualité fixe, et l'appareil qui vous appartient à la fin.</p></div></section>
<section class="s steps-w"><div class="wrap"><h2>Comment nous travaillons</h2><ol class="steps">
<li><b>Des appareils neufs</b>Uniquement des marques reconnues : ${esc(listFr(brands.slice(0, 8)))}… Jamais de reconditionné présenté comme neuf.</li>
<li><b>Des prix lisibles</b>Mensualité, total des loyers et prix pour garder l'appareil sont affichés sur chaque produit, avant toute démarche.</li>
<li><b>Un partenaire financier</b>Votre dossier est étudié par notre partenaire financier, qui gère le contrat et les prélèvements. Rien n'est prélevé avant l'accord et la signature.</li>
<li><b>Un service jusque chez vous</b>Livraison à la date choisie, reprise gratuite de vos anciens appareils, puis pannes couvertes pendant tout le contrat.</li></ol></div></section>
<section class="s w"><div class="wrap"><h2>Nos engagements</h2><div class="packs">
<article class="pk"><h3>La transparence</h3><p class="sp">Le coût total est affiché avant de signer. Pas de frais cachés, pas de surprise au dernier mois : le prix pour garder l'appareil est fixé dès le départ.</p></article>
<article class="pk"><h3>Le droit de changer d'avis</h3><p class="sp">Vous disposez de 14 jours après la signature pour vous rétracter, sans avoir à vous justifier.</p></article>
<article class="pk"><h3>Une vraie réponse</h3><p class="sp">Une personne de l'équipe vous répond par e-mail sous 24 heures ouvrées, du lundi au samedi. Notre conseiller virtuel, lui, répond tout de suite pour vous aider à choisir.</p></article>
</div></div></section>
<section class="s"><div class="wrap prose"><h2>Foyo en bref</h2>
<div class="tw"><table><tbody>
<tr><th scope="row">Entreprise</th><td>Foyo, entreprise française</td></tr>
<tr><th scope="row">Adresse</th><td>200 rue de la Croix-Nivert, 75015 Paris</td></tr>
<tr><th scope="row">Contact</th><td><a href="mailto:contact@chezfoyo.fr">contact@chezfoyo.fr</a>, réponse sous 24 heures ouvrées</td></tr>
<tr><th scope="row">Zone de livraison</th><td>France métropolitaine</td></tr>
<tr><th scope="row">Catalogue</th><td>${P.length} appareils neufs de ${brands.length} marques, ${Object.keys(PACKS).length * 3} packs déménagement</td></tr>
<tr><th scope="row">Informations légales</th><td><a href="/#mentions-legales">Mentions légales</a> · <a href="/#conditions-de-location">Conditions de location</a> · <a href="/#confidentialite">Confidentialité</a></td></tr>
</tbody></table></div></div></section>` + foot();
  write(url, html); urls.push([url, "0.5"]);
}

/* --- Pack étudiant, guides, partenaires --- */
const CONFIG = CONF;
require("./pages-plus.js")({ PACKS_ETU, P, RES, PACKS, CONFIG, monthly, eur, esc, head, foot, crumbs, crumbsLd, perks, card, write, urls, packsOf, packCard, steps, faqOf, faqLd, prodUrl, full, imgOf, listFr, FAQ, SITE, TODAY });

/* --- Boutique meubles --- */
require("./meubles.js")({ fs, path, ROOT, SITE, head, foot, crumbs, crumbsLd, write, urls, esc, eur, CONFIG, BUY, TVS: P.filter((p) => p.cat === "tv").map((p) => ({ id: p.id, name: full(p), inch: p.inch, price: p.price, url: prodUrl(p), img: imgOf(p) })) });
require("./cadeaux.js")({ fs, path, head, foot, crumbs, write, esc, eur }); /* offre de bienvenue à 0,50 € : /offre-bienvenue/ */

/* --- Page de confirmation après paiement (non indexée) --- */
write("/merci/", head({ title: "Merci pour votre commande | Foyo", desc: "Votre paiement est confirmé.", url: "/merci/", ld: [] }).replace('content="index, follow, max-image-preview:large, max-snippet:-1"', 'content="noindex, nofollow"') +
  `<section class="hero"><div class="wrap"><p class="kick">Excellent choix. Vraiment.</p><h1>Merci, votre commande est confirmée</h1><p class="lead">Votre paiement est bien reçu et le récapitulatif vient de partir par e-mail. Vous n’avez plus rien à faire, à part peut-être un peu de place.</p></div></section>
<section class="s w"><div class="wrap prose"><div id="mcpt" style="background:#FFC93C;border-radius:20px;padding:22px 24px;margin:0 0 28px;color:#101A2C"><p style="margin:0;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase">Petit bonus</p><h2 style="margin:6px 0 6px">Retrouvez cette commande dans votre compte Foyo</h2><p style="margin:0 0 14px">Suivi en direct, de « confirmée » à « livrée », et <b>15 € offerts sur votre prochaine commande</b> dès 150 €. Il ne manque qu’un mot de passe : 20 secondes, montre en main.</p><a class="btn" id="mcptb" style="background:#101A2C;color:#fff" href="/compte/?inscription=1">Créer mon compte</a></div>
<h2>Et maintenant ?</h2><ol class="check" style="list-style:none"><li><b>Confirmation par e-mail</b> : vérifiez vos courriers indésirables si vous ne la voyez pas.</li><li><b>Préparation et expédition</b> : vous recevez un e-mail à chaque étape, avec le numéro de suivi dès que le colis part.</li><li><b>Livraison</b> : offerte à domicile en 3 à 7 jours ouvrés, avec le numéro de suivi par e-mail.</li></ol>
<p style="margin-top:18px">Une question sur votre commande ? Écrivez à <a href="mailto:contact@chezfoyo.fr">contact@chezfoyo.fr</a> en indiquant votre nom.</p><p style="margin-top:18px"><a class="btn btn-blue" href="/meubles/">Continuer mes achats</a></p></div></section>
<script>(function(){try{var c=JSON.parse(localStorage.getItem("foyo-compte")||"null");if(c&&c.jeton){var b=document.getElementById("mcpt");b.querySelector("h2").textContent="Elle est déjà dans votre compte";b.querySelectorAll("p")[1].textContent="Suivez chaque étape depuis votre espace Foyo, en direct.";var a=document.getElementById("mcptb");a.textContent="Voir mes commandes";a.href="/compte/";}}catch(e){}})();</script>
<script>/* Ce navigateur a déjà commandé : plus de bandeau ni de pop-up « premier achat à 0,50 € » */(function(){try{if(new URLSearchParams(location.search).get("commande"))localStorage.setItem("foyo-deja-client","1")}catch(e){}})();</script>
<script>/* Paiement du panier réussi : on le vide (un achat direct d'un seul article ne touche pas au panier) */(function(){try{if(sessionStorage.getItem("foyo_paye_panier")&&new URLSearchParams(location.search).get("commande")){localStorage.removeItem("foyo_panier");localStorage.removeItem("foyo_panier_info");sessionStorage.removeItem("foyo_paye_panier")}}catch(e){}})();</script>
${CONF.PAY_API ? `<script>(function(){var id=new URLSearchParams(location.search).get("commande");if(!id||id.indexOf("{")>-1)return;
fetch(${JSON.stringify(CONF.PAY_API.replace(/\/$/, ""))}+"/statut?id="+encodeURIComponent(id)).then(function(r){return r.json()}).then(function(j){if(j.paid!=="paid"&&j.status!=="complete"){var h=document.querySelector(".hero h1"),l=document.querySelector(".hero .lead");h.textContent="Votre paiement n'est pas encore confirmé";l.textContent="Si vous avez payé avec Klarna ou Scalapay, la confirmation peut prendre quelques minutes. Sinon, revenez sur le site pour finaliser votre commande, ou écrivez-nous à contact@chezfoyo.fr.";}else if(j.email){document.querySelector(".hero .lead").textContent+=" Confirmation envoyée à "+j.email+".";var a=document.getElementById("mcptb");if(a&&a.href.indexOf("inscription")>-1)a.href="/compte/?inscription=1&email="+encodeURIComponent(j.email)}}).catch(function(){})})();</script>` : ""}` + foot());

/* --- Sitemap --- */
urls.push(["/vendre/", "0.8"]);
/* Images des produits dans le sitemap (Google Images) : lues dans les données structurées de chaque page */
const imagesDe = (u) => {
  let h = ""; try { h = fs.readFileSync(path.join(ROOT, u, "index.html"), "utf8"); } catch (e) { return []; }
  const out = new Set();
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const o = JSON.parse(m[1]); for (const x of [].concat(o)) if (x["@type"] === "Product") [].concat(x.image || []).forEach((i) => out.add(i)); } catch (e) {}
  }
  return [...out].slice(0, 8);
};
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, pr]) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><priority>${pr}</priority>${imagesDe(u).map((i) => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join("")}</url>`).join("\n")}
</urlset>
`);
require("./recherche.js"); /* index de la barre de recherche : /recherche.json */
console.log(`${CATS.length} pages catégories, ${P.length} pages produits, sitemap de ${urls.length} adresses.`);
