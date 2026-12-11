# Foyo : consignes pour Claude

## Mode maintenance

L'interrupteur est en haut de `verrou.js`, chargé par toutes les pages publiques :

- `var MAINTENANCE = true;` : tous les visiteurs voient « Site en maintenance » ; l'équipe entre avec le mot de passe (lien « Accès équipe »).
- `var MAINTENANCE = false;` : site ouvert. Les pages restées ouvertes chez les visiteurs se rechargent toutes seules en 30 s environ.

Le site en ligne ne change qu'au merge sur `main` (GitHub Pages, mise à jour en 1 à 2 minutes). Quand le propriétaire demande de mettre le site en maintenance ou de la retirer, ne modifiez que cette ligne, dans une pull request à part, et dites-lui de la merger pour que ça s'applique. Pour un gros chantier qui demande plusieurs merges, proposez de mettre la maintenance avant le premier et de la retirer dans le dernier.
