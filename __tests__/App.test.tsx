jest.mock('../src/auth', () => ({
  restoreSession: jest.fn().mockResolvedValue(null),
  login: jest.fn(),
  register: jest.fn(),
  logout: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/storage', () => ({
  getTasks: jest.fn().mockResolvedValue([]),
  saveTasks: jest.fn().mockResolvedValue(undefined),
}));

import { fireEvent, render } from '@testing-library/react-native';
import App from '../App';
import * as auth from '../src/auth';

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
