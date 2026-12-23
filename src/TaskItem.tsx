import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { TOUCH_TARGET, md3, outlinedCard, shape, spacing, typography } from './theme';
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
  // Compact stamp ("22 dic 11:32") so coordinates, accuracy and time fit one line on phones.
  const time = capturedAt
    ? ` · ${new Date(capturedAt)
        .toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
        .replace(/[.,]/g, '')}`
    : '';
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}${accuracy}${time}`;
}

export default function TaskItem({ task, onEdit, onDelete }: Props) {
  const coords = task.location ? formatLocation(task.location) : null;
  const synced = task.syncStatus === 'synced';
  return (
    <View testID={`task-item-${task.id}`} style={styles.card}>
      {/* Sync rail: repeats the sync status in color so pending entries stand out at a glance. */}
      <View style={[styles.rail, { backgroundColor: synced ? md3.primary : md3.tertiary }]} />
      <View style={styles.body}>
        <View style={styles.row}>
          {task.photoUri && (
            <Image source={{ uri: task.photoUri }} style={styles.thumbnail} accessibilityLabel={`Foto de la tarea ${task.title}`} />
          )}
          <View style={styles.textContainer}>
            <Text style={styles.title} accessibilityRole="header">{task.title}</Text>
            {task.description ? <Text style={styles.description}>{task.description}</Text> : null}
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
        {/* Stamp: where and when the entry was recorded, and whether it reached the server. */}
        <View style={styles.stamp}>
          <View style={styles.stampRow}>
            {task.location && (
              <Text testID="task-location" style={styles.meta}>{LOCATION_BADGE[task.location.status]}</Text>
            )}
            <Text testID="task-sync-status" style={[styles.sync, { color: synced ? md3.primary : md3.tertiary }]}>
              {synced ? '☁️ sincronizada' : '⏳ pendiente de sincronizar'}
            </Text>
          </View>
          {coords && <Text style={styles.coords}>{coords}</Text>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...outlinedCard,
    flexDirection: 'row',
    overflow: 'hidden',
    marginHorizontal: spacing.lg,
    marginVertical: spacing.xs + 2,
  },
  rail: { width: 4 },
  body: { flex: 1, paddingVertical: spacing.md, paddingLeft: spacing.md, paddingRight: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  thumbnail: {
    width: 56,
    height: 56,
    borderRadius: shape.small,
    marginRight: spacing.md,
  },
  textContainer: { flex: 1, marginRight: spacing.xs, paddingTop: spacing.xs },
  title: { ...typography.titleMedium, color: md3.onSurface },
  description: { ...typography.bodyMedium, color: md3.onSurfaceVariant, marginTop: spacing.xs },
  actions: { flexDirection: 'row' },
  iconButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20 },
  stamp: {
    marginTop: spacing.sm,
    marginRight: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: md3.outlineVariant,
    gap: spacing.xs,
  },
  stampRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.md, rowGap: spacing.xs },
  meta: { ...typography.bodySmall, color: md3.onSurfaceVariant },
  sync: { ...typography.labelMedium },
  coords: { ...typography.stamp, color: md3.onSurfaceVariant },
});
