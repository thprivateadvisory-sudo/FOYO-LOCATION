/* Boutique Meubles : /meubles/ et une page par meuble. Données : seo/meubles.json (aucune information fournisseur).
   Appelé par generer.js. Paiement : paiement intégré (CONFIG.PAY_API + STRIPE_PK) sinon lien Stripe (BUY[id]). */
module.exports = (ctx) => {
  const { fs, path, ROOT, SITE, head, foot, crumbs, crumbsLd, urls, esc, eur, CONFIG, BUY, TVS = [] } = ctx;
  const MTV = require("./meubles-tv.js");
  const { cats: CATS, items: ALL, packs: PK = [] } = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8"));
  const M = ALL.filter((m) => !m.draft); /* "draft": true = meuble en préparation (fournisseur ou photos à valider), non publié */
  const TETE = ["offre", "electromenager", "tv-son"], ORDER = [...TETE, ...Object.keys(CATS).filter((c) => !TETE.includes(c))]; /* rayons qui partent le plus vite en premier */ CATS.pack = "Packs";
  const BYID = Object.fromEntries(M.map((m) => [m.id, m]));
  /* Prix « achetés séparément » = somme des prix actuels des meubles (suit les offres limitées) */
  for (const p of PK) { p.was = p.items.reduce((t, i) => t + (BYID[i] ? BYID[i].price : 0), 0); p.cat = "pack"; p.specs = [["Contenu", `${p.items.length} meubles assortis`], ["Prix séparés", eur(p.was)], ["Économie", eur(p.was - p.price)]]; }
  M.sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat));
  const insec = require("./vitrine.js").insec;
  const url = (m) => `/meubles/${m.id}/`;
  const img = (f, sm) => `/img/meubles/${sm ? "sm/" : ""}${f}`;
  const ss = (f) => `srcset="/img/meubles/xs/${f} 320w, /img/meubles/sm/${f} 600w" sizes="(min-width:1000px) 300px, 50vw"`;
  const four = (p) => eur(Math.ceil(p * 100 / 4) / 100);
  /* Offre limitée ("avant" + "fin" dans meubles.json) : compte à rebours jusqu'à une date réelle, la même pour tous */
  const finTxt = (m) => new Date(m.fin).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const cdCourt = (m) => m.fin ? `<p class="mb-ship mb-cdc" data-fin="${m.fin}" data-court hidden></p>` : "";
  const cdLong = (m) => m.fin ? `<div class="mb-cd" data-fin="${m.fin}" hidden><p>⏳ Offre limitée : elle se termine le <b>${finTxt(m)} à minuit</b></p><div class="mb-cdt" data-t></div></div>` : "";
  const write = (u, h) => ctx.write(u, h.includes("data-fin=") ? h.replace("</body>", '<script src="/meubles/compte-a-rebours.js" defer></script>\n</body>') : h);
  const PAY = { api: (CONFIG.PAY_API || "").replace(/\/$/, ""), pk: CONFIG.STRIPE_PK || "" };
  const css = `<link rel="stylesheet" href="/meubles/meubles.css"><link rel="stylesheet" href="/vitrine.css">`;
  const page = (o) => head(o).replace("</head>", css + "\n</head>").replace("<body>", '<body class="mb">');
  const DELAI = "3 à 7 jours ouvrés";
  /* Hauteur toujours lisible : « L × P × H cm » donne une ligne Hauteur à part ; sinon champ "h" (cm, ou "49 à 62,5") dans meubles.json */
  const specsH = (m) => {
    if (m.cat === "pack" || m.specs.some(([k]) => /^hauteur/i.test(k))) return m.specs;
    const out = []; let h = m.h != null ? String(m.h).replace(".", ",") : null;
    for (const [k, v] of m.specs) {
      const d = /^([\d,]+) × ([\d,]+) × ([\d,]+(?: à [\d,]+)?) cm$/.exec(v);
      if (d && h == null) { h = d[3]; out.push([k === "Dimensions" ? "Dimensions (L × P × H)" : `${k} (L × P × H)`, v]); }
      else out.push([k, v]);
    }
    if (h != null) { const i = out.findIndex(([k]) => /^(Dimensions|Table|Largeur|Couchage|Plateau)/.test(k)); out.splice(i + 1, 0, [m.cat === "table" ? "Hauteur de la table" : "Hauteur", `${h} cm`]); }
    return out;
  };

  const TICK = ["Livraison offerte. Même pour le canapé d’angle.", "Livré en 3 à 7 jours. Pas en 3 mois.", "4 fois sans frais avec Klarna ou Scalapay", "14 jours pour changer d’avis", "Le prix affiché est le prix payé. Point.", "Notice et visserie fournies. Le tournevis, on vous fait confiance."];
  /* une phrase par rayon, affichée sous les filtres et sur les fiches */
  const QUIP = { "tv-son": "Le film de ce soir mérite mieux qu’un téléphone.", electromenager: "Les corvées, c’est pour les machines.", offre: "1 pour vous, 1 à offrir. Ou à garder, on ne dira rien.", "": "Pas de délai de 3 mois. Pas de frais de livraison. Pas de piège.", canape: "Pour regarder une série. Ou trois. On ne compte pas.", "canape-angle": "Pour ceux qui ont des amis. Ou beaucoup de coussins.",
    fauteuil: "La meilleure place du salon. Négociez-la dès maintenant.", "meuble-tv": "Votre télé méritait mieux qu’un carton retourné.", "table-basse": "Pour poser la télécommande. Et l’apéro.",
    table: "Manger debout devant le frigo, c’est terminé.", lit: "Huit heures par nuit dessus. Autant qu’il soit beau.", armoire: "La chaise qui sert d’armoire va enfin redevenir une chaise.",
    commode: "Un tiroir pour chaque chose. Enfin.", buffet: "La vaisselle de mamie mérite une vitrine.", chaussures: "Fini le slalom entre les baskets dans l’entrée.",
    bureau: "Le télétravail sur le canapé ? Votre dos s’en souvient.", chevet: "La lampe, le réveil, le livre. Tout à portée de main.", bibliotheque: "Les livres méritent mieux qu’une pile par terre.",
    miroir: "Vérifier sa tenue sans monter sur le lit.", "pied-tv": "La télé à la bonne hauteur. Sans percer un seul trou.", coiffeuse: "Le coin beauté que vous méritiez.",
    "banc-pouf": "Une assise de plus, un rangement en prime.", luminaire: "Une lampe bien placée change toute la pièce.", enfant: "Une chambre où chaque jouet a sa place.", exterieur: "Les beaux jours se préparent dès maintenant.", tapis: "Un tapis, et la pièce change de visage.", cuisine: "La cuisine, c’est là que finissent toutes les soirées.", deco: "Des plantes qui ne fanent jamais. Même si vous oubliez de les arroser.", literie: "Un tiers de votre vie se passe au lit. Autant bien le faire.", "salle-de-bain": "Une salle de bain rangée, ça existe.", entree: "La première pièce qu’on voit. La dernière qu’on range.", animaux: "Un griffoir coûte moins cher qu’un canapé.", sport: "Le sport à la maison : pas de vestiaire, pas de regards, pas d’excuses.", pack: "Le pack, c’est le menu : tout est assorti, et c’est moins cher qu’à la carte." };
  const perDay = (p) => (p / 1825).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const tabTitle = (t) => `<script>(function(){var o=document.title;document.addEventListener("visibilitychange",function(){document.title=document.hidden?${JSON.stringify(t)}:o})})();</script>`;
  const ticker = `<div class="mb-tick" aria-hidden="true"><div>${[...TICK, ...TICK].map((t) => `<span>${t}</span>`).join("")}</div></div>`;
  const card = (m) => `<article class="mb-card" data-cat="${m.cat}" data-p="${m.price}"${MTV.plage(m) ? ` data-tvmin="${MTV.plage(m)[0]}" data-tvmax="${MTV.plage(m)[1]}"` : ""}><a href="${url(m)}">
<div class="mb-pic"><img src="${img(m.img[0], 1)}" ${ss(m.img[0])} alt="${esc(m.name)}" width="600" height="600" loading="lazy" decoding="async">${m.img[1] ? `<img class="mb-alt" src="${img(m.img[1], 1)}" ${ss(m.img[1])} alt="" width="600" height="600" loading="lazy" decoding="async">` : ""}${m.badge ? `<span class="mb-sticker">${esc(m.badge)}</span>` : ""}</div>
<div class="mb-b"><h3>${insec(m.name)}</h3><p class="mb-tag">${esc(m.tag)}</p>
<p class="mb-price"><b class="num">${eur(m.price)}</b><small>${m.avant ? `<s>${eur(m.avant)}</s> · <b class="mb-off">${eur(m.avant - m.price)} offerts</b>` : `ou 4 × ${four(m.price)}`}</small></p>
<p class="mb-ship">Livraison offerte · ${DELAI}</p>${cdCourt(m)}</div></a></article>`;

  const packCard = (p) => `<article class="mb-card mb-pk"><a href="${url(p)}">
<div class="mb-pic"><img src="${img(p.img[0], 1)}" srcset="/img/meubles/sm/${p.img[0]} 600w, /img/meubles/${p.img[0]} 1200w" sizes="(min-width:1000px) 360px, 100vw" alt="${esc(p.name)}" width="1200" height="1200" loading="lazy" decoding="async"><span class="mb-sticker">${esc(p.badge)}</span><span class="mb-save">−${eur(p.was - p.price)}</span></div>
<div class="mb-b"><p class="mb-n">Le menu · ${p.items.length} meubles</p><h3>${esc(p.name)}</h3><p class="mb-tag">${esc(p.tag)}</p>
<p class="mb-price"><b class="num">${eur(p.price)}</b><small>${p.avant ? `<s>${eur(p.avant)}</s> · <b class="mb-off">${eur(p.avant - p.price)} offerts</b>` : `<s>${eur(p.was)}</s> si achetés séparément`}</small></p>
<p class="mb-ship">Livraison offerte · ou 4 × ${four(p.price)}</p>${cdCourt(p)}</div></a></article>`;
  const FAQ = [
    ["En combien de temps suis-je livré ?", `En ${DELAI} après votre commande, partout en France métropolitaine. Nos meubles partent d’entrepôts situés en France. Vous recevez un e-mail avec le numéro de suivi dès l’expédition.`],
    ["La livraison est-elle vraiment gratuite ?", "Oui. Le prix affiché comprend la livraison à domicile. Aucun frais ajouté au moment de payer."],
    ["Le meuble est-il à monter ?", "La plupart des meubles sont livrés en kit avec la notice et toute la visserie. Comptez de 20 minutes (table basse) à 2 heures (armoire, canapé d’angle)."],
    ["Le livreur monte-t-il le colis chez moi ?", "Le transporteur livre à votre adresse. Les gros meubles (canapés, lits, armoires) pèsent souvent plus de 30 kg et peuvent arriver en plusieurs colis : prévoyez un coup de main pour les monter à l’étage."],
    ["Et si le canapé ne passe pas dans l’escalier ?", "Mesurez d’abord : toutes les dimensions sont dans la fiche. Ensuite, bonne nouvelle : la plupart de nos canapés arrivent démontés, en cartons. Bien plus facile à faire monter qu’un canapé déjà assemblé."],
    ["Puis-je payer en plusieurs fois ?", "Oui : en une fois par carte, ou en 3 ou 4 fois sans frais avec Klarna ou Scalapay, sous réserve d’acceptation par Klarna ou Scalapay. Vous choisissez au moment de payer, sans quitter le site."],
    ["Et si le meuble ne me plaît pas ?", "Vous avez 14 jours après la réception pour changer d’avis, sans vous justifier. Le meuble doit être renvoyé complet dans son emballage ; les frais de retour sont à votre charge. Vous êtes remboursé sous 14 jours."],
    ["Que se passe-t-il si un meuble arrive abîmé ?", "Prenez une photo et écrivez-nous à contact@chezfoyo.fr dans les 48 heures : nous envoyons la pièce de remplacement ou un nouveau meuble, sans frais. Tous nos meubles sont neufs et couverts par la garantie légale de conformité de 2 ans."],
    ["Mon chat a-t-il le droit de monter dessus ?", "On ne peut pas l’en empêcher. Personne ne peut. La garantie couvre les défauts de fabrication, pas les griffes."],
  ];
  const faq = (list) => `<section class="mb-s"><div class="wrap"><h2 class="mb-h">Vos questions. Nos réponses.</h2><div class="mb-faq">${list.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>`;
  const faqLd = (list) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
  const trust = `<section class="mb-trust"><div class="wrap">
<div><b>0 €</b><span>de livraison. Le prix affiché est le prix payé.</span></div>
<div><b>3 à 7 j</b><span>pour être livré. Pas 3 mois.</span></div>
<div><b>4×</b><span>sans frais avec Klarna ou Scalapay.</span></div>
<div><b>14 j</b><span>pour changer d’avis.</span></div></div></section>`;
  const vs = `<section class="mb-s mb-vs"><div class="wrap"><h2 class="mb-h">Acheter un meuble, avant. Et maintenant.</h2>
<div class="mb-vs-t" role="table"><div class="mb-vs-r mb-vs-hd" role="row"><span role="columnheader"></span><span role="columnheader">Souvent, ailleurs</span><span role="columnheader">Chez Foyo</span></div>
${[["Le délai", "« Livraison prévue semaine 14. Ou 16. »", "3 à 7 jours ouvrés, avec la date estimée avant de payer."], ["La livraison", "Des frais qui apparaissent à la dernière étape.", "0 €. Le prix affiché est le prix payé."], ["Le paiement", "Tout, tout de suite.", "En une fois, ou en 4 fois sans frais avec Klarna ou Scalapay."], ["Le samedi", "Perdu dans un magasin, à suivre des flèches au sol.", "Commandé depuis votre canapé. Enfin, l’ancien."]]
  .map(([k, a, b]) => `<div class="mb-vs-r" role="row"><b role="rowheader">${k}</b><span role="cell">${a}</span><span role="cell">${b}</span></div>`).join("")}</div></div></section>`;
  const dates = `<script>(function(){function add(n){var d=new Date();while(n>0){d.setDate(d.getDate()+1);var w=d.getDay();if(w&&w<6)n--}return d}
var f=function(d){return d.toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"long"})};
document.querySelectorAll("[data-eta]").forEach(function(e){e.textContent="entre le "+f(add(3))+" et le "+f(add(7))})})();</script>`;

  /* ---- Page boutique ---- */
  const hero = M.find((m) => m.id === "canape-lin-pouf") || M[0];
  const TECH = M.filter((m) => m.cat === "tv-son" || m.cat === "electromenager").length, NB = M.length - TECH;
  const counts = Object.fromEntries(ORDER.map((c) => [c, M.filter((m) => m.cat === c).length]));
  write("/meubles/", page({ title: "Meubles livrés en 3 à 7 jours, livraison offerte | Foyo", desc: `Canapés, lits, armoires, meubles TV, bureaux : ${NB} meubles neufs, plus TV et petit électroménager, livrés chez vous en ${DELAI}, livraison offerte, paiement en 4 fois sans frais avec Klarna ou Scalapay.`, url: "/meubles/", image: img(hero.img[0]),
    ld: [crumbsLd([["Accueil", "/"], ["Meubles", "/meubles/"]]), faqLd(FAQ), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: M.map((m, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + url(m), name: m.name })) }] }) +
`<section class="mb-hero"><div class="wrap">
<div class="mb-hero-t"><p class="mb-kick">Nouveau chez Foyo : les meubles. Oui, on a osé.</p>
<h1>Le canapé, c’est maintenant.<br><span>Pas dans 3 mois.</span></h1>
<p class="mb-lead">${NB} meubles neufs, et maintenant ${TECH} TV et appareils pour la maison, livrés chez vous en ${DELAI}. Livraison offerte, paiement en 4 fois sans frais. Et rien d’autre à payer.</p>
<div class="mb-cta"><a class="mb-btn" href="#selection">Voir les coups de cœur</a><a class="mb-btn ghost" href="#meubles">Tout le catalogue</a></div>
<p class="mb-eta">Commandé aujourd’hui, livré <b data-eta>en ${DELAI}</b>.</p></div>
<div class="mb-hero-i"><img src="${img(hero.img[1] || hero.img[0])}" alt="${esc(hero.name)}" width="1200" height="1200" fetchpriority="high"><span class="mb-burst"><b>${eur(hero.price)}</b>livré</span></div>
</div></section>
${ticker}
<section class="mb-s" id="selection"><div class="wrap"><h2 class="mb-h">Nos coups de cœur du moment.</h2>${require("./vitrine.js").boutique()}</div></section>
${PK.length ? `<section class="mb-s mb-packs" id="packs"><div class="wrap"><h2 class="mb-h">Les menus. Plus copieux, moins chers.</h2><p class="mb-sub">Un pack, c’est comme un menu : tout ce qu’il faut pour une pièce, assorti, en une seule commande, et moins cher qu’à la carte. Jusqu’à ${eur(Math.max(...PK.map((p) => p.was - p.price)))} d’économie par rapport aux meubles achetés séparément.</p><div class="mb-grid mb-pgrid">${PK.map(packCard).join("")}</div></div></section>` : ""}
<section class="mb-s" id="meubles"><div class="wrap">
<h2 class="mb-h">Choisissez. On livre.</h2>
<div class="mb-chips" role="group" aria-label="Filtrer par type de meuble"><button class="on" type="button" data-f="">Tout <small>${M.length}</small></button>${ORDER.filter((c) => counts[c]).map((c) => `<button type="button" data-f="${c}">${esc(CATS[c])} <small>${counts[c]}</small></button>`).join("")}</div>
<p class="mb-quip" id="mbQuip">${QUIP[""]}</p>
<label class="mb-tri">Trier par <select id="mbTri"><option value="">notre ordre</option><option value="up">prix croissant</option><option value="down">prix décroissant</option></select></label>
<div class="mb-tvsz" id="mbTv"><span>Quel meuble pour ma TV ? Elle fait</span>${[32, 43, 50, 55, 65, 75].map((i) => `<button type="button" data-in="${i}">${i}″</button>`).join("")}<span id="mbTvR" class="mb-tvr" aria-live="polite"></span></div>
<div class="mb-grid">${M.map(card).join("")}</div></div></section>
${trust}
${vs}
<section class="mb-s mb-how" id="comment"><div class="wrap"><h2 class="mb-h">Trois étapes. Zéro prise de tête.</h2>
<ol><li><b>Aujourd’hui</b><span>Vous choisissez et vous payez sur le site, en une fois ou en 4 fois sans frais. Confirmation immédiate par e-mail.</span></li>
<li><b>Expédition</b><span>Votre meuble est préparé et expédié depuis un entrepôt en France. Vous recevez le numéro de suivi par e-mail.</span></li>
<li><b>Jour 3 à 7</b><span>Livraison chez vous. Notice et visserie fournies, montage simple. Un souci ? On vous répond sous 24 heures.</span></li></ol></div></section>
${faq(FAQ)}
<section class="mb-final"><div class="wrap"><h2>Votre salon ne va pas se meubler tout seul.</h2><a class="mb-btn" href="#meubles">Je choisis mon meuble</a></div></section>
<script>(function(){var Q=${JSON.stringify(QUIP)},q=document.getElementById("mbQuip"),b=document.querySelectorAll(".mb-chips button"),c=document.querySelectorAll("#meubles .mb-card"),gr=document.querySelector("#meubles .mb-grid"),o0=[].slice.call(c),tr=document.getElementById("mbTri");tr.addEventListener("change",function(){var v=tr.value;o0.slice().sort(function(x,y){return v==="up"?x.dataset.p-y.dataset.p:v==="down"?y.dataset.p-x.dataset.p:0}).forEach(function(k){gr.appendChild(k)})});function ray(){var m=/^#rayon-([a-z-]+)$/.exec(location.hash);if(!m)return;b.forEach(function(x){if(x.dataset.f===m[1]){x.click();x.parentNode.scrollLeft=x.offsetLeft-40;document.getElementById("meubles").scrollIntoView()}})}addEventListener("hashchange",ray);setTimeout(ray,0);b.forEach(function(x){x.addEventListener("click",function(){b.forEach(function(y){y.classList.toggle("on",y===x)});var f=x.dataset.f;c.forEach(function(k){k.hidden=!!f&&k.dataset.cat!==f});q.textContent=Q[f]||Q[""];t.forEach(function(y){y.classList.remove("on")});r.textContent=""})});
var t=document.querySelectorAll("#mbTv button"),r=document.getElementById("mbTvR");t.forEach(function(x){x.addEventListener("click",function(){var n=+x.dataset.in,k=0;t.forEach(function(y){y.classList.toggle("on",y===x)});b.forEach(function(y){y.classList.toggle("on",y.dataset.f==="meuble-tv")});
c.forEach(function(e){var ok=e.dataset.tvmax&&+e.dataset.tvmax>=n&&+e.dataset.tvmin<=n;e.hidden=!ok;if(ok)k++});q.textContent=Q["meuble-tv"];var sp=document.querySelector(".mb-card[data-tvmin]:not([data-tvmin='0']):not([hidden])");r.textContent=k?k+(k>1?" meubles conviennent":" meuble convient")+" à une TV de "+n+" pouces"+(sp?". Pour les pieds et supports, vérifiez aussi le poids et la fixation VESA de votre TV dans la fiche.":", quelle que soit sa marque."):"Pas encore de meuble assez large pour "+n+" pouces. Écrivez-nous : on vous en trouve un.";document.getElementById("meubles").scrollIntoView({block:"start"})})})})();</script>
${dates}${tabTitle("Psst… vos meubles vous attendent 🛋️")}
<script>console.log("%cVous lisez le code d’un site de meubles ? Respect. Un canapé, par contre, ça ne se lit pas : ça s’essaie. → chezfoyo.fr/meubles","font:700 14px sans-serif;color:#D33A1C")</script>` + foot());
  urls.push(["/meubles/", "0.9"]);

  /* ---- Pages produit ---- */
  for (const m of [...M, ...PK]) {
    const isP = m.cat === "pack", inPk = isP ? [] : PK.filter((p) => p.items.includes(m.id));
    const sim = isP ? PK.filter((p) => p.id !== m.id).slice(0, 3) : M.filter((x) => x.cat === m.cat && x.id !== m.id).concat(M.filter((x) => x.cat !== m.cat && x.price <= m.price * 1.5 && x.price >= m.price * 0.5)).slice(0, 4);
    const link = BUY[m.id] || "";
    const ld = { "@context": "https://schema.org", "@type": "Product", name: m.name, description: m.desc, image: m.img.map((f) => SITE + img(f)), sku: m.id, brand: { "@type": "Brand", name: m.brand || "Foyo" },
      offers: { "@type": "Offer", url: SITE + url(m), priceCurrency: "EUR", price: m.price, availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition",
        shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "EUR" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "FR" },
          deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 5, unitCode: "DAY" } } },
        hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "FR", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 14, returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" } } };
    write(url(m), page({ title: (`${m.name} : ${eur(m.price)} livré en 3 à 7 jours | Foyo`.length > 65 ? `${m.name} : ${eur(m.price)}, livraison offerte | Foyo` : `${m.name} : ${eur(m.price)} livré en 3 à 7 jours | Foyo`), desc: `${m.name} à ${eur(m.price)}, livraison offerte en ${DELAI}, ou 4 × ${four(m.price)} sans frais avec Klarna ou Scalapay. ${m.desc}`, url: url(m), image: img(m.img[0]),
      ld: [crumbsLd([["Accueil", "/"], ["Meubles", "/meubles/"], [m.name, url(m)]]), ld] }) +
`${crumbs([["Accueil", "/"], ["Meubles", "/meubles/"], [m.name, url(m)]])}
<section class="mb-pp"><div class="wrap">
<div class="mb-gal"><div class="mb-main"><img id="mbMain" src="${img(m.img[0])}" srcset="${img(m.img[0], 1)} 600w, ${img(m.img[0])} 1200w" sizes="(min-width:881px) 550px, 100vw" alt="${esc(m.name)}" width="1200" height="1200" fetchpriority="high">${m.badge ? `<span class="mb-sticker">${esc(m.badge)}</span>` : ""}</div>
${m.img.length > 1 ? `<div class="mb-thumbs">${m.img.map((f, i) => `<button type="button" data-src="${img(f)}"${i ? "" : ' class="on"'} aria-label="Photo ${i + 1}"><img src="/img/meubles/xs/${f}" alt="" width="120" height="120" loading="lazy" decoding="async"></button>`).join("")}</div>` : ""}</div>
<div class="mb-info"><p class="mb-kick">${esc(CATS[m.cat])}</p><p class="mb-q">${esc(QUIP[m.cat])}</p><h1>${insec(m.name)}</h1><p data-avis-note="${esc(m.name)}" hidden></p><p class="mb-punch">${esc(m.tag)}</p>
<p class="mb-big num">${eur(m.price)}</p>${m.avant ? `<p class="mb-was mb-50">🎁 <b>${eur(m.avant - m.price)} offerts</b> : au lieu de <s>${eur(m.avant)}</s>, prix habituel chez Foyo</p>${cdLong(m)}` : ""}${isP ? `<p class="mb-was">au lieu de <s>${eur(m.was)}</s> si achetés séparément · <b>${eur(m.was - m.price)} d’économie</b></p>` : ""}<p class="mb-klarna">ou <b>4 × ${four(m.price)}</b> sans frais avec <span class="mb-or"><img class="pl-k" src="/img/paiement/klarna.svg" alt="Klarna" width="57" height="24"> ou <span class="pl"><img src="/img/paiement/scalapay.png" alt="Scalapay" width="62" height="12"></span></span></p>
<p class="mb-when"><b>Livraison offerte</b>, livré chez vous <b data-eta>en ${DELAI}</b></p>
<button class="mb-btn mb-buy" type="button" data-id="${m.id}" data-price="${m.price}" data-link="${esc(link)}">${isP ? "Je prends le pack" : "Je le veux"} · ${eur(m.price)}</button>
<p class="mb-micro">Compte facultatif. Pas de frais cachés. Pas de piège.</p>
<div class="mb-paysafe"><span>🔒 Paiement 100 % sécurisé</span><div class="pay-logos" aria-label="Moyens de paiement acceptés"><span class="pl"><img src="/img/paiement/visa.svg" alt="Visa" width="31" height="13" loading="lazy" decoding="async"></span><span class="pl"><img src="/img/paiement/mastercard.svg" alt="Mastercard" width="22" height="14" loading="lazy" decoding="async"></span><img class="pl-k" src="/img/paiement/applepay.svg" alt="Apple Pay" width="37" height="24" loading="lazy" decoding="async"><span class="pl"><img src="/img/paiement/googlepay.svg" alt="Google Pay" width="28" height="13" loading="lazy" decoding="async"></span></div></div>
<ul class="mb-ok"><li>Livraison à domicile offerte, avec suivi</li><li>${PAY.api && PAY.pk ? "Paiement sécurisé, sans quitter le site" : "Paiement sécurisé par Stripe"}</li><li>14 jours pour changer d’avis</li><li>Neuf, garantie légale de 2 ans</li></ul>
<div class="mb-qui"><p><b>Qui vous vend cet article ?</b> Foyo, 200 rue de la Croix-Nivert, 75015 Paris, SIRET 889 287 462 00036.</p><p><b>Une question avant d’acheter ?</b> <a href="mailto:contact@chezfoyo.fr?subject=${encodeURIComponent("Question : " + m.name)}">contact@chezfoyo.fr</a>, réponse sous 24 heures ouvrées.</p><p><b>Il ne vous plaît pas ?</b> 14 jours pour le renvoyer, remboursé sous 14 jours. Retour à vos frais. <a href="/#conditions-de-vente">Conditions</a></p></div>
<p class="mb-day">Utilisé tous les jours pendant 5 ans, ${isP ? "ce pack revient" : "il revient"} à <b>${perDay(m.price)} par jour</b>. Moins qu’un café.</p>
<p class="mb-desc">${esc(m.desc)}</p>
${m.support ? `<div class="mb-tvok"><p><b>Pour une télévision de ${m.support.min} à ${m.support.max} pouces${m.support.kg ? `, jusqu’à ${m.support.kg} kg` : ""}</b>, fixée sur le support : l’écran est porté au-dessus, pas de question de largeur. Le poids et la fixation VESA de votre TV sont dans sa notice. Un doute ? Écrivez-nous le modèle, on vérifie pour vous.</p></div>` : ""}${m.tv ? (() => { const mx = MTV.maxInch(m), ok = TVS.filter((t) => MTV.fits(m, t.inch)); return `<div class="mb-tvok"><p><b>Pour une télévision jusqu’à ${mx} pouces</b>, de n’importe quelle marque : ${m.tv.angle ? "posée dans l’angle, selon la taille annoncée par le fabricant" : `${m.tv.w} cm de large, la TV ne déborde pas`}.</p>${ok.length ? `<p class="mb-tvl">Il va avec nos télévisions :</p><ul>${ok.map((t) => `<li><a href="${t.url}">${t.img ? `<img src="/${t.img.replace("img/", "img/xs/").replace(/\.jpg$/, ".webp")}" alt="" width="56" height="56" loading="lazy">` : ""}<span><b>${esc(t.name)}</b><small>${esc(MTV.why(m, t.inch))}</small></span></a></li>`).join("")}</ul>` : ""}</div>`; })() : ""}${isP ? `<h2 class="mb-in">Dans ce pack</h2><ul class="mb-inc">${m.items.map((i) => { const x = BYID[i]; return `<li><a href="${url(x)}"><img src="${img(x.img[0], 1)}" alt="" width="72" height="72" loading="lazy"><span><b>${esc(x.name)}</b><small>${esc(x.specs[0][1])}</small></span><em>${eur(x.price)}</em></a></li>`; }).join("")}</ul>` : ""}
<table class="mb-spec"><tbody>${specsH(m).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}<tr><th scope="row">Livraison</th><td>Offerte, en ${DELAI}, France métropolitaine</td></tr></tbody></table>
<p class="mb-note">${isP ? "Les meubles du pack sont livrés en plusieurs colis, qui peuvent arriver à des dates différentes dans le délai annoncé. " : ""}${m.kit === false ? (m.cat === "offre" ? "Livré prêt à l’emploi, avec sa notice." : "Livré prêt à l’emploi.") : "Livré en kit avec notice et visserie, sauf mention contraire."} Photos non contractuelles : la décoration n’est pas incluse.</p>${inPk.length ? `<p class="mb-also">Existe aussi en pack : ${inPk.map((p) => `<a href="${url(p)}">${esc(p.name)}</a> (${eur(p.price)}, ${eur(p.was - p.price)} d’économie)`).join(" · ")}</p>` : ""}</div>
</div></section>
<section class="mb-s" id="avis-produit" data-avis-produit="${esc(m.name)}" hidden></section>
<div class="mb-ck" id="mbCk" hidden><div class="mb-ck-in" role="dialog" aria-modal="true" aria-label="Paiement sécurisé"><button class="mb-x" type="button" aria-label="Fermer">×</button><div class="mb-ck-brand"><img src="/img/logo-foyo-h.webp" alt="Foyo" width="76" height="34"><span><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z"/></svg>Paiement sécurisé</span></div><div class="mb-ck-h"><b>${esc(m.name)}</b><span>${eur(m.price)} · livraison offerte</span></div><div id="mbPay"><p class="mb-load">Chargement du paiement sécurisé…</p></div></div></div>
${ticker}
${sim.length ? `<section class="mb-s"><div class="wrap"><h2 class="mb-h">${isP ? "Les autres packs." : "Ça irait bien avec."}</h2><div class="mb-grid${isP ? " mb-pgrid" : ""}">${sim.map(isP ? packCard : card).join("")}</div></div></section>` : ""}
${faq(m.kit === false ? [FAQ[0], FAQ[1], ["Faut-il monter quelque chose ?", m.cat === "offre" ? "Non. La friteuse arrive prête à l’emploi, avec sa notice. Branchez, c’est parti." : "Non. Il arrive prêt à l’emploi."], FAQ[5]] : FAQ.slice(0, 4))}
<div class="mb-bar"><span><b>${eur(m.price)}</b><small>livraison offerte</small></span><button class="mb-btn" type="button" data-buyproxy>${isP ? "Je prends" : "Je le veux"}</button></div>
<script>window.FOYO_PAY=${JSON.stringify(PAY)};</script><script src="/meubles/achat.js" defer></script>
${dates}${tabTitle(isP ? "Psst… votre pack vous attend 🛋️" : `Psst… ${m.name.split(" ").slice(0, 2).join(" ")} vous attend 🛋️`)}` + foot());
    urls.push([url(m), "0.7"]);
  }
  /* meubles TV lus par la page d’accueil (fiche produit d’une TV) */
  fs.writeFileSync(path.join(ROOT, "meubles", "tv.json"), JSON.stringify(M.filter((m) => m.tv).map((m) => ({ id: m.id, name: m.name, price: m.price, img: m.img[0], w: m.tv.w, maxIn: m.tv.maxIn }))));
  console.log(`Boutique meubles : ${M.length} pages produits, ${PK.length} packs.`);
};
