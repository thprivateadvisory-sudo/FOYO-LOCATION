/* Quel meuble TV pour quelle télévision ? Une seule règle, utilisée sur les fiches TV, les fiches meubles et /meubles/.
   Chaque meuble TV de meubles.json porte "tv": { "w": largeur en cm, "maxIn": diagonale maximale annoncée }.
   Un meuble convient si la TV ne dépasse pas sa taille maximale et s’il est au moins 10 cm plus large que l’écran
   (5 cm de chaque côté : la TV ne déborde pas, même avec des pieds aux extrémités).
   Les meubles et pieds qui portent l'écran sur un mât portent "support": { "min", "max" } (diagonales annoncées) :
   là, pas de question de largeur, seule la plage compte. */
const MARGE = 10;
const tvWidth = (inch) => Math.round(inch * 2.54 * 16 / Math.hypot(16, 9)); // écran 16:9, cadre fin compris à ±1 cm
/* meuble d’angle ("angle": true) : l’écran se pose en diagonale dans le coin, la largeur de façade ne limite pas, seule la taille annoncée compte */
const fits = (m, inch) => !!m.tv && inch <= m.tv.maxIn && (m.tv.angle || m.tv.w >= tvWidth(inch) + MARGE);
/* plus grande TV qu’il accueille (diagonale en pouces) */
const TAILLES = [24, 32, 40, 43, 50, 55, 65, 75, 85]; // tailles vendues en magasin
const maxInch = (m) => { const n = m.tv.angle ? m.tv.maxIn : Math.min(m.tv.maxIn, Math.floor((m.tv.w - MARGE) / (2.54 * 16 / Math.hypot(16, 9))));
  return TAILLES.filter((t) => t <= n).pop() || n; };
/* meubles qui conviennent, le mieux proportionné d’abord : idéalement 30 cm plus large que l’écran (15 cm de chaque côté) */
const IDEAL = 30;
const forInch = (items, inch) => items.filter((m) => fits(m, inch)).sort((a, b) => Math.abs(a.tv.w - tvWidth(inch) - IDEAL) - Math.abs(b.tv.w - tvWidth(inch) - IDEAL));
const why = (m, inch) => { if (m.tv.angle) return `Meuble d’angle : l’écran se pose dans le coin, jusqu’à ${m.tv.maxIn} pouces selon le fabricant.`; const s = Math.floor((m.tv.w - tvWidth(inch)) / 2);
  return `${m.tv.w} cm de large pour un écran de ${tvWidth(inch)} cm : ${s} cm de marge de chaque côté.`; };
/* pour le filtre de /meubles/ : [plus petite, plus grande] TV acceptée, ou null */
const plage = (m) => m.support ? [m.support.min, m.support.max] : m.tv ? [0, maxInch(m)] : null;
module.exports = { MARGE, tvWidth, fits, maxInch, forInch, why, plage };
