# Foyo · 4 vidéos TikTok

Format 1080 × 1920, 30 images/s, 13 à 15 s, **sans son** : ajoute un son tendance au moment de publier dans TikTok.
Le texte important reste dans la zone visible (pas en bas, où s'affiche la légende, ni à droite, sous les boutons).
Chaque vidéo finit sur le logo, « chezfoyo.fr » et « Lien en bio ».

Prix vérifiés sur le site le 15 décembre 2026. Si un prix change, modifie `marketing/source/tiktok.html` puis relance le rendu (voir en bas).

---

## 1 · `foyo-tiktok-1.mp4` : « Ce mousseur m'a coûté 0,50 € » (13,4 s)

Accroche : le mousseur à 0,50 €, puis les 4 autres produits au même prix, puis le principe (1 produit, 1re commande, livraison offerte).

**Légende**
Oui, 50 centimes. Livraison comprise. ☕✨
Pour votre première commande chez Foyo, choisissez un petit produit pour la maison : mousseur à lait, guirlande LED, patins, crochets ou attaches-câbles.
1 par personne · lien en bio
#foyo #bonplan #maison #deco #astuce #petitprix #pourtoi

**Commentaire épinglé** : « C'est vraiment 0,50 € ? » Oui 🙂 Un seul produit par personne, pour la première commande sur chezfoyo.fr. Livraison offerte, expédition en 5 à 12 jours ouvrés.

---

## 2 · `foyo-tiktok-2.mp4` : « Achetez une friteuse, la 2e est offerte » (14,2 s)

Accroche : 1 + 1, puis 8 L et ses atouts, puis le prix qui défile jusqu'à 109 €, « une pour vous, une sous le sapin ».

**Légende**
2 friteuses sans huile de 8 L pour 109 €. Les deux. 🍗🎄
Une pour votre cuisine, une à glisser sous le sapin : le cadeau de Noël est réglé.
Livraison offerte · ou 4 × 27,25 € sans frais (Klarna ou Scalapay, sous réserve d'acceptation) · offre limitée au stock · lien en bio
#foyo #airfryer #friteusesanshuile #cadeaudenoel #noel #bonplan #cuisine

---

## 3 · `foyo-tiktok-3.mp4` : « Attendre 3 mois pour un canapé ? Non merci. » (14,4 s)

Accroche : « 3 mois ? » barré, puis « Chez Foyo, 3 à 7 jours », le canapé en situation et ses atouts, puis 489 €.

**Légende**
Commander un canapé et attendre 3 mois ? Chez Foyo, c'est 3 à 7 jours ouvrés. 🛋️
Canapé Lin 3 places + pouf coffre qui se transforme en méridienne : 489 €, livraison offerte.
Ou 4 × 122,25 € sans frais (sous réserve d'acceptation) · 14 jours pour changer d'avis · lien en bio
#foyo #canape #salon #deco #decointerieur #appartement #emmenagement

---

## 4 · `foyo-tiktok-4.mp4` : « Meubler un salon complet, ça coûte combien ? » (14,6 s)

Accroche : question sur fond bleu, puis les 3 meubles avec leur prix et le total qui monte jusqu'à 817 €, puis le Pack Salon Cosy à 759 € (−58 €).

**Légende**
Le salon complet, assorti, en une seule commande : 759 € au lieu de 817 €. 🛋️📺
Canapé 3 places + pouf, table basse relevable et meuble TV Bali. Livraison offerte, en 3 à 7 jours.
Ou 4 × 189,75 € sans frais (sous réserve d'acceptation) · TV et déco non incluses · lien en bio
#foyo #salon #deco #premierappart #emmenagement #decoration #bonplan

---

## Conseils de publication

- Publie-les sur 4 jours différents (par exemple 18 h ou 20 h), pas les 4 le même jour.
- Mets le lien du site dans la bio. Pour la vidéo 1, le lien le plus direct est `chezfoyo.fr/offre-bienvenue/`.
- Paiement en plusieurs fois : garde « sous réserve d'acceptation » dans la légende.

## Modifier et refaire une vidéo

Les textes, prix et images sont dans `marketing/source/tiktok.html` (une fonction par vidéo : `v1` à `v4`). Depuis `marketing/source` :

```
node render-tiktok.js v1 f_v1
ffmpeg -framerate 30 -i f_v1/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart ../tiktok/foyo-tiktok-1.mp4
```

Pour vérifier une mise en page sans tout rendre : `node render-tiktok.js v1 apercu 2.9 6.9` (images aux secondes 2,9 et 6,9).
