import { Alert, Linking, Platform } from 'react-native';

const LABELS = { camera: 'la cámara', gallery: 'la galería', location: 'la ubicación' } as const;

/** Explains a denied permission and offers a shortcut to the OS settings (native only). */
export function showPermissionAlert(kind: keyof typeof LABELS): void {
  if (Platform.OS === 'web') {
    Alert.alert('Permiso requerido', `No tenemos acceso a ${LABELS[kind]}. Habilítalo en los permisos del sitio de tu navegador.`, [
      { text: 'Entendido' },
    ]);
    return;
  }
  Alert.alert(
    'Permiso requerido',
    `No tenemos acceso a ${LABELS[kind]}. Puedes habilitarlo desde la configuración del dispositivo.`,
    [
      { text: 'Ahora no', style: 'cancel' },
      { text: 'Abrir ajustes', onPress: () => void Linking.openSettings() },
    ]
  );
}
