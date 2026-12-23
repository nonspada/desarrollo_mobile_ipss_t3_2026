jest.mock('../src/auth', () => ({
  restoreSession: jest.fn().mockResolvedValue({ id: 'auth0|abc', email: 'ana@example.com' }),
  login: jest.fn(),
  register: jest.fn(),
  loginWithAuth0: jest.fn(),
  logout: jest.fn().mockResolvedValue(undefined),
  getAccessToken: jest.fn().mockResolvedValue('jwt'),
}));

jest.mock('../src/storage', () => ({
  getTasks: jest.fn().mockResolvedValue([]),
  saveTasks: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/location', () => ({
  captureLocation: jest.fn().mockResolvedValue({
    status: 'unavailable', latitude: null, longitude: null, accuracyMeters: null, capturedAt: null,
  }),
}));

jest.mock('../src/events', () => ({
  ...jest.requireActual('../src/events'),
  listEvents: jest.fn().mockResolvedValue([]),
}));

import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import App from '../App';
import * as auth from '../src/auth';
import { STATUS_CHIP } from '../src/EventsScreen';
import LoginScreen from '../src/LoginScreen';
import { TOUCH_TARGET, md3 } from '../src/theme';
import { Button } from '../src/ui';

const loginWithAuth0 = auth.loginWithAuth0 as jest.Mock;

/** WCAG 2.x relative luminance contrast ratio. */
function contrast(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

describe('MD3 color roles meet WCAG AA', () => {
  it.each([
    ['onPrimary', 'primary'],
    ['onPrimaryContainer', 'primaryContainer'],
    ['onSecondaryContainer', 'secondaryContainer'],
    ['onError', 'error'],
    ['onErrorContainer', 'errorContainer'],
    ['onSurface', 'surface'],
    ['onSurfaceVariant', 'surface'],
    ['onSurfaceVariant', 'surfaceContainerLow'],
    ['onSurfaceVariant', 'surfaceVariant'],
    ['primary', 'surfaceContainerLowest'],
    ['primary', 'background'],
    ['error', 'surfaceContainerLowest'],
    ['onTertiary', 'tertiary'],
    ['onTertiaryContainer', 'tertiaryContainer'],
    // Outlined cards are paper-white: stamps, pending status and the day block sit on it.
    ['onSurfaceVariant', 'surfaceContainerLowest'],
    ['tertiary', 'surfaceContainerLowest'],
    ['onPrimaryContainer', 'surfaceContainerLowest'],
  ] as const)('text %s on %s ≥ 4.5:1', (fg, bg) => {
    expect(contrast(md3[fg], md3[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['outline', 'surface'],
    ['outline', 'surfaceContainerLowest'],
    ['primary', 'surface'],
  ] as const)('UI component %s on %s ≥ 3:1', (fg, bg) => {
    expect(contrast(md3[fg], md3[bg])).toBeGreaterThanOrEqual(3);
  });
});

describe('event status chips', () => {
  it('use a different color role and icon per status, each readable at AA', () => {
    const chips = Object.values(STATUS_CHIP);
    expect(new Set(chips.map((chip) => chip.bg)).size).toBe(chips.length);
    expect(new Set(chips.map((chip) => chip.icon)).size).toBe(chips.length);
    for (const chip of chips) expect(contrast(chip.fg, chip.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('does not reuse the two greens that made "Programado" and "Realizado" look alike', () => {
    expect(STATUS_CHIP.scheduled.bg).toBe(md3.tertiaryContainer);
    expect(STATUS_CHIP.completed.bg).toBe(md3.primaryContainer);
  });
});

describe('shared Button', () => {
  it('has a 48dp minimum target and exposes disabled/busy state', async () => {
    const view = await render(<Button label="Guardar" onPress={jest.fn()} busy />);
    const button = view.getByRole('button', { name: 'Guardar' });
    const style = StyleSheet.flatten(button.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(style.minWidth).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });
});

describe('LoginScreen with Auth0', () => {
  beforeEach(() => loginWithAuth0.mockReset());

  it('exposes labelled controls and keeps "Entrar" disabled until both fields are filled', async () => {
    const view = await render(<LoginScreen onAuthenticated={jest.fn()} />);

    expect(view.getByRole('header', { name: 'Iniciar sesión' })).toBeTruthy();
    const auth0Button = view.getByRole('button', { name: 'Continuar con Auth0' });
    expect(auth0Button.props.accessibilityHint).toMatch(/Auth0/);
    expect(view.getByLabelText('Correo electrónico')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(true);

    await fireEvent.changeText(view.getByLabelText('Correo electrónico'), 'ana@example.com');
    await fireEvent.changeText(view.getByLabelText('Contraseña'), 'secreta123');
    expect(view.getByRole('button', { name: 'Entrar' }).props.accessibilityState.disabled).toBe(false);

    await fireEvent.press(view.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(view.getByRole('button', { name: 'Ocultar contraseña' })).toBeTruthy();
  });

  it('puts the email form first with the only filled button, and Auth0 below as outlined', async () => {
    const view = await render(<LoginScreen onAuthenticated={jest.fn()} />);
    const buttons = view.getAllByRole('button').map((node) => ({
      name: node.props.accessibilityLabel,
      bg: StyleSheet.flatten(node.props.style).backgroundColor,
    }));
    const names = buttons.map((b) => b.name);

    expect(names.indexOf('Continuar con Auth0')).toBeGreaterThan(names.indexOf('Entrar'));
    expect(names.indexOf('Continuar con Auth0')).toBeLessThan(names.indexOf('¿No tienes cuenta? Regístrate'));
    expect(buttons.filter((b) => b.bg === md3.primary).map((b) => b.name)).toEqual(['Entrar']);
    expect(buttons.find((b) => b.name === 'Continuar con Auth0')?.bg).toBe('transparent');
  });

  it('logs in through Auth0 and hands the user to the app', async () => {
    const user = { id: 'auth0|abc', email: 'ana@example.com' };
    loginWithAuth0.mockResolvedValue(user);
    const onAuthenticated = jest.fn();
    const view = await render(<LoginScreen onAuthenticated={onAuthenticated} />);

    await fireEvent.press(view.getByRole('button', { name: 'Continuar con Auth0' }));

    expect(onAuthenticated).toHaveBeenCalledWith(user);
  });

  it.each([
    ['AUTH_CANCELLED', 'Inicio de sesión cancelado.'],
    ['ACCESS_DENIED', 'Auth0 rechazó el acceso a la cuenta.'],
    ['AUTH0_NOT_CONFIGURED', 'Auth0 no está configurado en esta compilación (.env).'],
    ['NETWORK', 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.'],
  ])('announces %s as an assertive alert', async (code, message) => {
    loginWithAuth0.mockRejectedValue(new Error(code));
    const onAuthenticated = jest.fn();
    const view = await render(<LoginScreen onAuthenticated={onAuthenticated} />);

    await fireEvent.press(view.getByRole('button', { name: 'Continuar con Auth0' }));

    const alert = await view.findByRole('alert');
    expect(alert.props.accessibilityLiveRegion).toBe('assertive');
    expect(view.getByText(message)).toBeTruthy();
    expect(onAuthenticated).not.toHaveBeenCalled();
  });
});

describe('App navigation guard and tabs', () => {
  it('shows the protected tabs for a restored session and reports the selected tab', async () => {
    const view = await render(<App />);

    const tasksTab = await view.findByRole('tab', { name: 'Tareas' });
    expect(tasksTab.props.accessibilityState).toMatchObject({ selected: true });
    expect(view.getByRole('header', { name: 'Mis Tareas' })).toBeTruthy();

    await fireEvent.press(view.getByRole('tab', { name: 'Eventos' }));

    expect(view.getByRole('tab', { name: 'Eventos' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(view.getByRole('header', { name: 'Mis Eventos' })).toBeTruthy();
    expect(await view.findByText('Aún no tienes eventos')).toBeTruthy();
  });

  it('lists tasks first and opens the form only from "Agregar nueva tarea"', async () => {
    const view = await render(<App />);

    expect(await view.findByText(/Aún no hay tareas/)).toBeTruthy();
    expect(view.queryByLabelText('Título')).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: 'Agregar nueva tarea' }));
    expect(view.getByRole('header', { name: 'Nueva tarea' })).toBeTruthy();
    expect(view.queryByTestId('sync-button')).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: 'Cancelar' }));
    expect(view.queryByLabelText('Título')).toBeNull();
    expect(view.getByRole('button', { name: 'Agregar nueva tarea' })).toBeTruthy();
  });

  it('enables "Agregar tarea" once a title is typed and returns to the list with a notice', async () => {
    const view = await render(<App />);
    await fireEvent.press(await view.findByRole('button', { name: 'Agregar nueva tarea' }));

    const title = view.getByLabelText('Título');
    expect(view.getByRole('button', { name: 'Agregar tarea' }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(title, 'Comprar pan');
    expect(view.getByRole('button', { name: 'Agregar tarea' }).props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(view.getByRole('button', { name: 'Agregar tarea' }));

    expect(await view.findByText('Tarea agregada.')).toBeTruthy();
    expect(view.getByTestId('task-notice').props.accessibilityLiveRegion).toBe('polite');
    expect(view.getByText('Comprar pan')).toBeTruthy();
    expect(view.getByText('1 tarea')).toBeTruthy();
    expect(view.queryByLabelText('Título')).toBeNull();
  });
});
