/* Avis clients Foyo : uniquement des avis de clients livrés, publiés depuis /gestion/ (service foyo-paiement, GET /avis/publics).
   - [data-avis-top]      : bandeau d'accueil (note moyenne + dernier avis)
   - #avis / #avisG / #avisMoy : section « Ils ont reçu leur commande » de l'accueil
   - [data-avis-produit="Nom exact du produit"] : avis d'un produit (fiche produit)
   - cartes produit (article.prod h3) : étoiles sous le nom quand le produit a des avis */
(function () {
  var API = "https://foyo-paiement.muddy-fog-dddb.workers.dev";
  if (!window.fetch) return;
  var esc = function (x) { return String(x == null ? "" : x).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var et = function (n) { n = Math.max(0, Math.min(5, Math.round(n))); return '<span class="av-s" aria-label="' + n + ' sur 5">' + "★".repeat(n) + "<i>" + "★".repeat(5 - n) + "</i></span>"; };
  var moy = function (L) { return Math.round(L.reduce(function (t, a) { return t + a.note; }, 0) / L.length * 10) / 10; };
  var fr = function (x) { return String(x).replace(".", ","); };
  var quand = function (d) { try { return new Date(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); } catch (e) { return ""; } };
  var norm = function (s) { return String(s || "").replace(/\s+/g, " ").trim().toLowerCase(); };
  var photos = function (a) {
    var P = (a.photos || [a.photo]).filter(function (p) { return /^\/img\/avis\/[\w.-]+$/.test(p || "") || /^\/avis\/photo\/[\w-]+$/.test(String(p || "").replace(API, "")); });
    return P.length ? '<div class="av-phs">' + P.map(function (p, i) { return '<a class="av-ph" href="' + esc(p) + '" target="_blank" rel="noopener"><img src="' + esc(p) + '" alt="Photo ' + (i + 1) + " envoyée par " + esc(a.nom) + '" loading="lazy" decoding="async"></a>'; }).join("") + "</div>" : "";
  };
  var carte = function (a, avecProduit) {
    return '<figure class="av-c">' + et(a.note) + (a.commentaire ? "<blockquote>" + esc(a.commentaire) + "</blockquote>" : "") +
      photos(a) +
      "<figcaption><b>" + esc(a.nom) + "</b>" + (a.ville ? ", " + esc(a.ville) : "") + '<span class="av-v">✓ Achat vérifié</span><br>' +
      (avecProduit && a.produit ? esc(a.produit) + " · " : "") + esc(quand(a.date)) + "</figcaption></figure>";
  };
  var css = document.createElement("style");
  css.textContent =
    ".av-s{color:#FFB400;letter-spacing:2px;line-height:1;white-space:nowrap}.av-s i{color:#D9D4CC;font-style:normal}" +
    ".av-c{background:#fff;border:1px solid #E7E1D8;border-radius:12px;padding:18px;display:grid;gap:8px;align-content:start;margin:0;min-width:0}" +
    ".av-c .av-s{font-size:18px}.av-c blockquote{margin:0;color:#101A2C;white-space:pre-line;overflow-wrap:anywhere}.av-c figcaption{font-size:14px;color:#5B6475}.av-c figcaption b{color:#101A2C}" +
    ".av-phs{display:flex;gap:8px;flex-wrap:wrap}.av-ph{display:block;width:calc(50% - 4px);max-width:200px}.av-phs .av-ph:only-child{width:100%;max-width:260px}.av-ph img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:10px;border:1px solid #E7E1D8}" +
    ".av-v{display:inline-block;margin-left:8px;font-size:12px;font-weight:700;color:#1E7B4C}" +
    ".av-top{background:#FFF8E6;border-bottom:1px solid #F1E3BF;color:#101A2C}.av-top .wrap{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding-top:12px;padding-bottom:12px;font-size:15px}" +
    ".av-top .av-s{font-size:18px}.av-top b{font-weight:800}.av-top q{font-style:italic;color:#38404F;min-width:0;overflow-wrap:anywhere}.av-top a{font-weight:700;color:#1A3BD1;white-space:nowrap}" +
    ".av-top small{display:block;width:100%;color:#5B6475;font-size:13px}" +
    ".av-q{margin:4px 0 0;font-size:13px;font-style:italic;color:#38404F;overflow-wrap:anywhere}.av-q .av-v{font-style:normal;margin-left:4px}" +
    ".av-mini{display:flex;align-items:center;gap:6px;font-size:13px;color:#5B6475;margin-top:4px}.av-mini .av-s{font-size:14px;letter-spacing:1px}" +
    ".av-prod{margin-top:28px}.av-prod h2{font-size:22px;margin:0 0 6px}.av-prod .av-sum{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 14px}.av-prod .av-g{display:grid;gap:12px}";
  document.head.appendChild(css);

  fetch(API + "/avis/publics").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var L = d && d.avis || [];
    if (!L.length) return;
    var n = d.n || L.length, m = d.moyenne || moy(L);
    var parProduit = function (nom) { var k = norm(nom); return L.filter(function (a) { return String(a.produit || "").split(", ").some(function (p) { return norm(p) === k; }) || norm(a.produit) === k; }); };

    /* Bandeau d'accueil */
    document.querySelectorAll("[data-avis-top]").forEach(function (el) {
      var a = L.filter(function (x) { return photos(x); })[0] || L[0]; /* un avis avec photo d’abord : c’est le plus parlant */
      el.innerHTML = '<div class="wrap">' + et(m) + " <b>" + fr(m) + "/5</b> · " + n + " avis client" + (n > 1 ? "s" : "") +
        (a.commentaire ? " <q>" + esc(a.commentaire.length > 90 ? a.commentaire.slice(0, 88) + "…" : a.commentaire) + "</q> — " + esc(a.nom) : "") +
        ' <a href="/#avis">Lire les avis</a><small>Écrits par nos clients, après la livraison. Pas par nous : on se serait mis 6 sur 5.</small></div>';
      el.hidden = false;
    });

    /* Section de l'accueil */
    var g = document.getElementById("avisG"), sec = document.getElementById("avis");
    if (g && sec) {
      g.innerHTML = L.slice(0, 9).map(function (a) { return carte(a, true); }).join("");
      var mo = document.getElementById("avisMoy");
      if (mo) mo.innerHTML = '<span class="avis-m">' + et(m) + " " + fr(m) + "/5</span> · " + n + " avis de client" + (n > 1 ? "s" : "") + " livré" + (n > 1 ? "s" : "") + ".";
      sec.hidden = false;
    }

    /* Fiche produit */
    document.querySelectorAll("[data-avis-produit]").forEach(function (el) {
      var P = parProduit(el.getAttribute("data-avis-produit"));
      if (!P.length) return;
      var pm = moy(P);
      var h = "<h2>Avis clients</h2><p class=\"av-sum\">" + et(pm) + " " + fr(pm) + "/5 · " + P.length + " avis</p><div class=\"av-g\">" + P.map(function (a) { return carte(a, false); }).join("") + "</div>";
      el.innerHTML = el.tagName === "SECTION" ? '<div class="wrap">' + h + "</div>" : h;
      el.classList.add("av-prod"); el.hidden = false;
    });
    document.querySelectorAll("[data-avis-note]").forEach(function (el) {
      var P = parProduit(el.getAttribute("data-avis-note"));
      if (!P.length) return;
      el.innerHTML = '<a class="av-mini" href="#avis-produit">' + et(moy(P)) + " " + fr(moy(P)) + "/5 · " + P.length + " avis</a>"; el.hidden = false;
    });

    /* Étoiles sur les cartes produit (y compris celles affichées plus tard) */
    var deco = function (root) {
      (root.querySelectorAll ? root : document).querySelectorAll("article.prod h3").forEach(function (h) {
        if (h.getAttribute("data-av")) return; h.setAttribute("data-av", "1");
        var P = parProduit(h.textContent);
        if (!P.length) return;
        var s = document.createElement("div"); s.className = "av-mini";
        s.innerHTML = et(moy(P)) + " " + fr(moy(P)) + "/5 · " + P.length + " avis";
        h.insertAdjacentElement("afterend", s);
        var q = P.filter(function (a) { return a.commentaire; })[0];
        if (q) { var c = document.createElement("p"); c.className = "av-q";
          c.innerHTML = "« " + esc(q.commentaire.length > 80 ? q.commentaire.slice(0, 78) + "…" : q.commentaire) + " » — " + esc(q.nom) + ' <span class="av-v">✓ Achat vérifié</span>';
          s.insertAdjacentElement("afterend", c); }
      });
    };
    deco(document);
    if (window.MutationObserver) new MutationObserver(function (ms) { ms.forEach(function (x) { x.addedNodes.forEach(function (nd) { if (nd.nodeType === 1) deco(nd.parentNode || document); }); }); })
      .observe(document.body, { childList: true, subtree: true });
  }).catch(function () {});
})();
