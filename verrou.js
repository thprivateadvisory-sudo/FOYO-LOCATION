/* Verrou temporaire du site (rideau, pas une vraie sécurité : GitHub Pages n'a pas de serveur).
   POUR OUVRIR LE SITE À TOUT LE MONDE : remplacez "true" par "false" ci-dessous. */
(function () {
  var ACTIF = false;
  if (!ACTIF) return;
  var H = "78388ccbf3f76dd82dcc2d9b4ebb7f75549f61647cb49bc488bd4f683330c2b4", K = "foyo-acces";
  try { if (localStorage.getItem(K) === H) return; } catch (e) {}
  var d = document.documentElement; d.style.visibility = "hidden"; d.style.overflow = "hidden";
  function hex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function show() {
    var o = document.createElement("div");
    o.setAttribute("style", "visibility:visible;position:fixed;inset:0;z-index:2147483647;background:#F3F4F7;display:grid;place-items:center;padding:16px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#101A2C");
    o.innerHTML = '<form style="background:#fff;border:1px solid #DFE2E9;border-radius:16px;padding:32px 24px;width:100%;max-width:380px;text-align:center;box-shadow:0 12px 30px rgba(16,26,44,.08)">' +
      '<img src="/img/logo-foyo.png" alt="Foyo" width="90" height="40" style="display:block;height:40px;width:auto;margin:0 auto 18px">' +
      '<h1 style="font-size:22px;margin:0 0 6px">Site en préparation</h1><p style="margin:0 0 20px;color:#3C475C;font-size:15px">Foyo ouvre très bientôt. Accès réservé.</p>' +
      '<input type="password" autocomplete="current-password" placeholder="Mot de passe" aria-label="Mot de passe" required style="font:inherit;width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #DFE2E9;border-radius:10px;margin-bottom:12px">' +
      '<button type="submit" style="font:inherit;font-weight:700;width:100%;padding:12px;border:0;border-radius:999px;background:#183BCC;color:#fff;cursor:pointer">Entrer</button>' +
      '<p role="alert" style="color:#B42318;font-size:14px;margin:12px 0 0;min-height:1em"></p></form>';
    document.body.appendChild(o);
    var f = o.querySelector("form"), i = o.querySelector("input"), m = o.querySelector("[role=alert]");
    i.focus();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      crypto.subtle.digest("SHA-256", new TextEncoder().encode("foyo-verrou:" + i.value)).then(function (b) {
        if (hex(b) !== H) { m.textContent = "Mot de passe incorrect."; i.select(); return; }
        try { localStorage.setItem(K, H); } catch (e) {}
        o.remove(); d.style.visibility = ""; d.style.overflow = "";
      });
    });
  }
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
})();
