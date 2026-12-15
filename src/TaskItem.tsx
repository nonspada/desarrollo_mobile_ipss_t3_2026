import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from './theme';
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
      {task.photoUri && <Image source={{ uri: task.photoUri }} style={styles.thumbnail} />}
      <View style={styles.textContainer}>
        <Text style={styles.title}>{task.title}</Text>
        {task.description ? <Text style={styles.description}>{task.description}</Text> : null}
        {task.location && (
          <Text testID="task-location" style={styles.locationBadge}>{LOCATION_BADGE[task.location.status]}</Text>
        )}
        {coords && <Text style={styles.locationBadge}>{coords}</Text>}
        <Text testID="task-sync-status" style={styles.locationBadge}>
          {task.syncStatus === 'synced' ? '☁️ sincronizada' : '⏳ pendiente de sincronizar'}
        </Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={() => onEdit(task)} style={styles.iconButton}>
          <Text>✏️</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(task.id)} style={styles.iconButton}>
          <Text>🗑️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 6,
  },
  thumbnail: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  description: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 4,
  },
  locationBadge: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    padding: 6,
  },
});
