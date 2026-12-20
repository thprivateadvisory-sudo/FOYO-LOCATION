/* Compte à rebours des offres limitées (« 50 € offerts »). Date de fin réelle, la même pour tout le monde :
   elle vient de "fin" dans seo/meubles.json. Chaque élément [data-fin] affiche le temps restant ;
   à l'échéance, le compteur disparaît (repasser les prix à l'ancien tarif dans seo/meubles.json). */
(function () {
  var E = document.querySelectorAll("[data-fin]"); if (!E.length) return;
  var d2 = function (n) { return (n < 10 ? "0" : "") + n; };
  function tic() {
    var now = Date.now();
    E.forEach(function (e) {
      var r = Math.floor((Date.parse(e.getAttribute("data-fin")) - now) / 1000);
      if (r <= 0) { e.hidden = true; return; }
      var j = Math.floor(r / 86400), h = Math.floor(r % 86400 / 3600), m = Math.floor(r % 3600 / 60), s = r % 60, t = e.querySelector("[data-t]") || e;
      if (e.hasAttribute("data-court")) t.textContent = j ? "Plus que " + j + " j " + d2(h) + " h" : "Plus que " + d2(h) + ":" + d2(m) + ":" + d2(s);
      else t.innerHTML = (j ? "<b>" + j + "</b><i>jour" + (j > 1 ? "s" : "") + "</i>" : "") + "<b>" + d2(h) + "</b><i>h</i><b>" + d2(m) + "</b><i>min</i><b>" + d2(s) + "</b><i>s</i>";
      e.hidden = false;
    });
  }
  tic(); setInterval(tic, 1000);
})();
