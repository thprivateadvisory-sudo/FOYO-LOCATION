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
            GET  /admin/commandes, GET /admin/commande?c=…, POST /admin/etape {numero, etape, transporteur, suivi, lien}
                 (en-tête Authorization: Bearer ADMIN_TOKEN, page /gestion/)  ->  met à jour l'étape et prévient le client
   Commandes stockées dans un Durable Object « Registre » (binding REGISTRE, une seule instance, toujours à jour).
   E-mails (paiement/email.js) envoyés avec Resend : secrets RESEND_API_KEY et STRIPE_WEBHOOK_SECRET.
   Expéditeur commande@chezfoyo.fr (domaine chezfoyo.fr vérifié dans Resend), réponses vers contact@chezfoyo.fr. */
import { DurableObject } from "cloudflare:workers";
import { mailCommande, mailBoutique, fenetreLivraison, ETAPES } from "./email.js";

/* Registre des commandes : stockage cohérent (une écriture est lue tout de suite) */
export class Registre extends DurableObject {
  async lit(numero) { return (await this.ctx.storage.get("cmd:" + numero)) || null; }
  async ecrit(c) { await this.ctx.storage.put("cmd:" + c.numero, c); }
  async efface(numero) { await this.ctx.storage.delete("cmd:" + numero); }
  async liste() { const m = await this.ctx.storage.list({ prefix: "cmd:" });
    return [...m.values()].map((c) => ({ numero: c.numero, cree: c.cree, etape: c.etape, nom: c.nom, total: c.total, n: c.articles.length })); }
}
const registre = (env) => env.REGISTRE ? env.REGISTRE.get(env.REGISTRE.idFromName("commandes")) : null;
const SITE = "https://chezfoyo.fr";
const ORIGINS = [SITE, "https://www.chezfoyo.fr", "http://localhost:8765"];
/*PRIX*/const PRIX = {"iph16":{"price":"price_1Uj5FRRmrarRZT7eeCOxjL21","name":"Apple iPhone 16 128 Go","install":false,"img":"img/iph16.jpg"},"iph16p":{"price":"price_1Uj5FSRmrarRZT7egLfHLsOH","name":"Apple iPhone 16 Pro 256 Go","install":false,"img":"img/iph16p.jpg"},"s25":{"price":"price_1Uj5FTRmrarRZT7eN6uneuL7","name":"Samsung Galaxy S25 256 Go","install":false,"img":"img/s25.jpg"},"a56":{"price":"price_1Uj5FTRmrarRZT7eoG1fB4tq","name":"Samsung Galaxy A56 128 Go","install":false,"img":"img/a56.jpg"},"pix9a":{"price":"price_1Uj5FURmrarRZT7eOY0qqt2Q","name":"Google Pixel 9a 128 Go","install":false,"img":"img/pix9a.jpg"},"rn14":{"price":"price_1Uj5FVRmrarRZT7eRwxswVei","name":"Xiaomi Redmi Note 14 Pro","install":false,"img":"img/rn14.jpg"},"tv43":{"price":"price_1Uj5FVRmrarRZT7e6442hkpe","name":"Samsung TV Crystal UHD 43 pouces","install":true,"img":"img/tv43.jpg"},"tv50":{"price":"price_1Uj5FWRmrarRZT7eMhKdxoYZ","name":"Hisense TV QLED 50 pouces","install":true,"img":"img/tv50.jpg"},"tv55q":{"price":"price_1Uj5FXRmrarRZT7eXnJn0csj","name":"TCL TV QLED 55 pouces 144 Hz","install":true,"img":"img/tv55q.jpg"},"tv55o":{"price":"price_1Uj5FXRmrarRZT7eFrJPoWuX","name":"LG TV OLED 55 pouces série C","install":true,"img":"img/tv55o.jpg"},"tv65":{"price":"price_1Uj5FYRmrarRZT7eJffAE51z","name":"Sony TV Bravia 65 pouces Mini LED","install":true,"img":"img/tv65.jpg"},"ps5":{"price":"price_1Uj5FZRmrarRZT7ehNVvjJ94","name":"Sony PS5 Slim","install":false,"img":"img/ps5.jpg"},"ps5p":{"price":"price_1Uj5FZRmrarRZT7ecpRpdfti","name":"Sony PS5 Pro","install":false,"img":"img/ps5p.jpg"},"xsx":{"price":"price_1Uj5FaRmrarRZT7eRDoKwxHs","name":"Microsoft Xbox Series X","install":false,"img":"img/xsx.jpg"},"sw2":{"price":"price_1Uj5FbRmrarRZT7eOaZVIQC8","name":"Nintendo Switch 2","install":false,"img":"img/sw2.jpg"},"fr1":{"price":"price_1Uj5FbRmrarRZT7eLbAnv8UQ","name":"Beko Réfrigérateur combiné 300 L","install":true,"img":"img/fr1.jpg"},"fr2":{"price":"price_1Uj5FcRmrarRZT7ey6mmmHZT","name":"Samsung Réfrigérateur combiné 390 L","install":true,"img":"img/fr2.jpg"},"fr3":{"price":"price_1Uj5FdRmrarRZT7eepiIriFp","name":"LG Réfrigérateur américain 635 L","install":true,"img":"img/fr3.jpg"},"ll1":{"price":"price_1Uj5FdRmrarRZT7etJJibvm5","name":"Whirlpool Lave-linge 8 kg","install":true,"img":"img/ll1.jpg"},"ll2":{"price":"price_1Uj5FeRmrarRZT7eg5aNMyWN","name":"Bosch Lave-linge 9 kg Série 6","install":true,"img":"img/ll2.jpg"},"ll3":{"price":"price_1Uj5FfRmrarRZT7eq3FzRVRp","name":"Samsung Lave-linge séchant 10/6 kg","install":true,"img":"img/ll3.jpg"},"lv1":{"price":"price_1Uj5FfRmrarRZT7ev8rClOB1","name":"Beko Lave-vaisselle 13 couverts","install":true,"img":"img/lv1.jpg"},"lv2":{"price":"price_1Uj5FgRmrarRZT7e1QXzAxcP","name":"Bosch Lave-vaisselle 14 couverts","install":true,"img":"img/lv2.jpg"},"pl1":{"price":"price_1Uj5FhRmrarRZT7e7yuya8dg","name":"Sauter Plaque induction 3 foyers","install":true,"img":"img/pl1.jpg"},"pl2":{"price":"price_1Uj5FhRmrarRZT7ehSzKzhX6","name":"Bosch Plaque induction 4 foyers modulable","install":true,"img":"img/pl2.jpg"},"fo1":{"price":"price_1Uj5FiRmrarRZT7eHzo9qffQ","name":"Whirlpool Four multifonction 71 L","install":true,"img":"img/fo1.jpg"},"fo2":{"price":"price_1Uj5FjRmrarRZT7exIFLVuWG","name":"Bosch Four vapeur Série 8","install":true,"img":"img/fo2.jpg"},"mo1":{"price":"price_1Uj5FjRmrarRZT7eH1HBSSdp","name":"Samsung Micro-ondes grill 23 L","install":true,"img":"img/mo1.jpg"},"mo2":{"price":"price_1Uj5FkRmrarRZT7ePW5uPHPa","name":"Panasonic Micro-ondes combiné 27 L","install":true,"img":"img/mo2.jpg"},"se1":{"price":"price_1Uj5FlRmrarRZT7ekLA9d443","name":"Beko Sèche-linge pompe à chaleur 8 kg","install":true,"img":"img/se1.jpg"},"as1":{"price":"price_1Uj5FlRmrarRZT7eUUuWolaw","name":"Rowenta Aspirateur balai X-Force","install":false,"img":"img/as1.jpg"},"as2":{"price":"price_1Uj5FmRmrarRZT7ebS182wsA","name":"Dyson Aspirateur balai V15 Detect","install":false,"img":"img/as2.jpg"},"pc1":{"price":"price_1Uj5FnRmrarRZT7ersDyBXnr","name":"Lenovo PC portable IdeaPad 15 pouces","install":false,"img":"img/pc1.jpg"},"pc2":{"price":"price_1Uj5FnRmrarRZT7eDmmsHBue","name":"Apple MacBook Air 13 pouces","install":false,"img":"img/pc2.jpg"},"tv-nara":{"price":"price_1Uj5uGRmrarRZT7eVQCYbcse","name":"Meuble TV Nara 160 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-nara.jpg"},"tv-bali":{"price":"price_1Uj5uHRmrarRZT7e9fvtNG1P","name":"Meuble TV Bali 135 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-bali.jpg"},"tv-sauge":{"price":"price_1Uj5uJRmrarRZT7ebjRKUkJS","name":"Meuble TV Sauge 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-sauge.jpg"},"canape-lin-pouf":{"price":"price_1Uj5uLRmrarRZT7eqhgpRTur","name":"Canapé Lin 3 places + pouf coffre","install":false,"meuble":true,"img":"img/meubles/mail/canape-lin-pouf.jpg"},"canape-angle-come":{"price":"price_1Uj5uORmrarRZT7eB9CziZ5r","name":"Canapé d’angle Côme 4 places","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-come.jpg"},"canape-angle-oslo":{"price":"price_1Uj5uPRmrarRZT7emDrzrvBm","name":"Canapé d’angle convertible Oslo","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-oslo.jpg"},"canape-angle-lisbonne":{"price":"price_1Uj5uRRmrarRZT7ec0nMb7mg","name":"Canapé d’angle convertible Lisbonne","install":false,"meuble":true,"img":"img/meubles/mail/canape-angle-lisbonne.jpg"},"fauteuil-hygge":{"price":"price_1Uj5uSRmrarRZT7e39Y6f37m","name":"Fauteuil à bascule Hygge","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-hygge.jpg"},"fauteuil-relax-zen":{"price":"price_1Uj5uURmrarRZT7eZRW1ThbM","name":"Fauteuil relax Zen + pouf","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-relax-zen.jpg"},"fauteuil-bouclette":{"price":"price_1Uj5uVRmrarRZT7eS1QtBncO","name":"Fauteuil Bouclette","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-bouclette.jpg"},"lit-neon":{"price":"price_1Uj5uXRmrarRZT7e5S8T2G53","name":"Lit Néon 140 × 190 avec tiroirs et LED","install":false,"meuble":true,"img":"img/meubles/mail/lit-neon.jpg"},"lit-douceur":{"price":"price_1Uj5uZRmrarRZT7e4HlBE9mk","name":"Lit coffre Douceur 140 × 190","install":false,"meuble":true,"img":"img/meubles/mail/lit-douceur.jpg"},"lit-galaxie":{"price":"price_1Uj5uaRmrarRZT7ecKXmeI83","name":"Lit coffre Galaxie 140 × 190 LED","install":false,"meuble":true,"img":"img/meubles/mail/lit-galaxie.jpg"},"table-basse-loft":{"price":"price_1Uj5ucRmrarRZT7exd8LtW6d","name":"Table basse ronde Loft Ø 80","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-loft.jpg"},"table-basse-studio":{"price":"price_1Uj5udRmrarRZT7e3c0YNVyD","name":"Table basse relevable Studio","install":false,"meuble":true,"img":"img/meubles/mail/table-basse-studio.jpg"},"tables-gigognes-marbella":{"price":"price_1Uj5ufRmrarRZT7etfexZj4z","name":"Tables gigognes Marbella","install":false,"meuble":true,"img":"img/meubles/mail/tables-gigognes-marbella.jpg"},"ensemble-nordique":{"price":"price_1Uj5ugRmrarRZT7e5MUexElZ","name":"Ensemble Nordique table + 4 chaises","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-nordique.jpg"},"ensemble-bar-duo":{"price":"price_1Uj5uiRmrarRZT7eUgm93sED","name":"Ensemble de bar Duo","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-bar-duo.jpg"},"ensemble-bar-factory":{"price":"price_1Uj5ujRmrarRZT7ee5dwRoZt","name":"Ensemble de bar Factory","install":false,"meuble":true,"img":"img/meubles/mail/ensemble-bar-factory.jpg"},"chaussures-lignes":{"price":"price_1Uj5ulRmrarRZT7eEDxf7f5s","name":"Meuble à chaussures Lignes 18 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-lignes.jpg"},"chaussures-boheme":{"price":"price_1Uj5unRmrarRZT7e30RltulS","name":"Meuble à chaussures Bohème 14 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-boheme.jpg"},"chaussures-grand-large":{"price":"price_1Uj5uoRmrarRZT7eg9fgZJg4","name":"Meuble à chaussures Grand Large 20 paires","install":false,"meuble":true,"img":"img/meubles/mail/chaussures-grand-large.jpg"},"bureau-assis-debout":{"price":"price_1Uj5uqRmrarRZT7ecxsk2eba","name":"Bureau assis-debout électrique","install":false,"meuble":true,"img":"img/meubles/mail/bureau-assis-debout.jpg"},"bureau-arc":{"price":"price_1Uj5urRmrarRZT7e3KSpRGgZ","name":"Bureau Arc 80 × 50","install":false,"meuble":true,"img":"img/meubles/mail/bureau-arc.jpg"},"bureau-biblio":{"price":"price_1Uj5utRmrarRZT7eAAlU3aLV","name":"Bureau Biblio avec étagères","install":false,"meuble":true,"img":"img/meubles/mail/bureau-biblio.jpg"},"penderie-atelier":{"price":"price_1Uj5uvRmrarRZT7emBshmU1V","name":"Penderie mobile Atelier","install":false,"meuble":true,"img":"img/meubles/mail/penderie-atelier.jpg"},"armoire-miroir":{"price":"price_1Uj5uwRmrarRZT7eqxeibejk","name":"Armoire Miroir 2 portes","install":false,"meuble":true,"img":"img/meubles/mail/armoire-miroir.jpg"},"armoire-riviera":{"price":"price_1Uj5uyRmrarRZT7e86wwtFsl","name":"Armoire Riviera","install":false,"meuble":true,"img":"img/meubles/mail/armoire-riviera.jpg"},"commode-duo":{"price":"price_1Uj5uzRmrarRZT7e5ew3NrZN","name":"Commode Duo 4 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-duo.jpg"},"commode-bali":{"price":"price_1Uj5v0RmrarRZT7ea8deAiYh","name":"Commode Bali 4 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-bali.jpg"},"commode-plume":{"price":"price_1Ul6OoRmrarRZT7egPq5gi0c","name":"Commode Plume 5 tiroirs","install":false,"meuble":true,"img":"img/meubles/mail/commode-plume.jpg"},"buffet-ondes":{"price":"price_1Uj5v1RmrarRZT7efmRhsLtw","name":"Buffet Ondes 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-ondes.jpg"},"buffet-scandi":{"price":"price_1Uj5v2RmrarRZT7eXy1NtdRz","name":"Buffet Scandi 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-scandi.jpg"},"buffet-havane":{"price":"price_1Uj5v3RmrarRZT7e8qUnfsg6","name":"Buffet Havane 141 cm","install":false,"meuble":true,"img":"img/meubles/mail/buffet-havane.jpg"},"tv-altitude":{"price":"price_1Ul73vRmrarRZT7etbHet3AD","name":"Meuble TV mural Altitude 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-altitude.jpg"},"tv-perche":{"price":"price_1Ul73wRmrarRZT7egG4RBWqO","name":"Meuble TV Perche avec support écran","install":false,"meuble":true,"img":"img/meubles/mail/tv-perche.jpg"},"tv-flotte":{"price":"price_1Ul73xRmrarRZT7eFifQdM3k","name":"Meuble TV suspendu Flotte 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-flotte.jpg"},"tv-cannelle":{"price":"price_1Ul73zRmrarRZT7e8FqbEn1Z","name":"Console TV murale Cannelle 140 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-cannelle.jpg"},"biblio-minuit":{"price":"price_1Ul740RmrarRZT7eAZtOJekq","name":"Bibliothèque Minuit 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/biblio-minuit.jpg"},"biblio-tilleul":{"price":"price_1Ul741RmrarRZT7eAzHZYv8a","name":"Bibliothèque Tilleul 161 cm","install":false,"meuble":true,"img":"img/meubles/mail/biblio-tilleul.jpg"},"chevets-menthe":{"price":"price_1Ul742RmrarRZT7enx2D7hAp","name":"Lot de 2 chevets Menthe","install":false,"meuble":true,"img":"img/meubles/mail/chevets-menthe.jpg"},"banc-rotin":{"price":"price_1Ul743RmrarRZT7e6GX3hFKo","name":"Banc à chaussures Rotin","install":false,"meuble":true,"img":"img/meubles/mail/banc-rotin.jpg"},"miroir-clarte":{"price":"price_1Ul744RmrarRZT7eAfdJqZHM","name":"Miroir sur pied Clarté 155 cm","install":false,"meuble":true,"img":"img/meubles/mail/miroir-clarte.jpg"},"colonne-ecume":{"price":"price_1Ul745RmrarRZT7eY0jR2z8z","name":"Colonne de salle de bain Écume 164 cm","install":false,"meuble":true,"img":"img/meubles/mail/colonne-ecume.jpg"},"pied-atelier":{"price":"price_1Ul7BSRmrarRZT7e4ksXOfqu","name":"Pied TV trépied Atelier","install":false,"meuble":true,"img":"img/meubles/mail/pied-atelier.jpg"},"pied-pilier":{"price":"price_1Ul7BTRmrarRZT7e10lJXvfk","name":"Pied TV Pilier avec étagère","install":false,"meuble":true,"img":"img/meubles/mail/pied-pilier.jpg"},"pied-nomade":{"price":"price_1Ul7BURmrarRZT7en12KOUBu","name":"Pied TV à roulettes Nomade","install":false,"meuble":true,"img":"img/meubles/mail/pied-nomade.jpg"},"tv-horizon":{"price":"price_1Ul7BVRmrarRZT7eBv81el1D","name":"Meuble TV mural Horizon 220 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-horizon.jpg"},"tv-brise":{"price":"price_1Ul7BWRmrarRZT7eCantbMvE","name":"Meuble TV suspendu Brise 120 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-brise.jpg"},"tv-lumiere":{"price":"price_1Ul7BXRmrarRZT7eujkf1ffZ","name":"Meuble TV LED Lumière 180 cm","install":false,"meuble":true,"img":"img/meubles/mail/tv-lumiere.jpg"},"coiffeuse-eclat":{"price":"price_1Ul7BYRmrarRZT7ekD8x4ZlV","name":"Coiffeuse Éclat avec miroir LED et tabouret","install":false,"meuble":true,"img":"img/meubles/mail/coiffeuse-eclat.jpg"},"pouf-nuage":{"price":"price_1Ul7BaRmrarRZT7esFiEpHJn","name":"Pouf coffre Nuage bouclette","install":false,"meuble":true,"img":"img/meubles/mail/pouf-nuage.jpg"},"banc-ourson":{"price":"price_1Ul7BbRmrarRZT7eDKii6CYF","name":"Banc coffre Ourson bout de lit","install":false,"meuble":true,"img":"img/meubles/mail/banc-ourson.jpg"},"lampadaire-arc":{"price":"price_1Ul7BcRmrarRZT7eDoDDQBJ7","name":"Lampadaire arc Halo 170 cm","install":false,"meuble":true,"img":"img/meubles/mail/lampadaire-arc.jpg"},"tete-velours":{"price":"price_1Ul7BdRmrarRZT7e3OKouJnP","name":"Tête de lit Velours 147 cm","install":false,"meuble":true,"img":"img/meubles/mail/tete-velours.jpg"},"vitrine-lumen":{"price":"price_1Ul7BeRmrarRZT7eK9VUvPnf","name":"Vitrine LED Lumen 164 cm","install":false,"meuble":true,"img":"img/meubles/mail/vitrine-lumen.jpg"},"tabourets-cosy":{"price":"price_1Ul7BgRmrarRZT7eQYcBYELg","name":"Lot de 2 tabourets de bar Cosy","install":false,"meuble":true,"img":"img/meubles/mail/tabourets-cosy.jpg"},"chaise-ergo":{"price":"price_1Ul7BhRmrarRZT7eSqOfeNlm","name":"Chaise de bureau ergonomique Dorsa","install":false,"meuble":true,"img":"img/meubles/mail/chaise-ergo.jpg"},"lampadaire-etagere":{"price":"price_1Ul7J2RmrarRZT7eZLS3FnnE","name":"Lampadaire étagère Lanterne 156 cm","install":false,"meuble":true,"img":"img/meubles/mail/lampadaire-etagere.jpg"},"fauteuil-neige":{"price":"price_1Ul7J3RmrarRZT7eYtRaAhFX","name":"Fauteuil bouclette Neige","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-neige.jpg"},"fauteuil-cocon":{"price":"price_1Ul7J4RmrarRZT7eMSXwWBmK","name":"Fauteuil bouclette capitonné Cocon","install":false,"meuble":true,"img":"img/meubles/mail/fauteuil-cocon.jpg"},"chaises-nordik":{"price":"price_1Ul7J5RmrarRZT7e3qFuSAuq","name":"Lot de 4 chaises Nordik","install":false,"meuble":true,"img":"img/meubles/mail/chaises-nordik.jpg"},"biblio-maison":{"price":"price_1Ul7J6RmrarRZT7eZPOOP9Xr","name":"Bibliothèque enfant Maisonnette","install":false,"meuble":true,"img":"img/meubles/mail/biblio-maison.jpg"},"rangement-jouets":{"price":"price_1Ul7J8RmrarRZT7evA63J4Fj","name":"Meuble à jouets 9 bacs Tidy","install":false,"meuble":true,"img":"img/meubles/mail/rangement-jouets.jpg"},"banc-malin":{"price":"price_1Ul7J9RmrarRZT7eUnqQywN0","name":"Coffre à jouets 3 en 1 Malin","install":false,"meuble":true,"img":"img/meubles/mail/banc-malin.jpg"},"bureau-junior":{"price":"price_1Ul7JARmrarRZT7eQmxnMt1P","name":"Bureau et chaise enfant Junior","install":false,"meuble":true,"img":"img/meubles/mail/bureau-junior.jpg"},"dressing-junior":{"price":"price_1Ul7JBRmrarRZT7ePqtVgb6G","name":"Dressing enfant ouvert Nuage","install":false,"meuble":true,"img":"img/meubles/mail/dressing-junior.jpg"},"coffre-jardin":{"price":"price_1Ul7JCRmrarRZT7eIOcOMOVv","name":"Coffre de jardin bois 155 L","install":false,"meuble":true,"img":"img/meubles/mail/coffre-jardin.jpg"},"papasan-soleil":{"price":"price_1Ul7JDRmrarRZT7etho0ng99","name":"Fauteuil papasan pivotant Soleil","install":false,"meuble":true,"img":"img/meubles/mail/papasan-soleil.jpg"},"bascule-dune":{"price":"price_1Ul7JERmrarRZT7eFqPczKpl","name":"Fauteuil à bascule Dune","install":false,"meuble":true,"img":"img/meubles/mail/bascule-dune.jpg"},"tapis-ardoise":{"price":"price_1Ul7chRmrarRZT7eMdqWLvaO","name":"Grand tapis vintage Ardoise 240 × 300 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-ardoise.jpg"},"tapis-cordoue":{"price":"price_1Ul7cjRmrarRZT7eNEsPzp8d","name":"Très grand tapis vintage Cordoue 270 × 370 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-cordoue.jpg"},"tapis-navarra":{"price":"price_1Ul7ckRmrarRZT7ei366eDDo","name":"Tapis shaggy Navarra crème 240 × 340 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-navarra.jpg"},"tapis-mouton":{"price":"price_1Ul7clRmrarRZT7eTWsQJT8s","name":"Tapis fausse fourrure Mouton 160 × 230 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-mouton.jpg"},"tapis-atlas":{"price":"price_1Ul7cmRmrarRZT7eMxnrC221","name":"Tapis bohème Atlas 160 × 230 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-atlas.jpg"},"tapis-sable":{"price":"price_1Ul7cnRmrarRZT7ejlILjJi4","name":"Tapis aspect jute Sable 140 × 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-sable.jpg"},"tapis-lune":{"price":"price_1Ul7coRmrarRZT7ekQmMwq13","name":"Tapis rond Lune Ø 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-lune.jpg"},"tapis-jute":{"price":"price_1Ul7cpRmrarRZT7e2t3dwWRy","name":"Tapis en jute naturel 120 × 170 cm","install":false,"meuble":true,"img":"img/meubles/mail/tapis-jute.jpg"},"matelas-160":{"price":"price_1Ul7cqRmrarRZT7eWpCMPjaM","name":"Matelas mémoire de forme 160 × 200 cm","install":false,"meuble":true,"img":"img/meubles/mail/matelas-160.jpg"},"matelas-140":{"price":"price_1Ul7crRmrarRZT7exIFnvBp7","name":"Matelas mémoire de forme 140 × 190 cm","install":false,"meuble":true,"img":"img/meubles/mail/matelas-140.jpg"},"lit-lin":{"price":"price_1Ul7csRmrarRZT7eY8sF5Xgs","name":"Lit Lin 140 × 190 cm avec sommier","install":false,"meuble":true,"img":"img/meubles/mail/lit-lin.jpg"},"couette-hiver":{"price":"price_1Ul7cuRmrarRZT7egRPKE6JA","name":"Couette d’hiver 220 × 260 cm, 450 g/m²","install":false,"meuble":true,"img":"img/meubles/mail/couette-hiver.jpg"},"pack-salon-cosy":{"price":"price_1Uj6J0RmrarRZT7egfKF4sLn","name":"Pack Salon Cosy","install":false,"meuble":true,"img":"img/meubles/mail/pack-salon-cosy.jpg"},"pack-salon-grand-format":{"price":"price_1Uj6J1RmrarRZT7em1vhLs5r","name":"Pack Salon Grand Format","install":false,"meuble":true,"img":"img/meubles/mail/pack-salon-grand-format.jpg"},"pack-chambre-douceur":{"price":"price_1Uj6J2RmrarRZT7eGO1S6Rcx","name":"Pack Chambre Douceur","install":false,"meuble":true,"img":"img/meubles/mail/pack-chambre-douceur.jpg"},"pack-chambre-malin":{"price":"price_1Uj6J3RmrarRZT7eLQAaOBiY","name":"Pack Chambre Malin","install":false,"meuble":true,"img":"img/meubles/mail/pack-chambre-malin.jpg"},"pack-studio":{"price":"price_1Uj6J4RmrarRZT7ebcqR6fLA","name":"Pack Studio Tout-en-un","install":false,"meuble":true,"img":"img/meubles/mail/pack-studio.jpg"},"pack-repas-scandi":{"price":"price_1Uj6J5RmrarRZT7ey4WeQLGK","name":"Pack Repas Scandi","install":false,"meuble":true,"img":"img/meubles/mail/pack-repas-scandi.jpg"}};/*/PRIX*/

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
    return { nom: p.name || l.description, qte: l.quantity || 1, prix: Math.round((l.amount_total || 0) / (l.quantity || 1)), img: p.img ? SITE + "/" + p.img : "", coloris: coloris[p.name] || "", meuble: !!p.meuble }; });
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
    articles, total: s.amount_total || 0, paiement: type === "klarna" ? "klarna" : type === "card" ? "carte" : "",
    facture: inv && (inv.hosted_invoice_url || inv.invoice_pdf) || "", meubles, livraison: meubles ? fenetreLivraison(quand) : null, dateSouhaitee: ds, site: s.metadata.site, paye: s.payment_status };
}
async function envoie(env, cle, to, m) {
  const r = await fetch("https://api.resend.com/emails", { method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": cle },
    body: JSON.stringify({ from: env.MAIL_FROM || EXPEDITEUR, to: [to], reply_to: REPONSE, subject: m.subject, html: m.html, text: m.text }) });
  if (!r.ok) throw new Error("Resend " + r.status + " " + (await r.text()).slice(0, 200));
}
/* ---------- Commandes : stockage, suivi client, gestion ---------- */
const jeton = () => hex(crypto.getRandomValues(new Uint8Array(12)));
const lienSuivi = (c) => `${SITE}/suivi/?c=${encodeURIComponent(c.numero)}&t=${c.token}`;
const egal = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && [...a].reduce((d, x, i) => d | (x.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;
const range = (env, c) => registre(env).ecrit(c);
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
    c.etape = b.etape; c.historique = [...(c.historique || []), { etape: b.etape, date: new Date().toISOString() }];
    await range(env, c);
    c.suiviUrl = lienSuivi(c);
    let envoye = false;
    if (c.email && b.envoyer !== false && env.RESEND_API_KEY) { await envoie(env, `foyo-${b.etape}-${c.numero}-${c.historique.length}`, c.email, mailCommande(c, b.etape)); envoye = true; }
    return json(req, { ok: true, etape: c.etape, envoye, commande: c });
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
  if (req.method === "DELETE" && url.pathname === "/admin/commande") {
    await R.efface(url.searchParams.get("c") || ""); return json(req, { ok: true });
  }
  return json(req, { error: "Introuvable." }, 404);
}
async function suiviPublic(req, env, url) {
  const R = registre(env), c = R && await R.lit(url.searchParams.get("c") || "");
  if (!c || !egal(url.searchParams.get("t") || "", c.token)) return json(req, { error: "Commande introuvable. Vérifiez le lien reçu par e-mail." }, 404);
  return json(req, { numero: c.numero, date: c.date, prenom: c.prenom, etape: c.etape, historique: c.historique, meubles: c.meubles, livraison: c.livraison,
    suivi: c.suivi || null, total: c.total, articles: c.articles.map((a) => ({ nom: a.nom, qte: a.qte, img: a.img, coloris: a.coloris })), ville: c.adresse[c.adresse.length - 1] || "" });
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
        const meubles = [...qty.keys()].every((id) => PRIX[id].meuble);
        const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date || "") ? body.date : "";
        const dateFr = date ? date.split("-").reverse().join("/") : "";
        const meta = { site: "chezfoyo.fr", articles: [...qty].map(([id, q]) => q > 1 ? `${id}x${q}` : id).join(",").slice(0, 500), coloris: colors.join(" | ").slice(0, 500), date_souhaitee: date };
        const params = {
          ui_mode: "embedded_page", mode: "payment", locale: "fr", adaptive_pricing: { enabled: false },
          return_url: `${SITE}/merci/?commande={CHECKOUT_SESSION_ID}`,
          line_items: [...qty].map(([id, q]) => ({ price: PRIX[id].price, quantity: q })),
          shipping_address_collection: { allowed_countries: ["FR"] },
          phone_number_collection: { enabled: true },
          billing_address_collection: "auto",
          custom_fields: meubles ? [] : [{ key: "livraison", label: { type: "custom", custom: "Date de livraison souhaitée" }, type: "text", optional: true, text: { maximum_length: 60, default_value: dateFr || undefined } }],
          invoice_creation: { enabled: true, invoice_data: { description: "Commande Foyo", footer: "Foyo · chezfoyo.fr · contact@chezfoyo.fr", metadata: { site: "chezfoyo.fr" } } },
          custom_text: { submit: { message: meubles ? "Livraison offerte à domicile en 3 à 7 jours ouvrés en France métropolitaine, avec suivi par e-mail. Meuble livré en kit avec notice. Droit de rétractation de 14 jours." : `Livraison comprise en France métropolitaine. Nous vous contactons sous 24 heures ouvrées pour fixer la date. Droit de rétractation de 14 jours.` } },
          payment_intent_data: { description: "Commande Foyo", metadata: meta },
          metadata: meta,
        };
        /* Habillage Foyo de la page de paiement (couleurs, logo, coins arrondis du site).
           Par sécurité : si Stripe refuse un réglage, on réessaie plus simple, puis sans habillage. */
        const LOOKS = [
          { display_name: "Foyo", background_color: "#FFFFFF", button_color: "#183BCC", border_style: "rounded", font_family: "inter",
            logo: { type: "url", url: SITE + "/img/logo-foyo.png" }, icon: { type: "url", url: SITE + "/icons/favicon-512.png" } },
          { display_name: "Foyo", background_color: "#FFFFFF", button_color: "#183BCC", border_style: "rounded" },
          null,
        ];
        /* Moyens de paiement Foyo : carte (avec Apple Pay et Google Pay) et Klarna. Pas de Link, Amazon Pay
           ni moyens étrangers (Bancontact, EPS…), qui encombrent le paiement. Repli sur les réglages Stripe si refusé. */
        let s, last;
        for (const pm of [["card", "klarna"], null]) {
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
