/* Compte client Foyo, sur toutes les pages : lien « Mon compte » dans l'en-tête, rappel de l'offre de bienvenue,
   et window.FOYO_AUTH() pour que le paiement sache qui est connecté (e-mail prérempli, remise appliquée). */
(function () {
  var K = "foyo-compte", c = null;
  try { c = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) {}
  window.FOYO_AUTH = function () { return c && c.jeton ? { Authorization: "Bearer " + c.jeton } : {}; };

  function css(t) { var s = document.createElement("style"); s.textContent = t; document.head.appendChild(s); }
  css(".fy-acct{display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap}" +
    ".fy-acct svg{flex:none}.fy-acct .fy-pill{background:#FFC93C;color:#101A2C;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800}" +
    ".fy-hint{position:fixed;left:16px;bottom:16px;z-index:45;max-width:330px;background:#101A2C;color:#fff;border-radius:16px;padding:14px 40px 14px 16px;font-size:14px;line-height:1.45;box-shadow:0 10px 30px rgba(16,26,44,.25)}" +
    ".fy-hint b{color:#FFC93C}.fy-hint a{color:#fff;font-weight:800}.fy-hint button{position:absolute;top:8px;right:8px;background:none;border:0;color:#fff;font-size:20px;cursor:pointer;line-height:1}" +
    "@media (max-width:1060px){.top nav a.fy-acct{display:inline-flex!important}}@media (max-width:1180px){.hright .fy-acct .fy-txt{display:none}}.hright .fy-acct .fy-pill{display:none!important}@media (max-width:1400px){.top .fy-acct .fy-pill{display:none}}@media (max-width:1240px){.fy-acct .fy-pill{display:none}}" +
    "@media (max-width:640px){.fy-hint{left:10px;right:10px;bottom:76px;max-width:none}.fy-acct .fy-txt{display:none}.top nav a.fy-acct{display:inline-flex!important;padding:6px}.fy-acct .fy-pill{display:inline-block}.top .fy-acct .fy-pill{display:none}}");

  function lien() {
    var a = document.createElement("a"); a.className = "fy-acct"; a.href = "/compte/";
    var ico = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>';
    if (c && c.prenom) { a.innerHTML = ico + '<span class="fy-txt">' + c.prenom.replace(/[<>&]/g, "") + "</span>"; a.setAttribute("aria-label", "Mon compte"); }
    else { a.innerHTML = ico + '<span class="fy-txt">Mon compte</span><span class="fy-pill">-15 €</span>'; a.setAttribute("aria-label", "Mon compte : 15 € offerts"); }
    return a;
  }
  window.FOYO_COMPTE_MAJ = function () {
    try { c = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { c = null; }
    var a = document.querySelector(".fy-acct"); if (a) { a.replaceWith(lien()); }
  };
  function pose() {
    if (document.querySelector(".fy-acct")) return;
    var h = document.querySelector(".hright"), cta = document.querySelector(".top nav .cta"), nav = document.querySelector(".top nav");
    if (h) h.insertBefore(lien(), h.firstChild);
    else if (cta) cta.parentNode.insertBefore(lien(), cta);
    else if (nav) nav.appendChild(lien());
  }
  /* Rappel discret sur les pages meubles (une fois par visite) */
  function rappel() {
    if (!/^\/meubles\/[^/]+\/?$/.test(location.pathname) || /\/compte\//.test(location.pathname)) return;
    try { if (sessionStorage.getItem("fy-hint")) return; } catch (e) {}
    if (document.querySelector(".fy-parr") || (!(c && c.jeton) && window.FOYO_PARRAIN && window.FOYO_PARRAIN())) return;
    var d = document.createElement("div"); d.className = "fy-hint"; d.setAttribute("role", "status");
    if (c && c.jeton) { if (!c.offre) return; d.innerHTML = "🎁 " + (c.prenom ? c.prenom.replace(/[<>&]/g, "") + ", vos" : "Vos") + " <b>15 € offerts</b> s’appliquent tout seuls au paiement dès 150 €."; }
    else d.innerHTML = "🎁 <b>15 € offerts</b> sur votre commande dès 150 € en créant votre compte. <a href=\"/compte/?inscription=1\">C’est par ici</a> (20 secondes, montre en main).";
    var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.textContent = "×";
    x.onclick = function () { d.remove(); try { sessionStorage.setItem("fy-hint", "1"); } catch (e) {} };
    d.appendChild(x); setTimeout(function () { document.body.appendChild(d); }, 2500);
  }
  /* Parrainage : un lien chezfoyo.fr/?p=CODE est gardé 60 jours ; l'inscription l'envoie au serveur.
     Tant que la personne n'a pas de compte, un bandeau rappelle « Camille vous offre 15 € ». */
  var P = "foyo-parrain", API = "https://foyo-paiement.muddy-fog-dddb.workers.dev";
  function parrain() {
    var q = new URLSearchParams(location.search), code = (q.get("p") || q.get("parrain") || "").trim().toUpperCase(), p = null;
    try { p = JSON.parse(localStorage.getItem(P) || "null"); } catch (e) {}
    if (p && Date.now() - p.t > 60 * 864e5) { p = null; try { localStorage.removeItem(P); } catch (e) {} }
    if (/^[A-Z0-9]{2,8}-[A-Z0-9]{4}$/.test(code)) {
      q.delete("p"); q.delete("parrain"); try { history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); } catch (e) {}
      if (c && c.jeton) return; /* déjà client : le parrainage est pour les nouveaux */
      return fetch(API + "/compte/parrain?code=" + encodeURIComponent(code)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !j.prenom) return;
        p = { code: j.code, prenom: j.prenom, t: Date.now() }; try { localStorage.setItem(P, JSON.stringify(p)); sessionStorage.removeItem("fy-parr"); } catch (e) {}
        try { dispatchEvent(new Event("foyo-parrain")); } catch (e) {}
        bandeauParrain(p);
      }).catch(function () {});
    }
    if (p && !(c && c.jeton)) bandeauParrain(p);
  }
  function bandeauParrain(p) {
    if (/^\/(compte|gestion|merci)\//.test(location.pathname) || document.querySelector(".fy-parr")) return;
    try { if (sessionStorage.getItem("fy-parr")) return; sessionStorage.setItem("fy-hint", "1"); } catch (e) {}
    var d = document.createElement("div"); d.className = "fy-hint fy-parr"; d.setAttribute("role", "status");
    d.innerHTML = "🎁 <b>" + String(p.prenom).replace(/[<>&]/g, "") + " vous offre 15 €</b> sur votre première commande dès 150 €. <a href=\"/compte/?inscription=1\">Créer mon compte</a> (20 secondes), la remise s’applique toute seule au paiement.";
    var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.textContent = "×";
    x.onclick = function () { d.remove(); try { sessionStorage.setItem("fy-parr", "1"); } catch (e) {} };
    d.appendChild(x); setTimeout(function () { document.body.appendChild(d); }, 900);
  }
  window.FOYO_PARRAIN = function () { try { var p = JSON.parse(localStorage.getItem(P) || "null"); return p && Date.now() - p.t < 60 * 864e5 ? p : null; } catch (e) { return null; } };
  /* Offre de bienvenue à 0,50 € (/offre-bienvenue/) : bandeau en haut de chaque page pour les visiteurs qui n'ont jamais commandé.
     « Déjà client » : compte connecté dont l'offre de bienvenue est utilisée, ou paiement déjà fait dans ce navigateur (page /merci/). */
  window.FOYO_NOUVEAU = function () {
    try { if (localStorage.getItem("foyo-deja-client")) return false; } catch (e) {}
    return !(c && c.jeton && !c.offre);
  };
  function bandeauBienvenue() {
    if (!window.FOYO_NOUVEAU() || /^\/(offre-bienvenue|compte|gestion|merci|suivi|avis|questionnaire|vendre\/admin)\//.test(location.pathname) || document.querySelector(".fy-bv")) return;
    try { if (+sessionStorage.getItem("fy-bv-ferme")) return; } catch (e) {}
    css(".fy-bv{background:#FFC93C;color:#101A2C;font-size:15px;line-height:1.3;position:relative;z-index:60}" +
      ".fy-bv a.fy-bv-l{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:10px 46px;text-decoration:none;color:#101A2C;text-align:center}" +
      ".fy-bv b{font-weight:800}.fy-bv .fy-bv-go{background:#101A2C;color:#fff;border-radius:999px;padding:6px 14px;font-weight:800;font-size:14px;white-space:nowrap}" +
      ".fy-bv button{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:0;font-size:22px;line-height:1;cursor:pointer;color:#101A2C;padding:4px 8px}" +
      "@media (max-width:640px){.fy-bv{font-size:13px}.fy-bv a.fy-bv-l{padding:8px 38px 8px 12px;gap:6px}.fy-bv .fy-bv-go{font-size:12px;padding:5px 11px}}");
    var d = document.createElement("div"); d.className = "fy-bv"; d.setAttribute("role", "region"); d.setAttribute("aria-label", "Offre de bienvenue");
    d.innerHTML = '<a class="fy-bv-l" href="/offre-bienvenue/"><span>🎁 <b>Nouveau client ?</b> Votre premier achat à <b>0,50&nbsp;€</b>, livraison offerte.</span><span class="fy-bv-go">Je choisis →</span></a>';
    var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.textContent = "×";
    x.onclick = function () { d.remove(); try { sessionStorage.setItem("fy-bv-ferme", "1"); } catch (e) {} };
    d.appendChild(x); document.body.insertBefore(d, document.body.firstChild);
  }
  /* Pop-up de l'offre spéciale du moment (voir /offre.js) */
  function offre() { var s = document.createElement("script"); s.src = "/offre.js?v=7"; s.defer = true; document.head.appendChild(s); }
  /* Panier partagé sur les pages statiques (voir /panier.js) */
  function panier() { if (document.getElementById("cartBtn") || /^\/(gestion|vendre\/admin)\//.test(location.pathname)) return; var s = document.createElement("script"); s.src = "/panier.js?v=1"; s.defer = true; document.head.appendChild(s); }
  function tout() { pose(); bandeauBienvenue(); parrain(); rappel(); offre(); panier(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tout); else tout();
})();

/* Étape « Identification » avant le paiement (comme sur les grands sites) :
   déjà client, nouveau client (avec −15 € dès 150 €) ou commande sans compte.
   window.FOYO_IDENTIFIER({ el, total }) affiche l'étape dans el et se résout quand on peut payer. */
(function () {
  var API = "https://foyo-paiement.muddy-fog-dddb.workers.dev", K = "foyo-compte", G = "foyo-invite";
  function moi() { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch (e) { return null; } }
  function h(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (x) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]; }); }
  function eur(n) { return (Math.round(n * 100) / 100).toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €"; }
  var css = document.createElement("style");
  css.textContent =
    ".fi{font-family:inherit;color:#101A2C;text-align:left}.fi *{box-sizing:border-box}.fi button,.fi input{font-family:inherit}" +
    ".fi-steps{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;color:#5D6577;margin:0 0 16px;white-space:nowrap}@media (max-width:440px){.fi-steps{gap:5px;font-size:11px}.fi-steps b{flex-basis:8px!important}.fi-steps i{width:18px;height:18px}}" +
    ".fi-steps span{display:inline-flex;align-items:center;gap:6px}.fi-steps i{font-style:normal;width:20px;height:20px;border-radius:50%;display:inline-grid;place-items:center;background:#DFE2E9;color:#3C475C;font-size:11px}" +
    ".fi-steps .on{color:#183BCC}.fi-steps .on i{background:#183BCC;color:#fff}.fi-steps .ok{color:#0F7A55}.fi-steps .ok i{background:#0F7A55;color:#fff}.fi-steps b{flex:0 0 18px;height:2px;background:#DFE2E9}" +
    ".fi h2{font-size:22px;line-height:1.2;margin:0 0 6px;letter-spacing:-.01em}.fi-sub{color:#5D6577;font-size:14px;margin:0 0 14px;line-height:1.5}" +
    ".fi-promo{background:#FFC93C;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.45;margin:0 0 16px}.fi-promo s{opacity:.6}" +
    ".fi-tabs{display:grid;grid-template-columns:1fr 1fr;background:#F3F4F7;border-radius:12px;padding:4px;margin:0 0 14px}" +
    ".fi-tabs button{border:0;background:none;border-radius:9px;padding:10px 8px;font-size:14px;font-weight:700;color:#5D6577;cursor:pointer}.fi-tabs .on{background:#fff;color:#101A2C;box-shadow:0 1px 4px rgba(16,26,44,.12)}" +
    ".fi form{display:grid;gap:10px}.fi label{font-size:13px;font-weight:700;display:grid;gap:5px}" +
    ".fi input[type=text],.fi input[type=email],.fi input[type=password],.fi input[inputmode]{width:100%;border:1px solid #DFE2E9;border-radius:11px;padding:12px 13px;font-size:16px;background:#fff;color:#101A2C}" +
    ".fi input:focus{outline:2px solid #183BCC;outline-offset:0;border-color:#183BCC}.fi .fi-otp{font-size:26px;letter-spacing:.4em;text-align:center;font-weight:800}" +
    ".fi-chk{display:flex!important;grid-template-columns:none;gap:8px;align-items:flex-start;font-weight:500!important;color:#3C475C}.fi-chk input{margin-top:3px}" +
    ".fi-go{border:0;border-radius:999px;background:#183BCC;color:#fff;font-weight:800;font-size:16px;padding:14px 18px;cursor:pointer;margin-top:4px}.fi-go:hover{background:#0F2A9E}.fi-go[disabled]{opacity:.6;cursor:wait}" +
    ".fi-msg{font-size:13px;min-height:0;margin:0;color:#C2341B;font-weight:600}.fi-msg.ok{color:#0F7A55}.fi-msg:empty{display:none}" +
    ".fi-lk{background:none;border:0;padding:0;color:#183BCC;font-weight:700;font-size:13px;cursor:pointer;text-decoration:underline;justify-self:start}" +
    ".fi-guest{margin-top:16px;padding-top:14px;border-top:1px solid #DFE2E9;display:grid;gap:4px}.fi-guest button{background:#fff;border:1.5px solid #101A2C;color:#101A2C;border-radius:999px;padding:11px 16px;font-weight:800;font-size:14px;cursor:pointer}.fi-guest button:hover{background:#F3F4F7}" +
    ".fi-guest small,.fi-fine{color:#5D6577;font-size:12px;line-height:1.45;text-align:center}" +
    ".fi-trust{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;margin-top:14px;font-size:12px;color:#3C475C;font-weight:600}" +
    ".fi-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:#E9EDFB;border-radius:12px;padding:10px 14px;font-size:13px;margin:0 0 12px;color:#101A2C}" +
    ".fi-bar .fi-steps{margin:0}.fi-bar button{background:none;border:0;color:#183BCC;font-weight:700;font-size:12px;text-decoration:underline;cursor:pointer;font-family:inherit}";
  document.head.appendChild(css);

  function appel(route, corps) {
    return fetch(API + "/compte/" + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error) { var e = new Error(j.error || "Petit souci de connexion. Réessayez dans un instant."); e.status = r.status; throw e; } return j; }); },
        function () { throw new Error("Petit souci de connexion. Vérifiez votre réseau et réessayez."); });
  }
  function etapes(n) {
    var t = ["Identification", "Paiement", "Confirmation"];
    return '<div class="fi-steps">' + t.map(function (x, i) { var c = i < n ? "ok" : i === n ? "on" : ""; return (i ? "<b></b>" : "") + '<span class="' + c + '"><i>' + (i < n ? "✓" : i + 1) + "</i>" + x + "</span>"; }).join("") + "</div>";
  }
  function bandeau(el, u, avant) {
    var old = document.getElementById("fi-bar"); if (old) old.remove();
    el = avant || el; if (!el || !el.parentNode) return;
    var b = document.createElement("div"); b.id = "fi-bar"; b.className = "fi-bar fi";
    b.innerHTML = etapes(1) + "<span>" + (u ? "✓ Connecté : <b>" + h(u.prenom || "mon compte") + '</b>. La commande ira dans votre compte. <button type="button">Changer</button>' : '✓ Commande sans compte. <button type="button">Me connecter</button>') + "</span>";
    b.querySelector("button").onclick = function () { try { localStorage.removeItem(K); sessionStorage.removeItem(G); } catch (e) {} location.reload(); };
    el.parentNode.insertBefore(b, el);
  }

  window.FOYO_IDENTIFIER = function (o) {
    o = o || {}; var el = o.el, total = Number(o.total) || 0, u = moi(), cadeau = !!o.cadeau;
    return new Promise(function (fini) {
      var invite = false; try { invite = sessionStorage.getItem(G) === "1"; } catch (e) {}
      /* Produit de bienvenue à 0,50 € dans le panier : compte obligatoire (le paiement vérifie que c'est la première commande) */
      if ((u && u.jeton) || (invite && !cadeau) || !el) { bandeau(el, u && u.jeton ? u : null, o.barre); return fini(u); }
      var etat = { onglet: "ins", email: "" };
      function promo() {
        if (cadeau) return '<div class="fi-promo">🎁 <b>Votre produit à 0,50 €</b> est réservé à votre toute première commande : créez votre compte (20 secondes) ou connectez-vous pour en profiter.</div>';
        var pp = window.FOYO_PARRAIN && window.FOYO_PARRAIN();
        if (pp) return total >= 150
          ? '<div class="fi-promo">🎁 <b>' + h(pp.prenom) + " vous offre 15 €</b> : créez votre compte et payez <b>" + eur(total - 15) + "</b> au lieu de <s>" + eur(total) + "</s>.</div>"
          : '<div class="fi-promo">🎁 <b>' + h(pp.prenom) + " vous offre 15 €</b> sur votre commande dès 150 €. Créez votre compte pour en profiter.</div>";
        return total >= 150
          ? '<div class="fi-promo">🎁 Nouveau client ? Créez votre compte et payez <b>' + eur(total - 15) + "</b> au lieu de <s>" + eur(total) + "</s>. Oui, 15 € de moins, tout de suite, sur cette commande.</div>"
          : '<div class="fi-promo">🎁 Créez votre compte : suivi de votre commande en direct, et <b>15 € offerts</b> sur une prochaine commande dès 150 €.</div>';
      }
      function ok(j) {
        var v = { jeton: j.jeton, prenom: j.compte && j.compte.prenom, offre: !!(j.compte && j.compte.offre) };
        try { localStorage.setItem(K, JSON.stringify(v)); localStorage.removeItem("foyo-parrain"); } catch (e) {}
        if (window.FOYO_COMPTE_MAJ) window.FOYO_COMPTE_MAJ();
        el.innerHTML = '<div class="fi">' + etapes(1) + '<p class="fi-msg ok" style="font-size:15px">✓ ' + (j.nouveau ? "Compte créé, bienvenue " : "Content de vous revoir, ") + h(v.prenom || "") + " ! On passe au paiement…</p></div>";
        setTimeout(function () { el.innerHTML = '<p class="fi-fine" style="padding:30px 0">Chargement du paiement sécurisé…</p>'; bandeau(el, v, o.barre); fini(v); }, 700);
      }
      function form(id, fn) {
        var f = el.querySelector("#" + id), m = f.querySelector(".fi-msg"), b = f.querySelector(".fi-go");
        f.onsubmit = function (e) {
          e.preventDefault(); if (b.disabled) return; m.className = "fi-msg"; m.textContent = "";
          var d = {}; Array.prototype.forEach.call(f.elements, function (x) { if (x.name) d[x.name] = x.type === "checkbox" ? x.checked : x.value.trim(); });
          var lib = b.textContent; b.disabled = true; b.textContent = "Un instant…";
          Promise.resolve(fn(d, m)).catch(function (err) { m.className = "fi-msg"; m.textContent = err.message; }).then(function () { if (document.body.contains(b)) { b.disabled = false; b.textContent = lib; } });
        };
        return f;
      }
      function oeil() { return ' <button type="button" class="fi-lk" data-oeil style="font-size:12px">Afficher</button>'; }
      function brancheOeil() { el.querySelectorAll("[data-oeil]").forEach(function (x) { x.onclick = function () { var i = x.parentNode.querySelector("input"); i.type = i.type === "password" ? "text" : "password"; x.textContent = i.type === "password" ? "Afficher" : "Masquer"; }; }); }
      function choix() {
        var ins = etat.onglet === "ins";
        el.innerHTML = '<div class="fi">' + etapes(0) +
          "<h2>" + (ins ? "On fait connaissance ?" : "Content de vous revoir") + '</h2><p class="fi-sub">' + (ins ? "Un compte pour suivre votre commande et la retrouver à tout moment. 20 secondes, montre en main." : "Connectez-vous : votre e-mail sera déjà rempli au paiement.") + "</p>" +
          (ins || cadeau ? promo() : "") +
          '<div class="fi-tabs" role="tablist"><button type="button" data-o="ins" class="' + (ins ? "on" : "") + '">Nouveau client</button><button type="button" data-o="cnx" class="' + (ins ? "" : "on") + '">Déjà client</button></div>' +
          (ins
            ? '<form id="fi-ins" novalidate><label>Prénom<input type="text" name="prenom" autocomplete="given-name" required placeholder="Camille"></label>' +
              '<label>E-mail<input type="email" name="email" autocomplete="email" required placeholder="camille@exemple.fr" value="' + h(etat.email) + '"></label>' +
              '<label>Mot de passe <span style="font-weight:500;color:#5D6577">(8 caractères minimum)</span><input type="password" name="mdp" autocomplete="new-password" required minlength="8">' + oeil() + "</label>" +
              '<label class="fi-chk"><input type="checkbox" name="news"> Recevoir les bons plans Foyo (1 à 2 e-mails par mois, pas plus)</label>' +
              '<p class="fi-msg" role="alert"></p><button class="fi-go" type="submit">' + (total >= 150 ? "Créer mon compte et payer " + eur(total - 15) : "Créer mon compte et continuer") + "</button></form>"
            : '<form id="fi-cnx" novalidate><label>E-mail<input type="email" name="email" autocomplete="email" required value="' + h(etat.email) + '"></label>' +
              '<label>Mot de passe<input type="password" name="mdp" autocomplete="current-password" required>' + oeil() + "</label>" +
              '<button type="button" class="fi-lk" id="fi-oubli">Mot de passe oublié ?</button>' +
              '<p class="fi-msg" role="alert"></p><button class="fi-go" type="submit">Me connecter et continuer</button></form>') +
          (cadeau ? '<p class="fi-fine" style="margin-top:14px">Le compte est obligatoire pour l’offre de bienvenue à 0,50 €. Sans compte, retirez-la du panier pour commander le reste.</p>' : '<div class="fi-guest"><button type="button" id="fi-inv">Continuer sans compte</button><small>Vous pourrez créer votre compte après : votre commande s’y rangera toute seule.</small></div>') +
          '<div class="fi-trust"><span>🔒 Paiement sécurisé Stripe</span><span>💳 1 fois ou 3-4 fois avec Klarna ou Scalapay</span><span>↩️ 14 jours pour changer d’avis</span></div></div>';
        el.querySelectorAll("[data-o]").forEach(function (b) { b.onclick = function () { var e = el.querySelector("input[type=email]"); if (e) etat.email = e.value.trim(); etat.onglet = b.dataset.o; choix(); }; });
        if (el.querySelector("#fi-inv")) el.querySelector("#fi-inv").onclick = function () { try { sessionStorage.setItem(G, "1"); } catch (e) {} el.innerHTML = '<p class="fi-fine" style="padding:30px 0">Chargement du paiement sécurisé…</p>'; bandeau(el, null, o.barre); fini(null); };
        brancheOeil();
        if (ins) form("fi-ins", function (d) {
          if (!d.prenom) throw new Error("Comment doit-on vous appeler ? Indiquez votre prénom.");
          etat.email = d.email;
          var pp = window.FOYO_PARRAIN && window.FOYO_PARRAIN(); if (pp) d.parrain = pp.code;
          return appel("inscription", d).then(code, function (e) {
            if (e.status === 409) { etat.onglet = "cnx"; choix(); var m = el.querySelector(".fi-msg"); m.className = "fi-msg ok"; m.textContent = "Vous avez déjà un compte avec cette adresse. Connectez-vous ici."; el.querySelector("input[name=mdp]").focus(); return; }
            throw e;
          });
        });
        else {
          form("fi-cnx", function (d) { etat.email = d.email; return appel("connexion", d).then(function (j) { if (j.etape === "code") return code(); ok(j); }); });
          el.querySelector("#fi-oubli").onclick = function () {
            var e = el.querySelector("input[type=email]").value.trim(), m = el.querySelector(".fi-msg");
            if (!e) { m.className = "fi-msg"; m.textContent = "Indiquez d’abord votre e-mail, on vous envoie le lien."; return; }
            appel("oubli", { email: e }).then(function () { m.className = "fi-msg ok"; m.textContent = "C’est envoyé ! Le lien arrive dans votre boîte (valable 1 heure). Vous pouvez aussi continuer sans compte."; }, function (x) { m.className = "fi-msg"; m.textContent = x.message; });
          };
        }
        var p = el.querySelector("input"); if (p && window.innerWidth > 640) p.focus();
      }
      function code() {
        el.innerHTML = '<div class="fi">' + etapes(0) + "<h2>Vérifiez vos e-mails 📬</h2>" +
          '<p class="fi-sub">Nous avons envoyé un code à 6 chiffres à <b>' + h(etat.email) + "</b>. Il arrive en quelques secondes (pensez à jeter un œil aux spams, on ne vexe personne).</p>" +
          '<form id="fi-code" novalidate><label>Code reçu<input class="fi-otp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required placeholder="••••••"></label>' +
          '<p class="fi-msg" role="alert"></p><button class="fi-go" type="submit">Valider et passer au paiement</button></form>' +
          '<p style="display:flex;gap:16px;justify-content:center;margin:14px 0 0"><button type="button" class="fi-lk" id="fi-renv">Renvoyer le code</button><button type="button" class="fi-lk" id="fi-mod">Modifier l’e-mail</button></p>' +
          '<div class="fi-trust"><span>🔒 Paiement sécurisé Stripe</span><span>↩️ 14 jours pour changer d’avis</span></div></div>';
        var f = form("fi-code", function (d) { return appel("verifier", { email: etat.email, code: d.code }).then(function (j) { j.nouveau = true; ok(j); }); });
        var i = f.querySelector("input"); i.focus();
        i.oninput = function () { i.value = i.value.replace(/\D/g, "").slice(0, 6); if (i.value.length === 6) f.requestSubmit ? f.requestSubmit() : f.onsubmit(new Event("submit")); };
        el.querySelector("#fi-renv").onclick = function () { var m = f.querySelector(".fi-msg"); appel("code", { email: etat.email }).then(function () { m.className = "fi-msg ok"; m.textContent = "Nouveau code envoyé. Le précédent ne marche plus."; }, function (x) { m.className = "fi-msg"; m.textContent = x.message; }); };
        el.querySelector("#fi-mod").onclick = function () { etat.onglet = "ins"; choix(); };
      }
      choix();
    });
  };
})();
