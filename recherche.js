/* Barre de recherche Foyo : appareils, meubles et packs, avec suggestions pendant la frappe.
   Index : /recherche.json, généré par  node seo/recherche.js  (relancé aussi par seo/generer.js).
   Ajoutée sous l'en-tête de chaque page (header.top). Aucune dépendance. */
(function () {
  "use strict";
  var top = document.querySelector("header.top");
  if (!top || top.querySelector(".fs-row")) return;
  var HOME = location.pathname === "/" || location.pathname === "/index.html";

  var css = ""
    + ".fs-row{background:var(--white,#fff);padding:0 0 10px;position:relative}"
    + "header.top.fs-on,.fs-row.fs-on{z-index:58}"
    + ".fs-in{max-width:1200px;margin:0 auto;padding:0 20px}"
    + "@media(max-width:899px){.fs-in{padding:0 16px}}"
    + ".fs{position:relative;max-width:780px;margin:0 auto;min-width:0}"
    + ".fs-box{display:flex;align-items:center;height:46px;border:2px solid var(--ink,#101A2C);border-radius:10px;background:#fff;overflow:hidden;min-width:0}"
    + ".fs-box:focus-within{border-color:var(--blue,#183BCC);box-shadow:0 0 0 3px var(--blue-wash,#E9EDFB)}"
    + ".fs-box svg{flex:none;margin-left:12px;color:var(--muted,#5D6577)}"
    + ".fs-q{flex:1;min-width:0;width:100%;height:100%;border:0;outline:0;background:transparent;padding:0 8px 0 10px;font:500 16px/1 var(--font-body,system-ui,sans-serif);color:var(--ink,#101A2C);-webkit-appearance:none;appearance:none}"
    + ".fs-q::placeholder{color:var(--muted,#5D6577);opacity:1;text-overflow:ellipsis}"
    + ".fs-q::-webkit-search-cancel-button{display:none}"
    + ".fs-x{flex:none;width:36px;height:36px;border:0;background:none;color:var(--muted,#5D6577);font-size:22px;line-height:1;cursor:pointer;border-radius:50%}"
    + ".fs-x:hover{background:var(--paper,#F3F4F7)}"
    + ".fs-go{flex:none;align-self:stretch;display:flex;align-items:center;justify-content:center;border:0;background:var(--blue,#183BCC);color:#fff;font:700 15px/1 var(--font-body,system-ui,sans-serif);padding:0 18px;cursor:pointer}"
    + ".fs-go:hover{background:var(--blue-deep,#0F2A9E)}"
    + "@media(max-width:479px){.fs-go{padding:0 14px}.fs-go span{display:none}}"
    + "@media(min-width:480px){.fs-go svg{display:none}}.fs-go svg{margin:0;color:#fff}"
    + ".fs-pop{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border:1px solid var(--rule,#DFE2E9);border-radius:12px;box-shadow:0 18px 48px rgba(16,26,44,.2);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;max-height:min(560px,70vh);z-index:2}"
    + ".fs-pop[hidden]{display:none}"
    + ".fs-pop ul{list-style:none;margin:0;padding:6px}"
    + ".fs-h{font:800 11px/1 var(--font-body,system-ui,sans-serif);letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#5D6577);padding:12px 12px 6px}"
    + ".fs-o a{display:grid;grid-template-columns:48px minmax(0,1fr) auto;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;text-decoration:none;color:var(--ink,#101A2C);min-width:0}"
    + ".fs-o.on a,.fs-o a:hover{background:var(--blue-wash,#E9EDFB)}"
    + ".fs-pic{width:48px;height:48px;border-radius:8px;background:var(--paper,#F3F4F7);display:grid;place-items:center;overflow:hidden}"
    + ".fs-pic img{width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply}"
    + ".fs-pic svg{color:var(--blue,#183BCC)}"
    + ".fs-t{min-width:0}"
    + ".fs-t b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:700;font-size:15px;line-height:1.3;overflow-wrap:anywhere}"
    + ".fs-t mark{background:none;color:var(--blue,#183BCC);font-weight:800}"
    + ".fs-t small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted,#5D6577);font-size:13px;line-height:1.35;margin-top:2px}"
    + ".fs-p{font-weight:800;font-size:15px;white-space:nowrap;font-variant-numeric:tabular-nums;text-align:right}"
    + "@media(max-width:349px){.fs-o a{grid-template-columns:40px minmax(0,1fr);gap:10px}.fs-pic{width:40px;height:40px}.fs-p{grid-column:2;text-align:left;font-size:14px}}"
    + ".fs-all{display:block;width:calc(100% - 12px);margin:0 6px 6px;padding:12px;border:0;border-radius:8px;background:var(--paper,#F3F4F7);color:var(--blue,#183BCC);font:700 15px/1.2 var(--font-body,system-ui,sans-serif);cursor:pointer;text-align:center}"
    + ".fs-all:hover{background:var(--blue-wash,#E9EDFB)}"
    + ".fs-chips{display:flex;flex-wrap:wrap;gap:8px;padding:4px 12px 14px}"
    + ".fs-chips button{border:1.5px solid var(--rule,#DFE2E9);background:#fff;border-radius:99px;padding:8px 13px;font:700 14px/1 var(--font-body,system-ui,sans-serif);color:var(--ink,#101A2C);cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
    + ".fs-chips button:hover{border-color:var(--blue,#183BCC);color:var(--blue,#183BCC)}"
    + ".fs-none{padding:16px 14px 6px;font-size:15px;line-height:1.5;overflow-wrap:anywhere}"
    + ".fs-none a{color:var(--blue,#183BCC);font-weight:700}"
    + ".fs-vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var LOUPE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
  var row = document.createElement("div");
  row.className = "fs-row";
  row.innerHTML = '<div class="fs-in"><form class="fs" role="search" action="/" autocomplete="off">'
    + '<label class="fs-vh" for="fsQ">Rechercher un produit</label>'
    + '<div class="fs-box">' + LOUPE
    + '<input class="fs-q" id="fsQ" type="search" name="q" enterkeyhint="search" spellcheck="false" autocapitalize="off" placeholder="Rechercher : iPhone, PS5, frigo, canapé…" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="fsPop">'
    + '<button class="fs-x" type="button" aria-label="Effacer la recherche" hidden>×</button>'
    + '<button class="fs-go" type="submit" aria-label="Rechercher"><span>Rechercher</span>' + LOUPE.replace('width="20" height="20"', 'width="22" height="22"') + '</button>'
    + '</div><div class="fs-pop" id="fsPop" role="listbox" aria-label="Suggestions" hidden></div>'
    + '<p class="fs-vh" aria-live="polite" id="fsLive"></p></form></div>';
  /* Texte d'aide plus court sur téléphone, pour qu'il ne soit jamais coupé */
  var qi = row.querySelector(".fs-q"), mq = window.matchMedia ? window.matchMedia("(max-width:479px)") : null;
  var ph = function () { qi.placeholder = mq && mq.matches ? "iPhone, frigo, canapé…" : "Rechercher : iPhone, PS5, frigo, canapé…"; };
  ph(); if (mq && mq.addEventListener) mq.addEventListener("change", ph);
  var after = top.querySelector(".hbar") || top.querySelector(".wrap");
  if (after && after.parentNode === top) after.insertAdjacentElement("afterend", row); else top.appendChild(row);

  var form = row.querySelector("form"), q = row.querySelector(".fs-q"), pop = row.querySelector(".fs-pop"),
    clr = row.querySelector(".fs-x"), live = row.querySelector("#fsLive");

  /* ---------- Données ---------- */
  var DATA = null, loading = null;
  function load() {
    if (DATA) return Promise.resolve(DATA);
    if (!loading) loading = fetch("/recherche.json", { cache: "force-cache" }).then(function (r) { return r.json(); }).then(function (a) {
      DATA = a.map(function (x) {
        x.nt = norm(x.t); x.tw = words(x.nt);
        x.aw = words(norm([x.t, x.s, x.k].join(" ")));
        return x;
      });
      return DATA;
    }).catch(function () { loading = null; return []; });
    return loading;
  }

  /* ---------- Normalisation : sans accents, sans majuscules, pluriels simples ---------- */
  function fold(c) { var n = c.normalize ? c.normalize("NFD").replace(/[̀-ͯ]/g, "") : c; n = n.toLowerCase(); n = n.charAt(0) || " "; return /[a-z0-9]/.test(n) ? n : " "; }
  function norm(s) { var o = ""; s = String(s || ""); for (var i = 0; i < s.length; i++) o += fold(s[i]); return o; }
  function stem(w) { return w.length > 3 && /[sx]$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
  function words(n) { return n.split(" ").filter(Boolean).map(stem); }
  var STOP = { de: 1, du: 1, des: 1, la: 1, le: 1, les: 1, un: 1, une: 1, et: 1, en: 1, pour: 1, avec: 1, a: 1, au: 1, aux: 1, l: 1, d: 1, mon: 1, ma: 1, mes: 1, je: 1, cherche: 1, veux: 1 };
  var SYN = [[/\bmachine a laver\b/g, "lave linge"], [/\blavelinge\b/g, "lave linge"], [/\blavevaisselle\b/g, "lave vaisselle"], [/\bseche ?linge\b/g, "seche linge"],
    [/\bmicro ?onde?s?\b/g, "micro ondes"], [/\bplay ?station ?5\b/g, "ps5"], [/\bplay\b/g, "playstation"], [/\btele\b/g, "television"], [/\btv\b/g, "television"],
    [/\bfrigidaire\b/g, "frigo"], [/\bi ?phone\b/g, "iphone"], [/\bmac ?book\b/g, "macbook"], [/\bsofa\b/g, "canape"], [/\bordi\b/g, "ordinateur"], [/\bportable\b/g, "portable"]];
  function tokens(s) {
    var n = " " + norm(s) + " ";
    SYN.forEach(function (r) { n = n.replace(r[0], r[1]); });
    n = n.replace(/\b(\d+) (go|to|l|kg|pouces?)\b/g, "$1 $2");
    return n.split(" ").filter(function (w) { return w && !STOP[w]; }).map(stem);
  }

  /* Distance d'édition bornée à 1 (une faute de frappe tolérée sur les mots de 4 lettres et plus) */
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++;
      else if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; } else { i++; j++; }
    }
    return d + (a.length - i) + (b.length - j) <= 1;
  }
  function hit(t, ws, strong) {
    var best = 0;
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i], s = 0;
      if (w === t) s = 10;
      else if (w.indexOf(t) === 0) s = t.length >= 2 || ws.length < 4 ? 8 : 0;
      else if (t.length >= 4 && (near(t, w) || (w.length > t.length && near(t, w.slice(0, t.length))))) s = 4;
      else if (t.length >= 4 && w.indexOf(t) > 0) s = 3;
      if (s > best) best = s;
      if (best === 10) break;
    }
    return best && strong ? best + 2 : best;
  }
  var RANK = { c: 3, p: 1, k: 1, m: 0 };
  function search(str) {
    var ts = tokens(str);
    if (!ts.length) return { list: [], loose: false };
    function run(all) {
      var out = [];
      DATA.forEach(function (x) {
        var sc = 0, n = 0;
        for (var i = 0; i < ts.length; i++) {
          var a = hit(ts[i], x.tw, true), b = a ? 0 : hit(ts[i], x.aw);
          var s = Math.max(a, b);
          if (!s && all) return;
          if (s) n++;
          sc += s;
        }
        if (!n || (!all && n < Math.ceil(ts.length / 2))) return;
        if (x.y === "c") { if (sc < ts.length * 10) return; sc += 6; }
        sc += RANK[x.y] - x.t.length / 200;
        out.push([sc, x]);
      });
      return out.sort(function (a, b) { return b[0] - a[0]; }).map(function (a) { return a[1]; });
    }
    var l = run(true);
    if (l.length) return { list: l, loose: false };
    return { list: run(false), loose: true };
  }

  /* ---------- Affichage ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mark(x, ts) {
    var t = x.t, n = x.nt, on = new Array(t.length);
    ts.forEach(function (k) {
      if (k.length < 2) return;
      var re = new RegExp("(^| )" + k.replace(/[^a-z0-9]/g, ""), "g"), m;
      while ((m = re.exec(n))) { var s = m.index + m[1].length; for (var i = s; i < s + k.length && i < t.length; i++) on[i] = 1; }
    });
    var o = "", open = false;
    for (var i = 0; i < t.length; i++) {
      if (on[i] && !open) { o += "<mark>"; open = true; } else if (!on[i] && open) { o += "</mark>"; open = false; }
      o += esc(t[i]);
    }
    return o + (open ? "</mark>" : "");
  }
  var ICO = { c: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    k: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v8"/></svg>' };
  function href(x) { return HOME && x.h ? "#produit/" + x.h : x.u; }
  function opt(x, i, ts) {
    var pic = x.i ? '<img src="' + esc(x.i) + '" alt="" loading="lazy" decoding="async" width="48" height="48">' : (ICO[x.y] || ICO.c);
    return '<li class="fs-o" role="option" id="fsO' + i + '" aria-selected="false"><a href="' + esc(href(x)) + '" tabindex="-1">'
      + '<span class="fs-pic">' + pic + '</span>'
      + '<span class="fs-t"><b>' + (x.y === "c" ? "Tous les produits : " : "") + mark(x, ts) + '</b><small>' + esc(x.s || "") + '</small></span>'
      + (x.p ? '<span class="fs-p">' + esc(x.p) + '</span>' : '<span></span>') + '</a></li>';
  }
  var POP = ["iPhone", "PS5", "Télévision", "Frigo", "Lave-linge", "Canapé", "Lit", "Pack étudiant"];
  function chips(list) { return '<div class="fs-chips">' + list.map(function (w) { return '<button type="button" data-fs="' + esc(w) + '">' + esc(w) + '</button>'; }).join("") + '</div>'; }

  var cur = -1, shown = [], all = false, last = "";
  function open(on) {
    pop.hidden = !on; q.setAttribute("aria-expanded", on ? "true" : "false");
    top.classList.toggle("fs-on", on); row.classList.toggle("fs-on", on);
    if (on) fit();
  }
  /* La liste ne dépasse jamais le bas de l'écran (en-tête collant, clavier du téléphone ouvert) */
  function fit() {
    var vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    var r = q.getBoundingClientRect();
    pop.style.maxHeight = Math.max(180, Math.min(560, vh - r.bottom - 18)) + "px";
  }
  function render() {
    var v = q.value; clr.hidden = !v;
    if (!v.trim()) {
      shown = []; cur = -1; q.removeAttribute("aria-activedescendant");
      pop.innerHTML = '<p class="fs-h">Recherches populaires</p>' + chips(POP);
      return;
    }
    if (!DATA) { pop.innerHTML = '<p class="fs-none">Recherche en cours…</p>'; load().then(function () { if (q.value === v) render(); }); return; }
    var ts = tokens(v), r = search(v), l = r.list, max = all ? l.length : 8;
    shown = l.slice(0, max); cur = -1; q.removeAttribute("aria-activedescendant");
    if (!l.length) {
      var conseil = HOME ? "#conseiller" : "/#conseiller";
      pop.innerHTML = '<p class="fs-none">Aucun résultat pour « <b>' + esc(v.trim()) + '</b> ». Vérifiez l’orthographe, ou essayez un mot plus simple. On peut aussi vous aider : <a href="' + conseil + '">demander au conseiller</a>.</p>'
        + '<p class="fs-h">Essayez</p>' + chips(POP);
      live.textContent = "Aucun résultat";
      return;
    }
    pop.innerHTML = (r.loose ? '<p class="fs-h">Résultats approchants</p>' : "")
      + '<ul>' + shown.map(function (x, i) { return opt(x, i, ts); }).join("") + '</ul>'
      + (l.length > max ? '<button class="fs-all" type="button">Voir les ' + l.length + ' résultats</button>' : "");
    live.textContent = l.length + (l.length > 1 ? " résultats" : " résultat");
  }
  function move(d) {
    if (!shown.length) return;
    var n = shown.length; cur += d;
    if (cur >= n) cur = -1; else if (cur < -1) cur = n - 1;
    var os = pop.querySelectorAll(".fs-o");
    os.forEach(function (o, i) { o.classList.toggle("on", i === cur); o.setAttribute("aria-selected", i === cur ? "true" : "false"); });
    if (cur >= 0) { q.setAttribute("aria-activedescendant", "fsO" + cur); os[cur].scrollIntoView({ block: "nearest" }); }
    else q.removeAttribute("aria-activedescendant");
  }
  function pick(x) {
    if (!x) return;
    open(false); q.blur();
    var h = href(x);
    if (h.charAt(0) === "#") { if (location.hash === h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; }
    else location.href = h;
  }

  var tm;
  q.addEventListener("input", function () { all = false; clearTimeout(tm); tm = setTimeout(function () { render(); open(true); }, 60); });
  q.addEventListener("focus", function () { load(); if (q.value !== last || pop.innerHTML === "") render(); open(true); });
  q.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (pop.hidden) open(true); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Escape") { if (!pop.hidden) { e.preventDefault(); open(false); } else if (q.value) { q.value = ""; render(); } }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!q.value.trim()) { q.focus(); return; }
    var run = function () { render(); open(true); if (shown.length) pick(shown[cur >= 0 ? cur : 0]); };
    if (cur >= 0 && shown[cur]) pick(shown[cur]); else load().then(run);
  });
  clr.addEventListener("click", function () { q.value = ""; all = false; render(); q.focus(); open(true); });
  pop.addEventListener("mousedown", function (e) { if (e.target.closest("button,a")) e.preventDefault(); }); /* garde le focus dans le champ */
  pop.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fs]");
    if (b) { q.value = b.dataset.fs; all = false; load().then(function () { render(); open(true); q.focus(); }); return; }
    if (e.target.closest(".fs-all")) { all = true; render(); q.focus(); return; }
    var a = e.target.closest(".fs-o a");
    if (a) { e.preventDefault(); var li = a.parentNode, i = +li.id.slice(3); pick(shown[i]); return; }
    if (e.target.closest(".fs-none a")) open(false);
  });
  document.addEventListener("pointerdown", function (e) { if (!pop.hidden && !form.contains(e.target)) open(false); });
  document.addEventListener("focusin", function (e) { if (!pop.hidden && !form.contains(e.target)) open(false); });
  window.addEventListener("resize", function () { if (!pop.hidden) fit(); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", function () { if (!pop.hidden) fit(); });
  /* Raccourci clavier « / » pour aller dans la recherche, comme sur les grands sites */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault(); q.focus();
  });
  /* Lien partagé /?q=canape : la recherche s'ouvre déjà remplie */
  try { var u = new URLSearchParams(location.search).get("q"); if (u) { q.value = u; load().then(function () { render(); open(true); }); } } catch (e) {}
  if ("requestIdleCallback" in window) requestIdleCallback(function () { load(); }, { timeout: 4000 });
})();
