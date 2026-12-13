// Le serveur a répondu (quel que soit le code HTTP) : on est en ligne, même si NetInfo pense le contraire (son test
// d'accès à Internet peut échouer ou être bloqué alors que notre serveur répond). Module sans dépendance, pour que
// api.js et vendor/api.js puissent le prévenir sans importer la file d'envoi.
const listeners = new Set();

export const onServerReply = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const noteServerReply = () => listeners.forEach((fn) => fn());
