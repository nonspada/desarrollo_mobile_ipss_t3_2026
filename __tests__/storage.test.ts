/// <reference types="node" />
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-crypto', () => require('../test-utils/nativeMocks').expoCrypto);
jest.mock('expo-secure-store', () => require('../test-utils/nativeMocks').createSecureStoreMock());

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as storage from '../src/storage';
import type { Task } from '../src/types';

const task = (id: string, ownerId: string, title: string): Task => ({
  id,
  ownerId,
  title,
  description: 'nota privada',
  photoUri: null,
  location: null,
  createdAt: '',
  updatedAt: '',
  syncStatus: 'pending',
});

beforeEach(() => AsyncStorage.clear());

describe('per-user task isolation', () => {
  it('namespaces tasks by owner: one user never sees the other user tasks', async () => {
    await storage.saveTasks('user-a', [task('t1', 'user-a', 'De Ana')]);
    await storage.saveTasks('user-b', [task('t2', 'user-b', 'De Beto')]);

    expect((await storage.getTasks('user-a')).map((t) => t.title)).toEqual(['De Ana']);
    expect((await storage.getTasks('user-b')).map((t) => t.title)).toEqual(['De Beto']);
  });

  it('cannot decrypt another user payload even if copied under its key', async () => {
    await storage.saveTasks('user-a', [task('t1', 'user-a', 'De Ana')]);
    await storage.saveTasks('user-b', []);
    await AsyncStorage.setItem('tasks:user-b', (await AsyncStorage.getItem('tasks:user-a'))!);

    await expect(storage.getTasks('user-b')).rejects.toThrow();
  });
});

describe('encryption at rest', () => {
  it('never writes task content in clear text', async () => {
    await storage.saveTasks('user-a', [task('t1', 'user-a', 'Comprar remedios')]);

    const raw = (await AsyncStorage.getItem('tasks:user-a'))!;
    expect(raw.startsWith('v1:')).toBe(true);
    expect(raw).not.toContain('Comprar');
    expect(raw).not.toContain('nota privada');
  });

  it('detects tampering (GCM auth tag)', async () => {
    await storage.saveTasks('user-a', [task('t1', 'user-a', 'x')]);
    const raw = (await AsyncStorage.getItem('tasks:user-a'))!;
    const bytes = Buffer.from(raw.slice(3), 'base64');
    bytes[20] ^= 0xff;
    await AsyncStorage.setItem('tasks:user-a', 'v1:' + bytes.toString('base64'));

    await expect(storage.getTasks('user-a')).rejects.toThrow();
  });

  it('keeps an unreadable payload aside so the next save cannot destroy it', async () => {
    await AsyncStorage.setItem('tasks:user-a', 'v1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');

    await expect(storage.getTasks('user-a')).rejects.toThrow();
    await storage.saveTasks('user-a', [task('t2', 'user-a', 'nueva')]);

    expect(await AsyncStorage.getItem(storage.unreadableKey('user-a'))).toBe('v1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    expect((await storage.getTasks('user-a')).map((t) => t.id)).toEqual(['t2']);
  });

  it('migrates legacy plain-JSON tasks transparently', async () => {
    await AsyncStorage.setItem('tasks:user-a', JSON.stringify([task('t1', 'user-a', 'Legacy')]));

    const tasks = await storage.getTasks('user-a');
    expect(tasks[0].title).toBe('Legacy');
    await storage.saveTasks('user-a', tasks);
    expect((await AsyncStorage.getItem('tasks:user-a'))!.startsWith('v1:')).toBe(true);
  });

  it('serializes writes so the last save always wins', async () => {
    const first = storage.saveTasks('user-a', [task('t1', 'user-a', 'old')]);
    const second = storage.saveTasks('user-a', [task('t1', 'user-a', 'new')]);
    await Promise.all([first, second]);

    expect((await storage.getTasks('user-a'))[0].title).toBe('new');
  });
});
