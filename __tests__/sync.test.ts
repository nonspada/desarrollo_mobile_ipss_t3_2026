jest.mock('../src/config', () => ({
  config: {
    supabaseUrl: 'https://demo.supabase.co',
    supabaseAnonKey: 'anon',
    importUrl: 'https://api.example.com/todos',
  },
}));

jest.mock('expo-crypto', () => require('../test-utils/nativeMocks').expoCrypto);

import { deleteRemoteTask, importTasks, pushPendingTasks } from '../src/sync';
import type { Task } from '../src/types';

const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;
const reply = (status: number, body?: unknown) =>
  Promise.resolve({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });

const task = (id: string, syncStatus: Task['syncStatus'], extra: Partial<Task> = {}): Task => ({
  id,
  ownerId: 'user-1',
  title: `Tarea ${id}`,
  description: '',
  photoUri: 'file://document/photos/user-1/a.jpg',
  location: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  syncStatus,
  ...extra,
});

beforeEach(() => fetchMock.mockReset());

describe('pushPendingTasks', () => {
  it('upserts only pending tasks with the bearer token and without local photo paths', async () => {
    fetchMock.mockReturnValue(reply(201));

    const pushed = await pushPendingTasks([task('a', 'pending'), task('b', 'synced')], 'jwt');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://demo.supabase.co/rest/v1/tasks?on_conflict=id');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt');
    expect(init.headers.Prefer).toContain('merge-duplicates');
    const body = JSON.parse(init.body);
    expect(body.map((row: { id: string }) => row.id)).toEqual(['a']);
    expect(JSON.stringify(body)).not.toContain('file://');
    expect(pushed).toEqual(new Map([['a', '2026-01-02T00:00:00.000Z']]));
  });

  it('makes no request when nothing is pending', async () => {
    expect((await pushPendingTasks([task('a', 'synced')], 'jwt')).size).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('surfaces server errors so tasks stay pending', async () => {
    fetchMock.mockReturnValue(reply(500, { message: 'boom' }));
    await expect(pushPendingTasks([task('a', 'pending')], 'jwt')).rejects.toThrow('HTTP_500');
  });

  it('maps server abuse limits to typed errors', async () => {
    fetchMock.mockReturnValueOnce(reply(400, { code: '23514', message: 'task quota exceeded (500 per user)' }));
    await expect(pushPendingTasks([task('a', 'pending')], 'jwt')).rejects.toThrow('QUOTA_EXCEEDED');
    fetchMock.mockReturnValueOnce(reply(400, { code: '23514', message: 'violates check constraint "tasks_location_size"' }));
    await expect(pushPendingTasks([task('a', 'pending')], 'jwt')).rejects.toThrow('TASK_TOO_LARGE');
  });

  it('maps network failures to NETWORK', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(pushPendingTasks([task('a', 'pending')], 'jwt')).rejects.toThrow('NETWORK');
  });
});

describe('deleteRemoteTask', () => {
  it('deletes by encoded id', async () => {
    fetchMock.mockReturnValue(reply(204));
    await deleteRemoteTask('a&b', 'jwt');
    expect(fetchMock.mock.calls[0][0]).toBe('https://demo.supabase.co/rest/v1/tasks?id=eq.a%26b');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });
});

describe('importTasks', () => {
  it('maps external todos to the internal schema as pending tasks', async () => {
    fetchMock.mockReturnValue(reply(200, [{ id: 1, title: '  Comprar pan ', completed: true }]));

    const [imported] = await importTasks('user-1', []);

    expect(imported).toMatchObject({
      ownerId: 'user-1',
      title: 'Comprar pan',
      description: 'Importada · completada',
      syncStatus: 'pending',
      externalId: 'api.example.com:1',
      photoUri: null,
      location: null,
    });
  });

  it('gives each owner its own stable id, even when Auth0 subjects share a prefix', async () => {
    fetchMock.mockReturnValue(reply(200, [{ id: 1, title: 'Comprar pan' }]));

    const [a] = await importTasks('google-oauth2|111', []);
    const [b] = await importTasks('google-oauth2|222', []);
    const [again] = await importTasks('google-oauth2|111', []);

    expect(a.id).not.toBe(b.id);
    expect(again.id).toBe(a.id);
    expect(a.id).toMatch(/^import-[0-9a-f]{40}$/);
    expect(a.id.length).toBeLessThanOrEqual(64);
  });

  it('skips duplicates already imported and repeated within the payload', async () => {
    fetchMock.mockReturnValue(
      reply(200, [
        { id: 1, title: 'Ya existe' },
        { id: 2, title: 'Nueva' },
        { id: 2, title: 'Nueva repetida' },
      ])
    );
    const existing = [task('x', 'synced', { externalId: 'api.example.com:1' })];

    const imported = await importTasks('user-1', existing);

    expect(imported.map((t) => t.title)).toEqual(['Nueva']);
  });

  it('drops invalid items and sanitizes control characters', async () => {
    fetchMock.mockReturnValue(reply(200, [{ title: 'sin id' }, { id: 3, title: 42 }, { id: 4, title: 'ok\u0000\u0007' }]));

    const imported = await importTasks('user-1', []);

    expect(imported.map((t) => t.title)).toEqual(['ok']);
  });

  it('rejects non-array payloads', async () => {
    fetchMock.mockReturnValue(reply(200, { data: [] }));
    await expect(importTasks('user-1', [])).rejects.toThrow('INVALID_PAYLOAD');
  });

  it('refuses plain HTTP sources', async () => {
    await expect(importTasks('user-1', [], 'http://api.example.com/todos')).rejects.toThrow('INSECURE_URL');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a timeout when the API hangs', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))
    );

    const pending = importTasks('user-1', []);
    jest.advanceTimersByTime(10_000);

    await expect(pending).rejects.toThrow('TIMEOUT');
    jest.useRealTimers();
  });
});
