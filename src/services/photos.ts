import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { createId } from '@/domain/ids';

async function ensureDir(name: string): Promise<Directory> {
  const directory = new Directory(Paths.document, name);
  if (!directory.exists) {
    directory.create();
  }
  return directory;
}

export async function persistLocalFile(sourceUri: string, folder: string, extension: string): Promise<string> {
  if (Platform.OS === 'web') {
    return sourceUri;
  }
  const directory = await ensureDir(folder);
  const destination = new File(directory, `${createId()}.${extension}`);
  const source = new File(sourceUri);
  await source.copy(destination);
  return destination.uri;
}

export async function readFileBase64(uri: string): Promise<string | null> {
  try {
    if (uri.startsWith('data:')) {
      const comma = uri.indexOf(',');
      return comma >= 0 ? uri.slice(comma + 1) : null;
    }
    const file = new File(uri);
    if (!file.exists) {
      return null;
    }
    return await file.base64();
  } catch {
    return null;
  }
}

export async function pickFromLibrary(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Photo library permission is required to attach job photos.');
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
  });
  if (result.canceled || !result.assets[0]) {
    return null;
  }
  return persistLocalFile(result.assets[0].uri, 'photos', 'jpg');
}

export async function takePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Camera permission is required to capture job-site photos.');
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.7,
  });
  if (result.canceled || !result.assets[0]) {
    return null;
  }
  return persistLocalFile(result.assets[0].uri, 'photos', 'jpg');
}

export function guessImageMime(uri: string): string {
  if (uri.endsWith('.png') || uri.includes('image/png')) {
    return 'image/png';
  }
  return 'image/jpeg';
}
