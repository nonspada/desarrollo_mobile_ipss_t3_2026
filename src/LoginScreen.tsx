import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as auth from './auth';
import { colors } from './theme';
import type { User } from './types';

interface Props {
  onAuthenticated: (user: User) => void;
}

const AUTH_ERRORS: Record<string, string> = {
  INVALID_CREDENTIALS: 'Correo o contraseña incorrectos.',
  INVALID_EMAIL: 'Ingresa un correo válido.',
  WEAK_PASSWORD: 'La contraseña debe tener al menos 8 caracteres.',
  EMAIL_TAKEN: 'Ese correo ya está registrado.',
  CONFIRM_EMAIL: 'Revisa tu correo para confirmar la cuenta y luego inicia sesión.',
  RATE_LIMITED: 'Demasiados intentos. Espera un momento.',
  INSECURE_URL: 'Configuración insegura del servidor (se requiere HTTPS).',
  AUTH_CANCELLED: 'Inicio de sesión cancelado.',
  ACCESS_DENIED: 'Auth0 rechazó el acceso a la cuenta.',
  AUTH0_NOT_CONFIGURED: 'Auth0 no está configurado en esta compilación (.env).',
  AUTH0_ERROR: 'Auth0 devolvió una respuesta inválida. Inténtalo de nuevo.',
};

export default function LoginScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<'password' | 'auth0' | null>(null);

  const run = async (kind: 'password' | 'auth0', action: () => Promise<User>) => {
    setLoading(kind);
    setError(null);
    try {
      onAuthenticated(await action());
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setError(AUTH_ERRORS[code] ?? 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(null);
    }
  };

  const handleSubmit = async () => {
    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) return;
    await run('password', () =>
      mode === 'login' ? auth.login(trimmedUsername, password) : auth.register(trimmedUsername, password)
    );
  };

  const toggleMode = () => {
    setMode((current) => (current === 'login' ? 'register' : 'login'));
    setError(null);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.badge}>
        <Text style={styles.badgeMark}>✓</Text>
      </View>
      <Text style={styles.appTitle}>MyToDos</Text>
      <Text style={styles.title}>{mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</Text>
      <TouchableOpacity
        testID="login-auth0"
        style={styles.button}
        onPress={() => run('auth0', auth.loginWithAuth0)}
        disabled={loading !== null}
        accessibilityRole="button"
        accessibilityLabel="Continuar con Auth0"
        accessibilityHint="Abre el inicio de sesión seguro de Auth0 en el navegador"
        accessibilityState={{ disabled: loading !== null, busy: loading === 'auth0' }}
      >
        {loading === 'auth0' ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>Continuar con Auth0</Text>
        )}
      </TouchableOpacity>
      <Text style={styles.divider}>o con tu correo</Text>
      <TextInput
        style={styles.input}
        testID="login-email"
        placeholder="Correo electrónico"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        value={username}
        onChangeText={setUsername}
      />
      <View style={styles.passwordRow}>
        <TextInput
          style={styles.passwordInput}
          testID="login-password"
          placeholder="Contraseña"
          secureTextEntry={!showPassword}
          value={password}
          onChangeText={setPassword}
        />
        <TouchableOpacity
          style={styles.passwordToggle}
          onPress={() => setShowPassword((current) => !current)}
        >
          <Text style={styles.passwordToggleText}>{showPassword ? 'Ocultar' : 'Mostrar'}</Text>
        </TouchableOpacity>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <TouchableOpacity testID="login-submit" style={styles.button} onPress={handleSubmit} disabled={loading !== null}>
        {loading === 'password' ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>{mode === 'login' ? 'Entrar' : 'Registrarme'}</Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity onPress={toggleMode}>
        <Text style={styles.switchText}>
          {mode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: colors.background,
  },
  badge: {
    alignSelf: 'center',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  badgeMark: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.white,
  },
  appTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0.5,
    textAlign: 'center',
    color: colors.primaryText,
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
    color: colors.text,
  },
  divider: {
    textAlign: 'center',
    color: colors.muted,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 16,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    marginBottom: 12,
    backgroundColor: colors.surface,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  passwordToggle: {
    paddingHorizontal: 12,
  },
  passwordToggleText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  error: {
    color: colors.danger,
    marginBottom: 12,
    textAlign: 'center',
    fontWeight: '600',
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  buttonText: {
    color: colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
  switchText: {
    textAlign: 'center',
    color: colors.primary,
  },
});
