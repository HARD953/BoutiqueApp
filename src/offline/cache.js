// Cache des données de lecture (stock du commercial, clients, catalogue des distributeurs) :
// la dernière réponse du serveur est gardée pour être affichée sans réseau.
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'cache:';

const readCache = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Lecture avec repli sur le cache : { data, offline, savedAt }.
 * fetcher : () => Promise (apiFetch du commercial ou api de la boutique).
 * Sans réseau (ou serveur en panne), renvoie la dernière réponse connue ; sinon l'erreur est levée.
 */
export const cachedGet = async (key, fetcher) => {
  try {
    const data = await fetcher();
    AsyncStorage.setItem(PREFIX + key, JSON.stringify({ value: data, savedAt: new Date().toISOString() })).catch(() => {});
    return { data, offline: false, savedAt: null };
  } catch (e) {
    const retryable = e.status === undefined || e.status === 0 || e.status >= 500;
    const cached = retryable ? await readCache(key) : null;
    if (cached) return { data: cached.value, offline: true, savedAt: cached.savedAt };
    throw e;
  }
};

/** Efface toutes les données en cache (changement d'utilisateur). */
export const clearCache = async () => {
  const keys = (await AsyncStorage.getAllKeys().catch(() => [])).filter((k) => k.startsWith(PREFIX));
  if (keys.length) await AsyncStorage.multiRemove(keys).catch(() => {});
};
