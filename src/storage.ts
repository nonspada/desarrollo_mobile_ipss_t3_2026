import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Task } from './types';

const tasksKey = (userId: string) => `tasks:${userId}`;

export async function getTasks(userId: string): Promise<Task[]> {
  const raw = await AsyncStorage.getItem(tasksKey(userId));
  return raw ? (JSON.parse(raw) as Task[]) : [];
}

export async function saveTasks(userId: string, tasks: Task[]): Promise<void> {
  await AsyncStorage.setItem(tasksKey(userId), JSON.stringify(tasks));
}
