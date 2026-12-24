/* E-mail de confirmation de commande Foyo (HTML compatible Gmail, Outlook, Apple Mail, Orange…).
   mailCommande(cmd) -> { subject, html, text }   ·   mailBoutique(cmd) -> { subject, html, text } (copie interne)
   cmd = { numero, date, prenom, nom, email, tel, adresse:[lignes], articles:[{nom, qte, prix, img, coloris}],
           total, paiement ("carte" | "klarna" | "scalapay" | "virement" | "especes" | "a-regler" | ""), facture (url ou ""), meubles (bool), livraison: {debut, fin} | null,
           dateSouhaitee }                                                                                  */
const SITE = "https://chezfoyo.fr";
const C = { ink: "#101A2C", ink2: "#3C475C", muted: "#5D6577", rule: "#DFE2E9", paper: "#F3F4F7", cream: "#FBF6EF",
  blue: "#183BCC", red: "#D33A1C", yellow: "#FFC93C", green: "#0F7A55", greenWash: "#E3F3EC", blueWash: "#E9EDFB", white: "#FFFFFF" };
const DISPLAY = "'Sora','Plus Jakarta Sans',Helvetica,Arial,sans-serif";
const BODY = "'Plus Jakarta Sans',Helvetica,Arial,sans-serif";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const euros = (cents) => (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).replace(/ /g, " ") + " €";
const jour = (d) => new Date(d).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "Europe/Paris" });

/* Livraison : 3 à 7 jours ouvrés (comme sur le site) ; de et a changent la fenêtre (consoles : voir worker.js) */
export const fenetreLivraison = (depuis = new Date(), de = 3, a = 7) => {
  const ajoute = (n) => { const d = new Date(depuis); let k = 0; while (k < n) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w && w !== 6) k++; } return d; };
  return { debut: ajoute(de), fin: ajoute(a) };
};

const pre = (t) => `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(t)}${"&#8203;&nbsp;".repeat(60)}</div>`;

export const ETAPES = ["confirmee", "preparee", "expediee", "livree"];
const NOMS = ["Confirmée", "Préparée", "Expédiée", "Livrée"];
const etapes = (idx) => {
  const cell = (t, i) => {
    const fait = i <= idx, ici = i === idx;
    return `<td align="center" width="25%" style="padding:0 2px;vertical-align:top">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td width="28" height="28" align="center" style="width:28px;height:28px;border-radius:14px;background:${fait ? C.green : C.white};border:2px solid ${fait ? C.green : C.rule};color:${fait ? C.white : C.muted};font:700 13px/24px ${BODY}">${fait ? "&#10003;" : i + 1}</td></tr></table>
      <div style="font:${ici ? 800 : fait ? 600 : 500} 12px/16px ${BODY};color:${fait ? C.ink : C.muted};padding-top:8px">${t}</div></td>`;
  };
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};border-radius:14px"><tr><td style="padding:18px 10px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${NOMS.map(cell).join("")}</tr></table></td></tr></table>`;
};

const ligneArticle = (a) => `<tr>
  <td width="84" style="padding:14px 0;border-bottom:1px solid ${C.rule};vertical-align:top">
    ${a.img ? `<img src="${esc(a.img)}" width="72" height="72" alt="" style="display:block;width:72px;height:72px;border-radius:10px;background:${C.cream};object-fit:cover;border:0">` : `<div style="width:72px;height:72px;border-radius:10px;background:${C.cream}"></div>`}</td>
  <td style="padding:14px 12px 14px 0;border-bottom:1px solid ${C.rule};vertical-align:top">
    <div style="font:700 15px/21px ${BODY};color:${C.ink}">${esc(a.nom)}</div>
    ${a.coloris ? `<div style="font:500 13px/19px ${BODY};color:${C.muted}">Coloris : ${esc(a.coloris)}</div>` : ""}
    <div style="font:500 13px/19px ${BODY};color:${C.muted}">Quantité : ${a.qte}</div></td>
  <td align="right" style="padding:14px 0;border-bottom:1px solid ${C.rule};vertical-align:top;white-space:nowrap;font:700 15px/21px ${BODY};color:${C.ink}">${euros(a.prix * a.qte)}</td></tr>`;

const btn = (href, label, bg = C.blue) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${bg}" style="border-radius:999px">
  <a href="${esc(href)}" style="display:inline-block;padding:14px 26px;font:700 15px/20px ${BODY};color:${C.white};text-decoration:none;border-radius:999px">${label}</a></td></tr></table>`;

const coque = (pre_, corps, pied = "Vous recevez cet e-mail suite à votre commande sur chezfoyo.fr.") => `<!DOCTYPE html><html lang="fr" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Foyo</title>
<style>@font-face{font-family:"Sora";src:url(${SITE}/fonts/sora.woff2) format("woff2");font-weight:100 800}
@font-face{font-family:"Plus Jakarta Sans";src:url(${SITE}/fonts/plus-jakarta-sans.woff2) format("woff2");font-weight:200 800}
body{margin:0;padding:0;background:${C.paper}} a{color:${C.blue}} img{border:0;outline:none}
@media (max-width:620px){.pad{padding-left:20px!important;padding-right:20px!important}.h1{font-size:28px!important;line-height:34px!important}.col{display:block!important;width:100%!important;padding:0 0 14px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.paper};-webkit-text-size-adjust:100%">${pre(pre_)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}" style="background:${C.paper}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td align="left" style="padding:4px 8px 18px"><a href="${SITE}/"><img src="${SITE}/img/logo-foyo.png" width="80" height="36" alt="Foyo" style="display:block;width:80px;height:auto"></a></td></tr>
${corps}
<tr><td class="pad" style="padding:26px 32px 8px;font:500 12px/19px ${BODY};color:${C.muted};text-align:center">
Foyo · <a href="${SITE}/" style="color:${C.muted}">chezfoyo.fr</a> · <a href="mailto:contact@chezfoyo.fr" style="color:${C.muted}">contact@chezfoyo.fr</a><br>
${pied}</td></tr>
</table></td></tr></table></body></html>`;

/* Textes propres à chaque étape. c.suivi = { transporteur, numero, lien } (étape « expediee ») */
const TEXTES = {
  confirmee: (c) => ({ kick: "Excellent choix. Vraiment.", titre: `Merci${c.prenom ? " " + esc(c.prenom) : ""},<br>votre commande est confirmée.`,
    sous: "On s’occupe de tout. Vous n’avez plus qu’à faire de la place.",
    objet: `Commande ${c.numero} confirmée${c.prenom ? " · Merci " + c.prenom : ""}` }),
  preparee: (c) => ({ kick: "Ça avance", titre: `${c.prenom ? esc(c.prenom) + ", v" : "V"}otre commande<br>est en préparation.`,
    sous: "Elle est en cours de préparation dans notre entrepôt en France. Prochaine étape : l’expédition, et vous recevrez le numéro de suivi par e-mail.",
    objet: `Votre commande ${c.numero} est en préparation` }),
  expediee: (c) => ({ kick: "C’est parti !", titre: `${c.prenom ? esc(c.prenom) + ", v" : "V"}otre commande<br>est en route.`,
    sous: "Votre colis a quitté l’entrepôt. Suivez-le en temps réel avec le numéro ci-dessous.",
    objet: `Votre commande ${c.numero} est en route 🚚` }),
  livree: (c) => ({ kick: "Bien arrivé ?", titre: `${c.prenom ? esc(c.prenom) + ", v" : "V"}otre commande<br>est livrée.`,
    sous: "On espère qu’elle vous plaît déjà. Un souci au montage, une pièce manquante ? Répondez à cet e-mail, on s’en occupe.",
    objet: `Votre commande ${c.numero} est livrée` }),
};

const bloc = (fond, contenu) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${fond};border-radius:14px"><tr><td style="padding:18px 20px">${contenu}</td></tr></table>`;
const surtitre = (t, coul = C.green) => `<div style="font:800 13px/18px ${BODY};letter-spacing:.4px;text-transform:uppercase;color:${coul}">${t}</div>`;
const gros = (t) => `<div style="font:700 18px/25px ${DISPLAY};color:${C.ink};padding-top:4px">${t}</div>`;
const petit = (t) => `<div style="font:500 14px/21px ${BODY};color:${C.ink2};padding-top:6px">${t}</div>`;

/* Encart avis de l'e-mail « Livrée » : 5 étoiles cliquables qui ouvrent /avis/ avec la note déjà choisie */
const lienAvis = (c, n) => `${SITE}/avis/?c=${encodeURIComponent(c.numero)}&t=${encodeURIComponent(c.token || "")}${n ? "&n=" + n : ""}`;
const blocAvis = (c) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};border-radius:14px"><tr><td align="center" style="padding:24px 18px">
  <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Votre avis compte</div>
  <div style="font:800 20px/27px ${DISPLAY};color:${C.ink};padding-top:6px">Comment s’est passée votre commande&nbsp;?</div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:14px auto 4px"><tr>${[1, 2, 3, 4, 5].map((n) =>
    `<td style="padding:0 3px"><a href="${esc(lienAvis(c, n))}" title="${n} étoile${n > 1 ? "s" : ""} sur 5" style="display:block;font:400 38px/42px Arial,sans-serif;color:${C.yellow};text-decoration:none">&#9733;</a></td>`).join("")}</tr></table>
  <div style="font:500 13px/19px ${BODY};color:${C.muted};padding-bottom:14px">Touchez une étoile pour noter, puis laissez un commentaire si vous le souhaitez.</div>
  ${btn(lienAvis(c), "Laisser mon avis", C.ink)}</td></tr></table>`;

/* Encart « Parrainez un ami » (e-mails de commande) : le lien personnel est dans l'espace client */
const blocParrainage = () => bloc(C.blueWash, `<div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.blue}">Parrainage</div>
  <div style="font:800 18px/24px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ pour votre ami, 15&nbsp;€ pour vous</div>
  <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:6px 0 12px">Partagez votre lien : votre ami a 15&nbsp;€ sur sa première commande, et vous gagnez 15&nbsp;€ dès qu’il commande. Sans limite d’amis.</div>
  ${btn(SITE + "/compte/?parrainage=1", "Récupérer mon lien", C.blue)}`);

export function mailCommande(c, etape = "confirmee") {
  const idx = Math.max(0, ETAPES.indexOf(etape)), T = TEXTES[ETAPES[idx]](c);
  const fen = c.livraison;
  const livTxt = fen ? `entre le ${jour(new Date(fen.debut))} et le ${jour(new Date(fen.fin))}` : "";
  const paye = c.paiement === "klarna" ? "Payé avec Klarna" : c.paiement === "scalapay" ? "Payé avec Scalapay" : c.paiement === "carte" ? "Payé par carte bancaire" : c.paiement === "virement" ? "Payé par virement" : c.paiement === "especes" ? "Payé en espèces" : c.paiement === "a-regler" ? "Paiement à régler" : "Paiement reçu";
  const s = c.suivi || {};

  const hero = `<tr><td bgcolor="${C.ink}" style="background:${C.ink};border-radius:20px 20px 0 0;padding:0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" style="padding:38px 32px 34px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1.6px;text-transform:uppercase;color:${C.yellow}">${T.kick}</div>
    <div class="h1" style="font:800 34px/40px ${DISPLAY};letter-spacing:-0.8px;color:${C.white};padding-top:12px">${T.titre}</div>
    <div style="font:500 15px/23px ${BODY};color:#C9CFDB;padding-top:14px">${T.sous}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>
      <td style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:8px 16px;font:600 13px/18px ${BODY};color:${C.white}">Commande <b style="color:${C.yellow}">${esc(c.numero)}</b> · ${esc(c.date)}</td></tr></table>
  </td></tr></table></td></tr>`;

  /* Bloc principal de l'étape */
  let info;
  if (etape === "expediee") {
    info = bloc(C.blueWash, surtitre("Votre colis", C.blue) + gros(s.transporteur ? esc(s.transporteur) : "Colis expédié")
      + (s.numero ? petit(`Numéro de suivi : <b style="color:${C.ink};font-family:monospace;font-size:15px">${esc(s.numero)}</b>`) : "")
      + (livTxt ? petit(`Livraison prévue ${livTxt}.`) : "")
      + (s.lien ? `<div style="padding-top:14px">${btn(s.lien, "Suivre mon colis")}</div>` : ""));
  } else if (etape === "livree") {
    info = bloc(C.greenWash, surtitre("Livré") + gros("Votre commande est arrivée chez vous")
      + petit("Vous avez <b>14 jours</b> pour changer d’avis, et nos produits ont une <b>garantie légale de 2 ans</b>. Le moindre souci : répondez simplement à cet e-mail."));
  } else {
    info = bloc(C.greenWash, surtitre("Livraison offerte") + gros(livTxt ? "Prévue " + livTxt : c.dateEnAttente ? "Date communiquée dès que votre commande est prête" : "Sous 3 à 7 jours ouvrés")
      + petit(etape === "preparee" ? "Dès que votre colis part, vous recevez un e-mail avec le transporteur et le numéro de suivi." : "Livré à domicile avec suivi. Vous recevez le numéro de suivi par e-mail dès l’expédition." + (c.meubles && c.articles.some((a) => a.kit ?? a.meuble) ? " Meuble livré en kit, avec sa notice." : "")));
  }

  const sous = c.articles.reduce((t, a) => t + a.prix * a.qte, 0);
  const totaux = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px">
    <tr><td style="padding:12px 0 4px;font:500 14px/20px ${BODY};color:${C.ink2}">Sous-total</td><td align="right" style="padding:12px 0 4px;font:500 14px/20px ${BODY};color:${C.ink2}">${euros(sous)}</td></tr>
    <tr><td style="padding:4px 0;font:500 14px/20px ${BODY};color:${C.ink2}">Livraison</td><td align="right" style="padding:4px 0;font:700 14px/20px ${BODY};color:${C.green}">Offerte</td></tr>
    <tr><td style="padding:12px 0 0;border-top:2px solid ${C.ink};font:800 17px/24px ${DISPLAY};color:${C.ink}">Total TTC</td><td align="right" style="padding:12px 0 0;border-top:2px solid ${C.ink};font:800 22px/28px ${DISPLAY};color:${C.red}">${euros(c.total)}</td></tr>
    <tr><td colspan="2" style="padding:6px 0 0;font:500 13px/19px ${BODY};color:${C.muted}">${paye}${c.paiement === "klarna" ? " : vos échéances se gèrent dans l’application Klarna." : c.paiement === "scalapay" ? " : vos échéances se gèrent dans l’application Scalapay." : "."}</td></tr></table>`;

  const adresse = `<td class="col" width="50%" style="vertical-align:top;padding-right:10px">
      <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Livraison à</div>
      <div style="font:500 14px/21px ${BODY};color:${C.ink};padding-top:6px">${[c.nom, ...c.adresse].filter(Boolean).map(esc).join("<br>")}${c.tel ? `<br>${esc(c.tel)}` : ""}</div></td>
    <td class="col" width="50%" style="vertical-align:top;padding-left:10px">
      <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Votre facture</div>
      <div style="font:500 14px/21px ${BODY};color:${C.ink};padding-top:6px">${c.facture ? `<a href="${esc(c.facture)}" style="color:${C.blue};font-weight:700">Télécharger la facture</a><br>` : "Sur simple demande à contact@chezfoyo.fr<br>"}${esc(c.email || "")}</div></td>`;

  const suite = [
    ["1", "Préparation", "Votre commande part de notre entrepôt en France."],
    ["2", "Expédition", "Un e-mail avec le numéro de suivi, pour savoir où il en est."],
    ["3", "Profitez", "14 jours pour changer d’avis, garantie légale de 2 ans."],
  ].map(([n, t, d]) => `<tr><td width="36" style="vertical-align:top;padding:0 0 14px"><div style="width:26px;height:26px;border-radius:13px;background:${C.yellow};font:800 13px/26px ${BODY};color:${C.ink};text-align:center">${n}</div></td>
    <td style="vertical-align:top;padding:2px 0 14px;font:500 14px/21px ${BODY};color:${C.ink2}"><b style="color:${C.ink}">${t}</b> · ${d}</td></tr>`).join("");

  const blanc = (pad, html, fin = false) => `<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};${fin ? "border-radius:0 0 20px 20px;" : ""}padding:${pad}">${html}</td></tr>`;
  const premier = etape === "confirmee";
  const corps = hero
    + blanc("28px 32px 6px", etapes(idx))
    + blanc("18px 32px 0", info)
    + (premier && c.compte === false ? blanc("16px 32px 0", bloc("#FFF6DB", `<div style="font:800 16px/22px ${DISPLAY};color:${C.ink}">Créez votre compte en 20 secondes</div>
      <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:6px 0 12px">Retrouvez cette commande et son suivi sur chezfoyo.fr, et gagnez <b>15&nbsp;€ sur la prochaine</b> (dès 150&nbsp;€). Votre e-mail est déjà rempli, il ne manque qu’un mot de passe.</div>
      ${btn(`${SITE}/compte/?inscription=1&email=${encodeURIComponent(c.email || "")}${c.prenom ? "&prenom=" + encodeURIComponent(c.prenom) : ""}`, "Créer mon compte", C.ink)}`)) : "")
    + (etape === "livree" && c.token ? blanc("16px 32px 0", blocAvis(c)) : "")
    + (etape === "livree" || (premier && c.compte === true) ? blanc("16px 32px 0", blocParrainage()) : "")
    + (c.suiviUrl && etape !== "livree" ? blanc("16px 32px 0", `<a href="${esc(c.suiviUrl)}" style="font:700 14px/20px ${BODY};color:${C.blue}">Voir le suivi de ma commande →</a>`) : "")
    + blanc("28px 32px 0", `<div style="font:800 20px/26px ${DISPLAY};color:${C.ink}">${premier ? "Votre commande" : "Dans votre commande"}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px">${c.articles.map(ligneArticle).join("")}</table>${premier ? totaux : ""}`)
    + (premier || etape === "preparee" ? blanc("26px 32px 0", `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${C.rule}"><tr><td style="padding-top:22px"></td></tr><tr>${adresse}</tr></table>`) : "")
    + (premier ? blanc("26px 32px 0", `<div style="font:800 20px/26px ${DISPLAY};color:${C.ink};padding-bottom:14px">Et maintenant&nbsp;?</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${suite}</table>`) : "")
    + blanc("22px 32px 34px", bloc(C.cream, `<div style="font:700 16px/22px ${DISPLAY};color:${C.ink}">Une question sur votre commande&nbsp;?</div>
    <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:6px 0 14px">Répondez simplement à cet e-mail ou écrivez à <a href="mailto:contact@chezfoyo.fr" style="color:${C.blue};font-weight:700">contact@chezfoyo.fr</a> en rappelant le numéro <b>${esc(c.numero)}</b>. Une vraie personne vous répond.</div>
    ${btn(SITE + "/meubles/", etape === "livree" ? "Découvrir les nouveautés" : "Continuer mes achats")}`), true);

  const pretxt = { confirmee: `Commande ${c.numero} confirmée${livTxt ? " · livraison prévue " + livTxt : ""}. Merci pour votre confiance !`,
    preparee: `Votre commande ${c.numero} est en préparation${livTxt ? " · livraison prévue " + livTxt : ""}.`,
    expediee: `Votre colis est en route${s.numero ? " · suivi " + s.numero : ""}.`, livree: "Votre commande est arrivée. Tout est en ordre ?" }[ETAPES[idx]];
  const html = coque(pretxt, corps);
  const text = [T.titre.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/&#39;/g, "'"), `Commande ${c.numero}`, "",
    T.sous, "",
    ...(etape === "expediee" ? [s.transporteur ? "Transporteur : " + s.transporteur : "", s.numero ? "Numéro de suivi : " + s.numero : "", s.lien ? "Suivre le colis : " + s.lien : "", ""] : []),
    ...c.articles.map((a) => `- ${a.nom}${a.coloris ? ` (${a.coloris})` : ""} x${a.qte}${premier ? " : " + euros(a.prix * a.qte) : ""}`),
    ...(premier ? ["Livraison : offerte", `Total TTC : ${euros(c.total)} (${paye})`, "",
      `Adresse : ${[c.nom, ...c.adresse].filter(Boolean).join(", ")}`, c.facture ? `Facture : ${c.facture}` : ""] : []),
    livTxt && etape !== "livree" ? `Livraison prévue ${livTxt}.` : "",
    etape === "livree" && c.token ? `Votre avis compte : notez votre commande en 1 clic sur ${lienAvis(c)}` : "",
    etape === "livree" || (premier && c.compte === true) ? `Parrainez un ami : 15 € pour lui, 15 € pour vous. Votre lien : ${SITE}/compte/?parrainage=1` : "", c.suiviUrl ? `Suivi de commande : ${c.suiviUrl}` : "", "",
    "Une question ? Répondez à cet e-mail ou écrivez à contact@chezfoyo.fr.", "Foyo · chezfoyo.fr"].filter((l, i, t) => l || t[i - 1]).join("\n");
  return { subject: T.objet, html, text };
}

/* Copie pour la boutique : tout ce qu'il faut pour passer la commande chez le fournisseur */
export function mailBoutique(c) {
  const subject = `🛒 Nouvelle commande ${c.numero} · ${euros(c.total)} · ${c.articles.map((a) => a.nom).join(", ")}`.slice(0, 180);
  const rows = c.articles.map((a) => `<tr><td style="padding:6px 0;border-bottom:1px solid ${C.rule}">${esc(a.nom)}${a.coloris ? ` <i>(${esc(a.coloris)})</i>` : ""}</td><td align="center" style="padding:6px 8px;border-bottom:1px solid ${C.rule}">x${a.qte}</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">${euros(a.prix * a.qte)}</td></tr>`).join("");
  const corps = `<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};border-radius:20px;padding:28px 32px;font:500 14px/21px ${BODY};color:${C.ink}">
  <div style="font:800 22px/28px ${DISPLAY}">Nouvelle commande ${esc(c.numero)}</div>
  <div style="color:${C.muted};padding:4px 0 16px">${esc(c.date)} · ${euros(c.total)} · ${c.paiement === "klarna" ? "Klarna" : c.paiement === "scalapay" ? "Scalapay" : c.paiement === "carte" ? "Carte" : c.paiement === "virement" ? "Virement" : c.paiement === "especes" ? "Espèces" : c.paiement === "a-regler" ? "À régler" : "Payé"}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
  <div style="padding-top:18px"><b>Client</b><br>${[c.nom, ...c.adresse].filter(Boolean).map(esc).join("<br>")}<br>${esc(c.tel || "")}<br><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>
  ${c.dateSouhaitee ? `<div style="padding-top:12px"><b>Date souhaitée</b> : ${esc(c.dateSouhaitee)}</div>` : ""}
  <div style="padding-top:18px;color:${C.muted}">À faire : passer la commande chez le fournisseur avec cette adresse de livraison, puis envoyer le numéro de suivi au client.</div></td></tr>`;
  const text = [`Nouvelle commande ${c.numero} (${c.date}) : ${euros(c.total)}`, ...c.articles.map((a) => `- ${a.nom}${a.coloris ? ` (${a.coloris})` : ""} x${a.qte}`), "",
    [c.nom, ...c.adresse].filter(Boolean).join(", "), c.tel || "", c.email || "", c.dateSouhaitee ? "Date souhaitée : " + c.dateSouhaitee : ""].join("\n");
  return { subject, html: coque(`Nouvelle commande ${c.numero}`, corps), text };
}

/* ---------- E-mails du compte client ---------- */
const simple = ({ pretexte, kick, titre, sous, contenu = "", bouton, lien, apres = "", pied }) => coque(pretexte, `
<tr><td bgcolor="${C.ink}" style="background:${C.ink};border-radius:20px 20px 0 0;padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" style="padding:36px 32px 32px">
  <div style="font:800 12px/16px ${BODY};letter-spacing:1.6px;text-transform:uppercase;color:${C.yellow}">${kick}</div>
  <div class="h1" style="font:800 32px/38px ${DISPLAY};letter-spacing:-0.8px;color:${C.white};padding-top:12px">${titre}</div>
  ${sous ? `<div style="font:500 15px/23px ${BODY};color:#C9CFDB;padding-top:14px">${sous}</div>` : ""}</td></tr></table></td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};border-radius:0 0 20px 20px;padding:28px 32px 32px">
  ${contenu}${bouton ? `<div style="padding-top:20px">${btn(lien, bouton)}</div>` : ""}${apres}</td></tr>`, pied);

export function mailCode(prenom, code) {
  const contenu = `<div style="font:500 15px/23px ${BODY};color:${C.ink2}">Voici votre code pour confirmer votre adresse e-mail :</div>
  <div style="margin:18px 0 6px;padding:18px;background:${C.paper};border-radius:14px;text-align:center;font:800 38px/44px ${DISPLAY};letter-spacing:12px;color:${C.ink}">${esc(code)}</div>
  <div style="font:500 13px/20px ${BODY};color:${C.muted}">Il est valable 15 minutes. Si vous n’avez rien demandé, ignorez cet e-mail : sans ce code, personne ne peut utiliser votre adresse.</div>`;
  return { subject: `${code} : votre code Foyo`, text: `Votre code Foyo : ${code}\nValable 15 minutes. Si vous n'avez rien demandé, ignorez cet e-mail.`,
    html: simple({ pretexte: `Votre code : ${code}. Valable 15 minutes.`, kick: "Plus qu’une étape", titre: `${prenom ? esc(prenom) + ", c" : "C"}’est presque fini.`, sous: "On vérifie juste que c’est bien vous. Promis, c’est la seule formalité.", contenu }) };
}

export function mailBienvenue(prenom, offre) {
  const contenu = (offre ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Cadeau de bienvenue</div>
    <div style="font:800 30px/36px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ offerts</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">sur votre prochaine commande dès 150&nbsp;€. Pas de code à retenir : connectez-vous, la remise s’applique toute seule au paiement.</div></td></tr></table>` : "")
    + `<div style="font:800 18px/24px ${DISPLAY};color:${C.ink};padding:24px 0 10px">Votre compte Foyo, c’est :</div>`
    + [["📦", "Toutes vos commandes au même endroit", "avec leur suivi en direct, de « confirmée » à « livrée »."], ["⚡", "Un paiement plus rapide", "votre e-mail est déjà rempli."], ["🛋️", "Des meubles livrés en 3 à 7 jours", "depuis nos entrepôts en France, livraison offerte."]]
      .map(([i, t, d]) => `<div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:0 0 10px">${i}&nbsp; <b style="color:${C.ink}">${t}</b>, ${d}</div>`).join("");
  return { subject: offre ? `Bienvenue chez Foyo${prenom ? ", " + prenom : ""} : 15 € offerts` : `Bienvenue chez Foyo${prenom ? ", " + prenom : ""}`,
    text: `Bienvenue chez Foyo${prenom ? " " + prenom : ""} !\n${offre ? "15 € offerts sur votre prochaine commande dès 150 €, appliqués automatiquement quand vous êtes connecté.\n" : ""}Votre compte : ${SITE}/compte/`,
    html: simple({ pretexte: offre ? "15 € offerts sur votre prochaine commande, rien à faire." : "Votre compte Foyo est prêt.", kick: "Compte créé", titre: `Bienvenue chez Foyo${prenom ? ",<br>" + esc(prenom) : ""}&nbsp;!`,
      sous: "Votre compte est prêt. Vous venez de prendre la meilleure décision de la journée (juste après celle d’ouvrir cet e-mail).", contenu, bouton: "Découvrir les meubles", lien: SITE + "/meubles/" }) };
}

export function mailReinit(prenom, lien) {
  return { subject: "Réinitialiser votre mot de passe Foyo", text: `Pour choisir un nouveau mot de passe (lien valable 1 heure) : ${lien}\nSi vous n'avez rien demandé, ignorez cet e-mail.`,
    html: simple({ pretexte: "Lien valable 1 heure.", kick: "Mot de passe oublié", titre: "Ça arrive aux meilleurs.", sous: `${prenom ? esc(prenom) + ", c" : "C"}liquez sur le bouton pour choisir un nouveau mot de passe. Le lien est valable 1 heure.`,
      bouton: "Choisir un nouveau mot de passe", lien, apres: `<div style="font:500 13px/20px ${BODY};color:${C.muted};padding-top:18px">Vous n’avez rien demandé ? Ignorez cet e-mail, votre mot de passe actuel reste valable.</div>` }) };
}

/* ---------- Parrainage ---------- */
const partage = (lien) => `Je te fais gagner 15 € chez Foyo (meubles livrés en 3 à 7 jours, livraison offerte) : crée ton compte avec mon lien ${lien}`;
const boutonsPartage = (lien) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px"><tr>
  <td style="padding-right:8px">${btn("https://wa.me/?text=" + encodeURIComponent(partage(lien)), "WhatsApp", "#1DA851")}</td>
  <td>${btn("mailto:?subject=" + encodeURIComponent("15 € offerts chez Foyo") + "&body=" + encodeURIComponent(partage(lien)), "Par e-mail", C.ink)}</td></tr></table>`;
const encartLien = (lien) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};border-radius:14px"><tr><td style="padding:16px 18px">
  <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Votre lien personnel</div>
  <div style="font:700 16px/24px monospace;color:${C.blue};padding-top:4px;word-break:break-all"><a href="${esc(lien)}" style="color:${C.blue};text-decoration:none">${esc(lien.replace(/^https:\/\//, ""))}</a></div></td></tr></table>`;

/* Au parrain : un ami vient de passer sa première commande */
export function mailParrainGagne(prenom, filleul, dispo, lien) {
  const ami = filleul ? esc(filleul) : "Votre ami";
  const contenu = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Parrainage réussi</div>
    <div style="font:800 30px/36px ${DISPLAY};color:${C.ink};padding-top:4px">+15&nbsp;€ pour vous</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">${dispo > 1 ? `Vous avez maintenant <b>${dispo} × 15&nbsp;€</b> à utiliser, un par commande dès 150&nbsp;€.` : "À utiliser sur votre prochaine commande dès 150&nbsp;€."} Connectez-vous : la remise s’applique toute seule au paiement.</div></td></tr></table>
    <div style="font:500 15px/23px ${BODY};color:${C.ink2};padding:22px 0 12px">Un ami, 15&nbsp;€. Deux amis, 30&nbsp;€. Vous voyez où on veut en venir. Continuez à partager votre lien :</div>${encartLien(lien)}${boutonsPartage(lien)}`;
  return { subject: `${filleul || "Votre ami"} a commandé : 15 € pour vous${prenom ? ", " + prenom : ""} !`,
    text: `${filleul || "Votre ami"} vient de passer sa première commande chez Foyo grâce à vous : 15 € offerts sur votre prochaine commande dès 150 € (appliqués automatiquement quand vous êtes connecté).\nVotre lien de parrainage : ${lien}\nVotre compte : ${SITE}/compte/`,
    html: simple({ pretexte: `${filleul || "Votre ami"} a commandé grâce à vous. 15 € vous attendent.`, kick: "Merci pour le coup de pouce",
      titre: `${ami} a commandé.<br>Vous gagnez 15&nbsp;€.`, sous: `${prenom ? esc(prenom) + ", m" : "M"}erci de parler de Foyo autour de vous. C’est la plus belle pub du monde, et elle ne nous coûte que des remerciements (et 15&nbsp;€).`,
      contenu, bouton: "Dépenser mes 15 €", lien: SITE + "/meubles/", pied: "Vous recevez cet e-mail car un ami a commandé avec votre lien de parrainage Foyo." }) };
}

/* Invitation à parrainer (modèle de la gestion) : lien personnel du client */
export function mailInviteParrainage(prenom, lien, desabo) {
  const contenu = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Parrainage Foyo</div>
    <div style="font:800 28px/34px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ pour votre ami,<br>15&nbsp;€ pour vous</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:6px">Votre ami crée son compte avec votre lien : 15&nbsp;€ sur sa première commande dès 150&nbsp;€. Dès qu’il a commandé, vous recevez 15&nbsp;€ à votre tour. Sans limite d’amis.</div></td></tr></table>
    <div style="font:500 15px/23px ${BODY};color:${C.ink2};padding:22px 0 12px">Un collègue qui emménage, une sœur qui cherche un canapé, un cousin qui dort encore sur un matelas gonflable : ils ont besoin de vous.</div>${encartLien(lien)}${boutonsPartage(lien)}`;
  return { subject: `${prenom ? prenom + ", o" : "O"}ffrez 15 € à un ami (et gagnez-en 15)`,
    text: `Parrainage Foyo : 15 € pour votre ami, 15 € pour vous dès qu'il a commandé.\nVotre lien personnel : ${lien}\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Votre lien personnel : 15 € pour votre ami, 15 € pour vous.", kick: "Faites des heureux",
      titre: `${prenom ? esc(prenom) + ", v" : "V"}os amis méritent mieux qu’un matelas gonflable.`, sous: "Partagez votre lien Foyo : tout le monde y gagne, vous compris.",
      contenu, bouton: "Voir mon espace parrainage", lien: SITE + "/compte/?parrainage=1", pied: piedPromo(desabo) }) };
}

/* Version humoristique : « Mission spéciale », avec le lien personnel du client */
export function mailParrainageMission(prenom, lien, desabo) {
  const p = String(prenom || "").trim();
  const lignes = [`${p ? p + ", v" : "V"}oici votre objectif : trouver dans votre entourage une personne qui mérite mieux que son canapé actuel.`,
    "Indices pour la repérer : elle s’assoit sur un pouf « en attendant ». Elle range ses pulls sur une chaise. Elle dort sur un matelas qui a connu trois déménagements et deux colocations. Elle dit « c’est provisoire » depuis 2019.",
    "Une fois la cible identifiée, envoyez-lui votre lien secret. Elle recevra 15 € sur sa première commande. Et dès qu’elle aura commandé, vous recevrez 15 € à votre tour. Sans limite d’agents recrutés : 10 amis, 150 €.",
    "Ce message ne s’autodétruira pas. Mais votre lien, lui, ne demande qu’à être partagé."];
  const contenu = lignes.map((l) => `<div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:0 0 14px">${esc(l)}</div>`).join("")
    + signe(`Le QG Foyo<br><span style="font-weight:500;color:${C.muted}">(lunettes noires, budget limité, ambitions immenses)</span>`)
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Prime de mission</div>
    <div style="font:800 28px/34px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ pour votre ami,<br>15&nbsp;€ pour vous</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:6px">Dès 150&nbsp;€ de commande, appliqués tout seuls au paiement. Rien à recopier.</div></td></tr></table>
    <div style="padding-top:16px">${encartLien(lien)}</div>${boutonsPartage(lien)}`;
  return { subject: `${p ? p + ", v" : "V"}otre mission secrète (récompense : 15 €)`,
    text: `Mission spéciale Foyo\n\n${lignes.join("\n\n")}\n\nLe QG Foyo\n\nVotre lien secret : ${lien}\n15 € pour votre ami, 15 € pour vous dès qu'il a commandé.\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Ce message contient un lien secret qui vaut 15 €. Deux fois.", kick: "Mission spéciale", titre: "Votre mission,<br>si vous l’acceptez.",
      sous: "Objectif : sauver un proche d’un canapé fatigué. Récompense : 15&nbsp;€ pour lui, 15&nbsp;€ pour vous.", contenu,
      bouton: "Voir mon espace parrainage", lien: SITE + "/compte/?parrainage=1", pied: piedPromo(desabo) }) };
}

/* ---------- E-mails promotionnels (envoyés depuis /gestion/, uniquement aux clients qui ont accepté les bons plans) ---------- */
const piedPromo = (desabo) => `Vous recevez cet e-mail car vous avez un compte client sur chezfoyo.fr.<br><a href="${esc(desabo)}" style="color:${C.muted}">Ne plus recevoir ces e-mails</a>`;
const paragraphes = (t) => String(t || "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<div style="font:500 15px/23px ${BODY};color:${C.ink2};padding:0 0 12px">${esc(p).replace(/\n/g, "<br>")}</div>`).join("");
const lienSite = (l) => /^https:\/\//.test(l || "") ? l : SITE + "/" + String(l || "meubles/").replace(/^\/+/, "");

/* Relance « 15 € de bienvenue pas encore utilisés » */
export function mailRelanceOffre(prenom, desabo) {
  const contenu = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Toujours là, toujours pour vous</div>
    <div style="font:800 30px/36px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ offerts</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">sur votre commande dès 150&nbsp;€. Pas de code à retenir : connectez-vous, la remise s’applique toute seule au paiement.</div></td></tr></table>`
    + `<div style="font:800 18px/24px ${DISPLAY};color:${C.ink};padding:24px 0 10px">Pourquoi attendre ?</div>`
    + [["🚚", "Livraison offerte", "partout en France."], ["🛋️", "Des meubles livrés en 3 à 7 jours", "depuis nos entrepôts en France."], ["📦", "Suivi en direct", "de « confirmée » à « livrée », depuis votre compte."]]
      .map(([i, t, d]) => `<div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:0 0 10px">${i}&nbsp; <b style="color:${C.ink}">${t}</b>, ${d}</div>`).join("");
  return { subject: `${prenom ? prenom + ", v" : "V"}ous attendez quoi pour commander ? 15 € vous attendent`,
    text: `${prenom ? prenom + ", v" : "V"}ous attendez quoi pour commander ?\nVos 15 € de bienvenue sont toujours là : ils s'appliquent tout seuls dès 150 € d'achat, quand vous êtes connecté.\nDécouvrir : ${SITE}/meubles/\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Vos 15 € de bienvenue n’ont pas encore servi. Ils s’appliquent tout seuls au paiement.", kick: "Vos 15 € vous attendent",
      titre: `${prenom ? esc(prenom) + ", v" : "V"}ous attendez quoi pour commander&nbsp;?`,
      sous: "Vos 15&nbsp;€ de bienvenue n’ont pas encore servi. Ce serait dommage de les laisser filer.", contenu, bouton: "J’en profite", lien: SITE + "/meubles/", pied: piedPromo(desabo) }) };
}

/* Offre de bienvenue : un produit à 0,50 €, livraison offerte, pour les inscrits qui n'ont jamais commandé (page /offre-bienvenue/).
   La liste doit suivre seo/cadeaux.json (nom court, vignette 160 px dans img/cadeaux/mail/). */
const CADEAUX = [["cadeau-guirlande", "Guirlande 20 LED, 2 m"], ["cadeau-crochets", "10 crochets adhésifs"], ["cadeau-mousseur", "Mousseur à lait"],
  ["cadeau-patins", "Patins en feutre"], ["cadeau-attaches", "10 attaches-câbles"]];
export function mailCadeau(prenom, desabo) {
  const lien = SITE + "/offre-bienvenue/";
  const vignette = ([id, nom]) => `<td width="33%" valign="top" align="center" style="padding:6px"><a href="${lien}" style="text-decoration:none;color:${C.ink}">
    <img src="${SITE}/img/cadeaux/mail/${id}.jpg" width="120" height="120" alt="${esc(nom)}" style="display:block;width:120px;height:120px;border-radius:12px;border:0">
    <div style="font:700 13px/17px ${BODY};color:${C.ink};padding-top:8px">${esc(nom)}</div><div style="font:800 15px/20px ${DISPLAY};color:${C.blue};padding-top:2px">0,50&nbsp;€</div></a></td>`;
  const grille = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${CADEAUX.slice(0, 3).map(vignette).join("")}</tr></table>
  <table role="presentation" width="67%" align="center" cellpadding="0" cellspacing="0" border="0"><tr>${CADEAUX.slice(3).map((x) => vignette(x).replace('width="33%"', 'width="50%"')).join("")}</tr></table>`;
  const contenu = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Réservé à votre première commande</div>
    <div style="font:800 30px/36px ${DISPLAY};color:${C.ink};padding-top:4px">Un produit à 0,50&nbsp;€</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">Livraison offerte. Pas de code : choisissez votre produit, connectez-vous, payez 0,50&nbsp;€. C’est tout.</div></td></tr></table>`
    + `<div style="font:800 18px/24px ${DISPLAY};color:${C.ink};padding:24px 0 6px">Lequel vous fait envie&nbsp;?</div>` + grille
    + `<div style="font:500 13px/20px ${BODY};color:${C.muted};padding-top:14px">Un seul produit à 0,50&nbsp;€ par client, pour sa toute première commande sur chezfoyo.fr, avec son compte Foyo. Vous pouvez ajouter d’autres articles à la même commande, au prix habituel. Les 15&nbsp;€ de bienvenue ne s’appliquent pas au produit à 0,50&nbsp;€. Dans la limite des stocks disponibles.</div>`;
  const p = prenom ? esc(prenom) + ", v" : "V";
  return { subject: `${prenom ? prenom + ", v" : "V"}otre premier achat Foyo à 0,50 € (livraison offerte)`,
    text: `${prenom ? prenom + ", v" : "V"}otre premier achat Foyo à 0,50 €, livraison offerte.\nChoisissez un produit parmi 5 (guirlande LED, crochets adhésifs, mousseur à lait, patins en feutre, attaches-câbles), connectez-vous et payez 0,50 €.\nUn seul produit par client, pour la toute première commande.\nJe choisis : ${lien}\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Choisissez un produit, on vous le livre pour 0,50 €. Livraison offerte, sans code.", kick: "Cadeau de bienvenue",
      titre: `${p}otre premier achat Foyo à 0,50&nbsp;€`, sous: "On préfère que vous nous découvriez avec un vrai produit dans les mains. Alors on vous en offre presque un.",
      contenu, bouton: "Je choisis mon produit", lien, pied: piedPromo(desabo) }) };
}

/* Joyeuses fêtes : un cadeau cliquable qui ouvre /joyeuses-fetes/ (mot gentil, puis offres).
   Le prénom est après « # » : il n'est envoyé à aucun serveur. offre = le client a encore ses 15 € de bienvenue. */
export function mailFetes(prenom, offre, desabo) {
  const p = String(prenom || "").trim(), h = new URLSearchParams();
  if (p) h.set("p", p); if (offre) h.set("o", "1");
  const lien = SITE + "/joyeuses-fetes/" + (String(h) ? "#" + h : "");
  const dedans = offre ? "Dedans : un petit mot de toute l’équipe, et vos 15 € de bienvenue qui n’ont pas encore servi." : "Dedans : un petit mot de toute l’équipe, et nos offres de fin d’année.";
  const contenu = `<a href="${esc(lien)}" style="display:block;text-decoration:none"><img src="${SITE}/img/fetes/cadeau-mail.png" width="536" alt="🎁 Votre cadeau : cliquez pour l’ouvrir" style="display:block;width:100%;max-width:536px;height:auto;border-radius:16px;border:0;background:${C.ink};color:${C.white};font:700 18px/60px ${BODY};text-align:center"></a>
    <div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:18px 0 0">${dedans}</div>`;
  return { subject: `${p ? p + ", u" : "U"}n cadeau vous attend 🎁 Joyeuses fêtes !`,
    text: `Joyeuses fêtes${p ? ", " + p : ""} !\n\nToute l’équipe Foyo vous souhaite de très belles fêtes. On vous a préparé un petit cadeau à déballer.\n${dedans}\n\nOuvrir mon cadeau : ${lien}\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Toute l’équipe Foyo pense à vous. Cliquez sur le paquet pour l’ouvrir.", kick: "Joyeuses fêtes", titre: p ? `${esc(p)}, un cadeau vous attend.` : "Un cadeau vous attend.",
      sous: "Toute l’équipe Foyo vous souhaite de très belles fêtes. Cliquez sur le paquet pour l’ouvrir.", contenu, bouton: "Ouvrir mon cadeau", lien, pied: piedPromo(desabo) }) };
}

/* Message libre écrit dans la gestion */
export function mailPromo({ prenom, sujet, titre, message, bouton, lien }, desabo) {
  const perso = (t) => String(t || "").replace(/\{prenom\}/g, prenom || "").replace(/^[\s,]+/, "").replace(/\s+,/g, ",");
  const s = perso(sujet), ti = perso(titre || sujet), m = perso(message), l = lienSite(lien);
  return { subject: s, text: `${ti}\n\n${m}${bouton ? `\n\n${bouton} : ${l}` : ""}\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: m.slice(0, 120), kick: "Les bons plans Foyo", titre: esc(ti), sous: "", contenu: paragraphes(m), bouton: bouton ? esc(bouton) : "", lien: l, pied: piedPromo(desabo) }) };
}

/* Modèles humoristiques : une histoire décalée qui finit sur une vraie raison de commander.
   offre = le client a encore ses 15 € de bienvenue (sinon on met en avant la livraison offerte). */
const encartPromo = (offre) => offre
  ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.yellow};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.ink}">Rien que pour vous</div>
    <div style="font:800 30px/36px ${DISPLAY};color:${C.ink};padding-top:4px">15&nbsp;€ offerts</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">sur votre commande dès 150&nbsp;€. Connectez-vous, la remise s’applique toute seule au paiement.</div></td></tr></table>`
  : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.greenWash};border-radius:16px"><tr><td style="padding:22px 22px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.green}">Bonne nouvelle</div>
    <div style="font:800 26px/32px ${DISPLAY};color:${C.ink};padding-top:4px">Livraison offerte</div>
    <div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:4px">sur les meubles, livrés en 3 à 7 jours depuis nos entrepôts en France.</div></td></tr></table>`;
const signe = (qui) => `<div style="font:700 15px/23px ${BODY};color:${C.ink};padding:4px 0 20px">${qui}</div>`;

export const HUMOUR = {
  confidences: {
    nom: "Le service client se confie",
    sujet: (p) => `${p ? p + ", l" : "L"}e service client a quelque chose à vous avouer`,
    pretexte: "Entre nous… ça ne peut plus durer.",
    kick: "Confidences", titre: "Le service client<br>se confie.",
    sous: "Ce message n’était pas prévu. Mais il fallait que ça sorte.",
    texte: (p) => [`${p ? p + ", o" : "O"}n ne va pas se mentir : ici, c’est calme. Trop calme.`,
      "Le téléphone ne sonne plus. On a rangé trois fois les trombones. Kevin, de la logistique, s’est mis à parler à une plante verte (elle s’appelle Monique, elle est très à l’écoute).",
      "Nous, on est faits pour suivre des colis, rassurer, annoncer des livraisons. Pas pour regarder la pendule.",
      "Alors on vous le demande avec toute la dignité qui nous reste : passez commande. Faites-le pour Kevin. Faites-le pour Monique."],
    signature: "Le service client Foyo<br><span style=\"font-weight:500;color:#5D6577\">(qui va beaucoup mieux depuis qu’il vous a écrit)</span>",
    bouton: "Sauver le service client",
  },
  canape: {
    nom: "Lettre de votre futur canapé",
    sujet: (p) => `${p ? p + ", u" : "U"}ne lettre vous attend (elle vient de l’entrepôt)`,
    pretexte: "Elle a été écrite par quelqu’un qui vous attend depuis longtemps.",
    kick: "Courrier du cœur", titre: "Lettre de votre<br>futur canapé.",
    sous: "Nous l’avons trouvée coincée entre deux cartons. Nous vous la transmettons telle quelle.",
    texte: (p) => [`${p ? p + ", c" : "C"}’est moi.`,
      "Je ne sais pas si vous vous souvenez de moi. Vous avez ouvert ma fiche produit. Vous m’avez regardé. Et puis… plus rien.",
      "Depuis, j’attends dans l’entrepôt. Les cartons d’à côté partent les uns après les autres. Hier, c’était le tour de la commode. Elle avait l’air si heureuse.",
      "Moi, je rêve de votre salon. De vos soirées séries. Même des miettes de chips, je suis prêt à les accepter.",
      "Je ne vous demande qu’une chose : venez me chercher. Enfin, je viens tout seul, la livraison est offerte."],
    signature: "Votre futur canapé<br><span style=\"font-weight:500;color:#5D6577\">Allée 4, étagère du bas, toujours un peu ému</span>",
    bouton: "Aller à sa rencontre",
  },
  entrepot: {
    nom: "Rapport d’incident : l’entrepôt déborde",
    sujet: () => "⚠️ Rapport d’incident n° 042 : l’entrepôt déborde",
    pretexte: "Niveau d’alerte : orange canapé. Votre aide est requise.",
    kick: "Rapport d’incident", titre: "Alerte : l’entrepôt<br>déborde.",
    sous: "Niveau d’alerte : orange canapé. Votre intervention est officiellement requise.",
    texte: (p) => [`${p ? p + ", n" : "N"}ous déclenchons la procédure d’urgence. Voici les faits :`,
      "• 08 h 12 : un lit coffre bloque l’accès à la machine à café.<br>• 09 h 30 : la machine à café, inaccessible, ne produit plus de café.<br>• 09 h 31 : l’équipe entière est en état de choc.",
      "Nos experts ont étudié la situation pendant de longues minutes. Leur conclusion est sans appel : il faut libérer de la place, et vite.",
      "C’est là que vous intervenez. Chaque commande fait reculer la crise. Vous pourriez devenir la personne qui a sauvé le café de toute une équipe."],
    signature: "La cellule de crise Foyo<br><span style=\"font-weight:500;color:#5D6577\">(en manque de café, mais déterminée)</span>",
    bouton: "Intervenir maintenant",
  },
  livreur: {
    nom: "Le livreur qui s’ennuie",
    sujet: (p) => `${p ? p + ", n" : "N"}otre livreur a besoin de vous (c’est sérieux)`,
    pretexte: "Il a nettoyé son camion quatre fois cette semaine.",
    kick: "Avis de recherche", titre: "Notre livreur<br>s’ennuie.",
    sous: "Il s’appelle Jérôme. Et il commence à nous inquiéter.",
    texte: (p) => [`${p ? p + ", J" : "J"}érôme adore son métier. Monter un buffet au 4ᵉ sans ascenseur ? Il sourit. Une armoire dans un escalier en colimaçon ? Il siffle.`,
      "Mais ces derniers temps, les tournées sont courtes. Trop courtes.",
      "Cette semaine, il a lavé son camion quatre fois. Il a appris à faire des origamis avec les bons de livraison. Ce matin, on l’a surpris en train de sonner chez lui-même, « pour garder la main ».",
      "Jérôme a besoin d’une adresse. La vôtre ferait très bien l’affaire. Il promet de s’essuyer les pieds."],
    signature: "Jérôme, livreur Foyo<br><span style=\"font-weight:500;color:#5D6577\">(camion propre, moral en baisse, GPS prêt)</span>",
    bouton: "Donner du travail à Jérôme",
  },
  matelas: {
    nom: "Le matelas jaloux",
    sujet: (p) => `${p ? p + ", v" : "V"}otre matelas actuel ne doit pas lire cet e-mail`,
    pretexte: "Fermez la porte de la chambre avant d’ouvrir. Il pourrait mal le prendre.",
    kick: "Strictement confidentiel", titre: "Votre matelas<br>est jaloux.",
    sous: "Lisez ceci loin de la chambre. Il a l’oreille fine (enfin, l’oreiller).",
    texte: (p) => [`${p ? p + ", s" : "S"}oyons honnêtes : votre matelas sait. Il a senti que vous tourniez un peu plus la nuit. Que vous soupiriez au réveil. Qu’un mal de dos s’installait.`,
      "Et surtout, il a vu passer l’historique de navigation. Les matelas à mémoire de forme. Les couettes douillettes. Les oreillers ergonomiques.",
      "Depuis, il fait la tête. Il grince exprès. Il a même tenté de creuser une bosse pile au milieu, par pure vengeance.",
      "Nous, on ne juge pas. On dit juste qu’après des années de bons et loyaux services, tout le monde mérite une retraite. Lui aussi. Vous aussi, vous méritez mieux."],
    signature: "L’équipe Foyo<br><span style=\"font-weight:500;color:#5D6577\">(on ne dira rien à votre matelas, promis)</span>",
    bouton: "Voir les matelas (discrètement)",
    lien: "meubles/matelas-160/",
  },
};

export function mailHumour(modele, prenom, offre, desabo) {
  const h = HUMOUR[modele], p = String(prenom || "").trim(), lignes = h.texte(p);
  const contenu = lignes.map((l) => `<div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:0 0 14px">${l.startsWith("•") ? l : esc(l)}</div>`).join("")
    + signe(h.signature) + encartPromo(offre);
  const promoTxt = offre ? "15 € offerts sur votre commande dès 150 €, appliqués tout seuls quand vous êtes connecté." : "Livraison offerte sur les meubles, livrés en 3 à 7 jours.";
  return { subject: h.sujet(p),
    text: `${h.titre.replace(/<br>/g, " ")}\n\n${lignes.map((l) => l.replace(/<br>/g, "\n")).join("\n\n")}\n\n${h.signature.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n\n${promoTxt}\n${lienSite(h.lien)}\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: h.pretexte, kick: h.kick, titre: h.titre, sous: h.sous, contenu, bouton: h.bouton, lien: lienSite(h.lien), pied: piedPromo(desabo) }) };
}

/* ---------- Questionnaire « Donnez-nous votre avis » (envoyé depuis /gestion/, bouton « Questionnaire ») ----------
   Ton sincère, sans humour ni promo : on demande un avis franc pour savoir quoi améliorer.
   client = la personne a déjà commandé (sinon on lui demande ce qui l'a retenue). lien = page /questionnaire/ personnelle. */
export function mailQuestionnaire(prenom, lien, desabo, client = true) {
  const p = String(prenom || "").trim();
  const questions = client
    ? ["Comment vous avez entendu parler de Foyo", "Ce qui vous a décidé à commander, et ce qui a failli vous en empêcher", "Ce qu’on devrait améliorer en premier", "Les produits que vous aimeriez trouver chez nous"]
    : ["Comment vous avez entendu parler de Foyo", "Ce qui vous a retenu de commander jusqu’ici", "Ce qu’on devrait améliorer en premier", "Les produits que vous aimeriez trouver chez nous"];
  const lignes = [`${p ? "Bonjour " + p + "," : "Bonjour,"}`,
    client ? "Vous avez commandé chez Foyo, et on aimerait savoir comment ça s’est vraiment passé pour vous. Pas la version polie : la vraie."
      : "Vous avez créé un compte chez Foyo, et on aimerait comprendre ce que vous en pensez. Pas la version polie : la vraie.",
    client ? "On a des tableaux de bord, des chiffres et des réunions qui finissent en retard. Mais rien ne vaut l’avis de quelqu’un qui a vraiment ouvert un de nos colis. Ce sont vos réponses qui décident de ce qu’on change en premier."
      : "On a des tableaux de bord, des chiffres et des réunions qui finissent en retard. Mais rien ne vaut l’avis de quelqu’un qui a vraiment parcouru notre site. Ce sont vos réponses qui décident de ce qu’on change en premier.",
    "Alors n’hésitez pas : une critique franche nous aide bien plus qu’un compliment. Si quelque chose vous a agacé, déçu ou fait hésiter, c’est exactement ce qu’on a besoin de savoir. Vous pouvez même répondre sans donner votre nom."];
  const contenu = lignes.map((l) => `<div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:0 0 14px">${esc(l)}</div>`).join("")
    + bloc(C.paper, `<div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Ce qu’on vous demande</div>`
      + questions.map((q) => `<div style="font:600 14px/21px ${BODY};color:${C.ink};padding-top:8px">•&nbsp; ${esc(q)}</div>`).join("")
      + `<div style="font:500 13px/19px ${BODY};color:${C.muted};padding-top:10px">Environ 2 minutes. Toutes les questions sont facultatives.</div>`)
    + `<div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:20px 0 4px">On lit chaque réponse, une par une. Merci d’avance pour le temps que vous nous accordez.</div>`
    + signe("L’équipe Foyo");
  return { subject: `${p ? p + ", v" : "V"}otre avis sincère sur Foyo (2 minutes)`,
    text: `${lignes.join("\n\n")}\n\nCe qu'on vous demande :\n${questions.map((q) => "- " + q).join("\n")}\n(environ 2 minutes, tout est facultatif)\n\nRépondre : ${lien}\n\nOn lit chaque réponse, une par une. Merci d'avance.\nL'équipe Foyo\n\nNe plus recevoir ces e-mails : ${desabo}`,
    html: simple({ pretexte: "Deux minutes pour nous dire ce qui va, et surtout ce qui ne va pas.", kick: "Votre avis sur Foyo",
      titre: "Dites-nous tout,<br>même ce qui fâche.", sous: "Quelques questions, deux minutes, et vos réponses décident de ce qu’on améliore ensuite.",
      contenu, bouton: "Répondre au questionnaire", lien,
      pied: `Vous recevez cet e-mail car vous ${client ? "avez commandé" : "avez un compte"} sur chezfoyo.fr.<br><a href="${esc(desabo)}" style="color:${C.muted}">Ne plus recevoir ces e-mails</a>` }) };
}

/* ---------- Retard : prévenir le client avec humour (gestion, commande pas encore livrée) ----------
   Les textes sont une base modifiable dans /gestion/ avant l'envoi. La nouvelle date et les excuses sincères sont ajoutées
   d'office par mailRetard : on rit du retard, jamais du client. Pour ajouter un modèle, copier un bloc : il apparaît tout seul dans la gestion. */
const PRODUITS_RETARD = [ /* [nom reconnu, façon d'en parler] ; le premier qui correspond gagne */
  [/^(?!.*(meuble|pied|console tv)).*\bTV\b/i, "votre télé"], [/^(?!GTA).*(PS5|Xbox|Nintendo)/i, "votre console"], [/iPhone|Galaxy [AS]\d|Pixel|Redmi/i, "votre téléphone"],
  [/MacBook|PC portable/i, "votre ordinateur"], [/lave-vaisselle/i, "votre lave-vaisselle"], [/lave-linge/i, "votre lave-linge"], [/sèche-linge/i, "votre sèche-linge"],
  [/réfrigérateur/i, "votre frigo"], [/meuble tv/i, "votre meuble télé"], [/^canapé/i, "votre canapé"], [/^fauteuil/i, "votre fauteuil"], [/^lit\b/i, "votre lit"], [/^matelas/i, "votre matelas"], [/^sapin/i, "votre sapin"],
];
export const produitRetard = (c) => {
  const a = c.articles || [], t = a.length === 1 && a[0].qte === 1 && PRODUITS_RETARD.find(([r]) => r.test(a[0].nom));
  return t ? { quoi: t[1], votre: t[1] } : { quoi: "vos articles", votre: "votre commande" };
};
const maj1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/* Un jeu de modèles par situation (texte = la blague, rassure = la fin qui rassure, toujours avec le sourire). Pas de date tant que ce n'est pas préparé.
   Situations : la commande n'est pas préparée, pas partie, ou en route mais en retard */
export const SITUATIONS = {
  preparation: { nom: "Pas encore préparée", sansDate: true, etapes: ["confirmee", "preparee"], suite: "Vous n’avez rien à faire : vous recevez un e-mail dès qu’elle est préparée, avec la date de livraison, puis le numéro de suivi quand elle part." },
  expedition: { nom: "Préparée, mais pas encore expédiée", etapes: ["preparee"], suite: "Vous n’avez rien à faire : vous recevrez le numéro de suivi par e-mail dès l’expédition." },
  livraison: { nom: "Expédiée, mais la livraison a du retard", etapes: ["expediee"], suite: "Vous n’avez rien à faire : le suivi du colis reste valable." },
};
/* « Préparée » accepte aussi « pas encore préparée » : la commande a pu être passée au fournisseur sans prévenir le client */
export const situationsRetard = (etape) => Object.keys(SITUATIONS).filter((k) => SITUATIONS[k].etapes.includes(etape));
export const RETARD = {
  preparation: {
    fabrique: { nom: "On ne fabrique pas nous-mêmes",
      objet: (p, o) => `Promis, on ne fabrique pas ${o.quoi} nous-mêmes`,
      titre: () => "Pas encore prête. Mais on y travaille.",
      texte: (p, o) => [`${p ? p + ", v" : "V"}otre commande n’est pas encore préparée. Et on vous assure qu’on n’est pas en train de fabriquer ${o.quoi} à la main, au fond d’un garage, avec un tournevis et un tutoriel.`,
        "D’ailleurs, si on s’en occupait nous-mêmes, on aurait été plus rapides. Enfin, c’est ce qu’on aime se dire.",
        "La vérité est plus simple : la préparation a pris du retard, et on préfère vous le dire plutôt que de siffloter en regardant ailleurs."],
      rassure: "Alors respirez, tout va bien : votre commande est entre de bonnes mains (celles qui ne tiennent pas de tournevis). Elle va être prête, et vous serez la première personne prévenue.",
      signature: "L’équipe Foyo (qui a reposé le tournevis)" },
    carton: { nom: "Lettre du carton vide",
      objet: (p) => `${p ? p + ", u" : "U"}n mot de votre carton (il est encore vide)`,
      titre: () => "Un mot de votre carton.",
      texte: (p, o) => [`${p ? p + ", c" : "C"}’est moi, le carton de votre commande.`,
        `Je vais être honnête : je suis vide. On m’a promis ${o.quoi}, alors j’attends, les rabats grands ouverts, avec toute la dignité dont un carton est capable.`,
        "La préparation a pris du retard. Dès qu’on me remplit, on me ferme, on me scotche, et je vous fais prévenir."],
      rassure: "D’ici là, ne vous inquiétez pas : je ne bouge pas, je garde la place au chaud. Je vais être rempli, c’est ma seule ambition dans la vie.",
      signature: "Votre carton (plein d’espoir, à défaut d’autre chose)" },
    cuisine: { nom: "Au restaurant : ça arrive",
      objet: () => "Votre commande est toujours en cuisine",
      titre: () => "Votre commande est toujours en cuisine.",
      texte: (p) => [`${p ? p + ", v" : "V"}ous connaissez ce moment, au restaurant, où le serveur passe devant vous avec des assiettes… pour la table d’à côté ? On en est là.`,
        "Votre commande est bien notée et personne ne l’a oubliée, mais sa préparation a pris du retard.",
        "On vous aurait bien apporté du pain pour patienter. Par e-mail, c’est compliqué."],
      rassure: "Rassurez-vous : votre assiette arrive, et personne d’autre ne partira avec. Dès que c’est prêt, on fait sonner la petite cloche, et vous recevez un e-mail.",
      signature: "Le serveur Foyo (qui évite votre regard)" },
    excuses: { nom: "Les excuses refusées",
      objet: () => "Votre commande a du retard (et nos excuses étaient nulles)",
      titre: () => "On a cherché une bonne excuse.",
      texte: (p) => [`${p ? p + ", v" : "V"}otre commande n’est pas encore préparée. Avant de vous écrire, on a cherché une excuse. Voici celles qui ont été refusées :`,
        "• « Le chien a mangé le bon de commande. » On n’a pas de chien.\n• « Le scotch était en grève. » Le scotch dément.\n• « C’est la faute de Macron. » On a vérifié : pour une fois, il n’y est pour rien.",
        "Il ne restait donc que la vérité : la préparation a pris du retard, et on aurait préféré vous annoncer l’inverse."],
      rassure: "La bonne nouvelle, c’est qu’il n’y a pas besoin d’excuse pour la suite : votre commande va être prête, on s’en occupe, et on vous écrit dès que c’est fait. Même le chien qu’on n’a pas est sur le coup.",
      signature: "La commission des excuses Foyo (dissoute depuis)" },
    simple: { nom: "Sans humour (client pressé ou deuxième retard)",
      objet: (p, o, n) => `Votre commande ${n} a du retard`,
      titre: () => "Votre commande a du retard.",
      texte: (p) => [`${p ? p + ", n" : "N"}ous vous devons une information claire : la préparation de votre commande a pris du retard, et la date annoncée ne sera pas tenue.`,
        "Nous savons que vous comptiez dessus, et nous suivons votre commande de près."],
      rassure: "Soyez tranquille : votre commande est bien enregistrée, elle va être préparée, et nous vous écrivons dès qu’elle est prête.",
      signature: "L’équipe Foyo" },
  },
  expedition: {
    fabrique: { nom: "On ne fabrique pas nous-mêmes",
      objet: (p, o) => `Promis, on ne fabrique pas ${o.quoi} nous-mêmes`,
      titre: () => "On a un peu de retard.",
      texte: (p, o) => [`${p ? p + ", o" : "O"}n préfère vous rassurer tout de suite : non, nous ne sommes pas en train de fabriquer ${o.quoi} à la main, au fond d’un garage, avec un tournevis et un tutoriel.`,
        "D’ailleurs, si on s’en occupait nous-mêmes, on aurait été plus rapides. Enfin, c’est ce qu’on aime se dire.",
        `La vérité est plus simple : ${o.votre} a pris du retard et n’est pas encore en route.`],
      rassure: "Mais rassurez-vous : tout est sous contrôle, votre commande va partir, et sans une seule vis posée par nos soins. C’est plutôt une bonne nouvelle.",
      signature: "L’équipe Foyo (qui a reposé le tournevis)" },
    excuses: { nom: "Les excuses refusées",
      objet: () => "Votre commande a du retard (et nos excuses étaient nulles)",
      titre: () => "On a cherché une bonne excuse.",
      texte: (p, o) => [`${p ? p + ", v" : "V"}otre commande a du retard. Avant de vous écrire, on s’est réunis pour trouver une excuse. Voici celles qui ont été refusées :`,
        "• « Le chien a mangé le bon de commande. » On n’a pas de chien.\n• « Le colis est timide. » Pas prouvé.\n• « C’est la faute de Macron. » On a vérifié : pour une fois, il n’y est pour rien.",
        `Il ne restait donc que la vérité : ${o.votre} n’est pas encore en route, et on aurait préféré vous annoncer l’inverse.`],
      rassure: "La bonne nouvelle : pour la suite, on n’a plus besoin d’excuse. Votre commande va partir, on y veille.",
      signature: "La commission des excuses Foyo (dissoute depuis)" },
    colis: { nom: "Lettre de votre colis",
      objet: (p) => `${p ? p + ", u" : "U"}n mot de votre colis (il est en retard)`,
      titre: () => "Un mot de votre colis.",
      texte: (p) => [`${p ? p + ", c" : "C"}’est moi, votre colis.`,
        "Je sais, on avait dit une date. J’avais même prévu d’arriver en avance, bien coiffé, le scotch impeccable.",
        "Et puis voilà. Je ne suis pas encore parti. Je ne suis pas perdu, je ne vous ai pas oublié, je suis juste… en retard. Comme cet ami qui écrit « j’arrive » alors qu’il est encore sous la douche.",
        "Gardez-moi une place, s’il vous plaît. J’arrive. Pour de vrai, cette fois."],
      rassure: "Alors dormez tranquille : mes affaires sont prêtes, l’adresse est notée, et je ne compte pas descendre au mauvais arrêt.",
      signature: "Votre colis (un peu gêné)" },
    escargot: { nom: "Ce n’est pas un escargot",
      objet: () => "Non, votre livraison n’a pas été confiée à un escargot",
      titre: () => "Ce n’est pas un escargot. On a vérifié.",
      texte: (p, o) => [`${p ? p + ", v" : "V"}u le délai, vous avez le droit de vous poser la question. Alors on répond officiellement : non, nous n’avons pas confié ${o.votre} à un escargot.`,
        "On n’a pas non plus choisi la diligence, le pigeon voyageur ni le pédalo. C’est un retard tout à fait classique, sans aucun animal impliqué.",
        `${maj1(o.votre)} n’est pas encore en route, mais on garde un œil dessus. Les deux yeux, même.`],
      rassure: "Soyez tranquille : votre commande va partir, et avec un vrai moyen de transport. Des roues, un moteur, tout le confort moderne.",
      signature: "L’équipe Foyo (100 % sans escargot)" },
    meteo: { nom: "Bulletin météo du colis",
      objet: () => "Bulletin météo de votre commande : léger retard",
      titre: () => "Bulletin météo de votre commande.",
      texte: (p, o) => [`${p ? p + ", b" : "B"}onjour et bienvenue dans ce bulletin spécial.`,
        `• Aujourd’hui : retard installé sur ${o.votre}, qui n’est pas encore en route.\n• De notre côté : gros coup de chaud et ciel d’excuses.\n• Tendance : nette amélioration, avec arrivée d’un colis par la porte d’entrée.`,
        "Inutile de sortir le parapluie. Nous, on sort les rames."],
      rassure: "Notre prévision, indice de confiance maximal : votre commande va partir, et le soleil revient dans votre salon.",
      signature: "Le service météo Foyo (d’habitude, on vend des meubles)" },
    simple: { nom: "Sans humour (client pressé ou deuxième retard)",
      objet: (p, o, n) => `Votre commande ${n} a du retard`,
      titre: () => "Votre commande a du retard.",
      texte: (p, o) => [`${p ? p + ", n" : "N"}ous vous devons une information claire : ${o.votre} n’est pas encore en route, et la date annoncée ne sera pas tenue.`,
        "Nous savons que vous comptiez dessus. Nous suivons votre commande de près et vous recevrez le numéro de suivi dès son départ."],
      rassure: "Soyez tranquille : votre commande est bien suivie et elle va partir.",
      signature: "L’équipe Foyo" },
  },
  livraison: {
    escargot: { nom: "Ce n’est pas un escargot",
      objet: () => "Non, votre colis n’a pas été confié à un escargot",
      titre: () => "Ce n’est pas un escargot. On a vérifié.",
      texte: (p, o) => [`${p ? p + ", v" : "V"}u le délai, vous avez le droit de vous poser la question. Alors on répond officiellement : non, nous n’avons pas confié ${o.votre} à un escargot.`,
        "Ni à une diligence, ni à un pigeon voyageur, ni à un pédalo. C’est un retard de livraison tout à fait classique, sans aucun animal impliqué.",
        "Votre colis est bien parti, il met juste plus de temps que prévu."],
      rassure: "Alors soyez tranquille : votre colis avance, il va arriver, et il ne laissera aucune trace de bave sur le paillasson.",
      signature: "L’équipe Foyo (100 % sans escargot)" },
    colis: { nom: "Carte postale de votre colis",
      objet: (p) => `${p ? p + ", u" : "U"}ne carte postale de votre colis`,
      titre: () => "Une carte postale de votre colis.",
      texte: (p) => [`${p ? p + ", c" : "C"}’est moi, votre colis. Bons baisers de la route.`,
        "Je suis bien parti, mais le voyage est plus long que prévu. Vous savez, « on arrive bientôt ? », la question des enfants à l’arrière de la voiture ? Je la pose aussi.",
        "Je ne vous ai pas oublié. Gardez-moi une place, et évitez de regarder les autres colis."],
      rassure: "Et surtout, ne vous inquiétez pas : j’ai votre adresse, je suis bien emballé, et je finis toujours par arriver. C’est même tout mon métier.",
      signature: "Votre colis (qui a hâte de voir votre salon)" },
    gps: { nom: "Le GPS recalcule",
      objet: () => "Votre colis : recalcul de l’itinéraire en cours",
      titre: () => "Recalcul de l’itinéraire…",
      texte: (p, o) => [`${p ? p + ", s" : "S"}i votre colis avait un GPS, il dirait : « Dans quelques jours, vous serez arrivé à destination. »`,
        `Oui, quelques jours. On espérait mieux, nous aussi. ${maj1(o.votre)} a bien pris la route, mais la livraison a du retard.`,
        "Faites demi-tour dès que possible ? Surtout pas. On continue tout droit, jusqu’à chez vous."],
      rassure: "Rassurez-vous : la destination est bien enregistrée, c’est chez vous, et on ne coupe pas le moteur avant d’y être.",
      signature: "L’équipe Foyo (copilote un peu tendu)" },
    fabrique: { nom: "On n’est pas venus à pied",
      objet: () => "Promis, on ne vous livre pas à pied",
      titre: () => "Promis, personne ne vient à pied.",
      texte: (p, o) => [`${p ? p + ", o" : "O"}n vous assure que personne n’est en train de traverser la France à pied avec ${o.votre} sur le dos.`,
        "Quoique. À ce rythme, on commence à se demander si on n’aurait pas été plus rapides.",
        "Plus sérieusement : votre colis est parti, mais sa livraison a pris du retard."],
      rassure: "Rassurez-vous : votre colis voyage assis, au sec, et il va arriver chez vous. Les ampoules aux pieds, on les garde pour nous.",
      signature: "L’équipe Foyo (baskets aux pieds, au cas où)" },
    simple: { nom: "Sans humour (client pressé ou deuxième retard)",
      objet: (p, o, n) => `La livraison de votre commande ${n} a du retard`,
      titre: () => "Votre livraison a du retard.",
      texte: (p) => [`${p ? p + ", n" : "N"}ous vous devons une information claire : votre colis est bien parti, mais il n’arrivera pas à la date annoncée.`,
        "Nous savons que vous comptiez dessus. Si vous constatez quoi que ce soit d’anormal sur le suivi, répondez à cet e-mail."],
      rassure: "Soyez tranquille : nous suivons votre colis jusqu’à sa livraison.",
      signature: "L’équipe Foyo" },
  },
};
/* Textes d'un modèle remplis pour une commande, prêts à être modifiés dans la gestion */
export const textesRetard = (c, situation) => { const p = String(c.prenom || "").trim(), o = produitRetard(c);
  return Object.entries(RETARD[situation]).map(([id, m]) => ({ id, nom: m.nom, objet: m.objet(p, o, c.numero), titre: m.titre(p, o), texte: [...m.texte(p, o), m.rassure, m.signature].join("\n\n") })); };

export function mailRetard(c, { objet, titre, texte, sobre, situation }) {
  const sansDate = SITUATIONS[situation].sansDate, dates = sansDate ? "" : `entre le ${jour(c.livraison.debut)} et le ${jour(c.livraison.fin)}`;
  const annonce = sansDate ? "Votre commande va être prête : on vous écrit dès que c’est fait." : `Nouvelle date de livraison : ${dates}.`;
  const ex = (sobre ? "Nous" : "Blague à part, nous") + " sommes désolés pour l’attente. " + SITUATIONS[situation].suite;
  const s = situation === "livraison" && c.suivi || {}, colis = [s.transporteur, s.numero ? "suivi " + s.numero : ""].filter(Boolean).join(" · ");
  const contact = situation === "livraison" ? "Une question, ou cette date ne vous convient pas ? Répondez à cet e-mail, une vraie personne s’en occupe." : (sansDate ? "Une question" : "Cette date ne vous convient pas") + ", ou vous préférez annuler ? Répondez à cet e-mail, une vraie personne s’en occupe.";
  const contenu = String(texte).split(/\n{2,}/).map((l) => `<div style="font:500 15px/24px ${BODY};color:${C.ink2};padding:0 0 14px">${esc(l.trim()).replace(/\n/g, "<br>")}</div>`).join("")
    + `<div style="padding:6px 0 0">${bloc(C.greenWash, surtitre(sansDate ? "Prochaine étape" : "Nouvelle date de livraison") + gros(sansDate ? "Votre commande va être prête" : maj1(dates)) + petit(ex) + (colis ? petit(`<b style="color:${C.ink}">${esc(colis)}</b>`) : ""))}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px">${c.articles.map(ligneArticle).join("")}</table>`
    + `<div style="font:500 14px/21px ${BODY};color:${C.ink2};padding-top:18px">${contact}</div>`;
  return { subject: objet,
    text: [titre, `Commande ${c.numero}`, texte, annonce, ex, colis, s.lien ? `Suivre le colis : ${s.lien}` : "", c.articles.map((a) => `- ${a.nom}${a.coloris ? ` (${a.coloris})` : ""} x${a.qte}`).join("\n"), contact, c.suiviUrl ? `Suivi de commande : ${c.suiviUrl}` : "", "Foyo · chezfoyo.fr"].filter(Boolean).join("\n\n"),
    html: simple({ pretexte: annonce, kick: "Des nouvelles de votre commande", titre: esc(titre), sous: `Commande ${esc(c.numero)} · ${esc(c.date)}`,
      contenu, bouton: s.lien ? "Suivre mon colis" : c.suiviUrl ? "Voir le suivi de ma commande" : "", lien: s.lien || c.suiviUrl }) };
}
