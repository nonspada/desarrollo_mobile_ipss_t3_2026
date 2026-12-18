import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { STATUS_LABEL } from './EventForm';
import { elevation, md3, shape, spacing, typography } from './theme';
import type { EventItem } from './types';
import { Button } from './ui';

interface Props {
  event: EventItem;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onBack: () => void;
}

export const formatDateTime = (iso: string) => new Date(iso).toLocaleString('es-CL', { hour12: false });

function Field({ label, value }: { label: string; value: string }) {
  // Grouped so screen readers read "label, value" as one stop.
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

export default function EventDetail({ event, deleting, onEdit, onDelete, onBack }: Props) {
  const coords =
    event.latitude !== null && event.longitude !== null
      ? `${event.latitude.toFixed(5)}, ${event.longitude.toFixed(5)}`
      : null;
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Button variant="text" label="← Volver" accessibilityLabel="Volver a la lista de eventos" onPress={onBack} style={styles.back} />
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header" testID="event-detail-title">{event.title}</Text>
        {event.imageUrl ? (
          <Image source={{ uri: event.imageUrl }} style={styles.image} accessibilityLabel={`Imagen del evento ${event.title}`} />
        ) : null}
        <Field label="Fecha" value={formatDateTime(event.eventDate)} />
        <Field label="Estado" value={STATUS_LABEL[event.status]} />
        {event.location ? <Field label="Lugar" value={event.location} /> : null}
        {coords ? <Field label="Coordenadas" value={coords} /> : null}
        {event.description ? <Field label="Descripción" value={event.description} /> : null}
        <Field label="Actualizado" value={formatDateTime(event.updatedAt)} />
      </View>
      <View style={styles.actions}>
        <Button testID="event-edit" variant="tonal" label="Editar" accessibilityLabel={`Editar evento ${event.title}`} onPress={onEdit} disabled={deleting} />
        <Button
          testID="event-delete"
          variant="danger"
          label="Eliminar"
          accessibilityLabel={`Eliminar evento ${event.title}`}
          hint="Pide confirmación antes de eliminar"
          onPress={onDelete}
          busy={deleting}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  back: { alignSelf: 'flex-start', paddingHorizontal: spacing.md },
  card: { ...elevation.level1, borderRadius: shape.large, padding: spacing.lg },
  title: { ...typography.titleLarge, color: md3.onSurface, marginBottom: spacing.md },
  image: { width: '100%', aspectRatio: 16 / 9, borderRadius: shape.medium, marginBottom: spacing.md },
  field: { marginBottom: spacing.md },
  fieldLabel: { ...typography.labelMedium, color: md3.onSurfaceVariant },
  fieldValue: { ...typography.bodyLarge, color: md3.onSurface },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.lg },
});
