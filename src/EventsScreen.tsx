import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import EventDetail, { formatDateTime } from './EventDetail';
import EventForm, { STATUS_LABEL } from './EventForm';
import * as events from './events';
import { TOUCH_TARGET, fonts, md3, outlinedCard, shape, spacing, typography } from './theme';
import type { EventInput, EventItem, EventStatus } from './types';
import { Button, StatusMessage } from './ui';

/** Day block parts ("14", "ENE", "15:00") in local time; the card's accessibilityLabel keeps the full date. */
function dayParts(iso: string) {
  const date = new Date(iso);
  return {
    day: String(date.getDate()),
    month: date.toLocaleString('es-CL', { month: 'short' }).replace('.', '').toUpperCase(),
    time: date.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

const EVENT_ERRORS: Record<string, string> = {
  NETWORK: 'Sin conexión con el servidor.',
  TIMEOUT: 'El servidor tardó demasiado en responder.',
  INSECURE_URL: 'La URL configurada no usa HTTPS.',
  UNAUTHORIZED: 'Tu sesión no es válida para el servidor. Vuelve a iniciar sesión.',
  FORBIDDEN: 'No tienes permiso para esta operación.',
  NOT_FOUND: 'El evento ya no existe o no te pertenece.',
  EVENT_QUOTA_EXCEEDED: 'Alcanzaste el máximo de 200 eventos. Elimina alguno para crear otro.',
  EVENT_INVALID: 'El servidor rechazó los datos del evento.',
  VALIDATION: 'Revisa los campos del formulario.',
};
export const eventErrorMessage = (error: unknown) =>
  EVENT_ERRORS[error instanceof Error ? error.message : ''] ?? 'No se pudo completar la operación.';

type View_ = { name: 'list' } | { name: 'detail'; event: EventItem } | { name: 'form'; event: EventItem | null };

interface Props {
  /** Valid access token, or null after the session ended (the caller handles the logout). */
  getToken: () => Promise<string | null>;
}

export default function EventsScreen({ getToken }: Props) {
  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<View_>({ name: 'list' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // The parent passes a new function each render; read it through a ref so loading runs once.
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  /** Runs a remote call with a fresh token; null means the session ended or the call failed. */
  const withToken = useCallback(
    async <T,>(run: (token: string) => Promise<T>, onError: (message: string) => void): Promise<T | null> => {
      try {
        const token = await getTokenRef.current();
        if (!token) return null;
        return await run(token);
      } catch (err) {
        onError(eventErrorMessage(err));
        return null;
      }
    },
    []
  );

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      const result = await withToken(events.listEvents, setError);
      if (result) setItems(result);
      setLoading(false);
      setRefreshing(false);
    },
    [withToken]
  );

  useEffect(() => {
    load('initial');
  }, [load]);

  const openDetail = async (event: EventItem) => {
    setNotice(null);
    setView({ name: 'detail', event });
    // Refresh the detail from the server (Read by id); keep the list copy if it fails.
    const fresh = await withToken((token) => events.getEvent(event.id, token), setError);
    if (fresh) setView((current) => (current.name === 'detail' && current.event.id === fresh.id ? { name: 'detail', event: fresh } : current));
  };

  const handleSubmit = async (input: EventInput) => {
    if (view.name !== 'form') return;
    const editing = view.event;
    setSaving(true);
    setFormError(null);
    const saved = await withToken(
      (token) => (editing ? events.updateEvent(editing.id, input, token) : events.createEvent(input, token)),
      setFormError
    );
    setSaving(false);
    if (!saved) return;
    setItems((current) =>
      (editing ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]).sort((a, b) =>
        a.eventDate.localeCompare(b.eventDate)
      )
    );
    setNotice(editing ? 'Evento actualizado.' : 'Evento creado.');
    setView({ name: 'detail', event: saved });
  };

  const confirmDelete = (event: EventItem) => {
    Alert.alert('Eliminar evento', `¿Seguro que deseas eliminar "${event.title}"? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          setError(null);
          const done = await withToken((token) => events.deleteEvent(event.id, token).then(() => true), setError);
          setSaving(false);
          if (!done) return;
          setItems((current) => current.filter((item) => item.id !== event.id));
          setNotice('Evento eliminado.');
          setView({ name: 'list' });
        },
      },
    ]);
  };

  if (view.name === 'form') {
    return (
      <EventForm
        key={view.event?.id ?? 'new'}
        event={view.event}
        saving={saving}
        serverError={formError}
        onSubmit={handleSubmit}
        onCancel={() => {
          setFormError(null);
          setView(view.event ? { name: 'detail', event: view.event } : { name: 'list' });
        }}
      />
    );
  }

  if (view.name === 'detail') {
    return (
      <View style={styles.flex}>
        <View style={styles.messages}>
          {notice ? <StatusMessage tone="success" testID="events-notice">{notice}</StatusMessage> : null}
          {error ? <StatusMessage tone="error" testID="events-error">{error}</StatusMessage> : null}
        </View>
        <EventDetail
          event={view.event}
          deleting={saving}
          onBack={() => {
            setError(null);
            setView({ name: 'list' });
          }}
          onEdit={() => {
            setNotice(null);
            setView({ name: 'form', event: view.event });
          }}
          onDelete={() => confirmDelete(view.event)}
        />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <View style={styles.toolbar}>
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {loading ? '' : `${items.length} ${items.length === 1 ? 'evento' : 'eventos'}`}
        </Text>
        <Button
          testID="event-new"
          label="+ Nuevo evento"
          accessibilityLabel="Crear nuevo evento"
          onPress={() => {
            setNotice(null);
            setFormError(null);
            setView({ name: 'form', event: null });
          }}
        />
      </View>
      <View style={styles.messages}>
        {notice ? <StatusMessage tone="success" testID="events-notice">{notice}</StatusMessage> : null}
        {error ? (
          <View>
            <StatusMessage tone="error" testID="events-error">{error}</StatusMessage>
            <Button variant="outlined" label="Reintentar" hint="Vuelve a cargar los eventos" onPress={() => load('refresh')} />
          </View>
        ) : null}
      </View>
      {loading ? (
        <View style={styles.centered} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={md3.primary} accessibilityLabel="Cargando eventos" />
          <Text style={styles.emptyText}>Cargando eventos…</Text>
        </View>
      ) : (
        <FlatList
          testID="events-list"
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load('refresh')}
              colors={[md3.primary]}
              tintColor={md3.primary}
              title="Actualizando eventos"
            />
          }
          ListEmptyComponent={
            error ? undefined : (
              <View style={styles.centered}>
                <Text style={styles.emptyTitle}>Aún no tienes eventos</Text>
                <Text style={styles.emptyText}>Crea el primero con “Nuevo evento” o desliza hacia abajo para actualizar.</Text>
              </View>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              testID={`event-item-${item.id}`}
              onPress={() => openDetail(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${formatDateTime(item.eventDate)}, ${STATUS_LABEL[item.status]}`}
              accessibilityHint="Abre el detalle del evento"
              android_ripple={{ color: md3.outlineVariant }}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              {(() => {
                const { day, month, time } = dayParts(item.eventDate);
                const cancelled = item.status === 'cancelled';
                return (
                  <>
                    <View style={[styles.dayBlock, cancelled && styles.dayBlockCancelled]}>
                      <Text style={[styles.day, cancelled && styles.dayCancelled]}>{day}</Text>
                      <Text style={[styles.month, cancelled && styles.dayCancelled]}>{month}</Text>
                    </View>
                    <View style={styles.cardBody}>
                      <Text style={[styles.cardTitle, cancelled && styles.cardTitleCancelled]}>{item.title}</Text>
                      <Text style={styles.cardStamp}>
                        {time}
                        {item.location ? ` · ${item.location}` : ''}
                      </Text>
                      <View testID={`event-status-chip-${item.id}`} style={[styles.chip, { backgroundColor: STATUS_CHIP[item.status].bg }]}>
                        <Text style={[styles.chipText, { color: STATUS_CHIP[item.status].fg }]}>
                          <Text importantForAccessibility="no" accessibilityElementsHidden>{STATUS_CHIP[item.status].icon} </Text>
                          {STATUS_LABEL[item.status]}
                        </Text>
                      </View>
                    </View>
                  </>
                );
              })()}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

/**
 * Status chips: three different MD3 container roles plus an icon, so the state never depends on
 * hue alone. Scheduled reuses tertiary amber, which already marks "pending" on task cards.
 */
export const STATUS_CHIP: Record<EventStatus, { bg: string; fg: string; icon: string }> = {
  scheduled: { bg: md3.tertiaryContainer, fg: md3.onTertiaryContainer, icon: '○' },
  completed: { bg: md3.primaryContainer, fg: md3.onPrimaryContainer, icon: '✓' },
  cancelled: { bg: md3.errorContainer, fg: md3.onErrorContainer, icon: '✕' },
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  count: { ...typography.labelMedium, color: md3.onSurfaceVariant },
  messages: { paddingHorizontal: spacing.lg },
  list: { paddingVertical: spacing.sm, paddingBottom: spacing.xxl, flexGrow: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  emptyTitle: { ...typography.titleMedium, color: md3.onSurface, textAlign: 'center' },
  emptyText: { ...typography.bodyMedium, color: md3.onSurfaceVariant, textAlign: 'center' },
  card: {
    ...outlinedCard,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: TOUCH_TARGET,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.xs + 2,
    overflow: 'hidden',
  },
  pressed: { backgroundColor: md3.surfaceContainerLow },
  // Day block: events are dated, so the date leads the card like a calendar tab.
  dayBlock: {
    width: 56,
    paddingVertical: spacing.sm,
    borderRadius: shape.small,
    alignItems: 'center',
    backgroundColor: md3.primaryContainer,
  },
  dayBlockCancelled: { backgroundColor: md3.surfaceVariant },
  day: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 26, color: md3.onPrimaryContainer },
  month: { ...typography.stamp, fontFamily: fonts.monoMedium, letterSpacing: 1, color: md3.onPrimaryContainer },
  dayCancelled: { color: md3.onSurfaceVariant },
  cardBody: { flex: 1 },
  cardTitle: { ...typography.titleMedium, color: md3.onSurface },
  cardTitleCancelled: { textDecorationLine: 'line-through', color: md3.onSurfaceVariant },
  cardStamp: { ...typography.stamp, color: md3.onSurfaceVariant, marginTop: spacing.xs },
  chip: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: shape.small,
  },
  chipText: { ...typography.labelMedium },
});
