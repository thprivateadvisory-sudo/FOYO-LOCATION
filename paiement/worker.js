/* foyo-paiement : service de paiement dédié à Foyo (Cloudflare Worker), séparé de tout le reste.
   Il ouvre une session Stripe Checkout « intégrée » : le client paie sur chezfoyo.fr, sans quitter le site.
   - Secret à définir dans Cloudflare (Settings > Variables and Secrets) : STRIPE_SECRET_KEY
     = clé restreinte Stripe avec « Checkout Sessions : écriture » (rien d'autre).
   - Le catalogue ci-dessous (PRIX) est écrit par seo/stripe.js : seuls ces prix peuvent être vendus,
     le navigateur ne choisit jamais un montant.
   adaptive_pricing désactivé : paiement en euros uniquement.
   Routes : POST /session {items:[{id,color}], date}  ->  {clientSecret}
            GET  /statut?id=cs_...                     ->  {status, email}
            POST /stripe   (webhook Stripe)            ->  enregistre la commande, e-mail de confirmation + copie boutique
            GET  /suivi?c=FY-…&t=…                     ->  suivi public d'une commande (page /suivi/)
            GET  /admin/commandes, GET /admin/commande?c=…, POST /admin/etape {numero, etape, transporteur, suivi, lien},
                 GET /admin/catalogue, POST /admin/manuelle {prenom, nom, email, tel, adresse, articles:[{id, qte, prix}], paiement, envoyer}
                 GET /admin/avis, POST /admin/avis {numero, action: publier | masquer | supprimer}
                 GET /admin/fournisseurs, POST /admin/fournisseurs {id, fournisseur, lien, achat, notes | lot:[…]}  ->  où acheter chaque produit (privé)
                 GET /admin/achats, POST /admin/achat {numero, achat, note}, POST /admin/prix {numero, total, note}, POST /admin/envoi {to, from, subject, html, text, desabo} (e-mails de l'Espace), POST /admin/depenses {date, type, categorie, libelle, montant | supprime}, POST /admin/objectifs {ca, benefice, commandes}  ->  page /achats/
                 (en-tête Authorization: Bearer ADMIN_TOKEN, page /gestion/)  ->  met à jour l'étape et prévient le client
            GET  /avis?c=FY-…&t=…, POST /avis {c, t, note, commentaire}  ->  avis du client (lien de l'e-mail « Livrée », page /avis/)
            GET  /avis/publics                         ->  avis publiés depuis la gestion (affichés sur le site)
            GET  /admin/clients, POST /admin/promo {modele: offre | cadeau | fetes | parrainage | parrainage-mission | libre | confidences | canape | entrepot | livreur | matelas, emails, sujet, titre, message, bouton, lien, test}
                 ->  comptes inscrits et e-mails promotionnels (seulement aux clients qui ont accepté les bons plans)
            GET|POST /desabo?e=…&t=…                   ->  lien « Ne plus recevoir ces e-mails » des e-mails promotionnels
            GET  /questionnaire?e=…&t=…, POST /questionnaire {e, t, source, nps, convaincu, frein, ameliorer, produits, loa, libre, recontact, anonyme}
                 ->  questionnaire « Donnez-nous votre avis » (page /questionnaire/, lien signé envoyé depuis la gestion)
            GET  /admin/questionnaire, POST /admin/questionnaire {emails, forcer, test | supprimer}  ->  destinataires, réponses, envoi
            GET  /admin/retard?c=…, POST /admin/retard {numero, etape, situation, modele, objet, titre, texte, debut, fin, apercu | test}
                 ->  prévenir d'un retard (préparation, expédition ou livraison) : modèles remplis, aperçu, test, envoi + nouvelle date enregistrée
   Parrainage (voir compte.js) : 15 € pour le filleul (offre de bienvenue), 15 € pour le parrain à la première commande payée du filleul,
            appliqués au paiement dès 150 € (coupon Stripe FOYO-PARRAIN-15, un crédit par commande).
   Commandes stockées dans un Durable Object « Registre » (binding REGISTRE, une seule instance, toujours à jour).
   E-mails (paiement/email.js) envoyés avec Resend : secrets RESEND_API_KEY et STRIPE_WEBHOOK_SECRET.
   Expéditeur commande@chezfoyo.fr (domaine chezfoyo.fr vérifié dans Resend), réponses vers contact@chezfoyo.fr. */
import { DurableObject } from "cloudflare:workers";
import { mailCommande, mailBoutique, fenetreLivraison, ETAPES, mailRelanceOffre, mailPromo, mailHumour, HUMOUR, mailInviteParrainage, mailParrainageMission, mailCadeau, mailFetes, mailQuestionnaire, mailRetard, textesRetard, situationsRetard, SITUATIONS, RETARD } from "./email.js";
import { compte, session as sessionCompte, OFFRE, PARRAIN, creditsDispo, recompenseParrain, lienParrain } from "./compte.js";

/* Le dernier retard annoncé concerne l'étape en cours (sinon la commande a avancé depuis) */
const retardEnCours = (c) => { const r = (c.retards || []).at(-1); return !!r && (!r.etape || r.etape === c.etape); };
/* Registre des commandes : stockage cohérent (une écriture est lue tout de suite) */
export class Registre extends DurableObject {
  async lit(numero) { return (await this.ctx.storage.get("cmd:" + numero)) || null; }
  async ecrit(c) { await this.ctx.storage.put("cmd:" + c.numero, c); }
  async efface(numero) { await this.ctx.storage.delete("cmd:" + numero); }
  /* Efface toutes les commandes d'une adresse e-mail (client de test supprimé) ; renvoie leurs numéros */
  async effaceCommandesDe(email) { const e = String(email).toLowerCase(), k = [], n = [];
    for (const [cle, c] of await this.ctx.storage.list({ prefix: "cmd:" })) if (e && String((c && c.email) || "").toLowerCase() === e) { k.push(cle); n.push(c.numero); }
    if (k.length) await this.ctx.storage.delete(k); return n; }
  async lire(k) { return (await this.ctx.storage.get(k)) || null; }
  async ecrire(k, v) { await this.ctx.storage.put(k, v); }
  async effacer(k) { await this.ctx.storage.delete(k); }
  async commandesDe(email) { const m = await this.ctx.storage.list({ prefix: "cmd:" }), e = String(email).toLowerCase();
    return [...m.values()].filter((c) => String(c.email || "").toLowerCase() === e).sort((a, b) => String(b.cree).localeCompare(String(a.cree))); }
  async listePrefixe(p) { return [...(await this.ctx.storage.list({ prefix: p })).values()]; }
  /* Code de parrainage du compte (créé au premier besoin, unique) : PRENOM-XXXX */
  async codeParrain(email) {
    const u = await this.ctx.storage.get("u:" + email); if (!u) return "";
    if (u.code) return u.code;
    const base = (String(u.prenom || "").normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8) || "FOYO").padEnd(2, "O");
    const A = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; let code;
    do { code = base + "-" + [...crypto.getRandomValues(new Uint8Array(4))].map((x) => A[x % A.length]).join(""); } while (await this.ctx.storage.get("p:" + code));
    u.code = code; await this.ctx.storage.put({ ["p:" + code]: { email }, ["u:" + email]: u }); return code;
  }
  /* Comptes clients avec leurs commandes (nombre, montant), pour la gestion */
  async clients() {
    const cmd = [...(await this.ctx.storage.list({ prefix: "cmd:" })).values()], par = {};
    for (const c of cmd) { const e = String(c.email || "").toLowerCase(); if (!e || c.session === "demo") continue;
      const p = par[e] || (par[e] = { n: 0, total: 0, derniere: "" }); p.n++; p.total += c.total || 0; if (String(c.cree) > p.derniere) p.derniere = c.cree; }
    return [...(await this.ctx.storage.list({ prefix: "u:" })).values()].map((u) => ({ email: u.email, prenom: u.prenom || "", nom: u.nom || "", tel: u.tel || "",
      ville: (u.adresse && u.adresse.ville) || "", cree: u.cree, verifie: !!u.verifie, news: !!u.news && !u.desabo, desabo: u.desabo || null,
      offre: u.offre ? (u.offre.utilisee ? "utilisee" : "dispo") : "aucune", promos: u.promos || [], commandes: par[u.email] || { n: 0, total: 0, derniere: "" },
      parrain: u.parrain || "", filleuls: (u.filleuls || []).length, filleulsClients: (u.filleuls || []).filter((f) => f.commande).length,
      credits: (u.credits || []).filter((x) => !x.utilise).length, creditsUtilises: (u.credits || []).filter((x) => x.utilise).length }))
      /* Joignable : a accepté les bons plans, ou est déjà client (offres pour des produits similaires, art. L34-5 du CPCE), et ne s'est pas désinscrit */
      .map((c) => ({ ...c, joignable: c.verifie && !c.desabo && (c.news || c.commandes.n > 0) }));
  }
  async marquePromo(emails, info) { for (const e of emails) { const u = await this.ctx.storage.get("u:" + e); if (!u) continue;
    u.promos = [...(u.promos || []), info].slice(-20); await this.ctx.storage.put("u:" + e, u); } }
  async consentement(email, oui) { const u = await this.ctx.storage.get("u:" + email); if (!u) return false;
    u.news = !!oui; if (oui) delete u.desabo; else u.desabo = new Date().toISOString(); u.consentement = { oui: !!oui, par: "gestion", date: new Date().toISOString() };
    await this.ctx.storage.put("u:" + email, u); return true; }
  /* Suppression d'un compte depuis la gestion : le compte, ses sessions et codes en cours. Les commandes restent (comptabilité). */
  async supprimeCompte(email) { if (!(await this.ctx.storage.get("u:" + email))) return false;
    const u = await this.ctx.storage.get("u:" + email);
    const s = await this.ctx.storage.list({ prefix: "s:" }), k = ["u:" + email, "v:" + email, ...(u.code ? ["p:" + u.code] : [])];
    for (const [cle, v] of s) if (v && v.email === email) k.push(cle);
    for (const [cle, v] of await this.ctx.storage.list({ prefix: "r:" })) if (v && v.email === email) k.push(cle);
    await this.ctx.storage.delete(k); return true; }
  /* Sans compte (client qui a commandé sans s'inscrire, questionnaire) : on retient quand même le refus */
  async desabonne(email) { const u = await this.ctx.storage.get("u:" + email); if (!u) { await this.ctx.storage.put("stop:" + email, { date: new Date().toISOString() }); return true; }
    u.news = false; u.desabo = new Date().toISOString(); await this.ctx.storage.put("u:" + email, u); return true; }
  /* Questionnaire : tous ceux qu'on peut interroger (clients qui ont commandé + comptes vérifiés), avec envois et réponse */
  async contactsQuestionnaire() {
    const par = {}, fiche = (e) => par[e] || (par[e] = { email: e, prenom: "", nom: "", commandes: 0, total: 0, derniere: "", compte: false, inscrit: "", desabo: false, envois: [], repondu: "" });
    for (const c of (await this.ctx.storage.list({ prefix: "cmd:" })).values()) { const e = String(c.email || "").trim().toLowerCase(); if (!e || c.session === "demo") continue;
      const p = fiche(e); p.commandes++; p.total += c.total || 0; if (String(c.cree) > p.derniere) { p.derniere = c.cree || ""; p.prenom = c.prenom || p.prenom; p.nom = c.nom || p.nom; } }
    for (const u of (await this.ctx.storage.list({ prefix: "u:" })).values()) { if (!u.verifie || !u.email) continue;
      const p = fiche(u.email); p.compte = true; p.inscrit = u.cree || ""; if (u.prenom) p.prenom = u.prenom; if (u.desabo) p.desabo = true; }
    for (const k of (await this.ctx.storage.list({ prefix: "stop:" })).keys()) { const p = par[k.slice(5)]; if (p) p.desabo = true; }
    for (const [k, v] of await this.ctx.storage.list({ prefix: "qs:" })) { const p = par[k.slice(3)]; if (p) { p.envois = v.envois || []; p.repondu = v.repondu || ""; } }
    return Object.values(par);
  }
  async marqueQuestionnaire(email, quoi) { const k = "qs:" + email, v = (await this.ctx.storage.get(k)) || { envois: [] };
    if (quoi === "repondu") v.repondu = new Date().toISOString(); else v.envois = [...(v.envois || []), new Date().toISOString()].slice(-10);
    await this.ctx.storage.put(k, v); }
  async liste() { const m = await this.ctx.storage.list({ prefix: "cmd:" });
    return [...m.values()].map((c) => ({ numero: c.numero, cree: c.cree, etape: c.etape, nom: c.nom, total: c.total, n: c.articles.length, retard: retardEnCours(c) })); }
}
const registre = (env) => env.REGISTRE ? env.REGISTRE.get(env.REGISTRE.idFromName("commandes")) : null;
const SITE = "https://chezfoyo.fr";
const ORIGINS = [SITE, "https://www.chezfoyo.fr", "http://localhost:8765"];
/*PRIX*/const PRIX = {"iph16":{"price":"price_1Uj5FRRmrarRZT7eeCOxjL21","name":"Apple iPhone 16 128 Go","install":false,"img":"img/iph16.jpg","amount":86900},"iph16p":{"price":"price_1Uj5FSRmrarRZT7egLfHLsOH","name":"Apple iPhone 16 Pro 256 Go","install":false,"img":"img/iph16p.jpg","amount":132900},"s25":{"price":"price_1Uj5FTRmrarRZT7eN6uneuL7","name":"Samsung Galaxy S25 256 Go","install":false,"img":"img/s25.jpg","amount":91900},"a56":{"price":"price_1Uj5FTRmrarRZT7eoG1fB4tq","name":"Samsung Galaxy A56 128 Go","install":false,"img":"img/a56.jpg","amount":44900},"pix9a":{"price":"price_1Uj5FURmrarRZT7eOY0qqt2Q","name":"Google Pixel 9a 128 Go","install":false,"img":"img/pix9a.jpg","amount":49900},"rn14":{"price":"price_1Uj5FVRmrarRZT7eRwxswVei","name":"Xiaomi Redmi Note 14 Pro","install":false,"img":"img/rn14.jpg","amount":34900},"tv43":{"price":"price_1Uj5FVRmrarRZT7e6442hkpe","name":"Samsung TV Crystal UHD 43 pouces","install":true,"img":"img/tv43.jpg","amount":39900},"tv50":{"price":"price_1Uj5FWRmrarRZT7eMhKdxoYZ","name":"Hisense TV QLED 50 pouces","install":true,"img":"img/tv50.jpg","amount":44900},"tv55q":{"price":"price_1Uj5FXRmrarRZT7eXnJn0csj","name":"TCL TV QLED 55 pouces 144 Hz","install":true,"img":"img/tv55q.jpg","amount":64900},"tv55o":{"price":"price_1Uj5FXRmrarRZT7eFrJPoWuX","name":"LG TV OLED 55 pouces série C","install":true,"img":"img/tv55o.jpg","amount":129000},"tv65":{"price":"price_1Uj5FYRmrarRZT7eJffAE51z","name":"Sony TV Bravia 65 pouces Mini LED","install":true,"img":"img/tv65.jpg","amount":159000},"ps5":{"price":"price_1Uj5FZRmrarRZT7ehNVvjJ94","name":"Sony PS5 Slim","install":false,"img":"img/ps5.jpg","amount":54900},"ps5p":{"price":"price_1Uj5FZRmrarRZT7ecpRpdfti","name":"Sony PS5 Pro","install":false,"img":"img/ps5p.jpg","amount":79900},"xsx":{"price":"price_1Uj5FaRmrarRZT7eRDoKwxHs","name":"Microsoft Xbox Series X","install":false,"img":"img/xsx.jpg","amount":59900},"sw2":{"price":"price_1Uj5FbRmrarRZT7eOaZVIQC8","name":"Nintendo Switch 2","install":false,"img":"img/sw2.jpg","amount":46900},"fr1":{"price":"price_1Uj5FbRmrarRZT7eLbAnv8UQ","name":"Beko Réfrigérateur combiné 300 L","install":true,"img":"img/fr1.jpg","amount":44900},"fr2":{"price":"price_1Uj5FcRmrarRZT7ey6mmmHZT","name":"Samsung Réfrigérateur combiné 390 L","install":true,"img":"img/fr2.jpg","amount":74900},"fr3":{"price":"price_1Uj5FdRmrarRZT7eepiIriFp","name":"LG Réfrigérateur américain 635 L","install":true,"img":"img/fr3.jpg","amount":139000},"ll1":{"price":"price_1Uj5FdRmrarRZT7etJJibvm5","name":"Whirlpool Lave-linge 8 kg","install":true,"img":"img/ll1.jpg","amount":42900},"ll2":{"price":"price_1Uj5FeRmrarRZT7eg5aNMyWN","name":"Bosch Lave-linge 9 kg Série 6","install":true,"img":"img/ll2.jpg","amount":64900},"ll3":{"price":"price_1Uj5FfRmrarRZT7eq3FzRVRp","name":"Samsung Lave-linge séchant 10/6 kg","install":true,"img":"img/ll3.jpg","amount":84900},"lv1":{"price":"price_1Uj5FfRmrarRZT7ev8rClOB1","name":"Beko Lave-vaisselle 13 couverts","install":true,"img":"img/lv1.jpg","amount":39900},"lv2":{"price":"price_1Uj5FgRmrarRZT7e1QXzAxcP","name":"Bosch Lave-vaisselle 14 couverts","install":true,"img":"img/lv2.jpg","amount":59900},"pl1":{"price":"price_1Uj5FhRmrarRZT7e7yuya8dg","name":"Sauter Plaque induction 3 foyers","install":true,"img":"img/pl1.jpg","amount":29900},"pl2":{"price":"price_1Uj5FhRmrarRZT7ehSzKzhX6","name":"Bosch Plaque induction 4 foyers modulable","install":true,"img":"img/pl2.jpg","amount":54900},"fo1":{"price":"price_1Uj5FiRmrarRZT7eHzo9qffQ","name":"Whirlpool Four multifonction 71 L","install":true,"img":"img/fo1.jpg","amount":34900},"fo2":{"price":"price_1Uj5FjRmrarRZT7exIFLVuWG","name":"Bosch Four vapeur Série 8","install":true,"img":"img/fo2.jpg","amount":89900},"mo1":{"price":"price_1Uj5FjRmrarRZT7eH1HBSSdp","name":"Samsung Micro-ondes grill 23 L","install":true,"img":"img/mo1.jpg","amount":13900},"mo2":{"price":"price_1Uj5FkRmrarRZT7ePW5uPHPa","name":"Panasonic Micro-ondes combiné 27 L","install":true,"img":"img/mo2.jpg","amount":29900},"se1":{"price":"price_1Uj5FlRmrarRZT7ekLA9d443","name":"Beko Sèche-linge pompe à chaleur 8 kg","install":true,"img":"img/se1.jpg","amount":54900},"as1":{"price":"price_1Uj5FlRmrarRZT7eUUuWolaw","name":"Rowenta Aspirateur balai X-Force","install":false,"img":"img/as1.jpg","amount":24900},"as2":{"price":"price_1Uj5FmRmrarRZT7ebS182wsA","name":"Dyson Aspirateur balai V15 Detect","install":false,"img":"img/as2.jpg","amount":74900},"pc1":{"price":"price_1Uj5FnRmrarRZT7ersDyBXnr","name":"Lenovo PC portable IdeaPad 15 pouces","install":false,"img":"img/pc1.jpg","amount":64900},"pc2":{"price":"price_1Uj5FnRmrarRZT7eDmmsHBue","name":"Apple MacBook Air 13 pouces","install":false,"img":"img/pc2.jpg","amount":119900},"friteuse-8l-duo":{"price":"price_1Ul9JFRmrarRZT7erUYjFmqu","name":"Friteuse sans huile 8 L : 1 achetée = 1 offerte","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/friteuse-8l-duo.jpg","amount":10900},"oreiller-cervical":{"price":"price_1UlambRmrarRZT7ebGY7jlYQ","name":"Oreiller cervical ergonomique papillon à mémoire de forme","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/oreiller-cervical.jpg","amount":2900},"tv-nara":{"price":"price_1Uj5uGRmrarRZT7eVQCYbcse","name":"Meuble TV Nara 160 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-nara.jpg","amount":17900},"tv-bali":{"price":"price_1Uj5uHRmrarRZT7e9fvtNG1P","name":"Meuble TV Bali 135 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-bali.jpg","amount":16900},"tv-sauge":{"price":"price_1Uj5uJRmrarRZT7ebjRKUkJS","name":"Meuble TV Sauge 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-sauge.jpg","amount":18900},"canape-lin-pouf":{"price":"price_1Uj5uLRmrarRZT7eqhgpRTur","name":"Canapé Lin 3 places + pouf coffre","install":false,"meuble":true,"img":"img/meubles/mail/canape-lin-pouf.jpg","amount":48900},"canape-angle-come":{"price":"price_1Uj5uORmrarRZT7eB9CziZ5r","name":"Canapé d’angle Côme 4 places","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-come.jpg","amount":66900},"canape-angle-oslo":{"price":"price_1Uj5uPRmrarRZT7emDrzrvBm","name":"Canapé d’angle convertible Oslo","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-oslo.jpg","amount":68900},"canape-angle-lisbonne":{"price":"price_1Uj5uRRmrarRZT7ec0nMb7mg","name":"Canapé d’angle convertible Lisbonne","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-lisbonne.jpg","amount":67900},"fauteuil-hygge":{"price":"price_1Uj5uSRmrarRZT7e39Y6f37m","name":"Fauteuil à bascule Hygge","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-hygge.jpg","amount":30900},"fauteuil-relax-zen":{"price":"price_1Uj5uURmrarRZT7eZRW1ThbM","name":"Fauteuil relax Zen + pouf","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-relax-zen.jpg","amount":23900},"fauteuil-bouclette":{"price":"price_1Uj5uVRmrarRZT7eS1QtBncO","name":"Fauteuil Bouclette","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-bouclette.jpg","amount":18900},"lit-neon":{"price":"price_1Uj5uXRmrarRZT7e5S8T2G53","name":"Lit Néon 140 × 190 avec tiroirs et LED","install":false,"meuble":true,"img":"img/meubles/mail/lit-neon.jpg","amount":35900},"lit-douceur":{"price":"price_1UorL2RmrarRZT7eb2j4JX7K","name":"Lit coffre Douceur 140 × 190","install":false,"meuble":true,"img":"img/meubles/mail/lit-douceur.jpg","amount":54900},"lit-galaxie":{"price":"price_1Uj5uaRmrarRZT7ecKXmeI83","name":"Lit coffre Galaxie 140 × 190 LED","install":false,"meuble":true,"img":"img/meubles/mail/lit-galaxie.jpg","amount":40900},"table-basse-loft":{"price":"price_1Uj5ucRmrarRZT7exd8LtW6d","name":"Table basse ronde Loft Ø 80","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-loft.jpg","amount":17900},"table-basse-studio":{"price":"price_1Uj5udRmrarRZT7e3c0YNVyD","name":"Table basse relevable Studio","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-studio.jpg","amount":15900},"tables-gigognes-marbella":{"price":"price_1Uj5ufRmrarRZT7etfexZj4z","name":"Tables gigognes Marbella","install":false,"meuble":true,"img":"img/meubles/mail/tables-gigognes-marbella.jpg","amount":15900},"ensemble-nordique":{"price":"price_1Uj5ugRmrarRZT7e5MUexElZ","name":"Ensemble Nordique table + 4 chaises","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-nordique.jpg","amount":26900},"ensemble-bar-duo":{"price":"price_1Uj5uiRmrarRZT7eUgm93sED","name":"Ensemble de bar Duo","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-bar-duo.jpg","amount":14900},"ensemble-bar-factory":{"price":"price_1Uj5ujRmrarRZT7ee5dwRoZt","name":"Ensemble de bar Factory","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-bar-factory.jpg","amount":17900},"chaussures-lignes":{"price":"price_1Uj5ulRmrarRZT7eEDxf7f5s","name":"Meuble à chaussures Lignes 18 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-lignes.jpg","amount":16900},"chaussures-boheme":{"price":"price_1Uj5unRmrarRZT7e30RltulS","name":"Meuble à chaussures Bohème 14 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-boheme.jpg","amount":15900},"chaussures-grand-large":{"price":"price_1Uj5uoRmrarRZT7eg9fgZJg4","name":"Meuble à chaussures Grand Large 20 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-grand-large.jpg","amount":20900},"bureau-assis-debout":{"price":"price_1Uj5uqRmrarRZT7ecxsk2eba","name":"Bureau assis-debout électrique","install":false,"meuble":true,"img":"img/meubles/mail/bureau-assis-debout.jpg","amount":18900},"bureau-arc":{"price":"price_1Uj5urRmrarRZT7e3KSpRGgZ","name":"Bureau Arc 80 × 50","install":false,"meuble":true,"img":"img/meubles/mail/bureau-arc.jpg","amount":10900},"bureau-biblio":{"price":"price_1Uj5utRmrarRZT7eAAlU3aLV","name":"Bureau Biblio avec étagères","install":false,"meuble":true,"img":"img/meubles/mail/bureau-biblio.jpg","amount":15900},"penderie-atelier":{"price":"price_1Uj5uvRmrarRZT7emBshmU1V","name":"Penderie mobile Atelier","install":false,"meuble":true,"img":"img/meubles/mail/penderie-atelier.jpg","amount":13900},"armoire-miroir":{"price":"price_1Uj5uwRmrarRZT7eqxeibejk","name":"Armoire Miroir 2 portes","install":false,"meuble":true,"img":"img/meubles/mail/armoire-miroir.jpg","amount":35900},"armoire-riviera":{"price":"price_1Uj5uyRmrarRZT7e86wwtFsl","name":"Armoire Riviera","install":false,"meuble":true,"img":"img/meubles/mail/armoire-riviera.jpg","amount":26900},"commode-duo":{"price":"price_1Uj5uzRmrarRZT7e5ew3NrZN","name":"Commode Duo 4 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-duo.jpg","amount":15900},"commode-bali":{"price":"price_1Uj5v0RmrarRZT7ea8deAiYh","name":"Commode Bali 4 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-bali.jpg","amount":21900},"commode-plume":{"price":"price_1Ul6OoRmrarRZT7egPq5gi0c","name":"Commode Plume 5 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-plume.jpg","amount":9900},"buffet-ondes":{"price":"price_1Uj5v1RmrarRZT7efmRhsLtw","name":"Buffet Ondes 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-ondes.jpg","amount":24900},"buffet-scandi":{"price":"price_1Uj5v2RmrarRZT7eXy1NtdRz","name":"Buffet Scandi 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-scandi.jpg","amount":27900},"buffet-havane":{"price":"price_1Uj5v3RmrarRZT7e8qUnfsg6","name":"Buffet Havane 141 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-havane.jpg","amount":36900},"tv-altitude":{"price":"price_1Ul73vRmrarRZT7etbHet3AD","name":"Meuble TV mural Altitude 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-altitude.jpg","amount":22900},"tv-perche":{"price":"price_1Ul73wRmrarRZT7egG4RBWqO","name":"Meuble TV Perche avec support écran","install":false,"meuble":true,"img":"img/meubles/mail/tv-perche.jpg","amount":12900},"tv-flotte":{"price":"price_1Ul73xRmrarRZT7eFifQdM3k","name":"Meuble TV suspendu Flotte 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-flotte.jpg","amount":14900},"tv-cannelle":{"price":"price_1Ul73zRmrarRZT7e8FqbEn1Z","name":"Console TV murale Cannelle 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-cannelle.jpg","amount":24900},"biblio-minuit":{"price":"price_1Ul740RmrarRZT7eAZtOJekq","name":"Bibliothèque Minuit 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/biblio-minuit.jpg","amount":16900},"biblio-tilleul":{"price":"price_1Ul741RmrarRZT7eAzHZYv8a","name":"Bibliothèque Tilleul 161 cm","install":false,"meuble":true,"img":"img/meubles/mail/biblio-tilleul.jpg","amount":13900},"chevets-menthe":{"price":"price_1Ul742RmrarRZT7enx2D7hAp","name":"Lot de 2 chevets Menthe","install":false,"meuble":true,"img":"img/meubles/mail/chevets-menthe.jpg","amount":16900},"banc-rotin":{"price":"price_1Ul743RmrarRZT7e6GX3hFKo","name":"Banc à chaussures Rotin","install":false,"meuble":true,"img":"img/meubles/mail/banc-rotin.jpg","amount":11900},"miroir-clarte":{"price":"price_1Ul744RmrarRZT7eAfdJqZHM","name":"Miroir sur pied Clarté 155 cm","install":false,"meuble":true,"img":"img/meubles/mail/miroir-clarte.jpg","amount":9900},"colonne-ecume":{"price":"price_1Ul745RmrarRZT7eY0jR2z8z","name":"Colonne de salle de bain Écume 164 cm","install":false,"meuble":true,"img":"img/meubles/mail/colonne-ecume.jpg","amount":15900},"pied-atelier":{"price":"price_1Ul7BSRmrarRZT7e4ksXOfqu","name":"Pied TV trépied Atelier","install":false,"meuble":true,"img":"img/meubles/mail/pied-atelier.jpg","amount":14900},"pied-pilier":{"price":"price_1Ul7BTRmrarRZT7e10lJXvfk","name":"Pied TV Pilier avec étagère","install":false,"meuble":true,"img":"img/meubles/mail/pied-pilier.jpg","amount":13900},"pied-nomade":{"price":"price_1Ul7BURmrarRZT7en12KOUBu","name":"Pied TV à roulettes Nomade","install":false,"meuble":true,"img":"img/meubles/mail/pied-nomade.jpg","amount":7900},"tv-horizon":{"price":"price_1Ul7BVRmrarRZT7eBv81el1D","name":"Meuble TV mural Horizon 220 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-horizon.jpg","amount":13900},"tv-brise":{"price":"price_1Ul7BWRmrarRZT7eCantbMvE","name":"Meuble TV suspendu Brise 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-brise.jpg","amount":15900},"tv-lumiere":{"price":"price_1Ul7BXRmrarRZT7eujkf1ffZ","name":"Meuble TV LED Lumière 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-lumiere.jpg","amount":19900},"coiffeuse-eclat":{"price":"price_1Ul7BYRmrarRZT7ekD8x4ZlV","name":"Coiffeuse Éclat avec miroir LED et tabouret","install":false,"meuble":true,"img":"img/meubles/mail/coiffeuse-eclat.jpg","amount":29900},"pouf-nuage":{"price":"price_1Ul7BaRmrarRZT7esFiEpHJn","name":"Pouf coffre Nuage bouclette","install":false,"meuble":true,"img":"img/meubles/mail/pouf-nuage.jpg","amount":8900},"banc-ourson":{"price":"price_1Ul7BbRmrarRZT7eDKii6CYF","name":"Banc coffre Ourson bout de lit","install":false,"meuble":true,"img":"img/meubles/mail/banc-ourson.jpg","amount":19900},"lampadaire-arc":{"price":"price_1Ul7BcRmrarRZT7eDoDDQBJ7","name":"Lampadaire arc Halo 170 cm","install":false,"meuble":true,"img":"img/meubles/mail/lampadaire-arc.jpg","amount":11900},"tete-velours":{"price":"price_1Ul7BdRmrarRZT7e3OKouJnP","name":"Tête de lit Velours 147 cm","install":false,"meuble":true,"img":"img/meubles/mail/tete-velours.jpg","amount":12900},"vitrine-lumen":{"price":"price_1Ul7BeRmrarRZT7eK9VUvPnf","name":"Vitrine LED Lumen 164 cm","install":false,"meuble":true,"img":"img/meubles/mail/vitrine-lumen.jpg","amount":24900},"tabourets-cosy":{"price":"price_1Ul7BgRmrarRZT7eQYcBYELg","name":"Lot de 2 tabourets de bar Cosy","install":false,"meuble":true,"img":"img/meubles/mail/tabourets-cosy.jpg","amount":14900},"chaise-ergo":{"price":"price_1Ul7BhRmrarRZT7eSqOfeNlm","name":"Chaise de bureau ergonomique Dorsa","install":false,"meuble":true,"img":"img/meubles/mail/chaise-ergo.jpg","amount":14900},"lampadaire-etagere":{"price":"price_1Ul7J2RmrarRZT7eZLS3FnnE","name":"Lampadaire étagère Lanterne 156 cm","install":false,"meuble":true,"img":"img/meubles/mail/lampadaire-etagere.jpg","amount":12900},"fauteuil-neige":{"price":"price_1Ul7J3RmrarRZT7eYtRaAhFX","name":"Fauteuil bouclette Neige","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-neige.jpg","amount":13900},"fauteuil-cocon":{"price":"price_1Ul7J4RmrarRZT7eMSXwWBmK","name":"Fauteuil bouclette capitonné Cocon","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-cocon.jpg","amount":19900},"chaises-nordik":{"price":"price_1Ul7J5RmrarRZT7e3qFuSAuq","name":"Lot de 4 chaises Nordik","install":false,"meuble":true,"img":"img/meubles/mail/chaises-nordik.jpg","amount":21900},"biblio-maison":{"price":"price_1Ul7J6RmrarRZT7eZPOOP9Xr","name":"Bibliothèque enfant Maisonnette","install":false,"meuble":true,"img":"img/meubles/mail/biblio-maison.jpg","amount":10900},"rangement-jouets":{"price":"price_1Ul7J8RmrarRZT7evA63J4Fj","name":"Meuble à jouets 9 bacs Tidy","install":false,"meuble":true,"img":"img/meubles/mail/rangement-jouets.jpg","amount":14900},"banc-malin":{"price":"price_1Ul7J9RmrarRZT7eUnqQywN0","name":"Coffre à jouets 3 en 1 Malin","install":false,"meuble":true,"img":"img/meubles/mail/banc-malin.jpg","amount":9900},"bureau-junior":{"price":"price_1Ul7JARmrarRZT7eQmxnMt1P","name":"Bureau et chaise enfant Junior","install":false,"meuble":true,"img":"img/meubles/mail/bureau-junior.jpg","amount":21900},"dressing-junior":{"price":"price_1Ul7JBRmrarRZT7ePqtVgb6G","name":"Dressing enfant ouvert Nuage","install":false,"meuble":true,"img":"img/meubles/mail/dressing-junior.jpg","amount":24900},"coffre-jardin":{"price":"price_1Ul7JCRmrarRZT7eIOcOMOVv","name":"Coffre de jardin bois 155 L","install":false,"meuble":true,"img":"img/meubles/mail/coffre-jardin.jpg","amount":17900},"papasan-soleil":{"price":"price_1Ul7JDRmrarRZT7etho0ng99","name":"Fauteuil papasan pivotant Soleil","install":false,"meuble":true,"img":"img/meubles/mail/papasan-soleil.jpg","amount":18900},"bascule-dune":{"price":"price_1Ul7JERmrarRZT7eFqPczKpl","name":"Fauteuil à bascule Dune","install":false,"meuble":true,"img":"img/meubles/mail/bascule-dune.jpg","amount":17900},"tapis-ardoise":{"price":"price_1Ul7chRmrarRZT7eMdqWLvaO","name":"Grand tapis vintage Ardoise 240 × 300 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-ardoise.jpg","amount":15900},"tapis-cordoue":{"price":"price_1Ul7cjRmrarRZT7eNEsPzp8d","name":"Très grand tapis vintage Cordoue 270 × 370 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-cordoue.jpg","amount":21900},"tapis-navarra":{"price":"price_1Ul7ckRmrarRZT7ei366eDDo","name":"Tapis shaggy Navarra crème 240 × 340 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-navarra.jpg","amount":17900},"tapis-mouton":{"price":"price_1Ul7clRmrarRZT7eTWsQJT8s","name":"Tapis fausse fourrure Mouton 160 × 230 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-mouton.jpg","amount":14900},"tapis-atlas":{"price":"price_1Ul7cmRmrarRZT7eMxnrC221","name":"Tapis bohème Atlas 160 × 230 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-atlas.jpg","amount":12900},"tapis-sable":{"price":"price_1Ul7cnRmrarRZT7ejlILjJi4","name":"Tapis aspect jute Sable 140 × 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-sable.jpg","amount":14900},"tapis-lune":{"price":"price_1Ul7coRmrarRZT7ekQmMwq13","name":"Tapis rond Lune Ø 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-lune.jpg","amount":21900},"tapis-jute":{"price":"price_1Ul7cpRmrarRZT7e2t3dwWRy","name":"Tapis en jute naturel 120 × 170 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-jute.jpg","amount":12900},"matelas-160":{"price":"price_1Ul7cqRmrarRZT7eWpCMPjaM","name":"Matelas mémoire de forme 160 × 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/matelas-160.jpg","amount":27900},"matelas-140":{"price":"price_1Ul7crRmrarRZT7exIFnvBp7","name":"Matelas mémoire de forme 140 × 190 cm","install":false,"meuble":true,"img":"img/meubles/mail/matelas-140.jpg","amount":24900},"lit-lin":{"price":"price_1Ul7csRmrarRZT7eY8sF5Xgs","name":"Lit Lin 140 × 190 cm avec sommier","install":false,"meuble":true,"img":"img/meubles/mail/lit-lin.jpg","amount":26900},"couette-hiver":{"price":"price_1Ul7cuRmrarRZT7egRPKE6JA","name":"Couette d’hiver 220 × 260 cm, 450 g/m²","install":false,"meuble":true,"img":"img/meubles/mail/couette-hiver.jpg","amount":12900},"tv-angle-atelier":{"price":"price_1UlFl5RmrarRZT7edicp8IZF","name":"Meuble TV d’angle Atelier avec LED","install":false,"meuble":true,"img":"img/meubles/mail/tv-angle-atelier.jpg","amount":31900},"tv-rotin-noyer":{"price":"price_1UlFl6RmrarRZT7enc1j4tiI","name":"Meuble TV Rotin noyer, pieds dorés","install":false,"meuble":true,"img":"img/meubles/mail/tv-rotin-noyer.jpg","amount":23900},"buffet-arches":{"price":"price_1UlFl7RmrarRZT7e6Hhp4MuK","name":"Meuble TV haut Arches crème","install":false,"meuble":true,"img":"img/meubles/mail/buffet-arches.jpg","amount":26900},"plante-figuier":{"price":"price_1UlFl8RmrarRZT7eGn7nVOuW","name":"Figuier lyre artificiel 150 cm","install":false,"meuble":true,"img":"img/meubles/mail/plante-figuier.jpg","amount":10900},"plante-monstera":{"price":"price_1UlFl9RmrarRZT7edkB57WAp","name":"Monstera artificielle 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/plante-monstera.jpg","amount":10900},"plante-olivier":{"price":"price_1UlFlARmrarRZT7ePaEzs702","name":"Olivier artificiel 183 cm","install":false,"meuble":true,"img":"img/meubles/mail/plante-olivier.jpg","amount":8900},"plante-lavande-duo":{"price":"price_1UlFlCRmrarRZT7ebWJFUE5x","name":"Lot de 2 boules de lavande artificielles 60 cm","install":false,"meuble":true,"img":"img/meubles/mail/plante-lavande-duo.jpg","amount":7900},"applique-globe":{"price":"price_1UlFlDRmrarRZT7e3IIqGBGL","name":"Applique murale globe en verre et laiton","install":false,"meuble":true,"img":"img/meubles/mail/applique-globe.jpg","amount":4900},"lampe-verre-fume":{"price":"price_1UlFlERmrarRZT7eUoidJtmq","name":"Lampe à poser en verre fumé","install":false,"meuble":true,"img":"img/meubles/mail/lampe-verre-fume.jpg","amount":7900},"lit-led-140":{"price":"price_1UlFlFRmrarRZT7eXxbgeGLl","name":"Lit coffre LED 140 × 190 cm","install":false,"meuble":true,"img":"img/meubles/mail/lit-led-140.jpg","amount":29900},"canape-lit-duo":{"price":"price_1UlFlGRmrarRZT7exNMRfcxz","name":"Canapé convertible 2 places avec lit gigogne","install":false,"meuble":true,"img":"img/meubles/mail/canape-lit-duo.jpg","amount":56900},"table-extensible":{"price":"price_1UlFlHRmrarRZT7e1sQL1yNN","name":"Table extensible 6 à 8 personnes","install":false,"meuble":true,"img":"img/meubles/mail/table-extensible.jpg","amount":25900},"etagere-5-niveaux":{"price":"price_1UlFlIRmrarRZT7e4DKtgLno","name":"Étagère métal 5 niveaux 150 cm","install":false,"meuble":true,"img":"img/meubles/mail/etagere-5-niveaux.jpg","amount":7900},"fauteuil-gamer":{"price":"price_1UlFlJRmrarRZT7eqzD1oZNX","name":"Fauteuil gamer avec repose-pieds","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-gamer.jpg","amount":18900},"ilot-cuisine":{"price":"price_1UlGUURmrarRZT7egljtuZZ1","name":"Îlot de cuisine mobile avec rabat","install":false,"meuble":true,"img":"img/meubles/mail/ilot-cuisine.jpg","amount":22900},"ilot-extensible":{"price":"price_1UlGUVRmrarRZT7etzIquRWp","name":"Îlot de cuisine extensible avec prises","install":false,"meuble":true,"img":"img/meubles/mail/ilot-extensible.jpg","amount":44900},"garde-manger":{"price":"price_1UlGUXRmrarRZT7evyXRn2fC","name":"Garde-manger 4 portes avec station de recharge","install":false,"meuble":true,"img":"img/meubles/mail/garde-manger.jpg","amount":21900},"buffet-cuisine":{"price":"price_1UlGUYRmrarRZT7eYww9N5Ez","name":"Buffet de cuisine haut avec niche micro-ondes","install":false,"meuble":true,"img":"img/meubles/mail/buffet-cuisine.jpg","amount":34900},"tabourets-reglables":{"price":"price_1UlGUZRmrarRZT7eL3rzWMhc","name":"Lot de 2 tabourets de bar réglables crème","install":false,"meuble":true,"img":"img/meubles/mail/tabourets-reglables.jpg","amount":13900},"tabourets-bouclette":{"price":"price_1UlGUaRmrarRZT7eUblcggez","name":"Lot de 2 tabourets de bar bouclette noire","install":false,"meuble":true,"img":"img/meubles/mail/tabourets-bouclette.jpg","amount":17900},"table-murale":{"price":"price_1UlGUbRmrarRZT7e4Zaj0Xi6","name":"Table murale rabattable 60 × 30 cm","install":false,"meuble":true,"img":"img/meubles/mail/table-murale.jpg","amount":5500},"armoire-miroir-sdb":{"price":"price_1UlGUcRmrarRZT7eVo8rbBAk","name":"Armoire miroir de salle de bain 3 portes","install":false,"meuble":true,"img":"img/meubles/mail/armoire-miroir-sdb.jpg","amount":16900},"colonne-sdb":{"price":"price_1UlGUdRmrarRZT7esuU7oIZx","name":"Colonne de salle de bain étroite 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/colonne-sdb.jpg","amount":18900},"meuble-wc":{"price":"price_1UlGUeRmrarRZT7eofWDVVKd","name":"Meuble au-dessus des WC avec porte-papier","install":false,"meuble":true,"img":"img/meubles/mail/meuble-wc.jpg","amount":13900},"meuble-sdb-gris":{"price":"price_1UlGUgRmrarRZT7eLTPu6SJ1","name":"Meuble de salle de bain gris 2 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/meuble-sdb-gris.jpg","amount":17900},"chevets-suspendus":{"price":"price_1UlGUhRmrarRZT7ebwhw59yr","name":"Lot de 2 chevets suspendus lumineux","install":false,"meuble":true,"img":"img/meubles/mail/chevets-suspendus.jpg","amount":10900},"chevet-cannele":{"price":"price_1UlGUiRmrarRZT7ePGi5rbwX","name":"Table de chevet cannelée effet chêne","install":false,"meuble":true,"img":"img/meubles/mail/chevet-cannele.jpg","amount":7900},"chevet-led":{"price":"price_1UlGUjRmrarRZT7egjEtmPb1","name":"Table de chevet grise avec LED","install":false,"meuble":true,"img":"img/meubles/mail/chevet-led.jpg","amount":10900},"miroir-160":{"price":"price_1UlGUkRmrarRZT7eNw8peGTX","name":"Miroir sur pied 160 × 50 cm avec loupe","install":false,"meuble":true,"img":"img/meubles/mail/miroir-160.jpg","amount":10900},"miroir-arche":{"price":"price_1UlGUlRmrarRZT7e7gqnsHkp","name":"Miroir arche sur pied 162 × 53 cm","install":false,"meuble":true,"img":"img/meubles/mail/miroir-arche.jpg","amount":12900},"miroir-baroque":{"price":"price_1UlGUmRmrarRZT7evImy6oI5","name":"Miroir sur pied baroque doré 160 × 40 cm","install":false,"meuble":true,"img":"img/meubles/mail/miroir-baroque.jpg","amount":18900},"portant-industriel":{"price":"price_1UlGUnRmrarRZT7eMty4cO2X","name":"Portant à vêtements double tringle 110 kg","install":false,"meuble":true,"img":"img/meubles/mail/portant-industriel.jpg","amount":9900},"sapin-220":{"price":"price_1UlGUoRmrarRZT7eOv91y4HG","name":"Sapin de Noël artificiel 2,20 m","install":false,"meuble":true,"img":"img/meubles/mail/sapin-220.jpg","amount":22900},"canape-lit-pliable":{"price":"price_1UlcZSRmrarRZT7e8iraYRrz","name":"Canapé-lit pliable 2 places en velours côtelé, sans montage","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/canape-lit-pliable.jpg","amount":44900},"coiffeuse-lumineuse":{"price":"price_1UlcZTRmrarRZT7e4utwNUdi","name":"Coiffeuse lumineuse avec miroir LED, vitrines et tabouret","install":false,"meuble":true,"img":"img/meubles/mail/coiffeuse-lumineuse.jpg","amount":24900},"coiffeuse-7-tiroirs":{"price":"price_1UlcZURmrarRZT7eg0rTJsIb","name":"Coiffeuse blanche 7 tiroirs avec grand miroir LED","install":false,"meuble":true,"img":"img/meubles/mail/coiffeuse-7-tiroirs.jpg","amount":21900},"machine-multi-capsules":{"price":"price_1UlcZVRmrarRZT7eXZUPBbur","name":"Machine à café 5 en 1 multi-capsules, chaud et froid, 20 bars","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/machine-multi-capsules.jpg","amount":17900},"expresso-20-bars":{"price":"price_1UlcZWRmrarRZT7eB69uqYzj","name":"Machine à expresso 20 bars avec buse vapeur","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/expresso-20-bars.jpg","amount":16900},"mousseur-lait":{"price":"price_1UlcZXRmrarRZT7eS1PUELVz","name":"Mousseur à lait électrique 5 en 1, chaud et froid","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/mousseur-lait.jpg","amount":5900},"tete-de-lit-rangement":{"price":"price_1UlcZYRmrarRZT7eLUGH85yg","name":"Tête de lit avec rangements 140 cm, effet bois naturel","install":false,"meuble":true,"img":"img/meubles/mail/tete-de-lit-rangement.jpg","amount":14900},"moulin-cafe":{"price":"price_1UlceeRmrarRZT7eb0ShiUK9","name":"Moulin à café électrique à meules coniques, 48 réglages","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/moulin-cafe.jpg","amount":11900},"tapis-marche-9":{"price":"price_1UleslRmrarRZT7eUBHSzB4m","name":"Tapis de marche inclinable 9 %, écran LED, contrôle par appli","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/tapis-marche-9.jpg","amount":14900},"tapis-marche-15":{"price":"price_1UlesmRmrarRZT7edxdW34RX","name":"Tapis de marche pliable inclinable 15 %, 10 km/h","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/tapis-marche-15.jpg","amount":19900},"tapis-course-15":{"price":"price_1UlesnRmrarRZT7eeCXx96b0","name":"Tapis de course 3,0 CV à inclinaison automatique 15 %, 14 km/h","install":false,"meuble":true,"img":"img/meubles/mail/tapis-course-15.jpg","amount":44900},"velo-spinning":{"price":"price_1UlesoRmrarRZT7estaSCG2c","name":"Vélo d’appartement de spinning ultra-silencieux, connecté","install":false,"meuble":true,"img":"img/meubles/mail/velo-spinning.jpg","amount":14900},"velo-spinning-10kg":{"price":"price_1UlespRmrarRZT7ePcy9n20t","name":"Vélo de spinning magnétique, volant d’inertie 10 kg","install":false,"meuble":true,"img":"img/meubles/mail/velo-spinning-10kg.jpg","amount":17900},"banc-musculation":{"price":"price_1UlesqRmrarRZT7el0gD7D75","name":"Banc de musculation pliable 6 en 1","install":false,"meuble":true,"img":"img/meubles/mail/banc-musculation.jpg","amount":12900},"rameur-magnetique":{"price":"price_1UlesrRmrarRZT7eUiKbIqFO","name":"Rameur magnétique pliable, 16 niveaux, Bluetooth","install":false,"meuble":true,"img":"img/meubles/mail/rameur-magnetique.jpg","amount":42900},"halteres-30kg":{"price":"price_1UlessRmrarRZT7eYBSVRIVA","name":"Set d’haltères réglables 2 en 1, 30 kg, barre incluse","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/halteres-30kg.jpg","amount":9900},"haltere-25kg":{"price":"price_1UlestRmrarRZT7eIpq2klfn","name":"Haltère réglable 5 à 25 kg avec base de rangement","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/haltere-25kg.jpg","amount":15900},"canape-coquille":{"price":"price_1UrKv5RmrarRZT7e8RSiBCJv","name":"Canapé 2 places Coquille crème","install":false,"meuble":true,"img":"img/meubles/mail/canape-coquille.jpg","amount":28900},"canape-clic-clac-sable":{"price":"price_1UrKv6RmrarRZT7eEPtg11ag","name":"Canapé convertible clic-clac Sable 3 places","install":false,"meuble":true,"img":"img/meubles/mail/canape-clic-clac-sable.jpg","amount":35900},"canape-lit-compact":{"price":"price_1UrKv7RmrarRZT7efZROwcth","name":"Canapé-lit compact 2 places noir, 4 en 1","install":false,"meuble":true,"img":"img/meubles/mail/canape-lit-compact.jpg","amount":36900},"fauteuil-fjord":{"price":"price_1UrKv8RmrarRZT7eJV2wqYkS","name":"Fauteuil de détente Fjord velours crème","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-fjord.jpg","amount":14900},"fauteuil-lecture":{"price":"price_1UrKv9RmrarRZT7eEIWdGD3B","name":"Fauteuil Lecture gris avec coussin de tête","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-lecture.jpg","amount":11900},"fauteuil-galet":{"price":"price_1UrKvARmrarRZT7ehtTOHILC","name":"Fauteuil Galet en chenille crème","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-galet.jpg","amount":19900},"fauteuil-relax-president":{"price":"price_1UrKvBRmrarRZT7exlKeMoAZ","name":"Fauteuil relax pivotant Président noir","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-relax-president.jpg","amount":39900},"table-basse-marbre-noir":{"price":"price_1UrKvCRmrarRZT7eASOeObMi","name":"Table basse Onyx effet marbre noir","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-marbre-noir.jpg","amount":11900},"table-basse-transforme":{"price":"price_1UrKvDRmrarRZT7e7QZdWLRR","name":"Table basse relevable et extensible Transforme","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-transforme.jpg","amount":19900},"table-basse-bambou":{"price":"price_1UrKvERmrarRZT7ejSZ8Yklh","name":"Table basse ronde Bambou avec rangement caché","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-bambou.jpg","amount":14900},"table-ronde-chevron":{"price":"price_1UrKvFRmrarRZT7e2BGPwAoL","name":"Table à manger ronde Chevron Ø 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/table-ronde-chevron.jpg","amount":17900},"table-ronde-pliante":{"price":"price_1UrKvGRmrarRZT7en102mfOJ","name":"Table ronde pliante Ø 89 cm, 2 abattants","install":false,"meuble":true,"img":"img/meubles/mail/table-ronde-pliante.jpg","amount":15900},"chaises-tressees":{"price":"price_1UrKvHRmrarRZT7e2pYAQJjJ","name":"Lot de 4 chaises tressées Bohème noires","install":false,"meuble":true,"img":"img/meubles/mail/chaises-tressees.jpg","amount":24900},"buffet-galbe":{"price":"price_1UrKvIRmrarRZT7eGXq3ria1","name":"Buffet ovale Galbé 147 cm effet chêne","install":false,"meuble":true,"img":"img/meubles/mail/buffet-galbe.jpg","amount":28900},"buffet-grange":{"price":"price_1UrKvJRmrarRZT7euMAbJb6t","name":"Petit buffet Grange blanc 77 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-grange.jpg","amount":14900},"buffet-bambou":{"price":"price_1UrKvKRmrarRZT7eNvdFTcKx","name":"Buffet Bambou 3 portes ajourées","install":false,"meuble":true,"img":"img/meubles/mail/buffet-bambou.jpg","amount":20900},"buffet-manoir":{"price":"price_1UrKvLRmrarRZT7e1Sjxs2Sv","name":"Buffet Manoir noir et bois clair 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-manoir.jpg","amount":18900},"vaisselier-scandi":{"price":"price_1UrKvMRmrarRZT7e2sRk4jAC","name":"Vaisselier Scandi 180 cm, 4 portes et tiroir","install":false,"meuble":true,"img":"img/meubles/mail/vaisselier-scandi.jpg","amount":34900},"tabourets-cotele":{"price":"price_1UrKvNRmrarRZT7eZWbaVyqR","name":"Lot de 2 tabourets de bar Côtelé beige","install":false,"meuble":true,"img":"img/meubles/mail/tabourets-cotele.jpg","amount":23900},"dressing-bambou":{"price":"price_1UrKvORmrarRZT7edWCLwxqq","name":"Armoire dressing Bambou 145 cm, portes coulissantes","install":false,"meuble":true,"img":"img/meubles/mail/dressing-bambou.jpg","amount":29900},"armoire-entree-miroir":{"price":"price_1UrKvPRmrarRZT7e5xU7iI1k","name":"Armoire Duo avec miroir 80 × 170 cm","install":false,"meuble":true,"img":"img/meubles/mail/armoire-entree-miroir.jpg","amount":28900},"etagere-escalier":{"price":"price_1UrKvQRmrarRZT7eqUke4nH5","name":"Étagère Escalier 160 cm, séparateur de pièce","install":false,"meuble":true,"img":"img/meubles/mail/etagere-escalier.jpg","amount":14900},"biblio-zigzag":{"price":"price_1UrKvSRmrarRZT7eD2JqlL3V","name":"Bibliothèque Zigzag 200 cm, 15 niches","install":false,"meuble":true,"img":"img/meubles/mail/biblio-zigzag.jpg","amount":14900},"biblio-loft":{"price":"price_1UrKvTRmrarRZT7eCtHnhGuD","name":"Bibliothèque industrielle Loft 7 niveaux 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/biblio-loft.jpg","amount":16900},"biblio-cannelee":{"price":"price_1UrKvURmrarRZT7eXSYWinfP","name":"Bibliothèque Cannelée 160 cm, 2 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/biblio-cannelee.jpg","amount":14900},"console-acajou":{"price":"price_1UrKvVRmrarRZT7e05metXUC","name":"Console d’entrée Atelier avec tiroir 80 cm","install":false,"meuble":true,"img":"img/meubles/mail/console-acajou.jpg","amount":10900},"console-loft":{"price":"price_1UrKvWRmrarRZT7eV1yex38J","name":"Console étroite Loft 110 cm noire","install":false,"meuble":true,"img":"img/meubles/mail/console-loft.jpg","amount":13900},"console-scandi":{"price":"price_1UrKvXRmrarRZT7eHt4WkuXn","name":"Console Scandi 2 tiroirs chêne et blanc","install":false,"meuble":true,"img":"img/meubles/mail/console-scandi.jpg","amount":18900},"tv-damier":{"price":"price_1UrKvYRmrarRZT7ePEVZkgSu","name":"Meuble TV Damier 200 cm bois naturel","install":false,"meuble":true,"img":"img/meubles/mail/tv-damier.jpg","amount":23900},"tv-cannage":{"price":"price_1UrKvZRmrarRZT7eMolytk6T","name":"Meuble TV Cannage 200 cm brun et rotin","install":false,"meuble":true,"img":"img/meubles/mail/tv-cannage.jpg","amount":30900},"colonne-sdb-fine":{"price":"price_1UrKvaRmrarRZT7ewygf5Max","name":"Colonne de salle de bain Fine 30 cm blanche","install":false,"meuble":true,"img":"img/meubles/mail/colonne-sdb-fine.jpg","amount":12900},"bain-de-soleil":{"price":"price_1UrKvbRmrarRZT7ejkEVQHHC","name":"Bain de soleil pliant noir avec tablette","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/bain-de-soleil.jpg","amount":9900},"parasol-boheme":{"price":"price_1UrKvcRmrarRZT7ezf53ugah","name":"Parasol Bohème à franges Ø 265 cm","install":false,"meuble":true,"img":"img/meubles/mail/parasol-boheme.jpg","amount":14900},"parasol-xxl":{"price":"price_1UrKvdRmrarRZT7ebSbUzuPT","name":"Parasol double XXL 451 × 264 cm gris","install":false,"meuble":true,"img":"img/meubles/mail/parasol-xxl.jpg","amount":24900},"griffoir-cactus":{"price":"price_1UrKveRmrarRZT7eUU52fKdT","name":"Griffoir Cactus pour chat 60 cm","install":false,"meuble":true,"img":"img/meubles/mail/griffoir-cactus.jpg","amount":6900},"arbre-chat-tour":{"price":"price_1UrKvfRmrarRZT7eDpGe7OkY","name":"Arbre à chat Tour 134 cm gris","install":false,"meuble":true,"img":"img/meubles/mail/arbre-chat-tour.jpg","amount":8900},"arbre-chat-nid":{"price":"price_1UrKvgRmrarRZT7eTS7f5Hjs","name":"Arbre à chat Nid en jacinthe d’eau 74 cm","install":false,"meuble":true,"img":"img/meubles/mail/arbre-chat-nid.jpg","amount":10900},"arbre-chat-palace":{"price":"price_1UrKvhRmrarRZT7e8pf8d7Sn","name":"Arbre à chat Palace 150 cm, 2 niches et hamac","install":false,"meuble":true,"img":"img/meubles/mail/arbre-chat-palace.jpg","amount":20900},"tv-koorui-32":{"price":"price_1UrMBxRmrarRZT7eaUNdqkOv","name":"TV KOORUI QLED 32 pouces Full HD Tizen","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/tv-koorui-32.jpg","amount":22900},"tv-koorui-40":{"price":"price_1UrMByRmrarRZT7e6BLWv9qS","name":"TV KOORUI QLED 40 pouces Full HD Tizen","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/tv-koorui-40.jpg","amount":26900},"projecteur-cine":{"price":"price_1UrMBzRmrarRZT7eotibkJHP","name":"Vidéoprojecteur Ciné Full HD, WiFi et Bluetooth","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/projecteur-cine.jpg","amount":14900},"enceinte-festival":{"price":"price_1UrMC1RmrarRZT7eo1JgSDIJ","name":"Enceinte Bluetooth Festival 100 W lumineuse","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/enceinte-festival.jpg","amount":22900},"ecran-portable":{"price":"price_1UrMC2RmrarRZT7e9vPUWqO7","name":"Écran portable 15,6 pouces Full HD","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/ecran-portable.jpg","amount":10900},"four-pizza":{"price":"price_1UrMC3RmrarRZT7ew24erRmB","name":"Four à pizza électrique 420 °C, 30 cm","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/four-pizza.jpg","amount":11900},"robot-patissier":{"price":"price_1UrMC4RmrarRZT7ehXvi4O1t","name":"Robot pâtissier 1 200 W, 11 vitesses","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/robot-patissier.jpg","amount":16900},"machine-glacons":{"price":"price_1UrMC5RmrarRZT7equrWNBT5","name":"Machine à glaçons 12 kg par jour, autonettoyante","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/machine-glacons.jpg","amount":15900},"mini-frigo":{"price":"price_1UrMC6RmrarRZT7ee0iNfZHz","name":"Mini-frigo 6 L noir, 8 canettes","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/mini-frigo.jpg","amount":7900},"aspirateur-balai-r11":{"price":"price_1UrMC7RmrarRZT7eDpNQB1wi","name":"Aspirateur balai sans fil R11, 500 W","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/aspirateur-balai-r11.jpg","amount":12900},"aspirateur-balai-v30":{"price":"price_1UrMC8RmrarRZT7ecOo390cG","name":"Aspirateur balai sans fil V30 Pro, 800 W","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/aspirateur-balai-v30.jpg","amount":19900},"robot-aspirateur-ilife":{"price":"price_1UrMC9RmrarRZT7eUTeFmiLc","name":"Robot aspirateur laveur ILIFE A30 Pro, station de vidage","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/robot-aspirateur-ilife.jpg","amount":23900},"robot-vitres":{"price":"price_1UrMCARmrarRZT7efCi9KP8t","name":"Robot lave-vitres Liectroux YW610","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/robot-vitres.jpg","amount":10900},"purificateur-air":{"price":"price_1UrMCBRmrarRZT7eVTRuVo1j","name":"Purificateur d’air HEPA H13 jusqu’à 40 m²","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/purificateur-air.jpg","amount":10900},"chauffage-appoint":{"price":"price_1UrMCCRmrarRZT7e0ADD1nhN","name":"Chauffage d’appoint oscillant 1 500 W","install":false,"meuble":true,"kit":false,"img":"img/meubles/mail/chauffage-appoint.jpg","amount":5900},"pack-salon-cosy":{"price":"price_1Uj6J0RmrarRZT7egfKF4sLn","name":"Pack Salon Cosy","install":false,"meuble":true,"img":"img/meubles/mail/pack-salon-cosy.jpg","amount":75900},"pack-salon-grand-format":{"price":"price_1Uj6J1RmrarRZT7em1vhLs5r","name":"Pack Salon Grand Format","install":false,"meuble":true,"img":"img/meubles/mail/pack-salon-grand-format.jpg","amount":99900},"pack-chambre-douceur":{"price":"price_1Uj6J2RmrarRZT7eGO1S6Rcx","name":"Pack Chambre Douceur","install":false,"meuble":true,"img":"img/meubles/mail/pack-chambre-douceur.jpg","amount":99900},"pack-chambre-malin":{"price":"price_1Uj6J3RmrarRZT7eLQAaOBiY","name":"Pack Chambre Malin","install":false,"meuble":true,"img":"img/meubles/mail/pack-chambre-malin.jpg","amount":60900},"pack-studio":{"price":"price_1UorLHRmrarRZT7ewrlykYfW","name":"Pack Studio Tout-en-un","install":false,"meuble":true,"img":"img/meubles/mail/pack-studio.jpg","amount":94900},"pack-repas-scandi":{"price":"price_1Uj6J5RmrarRZT7ey4WeQLGK","name":"Pack Repas Scandi","install":false,"meuble":true,"img":"img/meubles/mail/pack-repas-scandi.jpg","amount":50900},"cadeau-guirlande":{"price":"price_1UlqhwRmrarRZT7evqEWm7g9","name":"Guirlande lumineuse 20 LED fil de cuivre, 2 m, à piles (offre de bienvenue)","install":false,"meuble":true,"kit":false,"cadeau":true,"fini":true,"img":"img/cadeaux/mail/cadeau-guirlande.jpg","amount":50},"cadeau-crochets":{"price":"price_1UlqhxRmrarRZT7eLRDAbiia","name":"Lot de 10 crochets adhésifs transparents, sans perçage (offre de bienvenue)","install":false,"meuble":true,"kit":false,"cadeau":true,"fini":true,"img":"img/cadeaux/mail/cadeau-crochets.jpg","amount":50},"cadeau-mousseur":{"price":"price_1UlqhxRmrarRZT7eue8uuPOX","name":"Mousseur à lait électrique rechargeable USB-C, 3 vitesses (offre de bienvenue)","install":false,"meuble":true,"kit":false,"cadeau":true,"fini":true,"img":"img/cadeaux/mail/cadeau-mousseur.jpg","amount":50},"cadeau-patins":{"price":"price_1UlqhyRmrarRZT7eqriqm67x","name":"Lot de patins en feutre adhésifs pour pieds de meubles, ronds et carrés (offre de bienvenue)","install":false,"meuble":true,"kit":false,"cadeau":true,"fini":true,"img":"img/cadeaux/mail/cadeau-patins.jpg","amount":50},"cadeau-attaches":{"price":"price_1UlqhzRmrarRZT7eeILKCuc2","name":"Lot de 10 attaches-câbles réutilisables à scratch (offre de bienvenue)","install":false,"meuble":true,"kit":false,"cadeau":true,"fini":true,"img":"img/cadeaux/mail/cadeau-attaches.jpg","amount":50}};/*/PRIX*/

const cors = (req) => { const o = req.headers.get("Origin"); return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : SITE, "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" }; };
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...cors(req) } });
const form = (o, pre = "", out = new URLSearchParams()) => { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}[${k}]` : k;
  if (v && typeof v === "object") form(v, key, out); else if (v !== undefined && v !== null) out.append(key, String(v)); } return out; };
const stripe = async (env, method, path, params) => {
  const r = await fetch("https://api.stripe.com/v1/" + path, { method, headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body: params ? form(params) : undefined });
  const j = await r.json(); if (j.error) throw new Error(j.error.message); return j;
};

/* ---------- Webhook Stripe : confirmation de commande ---------- */
const EXPEDITEUR = "Foyo <commande@chezfoyo.fr>", REPONSE = "contact@chezfoyo.fr", BOUTIQUE = "contact@chezfoyo.fr";
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function signatureValide(env, corps, entete) {
  if (!env.STRIPE_WEBHOOK_SECRET || !entete) return false;
  const parts = Object.fromEntries(entete.split(",").map((x) => x.split("=")).filter((x) => x.length === 2 && x[0] === "t"));
  const v1 = entete.split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  const t = Number(parts.t); if (!t || Math.abs(Date.now() / 1000 - t) > 600) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const attendu = hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${t}.${corps}`)));
  return v1.some((s) => s.length === attendu.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ attendu.charCodeAt(i)), 0) === 0);
}
/* Produits épuisés sur le site mais utilisables dans une commande saisie à la main (gestion) */
const HORS_VENTE = { gta6: { name: "GTA VI · PS5 et Xbox Series", amount: 4000, img: "img/sm/gta6.jpg", epuise: true } };
const produitGestion = (id) => (Object.prototype.hasOwnProperty.call(PRIX, id) && PRIX[id]) || (Object.prototype.hasOwnProperty.call(HORS_VENTE, id) && HORS_VENTE[id]) || null;
const CADEAU_DELAI = "5 à 12 jours ouvrés"; /* délai d'expédition du produit de bienvenue (seo/cadeaux.json, delai) */
/* PS5 et Xbox : approvisionnement tendu, livraison en 2 semaines (10 jours ouvrés). Même liste que dl:1 dans index.html ;
   vider la liste quand le stock revient. Les commandes déjà enregistrées gardent leur date. */
const CONSOLES = new Set(["ps5", "ps5p", "xsx"]);
const fenetreCommande = (quand, ids) => {
  const n = ids.filter((id) => CONSOLES.has(id)).length;
  return !n ? fenetreLivraison(quand) : fenetreLivraison(quand, n === ids.length ? 7 : 3, 10);
};
const PAR_PRIX = Object.fromEntries(Object.entries(PRIX).map(([id, p]) => [p.price, { id, ...p }]));
async function commande(env, id) {
  let s;
  for (const ex of [["line_items", "invoice", "payment_intent.payment_method"], ["line_items", "payment_intent"], ["line_items"]]) {
    try { s = await stripe(env, "GET", `checkout/sessions/${id}?` + ex.map((e) => "expand[]=" + e).join("&")); break; } catch (e) { console.log("expand refusé :", e.message); }
  }
  if (!s) throw new Error("session introuvable");
  const cd = s.customer_details || {}, sh = (s.collected_information && s.collected_information.shipping_details) || s.shipping_details || {};
  const ad = sh.address || cd.address || {};
  const coloris = Object.fromEntries((s.metadata.coloris || "").split(" | ").filter(Boolean).map((x) => { const i = x.lastIndexOf(" : "); return [x.slice(0, i), x.slice(i + 3)]; }));
  const articles = (s.line_items && s.line_items.data || []).map((l) => { const p = PAR_PRIX[l.price && l.price.id] || {};
    return { nom: p.name || l.description, qte: l.quantity || 1, prix: Math.round((l.amount_total || 0) / (l.quantity || 1)), img: p.img ? SITE + "/" + p.img : "", coloris: coloris[p.name] || "", meuble: !!p.meuble, kit: !!p.meuble && p.kit !== false }; });
  const pi = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent : null;
  const type = pi && pi.payment_method && typeof pi.payment_method === "object" ? pi.payment_method.type : pi && pi.payment_method_types && pi.payment_method_types.length === 1 ? pi.payment_method_types[0] : "";
  const inv = s.invoice && typeof s.invoice === "object" ? s.invoice : null;
  const champ = (s.custom_fields || []).find((f) => f.key === "livraison");
  const ds = s.metadata.date_souhaitee ? s.metadata.date_souhaitee.split("-").reverse().join("/") : champ && champ.text && champ.text.value || "";
  const nom = sh.name || cd.name || "";
  const quand = new Date((s.created || Date.now() / 1000) * 1000);
  const meubles = articles.length > 0 && articles.every((a) => a.meuble);
  return { numero: "FY-" + s.id.slice(-8).toUpperCase(), date: quand.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
    prenom: (cd.name || nom).trim().split(/\s+/)[0] || "", nom, email: cd.email || "", tel: cd.phone || "",
    adresse: [ad.line1, ad.line2, [ad.postal_code, ad.city].filter(Boolean).join(" ")].filter(Boolean),
    articles, total: s.amount_total || 0, paiement: type === "klarna" ? "klarna" : type === "scalapay" ? "scalapay" : type === "card" ? "carte" : "",
    facture: inv && (inv.hosted_invoice_url || inv.invoice_pdf) || "", meubles, livraison: fenetreCommande(quand, (s.line_items && s.line_items.data || []).map((l) => (PAR_PRIX[l.price && l.price.id] || {}).id)), dateSouhaitee: ds, site: s.metadata.site, paye: s.payment_status };
}
async function envoie(env, cle, to, m) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": cle },
    body: JSON.stringify({ from: env.MAIL_FROM || EXPEDITEUR, to: [to], reply_to: REPONSE, subject: m.subject, html: m.html, text: m.text }) });
  if (!r.ok) throw new Error("Resend " + r.status + " " + (await r.text()).slice(0, 200));
}
/* Envoi groupé (API batch de Resend, 100 e-mails par appel), avec le lien de désinscription en un clic */
async function envoieLot(env, cle, lot) {
  for (let i = 0; i < lot.length; i += 100) {
    const r = await fetch("https://api.resend.com/emails/batch", { method: "POST",
      headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": cle + "-" + i },
      body: JSON.stringify(lot.slice(i, i + 100).map(({ to, m, desabo }) => ({ from: env.MAIL_FROM || EXPEDITEUR, to: [to], reply_to: REPONSE, subject: m.subject, html: m.html, text: m.text,
        headers: { "List-Unsubscribe": `<${desabo}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }))) });
    if (!r.ok) throw new Error("Resend " + r.status + " " + (await r.text()).slice(0, 200));
  }
}
/* Lien de désinscription : signé (HMAC), il ne marche que pour l'adresse à laquelle il a été envoyé */
async function jetonDesabo(env, email) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("desabo:" + (env.DESABO_SECRET || env.ADMIN_TOKEN || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(String(email).toLowerCase()))).slice(0, 32);
}
const lienDesabo = async (env, origine, email) => `${origine}/desabo?e=${encodeURIComponent(email)}&t=${await jetonDesabo(env, email)}`;
async function desabo(req, env, url) {
  const e = String(url.searchParams.get("e") || "").trim().toLowerCase(), t = url.searchParams.get("t") || "";
  const ok = e && env.REGISTRE && egal(t, await jetonDesabo(env, e)) && await registre(env).desabonne(e);
  if (req.method === "POST") return new Response(ok ? "ok" : "lien invalide", { status: ok ? 200 : 400 });
  const page = (titre, texte) => new Response(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titre} | Foyo</title></head>
<body style="margin:0;background:#F3F4F7;font:500 16px/1.5 Helvetica,Arial,sans-serif;color:#101A2C"><div style="max-width:460px;margin:12vh auto;background:#fff;border:1px solid #DFE2E9;border-radius:18px;padding:30px 26px;text-align:center">
<img src="${SITE}/img/logo-foyo.png" alt="Foyo" width="80" style="width:80px;height:auto"><h1 style="font-size:22px;margin:18px 0 8px">${titre}</h1><p style="color:#3C475C;margin:0 0 20px">${texte}</p>
<a href="${SITE}/" style="display:inline-block;background:#183BCC;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:12px 22px">Retour sur chezfoyo.fr</a></div></body></html>`,
    { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
  return ok ? page("C’est noté.", "Vous ne recevrez plus nos bons plans par e-mail. Les e-mails liés à vos commandes (confirmation, suivi) continuent d’arriver normalement.")
    : page("Lien invalide", "Ce lien de désinscription ne fonctionne pas. Écrivez-nous à contact@chezfoyo.fr, on vous retire de la liste tout de suite.");
}

/* ---------- Questionnaire « Donnez-nous votre avis » ---------- */
/* Lien personnel signé (HMAC) : /questionnaire/?e=…&t=… ; t sert aussi de clé à la réponse (q:<t>), ce qui permet de la ranger sans nom si le client le demande */
async function jetonQuestionnaire(env, email) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("questionnaire:" + (env.DESABO_SECRET || env.ADMIN_TOKEN || "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(String(email).toLowerCase()))).slice(0, 32);
}
const lienQuestionnaire = async (env, email) => `${SITE}/questionnaire/?e=${encodeURIComponent(email)}&t=${await jetonQuestionnaire(env, email)}`;
const Q = { sources: ["google", "tiktok", "instagram", "facebook", "ami", "parrainage", "pub", "autre"],
  convaincu: ["prix", "livraison", "plusieurs-fois", "choix", "site", "avis", "service", "autre"], loa: ["oui", "peut-etre", "non"] };
const QTEST = "test@chezfoyo.fr";
async function questionnaire(req, env, url) {
  const R = registre(env); if (!R) return json(req, { error: "Service indisponible." }, 500);
  const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const e = String((req.method === "POST" ? b.e : url.searchParams.get("e")) || "").trim().toLowerCase(), t = String((req.method === "POST" ? b.t : url.searchParams.get("t")) || "");
  if (!e || !egal(t, await jetonQuestionnaire(env, e))) return json(req, { error: "Lien invalide. Utilisez le lien reçu par e-mail." }, 404);
  const u = await R.lire("u:" + e), cmds = await R.commandesDe(e), client = cmds.length > 0 || e === QTEST;
  const prenom = (u && u.prenom) || (cmds[0] && cmds[0].prenom) || (e === QTEST ? "Camille" : "");
  const k = "q:" + t, deja = await R.lire(k);
  if (req.method === "GET") return json(req, { prenom, client, deja: deja ? { ...deja, email: undefined, prenom: undefined, nom: undefined } : null });
  const txt = (v, n) => String(v == null ? "" : v).replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, n);
  const nps = b.nps === "" || b.nps == null ? null : Math.round(Number(b.nps));
  const r = { source: Q.sources.includes(b.source) ? b.source : "", sourceAutre: txt(b.sourceAutre, 150), nps: nps >= 0 && nps <= 10 ? nps : null,
    convaincu: [...new Set((Array.isArray(b.convaincu) ? b.convaincu : []).filter((x) => Q.convaincu.includes(x)))], convaincuAutre: txt(b.convaincuAutre, 150),
    frein: txt(b.frein, 1500), ameliorer: txt(b.ameliorer, 1500), produits: txt(b.produits, 1000), loa: Q.loa.includes(b.loa) ? b.loa : "", libre: txt(b.libre, 1500),
    recontact: !!b.recontact && !b.anonyme, anonyme: !!b.anonyme };
  if (!r.source && r.nps == null && !r.convaincu.length && !r.frein && !r.ameliorer && !r.produits && !r.loa && !r.libre) return json(req, { error: "Répondez à au moins une question." }, 400);
  const parts = String((cmds[0] && cmds[0].nom) || (u && [u.prenom, u.nom].filter(Boolean).join(" ")) || prenom).trim().split(/\s+/).filter(Boolean);
  const qui = r.anonyme ? {} : { email: e, prenom, nom: parts.length ? parts[0] + (parts.length > 1 ? " " + parts[parts.length - 1][0].toUpperCase() + "." : "") : "", commandes: cmds.length };
  const now = new Date().toISOString();
  await R.ecrire(k, { ...r, ...qui, cle: t, client, test: e === QTEST || undefined, date: deja ? deja.date : now, maj: deja ? now : undefined });
  if (e !== QTEST) await R.marqueQuestionnaire(e, "repondu");
  if (env.RESEND_API_KEY && e !== QTEST) {
    const h = (x) => String(x).replace(/[&<>"']/g, (y) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[y]));
    const L = [["Connu par", [r.source, r.sourceAutre].filter(Boolean).join(" : ")], ["Recommanderait Foyo (0 à 10)", r.nps == null ? "" : String(r.nps)], ["Ce qui a plu", [...r.convaincu, r.convaincuAutre].filter(Boolean).join(", ")],
      [client ? "A failli renoncer à cause de" : "Retenu de commander par", r.frein], ["À améliorer", r.ameliorer], ["Produits souhaités", r.produits], ["Location avec option d'achat", r.loa], ["Autre chose", r.libre]].filter((x) => x[1]);
    const de = r.anonyme ? "un client (anonyme)" : (qui.nom || e);
    await envoie(env, `foyo-q-${t}-${Date.now()}`, env.MAIL_ADMIN || BOUTIQUE, { subject: `Questionnaire : réponse de ${de}${deja ? " (modifiée)" : ""}`,
      text: L.map((x) => `${x[0]} : ${x[1]}`).join("\n") + (r.recontact ? `\n\nAccepte d'être recontacté : ${e}` : "") + `\n\nToutes les réponses : ${SITE}/gestion/`,
      html: L.map((x) => `<p><b>${h(x[0])}</b><br><span style="white-space:pre-line">${h(x[1])}</span></p>`).join("") + (r.recontact ? `<p>Accepte d'être recontacté : <a href="mailto:${h(e)}">${h(e)}</a></p>` : "") + `<p><a href="${SITE}/gestion/">Toutes les réponses dans la gestion</a></p>` })
      .catch((x) => console.log("Questionnaire mail :", x.message));
  }
  return json(req, { ok: true });
}

/* ---------- Commandes : stockage, suivi client, gestion ---------- */
const jeton = () => hex(crypto.getRandomValues(new Uint8Array(12)));
const lienSuivi = (c) => `${SITE}/suivi/?c=${encodeURIComponent(c.numero)}&t=${c.token}`;
const egal = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && [...a].reduce((d, x, i) => d | (x.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;
const range = (env, c) => registre(env).ecrit(c);
/* Retard annoncé sans date (commande pas préparée) : la date est recalculée quand le client reçoit enfin « Préparée » (ou « Expédiée ») */
const dateApresAttente = (c) => { if (!c.dateEnAttente) return;
  const ids = c.articles.map((a) => Object.keys(PRIX).find((id) => PRIX[id].name === a.nom));
  c.livraison = fenetreCommande(new Date(), ids); delete c.dateEnAttente; };
async function admin(req, env, url) {
  if (!env.ADMIN_TOKEN || !egal((req.headers.get("Authorization") || "").replace(/^Bearer /, ""), env.ADMIN_TOKEN)) return json(req, { error: "Mot de passe incorrect." }, 401);
  const R = registre(env); if (!R) return json(req, { error: "Stockage des commandes absent." }, 500);
  if (req.method === "GET" && url.pathname === "/admin/commandes") {
    const out = await R.liste();
    out.sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
    return json(req, { commandes: out });
  }
  if (req.method === "GET" && url.pathname === "/admin/commande") {
    const c = await R.lit(url.searchParams.get("c") || "");
    return c ? json(req, { ...c, suiviUrl: lienSuivi(c) }) : json(req, { error: "Commande introuvable." }, 404);
  }
  if (req.method === "POST" && url.pathname === "/admin/etape") {
    const b = await req.json().catch(() => ({}));
    const c = await R.lit(b.numero || "");
    if (!c) return json(req, { error: "Commande introuvable." }, 404);
    if (!ETAPES.includes(b.etape) || b.etape === "confirmee") return json(req, { error: "Étape inconnue." }, 400);
    const avant = ETAPES.indexOf(c.etape), apres = ETAPES.indexOf(b.etape);
    if (apres < avant || (apres === avant && b.etape !== "expediee")) return json(req, { error: "Cette étape est déjà faite." }, 409);
    if (b.etape === "expediee") {
      const t = (x, n) => String(x || "").trim().slice(0, n);
      c.suivi = { transporteur: t(b.transporteur, 60), numero: t(b.suivi, 80), lien: /^https:\/\//.test(b.lien || "") ? t(b.lien, 500) : "" };
    }
    if (b.etape === "expediee" || (b.etape === "preparee" && b.envoyer !== false)) dateApresAttente(c);
    c.etape = b.etape; c.historique = [...(c.historique || []), { etape: b.etape, date: new Date().toISOString() }];
    await range(env, c);
    c.suiviUrl = lienSuivi(c);
    let envoye = false;
    if (c.email && b.envoyer !== false && env.RESEND_API_KEY) { await envoie(env, `foyo-${b.etape}-${c.numero}-${c.historique.length}`, c.email, mailCommande(c, b.etape)); envoye = true; }
    return json(req, { ok: true, etape: c.etape, envoye, commande: c });
  }
  /* Retard : modèles d'e-mail (GET), puis aperçu, test ou envoi (POST). L'étape ne change pas ; la nouvelle date remplace l'ancienne partout. */
  if (url.pathname === "/admin/retard" && (req.method === "GET" || req.method === "POST")) {
    const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const c = await R.lit((req.method === "GET" ? url.searchParams.get("c") : b.numero) || "");
    if (!c) return json(req, { error: "Commande introuvable." }, 404);
    const possibles = situationsRetard(c.etape); /* pas préparée, pas partie, ou en route : les textes changent */
    if (!possibles.length) return json(req, { error: "Cette commande est déjà livrée." }, 409);
    if (req.method === "GET") {
      const prevue = c.livraison ? new Date(c.livraison.fin).getTime() : 0, f = fenetreLivraison(new Date(Math.max(Date.now(), prevue || 0)), 2, 6), j = (d) => d.toISOString().slice(0, 10);
      return json(req, { situations: possibles.map((id) => ({ id, nom: SITUATIONS[id].nom, sansDate: !!SITUATIONS[id].sansDate, modeles: textesRetard(c, id) })), etape: c.etape, debut: j(f.debut), fin: j(f.fin) });
    }
    if (b.etape !== c.etape) return json(req, { error: "La commande a changé d’étape : rechargez la page." }, 409);
    const situation = b.situation;
    if (!possibles.includes(situation)) return json(req, { error: "Choisissez où en est la commande." }, 400);
    const t = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
    const m = { objet: t(b.objet, 150).replace(/\s+/g, " "), titre: t(b.titre, 150), texte: t(b.texte, 4000), sobre: b.modele === "simple", situation };
    if (!m.objet || !m.titre || !m.texte) return json(req, { error: "Remplissez l’objet, le titre et le message." }, 400);
    const d = (x) => { const v = /^\d{4}-\d{2}-\d{2}$/.test(x || "") ? new Date(x + "T12:00:00Z") : null; return v && !isNaN(v) && v.toISOString().slice(0, 10) === x ? v : null; };
    const sansDate = !!SITUATIONS[situation].sansDate, debut = d(b.debut), fin = d(b.fin);
    if (!sansDate) {
      if (!debut || !fin) return json(req, { error: "Indiquez la nouvelle date de livraison." }, 400);
      if (fin < debut) return json(req, { error: "La date de fin est avant la date de début." }, 400);
      if (debut.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)) return json(req, { error: "La nouvelle date est déjà passée." }, 400);
    }
    const n = { ...c, livraison: sansDate ? null : { debut: debut.toISOString(), fin: fin.toISOString() }, suiviUrl: lienSuivi(c) }, mail = mailRetard(n, m);
    if (b.apercu) return json(req, { ok: true, objet: mail.subject, html: mail.html });
    if (!env.RESEND_API_KEY) return json(req, { error: "Envoi d’e-mails non configuré." }, 500);
    if (b.test) { await envoie(env, `foyo-retard-test-${c.numero}-${Date.now()}`, env.MAIL_ADMIN || BOUTIQUE, { ...mail, subject: "[Test] " + mail.subject }); return json(req, { ok: true, test: true }); }
    if (!c.email) return json(req, { error: "Cette commande n’a pas d’adresse e-mail." }, 400);
    /* On envoie d'abord : si l'e-mail échoue, l'ancienne date reste affichée au client */
    await envoie(env, `foyo-retard-${c.numero}-${Date.now()}`, c.email, mail);
    c.retards = [...(c.retards || []), { date: new Date().toISOString(), etape: c.etape, situation, modele: RETARD[situation][b.modele] ? b.modele : "", objet: m.objet, avant: c.livraison || null }];
    c.livraison = n.livraison; if (sansDate) c.dateEnAttente = true; else delete c.dateEnAttente;
    await range(env, c);
    return json(req, { ok: true, envoye: true, commande: { ...c, suiviUrl: n.suiviUrl } });
  }
  /* Corriger l'e-mail du client et/ou renvoyer l'e-mail de l'étape en cours */
  if (req.method === "POST" && url.pathname === "/admin/renvoi") {
    const b = await req.json().catch(() => ({}));
    const c = await R.lit(b.numero || "");
    if (!c) return json(req, { error: "Commande introuvable." }, 404);
    const email = String(b.email || c.email || "").trim().toLowerCase().slice(0, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: "Adresse e-mail invalide." }, 400);
    if (email !== c.email) { c.email = email; await range(env, c); }
    if (!env.RESEND_API_KEY) return json(req, { error: "Envoi d’e-mails non configuré." }, 500);
    if (c.dateEnAttente && c.etape !== "confirmee") { dateApresAttente(c); await range(env, c); }
    if (!c.livraison && !c.dateEnAttente) { c.livraison = fenetreLivraison(new Date(c.cree || Date.now())); await range(env, c); }
    c.suiviUrl = lienSuivi(c);
    await envoie(env, `foyo-renvoi-${c.numero}-${Date.now()}`, email, mailCommande(c, c.etape || "confirmee"));
    return json(req, { ok: true, envoye: true, email, commande: c });
  }
  /* Produits vendables, pour le formulaire de commande manuelle */
  if (req.method === "GET" && url.pathname === "/admin/catalogue") {
    return json(req, { produits: Object.entries({ ...PRIX, ...HORS_VENTE }).filter(([, p]) => !p.fini).map(([id, p]) => ({ id, nom: p.name, prix: p.amount, img: p.img || "", epuise: !!p.epuise, cat: p.cadeau ? "Offre 0,50 €" : p.meuble ? "Meubles" : "High-tech et électroménager" })).sort((a, b) => a.nom.localeCompare(b.nom, "fr")) });
  }
  /* Fournisseurs : où acheter chaque produit (fournisseur, lien, prix d'achat, notes). Privé : jamais dans le dépôt public. */
  if (req.method === "GET" && url.pathname === "/admin/fournisseurs") {
    return json(req, { fiches: (await R.lire("fournisseurs")) || {} });
  }
  if (req.method === "POST" && url.pathname === "/admin/fournisseurs") {
    const b = await req.json().catch(() => ({}));
    const t = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
    const F = (await R.lire("fournisseurs")) || {};
    /* Import en lot (tableau Excel rempli) : {lot: [{id, fournisseur, lien, achat, notes}]} */
    if (Array.isArray(b.lot)) {
      let n = 0; const erreurs = [];
      for (const l of b.lot.slice(0, 1000)) {
        const lid = String(l && l.id || ""); if (!PRIX[lid] && !HORS_VENTE[lid]) { erreurs.push("Produit inconnu : " + t(lid, 40)); continue; }
        const ll = t(l.lien, 1000), la = l.achat === "" || l.achat == null ? null : Math.round(Number(l.achat));
        if (ll && !/^https?:\/\//.test(ll)) { erreurs.push(lid + " : lien invalide"); continue; }
        if (la !== null && !(la >= 0 && la <= 10000000)) { erreurs.push(lid + " : prix invalide"); continue; }
        const f = { fournisseur: t(l.fournisseur, 80), lien: ll, achat: la, notes: t(l.notes, 1000), maj: new Date().toISOString() };
        if (!f.fournisseur && !f.lien && f.achat === null && !f.notes) continue; /* ligne vide : on garde la fiche existante */
        F[lid] = f; n++;
      }
      await R.ecrire("fournisseurs", F);
      return json(req, { ok: true, n, erreurs: erreurs.slice(0, 20), fiches: F });
    }
    const id = String(b.id || "");
    if (!PRIX[id] && !HORS_VENTE[id]) return json(req, { error: "Produit inconnu." }, 400);
    const lien = t(b.lien, 1000);
    if (lien && !/^https?:\/\//.test(lien)) return json(req, { error: "Le lien doit commencer par https://" }, 400);
    const achat = b.achat === "" || b.achat == null ? null : Math.round(Number(b.achat));
    if (achat !== null && !(achat >= 0 && achat <= 10000000)) return json(req, { error: "Prix d’achat invalide." }, 400);
    const fiche = { fournisseur: t(b.fournisseur, 80), lien, achat, notes: t(b.notes, 1000), maj: new Date().toISOString() };
    if (!fiche.fournisseur && !fiche.lien && fiche.achat === null && !fiche.notes) delete F[id]; else F[id] = fiche;
    await R.ecrire("fournisseurs", F);
    return json(req, { ok: true, fiches: F });
  }
  /* Page /achats/ : toutes les commandes en détail (articles, coût d'achat réel), fiches fournisseurs et dépenses / pertes */
  if (req.method === "GET" && url.pathname === "/admin/achats") {
    const cmd = (await R.listePrefixe("cmd:")).filter((c) => c.session !== "demo").map((c) => ({ numero: c.numero, cree: c.cree, date: c.date, etape: c.etape, nom: c.nom,
      adresse: c.adresse || [], tel: c.tel || "", dateSouhaitee: c.dateSouhaitee || "", total: c.total || 0, paye: c.paye || "", manuelle: !!c.manuelle,
      articles: (c.articles || []).map((a) => ({ nom: a.nom, qte: a.qte, prix: a.prix, coloris: a.coloris || "", img: a.img || "" })), achat: c.achat == null ? null : c.achat, achatNote: c.achatNote || "",
      totalInitial: c.totalInitial == null ? null : c.totalInitial, prixNote: c.prixNote || "" }));
    cmd.sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
    return json(req, { commandes: cmd, fiches: (await R.lire("fournisseurs")) || {}, depenses: (await R.lire("depenses")) || [], objectifs: (await R.lire("objectifs")) || {} });
  }
  /* Objectifs mensuels (chiffre d'affaires, bénéfice, commandes), en centimes */
  if (req.method === "POST" && url.pathname === "/admin/objectifs") {
    const b = await req.json().catch(() => ({})), o = {};
    for (const k of ["ca", "benefice", "commandes"]) { const v = b[k] === "" || b[k] == null ? null : Math.round(Number(b[k])); if (v !== null && !(v >= 0 && v <= 1e10)) return json(req, { error: "Objectif invalide." }, 400); o[k] = v; }
    o.maj = new Date().toISOString(); await R.ecrire("objectifs", o);
    return json(req, { ok: true, objectifs: o });
  }
  /* Coût d'achat réel d'une commande (ce que vous avez payé au fournisseur, port compris) */
  if (req.method === "POST" && url.pathname === "/admin/achat") {
    const b = await req.json().catch(() => ({}));
    const c = await R.lit(b.numero || "");
    if (!c) return json(req, { error: "Commande introuvable." }, 404);
    const achat = b.achat === "" || b.achat == null ? null : Math.round(Number(b.achat));
    if (achat !== null && !(achat >= 0 && achat <= 10000000)) return json(req, { error: "Montant invalide." }, 400);
    if (achat === null) delete c.achat; else c.achat = achat;
    c.achatNote = String(b.note || "").trim().slice(0, 300);
    await range(env, c);
    return json(req, { ok: true, numero: c.numero, achat: c.achat == null ? null : c.achat, achatNote: c.achatNote });
  }
  /* Prix de vente réel d'une commande (remise, geste commercial, erreur de saisie) : le prix d'origine est gardé dans totalInitial */
  if (req.method === "POST" && url.pathname === "/admin/prix") {
    const b = await req.json().catch(() => ({}));
    const c = await R.lit(b.numero || "");
    if (!c) return json(req, { error: "Commande introuvable." }, 404);
    const total = Math.round(Number(b.total));
    if (b.total === "" || b.total == null || !(total >= 0 && total <= 10000000)) return json(req, { error: "Montant invalide." }, 400);
    if (c.totalInitial == null) c.totalInitial = c.total || 0;
    c.total = total; if (c.total === c.totalInitial) delete c.totalInitial;
    c.prixNote = String(b.note || "").trim().slice(0, 300); if (!c.prixNote) delete c.prixNote;
    await range(env, c);
    return json(req, { ok: true, numero: c.numero, total: c.total, totalInitial: c.totalInitial == null ? null : c.totalInitial, prixNote: c.prixNote || "" });
  }
  /* Dépenses et pertes (pub, casse, remboursement, retour…) saisies à la main */
  if (req.method === "POST" && url.pathname === "/admin/depenses") {
    const b = await req.json().catch(() => ({}));
    let D = (await R.lire("depenses")) || [];
    if (b.supprime) D = D.filter((d) => d.id !== b.supprime);
    else {
      const t = (x, n) => String(x == null ? "" : x).trim().slice(0, n);
      const montant = Math.round(Number(b.montant));
      if (!(montant > 0 && montant <= 10000000)) return json(req, { error: "Montant invalide." }, 400);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? b.date : new Date().toISOString().slice(0, 10);
      const libelle = t(b.libelle, 150); if (!libelle) return json(req, { error: "Indiquez à quoi correspond la dépense." }, 400);
      D.push({ id: hex(crypto.getRandomValues(new Uint8Array(6))), date, type: b.type === "perte" ? "perte" : "depense", categorie: t(b.categorie, 40), libelle, montant, numero: t(b.numero, 30) });
    }
    D.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    await R.ecrire("depenses", D);
    return json(req, { ok: true, depenses: D });
  }
  /* Commande saisie à la main (vente par téléphone, en direct…) : même e-mail de confirmation et même suivi qu'une commande du site */
  if (req.method === "POST" && url.pathname === "/admin/manuelle") {
    const b = await req.json().catch(() => ({}));
    const t = (x, n) => String(x == null ? "" : x).replace(/\s+/g, " ").trim().slice(0, n);
    const email = t(b.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { error: "Adresse e-mail invalide." }, 400);
    const prenom = t(b.prenom, 60), nomFamille = t(b.nom, 80);
    if (!prenom) return json(req, { error: "Indiquez le prénom du client." }, 400);
    const adresse = (Array.isArray(b.adresse) ? b.adresse : []).map((l) => t(l, 120)).filter(Boolean).slice(0, 4);
    if (!adresse.length) return json(req, { error: "Indiquez l’adresse de livraison." }, 400);
    const lignes = (Array.isArray(b.articles) ? b.articles : []).slice(0, 30);
    const articles = [];
    for (const l of lignes) {
      const p = produitGestion(l && l.id); if (!p) return json(req, { error: "Produit inconnu : " + t(l && l.id, 40) }, 400);
      const qte = Math.round(Number(l.qte) || 1); if (qte < 1 || qte > 50) return json(req, { error: "Quantité invalide pour " + p.name + "." }, 400);
      const prix = l.prix === undefined || l.prix === null || l.prix === "" ? p.amount : Math.round(Number(l.prix));
      if (!(prix >= 0 && prix <= 10000000)) return json(req, { error: "Prix invalide pour " + p.name + "." }, 400);
      articles.push({ nom: p.name, qte, prix, img: p.img ? SITE + "/" + p.img : "", coloris: t(l.coloris, 60), meuble: !!p.meuble, kit: !!p.meuble && p.kit !== false });
    }
    if (!articles.length) return json(req, { error: "Ajoutez au moins un produit." }, 400);
    const paiement = ["carte", "virement", "especes", "a-regler"].includes(b.paiement) ? b.paiement : "";
    const livree = b.etape === "livree"; /* commande déjà livrée : on l'enregistre livrée et on n'envoie que l'e-mail « Livrée » */
    const now = new Date(), meubles = articles.every((a) => a.meuble);
    let numero; do { numero = "FY-M" + hex(crypto.getRandomValues(new Uint8Array(4))).toUpperCase().slice(0, 7); } while (await R.lit(numero));
    let c = { numero, date: now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
      prenom, nom: [prenom, nomFamille].filter(Boolean).join(" "), email, tel: t(b.tel, 30), adresse, articles,
      total: articles.reduce((n, a) => n + a.prix * a.qte, 0), paiement, facture: "", meubles, livraison: fenetreCommande(now, lignes.map((l) => l.id)),
      dateSouhaitee: t(b.dateSouhaitee, 40), site: "chezfoyo.fr", paye: paiement === "a-regler" ? "unpaid" : "paid", session: "manuelle", manuelle: true,
      token: jeton(), etape: livree ? "livree" : "confirmee", historique: [{ etape: "confirmee", date: now.toISOString() }, ...(livree ? [{ etape: "livree", date: now.toISOString() }] : [])], cree: now.toISOString() };
    await range(env, c);
    c.suiviUrl = lienSuivi(c);
    if (c.paye === "paid") await recompenseParrain(env, R, c, envoie).catch((e) => console.log("Parrainage :", e.message));
    const u = await R.lire("u:" + email);
    c = { ...c, compte: !!(u && u.verifie) };
    let envoye = false;
    if (b.envoyer !== false && env.RESEND_API_KEY) {
      await envoie(env, "foyo-manuelle-" + numero, email, mailCommande(c, c.etape)); envoye = true;
      if (b.copie !== false) await envoie(env, "foyo-manuelle-boutique-" + numero, env.MAIL_ADMIN || BOUTIQUE, mailBoutique(c));
    }
    return json(req, { ok: true, numero, envoye, commande: c });
  }
  /* Commande de démonstration (adressée à la boutique) pour essayer le suivi sans vraie vente */
  if (req.method === "POST" && url.pathname === "/admin/demo") {
    const now = new Date(), p = PRIX["lit-lin"] || Object.values(PRIX)[0];
    const c = { numero: "FY-DEMO" + String(now.getTime()).slice(-4), date: now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
      prenom: "Camille", nom: "Camille Martin (démo)", email: env.MAIL_ADMIN || BOUTIQUE, tel: "+33 6 00 00 00 00", adresse: ["12 rue des Lilas", "69003 Lyon"],
      articles: [{ nom: p.name, qte: 1, prix: 26900, img: p.img ? SITE + "/" + p.img : "", coloris: "", meuble: true }], total: 26900, paiement: "carte", facture: "",
      meubles: true, livraison: fenetreLivraison(now), dateSouhaitee: "", site: "chezfoyo.fr", paye: "paid", session: "demo", token: jeton(), etape: "confirmee",
      historique: [{ etape: "confirmee", date: now.toISOString() }], cree: now.toISOString() };
    await range(env, c); return json(req, { ok: true, numero: c.numero });
  }
  /* Avis clients : liste complète, publication sur le site */
  if (req.method === "GET" && url.pathname === "/admin/avis") {
    await importeAvis(R);
    const L = (await R.listePrefixe("avis:")).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return json(req, { avis: L });
  }
  if (req.method === "POST" && url.pathname === "/admin/avis") {
    const b = await req.json().catch(() => ({}));
    if (b.action === "ajouter") {
      const r = avisHorsSite(b); if (r.error) return json(req, r, 400);
      if (b.photoData) {
        const ph = photoDepuis(b.photoData); if (ph.error) return json(req, ph, 400);
        await rangePhoto(R, r.numero, ph); r.photo = "/avis/photo/" + r.numero;
      }
      await R.ecrire("avis:" + r.numero, r); return json(req, { ok: true, avis: r });
    }
    const k = "avis:" + String(b.numero || ""), a = await R.lire(k);
    if (!a) return json(req, { error: "Avis introuvable." }, 404);
    if (b.action === "supprimer") { await effacePhoto(R, a.numero); await R.effacer(k); return json(req, { ok: true, supprime: true }); }
    if (b.action !== "publier" && b.action !== "masquer") return json(req, { error: "Action inconnue." }, 400);
    a.statut = b.action === "publier" ? "publie" : "masque"; await R.ecrire(k, a);
    return json(req, { ok: true, avis: a });
  }
  /* Clients inscrits (comptes) */
  if (req.method === "GET" && url.pathname === "/admin/clients") {
    const L = (await R.clients()).sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
    return json(req, { clients: L, envoi: !!env.RESEND_API_KEY });
  }
  /* E-mail promotionnel : modèle « offre » (15 € non utilisés) ou message libre. Seuls les comptes vérifiés qui ont accepté les bons plans le reçoivent. */
  if (req.method === "POST" && url.pathname === "/admin/promo") {
    const b = await req.json().catch(() => ({}));
    if (!env.RESEND_API_KEY) return json(req, { error: "Envoi d’e-mails non configuré (RESEND_API_KEY)." }, 500);
    const t = (x, n) => String(x == null ? "" : x).replace(/\r/g, "").trim().slice(0, n);
    const PARR = { parrainage: mailInviteParrainage, "parrainage-mission": mailParrainageMission };
    const modele = b.modele === "libre" || b.modele === "cadeau" || b.modele === "fetes" || PARR[b.modele] || HUMOUR[b.modele] ? b.modele : "offre";
    if (modele === "cadeau" && Object.values(PRIX).every((p) => !p.cadeau || p.fini)) return json(req, { error: "L’offre à 0,50 € est terminée : cet e-mail n’est plus envoyé." }, 400);
    const libre = { sujet: t(b.sujet, 150), titre: t(b.titre, 150), message: t(b.message, 5000), bouton: t(b.bouton, 40), lien: t(b.lien, 300) };
    if (modele === "libre" && (!libre.sujet || !libre.message)) return json(req, { error: "Écrivez au moins l’objet et le message." }, 400);
    const fait = (prenom, desabo, offre = true, lien = SITE + "/compte/") => modele === "offre" ? mailRelanceOffre(prenom, desabo)
      : modele === "cadeau" ? mailCadeau(prenom, desabo)
      : modele === "fetes" ? mailFetes(prenom, offre, desabo)
      : PARR[modele] ? PARR[modele](prenom, lien, desabo)
      : HUMOUR[modele] ? mailHumour(modele, prenom, offre, desabo) : mailPromo({ ...libre, prenom }, desabo);
    const origine = url.origin;
    if (b.test) { /* aperçu envoyé à la boutique */
      const to = env.MAIL_ADMIN || BOUTIQUE, m = fait(t(b.prenomTest, 40) || "Camille", await lienDesabo(env, origine, "test@chezfoyo.fr"), true, lienParrain("CAMILLE-TEST"));
      await envoie(env, "foyo-promo-test-" + Date.now(), to, { ...m, subject: "[TEST] " + m.subject }); return json(req, { ok: true, test: true, to });
    }
    const voulus = new Set((Array.isArray(b.emails) ? b.emails : []).map((e) => String(e).trim().toLowerCase()));
    if (!voulus.size) return json(req, { error: "Sélectionnez au moins un client." }, 400);
    const tous = await R.clients(), lot = [], ecartes = [];
    for (const c of tous) {
      if (!voulus.has(c.email)) continue;
      if (!c.verifie) { ecartes.push({ email: c.email, raison: "adresse non vérifiée" }); continue; }
      if (!c.joignable) { ecartes.push({ email: c.email, raison: c.desabo ? "désinscrit" : "n’a pas accepté les bons plans et n’a jamais commandé" }); continue; }
      if (modele === "offre" && c.offre !== "dispo") { ecartes.push({ email: c.email, raison: "15 € déjà utilisés" }); continue; }
      if (modele === "cadeau" && c.commandes.n > 0) { ecartes.push({ email: c.email, raison: "a déjà commandé (offre 0,50 € réservée à la première commande)" }); continue; }
      const recent = c.promos.filter((p) => p.modele === modele && Date.now() - new Date(p.date) < 7 * 86400000).length;
      if (recent && !b.forcer) { ecartes.push({ email: c.email, raison: "déjà relancé il y a moins de 7 jours" }); continue; }
      const d = await lienDesabo(env, origine, c.email);
      const lien = PARR[modele] ? lienParrain(await R.codeParrain(c.email)) : undefined;
      lot.push({ to: c.email, desabo: d, m: fait(c.prenom, d, c.offre === "dispo", lien) });
    }
    if (lot.length) {
      const id = Date.now().toString(36);
      await envoieLot(env, "foyo-promo-" + id, lot);
      await R.marquePromo(lot.map((x) => x.to), { date: new Date().toISOString(), modele, sujet: lot[0].m.subject.slice(0, 150) });
    }
    return json(req, { ok: true, envoyes: lot.length, ecartes });
  }
  /* Le client a dit oui (ou non) aux bons plans par un autre moyen : on l'enregistre depuis la gestion */
  if (req.method === "POST" && url.pathname === "/admin/client") {
    const b = await req.json().catch(() => ({}));
    if (b.supprimer) { const e = String(b.email || "").trim().toLowerCase(), compte = await R.supprimeCompte(e);
      /* commandes: true = c'était un test : ses commandes partent aussi (liste des commandes, ventes et marges) */
      const effacees = b.commandes && /^[^\s@]+@[^\s@]+$/.test(e) ? await R.effaceCommandesDe(e) : [];
      return compte || effacees.length ? json(req, { ok: true, supprime: compte, commandes: effacees }) : json(req, { error: "Compte introuvable." }, 404); }
    if (!(await R.consentement(String(b.email || "").trim().toLowerCase(), !!b.promos))) return json(req, { error: "Compte introuvable." }, 404);
    return json(req, { ok: true });
  }
  /* Questionnaire : destinataires possibles et réponses (GET), envoi ou suppression d'une réponse (POST) */
  if (req.method === "GET" && url.pathname === "/admin/questionnaire") {
    const contacts = (await R.contactsQuestionnaire()).sort((a, b) => String(b.derniere || b.inscrit).localeCompare(String(a.derniere || a.inscrit)));
    const reponses = (await R.listePrefixe("q:")).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return json(req, { contacts, reponses, envoi: !!env.RESEND_API_KEY });
  }
  if (req.method === "POST" && url.pathname === "/admin/questionnaire") {
    const b = await req.json().catch(() => ({}));
    if (b.supprimer) { const t = String(b.supprimer); if (!/^[0-9a-f]{32}$/.test(t)) return json(req, { error: "Réponse introuvable." }, 404); await R.effacer("q:" + t); return json(req, { ok: true }); }
    if (!env.RESEND_API_KEY) return json(req, { error: "Envoi d’e-mails non configuré (RESEND_API_KEY)." }, 500);
    const origine = url.origin;
    if (b.test) { /* aperçu envoyé à la boutique ; son lien enregistre une réponse marquée « test » */
      const to = env.MAIL_ADMIN || BOUTIQUE, m = mailQuestionnaire("Camille", await lienQuestionnaire(env, QTEST), await lienDesabo(env, origine, QTEST), true);
      await envoie(env, "foyo-q-test-" + Date.now(), to, { ...m, subject: "[TEST] " + m.subject }); return json(req, { ok: true, test: true, to });
    }
    const voulus = new Set((Array.isArray(b.emails) ? b.emails : []).map((e) => String(e).trim().toLowerCase()));
    if (!voulus.size) return json(req, { error: "Sélectionnez au moins une personne." }, 400);
    const lot = [], ecartes = [];
    for (const c of await R.contactsQuestionnaire()) {
      if (!voulus.has(c.email)) continue;
      if (c.desabo) { ecartes.push({ email: c.email, raison: "désinscrit" }); continue; }
      const dernier = c.envois[c.envois.length - 1];
      if (dernier && Date.now() - new Date(dernier) < 30 * 86400000 && !b.forcer) { ecartes.push({ email: c.email, raison: "déjà reçu il y a moins de 30 jours" }); continue; }
      const d = await lienDesabo(env, origine, c.email);
      lot.push({ to: c.email, desabo: d, m: mailQuestionnaire(c.prenom, await lienQuestionnaire(env, c.email), d, c.commandes > 0) });
    }
    if (lot.length) {
      await envoieLot(env, "foyo-q-" + Date.now().toString(36), lot);
      for (const x of lot) await R.marqueQuestionnaire(x.to, "envoi");
    }
    return json(req, { ok: true, envoyes: lot.length, ecartes });
  }
  /* E-mail envoyé depuis l'Espace du groupe au nom de Foyo (modèles « panier », « avis »…) : un seul destinataire, expéditeur @chezfoyo.fr */
  if (req.method === "POST" && url.pathname === "/admin/envoi") {
    if (!env.RESEND_API_KEY) return json(req, { error: "Envoi d’e-mails non configuré (RESEND_API_KEY)." }, 500);
    const b = await req.json().catch(() => ({})), t = (x, n) => String(x == null ? "" : x).slice(0, n);
    const to = t(b.to, 200).trim().toLowerCase(), from = t(b.from, 200) || (env.MAIL_FROM || EXPEDITEUR);
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) return json(req, { error: "Adresse e-mail invalide." }, 400);
    if (!/@chezfoyo\.fr>?$/i.test(from)) return json(req, { error: "Expéditeur non autorisé." }, 400);
    if (!b.subject || !b.html) return json(req, { error: "Message vide." }, 400);
    const unsub = /^https:\/\/[^\s<>]+$/.test(String(b.desabo || "")) ? { "List-Unsubscribe": `<${b.desabo}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined;
    const r = await fetch("https://api.resend.com/emails", { method: "POST",
      headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", ...(b.cle ? { "Idempotency-Key": t(b.cle, 100) } : {}) },
      body: JSON.stringify({ from, to: [to], reply_to: t(b.reply_to, 200) || REPONSE, subject: t(b.subject, 300), html: t(b.html, 400000), text: t(b.text, 100000), ...(unsub ? { headers: unsub } : {}) }) });
    if (!r.ok) { const e = (await r.text()).slice(0, 200); console.error("envoi espace", r.status, e); return json(req, { error: "Refusé par le service d’envoi (" + r.status + ")." }, 502); }
    return json(req, { ok: true, id: ((await r.json().catch(() => ({}))).id) || "" });
  }
  if (req.method === "DELETE" && url.pathname === "/admin/commande") {
    await R.efface(url.searchParams.get("c") || ""); return json(req, { ok: true });
  }
  return json(req, { error: "Introuvable." }, 404);
}
async function suiviPublic(req, env, url) {
  const R = registre(env), c = R && await R.lit(url.searchParams.get("c") || "");
  if (!c || !egal(url.searchParams.get("t") || "", c.token)) return json(req, { error: "Commande introuvable. Vérifiez le lien reçu par e-mail." }, 404);
  return json(req, { numero: c.numero, date: c.date, prenom: c.prenom, etape: c.etape, historique: c.historique, meubles: c.meubles, livraison: c.livraison, attente: !!c.dateEnAttente, retard: !!(c.retards && c.retards.length),
    suivi: c.suivi || null, total: c.total, articles: c.articles.map((a) => ({ nom: a.nom, qte: a.qte, img: a.img, coloris: a.coloris })), ville: c.adresse[c.adresse.length - 1] || "" });
}

/* ---------- Avis clients (lien de l'e-mail « Livrée ») ---------- */
/* Avis d'un client qui a commandé sans passer par le site (saisi depuis la gestion) : publié tout de suite */
function avisHorsSite(b) {
  const note = Math.round(Number(b.note)), nom = String(b.nom || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!nom) return { error: "Indiquez le prénom du client (ex. : Julie S.)." };
  if (!(note >= 1 && note <= 5)) return { error: "Choisissez une note de 1 à 5 étoiles." };
  const d = b.date ? new Date(b.date) : new Date();
  return { numero: String(b.numero || "M-" + Date.now().toString(36).toUpperCase()), nom, ville: String(b.ville || "").trim().slice(0, 60), note,
    commentaire: String(b.commentaire || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000),
    produit: String(b.produit || "").trim().slice(0, 200), photos: (Array.isArray(b.photos) ? b.photos : []).filter((p) => /^\/img\/avis\/[\w.-]+$/.test(p)).slice(0, 6), date: (isNaN(d) ? new Date() : d).toISOString(), statut: "publie", horsSite: true };
}
/* Photo jointe à un avis (gestion) : JPEG, PNG ou WebP réduit par le navigateur, découpé en morceaux de 100 Ko dans le Registre */
const PHOTO_MAX = 800 * 1024, PHOTO_BLOC = 100 * 1024;
function photoDepuis(d) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(d || ""));
  if (!m) return { error: "Photo illisible : choisissez une image JPEG, PNG ou WebP." };
  const bin = atob(m[2]); if (bin.length > PHOTO_MAX) return { error: "Photo trop lourde (800 Ko maximum)." };
  const o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
  return { type: m[1], octets: o };
}
async function rangePhoto(R, numero, ph) {
  const n = Math.ceil(ph.octets.length / PHOTO_BLOC);
  for (let i = 0; i < n; i++) await R.ecrire(`ph:${numero}:${i}`, ph.octets.slice(i * PHOTO_BLOC, (i + 1) * PHOTO_BLOC));
  await R.ecrire("ph:" + numero, { type: ph.type, n, taille: ph.octets.length });
}
async function effacePhoto(R, numero) {
  const m = await R.lire("ph:" + numero); if (!m) return;
  for (let i = 0; i < m.n; i++) await R.effacer(`ph:${numero}:${i}`);
  await R.effacer("ph:" + numero);
}
async function servirPhoto(env, url) {
  const R = registre(env), numero = decodeURIComponent(url.pathname.slice("/avis/photo/".length)), m = R && /^[\w-]{1,40}$/.test(numero) && await R.lire("ph:" + numero);
  if (!m) return new Response("Photo introuvable", { status: 404 });
  const o = new Uint8Array(m.taille); let p = 0;
  for (let i = 0; i < m.n; i++) { const b = new Uint8Array(await R.lire(`ph:${numero}:${i}`) || []); o.set(b, p); p += b.length; }
  return new Response(o, { headers: { "Content-Type": m.type, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" } });
}
/* Avis reçus hors site, importés une seule fois (supprimables ensuite depuis la gestion) */
const AVIS_IMPORT = [
  { numero: "M-JULIE-S-202612", nom: "Julie S.", ville: "Bordeaux", note: 5, commentaire: "Excellent, assez rapide, belle découverte ce site !",
    produit: "Oreiller cervical ergonomique papillon à mémoire de forme", date: "2026-12-11T12:00:00Z", photos: ["/img/avis/julie-s-oreiller.jpg", "/img/avis/julie-s-colis.jpg"] },
];
/* Photos d'un avis : « photos » (liste) et l'ancien champ « photo » */
const photosDe = (a) => [...new Set([].concat(a.photo || [], a.photos || []))];
async function importeAvis(R) {
  for (const x of AVIS_IMPORT) {
    if (await R.lire("import:" + x.numero)) {
      /* Déjà importé : on complète seulement les photos si elles ont changé depuis (un avis supprimé n'est pas recréé) */
      const a = x.photos && await R.lire("avis:" + x.numero);
      if (a && JSON.stringify(photosDe(a)) !== JSON.stringify(x.photos)) { delete a.photo; a.photos = x.photos; await R.ecrire("avis:" + x.numero, a); }
      continue;
    }
    await R.ecrire("avis:" + x.numero, avisHorsSite(x)); await R.ecrire("import:" + x.numero, 1);
  }
}
async function avis(req, env, url) {
  const R = registre(env); if (!R) return json(req, { error: "Service indisponible." }, 500);
  if (req.method === "GET" && url.pathname === "/avis/publics") {
    await importeAvis(R);
    const L = (await R.listePrefixe("avis:")).filter((a) => a.statut === "publie").sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map((a) => ({ nom: a.nom, ville: a.ville, note: a.note, commentaire: a.commentaire, produit: a.produit, date: a.date, photos: photosDe(a).map((p) => p.startsWith("/avis/photo/") ? url.origin + p : p) }))
      .map((a) => ({ ...a, photos: a.photos.length ? a.photos : undefined, photo: a.photos[0] }));
    const n = L.length, moyenne = n ? Math.round(L.reduce((t, a) => t + a.note, 0) / n * 10) / 10 : 0;
    return new Response(JSON.stringify({ avis: L.slice(0, 30), n, moyenne }), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300", ...cors(req) } });
  }
  const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const numero = String(req.method === "POST" ? b.c || "" : url.searchParams.get("c") || ""), t = String(req.method === "POST" ? b.t || "" : url.searchParams.get("t") || "");
  const c = await R.lit(numero);
  if (!c || !egal(t, c.token)) return json(req, { error: "Lien invalide. Utilisez le lien reçu par e-mail." }, 404);
  const k = "avis:" + c.numero, deja = await R.lire(k);
  if (req.method === "GET" && url.pathname === "/avis") {
    return json(req, { prenom: c.prenom, articles: c.articles.map((a) => ({ nom: a.nom, img: a.img })), avis: deja ? { note: deja.note, commentaire: deja.commentaire } : null });
  }
  if (req.method === "POST" && url.pathname === "/avis") {
    const note = Math.round(Number(b.note));
    if (!(note >= 1 && note <= 5)) return json(req, { error: "Choisissez une note de 1 à 5 étoiles." }, 400);
    const commentaire = String(b.commentaire || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1000);
    const parts = String(c.nom || c.prenom || "").trim().split(/\s+/).filter(Boolean);
    const nom = parts.length ? parts[0] + (parts.length > 1 ? " " + parts[parts.length - 1][0].toUpperCase() + "." : "") : "Client Foyo";
    const ville = String((c.adresse || [])[(c.adresse || []).length - 1] || "").replace(/^\d{4,5}\s*/, "").trim();
    const a = { numero: c.numero, nom, ville, note, commentaire, produit: c.articles.map((x) => x.nom).join(", ").slice(0, 200), email: c.email,
      date: new Date().toISOString(), statut: "attente" };
    await R.ecrire(k, a);
    if (env.RESEND_API_KEY) {
      const etoiles = "★".repeat(note) + "☆".repeat(5 - note), e = (x) => String(x).replace(/[&<>"']/g, (y) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[y]));
      await envoie(env, `foyo-avis-${c.numero}-${Date.now()}`, env.MAIL_ADMIN || BOUTIQUE, { subject: `${etoiles} Nouvel avis de ${nom} (${c.numero})`,
        text: `${etoiles} ${nom}${ville ? ", " + ville : ""}\n${commentaire || "(sans commentaire)"}\n\nPublier ou masquer : ${SITE}/gestion/`,
        html: `<p style="font:20px sans-serif;color:#FFB400">${etoiles}</p><p><b>${e(nom)}</b>${ville ? ", " + e(ville) : ""} · ${e(c.numero)}</p><p style="white-space:pre-line">${e(commentaire || "(sans commentaire)")}</p><p><a href="${SITE}/gestion/">Publier ou masquer cet avis dans la gestion</a></p>` }).catch((x) => console.log("Avis mail :", x.message));
    }
    return json(req, { ok: true });
  }
  return json(req, { error: "Introuvable." }, 404);
}

async function webhook(req, env) {
  const corps = await req.text();
  if (!(await signatureValide(env, corps, req.headers.get("Stripe-Signature")))) return new Response("signature", { status: 400 });
  const ev = JSON.parse(corps), o = ev.data && ev.data.object || {};
  const ok = (ev.type === "checkout.session.completed" && o.payment_status === "paid") || ev.type === "checkout.session.async_payment_succeeded";
  if (!ok || !o.metadata || o.metadata.site !== "chezfoyo.fr") return new Response("ignoré");
  if (!env.RESEND_API_KEY) { console.log("RESEND_API_KEY absente : pas d'e-mail pour", o.id); return new Response("pas de clé"); }
  let c = await commande(env, o.id);
  if (registre(env)) {
    const deja = await registre(env).lit(c.numero);
    if (deja) c = deja;
    else { const now = new Date().toISOString();
      c = { ...c, session: o.id, token: jeton(), etape: "confirmee", historique: [{ etape: "confirmee", date: now }], cree: now };
      await range(env, c); }
    c.suiviUrl = lienSuivi(c);
    const R = registre(env), cle = "u:" + String(c.email || "").toLowerCase();
    const u = c.email ? await R.lire(cle) : null;
    c = { ...c, compte: !!(u && u.verifie) };
    if (u && o.metadata.offre === "bienvenue" && u.offre && !u.offre.utilisee) { u.offre = { utilisee: true, commande: c.numero }; await R.ecrire(cle, u); }
    /* 15 € de parrainage utilisés sur cette commande : on consomme le plus ancien crédit (compte qui a payé, metadata.compte) */
    const cleP = o.metadata.compte ? "u:" + String(o.metadata.compte).toLowerCase() : cle, up = o.metadata.offre === "parrainage" ? await R.lire(cleP) : null;
    if (up && !(up.credits || []).some((x) => x.utilise === c.numero)) { const x = (up.credits || []).find((y) => !y.utilise); if (x) { x.utilise = c.numero; await R.ecrire(cleP, up); } }
    /* Offre de bienvenue utilisée : on la note sur le compte qui a payé (une seule fois par client) */
    const ids = String(o.metadata.articles || "").split(",").map((x) => x.replace(/x\d+$/, "")).filter(Boolean);
    const cad = ids.filter((id) => PRIX[id] && PRIX[id].cadeau);
    if (cad.length) { const uc = await R.lire(cleP); if (uc && !uc.cadeau) { uc.cadeau = { commande: c.numero, produit: cad[0], date: new Date().toISOString() }; await R.ecrire(cleP, uc); } }
    /* Première commande d'un filleul : 15 € pour son parrain (pas pour une commande qui ne contient que le produit à 0,50 €) */
    if (!(ids.length && ids.every((id) => PRIX[id] && PRIX[id].cadeau))) await recompenseParrain(env, R, c, envoie).catch((e) => console.log("Parrainage :", e.message));
  }
  if (c.email) await envoie(env, "foyo-client-" + o.id, c.email, mailCommande(c, "confirmee"));
  await envoie(env, "foyo-boutique-" + o.id, env.MAIL_ADMIN || BOUTIQUE, mailBoutique(c));
  return new Response("envoyé");
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
    if (url.pathname.startsWith("/admin/")) {
      try { return await admin(req, env, url); } catch (e) { console.log("Admin :", e.message); return json(req, { error: "Erreur : " + e.message }, 500); }
    }
    if (req.method === "GET" && url.pathname === "/suivi") return suiviPublic(req, env, url);
    if (url.pathname === "/desabo" && (req.method === "GET" || req.method === "POST")) {
      try { return await desabo(req, env, url); } catch (e) { console.log("Désabonnement :", e.message); return new Response("Erreur", { status: 500 }); }
    }
    if (req.method === "GET" && url.pathname.startsWith("/avis/photo/")) {
      try { return await servirPhoto(env, url); } catch (e) { console.log("Photo :", e.message); return new Response("Erreur", { status: 500 }); }
    }
    if (url.pathname === "/avis" || url.pathname === "/avis/publics") {
      try { return await avis(req, env, url); } catch (e) { console.log("Avis :", e.message); return json(req, { error: "Petit souci technique de notre côté. Réessayez dans un instant." }, 500); }
    }
    if (url.pathname === "/questionnaire" && (req.method === "GET" || req.method === "POST")) {
      try { return await questionnaire(req, env, url); } catch (e) { console.log("Questionnaire :", e.message); return json(req, { error: "Petit souci technique de notre côté. Réessayez dans un instant." }, 500); }
    }
    if (url.pathname.startsWith("/compte/")) {
      try { return await compte(req, env, url, { R: registre(env), json, envoie }); } catch (e) { console.log("Compte :", e.message); return json(req, { error: "Petit souci technique de notre côté. Réessayez dans un instant." }, 500); }
    }
    if (req.method === "POST" && url.pathname === "/stripe") {
      try { return await webhook(req, env); } catch (e) { console.log("Webhook :", e.message); return new Response("erreur", { status: 500 }); }
    }
    try {
      if (req.method === "POST" && url.pathname === "/session") {
        const body = await req.json().catch(() => ({}));
        const items = Array.isArray(body.items) ? body.items.slice(0, 20) : [];
        const qty = new Map(), colors = [];
        for (const it of items) { if (!it || !PRIX[it.id]) return json(req, { error: "Produit inconnu." }, 400);
          qty.set(it.id, Math.min((qty.get(it.id) || 0) + 1, 5));
          if (it.color) colors.push(`${PRIX[it.id].name} : ${String(it.color).slice(0, 40)}`); }
        if (!qty.size) return json(req, { error: "Panier vide." }, 400);
        const install = [...qty.keys()].some((id) => PRIX[id].install);
        const meubles = [...qty.keys()].every((id) => PRIX[id].meuble), kit = [...qty.keys()].some((id) => PRIX[id].meuble && PRIX[id].kit !== false);
        const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date || "") ? body.date : "";
        const dateFr = date ? date.split("-").reverse().join("/") : "";
        const R = registre(env), cpt = R ? await sessionCompte(req, R).catch(() => null) : null;
        const sousTotal = [...qty].reduce((t, [id, q]) => t + (PRIX[id].amount || 0) * q, 0);
        /* Offre de bienvenue : un seul produit à 0,50 € (PRIX[id].cadeau), compte vérifié obligatoire, toute première commande */
        const cadeaux = [...qty.keys()].filter((id) => PRIX[id].cadeau);
        if (cadeaux.some((id) => PRIX[id].fini)) return json(req, { error: "L’offre de bienvenue à 0,50 € est terminée. Retirez ce produit du panier pour continuer." }, 410);
        if (cadeaux.length) {
          if (cadeaux.length > 1 || qty.get(cadeaux[0]) > 1) return json(req, { error: "Un seul produit à 0,50 € par client. Gardez-en un seul dans votre panier." }, 400);
          if (!cpt) return json(req, { error: "Le produit à 0,50 € est réservé aux nouveaux clients avec un compte Foyo. Connectez-vous ou créez votre compte, ou retirez-le du panier." }, 403);
          if (cpt.u.cadeau || (await R.commandesDe(cpt.u.email)).some((c) => c.session !== "demo"))
            return json(req, { error: "Le produit à 0,50 € est réservé à la toute première commande, et vous avez déjà commandé chez Foyo. Retirez-le du panier pour continuer." }, 403);
        }
        /* Les 15 € (bienvenue ou parrainage) ne portent pas sur le produit à 0,50 € : le seuil de 150 € se calcule sans lui */
        const horsCadeau = [...qty].reduce((t, [id, q]) => t + (PRIX[id].cadeau ? 0 : (PRIX[id].amount || 0) * q), 0);
        const offre = cpt && cpt.u.offre && !cpt.u.offre.utilisee && horsCadeau >= OFFRE.seuil;
        /* Sinon, 15 € gagnés en parrainant un ami (un seul crédit par commande : Stripe n'applique qu'une remise) */
        const credit = !offre && cpt && creditsDispo(cpt.u).length > 0 && horsCadeau >= PARRAIN.seuil;
        const meta = { site: "chezfoyo.fr", ...(cpt ? { compte: cpt.u.email } : {}), ...(offre ? { offre: "bienvenue" } : credit ? { offre: "parrainage" } : {}), articles: [...qty].map(([id, q]) => q > 1 ? `${id}x${q}` : id).join(",").slice(0, 500), coloris: colors.join(" | ").slice(0, 500), date_souhaitee: date };
        const consoles = [...qty.keys()].filter((id) => CONSOLES.has(id)).length;
        const params = {
          ui_mode: "embedded_page", mode: "payment", locale: "fr", adaptive_pricing: { enabled: false },
          return_url: `${SITE}/merci/?commande={CHECKOUT_SESSION_ID}`,
          line_items: [...qty].map(([id, q]) => ({ price: PRIX[id].price, quantity: q })),
          shipping_address_collection: { allowed_countries: ["FR"] },
          phone_number_collection: { enabled: true },
          billing_address_collection: "auto",
          custom_fields: [],
          invoice_creation: { enabled: true, invoice_data: { description: "Commande Foyo", footer: "Foyo · chezfoyo.fr · contact@chezfoyo.fr", metadata: { site: "chezfoyo.fr" } } },
          custom_text: { submit: { message: (cadeaux.length && qty.size === 1 ? `Offre de bienvenue : livraison offerte à domicile en ${CADEAU_DELAI} en France métropolitaine, avec suivi par e-mail. Droit de rétractation de 14 jours.`
            : (meubles ? `Livraison offerte à domicile en 3 à 7 jours ouvrés en France métropolitaine, avec suivi par e-mail.${kit ? " Meuble livré en kit avec notice." : ""} Droit de rétractation de 14 jours.` : `Livraison offerte à domicile en ${consoles === qty.size - cadeaux.length ? "2 semaines" : "3 à 7 jours ouvrés"} en France métropolitaine, avec suivi par e-mail.${consoles && consoles < qty.size - cadeaux.length ? " PS5 et Xbox : 2 semaines." : ""} Droit de rétractation de 14 jours.`)
              + (cadeaux.length ? ` Le produit à 0,50 € est expédié à part, en ${CADEAU_DELAI}.` : "")) } },
          payment_intent_data: { description: "Commande Foyo", metadata: meta },
          metadata: meta,
          ...(cpt ? { customer_email: cpt.u.email } : {}),
          ...(offre ? { discounts: [{ coupon: OFFRE.coupon }] } : credit ? { discounts: [{ coupon: PARRAIN.coupon }] } : {}),
        };
        /* Habillage Foyo de la page de paiement (couleurs, logo, coins arrondis du site).
           Par sécurité : si Stripe refuse un réglage, on réessaie plus simple, puis sans habillage. */
        const LOOKS = [
          { display_name: "Foyo", background_color: "#FFFFFF", button_color: "#183BCC", border_style: "rounded", font_family: "inter",
            logo: { type: "url", url: SITE + "/img/logo-foyo.png" }, icon: { type: "url", url: SITE + "/icons/favicon-512.png" } },
          { display_name: "Foyo", background_color: "#FFFFFF", button_color: "#183BCC", border_style: "rounded" },
          null,
        ];
        /* Moyens de paiement Foyo : carte (avec Apple Pay et Google Pay), Klarna et Scalapay. Pas de Link, Amazon Pay
           ni moyens étrangers (Bancontact, EPS…), qui encombrent le paiement. Repli sur les réglages Stripe si refusé. */
        let s, last;
        /* Sous 5 € (produit de bienvenue seul) : carte uniquement, Klarna et Scalapay refusent ces montants */
        for (const pm of sousTotal < 500 ? [["card"], null] : [["card", "klarna", "scalapay"], ["card", "klarna"], null]) {
          for (const look of LOOKS) {
            const p = { ...params };
            if (pm) p.payment_method_types = pm;
            if (look) p.branding_settings = look;
            try { s = await stripe(env, "POST", "checkout/sessions", p); break; }
            catch (e) { last = e; console.log("Réglage refusé :", e.message); }
          }
          if (s) break;
        }
        if (!s) throw last;
        return json(req, { clientSecret: s.client_secret });
      }
      if (req.method === "GET" && url.pathname === "/statut") {
        const id = url.searchParams.get("id") || "";
        if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(id)) return json(req, { error: "Commande inconnue." }, 400);
        const s = await stripe(env, "GET", "checkout/sessions/" + id);
        if (!s.metadata || s.metadata.site !== "chezfoyo.fr") return json(req, { error: "Commande inconnue." }, 404);
        return json(req, { status: s.status, paid: s.payment_status, email: s.customer_details && s.customer_details.email });
      }
      return json(req, { error: "Introuvable." }, 404);
    } catch (e) { console.log("Stripe :", e.message); return json(req, { error: "Le paiement est momentanément indisponible. Réessayez dans un instant." }, 502); }
  },
};
