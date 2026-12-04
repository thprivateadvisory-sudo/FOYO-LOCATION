# foyo-paiement : paiement intégré à chezfoyo.fr

Service dédié à Foyo, séparé de tout le reste (Stripe Cohesif, cohesif-paiement…).
Il ouvre une session Stripe Checkout affichée **dans** le site : le client ne quitte jamais chezfoyo.fr.

## Mise en ligne (une fois, environ 10 minutes)

1. **Stripe** → Développeurs → Clés API → *Créer une clé restreinte* nommée « Foyo paiement » :
   **Checkout Sessions : Écriture**, tout le reste sur « Aucun ». Copier la clé `rk_live_…`.
2. **Cloudflare** → Workers & Pages → *Create* → *Create Worker* → nom **foyo-paiement** → *Deploy*.
   Puis *Edit code* : remplacer tout le contenu par `paiement/worker.js`, puis *Deploy*.
3. Dans le worker → *Settings* → *Variables and Secrets* → *Add* → type **Secret**,
   nom `STRIPE_SECRET_KEY`, valeur = la clé de l'étape 1.
4. Donner à Claude l'adresse du worker (`https://foyo-paiement.<compte>.workers.dev`)
   et la clé **publique** Stripe (`pk_live_…`, Développeurs → Clés API) : elles vont dans
   `CONFIG.PAY_API` et `CONFIG.STRIPE_PK` d'index.html.

Tant que `PAY_API` est vide, le site utilise les liens de paiement Stripe (page Stripe séparée).

## Après un changement de prix ou de catalogue

`node seo/stripe.js` met à jour les prix Stripe **et** la liste des prix autorisés dans `worker.js`
(entre `/*PRIX*/` et `/*/PRIX*/`) : redéployer alors le worker (étape 2, coller le nouveau fichier).

## Sécurité

- Le navigateur n'envoie que des identifiants de produits : les montants viennent de la liste `PRIX`.
- Seuls chezfoyo.fr (et localhost pour les tests) peuvent appeler le service.
- La clé secrète n'est que dans Cloudflare, jamais dans le dépôt.
