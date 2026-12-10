# Foyo · 5 vidéos TikTok

Format : 1080 × 1920, 30 images/s, 14 à 16 s, piste son muette (ajoutez un son tendance dans TikTok, volume de l'original à 0).
Chaque vidéo se termine par le logo, « chezfoyo.fr » et « Lien en bio ↓ » : mettez `https://chezfoyo.fr` en lien de la bio.

Conseil : publiez-en une par jour, à 12 h ou entre 19 h et 21 h. Au bout de 5 jours, gardez les 2 qui ont le plus de vues et relancez-les en Promote (TikTok Ads) avec le lien de la vidéo.

Liens à utiliser dans TikTok Ads (bouton « Acheter ») : ils sont indiqués sous chaque vidéo.

---

## 1 · « POV : tu récupères les clés » · Pack Essentiel (`foyo-tiktok-1.mp4`, 16 s)

**Légende**
POV : les clés en main, et pas un seul frigo 😭 Avec Foyo, frigo, lave-linge, plaque et micro-ondes arrivent la veille de ton emménagement. Pack Essentiel : 1 316 € livraison comprise, en 3 ou 4 fois. Lien en bio 🔑

**Hashtags** : #demenagement #premierappart #emmenagement #appartement #astucemaison #foyo

**Lien pub** : https://chezfoyo.fr/pack-demenagement/?utm_source=tiktok&utm_medium=paid&utm_campaign=pov_cles

---

## 2 · « Commander un canapé et attendre 3 mois ? » (`foyo-tiktok-2.mp4`, 15 s)

**Légende**
3 mois pour un canapé ? Non merci 🛋️ Le Canapé Lin + pouf coffre (qui devient méridienne) est chez toi en 3 à 7 jours. 489 € livraison offerte, ou 4 × 122,25 € sans frais. Lien en bio.

**Hashtags** : #canape #decointerieur #salon #deco #homedecor #foyo

**Lien pub** : https://chezfoyo.fr/meubles/canape-lin-pouf/?utm_source=tiktok&utm_medium=paid&utm_campaign=canape_3mois

---

## 3 · « Ton matelas est encore par terre ? » (`foyo-tiktok-3.mp4`, 15 s)

**Légende**
Le matelas par terre, c'est terminé 😴 Lit Lin 140 × 190 avec tête de lit et sommier : 269 €, ou 4 × 67,25 € sans frais avec Klarna ou Scalapay. Livré en 3 à 7 jours. Lien en bio.

**Hashtags** : #chambre #lit #decochambre #etudiant #premierappart #foyo

**Lien pub** : https://chezfoyo.fr/meubles/lit-lin/?utm_source=tiktok&utm_medium=paid&utm_campaign=lit_4fois

Mention à garder (paiement fractionné) : sous réserve d'acceptation (déjà dans la vidéo).

---

## 4 · « 1 achetée = 1 offerte » · Friteuse, spécial Noël (`foyo-tiktok-4.mp4`, 14 s)

**Légende**
🎄 1 achetée = 1 offerte. Oui, vraiment. 2 friteuses sans huile de 8 L pour 109 €, les deux. Une pour ta cuisine, une sous le sapin : le cadeau de Noël est réglé 🎁 Lien en bio.

**Hashtags** : #airfryer #friteusesanshuile #ideecadeau #cadeaunoel #noel2026 #foyo

**Lien pub** : https://chezfoyo.fr/meubles/friteuse-8l-duo/?utm_source=tiktok&utm_medium=paid&utm_campaign=friteuse_noel

À publier en premier : c'est la vidéo la plus urgente (Noël dans 15 jours). La retirer après Noël ou quand l'offre s'arrête.

---

## 5 · « Le salon complet en 1 commande » · Pack Salon Cosy (`foyo-tiktok-5.mp4`, 15 s)

**Légende**
Le salon complet en une seule commande 🛋️ Canapé + pouf, table basse relevable et meuble TV : 759 € au lieu de 817 €, ou 4 × 189,75 € sans frais. Livraison offerte. Lien en bio.

**Hashtags** : #salon #decosalon #amenagement #homedecor #bonplan #foyo

**Lien pub** : https://chezfoyo.fr/meubles/pack-salon-cosy/?utm_source=tiktok&utm_medium=paid&utm_campaign=pack_salon

Mention à garder visible : TV et décoration non incluses (déjà dans la vidéo).

---

## Modifier une vidéo

Textes, prix et images sont dans `../source/tiktok.html` (objet `V`, une entrée par vidéo). Puis, depuis `marketing/source` :

```
node render-tiktok.js 1      # recrée marketing/tiktok/foyo-tiktok-1.mp4
```

Si un prix change sur le site, changez-le aussi ici et relancez le rendu.
