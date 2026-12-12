jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as storage from '../src/storage';
import type { Task } from '../src/types';

const task = (id: string, ownerId: string, title: string): Task => ({
  id,
  ownerId,
  title,
  description: '',
  photoUri: null,
  location: null,
  createdAt: '',
});

beforeEach(() => AsyncStorage.clear());

describe('per-user task isolation', () => {
  it('namespaces tasks by owner: one user never sees the other user tasks', async () => {
    await storage.saveTasks('user-a', [task('t1', 'user-a', 'De Ana')]);
    await storage.saveTasks('user-b', [task('t2', 'user-b', 'De Beto')]);

    expect((await storage.getTasks('user-a')).map((t) => t.title)).toEqual(['De Ana']);
    expect((await storage.getTasks('user-b')).map((t) => t.title)).toEqual(['De Beto']);
  });
});
