/* Offre de bienvenue : page /offre-bienvenue/ (données : seo/cadeaux.json). Appelé par generer.js.
   Le client choisit UN produit à 0,50 € : il remplace tout autre produit à 0,50 € du panier, puis le panier s'ouvre.
   Les règles (compte obligatoire, toute première commande, un seul produit) sont vérifiées par le service de paiement
   (paiement/worker.js) : la page ne fait que présenter l'offre. Page non indexée : l'offre est envoyée par e-mail. */
module.exports = (ctx) => {
  const { fs, path, head, foot, crumbs, write, esc, eur } = ctx;
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, "cadeaux.json"), "utf8"));
  const url = "/offre-bienvenue/";
  if (!D.actif) {
    write(url, head({ title: "Offre de bienvenue terminée | Foyo", desc: "L’offre de bienvenue à 0,50 € est terminée.", url, ld: [] }).replace(/content="index, follow[^"]*"/, 'content="noindex, nofollow"') +
      `<section class="hero"><div class="wrap"><h1>Cette offre est terminée</h1><p class="lead">Merci d’être passé. Les bons plans du moment sont dans la boutique.</p><p style="margin-top:18px"><a class="btn btn-blue" href="/meubles/">Voir la boutique</a></p></div></section>` + foot());
    return;
  }
  const prix = eur(D.prix);
  const img = (m, t) => `/img/cadeaux/${t ? t + "/" : ""}${m.img}.webp`;
  const carte = (m) => `<article class="cb-card">
<div class="cb-pic"><img src="${img(m, "sm")}" srcset="${img(m, "xs")} 320w, ${img(m, "sm")} 600w" sizes="(min-width:1000px) 360px, 90vw" alt="${esc(m.name)}" width="600" height="600" loading="lazy" decoding="async"></div>
<div class="cb-b"><h2>${esc(m.name)}</h2><p class="cb-tag">${esc(m.tag)}</p><p class="cb-desc">${esc(m.desc)}</p>
<ul class="cb-specs">${m.specs.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}</ul>
<div class="cb-buy"><p class="cb-prix"><b class="num">${prix}</b> <small>livraison offerte</small></p>
<button type="button" class="cb-go" data-id="${esc(m.id)}" data-name="${esc(m.name)}" data-img="${img(m, "sm")}">Je choisis celui-là</button></div></div></article>`;
  const css = `<style>
.cb-hero{background:#101A2C;color:#fff}.cb-hero .wrap{padding-top:44px;padding-bottom:44px}
.cb-hero .kick{color:#FFC93C}.cb-hero h1{color:#fff;max-width:820px}.cb-hero h1 b{color:#FFC93C}.cb-hero .lead{color:#C9CFDB;max-width:680px}
.cb-steps{display:flex;flex-wrap:wrap;gap:10px 22px;margin-top:22px;padding:0;list-style:none;font-weight:700;font-size:15px}.cb-steps li{display:flex;gap:8px;align-items:center}
.cb-steps i{font-style:normal;width:26px;height:26px;border-radius:50%;background:#FFC93C;color:#101A2C;display:inline-grid;place-items:center;font-size:13px}
.cb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px}
.cb-card{background:#fff;border:1px solid #DFE2E9;border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.cb-pic{aspect-ratio:1;background:#F3EEE7}.cb-pic img{width:100%;height:100%;object-fit:cover;display:block}
.cb-b{padding:18px 20px 20px;display:flex;flex-direction:column;flex:1}.cb-b h2{font-size:19px;line-height:1.25;margin:0 0 6px}
.cb-tag{font-weight:700;color:#183BCC;margin:0 0 8px;font-size:15px}.cb-desc{color:#3C475C;font-size:14px;line-height:1.55;margin:0 0 12px}
.cb-specs{list-style:none;padding:0;margin:0 0 16px;font-size:13px;display:grid;gap:4px}.cb-specs li{display:flex;justify-content:space-between;gap:10px;border-bottom:1px dashed #DFE2E9;padding-bottom:4px}.cb-specs span{color:#5D6577}.cb-specs b{text-align:right}
.cb-buy{margin-top:auto}.cb-prix{margin:0 0 10px}.cb-prix b{font-size:34px;letter-spacing:-.02em}.cb-prix small{color:#0F7A55;font-weight:700;font-size:14px}
.cb-go{width:100%;min-height:52px;border:0;border-radius:999px;background:#183BCC;color:#fff;font:inherit;font-weight:800;font-size:16px;cursor:pointer}.cb-go:hover{background:#0F2A9E}
.cb-cond{font-size:14px;color:#3C475C;line-height:1.6}.cb-cond li{margin-bottom:6px}
</style>`;
  const html = head({ title: `Offre de bienvenue : un produit à ${prix}, livraison offerte | Foyo`, desc: `Pour votre première commande sur Foyo : choisissez un produit à ${prix}, livraison offerte. Une seule fois par client.`, url, image: img(D.items[0]), ld: [] })
    .replace(/content="index, follow[^"]*"/, 'content="noindex, nofollow"').replace("</head>", css + "\n</head>") +
    crumbs([["Accueil", "/"], ["Offre de bienvenue", url]]) +
    `<section class="cb-hero"><div class="wrap"><p class="kick">Offre de bienvenue · première commande</p>
<h1>Votre premier achat Foyo à <b>${prix}</b>. Livraison offerte.</h1>
<p class="lead">On préfère que vous nous découvriez avec un vrai produit dans les mains plutôt qu’avec une publicité. Choisissez-en un, on vous le livre pour ${prix}, sans frais de port.</p>
<ol class="cb-steps"><li><i>1</i>Choisissez votre produit</li><li><i>2</i>Créez votre compte (20 secondes)</li><li><i>3</i>Payez ${prix}, c’est tout</li></ol></div></section>
<section class="s w"><div class="wrap"><div class="cb-grid">${D.items.map(carte).join("")}</div></div></section>
<section class="s"><div class="wrap prose"><h2>Les règles, en clair</h2><ul class="cb-cond">
<li><b>Un seul produit à ${prix} par client</b>, pour sa toute première commande sur chezfoyo.fr. Si vous en choisissez un autre, il remplace le premier dans votre panier.</li>
<li><b>Compte Foyo obligatoire</b> : c’est lui qui nous permet de vérifier que c’est bien votre première commande. Il se crée en 20 secondes au moment du paiement.</li>
<li><b>Livraison offerte</b> en France métropolitaine, avec suivi par e-mail. Le produit à ${prix} est expédié sous ${esc(D.delai)}.</li>
<li><b>Vous pouvez ajouter d’autres articles</b> à la même commande, au prix habituel. Seul le produit de bienvenue est à ${prix}.</li>
<li><b>Les 15 € de bienvenue ne s’appliquent pas au produit à ${prix}</b> : ils restent valables sur une commande d’au moins 150 € d’autres articles.</li>
<li>Offre valable dans la limite des stocks disponibles. Une seule offre par foyer : les commandes multiples à la même adresse peuvent être annulées et remboursées.</li>
<li>Vous gardez vos 14 jours pour changer d’avis, comme pour toute commande.</li></ul>
<p style="margin-top:18px"><a href="/meubles/">Voir aussi le reste de la boutique →</a></p></div></section>
<script>(function(){
  document.querySelectorAll(".cb-go").forEach(function(b){b.addEventListener("click",function(){
    var c=[],inf={};
    try{c=JSON.parse(localStorage.getItem("foyo_panier")||"[]")||[];inf=JSON.parse(localStorage.getItem("foyo_panier_info")||"{}")||{}}catch(e){}
    if(!Array.isArray(c))c=[];
    c=c.filter(function(id){return String(id).indexOf("cadeau-")!==0});
    Object.keys(inf).forEach(function(id){if(id.indexOf("cadeau-")===0)delete inf[id]});
    c.push(b.dataset.id);inf[b.dataset.id]={name:b.dataset.name,price:${D.prix},img:b.dataset.img};
    try{localStorage.setItem("foyo_panier",JSON.stringify(c));localStorage.setItem("foyo_panier_info",JSON.stringify(inf))}catch(e){}
    b.textContent="Ajouté ✓ On passe au panier…";location.href="/#panier";
  })});
})();</script>` + foot();
  write(url, html);
  console.log(`Offre de bienvenue : ${D.items.length} produits à ${prix}.`);
};
