/* foyo-vente : service « Vends ton produit » de Foyo (Cloudflare Worker), séparé du paiement.
   - Le vendeur envoie ses photos : l'IA reconnaît le produit et propose un prix (POST /analyse).
   - Il dépose son annonce : elle reste « en attente » jusqu'à validation par Foyo (POST /annonce).
   - Foyo valide ou refuse depuis /vendre/admin/ (routes /admin/*, protégées par ADMIN_TOKEN).
   Stockage : KV « ANNONCES » (fiches + photos). Rien n'est publié sans validation.
   Secrets à définir dans Cloudflare (Settings > Variables and Secrets) :
     ADMIN_TOKEN        mot de passe de la page de validation
     ANTHROPIC_API_KEY  clé de l'IA qui reconnaît les produits (sans elle, le vendeur remplit la fiche à la main)
   Routes : POST /analyse {cat, images:[dataURL]}          -> {ai, produit...}
            POST /annonce {...fiche, images:[dataURL]}       -> {id}
            GET  /annonces                                   -> annonces validées (sans coordonnées)
            GET  /img/:id/:n                                 -> photo
            GET  /admin/annonces    (Bearer ADMIN_TOKEN)     -> toutes les annonces, coordonnées comprises
            POST /admin/statut {id, statut, note} (Bearer)   -> statut = valide | refuse | attente     */
const SITE = "https://chezfoyo.fr";
const ORIGINS = [SITE, "https://www.chezfoyo.fr", "http://localhost:8765"];
const CATS = { tv: "Télévision", phone: "Téléphone", console: "Console et jeux", tablette: "Tablette ou ordinateur", electro: "Électroménager", autre: "Autre" };
const ETATS = { neuf: "Neuf, jamais servi", tbe: "Très bon état", be: "Bon état", correct: "État correct" };
const MAX_IMG = 4, MAX_B64 = 1_400_000; // ~1 Mo par photo une fois décodée

const cors = (req) => { const o = req.headers.get("Origin"); return { "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : SITE, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" }; };
const json = (req, data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req) } });
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const longTxt = (v, n) => String(v ?? "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, n);
const price = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1 && n <= 20000 ? n : null; };
const isAdmin = (req, env) => env.ADMIN_TOKEN && req.headers.get("Authorization") === "Bearer " + env.ADMIN_TOKEN;
const id = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return Date.now().toString(36) + Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 8); };

function images(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_IMG).map((d) => { const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(d)); return m && m[2].length <= MAX_B64 ? { type: "image/" + m[1], b64: m[2] } : null; }).filter(Boolean);
}
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/* Limite simple par adresse IP (KV avec expiration) */
async function limit(env, req, key, max, ttl) {
  const ip = req.headers.get("CF-Connecting-IP") || "x", k = `rl:${key}:${ip}`;
  const n = Number(await env.ANNONCES.get(k)) || 0;
  if (n >= max) return false;
  await env.ANNONCES.put(k, String(n + 1), { expirationTtl: ttl });
  return true;
}

/* Reconnaissance du produit par l'IA (Claude) : sortie JSON garantie par le schéma */
const SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["reconnu", "categorie", "marque", "modele", "titre", "description", "caracteristiques", "annee", "prix_neuf", "prix_bas", "prix_haut", "prix_conseille", "conseil_photo", "confiance"],
  properties: {
    reconnu: { type: "boolean" },
    categorie: { type: "string", enum: Object.keys(CATS) },
    marque: { type: "string" }, modele: { type: "string" }, titre: { type: "string" },
    description: { type: "string" },
    caracteristiques: { type: "array", items: { type: "string" } },
    annee: { type: "string" },
    prix_neuf: { type: "integer" }, prix_bas: { type: "integer" }, prix_haut: { type: "integer" }, prix_conseille: { type: "integer" },
    conseil_photo: { type: "string" },
    confiance: { type: "string", enum: ["haute", "moyenne", "basse"] }
  }
};
const SYSTEM = `Tu aides des particuliers en France à vendre d'occasion leurs produits (télévisions, téléphones, consoles, tablettes, ordinateurs, électroménager) sur la marketplace de Foyo.
À partir des photos, identifie le produit le plus précisément possible (marque, modèle, taille d'écran, capacité, génération), en lisant les logos, étiquettes et inscriptions visibles. N'invente jamais un modèle : si tu n'es pas sûr, reste générique (« Téléviseur Samsung 55 pouces ») et mets confiance à « basse » ou « moyenne ».
Estime un prix de revente réaliste entre particuliers en France aujourd'hui (marché de l'occasion), en euros entiers, selon l'état déclaré : prix_bas et prix_haut encadrent le marché, prix_conseille permet de vendre en une à deux semaines. prix_neuf est le prix neuf approximatif (0 si inconnu).
titre : court et clair, comme une bonne annonce (« iPhone 13 128 Go, bleu »). description : 2 à 4 phrases honnêtes en français, au vouvoiement, sans superlatifs inventés, à partir de ce qui est visible et de l'état déclaré ; ne mentionne aucun défaut non visible. caracteristiques : 3 à 6 points courts et vérifiables.
conseil_photo : une phrase pour améliorer les photos si utile (sinon chaîne vide).
Si les photos ne montrent pas un produit vendable (personne, document, objet interdit, image vide), mets reconnu à false et laisse les autres champs vides ou à 0.`;

async function analyse(env, cat, etat, imgs) {
  const content = imgs.map((i) => ({ type: "image", source: { type: "base64", media_type: i.type, data: i.b64 } }));
  content.push({ type: "text", text: `Catégorie choisie par le vendeur : ${CATS[cat] || "non précisée"}. État déclaré : ${ETATS[etat] || "non précisé"}. Identifie le produit et propose la fiche.` });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2026-10-21", "anthropic-beta": "server-side-fallback-2026-07-01" },
    body: JSON.stringify({
      model: "claude-opus-5-5", max_tokens: 4000, fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM, messages: [{ role: "user", content }]
    })
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || "IA indisponible");
  if (j.stop_reason === "refusal") return { reconnu: false };
  const t = (j.content || []).find((b) => b.type === "text");
  return JSON.parse(t ? t.text : "{}");
}

/* Liste des annonces : une clé « a:<id> » par annonce, avec un résumé en métadonnées */
async function all(env) {
  const out = []; let cursor;
  do { const l = await env.ANNONCES.list({ prefix: "a:", cursor }); out.push(...l.keys); cursor = l.list_complete ? null : l.cursor; } while (cursor);
  return out;
}
const pub = (a) => ({ id: a.id, cat: a.cat, titre: a.titre, marque: a.marque, modele: a.modele, description: a.description, caracteristiques: a.caracteristiques, etat: a.etat, accessoires: a.accessoires, prix: a.prix, livraison: a.livraison, ville: a.ville, cp: (a.cp || "").slice(0, 2), photos: a.photos, cree: a.cree });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
    try {
      if (req.method === "POST" && p === "/analyse") {
        const b = await req.json().catch(() => ({}));
        if (!env.ANTHROPIC_API_KEY) return json(req, { ai: false });
        const imgs = images(b.images);
        if (!imgs.length) return json(req, { error: "Ajoutez au moins une photo." }, 400);
        if (!(await limit(env, req, "ia", 15, 86400))) return json(req, { ai: false, error: "Limite d'analyses atteinte pour aujourd'hui." });
        const r = await analyse(env, b.cat, b.etat, imgs);
        return json(req, { ai: true, ...r });
      }

      if (req.method === "POST" && p === "/annonce") {
        const b = await req.json().catch(() => ({}));
        if (b.site) return json(req, { id: "ok" }); // pot de miel anti-robots
        const imgs = images(b.images);
        const a = {
          cat: CATS[b.cat] ? b.cat : "autre", titre: txt(b.titre, 90), marque: txt(b.marque, 40), modele: txt(b.modele, 80),
          description: longTxt(b.description, 1500), caracteristiques: (Array.isArray(b.caracteristiques) ? b.caracteristiques : []).slice(0, 8).map((x) => txt(x, 80)).filter(Boolean),
          etat: ETATS[b.etat] ? b.etat : "", accessoires: (Array.isArray(b.accessoires) ? b.accessoires : []).slice(0, 8).map((x) => txt(x, 40)),
          prix: price(b.prix), estimation: { bas: price(b.prix_bas), haut: price(b.prix_haut), conseille: price(b.prix_conseille), ia: !!b.ia, confiance: txt(b.confiance, 10) },
          livraison: ["colis", "main", "les2"].includes(b.livraison) ? b.livraison : "main",
          prenom: txt(b.prenom, 40), email: txt(b.email, 120), tel: txt(b.tel, 20), cp: txt(b.cp, 5), ville: txt(b.ville, 60)
        };
        const miss = [];
        if (!imgs.length) miss.push("au moins une photo"); if (!a.titre) miss.push("le titre"); if (!a.etat) miss.push("l'état");
        if (!a.prix) miss.push("le prix"); if (!a.prenom) miss.push("le prénom"); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) miss.push("un e-mail valide");
        if (!/^\d{5}$/.test(a.cp)) miss.push("le code postal"); if (!b.cgu) miss.push("l'acceptation des conditions");
        if (miss.length) return json(req, { error: "Il manque : " + miss.join(", ") + "." }, 400);
        if (!(await limit(env, req, "annonce", 10, 86400))) return json(req, { error: "Trop d'annonces déposées aujourd'hui depuis cette connexion. Réessayez demain ou écrivez-nous." }, 429);
        a.id = id(); a.statut = "attente"; a.cree = new Date().toISOString(); a.photos = imgs.length;
        await Promise.all(imgs.map((i, n) => env.ANNONCES.put(`img:${a.id}:${n}`, bytes(i.b64), { metadata: { type: i.type } })));
        await env.ANNONCES.put("a:" + a.id, JSON.stringify(a), { metadata: { s: a.statut, t: a.titre, p: a.prix, c: a.cree } });
        return json(req, { id: a.id });
      }

      if (req.method === "GET" && p === "/annonces") {
        const keys = (await all(env)).filter((k) => k.metadata && k.metadata.s === "valide");
        const list = (await Promise.all(keys.map((k) => env.ANNONCES.get(k.name, "json")))).filter(Boolean);
        list.sort((x, y) => (y.valide || y.cree).localeCompare(x.valide || x.cree));
        return json(req, { annonces: list.map(pub) });
      }

      let m = /^\/img\/([a-z0-9]+)\/(\d)$/.exec(p);
      if (req.method === "GET" && m) {
        const a = await env.ANNONCES.get("a:" + m[1], "json");
        if (!a || (a.statut !== "valide" && !isAdmin(req, env) && url.searchParams.get("k") !== env.ADMIN_TOKEN)) return new Response("Introuvable", { status: 404, headers: cors(req) });
        const r = await env.ANNONCES.getWithMetadata(`img:${m[1]}:${m[2]}`, "arrayBuffer");
        if (!r.value) return new Response("Introuvable", { status: 404, headers: cors(req) });
        return new Response(r.value, { headers: { "Content-Type": (r.metadata && r.metadata.type) || "image/jpeg", "Cache-Control": a.statut === "valide" ? "public, max-age=86400" : "private, no-store", ...cors(req) } });
      }

      if (p.startsWith("/admin/")) {
        if (!isAdmin(req, env)) return json(req, { error: "Mot de passe incorrect." }, 401);
        if (req.method === "GET" && p === "/admin/annonces") {
          const keys = await all(env);
          const list = (await Promise.all(keys.map((k) => env.ANNONCES.get(k.name, "json")))).filter(Boolean);
          list.sort((x, y) => y.cree.localeCompare(x.cree));
          return json(req, { annonces: list });
        }
        if (req.method === "POST" && p === "/admin/statut") {
          const b = await req.json().catch(() => ({}));
          const a = await env.ANNONCES.get("a:" + txt(b.id, 30), "json");
          if (!a) return json(req, { error: "Annonce introuvable." }, 404);
          if (!["valide", "refuse", "attente"].includes(b.statut)) return json(req, { error: "Statut inconnu." }, 400);
          a.statut = b.statut; a.note = txt(b.note, 300); a[b.statut] = new Date().toISOString();
          if (price(b.prix)) a.prix = price(b.prix);
          await env.ANNONCES.put("a:" + a.id, JSON.stringify(a), { metadata: { s: a.statut, t: a.titre, p: a.prix, c: a.cree } });
          return json(req, { ok: true, annonce: a });
        }
      }
      return json(req, { error: "Introuvable" }, 404);
    } catch (e) {
      return json(req, { error: "Le service ne répond pas pour le moment. Réessayez dans un instant." }, 500);
    }
  }
};
