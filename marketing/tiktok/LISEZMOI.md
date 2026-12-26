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

# Vidéos TikTok « achat » (avec voix off, musique et bruitages)

1080 × 1920, 30 images/s, 16 à 26 s. Prix relevés dans `seo/meubles.json` le 26 décembre 2026 : à revérifier avant de publier.
La voix est une voix de synthèse. La musique est créée par `audio.py` : aucun droit à payer.

| Fichier | Idée | Produits |
|---|---|---|
| `foyo-tiktok-canape-lit.mp4` | Le canapé qui devient un lit | Canapé-lit pliable, 449 € |
| `foyo-tiktok-lit-led.mp4` | « Éteins la lumière » puis 1, 2 ou 3 ? | Lit coffre LED 299 €, Néon 359 €, Galaxie 409 € |
| `foyo-tiktok-devine-le-prix.mp4` | Plus ou moins de 200 € ? | Miroir arche 129 €, expresso 169 €, coiffeuse lumineuse 249 € |
| `foyo-tiktok-5-trouvailles.mp4` | 5 trouvailles à moins de 90 € | Applique 49 €, chevet cannelé 79 €, lampe verre fumé 79 €, pouf Nuage 89 €, olivier 89 € |
| `foyo-tiktok-friteuse-1-1.mp4` | « Attends… t'en as deux » | 2 friteuses 8 L, 109 € |

## Légendes prêtes à copier

Canapé-lit :
Canapé le jour, lit double la nuit, et zéro montage 🛋️ 449 €, livraison offerte. Tag l'ami qui squatte toujours chez toi 👇 #canapelit #studio #deco #petitespace #amenagement #appartement

Lits LED :
1, 2 ou 3 ? 👇 Dis-moi lequel va dans ta chambre 💜 Dès 299 €, livraison offerte (matelas non inclus). #chambre #lit #led #roomtour #deco #chambreado

Devine le prix :
T'as eu combien sur 3 ? Sois honnête 👇 #devineleprix #deco #quiz #coiffeuse #miroir #bonplan

5 trouvailles :
La n° 1 est impossible à tuer (même par toi) 🌿 5 trouvailles déco à moins de 90 €, livraison offerte. #trouvaille #deco #decoration #bonplan #homedecor #appartement

Friteuse :
1 achetée = 1 offerte. 109 € les deux 🍗 Tu gardes la deuxième ou tu l'offres ? 👇 #airfryer #friteusesanshuile #bonplan #cuisine #promo

## Refaire ou modifier

Textes dits et sous-titres : `marketing/source/achat/videos.json`. Images et mise en page : `achat.html`. Il faut Playwright, ffmpeg et `pip install kokoro-onnx soundfile scipy pillow`, plus les fichiers `kokoro-v1.0.onnx` et `voices-v1.0.bin` (projet kokoro-onnx sur GitHub).

```
export TRAVAIL=/tmp/foyo KOKORO=/dossier/des/modeles
python marketing/source/achat/images.py $TRAVAIL/img
python marketing/source/achat/audio.py voix && python marketing/source/achat/audio.py mix
node marketing/source/achat/render.js canape-lit
```
