import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { EVENT_STATUSES, LOCATION_MAX, formatEventDate, parseEventDate, validateEvent, type EventErrors } from './events';
import { DESCRIPTION_MAX, TITLE_MAX } from './sanitize';
import { md3, spacing, typography } from './theme';
import type { EventInput, EventItem, EventStatus } from './types';
import { Button, SegmentedButtons, StatusMessage, TextField } from './ui';

export const STATUS_LABEL: Record<EventStatus, string> = {
  scheduled: 'Programado',
  completed: 'Realizado',
  cancelled: 'Cancelado',
};

interface Props {
  event: EventItem | null; // null = create
  saving: boolean;
  serverError: string | null;
  onSubmit: (input: EventInput) => void;
  onCancel: () => void;
}

const toNumber = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : null);

export default function EventForm({ event, saving, serverError, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(event?.title ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [date, setDate] = useState(event ? formatEventDate(event.eventDate) : '');
  const [location, setLocation] = useState(event?.location ?? '');
  const [latitude, setLatitude] = useState(event?.latitude?.toString() ?? '');
  const [longitude, setLongitude] = useState(event?.longitude?.toString() ?? '');
  const [imageUrl, setImageUrl] = useState(event?.imageUrl ?? '');
  const [status, setStatus] = useState<EventStatus>(event?.status ?? 'scheduled');
  const [errors, setErrors] = useState<EventErrors>({});

  const handleSubmit = () => {
    const input: EventInput = {
      title,
      description,
      eventDate: parseEventDate(date) ?? '',
      location,
      latitude: toNumber(latitude),
      longitude: toNumber(longitude),
      imageUrl,
      status,
    };
    const result = validateEvent(input);
    setErrors(result.errors);
    if (result.payload) onSubmit(input);
  };

  const errorCount = Object.keys(errors).length;

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.title} accessibilityRole="header">{event ? 'Editar evento' : 'Nuevo evento'}</Text>
      {errorCount > 0 ? (
        <StatusMessage tone="error" testID="event-form-errors">
          {errorCount === 1 ? 'Revisa 1 campo marcado.' : `Revisa ${errorCount} campos marcados.`}
        </StatusMessage>
      ) : null}
      {serverError ? <StatusMessage tone="error" testID="event-form-server-error">{serverError}</StatusMessage> : null}
      <TextField label="Título" testID="event-title" value={title} onChangeText={setTitle} maxLength={TITLE_MAX} error={errors.title} />
      <TextField
        label="Fecha y hora"
        testID="event-date"
        value={date}
        onChangeText={setDate}
        placeholder="AAAA-MM-DD HH:mm"
        helper="Ejemplo: 2026-12-24 20:30"
        keyboardType="numbers-and-punctuation"
        error={errors.eventDate}
      />
      <TextField
        label="Descripción"
        testID="event-description"
        value={description}
        onChangeText={setDescription}
        maxLength={DESCRIPTION_MAX}
        multiline
        error={errors.description}
      />
      <TextField label="Lugar" testID="event-location" value={location} onChangeText={setLocation} maxLength={LOCATION_MAX} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label="Latitud (opcional)"
            testID="event-latitude"
            value={latitude}
            onChangeText={setLatitude}
            keyboardType="numbers-and-punctuation"
            error={errors.latitude}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="Longitud (opcional)"
            testID="event-longitude"
            value={longitude}
            onChangeText={setLongitude}
            keyboardType="numbers-and-punctuation"
            error={errors.longitude}
          />
        </View>
      </View>
      <TextField
        label="URL de imagen (opcional)"
        testID="event-image-url"
        value={imageUrl}
        onChangeText={setImageUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
        error={errors.imageUrl}
      />
      <Text style={styles.label}>Estado</Text>
      <SegmentedButtons
        role="radio"
        testIDPrefix="event-status"
        value={status}
        onChange={setStatus}
        options={EVENT_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))}
      />
      <View style={styles.actions}>
        <Button variant="outlined" label="Cancelar" hint="Vuelve sin guardar" onPress={onCancel} disabled={saving} />
        <Button
          testID="event-submit"
          label={event ? 'Guardar cambios' : 'Crear evento'}
          onPress={handleSubmit}
          busy={saving}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.titleLarge, color: md3.onSurface, marginBottom: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  flex: { flexGrow: 1, flexBasis: 140 },
  label: { ...typography.labelLarge, color: md3.onSurfaceVariant, marginBottom: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.xl },
});
