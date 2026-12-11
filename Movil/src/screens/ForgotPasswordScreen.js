import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { requestPasswordReset, resetPasswordWithToken } from '../services/api';

export default function ForgotPasswordScreen({ initialEmail = '', onBackToLogin }) {
  const [step, setStep] = useState(1); // 1: Pedir email | 2: Pegar token y nueva clave
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRequestToken = async () => {
    if (!email.trim()) {
      Alert.alert('Correo requerido', 'Ingresa tu correo electrónico registrado.');
      return;
    }

    setLoading(true);
    try {
      const res = await requestPasswordReset({ email: email.trim() });
      setShowPassword(false);
      setShowPasswordConfirm(false);
      setStep(2); // Avanza directo al formulario de token y nueva contraseña
      Alert.alert(
        '¡Enviado!',
        res?.message || 'Revisa tu correo electrónico para copiar el token de recuperación.'
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'No se pudo procesar la solicitud.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim() || !token.trim() || !password) {
      Alert.alert('Campos requeridos', 'Completa correo, token y nueva contraseña.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Contraseña corta', 'La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== passwordConfirm) {
      Alert.alert('Atención', 'Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const res = await resetPasswordWithToken({
        email: email.trim(),
        token: token.trim(),
        password,
        password_confirmation: passwordConfirm,
      });
      Alert.alert(
        '¡Éxito!',
        res?.message || 'Contraseña actualizada correctamente.',
        [{ text: 'Ir a Iniciar Sesión', onPress: onBackToLogin }]
      );
    } catch (err) {
      Alert.alert('Error', err.message || 'Token inválido o expirado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topBanner}>
        <View style={styles.redAccentBar} />
        <Text style={styles.brand}>
          JACKETS<Text style={styles.brandRed}>CORP</Text>
        </Text>
        <Text style={styles.subtitle}>Recuperar Contraseña</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.stepTitle}>
          {step === 1 ? 'Paso 1: Solicitar token' : 'Paso 2: Restablecer contraseña'}
        </Text>
        <Text style={styles.stepSub}>
          {step === 1
            ? 'Ingresa tu correo registrado para enviarte el token de recuperación.'
            : 'Pega el token que llegó a tu correo y define tu nueva contraseña.'}
        </Text>

        <Text style={styles.label}>CORREO ELECTRÓNICO</Text>
        <TextInput
          style={styles.input}
          placeholder="Ingresa tu correo registrado"
          placeholderTextColor="#64748B"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
          editable={step === 1}
        />

        {step === 1 ? (
          <>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleRequestToken}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Enviar enlace de recuperación</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryLinkBtn}
              onPress={() => setStep(2)}
            >
              <Text style={styles.secondaryLinkText}>Ya tengo un token</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>TOKEN DE RECUPERACIÓN</Text>
            <TextInput
              style={styles.input}
              placeholder="Pega el token recibido en tu correo"
              placeholderTextColor="#64748B"
              autoCapitalize="none"
              value={token}
              onChangeText={setToken}
            />

            <Text style={styles.label}>NUEVA CONTRASEÑA</Text>
            <View style={styles.passwordBox}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPassword((prev) => !prev)}
              >
                <Text style={styles.eyeText}>{showPassword ? 'Ocultar' : 'Ver'}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>CONFIRMAR CONTRASEÑA</Text>
            <View style={styles.passwordBox}>
              <TextInput
                style={styles.passwordInput}
                placeholder="Repite la contraseña"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPasswordConfirm}
                value={passwordConfirm}
                onChangeText={setPasswordConfirm}
              />
              <TouchableOpacity
                style={styles.eyeBtn}
                onPress={() => setShowPasswordConfirm((prev) => !prev)}
              >
                <Text style={styles.eyeText}>
                  {showPasswordConfirm ? 'Ocultar' : 'Ver'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleResetPassword}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Restablecer contraseña</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryLinkBtn}
              onPress={() => {
                setShowPassword(false);
                setShowPasswordConfirm(false);
                setStep(1);
              }}
            >
              <Text style={styles.secondaryLinkText}>Reenviar token o cambiar correo</Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={styles.backBtn} onPress={onBackToLogin}>
          <Text style={styles.backText}>← Volver al Iniciar Sesión</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#0F294A',
  },
  topBanner: {
    backgroundColor: '#1E3A8A',
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#2563EB',
    alignItems: 'center',
  },
  redAccentBar: {
    width: 48,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#DC2626',
    marginBottom: 10,
  },
  brand: {
    fontSize: 26,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 1,
  },
  brandRed: {
    color: '#EF4444',
  },
  subtitle: {
    fontSize: 13,
    color: '#DBEAFE',
    textAlign: 'center',
    marginTop: 4,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 4,
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E3A8A',
    marginBottom: 4,
  },
  stepSub: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 14,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 5,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    fontSize: 14,
    color: '#0F172A',
  },
  passwordBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    marginBottom: 12,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0F172A',
  },
  eyeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  eyeText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 12,
  },
  primaryBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: '#DC2626',
  },
  saveBtn: {
    backgroundColor: '#15803D',
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryLinkBtn: {
    marginTop: 12,
    alignItems: 'center',
  },
  secondaryLinkText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
  backBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  backText: {
    color: '#1E3A8A',
    fontWeight: '700',
    fontSize: 14,
  },
});