// Reçus envoyés au client par WhatsApp (lien wa.me) ou SMS (lien sms:), texte prérempli.
// Aucun envoi n'est fait par l'app : le téléphone ouvre WhatsApp / Messages, l'utilisateur appuie sur Envoyer.
import { Linking, Platform } from 'react-native';
import { tIn } from '../i18n';
import { money } from '../format';
import { internationalPhone } from '../phone';

const day = (d) => new Date(d || Date.now()).toLocaleDateString('fr-FR');

export { internationalPhone };

/**
 * Reçu d'une vente du commercial.
 * sale = { customer, seller, items: [{ name, qty, total }], total, date }
 */
export const saleReceipt = (lang, sale) => {
  const tr = (k, p) => tIn(lang, k, p);
  return [
    `*${tr('receipt.header')}* · ${tr('receipt.sale')}`,
    tr('receipt.date', { date: day(sale.date) }),
    sale.seller ? tr('receipt.seller', { name: sale.seller }) : null,
    sale.customer ? tr('receipt.customer', { name: sale.customer }) : null,
    ...sale.items.map((i) => tr('receipt.line', { name: i.name, qty: i.qty, amount: money(i.total) })),
    `*${tr('receipt.total', { amount: money(sale.total) })}*`,
    tr('receipt.thanks'),
  ].filter(Boolean).join('\n');
};

/** Reçu d'une commande de la boutique (objet renvoyé par /boutique/orders/). */
export const orderReceipt = (lang, order, shopName) => {
  const tr = (k, p) => tIn(lang, k, p);
  const balance = Number(order.balance ?? order.total);
  return [
    `*${tr('receipt.header')}* · ${tr('receipt.order', { id: order.id })}`,
    tr('receipt.date', { date: day(order.date) }),
    shopName ? tr('receipt.customer', { name: shopName }) : null,
    tr('receipt.supplier', { name: order.supplier?.name }),
    ...(order.items || []).map((i) => tr('receipt.line', { name: i.name, qty: i.quantity, amount: money(i.total) })),
    `*${tr('receipt.total', { amount: money(order.total) })}*`,
    Number(order.paid) > 0 ? tr('receipt.paid', { amount: money(order.paid) }) : null,
    balance > 0 && balance !== Number(order.total) ? tr('receipt.balance', { amount: money(balance) }) : null,
    tr('receipt.thanks'),
  ].filter(Boolean).join('\n');
};

export const whatsappUrl = (phone, text) => {
  const to = internationalPhone(phone);
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
};

// iOS attend « sms:<num>&body= », Android « sms:<num>?body= »
export const smsUrl = (phone, text) => {
  const intl = internationalPhone(phone);
  const to = intl.length === 13 ? `+${intl}` : String(phone || '').replace(/[^\d+]/g, '');
  return `sms:${to}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`;
};

export const openUrl = async (url) => {
  try { await Linking.openURL(url); return true; } catch { return false; }
};
