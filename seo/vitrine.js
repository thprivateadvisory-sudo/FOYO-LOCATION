/* Sélection mise en avant (seo/vitrine.json) : bloc de l'accueil, écrit dans index.html entre les repères VITRINE,
   et bloc du haut de /meubles/. Appelé par generer.js. */
const fs = require("fs"), path = require("path");
const { ROOT, P, IMG, eur, esc } = require("./catalogue.js");
const V = JSON.parse(fs.readFileSync(path.join(__dirname, "vitrine.json"), "utf8"));
const M = JSON.parse(fs.readFileSync(path.join(__dirname, "meubles.json"), "utf8")).items.filter((m) => !m.draft && m.price);
const four = (p) => eur(Math.ceil(p * 100 / 4) / 100);

/* Espaces insécables dans les titres affichés : « 420 °C », « 1 200 W », « 8 L : » ne se coupent plus en fin de ligne */
const insec = (s) => esc(s).replace(/(\d) (?=\d{3}\b|[^\s\wÀ-ÿ]|(?:cm|mm|m|L|W|kg|g|pouces|portes|places|tiroirs|bars|en)(?![\wÀ-ÿ]))/g, "$1\u00a0").replace(/ (?=[:;?!%=×])/g, "\u00a0").replace(/([=×]) /g, "$1\u00a0");

const LIST = V.articles.map((v) => {
  const m = M.find((x) => x.id === v.id);
  if (m) return { ...v, nom: m.name, prix: m.price, avant: m.avant, tag: m.badge, url: `/meubles/${m.id}/`, img: `/img/meubles/sm/${m.img[0]}`, xs: `/img/meubles/xs/${m.img[0]}`, xw: 320, sw: 600, delai: "en 3 à 7 jours ouvrés", boutique: true };
  const p = P.find((x) => x.id === v.id);
  if (!p || !IMG[p.id]) { console.warn("Vitrine : article introuvable", v.id); return null; }
  const f = IMG[p.id].u.replace("img/", "").replace(/\.jpg$/, ".webp");
  return { ...v, nom: `${p.brand} ${p.name}`, prix: p.price, tag: p.badge, url: `#produit/${p.id}`, img: `/img/sm/${f}`, xs: `/img/xs/${f}`, xw: 400, sw: 800, delai: p.dl ? "délai : jusqu’à 2 semaines" : "en 3 à 7 jours ouvrés" };
}).filter(Boolean);

const carte = (a, i, max) => `<a class="vt-c" href="${a.url}" data-g="${a.g.join(" ")}"${i >= max ? " data-plus hidden" : ""}><span class="vt-i"><img src="${a.img}" srcset="${a.xs} ${a.xw}w, ${a.img} ${a.sw}w" sizes="(min-width:1000px) 270px, 46vw" alt="${esc(a.nom)}" width="600" height="600" loading="${i < 2 ? "eager" : "lazy"}" decoding="async">${a.tag ? `<em>${esc(a.tag)}</em>` : ""}</span>
<span class="vt-b"><b class="vt-n">${insec(a.nom)}</b><span class="vt-p">${esc(a.p)}</span><span class="vt-pr"><b class="num">${eur(a.prix)}</b>${a.prix >= 50 ? `<small>ou 4 × ${four(a.prix)}</small>` : ""}</span><span class="vt-l">Livraison offerte<i>${a.delai}</i></span></span></a>`;

const bloc = (liste, max, id) => {
  const G = Object.entries(V.groupes).filter(([k]) => liste.filter((a) => a.g.includes(k)).length > 1);
  return `<div class="vt" id="${id}"><div class="vt-f" role="group" aria-label="Filtrer la sélection"><button type="button" class="on" aria-pressed="true" data-g="">Tout</button>${G.map(([k, n]) => `<button type="button" aria-pressed="false" data-g="${k}">${esc(n)}</button>`).join("")}</div>
<div class="vt-g">${liste.map((a, i) => carte(a, i, max)).join("\n")}</div>
${liste.length > max ? `<button class="vt-m" type="button">Voir les ${liste.length} coups de cœur</button>` : ""}</div><script src="/vitrine-choix.js" defer></script>`;
};

module.exports = {
  insec,
  boutique: () => bloc(LIST.filter((a) => a.boutique), 8, "vtB"),
  accueil() {
    const f = path.join(ROOT, "index.html"), h = fs.readFileSync(f, "utf8"), a = "<!-- VITRINE:debut -->", b = "<!-- VITRINE:fin -->";
    const i = h.indexOf(a), j = h.indexOf(b);
    if (i < 0 || j < i) throw new Error("Repères VITRINE absents de index.html");
    fs.writeFileSync(f, h.slice(0, i + a.length) + "\n" + bloc(LIST, 8, "vtA") + "\n" + h.slice(j));
    console.log(`Vitrine : ${LIST.length} articles mis en avant.`);
  },
};
