# Intro et outro TikTok Foyo

Vidéos verticales 1080 × 1920, 30 images/seconde, sans son (la musique s'ajoute dans TikTok).

- `../foyo-tiktok-intro.mp4` : 2,5 s, logo sur fond blanc, puis un volet bleu fait la transition vers la vidéo.
- `../foyo-tiktok-outro.mp4` : 5,4 s, à placer en fin de vidéo. Le volet bleu ouvre sur « Tout votre logement, en location. » écrit mot à mot, pendant que les produits défilent en coupes rapides ; puis le logo, « Livré et installé la veille de votre arrivée. » et « Lien en bio ».

- `../foyo-pub-musique.mp4` : 12,84 s, pub complète avec la musique Suno (`foyo-musique.mp3`). `../foyo-pub-sans-son.mp4` : la même sans son. Chaque changement tombe sur un temps fort de la musique : catégories et produits (0,1 · 1,0 · 2,1 · 3,3 · 4,3 · 5,5 s), volet bleu « Livrés et installés avant votre arrivée. » sur le gros coup de 6,6 s, sortie dans le silence de 9,2 s, toit du logo posé sur le coup de 10,2 s, slogan « Chez vous, dès le premier jour. » puis pulsation sur le coup final de 11,9 s. Photos produits : `hq_*.jpg`, versions 1600 px recadrées des images du site.

- `../foyo-teaser-pub-musique.mp4` : 15,84 s, teaser « Bientôt disponible... » (3 s, fond bleu nuit) puis la pub. Sur le teaser : les 3 premières secondes de la musique, étouffées puis qui s'ouvrent progressivement (filtre qui monte) ; la musique démarre en plein à 3 s sur le volet blanc. `../foyo-teaser-pub-sans-son.mp4` : la même sans son.

Pour modifier un texte (accroche, arguments, « Lien en bio ») : éditez `anim.html` (fonction `build`), puis depuis ce dossier :

```
node render.js intro 2.5
node render.js outro2 5.4
node render.js pub 12.84
node render.js teaser 3
ffmpeg -framerate 30 -i f_outro2/%04d.png -c:v libx264 -pix_fmt yuv420p -crf 17 ../foyo-tiktok-outro.mp4
```

`l0`–`l3.png` (lettres foncées), `lw0`–`lw3.png` (lettres blanches) et `roof.png` (toit bleu) sont les calques du logo.

Les produits de l'outro sont les fichiers `p_*.jpg` (photos officielles des marques). La liste se modifie dans `build`, partie `outro2`.
