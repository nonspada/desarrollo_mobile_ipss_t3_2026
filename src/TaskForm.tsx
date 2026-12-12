import { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { captureLocation } from './location';
import { colors } from './theme';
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
      <TextInput
        style={styles.input}
        testID="task-title"
        placeholder="Título"
        maxLength={120}
        value={title}
        onChangeText={setTitle}
      />
      <TextInput
        style={[styles.input, styles.multiline]}
        testID="task-description"
        placeholder="Descripción"
        maxLength={1000}
        value={description}
        onChangeText={setDescription}
        multiline
      />
      <View style={styles.photoRow}>
        {takingPhoto ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <>
            <TouchableOpacity testID="take-photo" style={styles.photoButton} onPress={() => handlePhoto('camera')} disabled={busy}>
              <Text style={styles.photoButtonText}>{photoUri ? '📷 Cambiar' : '📷 Cámara'}</Text>
            </TouchableOpacity>
            <TouchableOpacity testID="pick-photo" style={styles.photoButton} onPress={() => handlePhoto('gallery')} disabled={busy}>
              <Text style={styles.photoButtonText}>🖼️ Galería</Text>
            </TouchableOpacity>
          </>
        )}
        {photoUri && <Image testID="photo-preview" source={{ uri: photoUri }} style={styles.preview} />}
      </View>
      <View style={styles.actions}>
        {editingTask && (
          <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={handleCancel}>
            <Text style={styles.buttonText}>Cancelar</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          testID="task-submit"
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={busy}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>{editingTask ? 'Guardar cambios' : 'Agregar tarea'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
    fontSize: 16,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  multiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  photoButton: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  photoButtonText: {
    color: colors.primary,
    fontWeight: '600',
  },
  preview: {
    width: 40,
    height: 40,
    borderRadius: 6,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  cancelButton: {
    backgroundColor: colors.muted,
  },
  buttonText: {
    color: colors.white,
    fontWeight: '600',
  },
});
