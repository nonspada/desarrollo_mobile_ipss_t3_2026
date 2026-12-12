export interface User {
  id: string;
  email: string;
}

export type TaskLocationStatus = 'granted' | 'denied' | 'unavailable' | 'low_accuracy';

export interface TaskLocation {
  status: TaskLocationStatus;
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  capturedAt: string | null;
}

export type SyncStatus = 'synced' | 'pending';

export interface Task {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  photoUri: string | null;
  location: TaskLocation | null;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  /** "<host>:<remote id>" for tasks imported from an external API; used to skip duplicates. */
  externalId?: string;
}
