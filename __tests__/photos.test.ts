jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-file-system', () => {
  const toUri = (part: unknown): string => {
    if (typeof part === 'string') return part;
    if (part && typeof part === 'object' && 'uri' in part && typeof part.uri === 'string') {
      return part.uri;
    }
    throw new Error('mock Directory/File received a part without a string uri');
  };

  class MockDirectory {
    uri: string;
    createOptions: unknown;
    constructor(...parts: unknown[]) {
      this.uri = parts.map(toUri).join('/');
    }
    create(options: unknown) {
      this.createOptions = options;
    }
  }

  class MockFile {
    uri: string;
    constructor(...parts: unknown[]) {
      this.uri = parts.map(toUri).join('/');
    }
    copy = jest.fn(async () => undefined);
  }

  return {
    Directory: MockDirectory,
    File: MockFile,
    Paths: { document: 'file://document' },
  };
});

import * as FileSystem from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { capturePhoto } from '../src/photos';

const cameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const launchCamera = ImagePicker.launchCameraAsync as jest.Mock;
const galleryPermission = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const launchGallery = ImagePicker.launchImageLibraryAsync as jest.Mock;
const photoAsset = { canceled: false, assets: [{ uri: 'file://cache/tmp-photo.jpg' }] };

beforeEach(() => {
  jest.restoreAllMocks();
  [cameraPermission, launchCamera, galleryPermission, launchGallery].forEach((mock) => mock.mockReset());
});

describe('capturePhoto', () => {
  it('returns denied without opening the camera when permission is refused', async () => {
    cameraPermission.mockResolvedValue({ granted: false, canAskAgain: true });

    expect(await capturePhoto('user-1')).toEqual({ status: 'denied' });
    expect(launchCamera).not.toHaveBeenCalled();
  });

  it('returns blocked when the OS will not ask again', async () => {
    cameraPermission.mockResolvedValue({ granted: false, canAskAgain: false });

    expect(await capturePhoto('user-1')).toEqual({ status: 'blocked' });
  });

  it('returns canceled when the user cancels', async () => {
    cameraPermission.mockResolvedValue({ granted: true });
    launchCamera.mockResolvedValue({ canceled: true, assets: null });

    expect(await capturePhoto('user-1')).toEqual({ status: 'canceled' });
  });

  it('copies the photo to a persistent path namespaced by owner, compressed', async () => {
    cameraPermission.mockResolvedValue({ granted: true });
    launchCamera.mockResolvedValue(photoAsset);

    const result = await capturePhoto('user-1');

    expect(result.status).toBe('ok');
    expect(result.status === 'ok' && result.uri).toMatch(/^file:\/\/document\/photos\/user-1\/.+\.jpg$/);
    expect(launchCamera).toHaveBeenCalledWith(expect.objectContaining({ quality: 0.5 }));
  });

  it('uses the gallery when requested (fallback without camera)', async () => {
    galleryPermission.mockResolvedValue({ granted: true });
    launchGallery.mockResolvedValue(photoAsset);

    const result = await capturePhoto('user-1', 'gallery');

    expect(result.status).toBe('ok');
    expect(cameraPermission).not.toHaveBeenCalled();
    expect(launchCamera).not.toHaveBeenCalled();
  });

  it('never throws if the filesystem fails: returns error', async () => {
    cameraPermission.mockResolvedValue({ granted: true });
    launchCamera.mockResolvedValue(photoAsset);
    jest.spyOn(FileSystem.Directory.prototype, 'create').mockImplementation(() => {
      throw new Error('disk full');
    });

    expect(await capturePhoto('user-1')).toEqual({ status: 'error' });
  });
});
