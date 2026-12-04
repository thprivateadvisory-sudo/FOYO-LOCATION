/* Pages éditoriales : pack rentrée étudiant, guides d'emménagement, partenaires.
   Appelé par generer.js, qui fournit le catalogue, les tarifs et les gabarits (ctx). */
module.exports = (ctx) => {
  const { P, RES, PACKS, CONFIG, monthly, eur, esc, head, foot, crumbs, crumbsLd, perks, card, write, urls, packsOf, packCard, steps, faqOf, faqLd, prodUrl, full, imgOf, listFr, FAQ, SITE, TODAY } = ctx;
  const by = (id) => P.find((p) => p.id === id);
  const mkPack = ([name, desc, ids], i, feat) => { const items = ids.map(by);
    return { name, desc, items, feat: i === feat, m24: items.reduce((s, p) => s + monthly(p.price, 24), 0), m36: items.reduce((s, p) => s + monthly(p.price, 36), 0), neuf: items.reduce((s, p) => s + p.price, 0) }; };
  const article = (url, title, desc) => ({ "@context": "https://schema.org", "@type": "Article", headline: title, description: desc, url: SITE + url, mainEntityOfPage: SITE + url, inLanguage: "fr-FR",
    datePublished: "2026-12-04", dateModified: TODAY, author: { "@type": "Organization", name: "Foyo", url: SITE + "/" }, publisher: { "@type": "Organization", name: "Foyo", logo: { "@type": "ImageObject", url: SITE + "/img/logo-foyo.png" } } });
  const img = (p) => (imgOf(p) ? "/" + imgOf(p) : null);
  const studio = packsOf("petit"), famille = packsOf("famille");
  const ELIG = FAQ.find(([q]) => /qui peut/i.test(q)) || ["Qui peut louer ?", "Toute personne majeure résidant en France métropolitaine, avec un compte bancaire en France. Le dossier est étudié par notre partenaire financier, qui peut l'accepter ou le refuser."];

  /* --- Pack rentrée étudiant --- */
  const STU = [
    ["Cuisine", "Réfrigérateur, plaque induction et micro-ondes : de quoi cuisiner dès le premier soir dans un studio vide.", ["fr1", "pl1", "mo1"]],
    ["Études", "Le pack Cuisine, plus un PC portable 15 pouces pour les cours, les dossiers et les partiels.", ["fr1", "pl1", "mo1", "pc1"]],
    ["Autonome", "Le pack Études, plus un lave-linge 8 kg pour ne plus passer ses dimanches à la laverie.", ["fr1", "ll1", "pl1", "mo1", "pc1"]],
  ].map((x, i) => mkPack(x, i, 1));
  const STU_FAQ = [
    ["Je suis étudiant, puis-je louer un pack ?", "Oui, si vous êtes majeur, résidez en France métropolitaine et avez un compte bancaire en France. Comme pour tout dossier, notre partenaire financier étudie la demande et peut l'accepter ou la refuser."],
    ["Le pack est-il réservé à la rentrée de septembre ?", "Non. Vous choisissez librement votre date d'emménagement, que ce soit en août, en septembre ou pour un second semestre en janvier. Nous livrons la veille."],
    ["Mon studio est meublé, le pack est-il utile ?", "Un meublé fournit déjà le minimum pour cuisiner. Dans ce cas, louez seulement ce qui manque, par exemple un PC portable, un lave-linge ou une TV, appareil par appareil."],
    ["Et si je change de logement pendant le contrat ?", "Les appareils restent avec vous : vous les emportez dans votre nouveau logement en France métropolitaine et vous nous indiquez votre nouvelle adresse."],
    ["Pourquoi 36 mois ?", "C'est la durée qui donne la mensualité la plus basse, et elle correspond à une licence ou à un cycle d'études. Vous pouvez aussi choisir 12 ou 24 mois : la mensualité est plus élevée et le prix pour garder les appareils à la fin change selon la durée."],
  ];
  {
    const url = "/pack-etudiant/", trail = [["Accueil", "/"], ["Packs déménagement", "/pack-demenagement/"], ["Pack rentrée étudiant", url]];
    const min = Math.min(...STU.map((k) => k.m36));
    const extra = ["pc1", "ll1", "tv43", "as1"].map(by);
    const html = head({ title: "Pack rentrée étudiant : studio équipé dès " + eur(min) + "/mois | Foyo", url, image: img(by("pc1")), ld: [crumbsLd(trail), faqLd(STU_FAQ)],
        desc: `Pack rentrée étudiant : réfrigérateur, plaque, micro-ondes, PC portable et lave-linge livrés la veille de votre arrivée. Dès ${eur(min)}/mois, sans apport.` }) +
      crumbs(trail) +
      `<section class="hero"><div class="wrap"><h1>Pack rentrée étudiant : votre studio équipé avant le premier cours</h1><p class="lead">Un studio vide, un budget serré et la rentrée qui approche. Choisissez un pack, indiquez votre date d'arrivée : tout est livré et branché la veille, et vous payez par mois, sans apport.</p>${perks(["frigo"])}</div></section>` +
      `<section class="s w"><div class="wrap"><h2>Trois packs étudiants, dès ${eur(min)} par mois</h2><div class="packs">${STU.map((k) => packCard(k, 36)).join("")}</div>
<p class="fine" style="margin-top:16px">Mensualités sur 36 mois, hors assurance facultative, calculées sur le prix des appareils neufs. Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager.</p></div></section>` +
      `<section class="s"><div class="wrap"><h2>Déjà dans un meublé ? Louez seulement ce qui manque</h2><p style="max-width:760px;margin-bottom:20px">Un logement loué meublé doit déjà comporter de quoi cuisiner et conserver les aliments. Ce qui manque le plus souvent : un ordinateur, un lave-linge, une TV ou un aspirateur.</p><div class="grid">${extra.map(card).join("")}</div></div></section>` +
      steps +
      `<section class="s"><div class="wrap prose"><h2>Pourquoi un pack étudiant plutôt que d'acheter ?</h2>
<p>Le pack Études représente ${eur(STU[1].neuf)} d'achats en magasin, à payer au moment où tombent aussi le dépôt de garantie, le premier loyer et les frais d'inscription. Avec Foyo, vous le payez ${eur(STU[1].m36)} par mois sur 36 mois, et vous n'avancez que le premier loyer.</p>
<p>Payer par mois coûte plus cher au total qu'un achat comptant : c'est le prix de l'étalement, de la livraison, de l'installation et des pannes couvertes pendant tout le contrat. Le coût total est affiché avant de vous engager, et vous disposez de 14 jours pour vous rétracter.</p>
<p>Pour préparer votre installation, lisez notre guide <a href="/guides/equiper-studio-etudiant/">équiper un studio étudiant</a> et notre <a href="/guides/checklist-emmenagement/">checklist d'emménagement</a>.</p></div></section>` +
      faqOf(STU_FAQ) + foot();
    write(url, html); urls.push([url, "0.8"]);
  }

  /* --- Guides --- */
  const ul = (a) => `<ul class="check">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const own24 = (p) => monthly(p.price, 24) * 24 + p.price * RES[24];
  const ess = studio[0];
  const BUD = ["fr1", "ll1", "pl1", "mo1", "lv1", "as1", "tv43"].map(by);
  const GUIDES = [
    { slug: "checklist-emmenagement", nav: "Checklist emménagement",
      title: "Checklist emménagement : toutes les étapes, dans l'ordre",
      desc: "La checklist complète pour emménager sereinement : préavis, assurance, énergie, internet, changement d'adresse, état des lieux et équipement du logement.",
      lead: "Préavis, assurance, électricité, internet, changement d'adresse, état des lieux : voici, dans l'ordre, tout ce qu'il faut prévoir avant et après votre emménagement.",
      packs: studio, more: ["/pack-demenagement/", "Voir tous les packs déménagement"],
      body: [
        ["Deux mois avant", ul([
          "<b>Donnez votre préavis</b> à votre propriétaire actuel par lettre recommandée, remise en main propre ou acte de commissaire de justice. Il est de 3 mois pour une location vide, et d'un mois pour un meublé ou en zone tendue.",
          "<b>Demandez des devis de déménagement</b>, ou réservez un utilitaire si vous déménagez vous-même. Les fins de mois et l'été partent vite.",
          "<b>Faites le tri</b> : ce que vous gardez, vendez, donnez ou jetez. Moins de cartons, c'est un déménagement moins cher."])],
        ["Un mois avant", ul([
          "<b>Souscrivez l'assurance habitation</b> du nouveau logement : elle est obligatoire pour un locataire, et l'attestation est demandée à la remise des clés.",
          "<b>Prévenez votre fournisseur internet</b> : un transfert de ligne ou un nouveau raccordement peut demander plusieurs jours, voire quelques semaines.",
          "<b>Prévoyez l'équipement du logement</b> : réfrigérateur, lave-linge, plaque. Avec un <a href=\"/pack-demenagement/\">pack Foyo</a>, vous choisissez votre date et tout est livré et installé la veille."])],
        ["Deux semaines avant", ul([
          "<b>Ouvrez les contrats d'électricité et de gaz</b> au nouveau logement, et résiliez ceux de l'ancien à la date de départ.",
          "<b>Déclarez votre changement d'adresse</b> en une seule fois sur service-public.fr : impôts, caisses de sécurité sociale, CAF, France Travail et fournisseurs d'énergie sont prévenus.",
          "<b>Pensez au suivi du courrier</b> proposé par La Poste, pour ne rien perdre pendant les premiers mois.",
          "<b>Réservez une place de stationnement</b> pour le camion : selon les villes, il faut une autorisation de la mairie."])],
        ["La dernière semaine", ul([
          "<b>Finissez les cartons</b> et étiquetez-les par pièce. Gardez à part un carton « premier soir » : chargeurs, papiers, draps, trousse de toilette.",
          "<b>Si vous déménagez votre réfrigérateur</b>, videz-le et débranchez-le la veille pour le dégivrer.",
          "<b>Préparez l'état des lieux de sortie</b> : logement vidé, nettoyé, petits trous rebouchés."])],
        ["Le jour de l'emménagement", ul([
          "<b>Faites l'état des lieux d'entrée</b> avec soin, pièce par pièce, et prenez des photos datées. Vous pourrez le compléter dans les 10 jours si vous découvrez un défaut.",
          "<b>Relevez les compteurs</b> d'électricité, de gaz et d'eau, et transmettez les index à vos fournisseurs.",
          "<b>Vérifiez les appareils</b> : avec Foyo, ils ont été installés et testés la veille, vous n'avez plus qu'à ranger vos courses."])],
        ["Dans le mois qui suit", ul([
          "<b>Mettez à jour la carte grise</b> sur le site de l'ANTS : c'est obligatoire dans le mois qui suit le déménagement, et gratuit.",
          "<b>Faites votre demande d'aide au logement</b> auprès de la CAF dès votre entrée dans les lieux.",
          "<b>Inscrivez-vous sur les listes électorales</b> de votre nouvelle commune."])],
      ],
      faq: [["Quand faut-il commencer à préparer un déménagement ?", "Idéalement deux mois avant : c'est le temps de donner son préavis, de réserver un déménageur et d'anticiper le raccordement internet."],
            ["L'assurance habitation est-elle obligatoire ?", "Oui, pour un locataire. Le propriétaire peut vous demander l'attestation à la remise des clés, puis chaque année."],
            ["Comment avoir l'électroménager dès le premier jour ?", "Commandez-le avant votre arrivée. Avec un pack Foyo, vous indiquez votre date d'emménagement et tout est livré, installé et branché la veille."]] },
    { slug: "budget-equiper-premier-appartement", nav: "Budget premier appartement",
      title: "Budget pour équiper un premier appartement",
      desc: `Combien coûte l'équipement d'un premier appartement ? Prix réels de l'électroménager essentiel, des autres frais d'installation et des solutions pour étaler la dépense.`,
      lead: "Réfrigérateur, lave-linge, plaque, micro-ondes : voici ce que coûte vraiment l'équipement de base d'un premier appartement, et comment ne pas tout payer d'un coup.",
      packs: studio, more: ["/pack-demenagement-studio-t2/", "Voir les packs studio et T2"],
      body: [
        ["L'électroménager indispensable", `<p>Pour vivre normalement dans un logement vide, quatre appareils suffisent : un réfrigérateur, un lave-linge, une plaque de cuisson et un micro-ondes. Voici leur prix neuf dans notre catalogue, et ce qu'ils coûtent payés par mois.</p>
<div class="tw"><table class="num"><thead><tr><th>Appareil</th><th>Prix neuf</th><th>Par mois sur 36 mois</th></tr></thead><tbody>${BUD.map((p, i) => `<tr${i === 4 ? ' class="sep"' : ""}><td><a href="${prodUrl(p)}">${esc(full(p))}</a>${i > 3 ? " <small>(utile)</small>" : ""}</td><td>${eur(p.price)}</td><td>${eur(monthly(p.price, 36))}</td></tr>`).join("")}
<tr><th scope="row">Les 4 indispensables</th><td><b>${eur(ess.neuf)}</b></td><td><b>${eur(ess.m36)}</b></td></tr></tbody></table></div>
<p>Comptez donc environ ${eur(Math.round(ess.neuf / 10) * 10)} pour l'essentiel, et ${eur(Math.round(BUD.reduce((s, p) => s + p.price, 0) / 10) * 10)} avec un lave-vaisselle, un aspirateur et une TV.</p>`],
        ["Les autres dépenses d'une installation", ul([
          "<b>Le dépôt de garantie</b> : au plus un mois de loyer hors charges pour une location vide, deux mois pour un meublé.",
          "<b>Le premier loyer</b>, souvent payé d'avance, et les frais d'agence s'il y en a : ils sont plafonnés par la loi.",
          "<b>L'assurance habitation</b>, obligatoire pour un locataire.",
          "<b>Le déménagement</b> : camion, carburant, cartons, ou devis d'un déménageur.",
          "<b>Les ouvertures de contrats</b> : électricité, internet, parfois des frais de mise en service."])],
        ["Acheter ou payer par mois ?", `<p>Acheter comptant reste la solution la moins chère au total, si vous avez la somme de côté. Payer par mois permet de garder votre épargne pour le reste de l'installation, mais coûte plus cher au total. Exemple avec le réfrigérateur ${esc(full(BUD[0]))} : ${eur(BUD[0].price)} comptant, ou ${eur(monthly(BUD[0].price, 24))} par mois pendant 24 mois puis ${eur(Math.round(BUD[0].price * RES[24]))} pour le garder, soit ${eur(Math.round(own24(BUD[0])))} au total.</p>
<p>Avec Foyo, cette différence couvre la livraison, l'installation, la reprise de vos anciens appareils et les pannes pendant tout le contrat. Le coût total est toujours affiché avant de vous engager, pour que vous puissiez comparer.</p>`],
        ["Nos conseils pour ne pas exploser le budget", ul([
          "<b>Commencez par l'essentiel</b> : le lave-vaisselle et la TV peuvent attendre quelques mois.",
          "<b>Mesurez avant de choisir</b> : la niche du réfrigérateur, l'arrivée d'eau du lave-linge, la largeur des portes.",
          "<b>Regardez l'étiquette énergie</b> : un appareil sobre coûte moins cher chaque mois sur la facture d'électricité.",
          "<b>Vérifiez ce que fournit le logement</b> : un meublé doit déjà comporter plaques, réfrigérateur et four ou micro-ondes."])],
      ],
      faq: [["Combien coûte l'équipement d'un premier appartement ?", `Comptez environ ${eur(Math.round(ess.neuf / 10) * 10)} pour les quatre appareils indispensables neufs (réfrigérateur, lave-linge, plaque et micro-ondes), hors meubles et literie.`],
            ["Peut-on équiper son appartement sans apport ?", `Oui. Avec Foyo, seul le premier loyer est prélevé à la signature : le pack Essentiel coûte ${eur(ess.m24)} par mois sur 24 mois, sous réserve d'acceptation du dossier.`],
            ["Est-ce plus cher de payer par mois ?", "Oui, au total. En échange, la livraison, l'installation, la reprise et les pannes sont comprises, et vous gardez votre trésorerie. Le coût total est affiché avant de vous engager."]] },
    { slug: "equiper-studio-etudiant", nav: "Équiper un studio étudiant",
      title: "Équiper un studio étudiant : la liste et le budget",
      desc: "Que faut-il pour équiper un studio étudiant ? La liste de l'équipement, ce que doit fournir un meublé, les aides au logement et comment étaler le budget.",
      lead: "Studio vide ou meublé, petit budget, peu de place : voici ce qu'il faut vraiment pour bien vivre dans un studio étudiant, et ce que vous pouvez laisser de côté.",
      packs: STU, d: 36, more: ["/pack-etudiant/", "Voir le pack rentrée étudiant"],
      body: [
        ["Meublé ou vide : ce qui change", `<p>Un logement loué meublé doit comporter une liste d'équipements fixée par décret, dont des plaques de cuisson, un four ou un micro-ondes, et un réfrigérateur avec un compartiment congélation. Dans un meublé, vous n'avez donc en général à ajouter que le confort : ordinateur, lave-linge, TV.</p>
<p>Dans un studio vide, tout est à prévoir. C'est souvent moins cher en loyer, mais l'installation demande un budget de départ.</p>`],
        ["La liste pour un studio vide", ul([
          `<b>Un réfrigérateur</b> avec congélateur : un modèle combiné de 300 litres, comme le <a href="${prodUrl(by("fr1"))}">${esc(full(by("fr1")))}</a>, suffit largement pour une personne.`,
          `<b>Une plaque de cuisson</b> : une plaque induction 3 foyers prend peu de place et chauffe vite.`,
          `<b>Un micro-ondes grill</b> : il remplace le four pour la plupart des plats, et tient sur un plan de travail.`,
          `<b>Un lave-linge</b>, si le logement a une arrivée d'eau : vérifiez-le dès la visite.`,
          `<b>Un ordinateur portable</b> pour les cours : un 15 pouces polyvalent comme le <a href="${prodUrl(by("pc1"))}">${esc(full(by("pc1")))}</a> couvre bureautique et visioconférences.`])],
        ["Ce que vous pouvez laisser de côté", `<p>Le lave-vaisselle et le four encastrable ont rarement leur place dans un studio. Le sèche-linge non plus : un étendoir suffit. Mieux vaut un équipement compact et sobre en énergie que des appareils surdimensionnés.</p>`],
        ["Les aides à connaître", ul([
          "<b>L'aide au logement de la CAF</b> : à demander dès l'entrée dans les lieux, elle dépend de vos ressources et du loyer.",
          "<b>La garantie Visale</b> d'Action Logement : une caution gratuite, qui remplace un garant pour la plupart des étudiants.",
          "<b>Les aides de votre école ou du Crous</b> : certains établissements proposent des aides à l'installation."])],
        ["Quel budget prévoir ?", `<p>Les trois appareils de cuisine (réfrigérateur, plaque et micro-ondes) coûtent ${eur(STU[0].neuf)} neufs, et ${eur(STU[2].neuf)} avec le lave-linge et un PC portable. Avec le <a href="/pack-etudiant/">pack rentrée étudiant</a>, c'est ${eur(STU[0].m36)} par mois pour la cuisine, ou ${eur(STU[1].m36)} avec le PC, sur 36 mois et sans apport.</p>`],
      ],
      faq: [["Que faut-il pour équiper un studio étudiant ?", "Dans un studio vide : un réfrigérateur avec congélateur, une plaque de cuisson, un micro-ondes, et si possible un lave-linge. Ajoutez un ordinateur portable pour les cours."],
            ["Que doit contenir un studio meublé ?", "Un logement loué meublé doit notamment comporter des plaques de cuisson, un four ou un micro-ondes, un réfrigérateur avec compartiment congélation, de la vaisselle, une literie, une table et des sièges."],
            ELIG] },
  ];
  const guideCard = (g) => `<article class="pk"><h3><a href="/guides/${g.slug}/">${esc(g.nav)}</a></h3><p class="sp">${esc(g.lead)}</p><a class="btn btn-line" href="/guides/${g.slug}/" style="margin-top:auto">Lire le guide</a></article>`;
  for (const g of GUIDES) {
    const url = `/guides/${g.slug}/`, trail = [["Accueil", "/"], ["Guides", "/guides/"], [g.nav, url]];
    const d = g.d || 24, others = GUIDES.filter((x) => x !== g);
    const html = head({ title: g.title + " | Foyo", desc: g.desc, url, ld: [crumbsLd(trail), article(url, g.title, g.desc), faqLd(g.faq)] }) +
      crumbs(trail) +
      `<section class="hero"><div class="wrap"><p class="kick">Guide Foyo · mis à jour le ${new Date(TODAY).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</p><h1>${esc(g.title)}</h1><p class="lead">${esc(g.lead)}</p></div></section>` +
      `<section class="s w"><div class="wrap prose guide">${g.body.map(([h, t]) => `<h2>${esc(h)}</h2>${t.startsWith("<") ? t : `<p>${t}</p>`}`).join("")}</div></section>` +
      `<section class="s"><div class="wrap"><h2>Les packs adaptés</h2><div class="packs">${g.packs.map((k) => packCard(k, d)).join("")}</div><p style="margin-top:18px"><a href="${g.more[0]}">${esc(g.more[1])} →</a></p></div></section>` +
      faqOf(g.faq) +
      `<section class="s w"><div class="wrap"><h2>À lire aussi</h2><div class="packs">${others.map(guideCard).join("")}</div></div></section>` + foot();
    write(url, html); urls.push([url, "0.7"]);
  }
  {
    const url = "/guides/", trail = [["Accueil", "/"], ["Guides", url]];
    const desc = "Nos guides pour préparer un emménagement : checklist étape par étape, budget pour équiper un premier appartement, équipement d'un studio étudiant.";
    const html = head({ title: "Guides emménagement : checklist, budget et équipement | Foyo", desc, url,
        ld: [crumbsLd(trail), { "@context": "https://schema.org", "@type": "ItemList", name: "Guides emménagement", itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE}/guides/${g.slug}/`, name: g.title })) }] }) +
      crumbs(trail) +
      `<section class="hero"><div class="wrap"><h1>Guides pour bien emménager</h1><p class="lead">Les démarches dans l'ordre, les vrais prix de l'équipement et nos conseils pour s'installer sans se ruiner.</p></div></section>` +
      `<section class="s w"><div class="wrap"><div class="packs">${GUIDES.map(guideCard).join("")}</div></div></section>` + foot();
    write(url, html); urls.push([url, "0.6"]);
  }

  /* --- Partenaires --- */
  {
    const url = "/partenaires/", trail = [["Accueil", "/"], ["Partenaires", url]];
    const SEG = [
      ["Agences immobilières et gestionnaires", "Proposez à vos locataires un logement prêt à vivre dès la remise des clés : l'électroménager est livré et installé la veille, sans démarche de votre côté.", "agence"],
      ["Résidences étudiantes et écoles", "Vos étudiants arrivent de loin, souvent sans équipement. Orientez-les vers un pack rentrée livré avant leur arrivée, payé par mois et sans apport.", "residence"],
      ["Déménageurs", "Complétez votre offre : vos clients trouvent leur nouveau logement équipé le jour où vous livrez les cartons, et repartent sans leurs vieux appareils.", "demenageur"],
      ["Entreprises, RH et relocation", "Facilitez la mobilité de vos salariés, alternants et nouvelles recrues : un logement équipé à l'arrivée, sans avance de frais pour eux.", "entreprise"],
    ];
    const FS = (CONFIG && CONFIG.FORMSPREE) || "";
    const desc = "Agences immobilières, résidences étudiantes, déménageurs, entreprises : proposez un logement équipé dès l'arrivée avec Foyo. Écrivez-nous pour en parler.";
    const html = head({ title: "Devenir partenaire : agences, résidences, entreprises | Foyo", desc, url, ld: [crumbsLd(trail)] }) +
      crumbs(trail) +
      `<section class="hero"><div class="wrap"><h1>Partenaires : offrez un logement prêt à vivre dès l'arrivée</h1><p class="lead">Vous accompagnez des personnes qui emménagent ? Avec Foyo, elles trouvent leur électroménager livré, installé et branché la veille de leur arrivée, payé par mois et sans apport. Vous, vous n'avez rien à gérer.</p></div></section>` +
      `<section class="s w"><div class="wrap"><h2>Pour qui ?</h2><div class="packs seg">${SEG.map(([h, t, v]) => `<article class="pk"><h3>${esc(h)}</h3><p class="sp">${esc(t)}</p><a class="btn btn-line" href="#contact" data-seg="${v}" style="margin-top:auto">Nous écrire</a></article>`).join("")}</div></div></section>` +
      `<section class="s steps-w"><div class="wrap"><h2>Comment ça se passe</h2><ol class="steps">
<li><b>Vous nous écrivez</b>Quelques mots sur votre activité et le nombre de personnes que vous accompagnez.</li>
<li><b>On en parle</b>Nous définissons ensemble le fonctionnement : lien dédié, documentation à remettre, suivi des demandes.</li>
<li><b>Vous recommandez Foyo</b>Vos clients, étudiants ou salariés choisissent leur pack et leur date en ligne.</li>
<li><b>Nous gérons le reste</b>Dossier, livraison, installation, reprise et service après-vente pendant tout le contrat.</li></ol></div></section>` +
      `<section class="s"><div class="wrap prose"><h2>Ce que vos clients y gagnent</h2>${ul([
        "<b>Un logement équipé dès le premier soir</b>, livré et installé la veille de l'arrivée.",
        "<b>Aucune avance de frais</b> : seul le premier loyer est prélevé à la signature.",
        "<b>Des appareils neufs</b> de grandes marques, avec les pannes couvertes pendant tout le contrat.",
        "<b>Des prix affichés</b> : mensualité, coût total et prix pour garder l'appareil, avant tout engagement."])}</div></section>` +
      `<section class="s w" id="contact"><div class="wrap"><h2>Parlons de votre projet</h2><p style="max-width:760px">Remplissez ce formulaire : une personne de l'équipe vous répond par e-mail sous 24 heures ouvrées. Vous pouvez aussi écrire directement à <a href="mailto:contact@chezfoyo.fr">contact@chezfoyo.fr</a>.</p>
<form class="form" id="pf" novalidate>
<label>Nom et prénom<input name="nom" autocomplete="name" required></label>
<label>Organisation<input name="organisation" autocomplete="organization" required></label>
<label>Vous êtes<select name="type" required><option value="">Choisir</option>${SEG.map(([h, , v]) => `<option value="${v}">${esc(h)}</option>`).join("")}<option value="autre">Autre</option></select></label>
<label>E-mail professionnel<input name="email" type="email" autocomplete="email" required></label>
<label><span>Téléphone <small>(facultatif)</small></span><input name="telephone" type="tel" autocomplete="tel"></label>
<label>Ville ou zone<input name="ville" autocomplete="address-level2"></label>
<label class="full">Votre message<textarea name="message" rows="5" required placeholder="Votre activité, le nombre de personnes accompagnées par an, vos attentes."></textarea></label>
<p class="fine full">Vos informations servent uniquement à vous répondre. Voir notre <a href="/#confidentialite">politique de confidentialité</a>.</p>
<div class="full"><button class="btn btn-blue" type="submit">Envoyer ma demande</button></div>
<p class="msg full" id="pf-msg" role="status" hidden></p>
</form></div></section>
<script>(function(){var FS=${JSON.stringify(FS)},f=document.getElementById("pf"),m=document.getElementById("pf-msg");
document.querySelectorAll("[data-seg]").forEach(function(a){a.addEventListener("click",function(){f.type.value=a.dataset.seg})});
function say(t,ok){m.hidden=false;m.textContent=t;m.className="msg full"+(ok?" ok":" err")}
f.addEventListener("submit",function(e){e.preventDefault();var bad=[].find.call(f.elements,function(x){return x.willValidate&&!x.checkValidity()});
if(bad){say("Merci de compléter : "+bad.parentNode.firstChild.textContent.trim()+".");bad.focus();return}
var d={};[].forEach.call(f.elements,function(x){if(x.name)d[x.name]=x.value.trim()});var sel=f.type.options[f.type.selectedIndex].text;
var sub="Partenariat Foyo : "+d.organisation;
if(FS){var b=f.querySelector("button");b.disabled=true;fetch(FS,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(Object.assign({_subject:sub,_replyto:d.email},d))})
.then(function(r){if(!r.ok)throw 0;f.reset();say("Merci, votre demande est bien envoyée. Nous vous répondons sous 24 heures ouvrées.",true)})
.catch(function(){say("L'envoi n'a pas abouti. Écrivez-nous directement à contact@chezfoyo.fr.")}).finally(function(){b.disabled=false});return}
var body="Nom : "+d.nom+"\\nOrganisation : "+d.organisation+"\\nType : "+sel+"\\nE-mail : "+d.email+"\\nTéléphone : "+(d.telephone||"-")+"\\nVille ou zone : "+(d.ville||"-")+"\\n\\n"+d.message;
location.href="mailto:contact@chezfoyo.fr?subject="+encodeURIComponent(sub)+"&body="+encodeURIComponent(body);
say("Votre messagerie s'ouvre avec la demande déjà rédigée : il ne reste qu'à l'envoyer. Rien ne s'ouvre ? Écrivez à contact@chezfoyo.fr.",true)})})();</script>` + foot();
    write(url, html); urls.push([url, "0.6"]);
  }
};
