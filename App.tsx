import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, SafeAreaView, ScrollView, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_500Medium,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { AtkinsonHyperlegibleMono_400Regular, AtkinsonHyperlegibleMono_500Medium } from '@expo-google-fonts/atkinson-hyperlegible-mono';
import * as Crypto from 'expo-crypto';
import * as auth from './src/auth';
import LoginScreen from './src/LoginScreen';
import * as storage from './src/storage';
import TaskForm from './src/TaskForm';
import TaskItem from './src/TaskItem';
import { DESCRIPTION_MAX, TITLE_MAX, sanitizeText } from './src/sanitize';
import * as sync from './src/sync';
import type { Task, TaskLocation, User } from './src/types';
import { MAX_CONTENT_WIDTH, md3, spacing, typography } from './src/theme';
import './src/webAlert';
import { Button, SegmentedButtons, StatusMessage } from './src/ui';
import EventsScreen from './src/EventsScreen';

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
  // Non-blocking: text renders in the system font until Atkinson loads (or if loading fails).
  useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_500Medium,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
    AtkinsonHyperlegibleMono_400Regular,
    AtkinsonHyperlegibleMono_500Medium,
  });
  const [restoringSession, setRestoringSession] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  // Like Events: the list comes first and the form opens on demand (new task or edit).
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskNotice, setTaskNotice] = useState<string | null>(null);
  const [networkBusy, setNetworkBusy] = useState<'sync' | 'import' | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [tab, setTab] = useState<'tasks' | 'events'>('tasks');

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
      setCreatingTask(false);
      setTaskNotice(null);
      setTab('tasks');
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
    setCreatingTask(false);
    setTaskNotice('Tarea agregada.');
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
    setTaskNotice('Tarea actualizada.');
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
        <ActivityIndicator size="large" color={md3.primary} accessibilityLabel="Cargando sesión" />
      </SafeAreaView>
    );
  }

  if (!currentUser) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
      <View style={styles.headerRow}>
        <Text style={styles.header} accessibilityRole="header">{tab === 'tasks' ? 'Mis Tareas' : 'Mis Eventos'}</Text>
        <Button variant="text" label="Cerrar sesión" hint="Cierra tu sesión en este dispositivo" onPress={handleLogout} />
      </View>
      <View style={styles.tabs}>
        <SegmentedButtons
          testIDPrefix="tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'tasks', label: 'Tareas' },
            { value: 'events', label: 'Eventos' },
          ]}
        />
      </View>
      {tab === 'events' ? (
        <EventsScreen getToken={requireToken} />
      ) : creatingTask || editingTask ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <TaskForm
            key={editingTask?.id ?? 'new'}
            editingTask={editingTask}
            ownerId={currentUser.id}
            onCreate={handleCreate}
            onUpdate={handleUpdate}
            onCancelEdit={() => {
              setEditingTask(null);
              setCreatingTask(false);
            }}
          />
        </ScrollView>
      ) : (
        <>
          <View style={styles.syncRow}>
            <Button
              testID="sync-button"
              variant="outlined"
              label="☁️ Sincronizar"
              accessibilityLabel="Sincronizar tareas pendientes"
              onPress={handleSync}
              disabled={!!networkBusy}
              busy={networkBusy === 'sync'}
            />
            <Button
              testID="import-button"
              variant="outlined"
              label="⬇️ Importar"
              accessibilityLabel="Importar tareas desde el servicio externo"
              onPress={handleImport}
              disabled={!!networkBusy}
              busy={networkBusy === 'import'}
            />
            <Text style={styles.pendingCount} accessibilityLiveRegion="polite">
              {pendingLabel(tasks.filter((task) => task.syncStatus !== 'synced').length)}
            </Text>
          </View>
          <View style={styles.toolbar}>
            <Text style={styles.taskCount}>{`${tasks.length} ${tasks.length === 1 ? 'tarea' : 'tareas'}`}</Text>
            <Button
              testID="task-new"
              label="+ Agregar nueva tarea"
              accessibilityLabel="Agregar nueva tarea"
              onPress={() => {
                setTaskNotice(null);
                setCreatingTask(true);
              }}
            />
          </View>
          {taskNotice || networkError ? (
            <View style={styles.messageRow}>
              {taskNotice ? <StatusMessage tone="success" testID="task-notice">{taskNotice}</StatusMessage> : null}
              {networkError ? <StatusMessage tone="error" testID="network-error">{networkError}</StatusMessage> : null}
            </View>
          ) : null}
          <FlatList
            data={tasks}
            keyExtractor={(task) => task.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={styles.empty}>Aún no hay tareas. Crea la primera con “Agregar nueva tarea”.</Text>
            }
            renderItem={({ item }) => (
              <TaskItem
                task={item}
                onEdit={(task) => {
                  setTaskNotice(null);
                  setEditingTask(task);
                }}
                onDelete={handleDelete}
              />
            )}
          />
        </>
      )}
      </View>
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const androidStatusBarInset = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 24 : 0;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: md3.background,
    paddingTop: androidStatusBarInset,
  },
  // Centered column on wide (web/tablet) viewports; full width on phones.
  content: { flex: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  centered: {
    flex: 1,
    backgroundColor: md3.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: androidStatusBarInset,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingTop: spacing.sm,
  },
  header: { ...typography.headlineSmall, color: md3.onSurface, flexShrink: 1 },
  tabs: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  syncRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  pendingCount: { ...typography.labelMedium, marginLeft: 'auto', color: md3.onSurfaceVariant },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  taskCount: { ...typography.labelMedium, color: md3.onSurfaceVariant },
  messageRow: { paddingHorizontal: spacing.lg },
  list: { paddingBottom: spacing.xl },
  empty: { ...typography.bodyLarge, textAlign: 'center', marginTop: spacing.xxl, color: md3.onSurfaceVariant },
});
