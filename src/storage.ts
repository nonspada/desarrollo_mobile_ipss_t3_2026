import AsyncStorage from '@react-native-async-storage/async-storage';
import { decryptString, encryptString, isEncrypted } from './crypto';
import type { Task } from './types';

const tasksKey = (userId: string) => `tasks:${userId}`;

/**
 * Tasks are stored AES-GCM encrypted with the owner's key. Plain-JSON payloads
 * from the pre-encryption version are still readable and get encrypted on the next save.
 */
export async function getTasks(userId: string): Promise<Task[]> {
  const raw = await AsyncStorage.getItem(tasksKey(userId));
  if (!raw) return [];
  const json = isEncrypted(raw) ? await decryptString(userId, raw) : raw;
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
