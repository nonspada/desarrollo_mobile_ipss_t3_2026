jest.mock('../src/auth', () => ({
  restoreSession: jest.fn().mockResolvedValue(null),
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn().mockResolvedValue(undefined),
  getAccessToken: jest.fn().mockResolvedValue('jwt'),
}));

jest.mock('../src/sync', () => ({
  pushPendingTasks: jest.fn(),
  importTasks: jest.fn(),
  deleteRemoteTask: jest.fn(),
}));

jest.mock('../src/storage', () => ({
  getTasks: jest.fn().mockResolvedValue([]),
  saveTasks: jest.fn().mockResolvedValue(undefined),
}));

import { fireEvent, render } from '@testing-library/react-native';
import App from '../App';
import * as auth from '../src/auth';
import * as storage from '../src/storage';
import * as sync from '../src/sync';

const mockedLogin = auth.login as jest.Mock;
const mockedLogout = auth.logout as jest.Mock;

const adminUser = { id: 'admin-id', email: 'admin@example.com' };

beforeEach(() => {
  mockedLogin.mockReset();
  mockedLogout.mockReset().mockResolvedValue(undefined);
});

describe('App: login con admin + logout', () => {
  it('loguea con admin y luego el botón "Cerrar sesión" vuelve al login', async () => {
    mockedLogin.mockResolvedValue(adminUser);

    const view = await render(<App />);

    await view.findByText('Iniciar sesión');

    await fireEvent.changeText(view.getByPlaceholderText('Correo electrónico'), 'admin@example.com');
    await fireEvent.changeText(view.getByPlaceholderText('Contraseña'), 'admin123');
    await fireEvent.press(view.getByText('Entrar'));

    await view.findByText('Mis Tareas');
    expect(mockedLogin).toHaveBeenCalledWith('admin@example.com', 'admin123');

    await fireEvent.press(view.getByText('Cerrar sesión'));

    await view.findByText('Iniciar sesión');
    expect(mockedLogout).toHaveBeenCalled();
  });

  it('vuelve al login aunque auth.logout() falle (no debe quedar colgado)', async () => {
    mockedLogin.mockResolvedValue(adminUser);
    mockedLogout.mockRejectedValue(new Error('SecureStore no disponible'));

    const view = await render(<App />);
    await view.findByText('Iniciar sesión');
    await fireEvent.changeText(view.getByPlaceholderText('Correo electrónico'), 'admin@example.com');
    await fireEvent.changeText(view.getByPlaceholderText('Contraseña'), 'admin123');
    await fireEvent.press(view.getByText('Entrar'));
    await view.findByText('Mis Tareas');

    await fireEvent.press(view.getByText('Cerrar sesión'));

    await view.findByText('Iniciar sesión');
  });
});

describe('App: remote sync states', () => {
  const pendingTask = {
    id: 't1',
    ownerId: 'admin-id',
    title: 'Pendiente',
    description: '',
    photoUri: null,
    location: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    syncStatus: 'pending' as const,
  };

  const loginWithTask = async () => {
    mockedLogin.mockResolvedValue(adminUser);
    (storage.getTasks as jest.Mock).mockResolvedValue([pendingTask]);
    const view = await render(<App />);
    await fireEvent.changeText(await view.findByPlaceholderText('Correo electrónico'), 'admin@example.com');
    await fireEvent.changeText(view.getByPlaceholderText('Contraseña'), 'admin123');
    await fireEvent.press(view.getByText('Entrar'));
    await view.findByText('⏳ pendiente de sincronizar');
    return view;
  };

  it('marks pushed tasks as synced', async () => {
    (sync.pushPendingTasks as jest.Mock).mockResolvedValue(new Map([['t1', pendingTask.updatedAt]]));
    const view = await loginWithTask();

    await fireEvent.press(view.getByTestId('sync-button'));

    await view.findByText('☁️ sincronizada');
    expect(sync.pushPendingTasks).toHaveBeenCalledWith([pendingTask], 'jwt');
  });

  it('shows an error and keeps the task pending when offline', async () => {
    (sync.pushPendingTasks as jest.Mock).mockRejectedValue(new Error('NETWORK'));
    const view = await loginWithTask();

    await fireEvent.press(view.getByTestId('sync-button'));

    await view.findByText('Sin conexión con el servidor.');
    expect(view.getByText('⏳ pendiente de sincronizar')).toBeTruthy();
  });
});
