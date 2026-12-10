/* Compte client Foyo, sur toutes les pages : lien « Mon compte » dans l'en-tête, rappel de l'offre de bienvenue,
   et window.FOYO_AUTH() pour que le paiement sache qui est connecté (e-mail prérempli, remise appliquée). */
(function () {
  var K = "foyo-compte", c = null;
  try { c = JSON.parse(localStorage.getItem(K) || "null"); } catch (e) {}
  window.FOYO_AUTH = function () { return c && c.jeton ? { Authorization: "Bearer " + c.jeton } : {}; };

  function css(t) { var s = document.createElement("style"); s.textContent = t; document.head.appendChild(s); }
  css(".fy-acct{display:inline-flex;align-items:center;gap:6px;font-weight:700;white-space:nowrap}" +
    ".fy-acct svg{flex:none}.fy-acct .fy-pill{background:#FFC93C;color:#101A2C;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:800}" +
    ".fy-hint{position:fixed;left:16px;bottom:16px;z-index:60;max-width:330px;background:#101A2C;color:#fff;border-radius:16px;padding:14px 40px 14px 16px;font-size:14px;line-height:1.45;box-shadow:0 10px 30px rgba(16,26,44,.25)}" +
    ".fy-hint b{color:#FFC93C}.fy-hint a{color:#fff;font-weight:800}.fy-hint button{position:absolute;top:8px;right:8px;background:none;border:0;color:#fff;font-size:20px;cursor:pointer;line-height:1}" +
    "@media (max-width:1400px){.top .fy-acct .fy-pill{display:none}}@media (max-width:1240px){.fy-acct .fy-pill{display:none}}" +
    "@media (max-width:640px){.fy-hint{left:10px;right:10px;bottom:76px;max-width:none}.fy-acct .fy-txt{display:none}.top nav a.fy-acct{display:inline-flex!important;padding:8px}.top .fy-acct .fy-pill,.fy-acct .fy-pill{display:inline-block}}");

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
    var d = document.createElement("div"); d.className = "fy-hint"; d.setAttribute("role", "status");
    if (c && c.jeton) { if (!c.offre) return; d.innerHTML = "🎁 " + (c.prenom ? c.prenom.replace(/[<>&]/g, "") + ", vos" : "Vos") + " <b>15 € offerts</b> s’appliquent tout seuls au paiement dès 150 €."; }
    else d.innerHTML = "🎁 <b>15 € offerts</b> sur votre commande dès 150 € en créant votre compte. <a href=\"/compte/?inscription=1\">C’est par ici</a> (20 secondes, montre en main).";
    var x = document.createElement("button"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.textContent = "×";
    x.onclick = function () { d.remove(); try { sessionStorage.setItem("fy-hint", "1"); } catch (e) {} };
    d.appendChild(x); setTimeout(function () { document.body.appendChild(d); }, 2500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { pose(); rappel(); }); else { pose(); rappel(); }
})();
