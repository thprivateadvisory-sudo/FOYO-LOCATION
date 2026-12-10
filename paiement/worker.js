/* foyo-paiement : service de paiement dédié à Foyo (Cloudflare Worker), séparé de tout le reste.
   Il ouvre une session Stripe Checkout « intégrée » : le client paie sur chezfoyo.fr, sans quitter le site.
   - Secret à définir dans Cloudflare (Settings > Variables and Secrets) : STRIPE_SECRET_KEY
     = clé restreinte Stripe avec « Checkout Sessions : écriture » (rien d'autre).
   - Le catalogue ci-dessous (PRIX) est écrit par seo/stripe.js : seuls ces prix peuvent être vendus,
     le navigateur ne choisit jamais un montant.
   adaptive_pricing désactivé : paiement en euros uniquement.
   Routes : POST /session {items:[{id,color}], date}  ->  {clientSecret}
            GET  /statut?id=cs_...                     ->  {status, email}                         */
const SITE = "https://chezfoyo.fr";
const ORIGINS = [SITE, "https://www.chezfoyo.fr", "http://localhost:8765"];
/*PRIX*/const PRIX = {"iph16":{"price":"price_1Uj5FRRmrarRZT7eeCOxjL21","name":"Apple iPhone 16 128 Go","install":false},"iph16p":{"price":"price_1Uj5FSRmrarRZT7egLfHLsOH","name":"Apple iPhone 16 Pro 256 Go","install":false},"s25":{"price":"price_1Uj5FTRmrarRZT7eN6uneuL7","name":"Samsung Galaxy S25 256 Go","install":false},"a56":{"price":"price_1Uj5FTRmrarRZT7eoG1fB4tq","name":"Samsung Galaxy A56 128 Go","install":false},"pix9a":{"price":"price_1Uj5FURmrarRZT7eOY0qqt2Q","name":"Google Pixel 9a 128 Go","install":false},"rn14":{"price":"price_1Uj5FVRmrarRZT7eRwxswVei","name":"Xiaomi Redmi Note 14 Pro","install":false},"tv43":{"price":"price_1Uj5FVRmrarRZT7e6442hkpe","name":"Samsung TV Crystal UHD 43 pouces","install":true},"tv50":{"price":"price_1Uj5FWRmrarRZT7eMhKdxoYZ","name":"Hisense TV QLED 50 pouces","install":true},"tv55q":{"price":"price_1Uj5FXRmrarRZT7eXnJn0csj","name":"TCL TV QLED 55 pouces 144 Hz","install":true},"tv55o":{"price":"price_1Uj5FXRmrarRZT7eFrJPoWuX","name":"LG TV OLED 55 pouces série C","install":true},"tv65":{"price":"price_1Uj5FYRmrarRZT7eJffAE51z","name":"Sony TV Bravia 65 pouces Mini LED","install":true},"ps5":{"price":"price_1Uj5FZRmrarRZT7ehNVvjJ94","name":"Sony PS5 Slim","install":false},"ps5p":{"price":"price_1Uj5FZRmrarRZT7ecpRpdfti","name":"Sony PS5 Pro","install":false},"xsx":{"price":"price_1Uj5FaRmrarRZT7eRDoKwxHs","name":"Microsoft Xbox Series X","install":false},"sw2":{"price":"price_1Uj5FbRmrarRZT7eOaZVIQC8","name":"Nintendo Switch 2","install":false},"fr1":{"price":"price_1Uj5FbRmrarRZT7eLbAnv8UQ","name":"Beko Réfrigérateur combiné 300 L","install":true},"fr2":{"price":"price_1Uj5FcRmrarRZT7ey6mmmHZT","name":"Samsung Réfrigérateur combiné 390 L","install":true},"fr3":{"price":"price_1Uj5FdRmrarRZT7eepiIriFp","name":"LG Réfrigérateur américain 635 L","install":true},"ll1":{"price":"price_1Uj5FdRmrarRZT7etJJibvm5","name":"Whirlpool Lave-linge 8 kg","install":true},"ll2":{"price":"price_1Uj5FeRmrarRZT7eg5aNMyWN","name":"Bosch Lave-linge 9 kg Série 6","install":true},"ll3":{"price":"price_1Uj5FfRmrarRZT7eq3FzRVRp","name":"Samsung Lave-linge séchant 10/6 kg","install":true},"lv1":{"price":"price_1Uj5FfRmrarRZT7ev8rClOB1","name":"Beko Lave-vaisselle 13 couverts","install":true},"lv2":{"price":"price_1Uj5FgRmrarRZT7e1QXzAxcP","name":"Bosch Lave-vaisselle 14 couverts","install":true},"pl1":{"price":"price_1Uj5FhRmrarRZT7e7yuya8dg","name":"Sauter Plaque induction 3 foyers","install":true},"pl2":{"price":"price_1Uj5FhRmrarRZT7ehSzKzhX6","name":"Bosch Plaque induction 4 foyers modulable","install":true},"fo1":{"price":"price_1Uj5FiRmrarRZT7eHzo9qffQ","name":"Whirlpool Four multifonction 71 L","install":true},"fo2":{"price":"price_1Uj5FjRmrarRZT7exIFLVuWG","name":"Bosch Four vapeur Série 8","install":true},"mo1":{"price":"price_1Uj5FjRmrarRZT7eH1HBSSdp","name":"Samsung Micro-ondes grill 23 L","install":true},"mo2":{"price":"price_1Uj5FkRmrarRZT7ePW5uPHPa","name":"Panasonic Micro-ondes combiné 27 L","install":true},"se1":{"price":"price_1Uj5FlRmrarRZT7ekLA9d443","name":"Beko Sèche-linge pompe à chaleur 8 kg","install":true},"as1":{"price":"price_1Uj5FlRmrarRZT7eUUuWolaw","name":"Rowenta Aspirateur balai X-Force","install":false},"as2":{"price":"price_1Uj5FmRmrarRZT7ebS182wsA","name":"Dyson Aspirateur balai V15 Detect","install":false},"pc1":{"price":"price_1Uj5FnRmrarRZT7ersDyBXnr","name":"Lenovo PC portable IdeaPad 15 pouces","install":false},"pc2":{"price":"price_1Uj5FnRmrarRZT7eDmmsHBue","name":"Apple MacBook Air 13 pouces","install":false},"tv-nara":{"price":"price_1Uj5uGRmrarRZT7eVQCYbcse","name":"Meuble TV Nara 160 cm","install":false,"meuble":true},"tv-bali":{"price":"price_1Uj5uHRmrarRZT7e9fvtNG1P","name":"Meuble TV Bali 135 cm","install":false,"meuble":true},"tv-sauge":{"price":"price_1Uj5uJRmrarRZT7ebjRKUkJS","name":"Meuble TV Sauge 120 cm","install":false,"meuble":true},"canape-lin-pouf":{"price":"price_1Uj5uLRmrarRZT7eqhgpRTur","name":"Canapé Lin 3 places + pouf coffre","install":false,"meuble":true},"canape-angle-come":{"price":"price_1Uj5uORmrarRZT7eB9CziZ5r","name":"Canapé d’angle Côme 4 places","install":false,"meuble":true},"canape-angle-oslo":{"price":"price_1Uj5uPRmrarRZT7emDrzrvBm","name":"Canapé d’angle convertible Oslo","install":false,"meuble":true},"canape-angle-lisbonne":{"price":"price_1Uj5uRRmrarRZT7ec0nMb7mg","name":"Canapé d’angle convertible Lisbonne","install":false,"meuble":true},"fauteuil-hygge":{"price":"price_1Uj5uSRmrarRZT7e39Y6f37m","name":"Fauteuil à bascule Hygge","install":false,"meuble":true},"fauteuil-relax-zen":{"price":"price_1Uj5uURmrarRZT7eZRW1ThbM","name":"Fauteuil relax Zen + pouf","install":false,"meuble":true},"fauteuil-bouclette":{"price":"price_1Uj5uVRmrarRZT7eS1QtBncO","name":"Fauteuil Bouclette","install":false,"meuble":true},"lit-neon":{"price":"price_1Uj5uXRmrarRZT7e5S8T2G53","name":"Lit Néon 140 × 190 avec tiroirs et LED","install":false,"meuble":true},"lit-douceur":{"price":"price_1Uj5uZRmrarRZT7e4HlBE9mk","name":"Lit coffre Douceur 140 × 190","install":false,"meuble":true},"lit-galaxie":{"price":"price_1Uj5uaRmrarRZT7ecKXmeI83","name":"Lit coffre Galaxie 140 × 190 LED","install":false,"meuble":true},"table-basse-loft":{"price":"price_1Uj5ucRmrarRZT7exd8LtW6d","name":"Table basse ronde Loft Ø 80","install":false,"meuble":true},"table-basse-studio":{"price":"price_1Uj5udRmrarRZT7e3c0YNVyD","name":"Table basse relevable Studio","install":false,"meuble":true},"tables-gigognes-marbella":{"price":"price_1Uj5ufRmrarRZT7etfexZj4z","name":"Tables gigognes Marbella","install":false,"meuble":true},"ensemble-nordique":{"price":"price_1Uj5ugRmrarRZT7e5MUexElZ","name":"Ensemble Nordique table + 4 chaises","install":false,"meuble":true},"ensemble-bar-duo":{"price":"price_1Uj5uiRmrarRZT7eUgm93sED","name":"Ensemble de bar Duo","install":false,"meuble":true},"ensemble-bar-factory":{"price":"price_1Uj5ujRmrarRZT7ee5dwRoZt","name":"Ensemble de bar Factory","install":false,"meuble":true},"chaussures-lignes":{"price":"price_1Uj5ulRmrarRZT7eEDxf7f5s","name":"Meuble à chaussures Lignes 18 paires","install":false,"meuble":true},"chaussures-boheme":{"price":"price_1Uj5unRmrarRZT7e30RltulS","name":"Meuble à chaussures Bohème 14 paires","install":false,"meuble":true},"chaussures-grand-large":{"price":"price_1Uj5uoRmrarRZT7eg9fgZJg4","name":"Meuble à chaussures Grand Large 20 paires","install":false,"meuble":true},"bureau-assis-debout":{"price":"price_1Uj5uqRmrarRZT7ecxsk2eba","name":"Bureau assis-debout électrique","install":false,"meuble":true},"bureau-arc":{"price":"price_1Uj5urRmrarRZT7e3KSpRGgZ","name":"Bureau Arc 80 × 50","install":false,"meuble":true},"bureau-biblio":{"price":"price_1Uj5utRmrarRZT7eAAlU3aLV","name":"Bureau Biblio avec étagères","install":false,"meuble":true},"penderie-atelier":{"price":"price_1Uj5uvRmrarRZT7emBshmU1V","name":"Penderie mobile Atelier","install":false,"meuble":true},"armoire-miroir":{"price":"price_1Uj5uwRmrarRZT7eqxeibejk","name":"Armoire Miroir 2 portes","install":false,"meuble":true},"armoire-riviera":{"price":"price_1Uj5uyRmrarRZT7e86wwtFsl","name":"Armoire Riviera","install":false,"meuble":true},"commode-duo":{"price":"price_1Uj5uzRmrarRZT7e5ew3NrZN","name":"Commode Duo 4 tiroirs","install":false,"meuble":true},"commode-bali":{"price":"price_1Uj5v0RmrarRZT7ea8deAiYh","name":"Commode Bali 4 tiroirs","install":false,"meuble":true},"commode-plume":{"price":"price_1Ul6OoRmrarRZT7egPq5gi0c","name":"Commode Plume 5 tiroirs","install":false,"meuble":true},"buffet-ondes":{"price":"price_1Uj5v1RmrarRZT7efmRhsLtw","name":"Buffet Ondes 140 cm","install":false,"meuble":true},"buffet-scandi":{"price":"price_1Uj5v2RmrarRZT7eXy1NtdRz","name":"Buffet Scandi 140 cm","install":false,"meuble":true},"buffet-havane":{"price":"price_1Uj5v3RmrarRZT7e8qUnfsg6","name":"Buffet Havane 141 cm","install":false,"meuble":true},"tv-altitude":{"price":"price_1Ul73vRmrarRZT7etbHet3AD","name":"Meuble TV mural Altitude 180 cm","install":false,"meuble":true},"tv-perche":{"price":"price_1Ul73wRmrarRZT7egG4RBWqO","name":"Meuble TV Perche avec support écran","install":false,"meuble":true},"tv-flotte":{"price":"price_1Ul73xRmrarRZT7eFifQdM3k","name":"Meuble TV suspendu Flotte 140 cm","install":false,"meuble":true},"tv-cannelle":{"price":"price_1Ul73zRmrarRZT7e8FqbEn1Z","name":"Console TV murale Cannelle 140 cm","install":false,"meuble":true},"biblio-minuit":{"price":"price_1Ul740RmrarRZT7eAZtOJekq","name":"Bibliothèque Minuit 180 cm","install":false,"meuble":true},"biblio-tilleul":{"price":"price_1Ul741RmrarRZT7eAzHZYv8a","name":"Bibliothèque Tilleul 161 cm","install":false,"meuble":true},"chevets-menthe":{"price":"price_1Ul742RmrarRZT7enx2D7hAp","name":"Lot de 2 chevets Menthe","install":false,"meuble":true},"banc-rotin":{"price":"price_1Ul743RmrarRZT7e6GX3hFKo","name":"Banc à chaussures Rotin","install":false,"meuble":true},"miroir-clarte":{"price":"price_1Ul744RmrarRZT7eAfdJqZHM","name":"Miroir sur pied Clarté 155 cm","install":false,"meuble":true},"colonne-ecume":{"price":"price_1Ul745RmrarRZT7eY0jR2z8z","name":"Colonne de salle de bain Écume 164 cm","install":false,"meuble":true},"pack-salon-cosy":{"price":"price_1Uj6J0RmrarRZT7egfKF4sLn","name":"Pack Salon Cosy","install":false,"meuble":true},"pack-salon-grand-format":{"price":"price_1Uj6J1RmrarRZT7em1vhLs5r","name":"Pack Salon Grand Format","install":false,"meuble":true},"pack-chambre-douceur":{"price":"price_1Uj6J2RmrarRZT7eGO1S6Rcx","name":"Pack Chambre Douceur","install":false,"meuble":true},"pack-chambre-malin":{"price":"price_1Uj6J3RmrarRZT7eLQAaOBiY","name":"Pack Chambre Malin","install":false,"meuble":true},"pack-studio":{"price":"price_1Uj6J4RmrarRZT7ebcqR6fLA","name":"Pack Studio Tout-en-un","install":false,"meuble":true},"pack-repas-scandi":{"price":"price_1Uj6J5RmrarRZT7ey4WeQLGK","name":"Pack Repas Scandi","install":false,"meuble":true}};/*/PRIX*/

const cors = (req) => { const o = req.headers.get("Origin"); return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : SITE, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" }; };
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...cors(req) } });
const form = (o, pre = "", out = new URLSearchParams()) => { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}[${k}]` : k;
  if (v && typeof v === "object") form(v, key, out); else if (v !== undefined && v !== null) out.append(key, String(v)); } return out; };
const stripe = async (env, method, path, params) => {
  const r = await fetch("https://api.stripe.com/v1/" + path, { method, headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body: params ? form(params) : undefined });
  const j = await r.json(); if (j.error) throw new Error(j.error.message); return j;
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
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
