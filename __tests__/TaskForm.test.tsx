jest.mock('../src/photos', () => ({ capturePhoto: jest.fn() }));
jest.mock('../src/location', () => ({ captureLocation: jest.fn() }));

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import TaskForm from '../src/TaskForm';
import { captureLocation } from '../src/location';
import { capturePhoto } from '../src/photos';

const grantedLocation = {
  status: 'granted',
  latitude: -33.45,
  longitude: -70.66,
  accuracyMeters: 12,
  capturedAt: '2026-01-01T00:00:00.000Z',
};

const setup = () => {
  const onCreate = jest.fn();
  const view = render(
    <TaskForm editingTask={null} ownerId="user-1" onCreate={onCreate} onUpdate={jest.fn()} onCancelEdit={jest.fn()} />
  );
  return { onCreate, view };
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

it('attaches the captured photo URI and GPS reading to the new task', async () => {
  (capturePhoto as jest.Mock).mockResolvedValue({ status: 'ok', uri: 'file://document/photos/user-1/p.jpg' });
  (captureLocation as jest.Mock).mockResolvedValue(grantedLocation);
  const { onCreate, view } = setup();
  const screen = await view;

  await fireEvent.press(screen.getByTestId('take-photo'));
  await screen.findByTestId('photo-preview');
  await fireEvent.changeText(screen.getByTestId('task-title'), 'Con foto');
  await fireEvent.press(screen.getByTestId('task-submit'));

  await waitFor(() =>
    expect(onCreate).toHaveBeenCalledWith('Con foto', '', 'file://document/photos/user-1/p.jpg', grantedLocation)
  );
});

it('offers to open settings when the camera permission is blocked', async () => {
  (capturePhoto as jest.Mock).mockResolvedValue({ status: 'blocked' });
  const screen = await setup().view;

  await fireEvent.press(screen.getByTestId('take-photo'));

  await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
  const [title, , buttons] = (Alert.alert as jest.Mock).mock.calls[0];
  expect(title).toBe('Permiso requerido');
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  buttons.find((b: { text: string }) => b.text === 'Abrir ajustes').onPress();
  expect(openSettings).toHaveBeenCalled();
  expect(screen.queryByTestId('photo-preview')).toBeNull();
});

it('keeps the form usable and saves without photo when the user cancels', async () => {
  (capturePhoto as jest.Mock).mockResolvedValue({ status: 'canceled' });
  (captureLocation as jest.Mock).mockResolvedValue(grantedLocation);
  const { onCreate, view } = setup();
  const screen = await view;

  await fireEvent.press(screen.getByTestId('take-photo'));
  await fireEvent.changeText(screen.getByTestId('task-title'), 'Sin foto');
  await fireEvent.press(screen.getByTestId('task-submit'));

  await waitFor(() => expect(onCreate).toHaveBeenCalledWith('Sin foto', '', null, grantedLocation));
  expect(Alert.alert).not.toHaveBeenCalled();
});

it('still creates the task and warns when location is denied', async () => {
  const denied = { status: 'denied', latitude: null, longitude: null, accuracyMeters: null, capturedAt: null };
  (captureLocation as jest.Mock).mockResolvedValue(denied);
  const { onCreate, view } = setup();
  const screen = await view;

  await fireEvent.changeText(screen.getByTestId('task-title'), 'Sin GPS');
  await fireEvent.press(screen.getByTestId('task-submit'));

  await waitFor(() => expect(onCreate).toHaveBeenCalledWith('Sin GPS', '', null, denied));
  expect(Alert.alert).toHaveBeenCalledWith('Permiso requerido', expect.stringContaining('ubicación'), expect.any(Array));
});
