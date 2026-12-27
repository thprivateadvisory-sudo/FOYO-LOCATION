/* Filtres de la sélection (accueil et /meubles/) */
(function () {
  if (window.fyVitrine) return; window.fyVitrine = 1;
  document.querySelectorAll(".vt").forEach(function (v) {
    var B = v.querySelectorAll(".vt-f button"), C = v.querySelectorAll(".vt-c"), m = v.querySelector(".vt-m"), tout = !m;
    function montre(g) {
      B.forEach(function (b) { var on = b.dataset.g === g; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      C.forEach(function (c) { c.hidden = g ? (" " + c.dataset.g + " ").indexOf(" " + g + " ") < 0 : !tout && c.hasAttribute("data-plus"); });
      if (m) m.hidden = !!g || tout;
    }
    B.forEach(function (b) { b.addEventListener("click", function () { montre(b.dataset.g); }); });
    if (m) m.addEventListener("click", function () { tout = true; montre(""); });
  });
})();
