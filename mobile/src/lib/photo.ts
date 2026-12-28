import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';

export type PhotoSource = 'library' | 'camera';

/**
 * Lets the user pick or take a square profile picture.
 * Returns an address that stays valid after the app restarts, or null if they backed out.
 * Throws an Error with a user-friendly message when permission is refused.
 */
export async function pickProfilePhoto(source: PhotoSource): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.5,
    base64: Platform.OS === 'web',
  };

  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in your phone settings to take a photo.');
  } else if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('Allow photo access in your phone settings to choose a picture.');
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];
  if (Platform.OS === 'web') {
    // Blob addresses vanish on reload, so keep the picture itself.
    return asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
  }
  // The picker's cache can be cleared by the system, so keep a copy in the app's own folder.
  const dest = `${FileSystem.documentDirectory}profile-${Date.now()}.jpg`;
  await FileSystem.copyAsync({ from: asset.uri, to: dest });
  return dest;
}

/** Deletes a picture saved by pickProfilePhoto. Safe to call with anything. */
export async function deleteProfilePhoto(uri?: string) {
  if (!uri || Platform.OS === 'web' || !uri.startsWith(FileSystem.documentDirectory ?? '##')) return;
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
}
