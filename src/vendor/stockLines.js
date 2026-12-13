import { pendingSaleQty } from '../offline/queue';

/**
 * Stock confié au commercial, produit par produit. Chaque commande garde ses propres lignes : l'eau de la commande d'une
 * boutique ne se mélange ni avec ses autres produits, ni avec l'eau d'une autre commande ou du camion.
 */
const groupOf = (activity) => (activity.related_order ? `o${activity.related_order}` : `a${activity.id}`);

/** Une carte par (commande, produit), avec l'activité qui porte ce stock dans `_activity`. */
export const stockLines = (activities) => {
  const seen = new Set();
  const lines = [];
  (Array.isArray(activities) ? activities : []).forEach((activity) => (activity?.order_items || []).forEach((item) => {
    const variantId = item?.product_variant?.id;
    const key = variantId && `${groupOf(activity)}-${variantId}`;
    if (!key || seen.has(key)) return;
    seen.add(key);
    lines.push({ ...item, _key: key, _activity: activity });
  }));
  return lines;
};

/** Ce qui reste à vendre de ce produit dans cette commande, ventes hors ligne pas encore envoyées déduites. */
export const lineRemaining = (line, activities, queue) => {
  const activity = line?._activity;
  const variantId = line?.product_variant?.id;
  if (!activity || !variantId) return 0;
  const server = activity.lines?.find((l) => l.variant === variantId);
  // Serveur sans « lines » (avant mise à jour) : quantité de l'activité, comme avant
  const base = server ? server.remaining : (activity.quantity_assignes || 0) - (activity.quantity_sales || 0);
  const pending = (Array.isArray(activities) ? activities : [])
    .filter((a) => groupOf(a) === groupOf(activity))
    .reduce((n, a) => n + pendingSaleQty(queue, a.id, server ? variantId : undefined), 0);
  return Math.max(base - pending, 0);
};
