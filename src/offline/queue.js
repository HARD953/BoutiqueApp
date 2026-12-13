// File d'attente hors ligne de LanfiaLink Commerce : ventes des commerciaux (ambulantes et aux boutiques),
// commandes des boutiques et préventes des commerciaux.
//
// Chaque saisie est un « envoi » { id, kind, label, ... }. Avec du réseau il part tout de suite ; sinon il est
// rangé dans AsyncStorage et envoyé au retour du réseau, dans l'ordre de saisie.
// Sans doublon : chaque requête porte l'en-tête Idempotency-Key = identifiant de l'envoi. Si la réponse se perd,
// le nouvel essai est reconnu par le serveur, qui renvoie le résultat déjà enregistré.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { api, ApiError as ShopApiError } from '../api';
import { apiFetch, ApiError, NetworkError } from '../vendor/api';
import { clearCache } from './cache';
import { onServerReply } from './reachability';

const QUEUE_KEY = 'commerce_offline_queue';
const FAILED_KEY = 'commerce_offline_failed';
const OWNER_KEY = 'commerce_offline_owner';

const read = async (key) => {
  try { return JSON.parse((await AsyncStorage.getItem(key)) || '[]'); } catch { return []; }
};
const write = (key, value) => AsyncStorage.setItem(key, JSON.stringify(value));

/** Identifiant unique d'un envoi (sert aussi de clé d'idempotence). */
export const newId = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

// ─── État partagé (bandeau, compte, écrans) ───────────────────────────────────
let status = { online: true, pending: 0, failed: 0, sending: false, lastError: null, queue: [] };
const listeners = new Set();
const setStatus = (patch) => {
  status = { ...status, ...patch };
  listeners.forEach((fn) => fn(status));
};
const refreshCounts = async () => {
  const [queue, failed] = await Promise.all([read(QUEUE_KEY), read(FAILED_KEY)]);
  setStatus({ queue, pending: queue.length, failed: failed.length, lastError: queue[0]?.lastError || null });
};

export const subscribeStatus = (fn) => {
  listeners.add(fn);
  fn(status);
  refreshCounts();
  return () => listeners.delete(fn);
};

/** { online, pending, failed, sending, lastError, queue } tenu à jour. */
export const useOfflineStatus = () => {
  const [value, setValue] = useState(status);
  useEffect(() => subscribeStatus(setValue), []);
  return value;
};

export const readFailed = () => read(FAILED_KEY);

export const isOnline = async () => {
  const state = await NetInfo.fetch();
  return state.isConnected !== false && state.isInternetReachable !== false;
};

// ─── Envoi de chaque type ─────────────────────────────────────────────────────
const HANDLERS = {
  // Vente ambulante (client pushcart) : { data }
  sale: (job) => apiFetch('/sales/', { method: 'POST', idempotencyKey: job.id, json: job.data }),
  // Vente à une boutique : { data }
  sale_pos: (job) => apiFetch('/salespos/', { method: 'POST', idempotencyKey: job.id, json: job.data }),
  // Commande d'une boutique à un distributeur : { data: { supplier, notes, items } }
  order: (job) => api('/boutique/orders/', { method: 'POST', idempotencyKey: job.id, json: job.data }),
  // Prévente : commande prise par le commercial pour une boutique : { data: { shop, notes, items } }
  presale: (job) => api('/mobile-vendor/orders/', { method: 'POST', idempotencyKey: job.id, json: job.data }),
  // Encaissement chez le client par le commercial : { data: { order, method, amount } }
  payment: (job) => api(`/mobile-vendor/orders/${job.data.order}/payment/`, { method: 'POST', idempotencyKey: job.id,
    json: { method: job.data.method, amount: job.data.amount } }),
};

// Réseau absent, serveur en panne, session à renouveler, serveur saturé : on garde l'envoi pour plus tard.
// Les autres refus (stock insuffisant, données invalides) sont mis de côté avec leur motif.
export const isRetryable = (e) => e instanceof NetworkError
  || ((e instanceof ApiError || e instanceof ShopApiError) && (e.status === 0 || e.status >= 500 || [401, 408, 429].includes(e.status)));

/** Quantité vendue mais pas encore envoyée sur une dotation (activité) du commercial, ventes ambulantes et boutiques. */
export const pendingSaleQty = (queue, activityId, variantId) => queue
  .filter((j) => (j.kind === 'sale' || j.kind === 'sale_pos') && j.data.vendor_activity === activityId
    && (variantId === undefined || j.data.product_variant === variantId))
  .reduce((n, j) => n + Number(j.data.quantity || 0), 0);

/** Quantité commandée mais pas encore envoyée pour un produit du catalogue. */
export const pendingOrderQty = (queue, variantId) => queue
  .filter((j) => j.kind === 'order')
  .flatMap((j) => j.data.items)
  .filter((i) => i.variant === variantId)
  .reduce((n, i) => n + Number(i.quantity || 0), 0);

// ─── File ─────────────────────────────────────────────────────────────────────
const enqueue = async (job) => {
  const queue = await read(QUEUE_KEY);
  queue.push(job);
  await write(QUEUE_KEY, queue);
  const owner = await AsyncStorage.getItem('username');
  if (owner) await AsyncStorage.setItem(OWNER_KEY, owner);
  await refreshCounts();
  return job;
};

const removeJob = async (id) => write(QUEUE_KEY, (await read(QUEUE_KEY)).filter((j) => j.id !== id));

/**
 * Envoie tout de suite si possible, sinon met en file.
 * Retourne { sent: true, result } ou { sent: false, job }. Lève l'erreur si le serveur refuse la saisie.
 * Tant que des envois plus anciens attendent, le nouveau passe derrière eux (ordre de saisie).
 */
export const submit = async (kind, data, label) => {
  const job = { id: newId(), kind, label, data, queuedAt: new Date().toISOString(), attempts: 0 };
  if (!(await read(QUEUE_KEY)).length && (await isOnline())) {
    try {
      return { sent: true, result: await HANDLERS[kind](job) };
    } catch (e) {
      if (!isRetryable(e)) throw e;
    }
  }
  await enqueue(job);
  flushQueue();
  return { sent: false, job };
};

let flushing = null;

/** Envoie les envois en attente, dans l'ordre. S'arrête au premier problème de réseau. */
export const flushQueue = () => {
  if (flushing) return flushing;
  flushing = (async () => {
    setStatus({ sending: true });
    try {
      for (;;) {
        const [job] = await read(QUEUE_KEY);
        if (!job) break;
        try {
          await HANDLERS[job.kind](job);
          setStatus({ online: true }); // le serveur a répondu : on est en ligne, quoi qu'en dise NetInfo
        } catch (e) {
          if (isRetryable(e)) {
            const queue = await read(QUEUE_KEY);
            await write(QUEUE_KEY, queue.map((j) => (j.id === job.id
              ? { ...j, attempts: (j.attempts || 0) + 1, lastError: e.message } : j)));
            break;
          }
          const failed = await read(FAILED_KEY);
          failed.push({ ...job, error: e.message, failedAt: new Date().toISOString() });
          await write(FAILED_KEY, failed);
        }
        await removeJob(job.id);
        await refreshCounts();
      }
    } finally {
      await refreshCounts();
      setStatus({ sending: false });
      flushing = null;
    }
  })();
  return flushing;
};

/** Remet un envoi refusé dans la file. */
export const retryFailed = async (id) => {
  const failed = await read(FAILED_KEY);
  const job = failed.find((j) => j.id === id);
  if (!job) return;
  await write(FAILED_KEY, failed.filter((j) => j.id !== id));
  const { error, failedAt, ...rest } = job;
  await write(QUEUE_KEY, [...(await read(QUEUE_KEY)), rest]);
  await refreshCounts();
  flushQueue();
};

/** Abandonne un envoi refusé. */
export const discardFailed = async (id) => {
  await write(FAILED_KEY, (await read(FAILED_KEY)).filter((j) => j.id !== id));
  await refreshCounts();
};

/** Efface envois et cache (déconnexion volontaire, ou autre utilisateur sur le téléphone). */
export const clearOfflineData = async () => {
  await AsyncStorage.multiRemove([QUEUE_KEY, FAILED_KEY, OWNER_KEY]);
  await clearCache();
  await refreshCounts();
};

/** À la connexion : les envois d'un autre utilisateur ne doivent pas partir avec ce compte. */
export const claimOfflineData = async () => {
  const [owner, username] = await Promise.all([AsyncStorage.getItem(OWNER_KEY), AsyncStorage.getItem('username')]);
  if (owner && username && owner !== username) await clearOfflineData();
};

/** À appeler une fois (App) : envoie au démarrage, au retour du réseau, et réessaie chaque minute. */
export const startQueueSync = () => {
  flushQueue();
  const stopReplies = onServerReply(() => { if (!status.online) { setStatus({ online: true }); if (status.pending) flushQueue(); } });
  const unsubscribe = NetInfo.addEventListener((state) => {
    const online = state.isConnected !== false && state.isInternetReachable !== false;
    const wasOffline = !status.online;
    setStatus({ online });
    if (online && wasOffline) flushQueue();
  });
  // Réessai chaque minute même si NetInfo se croit hors ligne (il peut rester bloqué sur un ancien état).
  const timer = setInterval(() => { if (status.pending) flushQueue(); }, 60000);
  return () => { unsubscribe(); stopReplies(); clearInterval(timer); };
};
