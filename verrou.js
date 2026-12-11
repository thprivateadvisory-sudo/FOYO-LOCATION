/* Verrou et mode maintenance du site (rideau, pas une vraie sécurité : GitHub Pages n'a pas de serveur).
   MAINTENANCE : "true" affiche « Site en maintenance » à tous les visiteurs ; "false" rouvre le site.
     Les pages déjà ouvertes chez les visiteurs se rechargent toutes seules quand la maintenance est retirée.
     L'équipe entre quand même avec le mot de passe (lien « Accès équipe »).
   ACTIF : "true" affiche « Site en préparation » (accès réservé) ; "false" ouvre le site à tout le monde. */
(function () {
  var MAINTENANCE = false;
  var ACTIF = false;
  if (!MAINTENANCE && !ACTIF) return;
  var H = "78388ccbf3f76dd82dcc2d9b4ebb7f75549f61647cb49bc488bd4f683330c2b4", K = "foyo-acces";
  try { if (localStorage.getItem(K) === H) return; } catch (e) {}
  var d = document.documentElement; d.style.visibility = "hidden"; d.style.overflow = "hidden";
  function hex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  var champ = '<input type="password" autocomplete="current-password" placeholder="Mot de passe" aria-label="Mot de passe" required style="font:inherit;width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #DFE2E9;border-radius:10px;margin-bottom:12px">' +
    '<button type="submit" style="font:inherit;font-weight:700;width:100%;padding:12px;border:0;border-radius:999px;background:#183BCC;color:#fff;cursor:pointer">Entrer</button>' +
    '<p role="alert" style="color:#B42318;font-size:14px;margin:12px 0 0;min-height:1em"></p>';
  function show() {
    var o = document.createElement("div");
    o.setAttribute("style", "visibility:visible;position:fixed;inset:0;z-index:2147483647;background:#F3F4F7;display:grid;place-items:center;padding:16px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#101A2C;overflow:auto");
    var carte = '<form style="background:#fff;border:1px solid #DFE2E9;border-radius:16px;padding:32px 24px;width:100%;max-width:420px;text-align:center;box-shadow:0 12px 30px rgba(16,26,44,.08)">' +
      '<img src="/img/logo-foyo.png" alt="Foyo" width="90" height="40" style="display:block;height:40px;width:auto;margin:0 auto 18px">';
    if (MAINTENANCE) {
      document.title = "Site en maintenance | Foyo";
      carte += '<div aria-hidden="true" style="width:56px;height:56px;margin:0 auto 14px;border-radius:50%;background:#EEF1FC;display:grid;place-items:center">' +
        '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#183BCC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div>' +
        '<h1 style="font-size:22px;margin:0 0 8px">Site en maintenance</h1>' +
        '<p style="margin:0 0 6px;color:#3C475C;font-size:15px;line-height:1.5">Nous améliorons Foyo pour vous. Le site revient dans quelques instants.</p>' +
        '<p style="margin:0 0 18px;color:#3C475C;font-size:14px;line-height:1.5">Cette page se rechargera toute seule dès que c’est terminé.</p>' +
        '<p style="margin:0;font-size:14px;color:#3C475C">Une question ? <a href="mailto:contact@chezfoyo.fr" style="color:#183BCC;font-weight:600">contact@chezfoyo.fr</a></p>' +
        '<details style="margin-top:22px;font-size:13px;color:#6B7487"><summary style="cursor:pointer;list-style:none">Accès équipe</summary><div style="margin-top:12px">' + champ + '</div></details>';
    } else {
      carte += '<h1 style="font-size:22px;margin:0 0 6px">Site en préparation</h1><p style="margin:0 0 20px;color:#3C475C;font-size:15px">Foyo ouvre très bientôt. Accès réservé.</p>' + champ;
    }
    o.innerHTML = carte + '</form>';
    document.body.appendChild(o);
    var f = o.querySelector("form"), i = o.querySelector("input"), m = o.querySelector("[role=alert]");
    if (!MAINTENANCE) i.focus();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      crypto.subtle.digest("SHA-256", new TextEncoder().encode("foyo-verrou:" + i.value)).then(function (b) {
        if (hex(b) !== H) { m.textContent = "Mot de passe incorrect."; i.select(); return; }
        try { localStorage.setItem(K, H); } catch (e) {}
        o.remove(); d.style.visibility = ""; d.style.overflow = "";
      });
    });
    if (MAINTENANCE && window.fetch) {
      /* Toutes les 30 s : si la maintenance a été retirée, on recharge la page (cache: "reload" met aussi à jour la copie du navigateur). */
      setInterval(function () {
        fetch("/verrou.js", { cache: "reload" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
          var v = /^\s*var MAINTENANCE = (true|false);/m.exec(t);
          if (v && v[1] === "false") location.reload();
        }).catch(function () {});
      }, 30000);
    }
  }
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
})();
