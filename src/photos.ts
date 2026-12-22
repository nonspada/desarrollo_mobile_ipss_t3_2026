import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { safeKey } from './sanitize';

export type PhotoSource = 'camera' | 'gallery';

export type PhotoResult =
  | { status: 'ok'; uri: string }
  | { status: 'denied' | 'blocked' | 'canceled' | 'error' };

// Compressed JPEG at capture time: keeps files small without an extra resize dependency.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, exif: false };

/**
 * Takes a photo (camera) or picks one (gallery) and copies it to
 * documentDirectory/photos/<ownerId>/ so it survives cache cleanup.
 * Never throws: every failure is reported as a status so task creation is never blocked.
 */
export async function capturePhoto(ownerId: string, source: PhotoSource = 'camera'): Promise<PhotoResult> {
  try {
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { status: permission.canAskAgain === false ? 'blocked' : 'denied' };
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
        : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset) return { status: 'canceled' };
    // Web has no document directory: keep the browser's data/blob URI as is.
    if (Platform.OS === 'web') return { status: 'ok', uri: asset.uri };

    const ownerDir = new Directory(Paths.document, 'photos', safeKey(ownerId));
    ownerDir.create({ intermediates: true, idempotent: true });

    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const destination = new File(ownerDir, filename);
    await new File(asset.uri).copy(destination);
    return { status: 'ok', uri: destination.uri };
  } catch {
    return { status: 'error' };
  }
}
