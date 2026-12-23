import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as auth from './auth';
import { MAX_CONTENT_WIDTH, fonts, md3, outlinedCard, shape, spacing, typography } from './theme';
import { Button, StatusMessage, TextField } from './ui';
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

  const busy = loading !== null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.badge} importantForAccessibility="no-hide-descendants">
          <Text style={styles.badgeMark}>✓</Text>
        </View>
        <Text style={styles.appTitle} accessibilityRole="header">MyToDos</Text>
        <Text style={styles.tagline}>Qué hacer, dónde y cuándo.</Text>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </Text>
          <Button
            testID="login-auth0"
            label="Continuar con Auth0"
            hint="Abre el inicio de sesión seguro de Auth0 en el navegador"
            onPress={() => run('auth0', auth.loginWithAuth0)}
            disabled={busy}
            busy={loading === 'auth0'}
          />
          <Text style={styles.divider}>o con tu correo</Text>
          <TextField
            label="Correo electrónico"
            testID="login-email"
            placeholder="Correo electrónico"
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            value={username}
            onChangeText={setUsername}
          />
          <TextField
            label="Contraseña"
            testID="login-password"
            placeholder="Contraseña"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            helper={mode === 'register' ? 'Mínimo 8 caracteres.' : undefined}
          />
          <Button
            variant="text"
            label={showPassword ? 'Ocultar' : 'Mostrar'}
            accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setShowPassword((current) => !current)}
            style={styles.toggle}
          />
          {error ? <StatusMessage tone="error" testID="login-error">{error}</StatusMessage> : null}
          <Button
            testID="login-submit"
            variant="tonal"
            label={mode === 'login' ? 'Entrar' : 'Registrarme'}
            onPress={handleSubmit}
            disabled={busy || !username.trim() || !password}
            busy={loading === 'password'}
          />
          <Button
            variant="text"
            label={mode === 'login' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
            onPress={toggleMode}
            style={styles.switch}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: md3.background },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  badge: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: shape.large,
    backgroundColor: md3.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  badgeMark: { fontFamily: fonts.bold, fontSize: 26, color: md3.onPrimaryContainer },
  appTitle: { ...typography.headlineSmall, fontSize: 28, lineHeight: 36, textAlign: 'center', color: md3.onSurface },
  tagline: { ...typography.stamp, textAlign: 'center', color: md3.onSurfaceVariant, marginTop: spacing.xs, marginBottom: spacing.xl },
  card: {
    ...outlinedCard,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH * 0.65,
    alignSelf: 'center',
    borderRadius: shape.large,
    padding: spacing.xl,
  },
  title: { ...typography.titleLarge, textAlign: 'center', color: md3.onSurface, marginBottom: spacing.lg },
  divider: {
    ...typography.bodyMedium,
    textAlign: 'center',
    color: md3.onSurfaceVariant,
    marginVertical: spacing.lg,
  },
  toggle: { alignSelf: 'flex-end', marginTop: -spacing.sm, marginBottom: spacing.sm },
  switch: { marginTop: spacing.sm },
});
