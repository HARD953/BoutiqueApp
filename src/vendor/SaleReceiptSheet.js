// Reçu d'une vente du commercial (ambulante ou en boutique), proposé juste après l'enregistrement.
import React, { useEffect, useState } from 'react';

import { apiFetch } from './api';
import { t } from '../i18n';
import { spokenNumber } from '../i18n/speech';
import { saleReceipt } from '../receipt';
import ReceiptSheet from '../receipt/ReceiptSheet';

let sellerName = null; // nom du commercial, chargé une fois

/** Décrit une vente pour le reçu : { customer, phone, items: [{ name, qty, total }], total }. */
export const describeSale = (product, customer, qty, total) => ({
  customer: customer?.full_name,
  phone: customer?.phone,
  items: [{ name: [product?.product_name, product?.product_variant?.format?.name].filter(Boolean).join(' '), qty, total }],
  total,
  qty,
});

export default function SaleReceiptSheet({ sale, onClose }) {
  const [seller, setSeller] = useState(sellerName);
  useEffect(() => {
    if (sellerName) return;
    apiFetch('/mobile-vendor/profile-generic/')
      .then((v) => { sellerName = v?.full_name || null; setSeller(sellerName); })
      .catch(() => {});
  }, []);

  return (
    <ReceiptSheet visible={Boolean(sale)} onClose={onClose}
      build={(lang) => saleReceipt(lang, { ...sale, seller, date: new Date() })}
      phone={sale?.phone}
      contacts={[{ label: sale?.customer || t('receipt.phone'), phone: sale?.phone, icon: 'person' }]}
      speakKey="speak.saleSaved"
      speakParams={{ qty: sale?.qty, customer: sale?.customer, amount: spokenNumber(sale?.total) }} />
  );
}
