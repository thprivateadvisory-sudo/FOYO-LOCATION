/* E-mail de confirmation de commande Foyo (HTML compatible Gmail, Outlook, Apple Mail, Orange…).
   mailCommande(cmd) -> { subject, html, text }   ·   mailBoutique(cmd) -> { subject, html, text } (copie interne)
   cmd = { numero, date, prenom, nom, email, tel, adresse:[lignes], articles:[{nom, qte, prix, img, coloris}],
           total, paiement ("carte" | "klarna" | ""), facture (url ou ""), meubles (bool), livraison: {debut, fin} | null,
           dateSouhaitee }                                                                                  */
const SITE = "https://chezfoyo.fr";
const C = { ink: "#101A2C", ink2: "#3C475C", muted: "#5D6577", rule: "#DFE2E9", paper: "#F3F4F7", cream: "#FBF6EF",
  blue: "#183BCC", red: "#D33A1C", yellow: "#FFC93C", green: "#0F7A55", greenWash: "#E3F3EC", white: "#FFFFFF" };
const DISPLAY = "'Sora','Plus Jakarta Sans',Helvetica,Arial,sans-serif";
const BODY = "'Plus Jakarta Sans',Helvetica,Arial,sans-serif";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const euros = (cents) => (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).replace(/ /g, " ") + " €";
const jour = (d) => d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long", timeZone: "Europe/Paris" });

/* Livraison meubles : 3 à 7 jours ouvrés (comme sur le site) */
export const fenetreLivraison = (depuis = new Date()) => {
  const ajoute = (n) => { const d = new Date(depuis); let k = 0; while (k < n) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w && w !== 6) k++; } return d; };
  return { debut: ajoute(3), fin: ajoute(7) };
};

const pre = (t) => `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(t)}${"&#8203;&nbsp;".repeat(60)}</div>`;

const etapes = (meubles) => {
  const L = meubles ? ["Confirmée", "Préparée", "Expédiée", "Livrée"] : ["Confirmée", "Date fixée", "En route", "Livrée"];
  const cell = (t, i) => {
    const on = i === 0;
    return `<td align="center" width="25%" style="padding:0 2px;vertical-align:top">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td width="28" height="28" align="center" style="width:28px;height:28px;border-radius:14px;background:${on ? C.green : C.white};border:2px solid ${on ? C.green : C.rule};color:${on ? C.white : C.muted};font:700 13px/24px ${BODY}">${on ? "&#10003;" : i + 1}</td></tr></table>
      <div style="font:${on ? 700 : 500} 12px/16px ${BODY};color:${on ? C.ink : C.muted};padding-top:8px">${t}</div></td>`;
  };
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};border-radius:14px"><tr><td style="padding:18px 10px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${L.map(cell).join("")}</tr></table></td></tr></table>`;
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

const coque = (pre_, corps) => `<!DOCTYPE html><html lang="fr" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8">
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
Vous recevez cet e-mail suite à votre commande sur chezfoyo.fr.</td></tr>
</table></td></tr></table></body></html>`;

export function mailCommande(c) {
  const fen = c.livraison;
  const livTxt = c.meubles && fen ? `entre le ${jour(fen.debut)} et le ${jour(fen.fin)}` : "";
  const subject = `Commande ${c.numero} confirmée · Merci ${c.prenom || ""}`.replace(/ · Merci $/, "").trim();
  const paye = c.paiement === "klarna" ? "Payé avec Klarna" : c.paiement === "carte" ? "Payé par carte bancaire" : "Paiement reçu";

  const hero = `<tr><td bgcolor="${C.ink}" style="background:${C.ink};border-radius:20px 20px 0 0;padding:0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="pad" style="padding:38px 32px 34px">
    <div style="font:800 12px/16px ${BODY};letter-spacing:1.6px;text-transform:uppercase;color:${C.yellow}">Excellent choix. Vraiment.</div>
    <div class="h1" style="font:800 34px/40px ${DISPLAY};letter-spacing:-0.8px;color:${C.white};padding-top:12px">Merci${c.prenom ? " " + esc(c.prenom) : ""},<br>votre commande est confirmée.</div>
    <div style="font:500 15px/23px ${BODY};color:#C9CFDB;padding-top:14px">${c.meubles ? "On s’occupe de tout. Vous n’avez plus qu’à faire de la place." : "On s’occupe de tout. Vous n’avez plus qu’à nous dire quand passer."}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>
      <td style="background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:999px;padding:8px 16px;font:600 13px/18px ${BODY};color:${C.white}">Commande <b style="color:${C.yellow}">${esc(c.numero)}</b> · ${esc(c.date)}</td></tr></table>
  </td></tr></table></td></tr>`;

  const liv = c.meubles
    ? `<div style="font:800 13px/18px ${BODY};letter-spacing:.4px;text-transform:uppercase;color:${C.green}">Livraison offerte</div>
       <div style="font:700 18px/25px ${DISPLAY};color:${C.ink};padding-top:4px">${livTxt ? "Prévue " + livTxt : "Sous 3 à 7 jours ouvrés"}</div>
       <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding-top:6px">Livré à domicile avec suivi. Vous recevez le numéro de suivi par e-mail dès l’expédition. Meuble livré en kit, avec sa notice.</div>`
    : `<div style="font:800 13px/18px ${BODY};letter-spacing:.4px;text-transform:uppercase;color:${C.green}">Livraison comprise</div>
       <div style="font:700 18px/25px ${DISPLAY};color:${C.ink};padding-top:4px">On vous appelle sous 24 h ouvrées</div>
       <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding-top:6px">Pour fixer ensemble le jour de livraison${c.dateSouhaitee ? ` (date souhaitée : <b>${esc(c.dateSouhaitee)}</b>)` : ""}. Livraison partout en France métropolitaine.</div>`;

  const sous = c.articles.reduce((s, a) => s + a.prix * a.qte, 0);
  const totaux = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px">
    <tr><td style="padding:12px 0 4px;font:500 14px/20px ${BODY};color:${C.ink2}">Sous-total</td><td align="right" style="padding:12px 0 4px;font:500 14px/20px ${BODY};color:${C.ink2}">${euros(sous)}</td></tr>
    <tr><td style="padding:4px 0;font:500 14px/20px ${BODY};color:${C.ink2}">Livraison</td><td align="right" style="padding:4px 0;font:700 14px/20px ${BODY};color:${C.green}">${c.meubles ? "Offerte" : "Comprise"}</td></tr>
    <tr><td style="padding:12px 0 0;border-top:2px solid ${C.ink};font:800 17px/24px ${DISPLAY};color:${C.ink}">Total TTC</td><td align="right" style="padding:12px 0 0;border-top:2px solid ${C.ink};font:800 22px/28px ${DISPLAY};color:${C.red}">${euros(c.total)}</td></tr>
    <tr><td colspan="2" style="padding:6px 0 0;font:500 13px/19px ${BODY};color:${C.muted}">${paye}${c.paiement === "klarna" ? " : vos échéances se gèrent dans l’application Klarna." : "."}</td></tr></table>`;

  const adresse = `<td class="col" width="50%" style="vertical-align:top;padding-right:10px">
      <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Livraison à</div>
      <div style="font:500 14px/21px ${BODY};color:${C.ink};padding-top:6px">${[c.nom, ...c.adresse].filter(Boolean).map(esc).join("<br>")}${c.tel ? `<br>${esc(c.tel)}` : ""}</div></td>
    <td class="col" width="50%" style="vertical-align:top;padding-left:10px">
      <div style="font:800 12px/16px ${BODY};letter-spacing:1px;text-transform:uppercase;color:${C.muted}">Votre facture</div>
      <div style="font:500 14px/21px ${BODY};color:${C.ink};padding-top:6px">${c.facture ? `<a href="${esc(c.facture)}" style="color:${C.blue};font-weight:700">Télécharger la facture</a><br>` : "Sur simple demande à contact@chezfoyo.fr<br>"}${esc(c.email || "")}</div></td>`;

  const suite = [
    ["1", c.meubles ? "Préparation" : "Prise de rendez-vous", c.meubles ? "Votre commande part de notre entrepôt en France." : "Un conseiller Foyo vous appelle pour choisir le jour."],
    ["2", c.meubles ? "Expédition" : "Livraison", c.meubles ? "Un e-mail avec le numéro de suivi, pour savoir où il en est." : "Livré chez vous, déballé et vérifié avec vous."],
    ["3", "Profitez", "14 jours pour changer d’avis, garantie légale de 2 ans."],
  ].map(([n, t, d]) => `<tr><td width="36" style="vertical-align:top;padding:0 0 14px"><div style="width:26px;height:26px;border-radius:13px;background:${C.yellow};font:800 13px/26px ${BODY};color:${C.ink};text-align:center">${n}</div></td>
    <td style="vertical-align:top;padding:2px 0 14px;font:500 14px/21px ${BODY};color:${C.ink2}"><b style="color:${C.ink}">${t}</b> · ${d}</td></tr>`).join("");

  const corps = `${hero}
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};padding:28px 32px 6px">${etapes(c.meubles)}</td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};padding:18px 32px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.greenWash};border-radius:14px"><tr><td style="padding:18px 20px">${liv}</td></tr></table></td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};padding:28px 32px 0">
  <div style="font:800 20px/26px ${DISPLAY};color:${C.ink}">Votre commande</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px">${c.articles.map(ligneArticle).join("")}</table>
  ${totaux}</td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};padding:26px 32px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${C.rule}"><tr><td style="padding-top:22px"></td></tr><tr>${adresse}</tr></table></td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};padding:26px 32px 0">
  <div style="font:800 20px/26px ${DISPLAY};color:${C.ink};padding-bottom:14px">Et maintenant&nbsp;?</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${suite}</table></td></tr>
<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};border-radius:0 0 20px 20px;padding:8px 32px 34px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.cream};border-radius:14px"><tr><td style="padding:20px">
    <div style="font:700 16px/22px ${DISPLAY};color:${C.ink}">Une question sur votre commande&nbsp;?</div>
    <div style="font:500 14px/21px ${BODY};color:${C.ink2};padding:6px 0 14px">Répondez simplement à cet e-mail ou écrivez à <a href="mailto:contact@chezfoyo.fr" style="color:${C.blue};font-weight:700">contact@chezfoyo.fr</a> en rappelant le numéro <b>${esc(c.numero)}</b>. Une vraie personne vous répond.</div>
    ${btn(SITE + "/meubles/", "Continuer mes achats")}</td></tr></table></td></tr>`;

  const html = coque(`Commande ${c.numero} confirmée${livTxt ? " · livraison prévue " + livTxt : ""}. Merci pour votre confiance !`, corps);
  const text = [`Merci${c.prenom ? " " + c.prenom : ""}, votre commande ${c.numero} est confirmée.`, "",
    ...c.articles.map((a) => `- ${a.nom}${a.coloris ? ` (${a.coloris})` : ""} x${a.qte} : ${euros(a.prix * a.qte)}`),
    `Livraison : ${c.meubles ? "offerte" : "comprise"}`, `Total TTC : ${euros(c.total)} (${paye})`, "",
    c.meubles ? `Livraison prévue ${livTxt || "sous 3 à 7 jours ouvrés"}, avec suivi par e-mail.` : "Nous vous appelons sous 24 h ouvrées pour fixer la date de livraison.",
    `Adresse : ${[c.nom, ...c.adresse].filter(Boolean).join(", ")}`, c.facture ? `Facture : ${c.facture}` : "", "",
    "Une question ? Répondez à cet e-mail ou écrivez à contact@chezfoyo.fr.", "Foyo · chezfoyo.fr"].filter((l, i, t) => l || t[i - 1]).join("\n");
  return { subject, html, text };
}

/* Copie pour la boutique : tout ce qu'il faut pour passer la commande chez le fournisseur */
export function mailBoutique(c) {
  const subject = `🛒 Nouvelle commande ${c.numero} · ${euros(c.total)} · ${c.articles.map((a) => a.nom).join(", ")}`.slice(0, 180);
  const rows = c.articles.map((a) => `<tr><td style="padding:6px 0;border-bottom:1px solid ${C.rule}">${esc(a.nom)}${a.coloris ? ` <i>(${esc(a.coloris)})</i>` : ""}</td><td align="center" style="padding:6px 8px;border-bottom:1px solid ${C.rule}">x${a.qte}</td><td align="right" style="padding:6px 0;border-bottom:1px solid ${C.rule}">${euros(a.prix * a.qte)}</td></tr>`).join("");
  const corps = `<tr><td bgcolor="${C.white}" class="pad" style="background:${C.white};border-radius:20px;padding:28px 32px;font:500 14px/21px ${BODY};color:${C.ink}">
  <div style="font:800 22px/28px ${DISPLAY}">Nouvelle commande ${esc(c.numero)}</div>
  <div style="color:${C.muted};padding:4px 0 16px">${esc(c.date)} · ${euros(c.total)} · ${c.paiement === "klarna" ? "Klarna" : c.paiement === "carte" ? "Carte" : "Payé"}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>
  <div style="padding-top:18px"><b>Client</b><br>${[c.nom, ...c.adresse].filter(Boolean).map(esc).join("<br>")}<br>${esc(c.tel || "")}<br><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>
  ${c.dateSouhaitee ? `<div style="padding-top:12px"><b>Date souhaitée</b> : ${esc(c.dateSouhaitee)}</div>` : ""}
  <div style="padding-top:18px;color:${C.muted}">À faire : passer la commande chez le fournisseur avec cette adresse de livraison, puis envoyer le numéro de suivi au client.</div></td></tr>`;
  const text = [`Nouvelle commande ${c.numero} (${c.date}) : ${euros(c.total)}`, ...c.articles.map((a) => `- ${a.nom}${a.coloris ? ` (${a.coloris})` : ""} x${a.qte}`), "",
    [c.nom, ...c.adresse].filter(Boolean).join(", "), c.tel || "", c.email || "", c.dateSouhaitee ? "Date souhaitée : " + c.dateSouhaitee : ""].join("\n");
  return { subject, html: coque(`Nouvelle commande ${c.numero}`, corps), text };
}
