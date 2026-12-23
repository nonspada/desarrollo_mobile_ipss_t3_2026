import AsyncStorage from '@react-native-async-storage/async-storage';
import { decryptString, encryptString, isEncrypted } from './crypto';
import type { Task } from './types';

const tasksKey = (userId: string) => `tasks:${userId}`;
/** Last payload that failed to decrypt; kept so the next save can't destroy it. */
export const unreadableKey = (userId: string) => `tasks:${userId}:unreadable`;

/**
 * Tasks are stored AES-GCM encrypted with the owner's key. Plain-JSON payloads
 * from the pre-encryption version are still readable and get encrypted on the next save.
 */
export async function getTasks(userId: string): Promise<Task[]> {
  const raw = await AsyncStorage.getItem(tasksKey(userId));
  if (!raw) return [];
  let json: string;
  try {
    json = isEncrypted(raw) ? await decryptString(userId, raw) : raw;
  } catch (error) {
    // Wrong/lost key or tampering: set the payload aside before the caller saves over it.
    await AsyncStorage.setItem(unreadableKey(userId), raw);
    throw error;
  }
  // Legacy plain tasks predate sync: treat them as never uploaded.
  return (JSON.parse(json) as Task[]).map((task) => ({
    ...task,
    updatedAt: task.updatedAt ?? task.createdAt,
    syncStatus: task.syncStatus ?? 'pending',
  }));
}

// Encryption is async: chain writes so a slower earlier save can never overwrite a newer one.
let writeQueue: Promise<void> = Promise.resolve();

export function saveTasks(userId: string, tasks: Task[]): Promise<void> {
  const write = async () => {
    await AsyncStorage.setItem(tasksKey(userId), await encryptString(userId, JSON.stringify(tasks)));
  };
  writeQueue = writeQueue.then(write, write);
  return writeQueue;
}
