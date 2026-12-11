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
import { loginRequest, registerRequest } from '../services/api';
import ForgotPasswordScreen from './ForgotPasswordScreen';

const DISABLED_USER_MESSAGE =
  'usuario desactivado pongase en contacto con un admin o tecnico en soporte';

export default function LoginScreen({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setShowPassword(false);
    setShowPasswordConfirmation(false);
  };

  if (mode === 'forgot') {
    return (
      <ForgotPasswordScreen
        initialEmail={email}
        onBackToLogin={() => switchMode('login')}
      />
    );
  }

  const handleSubmit = async () => {
    setLoading(true);
    try {
      if (mode === 'login') {
        if (!email.trim() || !password) {
          Alert.alert('Campos requeridos', 'Ingresa correo y contraseña.');
          return;
        }
        await loginRequest(email.trim(), password);
        onAuthSuccess();
      } else {
        if (!name.trim() || !email.trim() || !password || !passwordConfirmation) {
          Alert.alert('Campos requeridos', 'Completa todos los campos de registro.');
          return;
        }
        await registerRequest({
          name: name.trim(),
          email: email.trim(),
          password,
          password_confirmation: passwordConfirmation,
        });
        Alert.alert('Registro exitoso', 'Tu cuenta fue creada. Ahora inicia sesión.');
        switchMode('login');
        setPassword('');
        setPasswordConfirmation('');
      }
    } catch (error) {
      const rawMsg = String(error?.message || '').trim();
      const lowerMsg = rawMsg.toLowerCase();
      const isDisabledError =
        rawMsg.includes('403') ||
        lowerMsg.includes('desactivad') ||
        lowerMsg.includes('soporte');

      Alert.alert(
        'Atención',
        isDisabledError
          ? rawMsg || DISABLED_USER_MESSAGE
          : rawMsg || 'Correo o contraseña incorrectos'
      );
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
        <Text style={styles.subtitle}>Sistema Móvil — Admin y Usuarios</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <TouchableOpacity
            style={[styles.switchBtn, mode === 'login' && styles.switchActive]}
            onPress={() => switchMode('login')}
          >
            <Text style={[styles.switchText, mode === 'login' && styles.switchTextActive]}>
              Iniciar Sesión
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.switchBtn, mode === 'register' && styles.switchActive]}
            onPress={() => switchMode('register')}
          >
            <Text style={[styles.switchText, mode === 'register' && styles.switchTextActive]}>
              Registrarse
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <TextInput
            style={styles.input}
            placeholder="Nombre completo"
            placeholderTextColor="#64748B"
            value={name}
            onChangeText={setName}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder="Correo electrónico"
          placeholderTextColor="#64748B"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <View style={styles.passwordBox}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Contraseña"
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

        {mode === 'register' && (
          <View style={styles.passwordBox}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirmar contraseña"
              placeholderTextColor="#64748B"
              secureTextEntry={!showPasswordConfirmation}
              value={passwordConfirmation}
              onChangeText={setPasswordConfirmation}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPasswordConfirmation((prev) => !prev)}
            >
              <Text style={styles.eyeText}>
                {showPasswordConfirmation ? 'Ocultar' : 'Ver'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {mode === 'login' ? 'Ingresar' : 'Crear Cuenta'}
            </Text>
          )}
        </TouchableOpacity>

        {mode === 'login' && (
          <TouchableOpacity onPress={() => switchMode('forgot')} style={styles.linkBtn}>
            <Text style={styles.linkText}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>
        )}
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
    fontSize: 28,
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
  switchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    backgroundColor: '#EFF6FF',
    padding: 4,
    borderRadius: 10,
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  switchActive: {
    backgroundColor: '#1E3A8A',
  },
  switchText: {
    fontWeight: '700',
    color: '#1E3A8A',
    fontSize: 13,
  },
  switchTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 15,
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
    paddingVertical: 12,
    fontSize: 15,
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
  button: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
    borderBottomWidth: 3,
    borderBottomColor: '#DC2626',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  linkBtn: {
    marginTop: 16,
    alignItems: 'center',
  },
  linkText: {
    color: '#1E3A8A',
    fontWeight: '700',
    fontSize: 14,
  },
});