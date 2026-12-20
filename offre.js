/* Pop-up « Offre spéciale » (chargé par compte.js sur toutes les pages publiques).
   Pour l'arrêter : ACTIF = false. Pour changer d'offre : modifier O.
   S'affiche après quelques secondes, jamais par-dessus une autre fenêtre (intro, sapin, paiement),
   Après un premier « Non merci », une relance avec une blague quelques secondes plus tard
   (même sur la page suivante) ; si le client refuse encore, plus rien pendant 2 jours. */
(function () {
  var ACTIF = true;
  var O = {
    url: "/meubles/friteuse-8l-duo/",
    img: "/img/meubles/sm/friteuse-8l-duo-1.webp",
    badge: "1 achetée = 1 offerte",
    titre: "2 friteuses sans huile. Le prix d’une.",
    texte: "8 litres, 12 programmes, fenêtre de cuisson. Une pour vous, une à offrir à Noël.",
    prix: "109 €", sous: "les deux · ou 4 × 27,25 € sans frais",
    cta: "Voir l’offre spéciale",
    /* La relance, une seule fois */
    r: {
      badge: "Toujours 1 achetée = 1 offerte",
      kick: "Attendez… 🍗",
      titre: "Quelqu’un a dit poulet rôti\u202f?",
      texte: "Vous avez dit non. Votre estomac, lui, a dit oui. On l’a entendu d’ici. Deux friteuses, et la deuxième est offerte\u202f: elle n’a rien demandé à personne.",
      cta: "Bon, d’accord, je regarde",
      non: "Non, je suis team salade",
      fin: "Promis, on ne vous embête plus."
    }
  };
  /* Visiteur qui n'a jamais commandé (window.FOYO_NOUVEAU, compte.js) : on lui montre l'offre de bienvenue à 0,50 € à la place */
  var OB = {
    url: "/offre-bienvenue/",
    img: "/img/cadeaux/sm/cadeau-mousseur.webp",
    badge: "Nouveau client",
    titre: "Votre premier achat à 0,50\u202f€. Livraison offerte.",
    texte: "Mousseur à lait, guirlande LED, crochets, patins ou attaches-câbles : choisissez-en un, on vous l’envoie pour 50 centimes.",
    prix: "0,50 €", sous: "livré chez vous · 1 par client, 1re commande",
    cta: "Je choisis mon produit",
    r: {
      badge: "Toujours 0,50 €",
      kick: "Attendez… ☕",
      titre: "Vous avez dit non à un cappuccino à 50 centimes\u202f?",
      texte: "On ne juge pas. Enfin, un peu. Le mousseur, la guirlande et les autres sont toujours à 0,50 €, livrés, pour votre première commande.",
      cta: "Bon, d’accord, je regarde",
      non: "Non, je bois mon café noir",
      fin: "Promis, on ne vous embête plus."
    }
  };
  if (window.FOYO_NOUVEAU && window.FOYO_NOUVEAU()) O = OB;
  /* 50 € offerts sur le Lit coffre Douceur et le Pack Studio, jusqu'à une date réelle (la même que "fin" dans seo/meubles.json) :
     prioritaire sur les deux autres offres tant qu'elle dure, avec compte à rebours. Après la date, retour automatique aux offres ci-dessus. */
  var O50 = {
    fin: "2026-12-31T23:59:59+01:00",
    url: "/meubles/lit-douceur/",
    img: "/img/meubles/sm/lit-douceur-1.webp",
    badge: "50 € offerts",
    titre: "50\u202f€ offerts sur le lit coffre Douceur.",
    texte: "Tête de lit bouclée, coffre géant hydraulique, livré en 3 à 7 jours. Même offre sur le Pack Studio Tout-en-un\u202f: 949\u202f€ au lieu de 999\u202f€.",
    prix: "549 €", sous: "au lieu de <s>599 €</s> · ou 4 × 137,25 € sans frais",
    cta: "J’en profite",
    r: {
      badge: "Toujours 50 € offerts",
      kick: "Attendez… 😴",
      titre: "50\u202f€, c’est un matelas de moins à payer… presque.",
      texte: "Vous avez dit non, mais votre dos a levé la main. Le lit Douceur est à 549\u202f€ au lieu de 599\u202f€, et le compte à rebours, lui, ne dort pas.",
      cta: "Bon, d’accord, je regarde",
      non: "Non, je dors sur le canapé",
      fin: "Promis, on ne vous embête plus."
    }
  };
  if (Date.now() < Date.parse(O50.fin)) O = O50;
  var KS = "fy-offre-vu", KL = "fy-offre-non", p = location.pathname;
  if (O === O50 && p.indexOf("/meubles/pack-studio/") === 0) return;
  if (!ACTIF || p.indexOf(O.url) === 0 || /^\/(gestion|vendre\/admin|compte|suivi)\//.test(p) || /paiement/.test(location.hash)) return;
  /* sessionStorage KS : "1" déjà montré · "relance:<heure>" refusé une fois · "fini" */
  var st = "", attente = 4000, relance = false;
  try {
    st = sessionStorage.getItem(KS) || "";
    if (st.indexOf("relance:") === 0) { relance = true; attente = Math.max(2500, 7000 - (Date.now() - +st.slice(8))); }
    else if (st) return;
    else { var non = +localStorage.getItem(KL) || 0; if (Date.now() - non < 2 * 864e5) return; }
  } catch (e) { return; }
  function note(v) { try { sessionStorage.setItem(KS, v); } catch (e) {} }

  var css = document.createElement("style");
  css.textContent =
    "#fy-offre{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(16,26,44,.55);opacity:0;transition:opacity .3s;font-family:inherit}" +
    "#fy-offre.on{opacity:1}#fy-offre .fo-b{position:relative;width:100%;max-width:440px;max-height:calc(100dvh - 32px);overflow-y:auto;overscroll-behavior:contain;background:#FBF3E8;color:#101A2C;border-radius:24px;overflow:hidden;box-shadow:0 24px 60px rgba(16,26,44,.35);transform:translateY(16px);transition:transform .3s}" +
    "#fy-offre.on .fo-b{transform:none}#fy-offre .fo-ph{position:relative;background:#F3EEE7;aspect-ratio:16/10;display:flex;align-items:center;justify-content:center}" +
    "#fy-offre .fo-ph img{width:78%;height:100%;object-fit:contain}" +
    "#fy-offre .fo-st{position:absolute;left:16px;top:16px;background:#FFC93C;color:#101A2C;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:.04em;padding:7px 12px;border-radius:999px;transform:rotate(-4deg)}" +
    "#fy-offre .fo-x{position:absolute;right:10px;top:10px;width:38px;height:38px;border-radius:50%;border:0;background:#fff;color:#101A2C;font-size:22px;line-height:1;cursor:pointer;box-shadow:0 4px 12px rgba(16,26,44,.15)}" +
    "#fy-offre .fo-t{padding:20px 24px 22px}#fy-offre .fo-k{font-weight:800;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#C2341B;margin:0 0 6px}" +
    "#fy-offre h2{font-size:26px;line-height:1.1;letter-spacing:-.02em;margin:0;font-weight:800}" +
    "#fy-offre .fo-d{font-size:15px;line-height:1.45;color:#3C475C;margin:8px 0 0}" +
    "#fy-offre .fo-p{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin:12px 0 16px}#fy-offre .fo-p b{font-size:34px;font-weight:800;color:#C2341B;letter-spacing:-.02em}#fy-offre .fo-p span{font-size:14px;font-weight:700}" +
    "#fy-offre .fo-go{display:block;text-align:center;background:#C2341B;color:#fff;font-weight:800;font-size:17px;padding:15px;border-radius:999px;text-decoration:none}" +
    "#fy-offre .fo-go:hover{background:#A82A14}#fy-offre .fo-no{display:block;margin:10px auto 0;background:none;border:0;color:#5D6577;font-size:14px;text-decoration:underline;cursor:pointer;font-family:inherit}" +
    "#fy-offre .fo-cd{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;background:#101A2C;color:#fff;border-radius:12px;padding:8px 10px;margin:0 0 12px;font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}#fy-offre .fo-cd b{color:#FFC93C;font-size:16px}" +
    "#fy-offre .fo-p s{opacity:.6}#fy-offre .fo-fin{text-align:center;font-size:12px;color:#8A90A0;margin:4px 0 0}" +
    "#fy-offre.rl .fo-st{background:#C2341B;color:#fff}#fy-offre.rl.on .fo-ph img{animation:foWob 1.2s ease-in-out .35s 2}" +
    "@keyframes foWob{0%,100%{transform:none}25%{transform:rotate(-3deg) scale(1.03)}75%{transform:rotate(3deg) scale(1.03)}}" +
    "@media (prefers-reduced-motion:reduce){#fy-offre,#fy-offre .fo-b{transition:none}#fy-offre.rl.on .fo-ph img{animation:none}}" +
    "body:has(#fy-offre) .fy-hint{visibility:hidden}" +
    "@media (max-width:640px){#fy-offre{align-items:flex-end;padding:0}#fy-offre .fo-b{max-width:none;border-radius:22px 22px 0 0;padding-bottom:env(safe-area-inset-bottom)}#fy-offre .fo-ph{aspect-ratio:auto;height:190px}#fy-offre h2{font-size:23px}#fy-offre .fo-p{margin:10px 0 14px}#fy-offre .fo-b{max-height:92dvh}}" +
    "@media (max-width:640px){#fy-offre .fo-st{font-size:12px;left:12px;top:12px}#fy-offre .fo-ph{padding-top:30px}}" +
    "@media (max-height:560px){#fy-offre .fo-ph{aspect-ratio:auto;height:130px}#fy-offre h2{font-size:21px}#fy-offre .fo-t{padding:14px 20px 16px}#fy-offre .fo-d{font-size:14px}#fy-offre .fo-p{margin:8px 0 10px}#fy-offre .fo-p b{font-size:28px}#fy-offre .fo-go{padding:12px}}" +
    "@media (max-height:560px) and (min-width:560px){#fy-offre .fo-b{display:flex;max-width:680px;border-radius:22px}#fy-offre .fo-ph{position:static;flex:0 0 36%;height:auto;padding-top:40px}#fy-offre .fo-ph img{width:92%;height:auto}#fy-offre .fo-st{font-size:11px;left:12px;top:12px;max-width:30%;line-height:1.25}#fy-offre .fo-t{flex:1;padding-right:56px}}" +
    "@media (max-width:640px) and (max-height:720px){#fy-offre .fo-ph{height:150px}#fy-offre h2{font-size:21px}#fy-offre .fo-d{font-size:14px;margin-top:6px}#fy-offre .fo-t{padding:14px 20px 14px}#fy-offre .fo-p{row-gap:0;margin:6px 0 10px}#fy-offre .fo-p b{font-size:28px}#fy-offre .fo-p span{font-size:13px}#fy-offre .fo-go{padding:13px}#fy-offre .fo-no{margin-top:6px}}";

  function libre() {
    var de = document.documentElement, b = document.body;
    if (!b || de.style.overflow === "hidden" || b.style.overflow === "hidden") return false;
    if (/paiement/.test(location.hash)) return false;
    var ov = document.querySelectorAll("[aria-modal=true],dialog[open]");
    for (var i = 0; i < ov.length; i++) { var r = ov[i].getBoundingClientRect(); if (!ov[i].hidden && r.width && r.height && getComputedStyle(ov[i]).display !== "none" && getComputedStyle(ov[i]).visibility !== "hidden" && +getComputedStyle(ov[i]).opacity > 0.05) return false; }
    return true;
  }

  function montre() {
    var R = relance ? O.r : null;
    note(relance ? "fini" : "1");
    if (!css.parentNode) document.head.appendChild(css);
    var d = document.createElement("div"); d.id = "fy-offre"; if (R) d.className = "rl";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "fo-h");
    d.innerHTML = '<div class="fo-b"><div class="fo-ph"><img src="' + O.img + '" alt="" width="600" height="600"><span class="fo-st">🎁 ' + (R ? R.badge : O.badge) + '</span>' +
      '<button type="button" class="fo-x" aria-label="Fermer">×</button></div><div class="fo-t"><p class="fo-k">' + (R ? R.kick : "Offre spéciale") + '</p>' +
      '<h2 id="fo-h">' + (R ? R.titre : O.titre) + '</h2><p class="fo-d">' + (R ? R.texte : O.texte) + '</p><p class="fo-p"><b>' + O.prix + '</b><span>' + O.sous + '</span></p>' + (O.fin ? '<p class="fo-cd">⏳ Fin de l’offre dans <b data-cd></b></p>' : '') +
      '<a class="fo-go" href="' + O.url + '">' + (R ? R.cta : O.cta) + '</a><button type="button" class="fo-no">' + (R ? R.non : "Non merci") + '</button>' +
      (R ? '<p class="fo-fin">' + R.fin + '</p>' : '') + '</div></div>';
    var cd = d.querySelector("[data-cd]"), tic = null;
    if (cd) { var maj = function () { var r = Math.max(0, Math.floor((Date.parse(O.fin) - Date.now()) / 1000)), z = function (n) { return (n < 10 ? "0" : "") + n; };
      cd.textContent = (r >= 86400 ? Math.floor(r / 86400) + " j " : "") + z(Math.floor(r % 86400 / 3600)) + ":" + z(Math.floor(r % 3600 / 60)) + ":" + z(r % 60); }; maj(); tic = setInterval(maj, 1000); }
    var prec = document.activeElement;
    function ferme(refus) {
      if (refus) {
        try { localStorage.setItem(KL, String(Date.now())); } catch (e) {}
        if (!R) { note("relance:" + Date.now()); relance = true; essais = 0; setTimeout(tente, 7000); }
      }
      d.classList.remove("on"); document.removeEventListener("keydown", esc); if (tic) clearInterval(tic);
      setTimeout(function () { d.remove(); document.dispatchEvent(new Event("fy-offre-ferme")); }, 300);
      if (prec && prec.focus) try { prec.focus({ preventScroll: true }); } catch (e) {}
    }
    function esc(e) { if (e.key === "Escape") ferme(true); }
    d.querySelector(".fo-x").onclick = function () { ferme(true); };
    d.querySelector(".fo-no").onclick = function () { ferme(true); };
    d.querySelector(".fo-go").onclick = function () { note("fini"); };
    d.onclick = function (e) { if (e.target === d) ferme(true); };
    document.addEventListener("keydown", esc);
    document.body.appendChild(d);
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add("on"); }); });
    var bx = d.querySelector(".fo-b"); bx.tabIndex = -1; bx.style.outline = "none"; bx.focus({ preventScroll: true });
  }

  /* Attend quelques secondes, puis qu'aucune autre fenêtre ne soit ouverte (au plus 2 minutes) */
  var essais = 0;
  function tente() { if (document.getElementById("fy-offre")) return; if (libre()) montre(); else if (++essais < 120) setTimeout(tente, 1000); }
  setTimeout(tente, attente);
})();

/* Bouton « Récupérer mon cadeau » : juste une blague (le patron), rien d'autre.
   Apparaît 3,5 s après l'arrivée sur le site, puis reste sur toutes les pages tant que le client ne l'a pas
   ouvert ou fermé ; ensuite, plus rien pendant 7 jours. Il se cache sous le pop-up d'offre et pendant un paiement,
   et se place au-dessus du rappel « 15 € » et de la barre « Je le veux ». Pour l'arrêter : CADEAU = false. */
(function () {
  var CADEAU = false, K = "fy-cadeau", KV = "fy-cadeau-vu", p = location.pathname;
  if (!CADEAU || /^\/(gestion|vendre\/admin|compte|suivi)\//.test(p)) return;
  try { if (Date.now() - (+localStorage.getItem(K) || 0) < 7 * 864e5 || sessionStorage.getItem(K)) return; } catch (e) { return; }
  var css = document.createElement("style");
  css.textContent =
    "#fy-cad{position:fixed;left:16px;bottom:calc(16px + var(--fyb,0px) + env(safe-area-inset-bottom));z-index:44;display:flex;align-items:center;gap:8px;height:48px;padding:0 8px 0 16px;background:#FFC93C;color:#101A2C;border-radius:999px;box-shadow:0 10px 26px rgba(16,26,44,.25);font:inherit;font-weight:800;font-size:15px;opacity:0;transform:translateY(20px);transition:opacity .35s,transform .35s,bottom .2s}" +
    "#fy-cad.on{opacity:1;transform:none}#fy-cad .fc-go{background:none;border:0;font:inherit;color:inherit;cursor:pointer;display:flex;align-items:center;gap:8px;padding:0;height:100%}" +
    "#fy-cad .fc-go i{font-style:normal;font-size:20px;display:inline-block}#fy-cad.on .fc-go i{animation:fcHop 2.4s ease-in-out 1s 3}" +
    "#fy-cad .fc-x{width:30px;height:30px;border-radius:50%;border:0;background:rgba(16,26,44,.12);color:#101A2C;font-size:18px;line-height:1;cursor:pointer;flex:none}" +
    "@keyframes fcHop{0%,60%,100%{transform:none}70%{transform:translateY(-5px) rotate(-12deg)}80%{transform:rotate(10deg)}90%{transform:rotate(-6deg)}}" +
    "#fy-cadc{position:fixed;left:16px;bottom:calc(16px + var(--fyb,0px) + env(safe-area-inset-bottom));z-index:46;width:340px;max-width:calc(100vw - 32px);max-height:calc(100dvh - 32px);overflow-y:auto;background:#FBF3E8;color:#101A2C;border-radius:20px;box-shadow:0 20px 50px rgba(16,26,44,.3);padding:20px 20px 18px;opacity:0;transform:translateY(16px) scale(.98);transform-origin:bottom left;transition:opacity .3s,transform .3s}" +
    "#fy-cadc.on{opacity:1;transform:none}#fy-cadc .fc-x{position:absolute;right:10px;top:10px;width:32px;height:32px;border-radius:50%;border:0;background:#fff;font-size:20px;line-height:1;cursor:pointer;box-shadow:0 3px 10px rgba(16,26,44,.12)}" +
    "#fy-cadc .fc-k{margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#C2341B}" +
    "#fy-cadc h2{margin:0 36px 6px 0;font-size:21px;line-height:1.15;font-weight:800;letter-spacing:-.01em}#fy-cadc p.fc-t{margin:0;font-size:14.5px;line-height:1.45;color:#3C475C}" +
    "#fy-cadc p.fc-t+p.fc-t{margin-top:8px}#fy-cadc .fc-ok{display:block;width:100%;margin-top:16px;background:#C2341B;color:#fff;border:0;font:inherit;font-weight:800;font-size:15.5px;padding:13px;border-radius:999px;cursor:pointer}#fy-cadc .fc-ok:hover{background:#A82A14}" +
    "@media (max-width:640px){#fy-cad{left:12px;height:44px;font-size:14px}#fy-cadc{left:12px;right:12px;width:auto;max-width:none}}" +
    "@media (max-height:640px){#fy-cadc{padding:16px 16px 14px}#fy-cadc h2{font-size:19px}#fy-cadc p.fc-t{font-size:13.5px}#fy-cadc .fc-ok{margin-top:12px;padding:12px}}" +
    "@media (prefers-reduced-motion:reduce){#fy-cad,#fy-cadc{transition:none}#fy-cad.on .fc-go i{animation:none}}";
  /* se pousse au-dessus de ce qui est fixé en bas (barre « Je le veux », rappel « 15 € ») et se cache
     quand une fenêtre est ouverte (pop-up d'offre, sapin, fiche d'achat, paiement) */
  function cale() {
    var h = 0, els = document.querySelectorAll(".mb-bar,.fy-hint"), btn = document.getElementById("fy-cad");
    for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); if (r.height && r.top < innerHeight - 4) h = Math.max(h, innerHeight - r.top); }
    document.documentElement.style.setProperty("--fyb", Math.round(h) + "px");
    if (btn) btn.style.visibility = libre() ? "" : "hidden";
  }
  function libre() {
    var de = document.documentElement, b = document.body;
    if (!b || de.style.overflow === "hidden" || b.style.overflow === "hidden" || /paiement/.test(location.hash)) return false;
    if (document.getElementById("fy-offre") || document.getElementById("fy-cadc")) return false;
    var ov = document.querySelectorAll("[aria-modal=true],dialog[open]");
    for (var i = 0; i < ov.length; i++) { var s = getComputedStyle(ov[i]), r = ov[i].getBoundingClientRect(); if (!ov[i].hidden && r.width && r.height && s.display !== "none" && s.visibility !== "hidden" && +s.opacity > 0.05) return false; }
    return true;
  }
  function fin() { try { localStorage.setItem(K, String(Date.now())); sessionStorage.setItem(K, "1"); } catch (e) {} }
  function ouvre(btn) {
    fin(); btn.remove();
    var d = document.createElement("div"); d.id = "fy-cadc"; d.setAttribute("role", "dialog"); d.setAttribute("aria-labelledby", "fc-h");
    d.innerHTML = '<button type="button" class="fc-x" aria-label="Fermer">×</button><p class="fc-k">🎁 Votre cadeau</p><h2 id="fc-h">Désolé, il n’y a pas de cadeau. 😅</h2>' +
      '<p class="fc-t">C’est notre patron qui nous a dit de faire ça. Il voulait savoir si quelqu’un cliquerait.</p>' +
      '<p class="fc-t">Vous avez cliqué. Il est ravi : il fait un petit pas de danse dans le bureau. 🕺</p>' +
      '<p class="fc-t">Allez, je retourne boire mon café. ☕</p>' +
      '<button type="button" class="fc-ok">😄 Bien joué, patron</button>';
    function ferme() { d.classList.remove("on"); document.removeEventListener("keydown", esc); setTimeout(function () { d.remove(); }, 300); }
    function esc(e) { if (e.key === "Escape") ferme(); }
    d.querySelector(".fc-x").onclick = ferme; d.querySelector(".fc-ok").onclick = ferme; document.addEventListener("keydown", esc);
    document.body.appendChild(d); requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add("on"); }); });
    d.querySelector(".fc-x").focus({ preventScroll: true });
  }
  function montre() {
    try { sessionStorage.setItem(KV, "1"); } catch (e) {}
    document.head.appendChild(css);
    addEventListener("scroll", cale, { passive: true }); addEventListener("resize", cale); setInterval(cale, 700);
    var b = document.createElement("div"); b.id = "fy-cad";
    b.innerHTML = '<button type="button" class="fc-go"><i aria-hidden="true">🎁</i>Récupérer mon cadeau</button><button type="button" class="fc-x" aria-label="Fermer">×</button>';
    b.querySelector(".fc-go").onclick = function () { ouvre(b); };
    b.querySelector(".fc-x").onclick = function () { fin(); b.classList.remove("on"); setTimeout(function () { b.remove(); }, 350); };
    document.body.appendChild(b); cale(); requestAnimationFrame(function () { requestAnimationFrame(function () { b.classList.add("on"); }); });
  }
  /* première page : après 3,5 s ; pages suivantes : tout de suite */
  var deja = false; try { deja = !!sessionStorage.getItem(KV); } catch (e) {}
  setTimeout(montre, deja ? 300 : 3500);
})();
