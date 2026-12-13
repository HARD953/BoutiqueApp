// Client HTTP commun : jeton JWT, rafraîchissement automatique, erreurs lisibles.
import { noteServerReply } from '../offline/reachability';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CLIENT_APP } from '../clientApp';
import { API_BASE_URL } from './config';

// Erreur réseau (serveur injoignable) : distincte d'une réponse HTTP en erreur,
// pour pouvoir mettre l'envoi en file hors-ligne.
export class NetworkError extends Error {}

export class ApiError extends Error {
  constructor(status, body) {
    super(describeError(status, body));
    this.status = status;
    this.body = body;
  }
}

const describeError = (status, body) => {
  if (body && typeof body === 'object') {
    if (body.detail) return String(body.detail);
    if (body.error) return String(body.error);
    const first = Array.isArray(body) ? body.find((b) => b && Object.keys(b).length) : body;
    if (first && typeof first === 'object') {
      const key = Object.keys(first)[0];
      if (key) {
        const val = first[key];
        return `${key} : ${Array.isArray(val) ? val[0] : val}`;
      }
    }
  }
  return `Erreur serveur (${status})`;
};

// Appelé quand la session ne peut plus être prolongée : l'app revient à l'écran de connexion.
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onSessionExpired = fn; };

// Délai au-delà duquel une requête est considérée perdue (réseau très lent ou coupé en route).
const TIMEOUT_MS = 30000;

const fetchWithTimeout = async (url, options) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    noteServerReply();
    return res;
  } catch (e) {
    throw new NetworkError(e.name === 'AbortError' ? 'Délai dépassé' : 'Serveur injoignable');
  } finally {
    clearTimeout(timer);
  }
};

// Retourne null si le jeton de rafraîchissement est refusé ; lève NetworkError si le serveur est injoignable.
// Les requêtes lancées en parallèle partagent un seul rafraîchissement.
let pendingRefresh = null;
const refreshAccessToken = () => {
  pendingRefresh ??= doRefresh().finally(() => { pendingRefresh = null; });
  return pendingRefresh;
};

const doRefresh = async () => {
  const refresh = await AsyncStorage.getItem('refreshToken');
  if (!refresh) return null;
  const res = await fetchWithTimeout(`${API_BASE_URL}/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  await AsyncStorage.setItem('accessToken', data.access);
  return data.access;
};

// Envoi multipart par XMLHttpRequest : c'est la pile réseau native de React Native qui lit
// les fichiers { uri, name, type }. Le fetch d'Expo (SDK 57) ne sait pas les transmettre.
const xhrSend = (url, method, headers, form) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open(method, url);
  xhr.setRequestHeader('X-Client-App', CLIENT_APP);
  Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
  xhr.onload = () => resolve({
    status: xhr.status,
    ok: xhr.status >= 200 && xhr.status < 300,
    text: async () => xhr.responseText,
    json: async () => JSON.parse(xhr.responseText),
  });
  xhr.onerror = () => reject(new Error('Serveur injoignable'));
  xhr.ontimeout = () => reject(new Error('Délai dépassé'));
  xhr.timeout = 60000;
  xhr.send(form);
});

/** Équivalent de fetch(url, { method, headers, body: formData }) pour les envois de fichiers. */
export const multipartFetch = async (url, { method = 'POST', headers = {}, body }) => {
  try {
    return await xhrSend(url, method, headers, body);
  } catch (e) {
    throw new NetworkError(e.message);
  }
};

/**
 * apiFetch('/routes/?mine=true')                       → GET
 * apiFetch('/visits/', { method: 'POST', json: {...} }) → JSON
 * apiFetch('/visits/', { method: 'POST', form: fd })    → multipart (photo)
 * idempotencyKey : identifiant de l'opération, renvoyé tel quel à chaque essai ; le serveur
 * ne l'exécute qu'une fois (file hors ligne, voir src/offline/queue.js).
 */
export const apiFetch = async (path, { method = 'GET', json, form, idempotencyKey } = {}) => {
  const send = async (token) => {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    let body;
    if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    }
    if (!form) return fetchWithTimeout(`${API_BASE_URL}${path}`, { method, headers, body });
    try {
      return await xhrSend(`${API_BASE_URL}${path}`, method, headers, form);
    } catch (e) {
      throw new NetworkError(e.message || 'Serveur injoignable');
    }
  };

  let res = await send(await AsyncStorage.getItem('accessToken'));
  if (res.status === 401) {
    const fresh = await refreshAccessToken();
    if (!fresh) {
      onSessionExpired();
      throw new ApiError(401, { detail: 'Session expirée, reconnectez-vous.' });
    }
    res = await send(fresh);
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
};
