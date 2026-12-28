import { Platform } from 'react-native';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';

/** Sarvam's speech-to-text REST endpoint accepts at most 30 seconds of audio. */
export const MAX_RECORDING_MS = 29000;

export async function startRecording(): Promise<Audio.Recording> {
  const permission = await Audio.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Allow microphone access to add entries by voice.');
  }
  await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
  const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
  return recording;
}

/** Stops the recording and returns where the audio was saved. */
export async function stopRecording(recording: Audio.Recording): Promise<string> {
  try {
    await recording.stopAndUnloadAsync();
  } finally {
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true }).catch(() => {});
  }
  const uri = recording.getURI();
  if (!uri) throw new Error('Nothing was recorded. Please try again.');
  return uri;
}

/** Plays base64 MP3 audio. Call unloadAsync on the result to stop it. */
export async function playBase64Mp3(base64: string, onFinish: () => void): Promise<Audio.Sound> {
  // Without this iPhones stay silent when the ring switch is off, or play quietly after recording.
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true }).catch(() => {});
  let uri = `data:audio/mp3;base64,${base64}`;
  if (Platform.OS !== 'web') {
    // Native players are unreliable with data URIs, so play from a cache file.
    uri = `${FileSystem.cacheDirectory}coach-reply.mp3`;
    await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  }
  const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: true });
  sound.setOnPlaybackStatusUpdate((status) => {
    if (status.isLoaded && status.didJustFinish) onFinish();
  });
  return sound;
}
