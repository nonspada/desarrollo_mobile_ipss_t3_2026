import { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, View } from 'react-native';
import { captureLocation } from './location';
import { TOUCH_TARGET, md3, shape, spacing, typography } from './theme';
import { Button, TextField } from './ui';
import { showPermissionAlert } from './permissions';
import { capturePhoto, type PhotoSource } from './photos';
import type { Task, TaskLocation } from './types';

interface Props {
  editingTask: Task | null;
  ownerId: string;
  onCreate: (title: string, description: string, photoUri: string | null, location: TaskLocation) => void;
  onUpdate: (title: string, description: string, photoUri: string | null) => void;
  onCancelEdit: () => void;
}

export default function TaskForm({ editingTask, ownerId, onCreate, onUpdate, onCancelEdit }: Props) {
  const [title, setTitle] = useState(editingTask?.title ?? '');
  const [description, setDescription] = useState(editingTask?.description ?? '');
  const [photoUri, setPhotoUri] = useState<string | null>(editingTask?.photoUri ?? null);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handlePhoto = async (source: PhotoSource) => {
    setTakingPhoto(true);
    const result = await capturePhoto(ownerId, source);
    setTakingPhoto(false);
    if (result.status === 'ok') setPhotoUri(result.uri);
    else if (result.status === 'denied' || result.status === 'blocked') showPermissionAlert(source);
    else if (result.status === 'error' && source === 'camera') {
      Alert.alert('Cámara no disponible', 'No se pudo abrir la cámara. Puedes elegir una foto de la galería.');
    }
  };

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    if (editingTask) {
      onUpdate(trimmedTitle, description.trim(), photoUri);
      setTitle('');
      setDescription('');
      return;
    }

    setSubmitting(true);
    const location = await captureLocation();
    if (location.status === 'denied') showPermissionAlert('location');
    onCreate(trimmedTitle, description.trim(), photoUri, location);
    setSubmitting(false);
    setTitle('');
    setDescription('');
    setPhotoUri(null);
  };

  const handleCancel = () => {
    setTitle('');
    setDescription('');
    onCancelEdit();
  };

  const busy = takingPhoto || submitting;

  return (
    <View style={styles.form}>
      <Text style={styles.title} accessibilityRole="header">{editingTask ? 'Editar tarea' : 'Nueva tarea'}</Text>
      <TextField
        label="Título"
        testID="task-title"
        placeholder="Título"
        maxLength={120}
        value={title}
        onChangeText={setTitle}
        helper="Obligatorio, hasta 120 caracteres."
      />
      <TextField
        label="Descripción"
        testID="task-description"
        placeholder="Descripción"
        maxLength={1000}
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <View style={styles.photoRow}>
        {takingPhoto ? (
          <ActivityIndicator color={md3.primary} accessibilityLabel="Abriendo cámara o galería" />
        ) : (
          <>
            <Button
              testID="take-photo"
              variant="tonal"
              label={photoUri ? '📷 Cambiar' : '📷 Cámara'}
              accessibilityLabel={photoUri ? 'Cambiar foto con la cámara' : 'Tomar foto con la cámara'}
              onPress={() => handlePhoto('camera')}
              disabled={busy}
            />
            <Button
              testID="pick-photo"
              variant="tonal"
              label="🖼️ Galería"
              accessibilityLabel="Elegir foto de la galería"
              onPress={() => handlePhoto('gallery')}
              disabled={busy}
            />
          </>
        )}
        {photoUri && (
          <Image testID="photo-preview" source={{ uri: photoUri }} style={styles.preview} accessibilityLabel="Vista previa de la foto adjunta" />
        )}
      </View>
      <View style={styles.actions}>
        <Button
          variant="outlined"
          label="Cancelar"
          hint={editingTask ? 'Descarta los cambios de la tarea' : 'Vuelve a la lista sin guardar'}
          onPress={handleCancel}
          disabled={submitting}
        />
        <Button
          testID="task-submit"
          label={editingTask ? 'Guardar cambios' : 'Agregar tarea'}
          hint={editingTask ? undefined : 'Guarda la tarea con tu ubicación actual si das permiso'}
          onPress={handleSubmit}
          disabled={busy || !title.trim()}
          busy={submitting}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.titleLarge, color: md3.onSurface, marginBottom: spacing.md },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  preview: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: shape.small,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
});
