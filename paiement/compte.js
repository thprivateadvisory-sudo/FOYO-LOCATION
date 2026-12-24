/* Comptes clients Foyo (espace /compte/ du site).
   Données dans le Durable Object Registre : u:<email> compte, s:<jeton> session (30 jours), v:<email> code de vérification,
   r:<jeton> lien de réinitialisation. Mots de passe hachés (PBKDF2-SHA256, sel aléatoire), jamais stockés en clair.
   Routes (POST sauf mention) : /compte/inscription, /compte/verifier, /compte/code, /compte/connexion, /compte/oubli,
   /compte/reinit, GET /compte/moi, /compte/moi (mise à jour), /compte/mdp, /compte/deconnexion, /compte/supprimer.
   Parrainage : chaque compte a un code (u.code, index p:<CODE> -> email). GET /compte/parrain?code=… donne le prénom du parrain
   (bandeau « Camille vous offre 15 € »). À l'inscription, le code envoyé (b.parrain) relie le filleul (u.parrain = email du parrain).
   À la première commande payée du filleul, le parrain gagne 15 € (u.credits), utilisables dès 150 € (coupon PARRAIN.coupon). */
import { mailCode, mailBienvenue, mailReinit, mailParrainGagne } from "./email.js";

const SITE = "https://chezfoyo.fr";
export const OFFRE = { seuil: 15000, remise: 1500, coupon: "FOYO-BIENVENUE-15" };
export const PARRAIN = { remise: 1500, seuil: 15000, coupon: "FOYO-PARRAIN-15", max: 50 };
export const lienParrain = (code) => `${SITE}/?p=${encodeURIComponent(code)}`;
const codeValide = (c) => /^[A-Z0-9]{2,8}-[A-Z0-9]{4}$/.test(c);
export const normalCode = (c) => String(c || "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 20);
/* Crédits de parrainage pas encore utilisés */
export const creditsDispo = (u) => (u.credits || []).filter((x) => !x.utilise);
const JOUR = 86400000, ITER = 100000;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const alea = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const egal = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && [...a].reduce((d, x, i) => d | (x.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0;
const propre = (s, n = 80) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
const mailOk = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i.test(e);
const normal = (e) => String(e || "").trim().toLowerCase();

async function hache(mdp, sel = alea(16)) {
  const k = await crypto.subtle.importKey("raw", enc.encode(mdp), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(sel), iterations: ITER }, k, 256);
  return `pbkdf2$${ITER}$${sel}$${hex(bits)}`;
}
async function verifie(mdp, stocke) {
  const [, , sel] = String(stocke || "").split("$"); if (!sel) return false;
  return egal(await hache(mdp, sel), stocke);
}

/* Vue publique d'un compte (jamais le hachage) */
const vue = (u) => ({ email: u.email, prenom: u.prenom || "", nom: u.nom || "", tel: u.tel || "", adresse: u.adresse || {}, cree: u.cree,
  offre: u.offre && !u.offre.utilisee ? { montant: OFFRE.remise, seuil: OFFRE.seuil } : null,
  credits: creditsDispo(u).length ? { n: creditsDispo(u).length, montant: PARRAIN.remise, seuil: PARRAIN.seuil } : null });

/* Le filleul vient de confirmer son adresse : il apparaît chez son parrain (« inscrit, pas encore commandé ») */
async function annonceFilleul(R, u) {
  if (!u.parrain) return;
  const p = await R.lire("u:" + u.parrain); if (!p) return;
  const L = p.filleuls || [];
  if (L.some((f) => f.email === u.email)) return;
  p.filleuls = [...L, { email: u.email, prenom: u.prenom || "", date: new Date().toISOString(), commande: null }].slice(-200);
  await R.ecrire("u:" + p.email, p);
}

/* Première commande payée d'un filleul : 15 € pour le parrain (une seule fois par filleul), e-mail au parrain.
   Appelé par le webhook Stripe et par les commandes saisies dans la gestion. */
export async function recompenseParrain(env, R, c, envoie) {
  const email = String(c.email || "").toLowerCase(); if (!email || !R) return false;
  const u = await R.lire("u:" + email);
  if (!u || !u.parrain || u.parrainRecompense || u.parrain === email) return false;
  u.parrainRecompense = c.numero; await R.ecrire("u:" + email, u);
  const p = await R.lire("u:" + u.parrain); if (!p) return false;
  const gagnes = (p.credits || []).length;
  if (gagnes >= PARRAIN.max) return false; /* garde-fou contre les abus */
  p.credits = [...(p.credits || []), { id: c.numero, montant: PARRAIN.remise, filleul: u.prenom || "", date: new Date().toISOString(), utilise: null }];
  const L = p.filleuls || [], f = L.find((x) => x.email === email);
  if (f) f.commande = c.numero; else L.push({ email, prenom: u.prenom || "", date: u.cree, commande: c.numero });
  p.filleuls = L.slice(-200);
  await R.ecrire("u:" + p.email, p);
  if (env.RESEND_API_KEY && envoie && p.verifie) {
    const code = p.code || (await R.codeParrain(p.email));
    await envoie(env, "foyo-parrain-" + c.numero, p.email, mailParrainGagne(p.prenom, u.prenom, creditsDispo(p).length, lienParrain(code))).catch((e) => console.log("Parrain mail :", e.message));
  }
  return true;
}

/* Session à partir de l'en-tête Authorization (utilisé aussi par le paiement) */
export async function session(req, R) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
  if (!/^[a-f0-9]{48}$/.test(t)) return null;
  const s = await R.lire("s:" + t); if (!s || s.exp < Date.now()) return null;
  const u = await R.lire("u:" + s.email); if (!u || !u.verifie) return null;
  return { jeton: t, u };
}

export async function compte(req, env, url, { R, json, envoie }) {
  const b = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const route = url.pathname.slice("/compte/".length);
  const nouvelleSession = async (u) => { const t = alea(24); await R.ecrire("s:" + t, { email: u.email, exp: Date.now() + 30 * JOUR }); return { jeton: t, compte: vue(u) }; };
  const envoieCode = async (u) => {
    const v = await R.lire("v:" + u.email);
    if (v && v.envoye > Date.now() - 45000) return; /* pas plus d'un code toutes les 45 secondes */
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    await R.ecrire("v:" + u.email, { code, exp: Date.now() + 15 * 60000, essais: 0, envoye: Date.now() });
    await envoie(env, "foyo-code-" + u.email + "-" + code, u.email, mailCode(u.prenom, code));
  };
  const freine = async (cle, max, fenetre) => { /* limite les essais (connexion, codes) */
    const f = (await R.lire("f:" + cle)) || { n: 0, depuis: Date.now() };
    if (Date.now() - f.depuis > fenetre) { f.n = 0; f.depuis = Date.now(); }
    f.n++; await R.ecrire("f:" + cle, f); return f.n > max;
  };

  if (route === "inscription" && req.method === "POST") {
    const email = normal(b.email), prenom = propre(b.prenom, 40), mdp = String(b.mdp || "");
    if (!prenom) return json(req, { error: "Comment doit-on vous appeler ? Indiquez votre prénom." }, 400);
    if (!mailOk(email)) return json(req, { error: "Cette adresse e-mail ne semble pas valide." }, 400);
    if (mdp.length < 8) return json(req, { error: "Votre mot de passe doit faire au moins 8 caractères." }, 400);
    if (await freine("ins:" + email, 6, 3600000)) return json(req, { error: "Trop d’essais. Réessayez dans une heure." }, 429);
    const deja = await R.lire("u:" + email);
    if (deja && deja.verifie) return json(req, { error: "Vous avez déjà un compte avec cette adresse. Connectez-vous, ou cliquez sur « Mot de passe oublié ».", deja: true }, 409);
    const u = { email, prenom, nom: "", tel: "", adresse: {}, hash: await hache(mdp), verifie: false, cree: new Date().toISOString(), offre: { utilisee: false }, news: !!b.news };
    /* Parrainage : seulement pour un nouveau client (aucune commande avec cette adresse), et pas soi-même */
    const code = normalCode(b.parrain), parrain = codeValide(code) && await R.lire("p:" + code);
    if (parrain && parrain.email !== email && !(await R.commandesDe(email)).length) u.parrain = parrain.email;
    await R.ecrire("u:" + email, u); await envoieCode(u);
    return json(req, { ok: true, etape: "code", email });
  }
  if (route === "code" && req.method === "POST") {
    const u = await R.lire("u:" + normal(b.email)); if (u && !u.verifie) await envoieCode(u);
    return json(req, { ok: true });
  }
  if (route === "verifier" && req.method === "POST") {
    const email = normal(b.email), u = await R.lire("u:" + email), v = await R.lire("v:" + email);
    if (!u || !v || v.exp < Date.now()) return json(req, { error: "Ce code a expiré. Demandez-en un nouveau." }, 400);
    if (v.essais >= 5) return json(req, { error: "Trop d’essais. Demandez un nouveau code." }, 429);
    if (!egal(String(b.code || "").replace(/\D/g, ""), v.code)) { v.essais++; await R.ecrire("v:" + email, v); return json(req, { error: "Ce code ne correspond pas. Vérifiez l’e-mail le plus récent." }, 400); }
    await R.effacer("v:" + email);
    const premiere = !u.verifie; u.verifie = true; await R.ecrire("u:" + email, u);
    if (premiere) await annonceFilleul(R, u).catch((e) => console.log("Filleul :", e.message));
    if (premiere) await envoie(env, "foyo-bienvenue-" + email, email, mailBienvenue(u.prenom, !u.offre.utilisee)).catch(() => {});
    return json(req, { ok: true, ...(await nouvelleSession(u)) });
  }
  if (route === "connexion" && req.method === "POST") {
    const email = normal(b.email);
    if (await freine("cnx:" + email, 8, 900000)) return json(req, { error: "Trop d’essais. Patientez 15 minutes ou utilisez « Mot de passe oublié »." }, 429);
    const u = await R.lire("u:" + email);
    if (!u || !(await verifie(String(b.mdp || ""), u.hash))) return json(req, { error: "E-mail ou mot de passe incorrect." }, 401);
    await R.effacer("f:cnx:" + email);
    if (!u.verifie) { await envoieCode(u); return json(req, { ok: true, etape: "code", email }); }
    return json(req, { ok: true, ...(await nouvelleSession(u)) });
  }
  if (route === "oubli" && req.method === "POST") {
    const email = normal(b.email), u = mailOk(email) && await R.lire("u:" + email);
    if (u && !(await freine("oubli:" + email, 3, 3600000))) {
      const t = alea(24); await R.ecrire("r:" + t, { email, exp: Date.now() + 3600000 });
      await envoie(env, "foyo-reinit-" + t, email, mailReinit(u.prenom, `${SITE}/compte/?reinit=${t}`));
    }
    return json(req, { ok: true }); /* même réponse que le compte existe ou non */
  }
  if (route === "reinit" && req.method === "POST") {
    const t = String(b.jeton || ""), r = /^[a-f0-9]{48}$/.test(t) && await R.lire("r:" + t);
    if (!r || r.exp < Date.now()) return json(req, { error: "Ce lien a expiré. Refaites une demande de mot de passe oublié." }, 400);
    if (String(b.mdp || "").length < 8) return json(req, { error: "Votre mot de passe doit faire au moins 8 caractères." }, 400);
    const u = await R.lire("u:" + r.email); if (!u) return json(req, { error: "Compte introuvable." }, 404);
    u.hash = await hache(String(b.mdp)); const premiere = !u.verifie; u.verifie = true; await R.ecrire("u:" + u.email, u); await R.effacer("r:" + t);
    if (premiere) await annonceFilleul(R, u).catch((e) => console.log("Filleul :", e.message));
    if (premiere) await envoie(env, "foyo-bienvenue-" + u.email, u.email, mailBienvenue(u.prenom, !u.offre.utilisee)).catch(() => {});
    return json(req, { ok: true, ...(await nouvelleSession(u)) });
  }

  /* Prénom du parrain d'après son code (bandeau d'accueil du filleul) : rien d'autre n'est donné */
  if (route === "parrain" && req.method === "GET") {
    const code = normalCode(url.searchParams.get("code")), p = codeValide(code) && await R.lire("p:" + code);
    const u = p && await R.lire("u:" + p.email);
    if (!u || !u.verifie) return json(req, { error: "Code de parrainage inconnu." }, 404);
    return json(req, { code, prenom: u.prenom || "", montant: OFFRE.remise, seuil: OFFRE.seuil });
  }

  /* Routes connectées */
  const s = await session(req, R);
  if (!s) return json(req, { error: "Votre session a expiré. Reconnectez-vous.", deconnecte: true }, 401);
  const u = s.u;
  if (route === "moi" && req.method === "GET") {
    const commandes = (await R.commandesDe(u.email)).map((c) => ({ numero: c.numero, date: c.date, cree: c.cree, etape: c.etape, total: c.total, historique: c.historique,
      suivi: c.suivi || null, livraison: c.livraison, attente: !!c.dateEnAttente, retard: !!(c.retards && c.retards.length), meubles: c.meubles, articles: c.articles.map((a) => ({ nom: a.nom, qte: a.qte, img: a.img, prix: a.prix })),
      suiviUrl: `${SITE}/suivi/?c=${encodeURIComponent(c.numero)}&t=${c.token}` }));
    const code = u.code || (await R.codeParrain(u.email)), dispo = creditsDispo(u);
    const parrainage = { code, lien: lienParrain(code), remise: PARRAIN.remise, seuil: PARRAIN.seuil, dispo: dispo.length,
      gagnes: (u.credits || []).length, filleuls: (u.filleuls || []).map((f) => ({ prenom: f.prenom, date: f.date, commande: !!f.commande })).reverse() };
    return json(req, { compte: vue(u), commandes, parrainage });
  }
  if (route === "moi" && req.method === "POST") {
    u.prenom = propre(b.prenom, 40) || u.prenom; u.nom = propre(b.nom, 60); u.tel = propre(b.tel, 30);
    const a = b.adresse || {}; u.adresse = { ligne1: propre(a.ligne1, 120), ligne2: propre(a.ligne2, 120), cp: propre(a.cp, 10), ville: propre(a.ville, 60) };
    await R.ecrire("u:" + u.email, u); return json(req, { ok: true, compte: vue(u) });
  }
  if (route === "mdp" && req.method === "POST") {
    if (!(await verifie(String(b.ancien || ""), u.hash))) return json(req, { error: "Mot de passe actuel incorrect." }, 400);
    if (String(b.nouveau || "").length < 8) return json(req, { error: "Le nouveau mot de passe doit faire au moins 8 caractères." }, 400);
    u.hash = await hache(String(b.nouveau)); await R.ecrire("u:" + u.email, u); return json(req, { ok: true });
  }
  if (route === "deconnexion" && req.method === "POST") { await R.effacer("s:" + s.jeton); return json(req, { ok: true }); }
  if (route === "supprimer" && req.method === "POST") {
    if (!(await verifie(String(b.mdp || ""), u.hash))) return json(req, { error: "Mot de passe incorrect." }, 400);
    await R.effacer("u:" + u.email); await R.effacer("s:" + s.jeton); if (u.code) await R.effacer("p:" + u.code); return json(req, { ok: true });
  }
  return json(req, { error: "Introuvable." }, 404);
}
