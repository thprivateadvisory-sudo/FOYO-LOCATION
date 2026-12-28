/* Panier partagé sur les pages statiques (meubles, pages appareils, packs).
   Chargé par compte.js. Le panier est le même que sur la page d'accueil :
   localStorage « foyo_panier » (liste d'identifiants, un par article) et, pour les meubles,
   « foyo_panier_info » (nom, prix, photo), que la page d'accueil ne connaît pas.
   Le panier s'affiche et se paie sur la page d'accueil (/#panier). */
(function () {
  if (document.getElementById("cartBtn")) return; /* page d'accueil : elle gère son propre panier */
  var K = "foyo_panier", KI = "foyo_panier_info", MAX = 20;
  function lire(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); if (Array.isArray(v)) v = v.filter(function (id) { return String(id).indexOf("cadeau-") !== 0; }); /* offre à 0,50 € terminée */ return v || d; } catch (e) { return d; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function panier() { var c = lire(K, []); return Array.isArray(c) ? c : []; }

  var css = document.createElement("style");
  css.textContent =
    ".fy-cart{display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap;text-decoration:none;color:inherit}" +
    ".fy-cart .fy-n{background:#1C4ED8;color:#fff;border-radius:4px;min-width:20px;height:20px;display:inline-grid;place-items:center;font-size:12px;padding:0 5px}" +
    ".fy-cart.bump{animation:fyb .4s ease}@keyframes fyb{40%{transform:scale(1.15)}}" +
    "@media (max-width:1060px){.top nav a.fy-cart{display:inline-flex!important}}@media (max-width:640px){.top nav a.fy-cart{display:inline-flex!important;padding:6px}.fy-cart .fy-t{display:none}}" +
    ".fy-add{width:100%;margin-top:10px;min-height:52px;border-radius:999px;border:2px solid currentColor;background:#fff;color:#101A2C;font:inherit;font-weight:800;font-size:16px;cursor:pointer}" +
    ".fy-add:hover{background:#F1F3F7}.btn.fy-add2{cursor:pointer;font:inherit;font-weight:700}" +
    ".fy-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:95;background:#101A2C;color:#fff;padding:12px 16px;border-radius:8px;font-weight:600;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.2);display:flex;gap:12px;align-items:center;max-width:calc(100vw - 24px)}" +
    ".fy-toast span{white-space:nowrap}.fy-toast a{color:#fff;font-weight:800;white-space:nowrap}@media (max-width:640px){.fy-toast{top:auto;bottom:90px;width:max-content}}";
  document.head.appendChild(css);

  var ico = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';
  function lien() {
    var a = document.querySelector(".fy-cart");
    if (!a) {
      a = document.createElement("a"); a.className = "fy-cart"; a.href = "/#panier";
      var nav = document.querySelector(".top nav"), cta = document.querySelector(".top nav .cta");
      if (!nav) return null;
      if (cta) nav.insertBefore(a, cta); else nav.appendChild(a);
    }
    var n = panier().length;
    a.innerHTML = ico + '<span class="fy-t">Panier</span><span class="fy-n">' + n + "</span>";
    a.setAttribute("aria-label", "Panier : " + n + " article" + (n > 1 ? "s" : ""));
    return a;
  }

  var tt;
  function toast(t, ok) {
    var d = document.querySelector(".fy-toast");
    if (!d) { d = document.createElement("div"); d.className = "fy-toast"; d.setAttribute("role", "status"); document.body.appendChild(d); }
    d.innerHTML = "<span></span>" + (ok ? '<a href="/#panier">Voir le panier →</a>' : "");
    d.firstChild.textContent = t; d.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { d.hidden = true; }, 4000);
  }

  /* ajoute(ids, infos) : infos = { id: {name, price, img} } pour les meubles */
  window.FOYO_PANIER_AJOUT = function (ids, infos) {
    var c = panier(), inf = lire(KI, {}), n = 0;
    ids.forEach(function (id) { if (id && c.length < MAX) { c.push(id); n++; if (infos && infos[id]) inf[id] = infos[id]; } });
    ecrire(K, c); ecrire(KI, inf);
    var a = lien(); if (a) { a.classList.remove("bump"); void a.offsetWidth; a.classList.add("bump"); }
    if (n < ids.length) toast("Panier complet : " + MAX + " articles au maximum par commande", true);
    else toast(ids.length > 1 ? ids.length + " produits ajoutés au panier" : "Ajouté au panier", true);
  };

  function bouton(cls, txt, onclick) {
    var b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = txt;
    b.addEventListener("click", onclick); return b;
  }

  function pose() {
    lien();
    /* Page d'un meuble : « Ajouter au panier » sous « Je le veux » */
    var buy = document.querySelector(".mb-buy");
    if (buy && !document.querySelector(".fy-add")) {
      var id = buy.dataset.id, h1 = document.querySelector("h1"), img = document.getElementById("mbMain");
      var info = {}; info[id] = {
        name: (h1 ? h1.textContent : document.title.split(" : ")[0]).replace(/\u00a0/g, " ").trim(),
        price: Number(buy.dataset.price) || 0,
        img: img ? img.getAttribute("src").replace("/img/meubles/", "/img/meubles/sm/") : ""
      };
      buy.parentNode.insertBefore(bouton("fy-add", "Ajouter au panier", function () { window.FOYO_PANIER_AJOUT([id], info); }), buy.nextSibling);
    }
    /* Pages appareils et packs : à côté de chaque lien « Acheter » vers le paiement */
    document.querySelectorAll('a[href^="/#paiement/"]').forEach(function (a) {
      if (a.dataset.fyAdd) return; a.dataset.fyAdd = "1";
      var ids = a.getAttribute("href").slice(11).split(",").filter(Boolean);
      var b = bouton("btn btn-line fy-add2", "Ajouter au panier", function () { window.FOYO_PANIER_AJOUT(ids); });
      a.parentNode.insertBefore(b, a.nextSibling);
    });
  }
  window.addEventListener("storage", function (e) { if (e.key === K) lien(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pose); else pose();
})();
