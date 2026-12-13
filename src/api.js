// Client HTTP : jeton JWT, rafraîchissement automatique, messages d'erreur lisibles.
import { noteServerReply } from './offline/reachability';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './config';

export class ApiError extends Error {
  constructor(status, body) {
    super(describe(status, body));
    this.status = status;
  }
}

const describe = (status, body) => {
  if (Array.isArray(body) && body.length) return String(body[0]);
  if (body && typeof body === 'object') {
    if (body.detail) return String(body.detail);
    if (body.error) return String(body.error);
    const key = Object.keys(body)[0];
    if (key) return Array.isArray(body[key]) ? String(body[key][0]) : String(body[key]);
  }
  if (status === 0) return 'Serveur injoignable. Vérifiez votre connexion.';
  return `Erreur serveur (${status})`;
};

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

// Requête abandonnée au bout de 30 s (réseau très lent ou coupé en route) : traitée comme « serveur injoignable ».
const fetchWithTimeout = async (url, options) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    noteServerReply();
    return res;
  } finally { clearTimeout(timer); }
};

// Les requêtes lancées en parallèle partagent un seul rafraîchissement.
let pendingRefresh = null;
const refresh = () => {
  pendingRefresh ??= doRefresh().finally(() => { pendingRefresh = null; });
  return pendingRefresh;
};

const doRefresh = async () => {
  const token = await AsyncStorage.getItem('refreshToken');
  if (!token) return null;
  const res = await fetchWithTimeout(`${API_BASE_URL}/token/refresh/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh: token }),
  });
  if (!res.ok) return null;
  const { access } = await res.json();
  await AsyncStorage.setItem('accessToken', access);
  return access;
};

/**
 * api('/boutique/me/') ; api('/boutique/orders/', { method: 'POST', json: {...} })
 * idempotencyKey : identifiant de l'opération ; le serveur ne l'exécute qu'une fois (file hors ligne).
 * Serveur injoignable : ApiError de statut 0.
 */
export const api = async (path, { method = 'GET', json, idempotencyKey } = {}) => {
  const send = (token) => fetchWithTimeout(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  let res;
  try {
    res = await send(await AsyncStorage.getItem('accessToken'));
    if (res.status === 401) {
      const fresh = await refresh();
      if (!fresh) { onSessionExpired(); throw new ApiError(401, { detail: 'Session expirée, reconnectez-vous.' }); }
      res = await send(fresh);
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, null);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body;
};

export const login = async (username, password) => {
  const res = await fetch(`${API_BASE_URL}/token/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }),
  }).catch(() => null);
  if (!res) throw new ApiError(0, null);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, res.status === 401 ? { detail: 'Identifiant ou mot de passe incorrect.' } : body);
  await AsyncStorage.multiSet([['accessToken', body.access], ['refreshToken', body.refresh], ['username', username]]);
  return detectProfile();
};

/**
 * Profil du compte connecté : 'boutique' (commerçant) ou 'commercial' (vendeur-livreur : il vend et livre les tournées
 * du dépôt). Lève une erreur 404 si le compte n'est ni l'un ni l'autre.
 */
export const detectProfile = async () => {
  try {
    await api('/boutique/me/');
    await AsyncStorage.setItem('profile', 'boutique');
    return 'boutique';
  } catch (e) {
    if (e.status !== 404 && e.status !== 403) throw e;
  }
  try {
    await api('/mobile-vendor/profile-generic/');
    await AsyncStorage.setItem('profile', 'commercial');
    return 'commercial';
  } catch (e) {
    if (e.status === 404 || e.status === 403) throw new ApiError(404, { detail: 'no_profile' });
    throw e;
  }
};

/** Inscription d'une boutique recensée : code envoyé par SMS au numéro de sa fiche. */
export const requestSignupCode = async (phone) => {
  const res = await fetch(`${API_BASE_URL}/auth/signup/request/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone }),
  }).catch(() => null);
  if (!res) throw new ApiError(0, null);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body;
};

/** Code reçu + mot de passe choisi : crée le compte et ouvre la session. */
export const signup = async (phone, code, password) => {
  const res = await fetch(`${API_BASE_URL}/auth/signup/verify/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, code, password }),
  }).catch(() => null);
  if (!res) throw new ApiError(0, null);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  await AsyncStorage.multiSet([['accessToken', body.access], ['refreshToken', body.refresh], ['username', body.username]]);
  return detectProfile();
};

export const savedProfile = () => AsyncStorage.getItem('profile');

export const logout = async () => {
  // Trace la déconnexion côté serveur (journal des connexions), sans bloquer si le réseau manque
  const token = await AsyncStorage.getItem('accessToken');
  if (token) {
    fetchWithTimeout(`${API_BASE_URL}/auth/logout/`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
      .catch(() => {});
  }
  return AsyncStorage.multiRemove(['accessToken', 'refreshToken', 'profile', 'me_cache']);
};
export const hasSession = async () => Boolean(await AsyncStorage.getItem('accessToken'));
