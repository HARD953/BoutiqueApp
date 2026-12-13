// Connexion à LanfiaLink Commerce : écran de marque plein écran, puis formulaire dans une feuille qui monte du bas.
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text, TextInput } from '../AppText';
import { Ionicons } from '@expo/vector-icons';

import { login, logout, requestSignupCode, signup } from '../api';
import { t } from '../i18n';
import { LanguageChips } from '../i18n/LanguagePicker';
import BrandSplash, { BRAND } from '../BrandSplash';
import { formatPhone, isValidPhone, nationalDigits, operatorOf } from '../phone';

const INK = '#0F1E33';
const MUTED = '#64748B';
const FIELD = '#F2F6FB';
const ERROR = '#EF4444';

export default function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState('login'); // login | signup
  if (mode === 'signup') return <SignupForm onLogin={onLogin} onCancel={() => setMode('login')} />;
  return <LoginForm onLogin={onLogin} onSignup={() => setMode('signup')} />;
}

/** Boutique recensée sans compte : numéro de la fiche → code SMS + mot de passe → connectée. */
function SignupForm({ onLogin, onCancel }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);

  const run = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e.status === 0 ? 'Impossible de joindre le serveur. Vérifiez votre réseau.' : e.message); }
    finally { setBusy(false); }
  };
  const askCode = () => run(async () => { const r = await requestSignupCode(nationalDigits(phone)); setInfo(r.detail); setSent(true); });
  const create = () => run(async () => onLogin(await signup(nationalDigits(phone), code.trim(), password)));
  const ready = !sent ? isValidPhone(phone) : code.length >= 6 && password.length >= 8;

  return (
    <BrandSplash product="commerce">
      <Text style={st.title}>Créer le compte de ma boutique</Text>
      <Text style={st.subtitle}>Pour une boutique déjà recensée par un agent LanfiaLink. Le code est envoyé au numéro inscrit sur sa fiche.</Text>
      <View style={{ gap: 12, marginTop: 16 }}>
        <View style={st.field}>
          <Ionicons name="call-outline" size={19} color={MUTED} />
          <TextInput style={st.input} value={phone} onChangeText={(v) => setPhone(formatPhone(v))} keyboardType="phone-pad"
            placeholder="Numéro de la boutique (07 …)" placeholderTextColor={MUTED} editable={!busy && !sent} maxLength={14} testID="signup-phone" />
          {!!operatorOf(phone) && <Text style={[st.operator, { color: operatorOf(phone).color }]}>{operatorOf(phone).label}</Text>}
        </View>
        {sent && <>
          {!!info && <Text style={[st.subtitle, { marginTop: 0 }]}>{info}</Text>}
          <View style={st.field}>
            <Ionicons name="keypad-outline" size={19} color={MUTED} />
            <TextInput style={st.input} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6}
              placeholder="Code reçu par SMS" placeholderTextColor={MUTED} testID="signup-code" />
          </View>
          <View style={st.field}>
            <Ionicons name="lock-closed-outline" size={19} color={MUTED} />
            <TextInput style={st.input} value={password} onChangeText={setPassword} secureTextEntry
              placeholder="Choisissez un mot de passe (8 caractères au moins)" placeholderTextColor={MUTED} testID="signup-password" />
          </View>
        </>}
      </View>
      {!!error && (
        <View style={st.errorBox}><Ionicons name="alert-circle" size={16} color={ERROR} /><Text style={st.errorText}>{error}</Text></View>
      )}
      <TouchableOpacity style={[st.button, (busy || !ready) && { opacity: 0.55 }]} disabled={busy || !ready}
        onPress={sent ? create : askCode} activeOpacity={0.85} testID="signup-submit">
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.buttonText}>{sent ? 'Créer mon compte' : 'Recevoir le code'}</Text>}
      </TouchableOpacity>
      <TouchableOpacity style={st.support} onPress={sent ? () => { setSent(false); setCode(''); } : onCancel}>
        <Ionicons name="arrow-back" size={15} color={MUTED} />
        <Text style={st.supportText}>{sent ? 'Changer de numéro' : "J'ai déjà un compte"}</Text>
      </TouchableOpacity>
    </BrandSplash>
  );
}

function LoginForm({ onLogin, onSignup }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [focus, setFocus] = useState(null);
  const shake = useRef(new Animated.Value(0)).current;
  const passwordRef = useRef(null);

  const animateShake = () => Animated.sequence([8, -8, 5, -5, 0].map((v) =>
    Animated.timing(shake, { toValue: v, duration: 55, useNativeDriver: true }))).start();

  const submit = async () => {
    if (!username.trim() || !password) { animateShake(); return; }
    setBusy(true); setError(null);
    try {
      onLogin(await login(username.trim(), password));
    } catch (e) {
      await logout();
      setError(e.status === 404 ? t('login.noProfile') : e.status === 0 ? 'Impossible de joindre le serveur. Vérifiez votre réseau.' : e.message);
      animateShake();
    } finally { setBusy(false); }
  };

  const help = () => Alert.alert("Besoin d'aide ?",
    "Votre identifiant vous est remis par votre distributeur ou par LanfiaLink. En cas d'oubli du mot de passe, demandez-lui de vous en définir un nouveau.");

  return (
    <BrandSplash product="commerce">
      <Animated.View style={{ transform: [{ translateX: shake }] }}>
        <Text style={st.title}>Bienvenue 👋</Text>
        <Text style={st.subtitle}>{t('login.tagline')}</Text>
        <View style={{ marginTop: 10, marginBottom: 16 }}><LanguageChips light /></View>

        <View style={{ gap: 12 }}>
          <View style={[st.field, focus === 'u' && st.fieldFocused]}>
            <Ionicons name="person-outline" size={19} color={focus === 'u' ? BRAND : MUTED} />
            <TextInput style={st.input} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false}
              placeholder={t('login.username')} placeholderTextColor={MUTED} returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()} onFocus={() => setFocus('u')} onBlur={() => setFocus(null)}
              editable={!busy} testID="username" />
          </View>
          <View style={[st.field, focus === 'p' && st.fieldFocused]}>
            <Ionicons name="lock-closed-outline" size={19} color={focus === 'p' ? BRAND : MUTED} />
            <TextInput ref={passwordRef} style={st.input} value={password} onChangeText={setPassword} secureTextEntry={!showPassword}
              placeholder={t('login.password')} placeholderTextColor={MUTED} returnKeyType="go" onSubmitEditing={submit}
              onFocus={() => setFocus('p')} onBlur={() => setFocus(null)} editable={!busy} testID="password" />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)} hitSlop={10} accessibilityLabel="Afficher le mot de passe">
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} color={MUTED} />
            </TouchableOpacity>
          </View>
        </View>

        {!!error && (
          <View style={st.errorBox}>
            <Ionicons name="alert-circle" size={16} color={ERROR} />
            <Text style={st.errorText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity style={[st.button, (!username || !password) && { opacity: 0.55 }]} onPress={submit}
          disabled={busy || !username || !password} activeOpacity={0.85} testID="login">
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.buttonText}>{t('login.submit')}</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={st.support} onPress={onSignup} testID="go-signup">
          <Ionicons name="storefront-outline" size={15} color={MUTED} />
          <Text style={st.supportText}>Ma boutique n'a pas de compte ? <Text style={st.link}>Le créer</Text></Text>
        </TouchableOpacity>
        <TouchableOpacity style={[st.support, { marginTop: 8 }]} onPress={help}>
          <Ionicons name="help-circle-outline" size={15} color={MUTED} />
          <Text style={st.supportText}>Mot de passe oublié ? <Text style={st.link}>Obtenir de l'aide</Text></Text>
        </TouchableOpacity>
      </Animated.View>
    </BrandSplash>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '900', color: INK, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: MUTED, marginTop: 4 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: FIELD, borderRadius: 16,
    paddingHorizontal: 14, height: 56, borderWidth: 1.5, borderColor: 'transparent' },
  fieldFocused: { borderColor: BRAND, backgroundColor: '#fff' },
  input: { flex: 1, fontSize: 16, color: INK },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10, marginTop: 12 },
  errorText: { color: ERROR, fontSize: 13, flex: 1 },
  button: { marginTop: 20, height: 56, borderRadius: 28, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  support: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  supportText: { color: MUTED, fontSize: 13 },
  link: { color: BRAND, fontWeight: '700' },
  operator: { fontSize: 12, fontWeight: '700' },
});
