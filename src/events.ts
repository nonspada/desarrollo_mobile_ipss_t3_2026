import { ApiError, requestJson } from './api';
import { config } from './config';
import { DESCRIPTION_MAX, TITLE_MAX, sanitizeText } from './sanitize';
import type { EventInput, EventItem, EventStatus } from './types';

/** Remote Events CRUD over PostgREST (supabase/events_schema.sql). RLS scopes every call to the token's "sub". */

export const LOCATION_MAX = 200;
export const IMAGE_URL_MAX = 2048;
export const EVENT_STATUSES: EventStatus[] = ['scheduled', 'completed', 'cancelled'];

interface EventRow {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  event_date: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  status: EventStatus;
  created_at: string;
  updated_at: string;
}

type EventPayload = Omit<EventRow, 'id' | 'owner_id' | 'created_at' | 'updated_at'>;
export type EventErrors = Partial<Record<keyof EventInput, string>>;

const eventsUrl = (query = '') => `${config.supabaseUrl}/rest/v1/events${query}`;
const headers = (token: string, extra: Record<string, string> = {}) => ({
  apikey: config.supabaseAnonKey,
  Authorization: `Bearer ${token}`,
  ...extra,
});
const byId = (id: string) => `?id=eq.${encodeURIComponent(id)}`;

const fromRow = (row: EventRow): EventItem => ({
  id: row.id,
  ownerId: row.owner_id,
  title: row.title,
  description: row.description,
  eventDate: row.event_date,
  location: row.location,
  latitude: row.latitude,
  longitude: row.longitude,
  imageUrl: row.image_url,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** Parses "AAAA-MM-DD HH:mm" (device local time) into ISO; null if malformed or impossible (e.g. 31 Feb). */
export function parseEventDate(text: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  const roundTrips =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day &&
    date.getHours() === hour && date.getMinutes() === minute;
  return roundTrips ? date.toISOString() : null;
}

/** Inverse of parseEventDate, for prefilling the edit form. */
export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Sanitizes and validates user input. Error messages are Spanish UI text keyed by field. */
export function validateEvent(input: EventInput): { payload: EventPayload | null; errors: EventErrors } {
  const errors: EventErrors = {};
  const title = sanitizeText(input.title, TITLE_MAX);
  const description = sanitizeText(input.description, DESCRIPTION_MAX);
  const location = sanitizeText(input.location, LOCATION_MAX);
  const imageUrl = sanitizeText(input.imageUrl ?? '', IMAGE_URL_MAX) || null;
  const eventDate = Number.isNaN(Date.parse(input.eventDate)) ? null : new Date(input.eventDate).toISOString();
  const { latitude, longitude } = input;

  if (!title) errors.title = 'El título es obligatorio.';
  if (!eventDate) errors.eventDate = 'Usa el formato AAAA-MM-DD HH:mm con una fecha válida.';
  if (!EVENT_STATUSES.includes(input.status)) errors.status = 'Estado no válido.';
  if (imageUrl && !/^https:\/\/\S+$/i.test(imageUrl)) errors.imageUrl = 'La URL de la imagen debe comenzar con https://.';
  const hasLat = latitude !== null && latitude !== undefined;
  const hasLon = longitude !== null && longitude !== undefined;
  if (hasLat !== hasLon) errors.latitude = 'Ingresa latitud y longitud, o ninguna.';
  else if (hasLat && hasLon) {
    if (!Number.isFinite(latitude) || latitude! < -90 || latitude! > 90) errors.latitude = 'La latitud debe estar entre -90 y 90.';
    if (!Number.isFinite(longitude) || longitude! < -180 || longitude! > 180) errors.longitude = 'La longitud debe estar entre -180 y 180.';
    if (latitude === 0 && longitude === 0) errors.latitude = 'Las coordenadas (0, 0) no son válidas.';
  }

  if (Object.keys(errors).length > 0) return { payload: null, errors };
  return {
    payload: {
      title,
      description,
      event_date: eventDate!,
      location,
      latitude: hasLat ? latitude! : null,
      longitude: hasLon ? longitude! : null,
      image_url: imageUrl,
      status: input.status,
    },
    errors,
  };
}

/** Maps PostgREST failures to stable codes the UI translates (see EVENT_ERRORS in EventsScreen). */
function mapError(error: unknown): Error {
  if (error instanceof ApiError) {
    const code = (error.body as { code?: string; message?: string } | null)?.code;
    const message = (error.body as { message?: string } | null)?.message ?? '';
    if (error.status === 401) return new Error('UNAUTHORIZED');
    if (code === '23514') return new Error(message.includes('quota') ? 'EVENT_QUOTA_EXCEEDED' : 'EVENT_INVALID');
    if (error.status === 403 || code === '42501') return new Error('FORBIDDEN');
    if (error.status === 404) return new Error('NOT_FOUND');
    return new Error('SERVER_ERROR');
  }
  return error instanceof Error ? error : new Error('NETWORK');
}

async function call<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw mapError(error);
  }
}

function validated(input: EventInput): EventPayload {
  const { payload } = validateEvent(input);
  if (!payload) throw new Error('VALIDATION');
  return payload;
}

const single = (rows: EventRow[]): EventItem => {
  // RLS hides other users' rows, so "not yours" and "doesn't exist" both come back empty.
  if (!rows.length) throw new Error('NOT_FOUND');
  return fromRow(rows[0]);
};

export const listEvents = (token: string) =>
  call(async () => {
    const rows = await requestJson<EventRow[]>(eventsUrl('?select=*&order=event_date.asc'), { headers: headers(token) });
    return rows.map(fromRow);
  });

export const getEvent = (id: string, token: string) =>
  call(async () => single(await requestJson<EventRow[]>(eventsUrl(`${byId(id)}&select=*`), { headers: headers(token) })));

export const createEvent = async (input: EventInput, token: string) => {
  const body = validated(input);
  return call(async () =>
    single(
      await requestJson<EventRow[]>(eventsUrl('?select=*'), {
        method: 'POST',
        headers: headers(token, { Prefer: 'return=representation' }),
        body, // owner_id is filled server-side from the JWT; never trusted from the client
      })
    )
  );
};

export const updateEvent = async (id: string, input: EventInput, token: string) => {
  const body = validated(input);
  return call(async () =>
    single(
      await requestJson<EventRow[]>(eventsUrl(`${byId(id)}&select=*`), {
        method: 'PATCH',
        headers: headers(token, { Prefer: 'return=representation' }),
        body,
      })
    )
  );
};

export const deleteEvent = (id: string, token: string) =>
  call(async () => {
    const rows = await requestJson<{ id: string }[]>(eventsUrl(`${byId(id)}&select=id`), {
      method: 'DELETE',
      headers: headers(token, { Prefer: 'return=representation' }),
    });
    if (!rows.length) throw new Error('NOT_FOUND');
  });
