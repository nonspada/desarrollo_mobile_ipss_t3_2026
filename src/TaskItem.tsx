import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { TOUCH_TARGET, elevation, md3, shape, spacing, typography } from './theme';
import type { Task, TaskLocation, TaskLocationStatus } from './types';

interface Props {
  task: Task;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

const LOCATION_BADGE: Record<TaskLocationStatus, string> = {
  granted: '📍 ubicación registrada',
  low_accuracy: '📍 ubicación poco precisa',
  denied: '📍 sin ubicación',
  unavailable: '📍 sin ubicación',
};

function formatLocation({ latitude, longitude, accuracyMeters, capturedAt }: TaskLocation): string | null {
  if (latitude === null || longitude === null) return null;
  const accuracy = accuracyMeters !== null ? ` ±${Math.round(accuracyMeters)} m` : '';
  const time = capturedAt ? ` · ${new Date(capturedAt).toLocaleString('es-CL', { hour12: false })}` : '';
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}${accuracy}${time}`;
}

export default function TaskItem({ task, onEdit, onDelete }: Props) {
  const coords = task.location ? formatLocation(task.location) : null;
  return (
    <View testID={`task-item-${task.id}`} style={styles.card}>
      {task.photoUri && (
        <Image source={{ uri: task.photoUri }} style={styles.thumbnail} accessibilityLabel={`Foto de la tarea ${task.title}`} />
      )}
      <View style={styles.textContainer}>
        <Text style={styles.title} accessibilityRole="header">{task.title}</Text>
        {task.description ? <Text style={styles.description}>{task.description}</Text> : null}
        {task.location && (
          <Text testID="task-location" style={styles.meta}>{LOCATION_BADGE[task.location.status]}</Text>
        )}
        {coords && <Text style={styles.meta}>{coords}</Text>}
        <Text testID="task-sync-status" style={styles.meta}>
          {task.syncStatus === 'synced' ? '☁️ sincronizada' : '⏳ pendiente de sincronizar'}
        </Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={() => onEdit(task)}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Editar tarea ${task.title}`}
          android_ripple={{ color: md3.outlineVariant, borderless: true }}
        >
          <Text style={styles.icon}>✏️</Text>
        </Pressable>
        <Pressable
          onPress={() => onDelete(task.id)}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Eliminar tarea ${task.title}`}
          accessibilityHint="Pide confirmación antes de eliminar"
          android_ripple={{ color: md3.outlineVariant, borderless: true }}
        >
          <Text style={styles.icon}>🗑️</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...elevation.level1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: shape.medium,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm - 2,
  },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: shape.small,
    marginRight: spacing.md,
  },
  textContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  title: { ...typography.titleMedium, color: md3.onSurface },
  description: { ...typography.bodyMedium, color: md3.onSurfaceVariant, marginTop: spacing.xs },
  meta: { ...typography.bodySmall, color: md3.onSurfaceVariant, marginTop: spacing.xs },
  actions: { flexDirection: 'row' },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20 },
});
