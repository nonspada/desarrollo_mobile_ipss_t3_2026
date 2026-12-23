import * as Crypto from 'expo-crypto';
import { ApiError, assertHttps, requestJson } from './api';
import { config } from './config';
import { DESCRIPTION_MAX, TITLE_MAX, sanitizeText } from './sanitize';
import type { Task } from './types';

const restUrl = (query = '') => `${config.supabaseUrl}/rest/v1/tasks${query}`;
const authHeaders = (token: string) => ({ apikey: config.supabaseAnonKey, Authorization: `Bearer ${token}` });

/**
 * Upserts every pending task (photos stay on the device; only metadata is sent).
 * Returns id → updatedAt of what was pushed so the caller can mark exactly those
 * versions as synced, leaving tasks edited mid-sync as pending.
 */
export async function pushPendingTasks(tasks: Task[], token: string): Promise<Map<string, string>> {
  const pending = tasks.filter((task) => task.syncStatus !== 'synced');
  if (pending.length === 0) return new Map();
  await upsert(pending, token);
  return new Map(pending.map((task) => [task.id, task.updatedAt]));
}

/** Maps the server's abuse limits (check_violation, see supabase/schema.sql) to typed errors. */
async function upsert(pending: Task[], token: string): Promise<void> {
  try {
    await requestJson(restUrl('?on_conflict=id'), {
      method: 'POST',
      headers: { ...authHeaders(token), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: pending.map((task) => ({
        id: task.id,
        owner_id: task.ownerId,
        title: task.title,
        description: task.description,
        location: task.location,
        created_at: task.createdAt,
        updated_at: task.updatedAt,
      })),
    });
  } catch (error) {
    const body = error instanceof ApiError ? (error.body as { code?: string; message?: string } | null) : null;
    if (body?.code === '23514') throw new Error(body.message?.includes('quota') ? 'QUOTA_EXCEEDED' : 'TASK_TOO_LARGE');
    throw error;
  }
}

export async function deleteRemoteTask(id: string, token: string): Promise<void> {
  await requestJson(restUrl(`?id=eq.${encodeURIComponent(id)}`), { method: 'DELETE', headers: authHeaders(token) });
}

interface ExternalTodo {
  id?: unknown;
  title?: unknown;
  completed?: unknown;
}

/**
 * Deterministic id per (owner, source, remote id): re-imports upsert instead of duplicating, and
 * owners never collide. A prefix of the owner id is not enough: Auth0 subjects share prefixes
 * ("auth0|…", "google-oauth2|…"), and RLS then blocks the second owner's upsert on that id.
 * 7 + 40 hex chars stays under the 64-char id limit in schema.sql.
 */
async function importId(ownerId: string, host: string, remoteId: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${ownerId}\n${host}\n${remoteId}`);
  return `import-${digest.slice(0, 40)}`;
}

/**
 * Fetches todos from an external REST API (JSONPlaceholder-shaped by default) and
 * maps them to new local tasks, skipping anything already imported or invalid.
 */
export async function importTasks(ownerId: string, existing: Task[], url = config.importUrl): Promise<Task[]> {
  assertHttps(url);
  const payload = await requestJson<unknown>(url);
  if (!Array.isArray(payload)) throw new Error('INVALID_PAYLOAD');

  const host = new URL(url).host;
  const seen = new Set(existing.map((task) => task.externalId).filter(Boolean));
  const now = new Date().toISOString();
  const imported: Task[] = [];

  for (const item of payload as ExternalTodo[]) {
    const remoteId = typeof item?.id === 'number' || typeof item?.id === 'string' ? String(item.id) : null;
    const title = sanitizeText(item?.title, TITLE_MAX);
    const externalId = `${host}:${remoteId}`;
    if (!remoteId || !title || seen.has(externalId)) continue;
    seen.add(externalId);
    imported.push({
      id: await importId(ownerId, host, remoteId),
      ownerId,
      title,
      description: sanitizeText(item.completed === true ? 'Importada · completada' : 'Importada', DESCRIPTION_MAX),
      photoUri: null,
      location: null,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
      externalId,
    });
  }
  return imported;
}
