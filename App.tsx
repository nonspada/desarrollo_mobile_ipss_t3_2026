import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, SafeAreaView, StatusBar as RNStatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Crypto from 'expo-crypto';
import * as auth from './src/auth';
import LoginScreen from './src/LoginScreen';
import * as storage from './src/storage';
import TaskForm from './src/TaskForm';
import TaskItem from './src/TaskItem';
import { DESCRIPTION_MAX, TITLE_MAX, sanitizeText } from './src/sanitize';
import * as sync from './src/sync';
import type { Task, TaskLocation, User } from './src/types';
import { colors } from './src/theme';

const SYNC_ERRORS: Record<string, string> = {
  NETWORK: 'Sin conexión con el servidor.',
  TIMEOUT: 'El servidor tardó demasiado en responder.',
  INSECURE_URL: 'La URL configurada no usa HTTPS.',
  INVALID_PAYLOAD: 'La respuesta del servicio externo no tiene el formato esperado.',
  QUOTA_EXCEEDED: 'Alcanzaste el máximo de 500 tareas sincronizadas. Elimina algunas para sincronizar.',
  TASK_TOO_LARGE: 'El servidor rechazó una tarea por exceder el tamaño permitido.',
};
const pendingLabel = (count: number) => `${count} ${count === 1 ? 'pendiente' : 'pendientes'}`;
const syncErrorMessage = (error: unknown) =>
  SYNC_ERRORS[error instanceof Error ? error.message : ''] ?? 'No se pudo completar la operación.';

export default function App() {
  const [restoringSession, setRestoringSession] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [networkBusy, setNetworkBusy] = useState<'sync' | 'import' | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const user = await auth.restoreSession();
        if (user) {
          setCurrentUser(user);
          setTasks(await storage.getTasks(user.id));
        }
      } catch (error) {
        console.warn('No se pudo inicializar la sesión:', error);
      } finally {
        setRestoringSession(false);
      }
    })();
  }, []);

  const handleAuthenticated = async (user: User) => {
    setCurrentUser(user);
    try {
      setTasks(await storage.getTasks(user.id));
    } catch {
      Alert.alert('Error', 'No se pudieron descifrar tus tareas locales.');
    }
  };

  const handleLogout = async () => {
    try {
      await auth.logout();
    } catch (error) {
      console.warn('No se pudo borrar la sesión de forma segura, se cierra igual:', error);
    } finally {
      setCurrentUser(null);
      setTasks([]);
      setEditingTask(null);
    }
  };

  const persistTasks = (userId: string, update: (current: Task[]) => Task[]) => {
    setTasks((current) => {
      const next = update(current);
      storage.saveTasks(userId, next).catch((error) => console.warn('No se pudieron guardar las tareas:', error));
      return next;
    });
  };

  /** Returns a valid token or ends the session if it expired and cannot be refreshed. */
  const requireToken = async (): Promise<string | null> => {
    const token = await auth.getAccessToken();
    if (!token) {
      Alert.alert('Sesión expirada', 'Vuelve a iniciar sesión para sincronizar.');
      await handleLogout();
    }
    return token;
  };

  const handleSync = async () => {
    if (!currentUser || networkBusy) return;
    setNetworkBusy('sync');
    setNetworkError(null);
    try {
      const token = await requireToken();
      if (!token) return;
      const pushed = await sync.pushPendingTasks(tasks, token);
      persistTasks(currentUser.id, (current) =>
        current.map((task) =>
          pushed.get(task.id) === task.updatedAt ? { ...task, syncStatus: 'synced' } : task
        )
      );
    } catch (error) {
      setNetworkError(syncErrorMessage(error));
    } finally {
      setNetworkBusy(null);
    }
  };

  const handleImport = async () => {
    if (!currentUser || networkBusy) return;
    setNetworkBusy('import');
    setNetworkError(null);
    try {
      const imported = await sync.importTasks(currentUser.id, tasks);
      persistTasks(currentUser.id, (current) => {
        const known = new Set(current.map((task) => task.externalId));
        return [...current, ...imported.filter((task) => !known.has(task.externalId))];
      });
      Alert.alert('Importación', imported.length ? `${imported.length} tareas importadas.` : 'No hay tareas nuevas para importar.');
    } catch (error) {
      setNetworkError(syncErrorMessage(error));
    } finally {
      setNetworkBusy(null);
    }
  };

  const handleCreate = (title: string, description: string, photoUri: string | null, location: TaskLocation) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const task: Task = {
      id: Crypto.randomUUID(),
      ownerId: currentUser.id,
      title: sanitizeText(title, TITLE_MAX),
      description: sanitizeText(description, DESCRIPTION_MAX),
      photoUri,
      location,
      createdAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    };
    if (!task.title) return;
    persistTasks(currentUser.id, (current) => [...current, task]);
  };

  const handleUpdate = (title: string, description: string, photoUri: string | null) => {
    if (!currentUser || !editingTask) return;
    const cleanTitle = sanitizeText(title, TITLE_MAX);
    if (!cleanTitle) return;
    const changes = {
      title: cleanTitle,
      description: sanitizeText(description, DESCRIPTION_MAX),
      photoUri,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending' as const,
    };
    persistTasks(currentUser.id, (current) =>
      current.map((task) => (task.id === editingTask.id ? { ...task, ...changes } : task))
    );
    setEditingTask(null);
  };

  const handleDelete = (id: string) => {
    if (!currentUser) return;
    const target = tasks.find((task) => task.id === id);
    Alert.alert('Eliminar tarea', '¿Seguro que deseas eliminar esta tarea?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          persistTasks(currentUser.id, (current) => current.filter((task) => task.id !== id));
          if (editingTask?.id === id) setEditingTask(null);
          if (target?.syncStatus === 'synced') {
            // Best effort: offline deletes stay local (documented in SECURITY_AUDIT.md / 6_CIERRE.md).
            const token = await auth.getAccessToken();
            if (token) sync.deleteRemoteTask(id, token).catch(() => undefined);
          }
        },
      },
    ]);
  };

  if (restoringSession) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!currentUser) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>Mis Tareas</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logout}>Cerrar sesión</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.syncRow}>
        <TouchableOpacity testID="sync-button" style={styles.syncButton} onPress={handleSync} disabled={!!networkBusy}>
          {networkBusy === 'sync' ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.syncText}>☁️ Sincronizar</Text>}
        </TouchableOpacity>
        <TouchableOpacity testID="import-button" style={styles.syncButton} onPress={handleImport} disabled={!!networkBusy}>
          {networkBusy === 'import' ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.syncText}>⬇️ Importar</Text>}
        </TouchableOpacity>
        <Text style={styles.pendingCount}>
          {pendingLabel(tasks.filter((task) => task.syncStatus !== 'synced').length)}
        </Text>
      </View>
      {networkError ? <Text testID="network-error" style={styles.networkError}>{networkError}</Text> : null}
      <TaskForm
        key={editingTask?.id ?? 'new'}
        editingTask={editingTask}
        ownerId={currentUser.id}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onCancelEdit={() => setEditingTask(null)}
      />
      <FlatList
        data={tasks}
        keyExtractor={(task) => task.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>No hay tareas pendientes. ¡Agrega una!</Text>
        }
        renderItem={({ item }) => (
          <TaskItem task={item} onEdit={setEditingTask} onDelete={handleDelete} />
        )}
      />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const androidStatusBarInset = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 0;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: androidStatusBarInset,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: androidStatusBarInset,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  header: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.primaryText,
  },
  logout: {
    color: colors.danger,
    fontWeight: '600',
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  syncButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minWidth: 110,
    alignItems: 'center',
  },
  syncText: {
    color: colors.primary,
    fontWeight: '600',
  },
  pendingCount: {
    marginLeft: 'auto',
    color: colors.muted,
    fontSize: 13,
  },
  networkError: {
    color: colors.danger,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  list: {
    paddingBottom: 24,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
    color: colors.muted,
    fontSize: 15,
  },
});
