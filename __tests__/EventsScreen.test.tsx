jest.mock('../src/events', () => {
  const actual = jest.requireActual('../src/events');
  return {
    ...actual,
    listEvents: jest.fn(),
    getEvent: jest.fn(),
    createEvent: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
  };
});

jest.mock('@react-native-community/datetimepicker', () => require('../test-utils/nativeMocks').dateTimePicker());

import { Alert } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import EventsScreen from '../src/EventsScreen';
import * as events from '../src/events';
import type { EventItem } from '../src/types';

/** Picks day and time through the inline (iOS) spinner, as a user would. */
async function pickDate(view: Awaited<ReturnType<typeof render>>, date: Date) {
  for (const part of ['day', 'time'] as const) {
    await fireEvent.press(view.getByTestId(`event-date-${part}`));
    await fireEvent(view.getByTestId('event-date-picker'), 'onChange', { type: 'set' }, date);
  }
}

const listEvents = events.listEvents as jest.Mock;
const getEvent = events.getEvent as jest.Mock;
const createEvent = events.createEvent as jest.Mock;
const deleteEvent = events.deleteEvent as jest.Mock;

const sample: EventItem = {
  id: 'ev-1',
  ownerId: 'auth0|abc',
  title: 'Demo final',
  description: 'Presentación del examen',
  eventDate: '2026-12-24T23:30:00.000Z',
  location: 'Sala 3',
  latitude: null,
  longitude: null,
  imageUrl: null,
  status: 'scheduled',
  createdAt: '2026-12-17T10:00:00.000Z',
  updatedAt: '2026-12-17T10:00:00.000Z',
};

const getToken = jest.fn().mockResolvedValue('jwt');

beforeEach(() => {
  jest.clearAllMocks();
  [listEvents, getEvent, createEvent, deleteEvent].forEach((mock) => mock.mockReset());
  getToken.mockResolvedValue('jwt');
});

describe('EventsScreen', () => {
  it('shows an empty state with an accessible "new event" button', async () => {
    listEvents.mockResolvedValue([]);
    const view = await render(<EventsScreen getToken={getToken} />);

    expect(await view.findByText('Aún no tienes eventos')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Crear nuevo evento' })).toBeTruthy();
    expect(view.getByText('0 eventos')).toBeTruthy();
  });

  it('shows a network error with a retry action', async () => {
    listEvents.mockRejectedValueOnce(new Error('NETWORK')).mockResolvedValueOnce([sample]);
    const view = await render(<EventsScreen getToken={getToken} />);

    expect(await view.findByText('Sin conexión con el servidor.')).toBeTruthy();
    expect(view.getByRole('alert')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Reintentar' }));
    expect(await view.findByText('Demo final')).toBeTruthy();
  });

  it('pull-to-refresh reloads the list', async () => {
    listEvents.mockResolvedValueOnce([]).mockResolvedValueOnce([sample]);
    const view = await render(<EventsScreen getToken={getToken} />);
    await view.findByText('Aún no tienes eventos');

    const list = view.getByTestId('events-list');
    await act(async () => {
      await list.props.refreshControl.props.onRefresh();
    });
    expect(await view.findByText('Demo final')).toBeTruthy();
    expect(listEvents).toHaveBeenCalledTimes(2);
  });

  it('opens the detail (Read by id) from an accessible list item', async () => {
    listEvents.mockResolvedValue([sample]);
    getEvent.mockResolvedValue({ ...sample, description: 'Versión del servidor' });
    const view = await render(<EventsScreen getToken={getToken} />);

    await fireEvent.press(await view.findByRole('button', { name: /^Demo final, .*Programado$/ }));

    expect(getEvent).toHaveBeenCalledWith('ev-1', 'jwt');
    expect(await view.findByLabelText('Descripción: Versión del servidor')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Editar evento Demo final' })).toBeTruthy();
  });

  it('validates the form, announces errors and marks fields', async () => {
    listEvents.mockResolvedValue([]);
    const view = await render(<EventsScreen getToken={getToken} />);
    await fireEvent.press(await view.findByRole('button', { name: 'Crear nuevo evento' }));

    await fireEvent.press(view.getByRole('button', { name: 'Crear evento' }));

    expect(view.getByText('Revisa 2 campos marcados.')).toBeTruthy();
    expect(view.getByText('El título es obligatorio.')).toBeTruthy();
    expect(view.getByText('Elige la fecha y la hora del evento.')).toBeTruthy();
    expect(view.getByRole('button', { name: 'Fecha del evento: sin elegir' }).props.accessibilityHint)
      .toBe('Error: Elige la fecha y la hora del evento.');
    expect(view.getByLabelText('Título').props.accessibilityHint).toBe('Error: El título es obligatorio.');
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('creates an event, selects status as a radio and announces success', async () => {
    listEvents.mockResolvedValue([]);
    createEvent.mockImplementation(async (input) => ({ ...sample, ...input, id: 'ev-new' }));
    const view = await render(<EventsScreen getToken={getToken} />);
    await fireEvent.press(await view.findByRole('button', { name: 'Crear nuevo evento' }));

    await fireEvent.changeText(view.getByLabelText('Título'), 'Nuevo');
    await pickDate(view, new Date(2026, 11, 30, 18, 0));
    const completed = view.getByRole('radio', { name: 'Realizado' });
    await fireEvent.press(completed);
    expect(view.getByRole('radio', { name: 'Realizado' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(view.getByRole('button', { name: 'Crear evento' }));

    await waitFor(() => expect(createEvent).toHaveBeenCalled());
    expect(createEvent.mock.calls[0][0]).toMatchObject({
      title: 'Nuevo',
      status: 'completed',
      eventDate: new Date(2026, 11, 30, 18, 0).toISOString(),
    });
    expect(await view.findByText('Evento creado.')).toBeTruthy();
    expect(view.getByTestId('events-notice').props.accessibilityLiveRegion).toBe('polite');
  });

  it('shows the server error inside the form when saving fails', async () => {
    listEvents.mockResolvedValue([]);
    createEvent.mockRejectedValue(new Error('EVENT_QUOTA_EXCEEDED'));
    const view = await render(<EventsScreen getToken={getToken} />);
    await fireEvent.press(await view.findByRole('button', { name: 'Crear nuevo evento' }));
    await fireEvent.changeText(view.getByLabelText('Título'), 'Uno más');
    await pickDate(view, new Date(2026, 11, 30, 18, 0));
    await fireEvent.press(view.getByRole('button', { name: 'Crear evento' }));

    expect(await view.findByText(/máximo de 200 eventos/)).toBeTruthy();
  });

  it('asks for confirmation before deleting and removes the event', async () => {
    listEvents.mockResolvedValue([sample]);
    getEvent.mockResolvedValue(sample);
    deleteEvent.mockResolvedValue(undefined);
    const alertSpy = jest.spyOn(Alert, 'alert');
    const view = await render(<EventsScreen getToken={getToken} />);
    await fireEvent.press(await view.findByRole('button', { name: /^Demo final/ }));
    await fireEvent.press(await view.findByRole('button', { name: 'Eliminar evento Demo final' }));

    expect(alertSpy).toHaveBeenCalledWith('Eliminar evento', expect.stringContaining('Demo final'), expect.any(Array));
    expect(deleteEvent).not.toHaveBeenCalled();
    const buttons = alertSpy.mock.calls[0][2]!;
    await act(async () => {
      await buttons.find((button) => button.text === 'Eliminar')!.onPress!();
    });

    expect(deleteEvent).toHaveBeenCalledWith('ev-1', 'jwt');
    expect(await view.findByText('Evento eliminado.')).toBeTruthy();
    expect(view.queryByText('Demo final')).toBeNull();
  });

  it('does not call the API when the session has ended', async () => {
    getToken.mockResolvedValue(null);
    const view = await render(<EventsScreen getToken={getToken} />);
    await view.findByText('Aún no tienes eventos');
    expect(listEvents).not.toHaveBeenCalled();
  });
});
