# Vidéos TikTok « 50 € offerts » (jusqu'au 31 décembre 2026 à minuit)

- `foyo-tiktok-50-lit.mp4` : Lit coffre Douceur, 549 € au lieu de 599 €.
- `foyo-tiktok-50-pack.mp4` : Pack Studio Tout-en-un, 949 € au lieu de 999 €.

1080 × 1920, 15 s, 30 images/s, sans son : ajoutez une musique tendance dans TikTok.
Marchent aussi en Reels Instagram et en Stories Facebook.

Modifier un texte : `marketing/source/promo50.html` (objet `V`), puis depuis la racine du dépôt :
`node marketing/source/render50.js lit` et `node marketing/source/render50.js pack`.

## Légendes prêtes à copier

Lit :
50 € offerts sur ce lit… mais seulement jusqu'au 31 décembre à minuit ⏳ Coffre géant, tissu bouclé, livré en 3 à 7 jours. Après, il repasse à 599 €. Lien en bio 🛏️ #deco #chambre #lit #bonplan #premierappart #amenagement #promo

Pack :
Ton studio entier en une seule commande, et 50 € offerts jusqu'au 31 décembre minuit 🚨 Canapé d'angle convertible, bar, bureau, penderie : 949 € au lieu de 999 €. Après, c'est fini. Lien en bio 🏠 #premierappart #studio #deco #bonplan #etudiant #demenagement #promo

---

# 4 vidéos « nouveaux clients » (valables aussi après le 31 décembre)

1080 × 1920, 30 images/s, **avec musique et bruitages originaux** (créés pour Foyo, aucun droit à payer, utilisables en publicité).

| Fichier | Durée | Idée | Lien à mettre en bio |
|---|---|---|---|
| `foyo-tiktok-centimes.mp4` | 16 s | T'as 50 centimes ? Offre de bienvenue à 0,50 € | chezfoyo.fr/offre-bienvenue/ |
| `foyo-tiktok-dos.mp4` | 20,5 s | Ton dos t'écrit à 3 h du mat : Lit Lin 269 € | chezfoyo.fr/meubles/lit-lin/ |
| `foyo-tiktok-prix.mp4` | 19,5 s | Devine le prix : 3 meubles, score en commentaire | chezfoyo.fr/meubles/ |
| `foyo-tiktok-salon.mp4` | 18 s | Le salon vide se remplit : Pack Salon Cosy 759 € | chezfoyo.fr/meubles/pack-salon-cosy/ |

## Légendes prêtes à copier

Centimes :
Un croissant ou un mousseur à lait livré chez toi ? ☕ Ton 1er achat Foyo est à 0,50 €, livraison offerte. 1 par foyer, 1re commande, expédié sous 5 à 12 jours ouvrés, stock limité. Lien en bio #bonplan #cuisine #cappuccino #maison #premierappart

Dos :
« C'est provisoire », depuis mars 😐 Envoie ça à quelqu'un qui dort encore sur un matelas par terre. Lit Lin 140 × 190 : 269 €, sommier compris (matelas non inclus). Lien en bio #humour #lit #premierappart #chambre #demenagement

Prix :
3 meubles, 3 secondes. Ton score en commentaire 👇 (sois honnête) #devineleprix #deco #meuble #quiz #interieur

Salon :
Une chaise et de l'écho : on est tous passés par là 🪑 Pack Salon Cosy : 759 € au lieu de 817 € séparément, livraison offerte. TV et déco non incluses. Lien en bio #salon #deco #premierappart #canape #amenagement

## Modifier

Textes et prix : `marketing/source/acquisition.html` (objet `V`), puis depuis la racine du dépôt :
`node marketing/source/acquisition.js centimes` (ou `dos`, `prix`, `salon`). Si un prix change sur le site, refaire la vidéo.
La musique est dans `marketing/source/acquisition-son.py` (demande Python avec numpy).
