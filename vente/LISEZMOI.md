# Service « Vends ton produit » (foyo-vente)

Cloudflare Worker `foyo-vente` : https://foyo-vente.muddy-fog-dddb.workers.dev
Stockage : espace KV `foyo-annonces` (lié sous le nom `ANNONCES`).

Secrets (Cloudflare > Workers > foyo-vente > Settings > Variables and Secrets) :
- `ADMIN_TOKEN` : mot de passe de la page privée https://chezfoyo.fr/vendre/admin/
- `ANTHROPIC_API_KEY` : clé de l'IA qui reconnaît les produits et estime le prix.
  Sans elle, le vendeur remplit la fiche lui-même et Foyo confirme le prix.

Redéploiement : PUT /accounts/{compte}/workers/scripts/foyo-vente avec `worker.js`
et la liaison KV, en gardant les secrets (`keep_bindings: ["secret_text"]`).
