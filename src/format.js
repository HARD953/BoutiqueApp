// Montants et nombres à l'ivoirienne : « 12 500 FCFA ».
// Espaces insécables classiques (et non l'espace fine de toLocaleString, absente de certaines polices Android) :
// le montant ne se coupe jamais en fin de ligne et s'affiche partout pareil.
const NBSP = ' ';

export const num = (v) => {
  const n = Math.round(Number(v) || 0);
  return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
};

export const money = (v) => `${num(v)}${NBSP}FCFA`;

/** Morceaux d'une adresse ou d'une ligne, sans virgule orpheline quand l'un manque. */
export const joinParts = (parts, sep = ', ') => parts.filter((p) => p && String(p).trim()).join(sep);

/** Nombre décimal à la française : 19.8 → « 19,8 ». */
export const dec = (v, digits = 1) => {
  const f = 10 ** digits;
  return String(Math.round((Number(v) || 0) * f) / f).replace('.', ',');
};
