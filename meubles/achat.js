/* Achat d'un meuble sans quitter le site : paiement Stripe intégré (service foyo-paiement).
   Sans service configuré, le bouton ouvre le lien de paiement Stripe du meuble. */
(function () {
  var P = window.FOYO_PAY || {}, ck = null;
  var box = document.getElementById("mbCk"), pay = document.getElementById("mbPay");
  var main = document.getElementById("mbMain");
  document.querySelectorAll(".mb-thumbs button").forEach(function (b) {
    b.addEventListener("click", function () {
      var f = b.dataset.src; main.srcset = f.replace("/img/meubles/", "/img/meubles/sm/") + " 600w, " + f + " 1200w"; main.src = f;
      document.querySelectorAll(".mb-thumbs button").forEach(function (x) { x.classList.toggle("on", x === b); });
    });
  });
  function load(src) { return new Promise(function (ok, ko) { if (window.Stripe) return ok(); var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  function close() { var fb = document.getElementById("fi-bar"); if (fb) fb.remove(); box.hidden = true; document.body.style.overflow = ""; if (ck) { try { ck.destroy(); } catch (e) {} ck = null; } pay.innerHTML = '<p class="mb-load">Chargement du paiement sécurisé…</p>'; }
  function fail(link) {
    pay.innerHTML = '<p class="mb-err">Le paiement intégré ne répond pas pour le moment.</p>' +
      (link ? '<a class="mb-btn" href="' + link + '">Payer sur la page sécurisée Stripe</a>' : '<a class="mb-btn" href="mailto:contact@chezfoyo.fr">Nous écrire</a>');
  }
  function buy(btn) {
    var id = btn.dataset.id, link = btn.dataset.link;
    try { sessionStorage.removeItem("foyo_paye_panier"); } catch (e) {} /* achat direct : le panier reste tel quel */
    if (!(P.api && P.pk)) { if (link) location.href = link; else location.href = "mailto:contact@chezfoyo.fr?subject=" + encodeURIComponent("Commande : " + document.title.split(" : ")[0]); return; }
    box.hidden = false; document.body.style.overflow = "hidden";
    var stripeJs = load("https://js.stripe.com/v3/");
    var ident = window.FOYO_IDENTIFIER ? window.FOYO_IDENTIFIER({ el: pay, total: Number(btn.dataset.price) || 0 }) : Promise.resolve();
    ident.then(function () { if (box.hidden) return; return Promise.all([stripeJs, fetch(P.api + "/session", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, window.FOYO_AUTH ? window.FOYO_AUTH() : {}), body: JSON.stringify({ items: [{ id: id }] }) }).then(function (r) { return r.json(); })])
      .then(function (a) {
        var j = a[1]; if (!j.clientSecret) throw new Error(j.error || "session");
        var s = window.Stripe(P.pk), f = (s.createEmbeddedCheckoutPage || s.initEmbeddedCheckout).bind(s);
        return f({ fetchClientSecret: function () { return Promise.resolve(j.clientSecret); } });
      })
      .then(function (c) { if (box.hidden) { c.destroy(); return; } ck = c; pay.innerHTML = ""; c.mount("#mbPay"); })
      .catch(function () { fail(link); }); });
  }
  var main_btn = document.querySelector(".mb-buy");
  if (main_btn) main_btn.addEventListener("click", function () { buy(main_btn); });
  document.querySelectorAll("[data-buyproxy]").forEach(function (b) { b.addEventListener("click", function () { buy(main_btn); }); });
  if (box) {
    box.querySelector(".mb-x").addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });
  }
  /* barre d'achat mobile : visible quand le bouton principal sort de l'écran */
  var bar = document.querySelector(".mb-bar");
  if (bar && main_btn) { var tick = function () { bar.classList.toggle("on", main_btn.getBoundingClientRect().bottom < 0); };
    addEventListener("scroll", tick, { passive: true }); tick(); }
})();
