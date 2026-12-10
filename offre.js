/* Pop-up « Offre spéciale » (chargé par compte.js sur toutes les pages publiques).
   Pour l'arrêter : ACTIF = false. Pour changer d'offre : modifier O.
   S'affiche après quelques secondes, jamais par-dessus une autre fenêtre (intro, sapin, paiement),
   une fois par visite ; après « Non merci », pas avant 2 jours. */
(function () {
  var ACTIF = true;
  var O = {
    url: "/meubles/friteuse-8l-duo/",
    img: "/img/meubles/sm/friteuse-8l-duo-1.webp",
    badge: "1 achetée = 1 offerte",
    titre: "2 friteuses sans huile. Le prix d’une.",
    texte: "8 litres, 12 programmes, fenêtre de cuisson. Une pour vous, une à offrir à Noël.",
    prix: "109 €", sous: "les deux · ou 4 × 27,25 € sans frais",
    cta: "Voir l’offre spéciale"
  };
  var KS = "fy-offre-vu", KL = "fy-offre-non", p = location.pathname;
  if (!ACTIF || p.indexOf(O.url) === 0 || /^\/(gestion|vendre\/admin|compte|suivi)\//.test(p) || /paiement/.test(location.hash)) return;
  try {
    if (sessionStorage.getItem(KS)) return;
    var non = +localStorage.getItem(KL) || 0; if (Date.now() - non < 2 * 864e5) return;
  } catch (e) {}

  var css = document.createElement("style");
  css.textContent =
    "#fy-offre{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(16,26,44,.55);opacity:0;transition:opacity .3s;font-family:inherit}" +
    "#fy-offre.on{opacity:1}#fy-offre .fo-b{position:relative;width:100%;max-width:440px;background:#FBF3E8;color:#101A2C;border-radius:24px;overflow:hidden;box-shadow:0 24px 60px rgba(16,26,44,.35);transform:translateY(16px);transition:transform .3s}" +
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
    "body:has(#fy-offre) .fy-hint{visibility:hidden}" +
    "@media (max-width:640px){#fy-offre{align-items:flex-end;padding:0}#fy-offre .fo-b{max-width:none;border-radius:22px 22px 0 0;padding-bottom:env(safe-area-inset-bottom)}#fy-offre .fo-ph{aspect-ratio:auto;height:190px}#fy-offre h2{font-size:23px}#fy-offre .fo-p{margin:10px 0 14px}}";

  function libre() {
    var de = document.documentElement, b = document.body;
    if (!b || de.style.overflow === "hidden" || b.style.overflow === "hidden") return false;
    if (/paiement/.test(location.hash)) return false;
    var ov = document.querySelectorAll("[aria-modal=true],dialog[open]");
    for (var i = 0; i < ov.length; i++) { var r = ov[i].getBoundingClientRect(); if (!ov[i].hidden && r.width && r.height && getComputedStyle(ov[i]).display !== "none" && getComputedStyle(ov[i]).visibility !== "hidden" && +getComputedStyle(ov[i]).opacity > 0.05) return false; }
    return true;
  }

  function montre() {
    try { sessionStorage.setItem(KS, "1"); } catch (e) {}
    document.head.appendChild(css);
    var d = document.createElement("div"); d.id = "fy-offre";
    d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "fo-h");
    d.innerHTML = '<div class="fo-b"><div class="fo-ph"><img src="' + O.img + '" alt="" width="600" height="600"><span class="fo-st">🎁 ' + O.badge + '</span>' +
      '<button type="button" class="fo-x" aria-label="Fermer">×</button></div><div class="fo-t"><p class="fo-k">Offre spéciale</p>' +
      '<h2 id="fo-h">' + O.titre + '</h2><p class="fo-d">' + O.texte + '</p><p class="fo-p"><b>' + O.prix + '</b><span>' + O.sous + '</span></p>' +
      '<a class="fo-go" href="' + O.url + '">' + O.cta + '</a><button type="button" class="fo-no">Non merci</button></div></div>';
    var prec = document.activeElement;
    function ferme(refus) {
      if (refus) { try { localStorage.setItem(KL, String(Date.now())); } catch (e) {} }
      d.classList.remove("on"); document.removeEventListener("keydown", esc);
      setTimeout(function () { d.remove(); document.dispatchEvent(new Event("fy-offre-ferme")); }, 300);
      if (prec && prec.focus) try { prec.focus({ preventScroll: true }); } catch (e) {}
    }
    function esc(e) { if (e.key === "Escape") ferme(true); }
    d.querySelector(".fo-x").onclick = function () { ferme(true); };
    d.querySelector(".fo-no").onclick = function () { ferme(true); };
    d.onclick = function (e) { if (e.target === d) ferme(true); };
    document.addEventListener("keydown", esc);
    document.body.appendChild(d);
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add("on"); }); });
    var bx = d.querySelector(".fo-b"); bx.tabIndex = -1; bx.style.outline = "none"; bx.focus({ preventScroll: true });
  }

  /* Attend 4 s, puis qu'aucune autre fenêtre ne soit ouverte (au plus 2 minutes) */
  var essais = 0;
  function tente() { if (document.getElementById("fy-offre")) return; if (libre()) montre(); else if (++essais < 120) setTimeout(tente, 1000); }
  setTimeout(tente, 4000);
})();
