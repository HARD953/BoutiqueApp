// Notifications sur le téléphone : nouvelle commande, commande expédiée ou livrée, retour traité, tournée confiée…
// Le jeton de l'appareil est enregistré auprès du serveur à la connexion et retiré à la déconnexion.
// Nécessite un identifiant de projet EAS (app.json › extra.eas.projectId) et une version installée de l'app
// (Expo Go ne reçoit plus les notifications) : sans cela, rien n'est enregistré et l'app fonctionne normalement.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { api } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function registerPush() {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'LanfiaLink', importance: Notifications.AndroidImportance.HIGH });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('/push/devices/', { method: 'POST', json: { token, app: 'commerce' } });
    await AsyncStorage.setItem('pushToken', token);
    return token;
  } catch {
    return null; // simulateur, Expo Go, refus : l'app continue sans notifications
  }
}

// À appeler avant d'effacer la session : ce téléphone ne reçoit plus les notifications de ce compte.
export async function unregisterPush() {
  try {
    const token = await AsyncStorage.getItem('pushToken');
    if (!token) return;
    await AsyncStorage.removeItem('pushToken');
    await api('/push/devices/', { method: 'DELETE', json: { token } });
  } catch { /* hors ligne : le jeton sera remplacé à la prochaine connexion */ }
}

/**
 * Toucher une notification ouvre l'écran où agir : une tournée confiée → Livraisons ; une commande → Commandes
 * (boutique) ou Prévente (commercial). `open(data)` reçoit les données de la notification (run_id, order_id…).
 * Renvoie la fonction qui arrête l'écoute.
 */
export function onNotificationTap(open) {
  const handle = (response) => {
    const data = response?.notification?.request?.content?.data;
    if (data) open(data);
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {}); // app ouverte par la notification
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
