import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
  RefreshControl,
  Modal,
  StatusBar,
  Dimensions,
  LayoutAnimation,
  UIManager,
  FlatList,
} from 'react-native';
import { Text, TextInput } from '../../AppText';
import { money } from '../../format';
import { formatPhone, isValidPhone, nationalDigits, operatorOf } from '../../phone';
import useBack from '../../useBack';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { API_BASE_URL as API_BASE } from '../config';
import { fileFor } from '../upload';
import { multipartFetch } from '../api';
import { PALETTE } from '../ui/theme';
import AppHeader, { HeaderButton } from '../ui/AppHeader';
import KpiStrip from '../ui/KpiStrip';

// ─── Palette LanfiaLink — Bleue Claire ────────────────────────────────────────
const C_BASE = {
  headerStart:   '#3DAEE8',
  headerMid:     '#1A8FD1',
  headerEnd:     '#1476B8',
  blue:          '#1A8FD1',
  blueDeep:      '#1476B8',
  blueLight:     '#3DAEE8',
  bluePale:      '#E1F2FB',
  bluePale2:     '#EEF7FD',
  bg:            '#F0F8FF',
  surface:       '#FFFFFF',
  surfaceAlt:    '#F5FBFF',
  border:        '#B8D9EF',
  borderLight:   '#D4EAF7',
  textMain:      '#1A3550',
  textMuted:     '#5A7A99',
  textSoft:      '#8AADC5',
  white:         '#FFFFFF',
  whiteAlpha:    'rgba(255,255,255,0.92)',
  blackAlpha:    'rgba(20,80,130,0.45)',
  success:       '#2CB67D',
  error:         '#E05C3A',
  warning:       '#F0A830',
  pushcardColor: '#1A8FD1',
  topTopColor:   '#6C63FF',
  ownerColor:    '#F0A830',
};
const C = { ...C_BASE, ...PALETTE };

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');

// ─── API Base ─────────────────────────────────────────────────────────────────

// ─── Qualificatifs état du branding ───────────────────────────────────────────
const BRANDING_OPTIONS = [
  { value: 'bon',     label: 'Bon',     color: C.success },
  { value: 'moyen',   label: 'Moyen',   color: C.warning },
  { value: 'mauvais', label: 'Mauvais', color: C.error },
];

const getBrandingConfig = (value) =>
  BRANDING_OPTIONS.find((o) => o.value === value) || BRANDING_OPTIONS[1];

// ─── Barre accent ─────────────────────────────────────────────────────────────
// Liseré décoratif retiré (charte sobre).
const AccentBand = () => null;

// ─── Carte statistique ────────────────────────────────────────────────────────
const StatCard = ({ value, label, icon }) => (
  <View style={styles.statCard}>
    <View style={styles.statCardInner}>
      <View style={styles.statCardIcon}>
        <Ionicons name={icon} size={20} color={C.blue} />
      </View>
      <Text style={styles.statNumber}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  </View>
);

// ─── Badge type Pushcard ──────────────────────────────────────────────────────
const PushcardBadge = ({ type }) => {
  const config = {
    pushcard: { color: C.pushcardColor, label: 'Pushcard', icon: 'card-outline' },
    TopTop:   { color: C.topTopColor,   label: 'TopTop',   icon: 'trending-up' },
    Owner:    { color: C.ownerColor,    label: 'Owner',    icon: 'star-outline' },
  };
  const cfg = config[type] || config.pushcard;
  return (
    <View style={[styles.badge, { backgroundColor: cfg.color + '20' }]}>
      <Ionicons name={cfg.icon} size={10} color={cfg.color} />
      <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
};

// ─── Badge état du branding ───────────────────────────────────────────────────
const BrandingBadge = ({ etat }) => {
  const cfg = getBrandingConfig(etat);
  return (
    <View style={[styles.badge, { backgroundColor: cfg.color + '20' }]}>
      <Ionicons name="color-palette-outline" size={10} color={cfg.color} />
      <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
};

// ─── Picker Modal ─────────────────────────────────────────────────────────────
const PickerModal = ({ visible, onClose, title, items, loading, onSelect, renderItem }) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
    <View style={styles.modalOverlay}>
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{title}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={22} color={C.textMuted} />
          </TouchableOpacity>
        </View>
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={C.blue} />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.centered}>
            <Text style={styles.emptyDesc}>Aucune option disponible</Text>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.modalItem} onPress={() => onSelect(item)}>
                <Text style={styles.modalItemTxt}>{item.nom}</Text>
                {renderItem && renderItem(item)}
                <Ionicons name="chevron-forward" size={15} color={C.textSoft} />
              </TouchableOpacity>
            )}
            contentContainerStyle={{ paddingBottom: 32 }}
          />
        )}
      </View>
    </View>
  </KeyboardAvoidingView>
</Modal>
);

const emptyForm = {
  first_name: '',
  last_name: '',
  zone: '',
  amount: '',
  phone: '',
  base: '',
  pushcard_type: '',
  etat_branding: '',
  photo: null,
  latitude: null,
  longitude: null,
};

export default function CollectionScreen({ embedded = false }) {
  const [formData, setFormData] = useState(emptyForm);

  // id du pushcard en cours de modification. null = mode création.
  const [editingId, setEditingId] = useState(null);
  // true si l'utilisateur a choisi une nouvelle photo pendant l'édition
  // (sinon on ne renvoie pas 'photo' au serveur pour ne pas écraser
  // l'image existante avec une URL distante non valide)
  const [photoChanged, setPhotoChanged] = useState(false);

  const [vendorProfile, setVendorProfile] = useState(null);
  const [vendorZones, setVendorZones] = useState([]); // Zones du vendeur
  const [quartiers, setQuartiers] = useState([]); // Quartiers de la zone sélectionnée
  const [allQuartiers, setAllQuartiers] = useState([]); // Tous les quartiers (pour recherche)

  const [baseInputMode, setBaseInputMode] = useState('picker');
  const [zoneInputMode, setZoneInputMode] = useState('picker');
  const [purchases, setPurchases] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [showForm, setShowForm] = useState(false);
  useBack(showForm, () => setShowForm(false));  // retour Android : refermer le formulaire
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [stats, setStats] = useState({ total: 0, count: 0, average: 0 });

  // États pour les modals
  const [showBasePicker, setShowBasePicker] = useState(false);
  const [showZonePicker, setShowZonePicker] = useState(false);
  const [loadingQuartiers, setLoadingQuartiers] = useState(false);

  const fadeAnim    = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim   = useRef(new Animated.Value(0.95)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadPurchases();
    loadVendorProfile();
    loadAllQuartiers();
    animateEntrance();
  }, []);

  useEffect(() => { calculateStats(); }, [purchases]);

  // ─── Fonction pour récupérer le profil du vendeur ────────────────────────
  const getAuthHeader = async () => {
    const token = await AsyncStorage.getItem('accessToken');
    return { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' };
  };

  const loadVendorProfile = async () => {
    try {
      const headers = await getAuthHeader();
      const response = await fetch(`${API_BASE}/mobile-vendor/profile-generic/`, { headers });

      if (response.ok) {
        const data = await response.json();
        setVendorProfile(data);

        // Récupère les zones du vendeur depuis le champ 'zones'
        if (data.zones && data.zones.length > 0) {
          setVendorZones(data.zones);
          // Par défaut, sélectionne la première zone
          if (data.zones.length > 0) {
            const firstZone = data.zones[0];
            setFormData(prev => ({ ...prev, base: firstZone }));
            // Charge les quartiers de la première zone
            loadQuartiersByZone(firstZone);
          }
        }
      } else {
        console.error('Erreur chargement profil vendeur:', response.status);
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  // ─── Charger tous les quartiers ───────────────────────────────────────────
  const loadAllQuartiers = async () => {
    try {
      const headers = await getAuthHeader();
      const response = await fetch(`${API_BASE}/quartiers/`, { headers });
      if (response.ok) {
        const data = await response.json();
        setAllQuartiers(Array.isArray(data) ? data : (data.results || []));
      }
    } catch (error) {
      console.error('Erreur chargement quartiers:', error);
    }
  };

  // ─── Charger les quartiers par zone (nom de la zone = nom de la ville) ──
  const loadQuartiersByZone = async (zoneNom, { resetZoneField = true } = {}) => {
    if (!zoneNom) {
      setQuartiers([]);
      return;
    }

    setLoadingQuartiers(true);
    try {
      const headers = await getAuthHeader();

      // Récupère toutes les villes
      const villesRes = await fetch(`${API_BASE}/villes/`, { headers });

      if (villesRes.ok) {
        const villes = await villesRes.json();
        // Trouve la ville correspondant au nom de la zone
        const ville = villes.find(v => v.nom === zoneNom);

        if (ville) {
          // Récupère les quartiers de cette ville
          const quartiersRes = await fetch(
            `${API_BASE}/villes/${ville.id}/quartiers/`,
            { headers }
          );

          if (quartiersRes.ok) {
            const quartiersData = await quartiersRes.json();
            setQuartiers(quartiersData);
            if (resetZoneField) {
              setFormData(prev => ({ ...prev, zone: '' }));
            }
          } else {
            setQuartiers([]);
          }
        } else {
          // Si la zone n'est pas trouvée dans les villes, on filtre tous les quartiers
          const filteredQuartiers = allQuartiers.filter(q => q.ville?.nom === zoneNom);
          setQuartiers(filteredQuartiers);
        }
      }
    } catch (error) {
      console.error('Erreur chargement quartiers par zone:', error);
      setQuartiers([]);
    } finally {
      setLoadingQuartiers(false);
    }
  };

  // ─── Gestion du changement de zone ────────────────────────────────────────
  const handleZoneChange = (zoneValue) => {
    setFormData(prev => ({ ...prev, base: zoneValue }));
    // Charge les quartiers de la zone sélectionnée
    loadQuartiersByZone(zoneValue);
    setShowBasePicker(false);
  };

  const handleQuartierSelect = (quartier) => {
    setFormData(prev => ({ ...prev, zone: quartier.nom }));
    setShowZonePicker(false);
  };

  const toggleBaseInputMode = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const newMode = baseInputMode === 'picker' ? 'text' : 'picker';
    setBaseInputMode(newMode);

    if (newMode === 'picker' && vendorZones.length > 0) {
      setFormData(prev => ({ ...prev, base: vendorZones[0] }));
      loadQuartiersByZone(vendorZones[0]);
    }
  };

  const toggleZoneInputMode = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setZoneInputMode(prev => prev === 'picker' ? 'text' : 'picker');
  };

  const animateEntrance = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideUpAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 40, friction: 8, useNativeDriver: true }),
    ]).start();
  };

  const animateButtonPress = () => {
    Animated.sequence([
      Animated.timing(buttonScale, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.timing(buttonScale, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
  };

  const calculateStats = () => {
    const total = purchases.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const count = purchases.length;
    setStats({ total, count, average: count > 0 ? total / count : 0 });
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    Promise.all([loadPurchases(), loadVendorProfile()]).then(() => setRefreshing(false));
  }, []);

  const loadPurchases = async () => {
    try {
      const headers = await getAuthHeader();
      const response = await fetch(`${API_BASE}/purchases/`, { headers });
      if (response.ok) {
        const data = await response.json();
        setPurchases(data);
        await AsyncStorage.setItem('purchases', JSON.stringify(data));
      } else throw new Error(`HTTP ${response.status}`);
    } catch {
      const saved = await AsyncStorage.getItem('purchases');
      if (saved) setPurchases(JSON.parse(saved));
    }
  };

  const updateFormData = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

  const getLocation = async () => {
    setIsGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { Alert.alert('Permission refusée', "Impossible d'accéder à la localisation"); return; }
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      updateFormData('latitude', location.coords.latitude);
      updateFormData('longitude', location.coords.longitude);
      Animated.sequence([
        Animated.timing(buttonScale, { toValue: 1.1, duration: 150, useNativeDriver: true }),
        Animated.timing(buttonScale, { toValue: 1, duration: 150, useNativeDriver: true }),
      ]).start();
    } catch { Alert.alert('Erreur', "Impossible d'obtenir la localisation"); }
    finally { setIsGettingLocation(false); }
  };

  const pickImage = async () => {
    const { granted } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!granted) { Alert.alert('Permission requise', "Autorisation d'accès aux photos nécessaire"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [4, 3], quality: 0.5, preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible });
    if (!result.canceled) {
      updateFormData('photo', result.assets[0].uri);
      setPhotoChanged(true);
    }
  };

  const takePhoto = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) { Alert.alert('Permission requise', "Autorisation d'accès à la caméra nécessaire"); return; }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.5 });
    if (!result.canceled) {
      updateFormData('photo', result.assets[0].uri);
      setPhotoChanged(true);
    }
  };

  const showImageOptions = () => {
    Alert.alert('Ajouter une photo', 'Choisissez une source', [
      { text: '📷 Appareil photo', onPress: takePhoto },
      { text: '🖼️ Galerie', onPress: pickImage },
      { text: 'Annuler', style: 'cancel' }
    ]);
  };

  const validateForm = () => {
    const { first_name, last_name, zone, amount, phone, base, pushcard_type, etat_branding } = formData;
    if (!first_name.trim())    { Alert.alert('Champ requis', 'Le prénom est requis'); return false; }
    if (!last_name.trim())     { Alert.alert('Champ requis', 'Le nom est requis'); return false; }
    if (!zone.trim())          { Alert.alert('Champ requis', 'Le quartier est requis'); return false; }
    if (!amount.trim())        { Alert.alert('Champ requis', 'Le montant est requis'); return false; }
    if (isNaN(parseFloat(amount))) { Alert.alert('Erreur', 'Le montant doit être un nombre valide'); return false; }
    if (!phone.trim())         { Alert.alert('Champ requis', 'Le numéro de téléphone est requis'); return false; }
    if (!isValidPhone(phone))  { Alert.alert('Numéro invalide', 'Saisissez un numéro ivoirien à 10 chiffres, par exemple 07 08 09 10 11.'); return false; }
    if (!base.trim())          { Alert.alert('Champ requis', 'La zone est requise'); return false; }
    if (!pushcard_type.trim()) { Alert.alert('Champ requis', 'Le type de pushcard est requis'); return false; }
    if (!etat_branding.trim()) { Alert.alert('Champ requis', "L'état du branding est requis"); return false; }
    return true;
  };

  // ─── Réinitialise complètement le formulaire (sortie du mode édition) ───
  const resetForm = (keepBase = '') => {
    setFormData({ ...emptyForm, base: keepBase });
    setEditingId(null);
    setPhotoChanged(false);
  };

  // ─── Prépare le formulaire pour l'édition d'un pushcard existant ────────
  const openEditForm = (purchase) => {
    setFormData({
      first_name: purchase.first_name || '',
      last_name: purchase.last_name || '',
      zone: purchase.zone || '',
      amount: purchase.amount !== undefined && purchase.amount !== null ? String(purchase.amount) : '',
      phone: formatPhone(purchase.phone || ''),
      base: purchase.base || '',
      pushcard_type: purchase.pushcard_type || '',
      etat_branding: purchase.etat_branding || '',
      photo: purchase.photo || null,
      latitude: purchase.latitude ?? null,
      longitude: purchase.longitude ?? null,
    });
    setEditingId(purchase.id);
    setPhotoChanged(false);
    if (purchase.base) {
      loadQuartiersByZone(purchase.base, { resetZoneField: false });
    }
    setShowPurchaseModal(false);
    setShowForm(true);
  };

  const savePurchase = async () => {
    if (!validateForm()) return;
    animateButtonPress();
    setIsLoading(true);
    try {
      const isEditing = !!editingId;
      const fd = new FormData();

      Object.keys(formData).forEach(key => {
        if (key === 'photo') {
          // On ne renvoie la photo que si elle est nouvelle (création,
          // ou édition avec changement d'image). Sinon on laisse le
          // serveur garder l'image déjà stockée.
          if (formData.photo && (!isEditing || photoChanged)) {
            fd.append('photo', fileFor(formData.photo));
          }
          return;
        }
        if (formData[key] !== null && formData[key] !== '') {
          if (key === 'amount') {
            fd.append(key, parseFloat(formData[key]));
          } else {
            // Numéro envoyé en 10 chiffres, sans les espaces d'affichage
            fd.append(key, key === 'phone' ? nationalDigits(formData[key]) : formData[key].toString().trim());
          }
        }
      });

      if (!isEditing) {
        fd.append('purchase_date', new Date().toISOString());
      }

      const headers = await getAuthHeader();
      delete headers['Content-Type'];

      const url = isEditing ? `${API_BASE}/purchases/${editingId}/` : `${API_BASE}/purchases/`;
      const method = isEditing ? 'PATCH' : 'POST';

      const response = await multipartFetch(url, { method, body: fd, headers });
      if (!response.ok) throw new Error(`Erreur serveur: ${response.status}`);
      const responseData = await response.json();

      const updated = isEditing
        ? purchases.map(p => (p.id === editingId ? responseData : p))
        : [responseData, ...purchases];

      setPurchases(updated);
      await AsyncStorage.setItem('purchases', JSON.stringify(updated));

      // Réinitialise le formulaire en gardant la zone sélectionnée
      resetForm(formData.base);
      setShowForm(false);
      Alert.alert('Succès', isEditing ? 'Pushcard mis à jour avec succès !' : 'Pushcard enregistré avec succès !');
    } catch {
      Alert.alert('Erreur', editingId ? 'Impossible de mettre à jour le pushcard' : 'Impossible de sauvegarder le pushcard');
    }
    finally { setIsLoading(false); }
  };

  const formatAmount = (amount) => money(amount);
  const formatDate   = (dateString) => new Date(dateString).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const getPushcardColor = (type) => {
    if (type === 'pushcard') return C.pushcardColor;
    if (type === 'TopTop')   return C.topTopColor;
    if (type === 'Owner')    return C.ownerColor;
    return C.blue;
  };

  const filteredPurchases = purchases
    .filter(p => {
      const q = searchQuery.toLowerCase();
      return p.first_name?.toLowerCase().includes(q) || p.last_name?.toLowerCase().includes(q) ||
             p.phone?.includes(searchQuery.replace(/\s/g, '')) || p.zone?.toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.purchase_date) - new Date(a.purchase_date))
    .slice(0, 20)
    .sort((a, b) => {
      if (sortBy === 'amount') return b.amount - a.amount;
      if (sortBy === 'name')   return (a.first_name || '').localeCompare(b.first_name || '');
      return new Date(b.purchase_date) - new Date(a.purchase_date);
    });

  return (
    <View style={styles.container}>
      {!embedded && (
        <AppHeader title="Clients pushcart" subtitle="Clients servis par la vente ambulante"
          right={<HeaderButton icon="refresh" onPress={onRefresh} accessibilityLabel="Actualiser" />} />
      )}

      {/* Contenu principal */}
      <View style={styles.contentContainer}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardAvoidingView}>
          <ScrollView
            style={styles.scrollView}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.blue]} tintColor={C.blue} />}
          >
            {/* Statistiques */}
            <Animated.View style={[styles.statsWrapper, { opacity: fadeAnim }]}>
              <KpiStrip style={{ marginHorizontal: 0, marginTop: 0 }} items={[
                { value: stats.count, label: 'Clients' },
                { value: formatAmount(stats.total), label: 'Montant total' },
                { value: formatAmount(stats.average), label: 'Panier moyen' },
              ]} />
            </Animated.View>

            {/* Formulaire */}
            <Animated.View style={[styles.formCard, { opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }]}>
              <TouchableOpacity
                style={styles.formHeader}
                onPress={() => {
                  if (showForm && editingId) {
                    // Fermer le formulaire annule aussi l'édition en cours
                    resetForm(formData.base);
                  }
                  setShowForm(!showForm);
                }}
                activeOpacity={0.85}
              >
                <View style={styles.formHeaderGradient}>
                  <View style={styles.formHeaderContent}>
                    <View style={styles.formTitleContainer}>
                      <View style={styles.formTitleIcon}>
                        <Ionicons name={editingId ? 'create-outline' : 'add'} size={20} color={C.blue} />
                      </View>
                      <Text style={styles.formTitle}>{editingId ? 'Modifier le client' : 'Nouveau client'}</Text>
                    </View>
                    <Ionicons name={showForm ? 'chevron-up' : 'chevron-down'} size={22} color={C.blue} />
                  </View>
                </View>
              </TouchableOpacity>

              {showForm && (
                <Animated.View style={styles.formContent}>
                  {/* Prénom & Nom */}
                  <View style={styles.inputRow}>
                    <View style={[styles.inputGroup, styles.halfInput]}>
                      <Text style={styles.label}>Prénom *</Text>
                      <TextInput
                        style={styles.input}
                        value={formData.first_name}
                        onChangeText={(v) => updateFormData('first_name', v)}
                        placeholder="Prénom du client"
                        placeholderTextColor={C.textSoft}
                      />
                    </View>
                    <View style={[styles.inputGroup, styles.halfInput]}>
                      <Text style={styles.label}>Nom *</Text>
                      <TextInput
                        style={styles.input}
                        value={formData.last_name}
                        onChangeText={(v) => updateFormData('last_name', v)}
                        placeholder="Nom du client"
                        placeholderTextColor={C.textSoft}
                      />
                    </View>
                  </View>

                  {/* Téléphone */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Téléphone *</Text>
                    <TextInput
                      style={styles.input}
                      value={formData.phone}
                      onChangeText={(v) => updateFormData('phone', formatPhone(v))}
                      placeholder="07 08 09 10 11"
                      placeholderTextColor={C.textSoft}
                      keyboardType="phone-pad"
                      maxLength={14}
                    />
                    {!!operatorOf(formData.phone) && (
                      <Text style={{ fontSize: 12, marginTop: 4, fontWeight: '600', color: operatorOf(formData.phone).color }}>
                        {operatorOf(formData.phone).label}
                      </Text>
                    )}
                  </View>

                  {/* Type Pushcard */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Type Pushcard *</Text>
                    <View style={styles.radioGroup}>
                      {['pushcard', 'TopTop', 'Owner'].map((type) => (
                        <TouchableOpacity
                          key={type}
                          style={[
                            styles.radioButton,
                            formData.pushcard_type === type && [
                              styles.radioButtonSelected,
                              { backgroundColor: getPushcardColor(type), borderColor: getPushcardColor(type) }
                            ]
                          ]}
                          onPress={() => updateFormData('pushcard_type', type)}
                        >
                          <Text style={[styles.radioText, formData.pushcard_type === type && styles.radioTextSelected]}>
                            {type}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* État du branding */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>État du branding *</Text>
                    <View style={styles.radioGroup}>
                      {BRANDING_OPTIONS.map((opt) => (
                        <TouchableOpacity
                          key={opt.value}
                          style={[
                            styles.radioButton,
                            formData.etat_branding === opt.value && [
                              styles.radioButtonSelected,
                              { backgroundColor: opt.color, borderColor: opt.color }
                            ]
                          ]}
                          onPress={() => updateFormData('etat_branding', opt.value)}
                        >
                          <Text style={[styles.radioText, formData.etat_branding === opt.value && styles.radioTextSelected]}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  {/* Base - Zones du vendeur (District) */}
                  <View style={styles.inputGroup}>
                    <View style={styles.inputHeader}>
                      <Text style={styles.label}>Zone / District *</Text>
                      <TouchableOpacity style={styles.modeToggle} onPress={toggleBaseInputMode}>
                        <Ionicons name={baseInputMode === 'picker' ? 'create-outline' : 'list-outline'} size={16} color={C.blue} />
                        <Text style={styles.modeToggleText}>{baseInputMode === 'picker' ? 'Saisir' : 'Liste'}</Text>
                      </TouchableOpacity>
                    </View>
                    {baseInputMode === 'picker' ? (
                      <TouchableOpacity
                        style={[styles.geoSelectBtn, formData.base && styles.geoSelectBtnFilled]}
                        onPress={() => setShowBasePicker(true)}
                      >
                        <Ionicons name="map-outline" size={16} color={formData.base ? C.blue : C.textSoft} />
                        <Text style={[styles.geoSelectTxt, formData.base && { color: C.textMain, fontWeight: '600' }]}>
                          {formData.base || 'Sélectionner une zone'}
                        </Text>
                        <Ionicons name="chevron-down" size={14} color={C.textSoft} />
                      </TouchableOpacity>
                    ) : (
                      <TextInput
                        style={styles.input}
                        value={formData.base}
                        onChangeText={(v) => updateFormData('base', v)}
                        placeholder="Saisir la zone"
                        placeholderTextColor={C.textSoft}
                      />
                    )}
                  </View>

                  {/* Zone de vente - Quartiers de la zone sélectionnée */}
                  <View style={styles.inputGroup}>
                    <View style={styles.inputHeader}>
                      <Text style={styles.label}>Quartier *</Text>
                      <TouchableOpacity style={styles.modeToggle} onPress={toggleZoneInputMode}>
                        <Ionicons name={zoneInputMode === 'picker' ? 'create-outline' : 'list-outline'} size={16} color={C.blue} />
                        <Text style={styles.modeToggleText}>{zoneInputMode === 'picker' ? 'Saisir' : 'Liste'}</Text>
                      </TouchableOpacity>
                    </View>
                    {zoneInputMode === 'picker' ? (
                      <TouchableOpacity
                        style={[
                          styles.geoSelectBtn,
                          formData.zone && styles.geoSelectBtnFilled,
                          !formData.base && styles.geoSelectBtnDisabled
                        ]}
                        onPress={() => {
                          if (formData.base) {
                            setShowZonePicker(true);
                          } else {
                            Alert.alert('Info', 'Veuillez d\'abord sélectionner une zone');
                          }
                        }}
                      >
                        <Ionicons name="location-outline" size={16} color={formData.zone ? C.blue : C.textSoft} />
                        <Text style={[styles.geoSelectTxt, formData.zone && { color: C.textMain, fontWeight: '600' }]}>
                          {formData.zone || (formData.base ? 'Sélectionner un quartier' : "Choisir une zone d'abord")}
                        </Text>
                        <Ionicons name="chevron-down" size={14} color={C.textSoft} />
                      </TouchableOpacity>
                    ) : (
                      <TextInput
                        style={styles.input}
                        value={formData.zone}
                        onChangeText={(v) => updateFormData('zone', v)}
                        placeholder="Saisir le quartier"
                        placeholderTextColor={C.textSoft}
                      />
                    )}
                  </View>

                  {/* Montant */}
                  <View style={styles.inputGroup}>
                    <Text style={styles.label}>Chiffre d'affaire (FCFA) *</Text>
                    <TextInput
                      style={styles.input}
                      value={formData.amount}
                      onChangeText={(v) => updateFormData('amount', v)}
                      placeholder="0"
                      placeholderTextColor={C.textSoft}
                      keyboardType="numeric"
                    />
                  </View>

                  {/* Actions géoloc + photo */}
                  <View style={styles.actionButtons}>
                    <TouchableOpacity style={[styles.actionButton, styles.locationButton]} onPress={getLocation} disabled={isGettingLocation}>
                      {isGettingLocation ? (
                        <ActivityIndicator size="small" color={C.blue} />
                      ) : (
                        <>
                          <Ionicons name="location-outline" size={18} color={formData.latitude ? C.success : C.blue} />
                          <Text style={styles.actionButtonText}>{formData.latitude ? 'Localisé ✓' : 'Localisation'}</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionButton, styles.photoButton]} onPress={showImageOptions}>
                      <Ionicons name="camera-outline" size={18} color={formData.photo ? C.success : C.blueLight} />
                      <Text style={styles.actionButtonText}>{formData.photo ? 'Photo ✓' : 'Ajouter photo'}</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Bouton annuler l'édition */}
                  {editingId && (
                    <TouchableOpacity
                      style={styles.cancelEditButton}
                      onPress={() => { resetForm(formData.base); setShowForm(false); }}
                    >
                      <Text style={styles.cancelEditButtonText}>Annuler la modification</Text>
                    </TouchableOpacity>
                  )}

                  {/* Bouton enregistrer */}
                  <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
                    <TouchableOpacity
                      style={[styles.saveButton, isLoading && styles.saveButtonDisabled]}
                      onPress={savePurchase}
                      disabled={isLoading}
                    >
                      <LinearGradient colors={[C.headerStart, C.headerMid]} style={styles.saveButtonGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                        {isLoading ? (
                          <ActivityIndicator color={C.white} size="small" />
                        ) : (
                          <View style={styles.saveButtonContent}>
                            <Text style={styles.saveButtonText}>{editingId ? 'Mettre à jour' : 'Enregistrer'}</Text>
                            <Ionicons name="checkmark-circle-outline" size={20} color={C.white} />
                          </View>
                        )}
                      </LinearGradient>
                      <LinearGradient
                        colors={[C.headerEnd, C.blueLight, C.headerEnd]}
                        style={styles.buttonUnderline}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                      />
                    </TouchableOpacity>
                  </Animated.View>
                </Animated.View>
              )}
            </Animated.View>

            {/* Liste des pushcards */}
            <Animated.View style={[styles.listCard, { opacity: fadeAnim }]}>
              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Mes clients</Text>
                <View style={styles.listCount}>
                  <Text style={styles.listCountText}>{filteredPurchases.length}</Text>
                </View>
              </View>

              {/* Recherche */}
              <View style={styles.searchContainer}>
                <Ionicons name="search-outline" size={18} color={C.textSoft} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Rechercher..."
                  placeholderTextColor={C.textSoft}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={18} color={C.textSoft} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Filtres tri */}
              <View style={styles.filterTabs}>
                {[
                  { key: 'date',   label: 'Récent',  icon: 'time-outline' },
                  { key: 'amount', label: 'Montant', icon: 'cash-outline' },
                  { key: 'name',   label: 'Nom',     icon: 'person-outline' }
                ].map((tab) => (
                  <TouchableOpacity
                    key={tab.key}
                    style={[styles.filterTab, sortBy === tab.key && styles.filterTabActive]}
                    onPress={() => setSortBy(tab.key)}
                  >
                    <Ionicons name={tab.icon} size={14} color={sortBy === tab.key ? C.white : C.textMuted} />
                    <Text style={[styles.filterTabText, sortBy === tab.key && styles.filterTabTextActive]}>{tab.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Liste */}
              {filteredPurchases.length === 0 ? (
                <View style={styles.emptyState}>
                  <View style={styles.emptyIcon}>
                    <Ionicons name="receipt-outline" size={48} color={C.textSoft} />
                  </View>
                  <Text style={styles.emptyStateTitle}>{searchQuery ? 'Aucun résultat' : 'Aucun pushcard'}</Text>
                  <Text style={styles.emptyStateText}>
                    {searchQuery ? 'Aucun pushcard ne correspond à votre recherche' : 'Commencez par ajouter votre premier pushcard'}
                  </Text>
                </View>
              ) : (
                filteredPurchases.map((purchase, index) => (
                  <TouchableOpacity
                    key={purchase.id || index}
                    style={styles.purchaseItem}
                    onPress={() => { setSelectedPurchase(purchase); setShowPurchaseModal(true); }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.purchaseIndicator, { backgroundColor: getPushcardColor(purchase.pushcard_type) }]} />
                    <View style={styles.purchaseAvatar}>
                      <Text style={styles.avatarText}>
                        {purchase.first_name?.charAt(0)}{purchase.last_name?.charAt(0)}
                      </Text>
                    </View>
                    <View style={styles.purchaseInfo}>
                      <Text style={styles.purchaseName}>{purchase.first_name} {purchase.last_name}</Text>
                      <Text style={styles.purchasePhone}>{formatPhone(purchase.phone)}</Text>
                      <Text style={styles.purchaseZone} numberOfLines={1}>
                        {[purchase.zone, formatDate(purchase.purchase_date)].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <View style={styles.purchaseAmount}>
                      <Text style={styles.amountText}>{formatAmount(purchase.amount)}</Text>
                      <View style={styles.badgeRow}>
                        <PushcardBadge type={purchase.pushcard_type} />
                        <BrandingBadge etat={purchase.etat_branding} />
                      </View>
                    </View>
                    <Ionicons name="chevron-forward-outline" size={18} color={C.textSoft} />
                  </TouchableOpacity>
                ))
              )}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Modal de sélection de zone (Base) */}
      <PickerModal
        visible={showBasePicker}
        onClose={() => setShowBasePicker(false)}
        title="Choisir une zone"
        items={vendorZones.map((zone, index) => ({ id: index, nom: zone }))}
        loading={false}
        onSelect={(item) => handleZoneChange(item.nom)}
      />

      {/* Modal de sélection de quartier (Zone) */}
      <PickerModal
        visible={showZonePicker}
        onClose={() => setShowZonePicker(false)}
        title="Choisir un quartier"
        items={quartiers}
        loading={loadingQuartiers}
        onSelect={handleQuartierSelect}
        renderItem={(item) => (
          <Text style={styles.modalItemSub}>{item.ville?.nom || 'Quartier'}</Text>
        )}
      />

      {/* Modal de détail */}
      <Modal visible={showPurchaseModal} transparent animationType="slide" onRequestClose={() => setShowPurchaseModal(false)} statusBarTranslucent navigationBarTranslucent>
<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <LinearGradient colors={[C.headerStart, C.headerMid, C.headerEnd]} style={styles.modalHeader}>
              <AccentBand />
              <View style={styles.modalHeaderContent}>
                <Text style={styles.modalTitle}>Détails du Pushcard</Text>
                <TouchableOpacity onPress={() => setShowPurchaseModal(false)}>
                  <Ionicons name="close-outline" size={24} color={C.white} />
                </TouchableOpacity>
              </View>
            </LinearGradient>

            {selectedPurchase && (
              <>
                <ScrollView style={styles.modalContent}>
                  <View style={styles.detailSection}>
                    {[
                      { icon: 'person-outline',   label: 'Client',    value: `${selectedPurchase.first_name} ${selectedPurchase.last_name}` },
                      { icon: 'call-outline',      label: 'Téléphone', value: formatPhone(selectedPurchase.phone) },
                      { icon: 'business-outline',  label: 'Zone',      value: selectedPurchase.base },
                      { icon: 'location-outline',  label: 'Quartier',  value: selectedPurchase.zone },
                      { icon: 'calendar-outline',  label: 'Date',      value: formatDate(selectedPurchase.purchase_date) },
                    ].map((row, i) => (
                      <View key={i} style={styles.detailRow}>
                        <Ionicons name={row.icon} size={20} color={C.textMuted} />
                        <View style={styles.detailText}>
                          <Text style={styles.detailLabel}>{row.label}</Text>
                          <Text style={styles.detailValue}>{row.value}</Text>
                        </View>
                      </View>
                    ))}

                    <View style={styles.detailRow}>
                      <Ionicons name="pricetag-outline" size={20} color={C.textMuted} />
                      <View style={styles.detailText}>
                        <Text style={styles.detailLabel}>Type</Text>
                        <Text style={[styles.detailValue, { color: getPushcardColor(selectedPurchase.pushcard_type) }]}>
                          {selectedPurchase.pushcard_type}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="color-palette-outline" size={20} color={C.textMuted} />
                      <View style={styles.detailText}>
                        <Text style={styles.detailLabel}>État du branding</Text>
                        <Text style={[styles.detailValue, { color: getBrandingConfig(selectedPurchase.etat_branding).color }]}>
                          {getBrandingConfig(selectedPurchase.etat_branding).label}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.detailRow}>
                      <Ionicons name="cash-outline" size={20} color={C.textMuted} />
                      <View style={styles.detailText}>
                        <Text style={styles.detailLabel}>Montant</Text>
                        <Text style={[styles.detailValue, styles.amountHighlight]}>
                          {formatAmount(selectedPurchase.amount)}
                        </Text>
                      </View>
                    </View>

                    {selectedPurchase.photo && (
                      <View style={styles.photoSection}>
                        <Text style={styles.photoLabel}>Photo</Text>
                        <Image source={{ uri: selectedPurchase.photo }} style={styles.detailPhoto} />
                      </View>
                    )}
                  </View>
                </ScrollView>

                <TouchableOpacity
                  style={styles.editButton}
                  onPress={() => openEditForm(selectedPurchase)}
                >
                  <Ionicons name="create-outline" size={18} color={C.white} />
                  <Text style={styles.editButtonText}>Modifier ce pushcard</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
</Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },

  // ── Header ──
  headerGradient: { paddingTop: Platform.OS === 'ios' ? 50 : 40, paddingBottom: 8, overflow: 'hidden' },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 24, fontWeight: '700', color: C.white },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  syncButton: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Layout ──
  contentContainer: { flex: 1, backgroundColor: C.bg },
  keyboardAvoidingView: { flex: 1 },
  scrollView: { flex: 1 },

  // ── Stats ──
  statsWrapper: { paddingHorizontal: 16, marginTop: 16 },
  statsScroll: { gap: 12, paddingRight: 16 },
  statCard: { width: Math.min(width * 0.28, 170), borderRadius: 16, overflow: 'hidden' }, // plafonnée sur tablette
  statCardInner: {
    padding: 12, alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: 1, borderColor: C.border,
    borderRadius: 16,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 5, elevation: 2,
  },
  statCardIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  statNumber: { fontSize: 15, fontWeight: '700', color: C.textMain, marginBottom: 2 },
  statLabel: { fontSize: 10, color: C.textMuted },

  // ── Formulaire ──
  formCard: {
    marginHorizontal: 16, marginTop: 16,
    borderRadius: 20, overflow: 'hidden',
    backgroundColor: C.surface,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 4,
    borderWidth: 1, borderColor: C.border,
  },
  formHeader: { overflow: 'hidden' },
  formHeaderGradient: { overflow: 'hidden', backgroundColor: C.surface },
  formHeaderContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  formTitleContainer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  formTitleIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center' },
  formTitle: { fontSize: 16, fontWeight: '600', color: C.blue },
  formContent: { padding: 18, backgroundColor: C.surface },

  // ── Inputs ──
  inputRow: { flexDirection: 'row', gap: 12 },
  halfInput: { flex: 1 },
  inputGroup: { marginBottom: 16 },
  inputHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '600', color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  modeToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.bluePale, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  modeToggleText: { fontSize: 11, color: C.blue, fontWeight: '500' },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, color: C.textMain, backgroundColor: C.bluePale2,
  },

  // ── Geo Select ──
  geoSelectBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    height: 48, paddingHorizontal: 14, borderRadius: 12,
    borderWidth: 1.5, borderColor: C.border, backgroundColor: C.bluePale2,
  },
  geoSelectBtnFilled: { borderColor: C.blue, backgroundColor: C.bluePale },
  geoSelectBtnDisabled: { opacity: 0.45 },
  geoSelectTxt: { flex: 1, fontSize: 14, color: C.textSoft },

  // ── Modals ──
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    minHeight: 200,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: C.textMain },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
    gap: 10,
  },
  modalItemTxt: { flex: 1, fontSize: 15, color: C.textMain, fontWeight: '500' },
  modalItemSub: { fontSize: 12, color: C.textSoft },

  // ── Radio buttons ──
  radioGroup: { flexDirection: 'row', gap: 10 },
  radioButton: {
    flex: 1, paddingVertical: 10, borderRadius: 10,
    borderWidth: 1.5, borderColor: C.border,
    alignItems: 'center', backgroundColor: C.bluePale2,
  },
  radioButtonSelected: { borderColor: 'transparent' },
  radioText: { fontSize: 13, fontWeight: '500', color: C.textMuted },
  radioTextSelected: { color: C.white, fontWeight: '600' },

  // ── Action buttons ──
  actionButtons: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  actionButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5,
  },
  locationButton: { borderColor: C.blue, backgroundColor: C.bluePale },
  photoButton:   { borderColor: C.border, backgroundColor: C.bluePale2 },
  actionButtonText: { fontSize: 13, fontWeight: '500', color: C.textMain },

  // ── Annuler édition ──
  cancelEditButton: {
    alignItems: 'center', paddingVertical: 10, marginBottom: 12,
    borderRadius: 10, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.bluePale2,
  },
  cancelEditButtonText: { fontSize: 13, fontWeight: '600', color: C.textMuted },

  // ── Save button ──
  saveButton: { borderRadius: 12, overflow: 'hidden', shadowColor: C.blue, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6 },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonGradient: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  saveButtonContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saveButtonText: { fontSize: 16, fontWeight: '600', color: C.white },
  buttonUnderline: { height: 3, marginTop: -2, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, opacity: 0.4 },

  // ── Liste ──
  listCard: {
    backgroundColor: C.surface, marginHorizontal: 16, marginVertical: 16,
    borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: C.border,
    shadowColor: C.blue, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  listTitle: { fontSize: 16, fontWeight: '700', color: C.textMain },
  listCount: { backgroundColor: C.bluePale, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: C.border },
  listCountText: { fontSize: 12, fontWeight: '600', color: C.blue },

  // ── Recherche ──
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.bluePale2, borderRadius: 12,
    paddingHorizontal: 14, marginBottom: 16,
    borderWidth: 1.5, borderColor: C.border,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: C.textMain },

  // ── Filtres ──
  filterTabs: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterTab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 8, borderRadius: 10,
    backgroundColor: C.bluePale2, borderWidth: 1, borderColor: C.border,
  },
  filterTabActive: { backgroundColor: C.blue, borderColor: C.blue },
  filterTabText: { fontSize: 12, fontWeight: '500', color: C.textMuted },
  filterTabTextActive: { color: C.white },

  // ── État vide ──
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  emptyStateTitle: { fontSize: 16, fontWeight: '600', color: C.textMain, marginBottom: 6 },
  emptyStateText: { fontSize: 13, color: C.textSoft, textAlign: 'center' },

  // ── Items purchase ──
  purchaseItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.borderLight,
  },
  purchaseIndicator: { width: 3, height: 40, borderRadius: 2, marginRight: 12 },
  purchaseAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.bluePale, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontSize: 16, fontWeight: '600', color: C.blue },
  purchaseInfo: { flex: 1 },
  purchaseName: { fontSize: 15, fontWeight: '600', color: C.textMain, marginBottom: 2 },
  purchasePhone: { fontSize: 12, color: C.textMuted, marginBottom: 4 },
  purchaseMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  purchaseZone: { fontSize: 11, color: C.textSoft },
  purchaseDate: { fontSize: 11, color: C.textSoft },
  purchaseAmount: { alignItems: 'flex-end', marginRight: 8 },
  amountText: { fontSize: 14, fontWeight: '600', color: C.blue, marginBottom: 4 },
  badgeRow: { flexDirection: 'row', gap: 4 },

  // ── Badge ──
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '600' },

  // ── Modal détail ──
  modalContainer: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', overflow: 'hidden' },
  modalHeader: { overflow: 'hidden' },
  modalHeaderContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: C.white },
  modalContent: { padding: 20 },
  detailSection: { gap: 16 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  detailText: { flex: 1 },
  detailLabel: { fontSize: 11, color: C.textSoft, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.5 },
  detailValue: { fontSize: 15, fontWeight: '500', color: C.textMain },
  amountHighlight: { color: C.blue, fontWeight: '700' },
  photoSection: { marginTop: 8 },
  photoLabel: { fontSize: 12, fontWeight: '600', color: C.textMuted, marginBottom: 8 },
  detailPhoto: { width: '100%', height: 200, borderRadius: 12 },

  // ── Bouton modifier (modal détail) ──
  editButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.blue, marginHorizontal: 20, marginBottom: 20, marginTop: 4,
    paddingVertical: 14, borderRadius: 12,
  },
  editButtonText: { fontSize: 14, fontWeight: '600', color: C.white },

  // ── Centered ──
  centered: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  emptyDesc: { fontSize: 13, color: C.textSoft, textAlign: 'center' },
});