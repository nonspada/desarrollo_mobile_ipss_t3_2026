jest.mock('../src/config', () => ({
  config: { supabaseUrl: 'https://demo.supabase.co', supabaseAnonKey: 'anon', importUrl: '' },
}));

import * as events from '../src/events';
import type { EventInput } from '../src/types';

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;

const reply = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });

const row = {
  id: 'ev-1',
  owner_id: 'auth0|abc',
  title: 'Demo',
  description: 'Presentación',
  event_date: '2026-12-24T23:30:00.000Z',
  location: 'Sala 3',
  latitude: -33.45,
  longitude: -70.66,
  image_url: null,
  status: 'scheduled',
  created_at: '2026-12-17T10:00:00.000Z',
  updated_at: '2026-12-17T10:00:00.000Z',
};

const input: EventInput = {
  title: '  Demo\u0007 ',
  description: 'Presentación',
  eventDate: '2026-12-24T23:30:00.000Z',
  location: 'Sala 3',
  latitude: -33.45,
  longitude: -70.66,
  imageUrl: '',
  status: 'scheduled',
};

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: url as string, init: init as RequestInit & { headers: Record<string, string> } };
};

beforeEach(() => fetchMock.mockReset());

describe('events CRUD service', () => {
  it('lists events ordered by date with the user token and publishable key', async () => {
    fetchMock.mockReturnValue(reply(200, [row]));

    const list = await events.listEvents('jwt-1');

    expect(list[0]).toMatchObject({ id: 'ev-1', ownerId: 'auth0|abc', eventDate: row.event_date, imageUrl: null });
    const { url, init } = lastCall();
    expect(url).toBe('https://demo.supabase.co/rest/v1/events?select=*&order=event_date.asc');
    expect(init.headers).toMatchObject({ apikey: 'anon', Authorization: 'Bearer jwt-1' });
  });

  it('reads one event by id and reports NOT_FOUND when RLS hides it', async () => {
    fetchMock.mockReturnValueOnce(reply(200, [row])).mockReturnValueOnce(reply(200, []));

    await expect(events.getEvent('ev-1', 'jwt')).resolves.toMatchObject({ title: 'Demo' });
    expect(lastCall().url).toBe('https://demo.supabase.co/rest/v1/events?id=eq.ev-1&select=*');
    await expect(events.getEvent('other-user-event', 'jwt')).rejects.toThrow('NOT_FOUND');
  });

  it('creates a sanitized event without sending owner_id', async () => {
    fetchMock.mockReturnValue(reply(201, [row]));

    await events.createEvent(input, 'jwt');

    const { url, init } = lastCall();
    expect(url).toBe('https://demo.supabase.co/rest/v1/events?select=*');
    expect(init.method).toBe('POST');
    expect(init.headers.Prefer).toBe('return=representation');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({
      title: 'Demo',
      description: 'Presentación',
      event_date: '2026-12-24T23:30:00.000Z',
      location: 'Sala 3',
      latitude: -33.45,
      longitude: -70.66,
      image_url: null,
      status: 'scheduled',
    });
    expect(body).not.toHaveProperty('owner_id');
  });

  it('updates with PATCH by id and returns the server row', async () => {
    fetchMock.mockReturnValue(reply(200, [{ ...row, status: 'completed' }]));

    const updated = await events.updateEvent('ev-1', { ...input, status: 'completed' }, 'jwt');

    expect(updated.status).toBe('completed');
    expect(lastCall().init.method).toBe('PATCH');
    expect(lastCall().url).toBe('https://demo.supabase.co/rest/v1/events?id=eq.ev-1&select=*');
  });

  it('deletes by id and fails with NOT_FOUND if nothing was deleted', async () => {
    fetchMock.mockReturnValueOnce(reply(200, [{ id: 'ev-1' }])).mockReturnValueOnce(reply(200, []));

    await expect(events.deleteEvent('ev-1', 'jwt')).resolves.toBeUndefined();
    expect(lastCall().init.method).toBe('DELETE');
    await expect(events.deleteEvent('ev-1', 'jwt')).rejects.toThrow('NOT_FOUND');
  });

  it('url-encodes ids so they cannot inject PostgREST filters', async () => {
    fetchMock.mockReturnValue(reply(200, [row]));
    await events.getEvent('x&owner_id=neq.me', 'jwt');
    expect(lastCall().url).toContain('id=eq.x%26owner_id%3Dneq.me&select=*');
  });

  it.each([
    [401, { message: 'JWT expired' }, 'UNAUTHORIZED'],
    [403, { code: '42501', message: 'permission denied' }, 'FORBIDDEN'],
    [400, { code: '23514', message: 'event quota exceeded (200 per user)' }, 'EVENT_QUOTA_EXCEEDED'],
    [400, { code: '23514', message: 'violates check constraint "events_title_length"' }, 'EVENT_INVALID'],
    [500, { message: 'boom' }, 'SERVER_ERROR'],
  ])('maps HTTP %i to %s', async (status, body, code) => {
    fetchMock.mockReturnValue(reply(status, body));
    await expect(events.createEvent(input, 'jwt')).rejects.toThrow(code);
  });

  it('reports NETWORK when the request cannot reach the server', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(events.listEvents('jwt')).rejects.toThrow('NETWORK');
  });

  it('refuses to send invalid input', async () => {
    await expect(events.createEvent({ ...input, title: '   ' }, 'jwt')).rejects.toThrow('VALIDATION');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('validateEvent / dates', () => {
  it.each([
    [{ title: '' }, 'title'],
    [{ eventDate: '' }, 'eventDate'],
    [{ status: 'archived' as never }, 'status'],
    [{ imageUrl: 'http://insecure.example/x.png' }, 'imageUrl'],
    [{ latitude: 10, longitude: null }, 'latitude'],
    [{ latitude: 95, longitude: 10 }, 'latitude'],
    [{ latitude: 10, longitude: 190 }, 'longitude'],
    [{ latitude: 0, longitude: 0 }, 'latitude'],
    [{ latitude: Number.NaN, longitude: 10 }, 'latitude'],
  ])('rejects %p on field %s', (override, field) => {
    const { payload, errors } = events.validateEvent({ ...input, ...override });
    expect(payload).toBeNull();
    expect(errors).toHaveProperty(field);
  });

  it('parses local "AAAA-MM-DD HH:mm" and rejects impossible dates', () => {
    const iso = events.parseEventDate('2026-12-24 20:30');
    expect(iso).not.toBeNull();
    expect(events.formatEventDate(iso!)).toBe('2026-12-24 20:30');
    expect(events.parseEventDate('2026-02-31 10:00')).toBeNull();
    expect(events.parseEventDate('24/12/2026')).toBeNull();
  });
});
