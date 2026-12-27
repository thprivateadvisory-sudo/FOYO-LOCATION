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

## E-mail de confirmation de commande

Après chaque paiement (carte, Apple Pay, Google Pay ou Klarna), Stripe prévient le worker (`POST /stripe`,
événements `checkout.session.completed` et `checkout.session.async_payment_succeeded`). Le worker envoie alors :
- au client, l'e-mail de confirmation au design Foyo (`paiement/email.js`) : récapitulatif, dates de livraison, adresse, facture ;
- à contact@chezfoyo.fr, une copie interne avec tout ce qu'il faut pour commander chez le fournisseur.

Secrets du worker : `STRIPE_WEBHOOK_SECRET` (déjà en place) et `RESEND_API_KEY` (clé Resend, envoi seul,
domaine chezfoyo.fr vérifié dans Resend). Sans `RESEND_API_KEY`, rien n'est envoyé (le paiement marche quand même).
Le worker se déploie avec ses deux fichiers : `worker.js` et `email.js`.
Les vignettes des e-mails sont dans `img/meubles/mail/` : après l'ajout d'un meuble, lancer `python3 seo/vignettes-mail.py`.

## Suivi des commandes (Préparée, Expédiée, Livrée)

- Chaque commande payée est enregistrée dans le worker (Durable Object `Registre`, binding `REGISTRE`).
- **Page de gestion : https://chezfoyo.fr/gestion/** (mot de passe = secret `ADMIN_TOKEN` du worker).
  On choisit une commande puis on clique sur l'étape suivante : Préparée, puis Expédiée (transporteur + numéro de suivi,
  le lien se remplit tout seul), puis Livrée. Le client reçoit à chaque fois l'e-mail correspondant, au design Foyo.
- **Page de suivi du client : /suivi/?c=FY-…&t=…** (lien personnel présent dans chaque e-mail).

## E-mail de retard (préparation, expédition ou livraison)

- Dans /gestion/, sur toute commande pas encore livrée : bloc 🐌, bouton « Préparer l'e-mail de retard ».
  On choisit un modèle drôle (ou « Sans humour »), on vérifie la nouvelle date, on modifie le texte si besoin, puis Aperçu, test ou envoi.
- Les modèles suivent l'étape : pas encore préparée, préparée mais pas partie, expédiée mais en retard (avec le numéro de suivi). Sur une commande « Commandée », on choisit entre « pas encore préparée » et « pas encore expédiée ».
- « Pas encore préparée » : aucune date dans l'e-mail, et l'ancienne disparaît de /suivi/ et /compte/ (`c.dateEnAttente`). Elle est recalculée à partir du jour où part l'e-mail « Préparée » (3 à 7 jours ouvrés, consoles 2 semaines).
- Chaque modèle finit par `rassure`, une phrase drôle qui rassure le client.
- L'étape ne change pas : l'e-mail classique suivant part ensuite normalement. La nouvelle date remplace l'ancienne sur /suivi/, dans /compte/ et dans les e-mails suivants ; la liste affiche « Retard annoncé au client ».
- Modèles : `RETARD` dans `email.js` (un jeu par situation, copier un bloc pour en ajouter un, il apparaît tout seul). Routes : `GET|POST /admin/retard`. Historique : `c.retards`.

## Redéployer le worker (deux fichiers, sans perdre les secrets ni le registre)

```
curl -X PUT ".../accounts/<compte>/workers/scripts/foyo-paiement" \
  -F 'metadata={"main_module":"worker.js","compatibility_date":"2025-01-01","keep_bindings":["secret_text","durable_object_namespace"]};type=application/json' \
  -F "worker.js=@paiement/worker.js;type=application/javascript+module" \
  -F "email.js=@paiement/email.js;type=application/javascript+module" \
  -F "compte.js=@paiement/compte.js;type=application/javascript+module"
```

## Comptes clients (/compte/)

- Inscription (prénom, e-mail, mot de passe) avec code de vérification à 6 chiffres envoyé par e-mail, connexion,
  mot de passe oublié (lien valable 1 heure), modification des infos, changement de mot de passe, suppression du compte.
- « Mes commandes » : toutes les commandes payées avec la même adresse e-mail, même avant la création du compte.
- Offre de bienvenue : 15 € dès 150 € (coupon Stripe `FOYO-BIENVENUE-15`), appliquée automatiquement au paiement
  quand le client est connecté, une seule fois par compte.
- Mots de passe hachés (PBKDF2-SHA256), essais limités. Code : `paiement/compte.js` ; sur le site : `compte.js` et `/compte/`.

## Avis clients

- L'e-mail « Livrée » contient un encart « Votre avis compte » : 5 étoiles cliquables qui ouvrent **/avis/** (note déjà choisie, commentaire facultatif). Lien personnel par commande, comme le suivi.
- Chaque avis arrive en attente dans **/gestion/**, bouton « Avis » : Publier sur le site, Retirer du site ou Supprimer. La boutique reçoit aussi un e-mail à chaque nouvel avis.
- Les avis publiés s'affichent sur la page d'accueil (section « Ils ont reçu leur commande », cachée tant qu'il n'y en a aucun), avec le prénom, l'initiale du nom et la ville.
- Routes : `GET /avis?c&t`, `POST /avis`, `GET /avis/publics`, `GET /admin/avis`, `POST /admin/avis`. Stockage : clés `avis:<numéro>` du Registre.

## Commande manuelle déjà livrée

Dans « + Nouvelle commande », « Où en est la commande ? » → « Déjà livrée » : la commande est enregistrée livrée et le client ne reçoit que l'e-mail « Livrée » (avec la demande d'avis).
Les produits épuisés sur le site mais vendables à la main sont dans `HORS_VENTE` (worker.js), par exemple GTA VI.

## Clients inscrits et e-mails promotionnels (/gestion/, bouton « Clients »)

- Liste de tous les comptes : prénom, e-mail, ville, date d'inscription, 15 € utilisés ou non, nombre de commandes et montant dépensé, dernière relance. Export CSV.
- Filtres : 15 € pas utilisés, jamais commandé, ont commandé, acceptent les promos, tous.
- Modèles humoristiques (`HUMOUR` dans `email.js`) : « Le service client se confie », « Lettre de votre futur canapé », « Rapport d’incident : l’entrepôt déborde », « Le livreur qui s’ennuie », « Le matelas jaloux ». Ils finissent sur les 15 € si le client ne les a pas utilisés, sinon sur la livraison offerte. Pour en ajouter un, copier un bloc de `HUMOUR` et ajouter l’option dans `/gestion/`.
- Envoi : modèle « Relance 15 € » (« Vous attendez quoi pour commander ? ») ou message libre (objet, titre, texte, bouton ; `{prenom}` est remplacé). Bouton « M'envoyer un test » (vers contact@chezfoyo.fr).
- Modèle « Joyeuses fêtes » (`mailFetes`) : un paquet cadeau cliquable ouvre **/joyeuses-fetes/**, où il se déballe sur un mot gentil, puis les 15 € s’ils ne sont pas utilisés (sinon la livraison offerte) et deux offres du moment. Mettre la page en ligne avant d’envoyer l’e-mail.
- Règles : reçoivent l'e-mail les comptes vérifiés qui ont coché « Recevoir les bons plans Foyo », ou qui ont déjà commandé (offres pour des produits similaires, art. L34-5 du CPCE), sauf s'ils se sont désinscrits. Bouton « Ajouter aux promos » / « Retirer des promos » par client (accord donné par téléphone, message…), enregistré avec la date. La relance 15 € ne part qu'à ceux qui ne les ont pas utilisés ; pas deux fois le même modèle en moins de 7 jours (sauf case cochée).
- Chaque e-mail a un lien « Ne plus recevoir ces e-mails » (route `/desabo`, lien signé) et l'en-tête de désinscription en un clic (Gmail, Apple Mail).
- Bouton « Supprimer » par client : efface le compte (connexion, sessions, offre de bienvenue). Ses commandes restent dans « Commandes ».
- Routes : `GET /admin/clients`, `POST /admin/promo`, `POST /admin/client` (`promos` ou `supprimer`), `GET|POST /desabo`. Envoi par l'API groupée de Resend (100 par appel).

## Parrainage (« 15 € pour votre ami, 15 € pour vous »)

- Chaque compte a un code personnel (ex. `CAMILLE-7KQ2`, créé au premier passage sur /compte/) et un lien **`https://chezfoyo.fr/?p=CODE`**.
  Dans /compte/, bloc « Parrainage » : lien à copier, partage WhatsApp, SMS, e-mail (et bouton Partager du téléphone), amis inscrits, amis qui ont commandé, montant gagné.
- **L'ami** qui ouvre le lien voit « Camille vous offre 15 € » (bandeau sur tout le site, encart dans /compte/ et à l'étape Identification du paiement).
  Le code est gardé 60 jours dans son navigateur et envoyé à l'inscription. Il a les 15 € de bienvenue habituels (dès 150 €).
- **Le parrain** gagne 15 € quand l'ami passe sa **première commande payée** (site ou commande saisie dans la gestion), et reçoit l'e-mail « Julie a commandé : 15 € pour vous ».
  Les 15 € s'appliquent tout seuls au paiement dès 150 €, quand il est connecté : un crédit par commande, après l'offre de bienvenue (coupon Stripe **`FOYO-PARRAIN-15`**, déjà créé).
  Sans limite d'amis, avec un garde-fou à 50 récompenses par compte (`PARRAIN.max` dans `compte.js`).
- Règles anti-abus : pas d'auto-parrainage, le lien ne compte pas pour une adresse qui a déjà commandé, une seule récompense par ami.
- Rappels : encart « Parrainez un ami » dans l'e-mail « Livrée » (et dans la confirmation si le client a un compte), et sur la page /merci/ quand le client est connecté.
- Gestion, bouton « Clients » : étiquettes « parrainé », « n filleuls · n clients », « n × 15 € parrainage » ; deux modèles d'e-mail qui envoient à chaque client son lien personnel : **« Parrainage avec humour : Votre mission secrète »** et **« Parrainage simple »** ; colonnes parrainage dans l'export CSV.
- Stockage : `u.code`, index `p:<CODE>` → e-mail, `u.parrain` (e-mail du parrain), `u.filleuls`, `u.credits` (`utilise` = numéro de la commande où les 15 € ont servi), `u.parrainRecompense`.
- Routes : `GET /compte/parrain?code=…` (prénom du parrain seulement), `parrain` dans `POST /compte/inscription`, `parrainage` dans `GET /compte/moi`.

## Offre de bienvenue : un produit à 0,50 €, livraison offerte (/offre-bienvenue/) — ARRÊTÉE le 27/12/2026

`"actif": false` dans `seo/cadeaux.json` : refusée au paiement, page « offre terminée ». Bandeau, pop-up, encart du panier et modèle d'e-mail retirés du code (voir l'historique git).

- 5 produits (guirlande LED, crochets adhésifs, mousseur à lait, patins en feutre, attaches-câbles) dans `seo/cadeaux.json`, page générée par `seo/cadeaux.js`.
  Pour arrêter l'offre : `"actif": false` dans `seo/cadeaux.json`, puis `node seo/generer.js` (la page affiche « offre terminée »).
- Stripe : un produit et un prix à 0,50 € par cadeau (`node seo/stripe.js`), **sans lien de paiement** : impossible à acheter hors du site.
- Règles vérifiées par le worker au paiement : un seul produit à 0,50 € (quantité 1), compte vérifié obligatoire, aucune commande passée
  avec ce compte (ni offre déjà utilisée, `u.cadeau`). Sous 5 € : carte uniquement. Le texte du paiement indique l'expédition en 5 à 12 jours ouvrés (`CADEAU_DELAI`).
- Une commande qui ne contient que le produit à 0,50 € ne déclenche pas les 15 € du parrain (c'est la commande suivante qui compte).
- Le client garde ses 15 € de bienvenue pour une prochaine commande dès 150 €.
- E-mail : dans /gestion/, « Clients », modèle « Premier achat à 0,50 € ». Il ne part qu'aux comptes qui n'ont jamais commandé et qui ont accepté les bons plans.
- Les photos des produits sont des illustrations (`img/cadeaux/`) : remplacez-les par celles du fournisseur en gardant les mêmes noms de fichiers
  (1200 px, `sm/` 600 px, `xs/` 320 px, `mail/` JPEG 160 px).

## Questionnaire « Donnez-nous votre avis » (/gestion/, bouton « Questionnaire »)

- E-mail au ton sincère, sans promo ni humour : comment ils ont connu Foyo, ce qui les a décidés (ou retenus de commander s'ils n'ont qu'un compte), ce qui a failli les faire renoncer, ce qu'il faut améliorer, les produits souhaités, l'intérêt pour la location avec option d'achat, un mot libre. Toutes les questions sont facultatives ; le client peut répondre anonymement et accepter d'être recontacté.
- Destinataires : tous les clients qui ont commandé (site ou saisie à la main, même sans compte) et les comptes vérifiés. Pas les désinscrits ; pas deux fois en moins de 30 jours (sauf case cochée). Bouton « M'envoyer un test » (réponse marquée « test », supprimable).
- Page client : **/questionnaire/?e=…&t=…** (lien signé, valable pour modifier ses réponses). La boutique reçoit un e-mail à chaque réponse.
- Gestion : nombre de réponses, taux de réponse, score de recommandation (% de 9-10 moins % de 0-6), intérêt pour la location, graphiques « Comment ils vous ont connus » et « Ce qui les a décidés », toutes les réponses, export CSV.
- Le lien « Ne plus recevoir ces e-mails » marche aussi pour un client sans compte (clé `stop:<e-mail>`).
- Routes : `GET|POST /questionnaire`, `GET /admin/questionnaire`, `POST /admin/questionnaire` (`emails`, `forcer`, `test` ou `supprimer`). Stockage : `q:<jeton>` (réponse), `qs:<e-mail>` (envois, date de réponse).
