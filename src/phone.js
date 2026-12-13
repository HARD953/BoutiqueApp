// Numéros ivoiriens : 10 chiffres depuis 2021 (07 Orange, 05 MTN, 01 Moov ; 27 / 25 / 21 fixes), indicatif +225.
// Saisie libre (espaces, +225, 00225) ; affichage « 07 07 12 34 56 » ; envoi au serveur en 10 chiffres.

const OPERATORS = {
  '07': { key: 'orange', label: 'Orange', color: '#FF7900' },
  '05': { key: 'mtn', label: 'MTN', color: '#C79A00' },
  '01': { key: 'moov', label: 'Moov', color: '#0066B3' },
  '27': { key: 'fixe', label: 'Fixe', color: '#5B6B7F' },
  '25': { key: 'fixe', label: 'Fixe', color: '#5B6B7F' },
  '21': { key: 'fixe', label: 'Fixe', color: '#5B6B7F' },
};

/** Les 10 chiffres du numéro national (sans +225), ou les chiffres saisis s'il est incomplet. */
export const nationalDigits = (raw) => {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00225')) d = d.slice(5);
  else if (d.startsWith('225') && d.length > 10) d = d.slice(3);
  return d.slice(0, 10);
};

/** « 0707123456 » → « 07 07 12 34 56 » (au fil de la saisie aussi). */
export const formatPhone = (raw) => nationalDigits(raw).replace(/(\d{2})(?=\d)/g, '$1 ');

export const isValidPhone = (raw) => {
  const d = nationalDigits(raw);
  return d.length === 10 && Boolean(OPERATORS[d.slice(0, 2)]);
};

/** Opérateur déduit des deux premiers chiffres ; null si inconnu ou incomplet. */
export const operatorOf = (raw) => {
  const d = nationalDigits(raw);
  return d.length >= 2 ? OPERATORS[d.slice(0, 2)] || null : null;
};

/** Format international sans « + » pour WhatsApp (2250707123456). */
export const internationalPhone = (raw) => {
  const d = nationalDigits(raw);
  return d.length === 10 ? `225${d}` : d;
};
