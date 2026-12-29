import React from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Colors } from '../theme';

/** Width of the phone column on a wide web page. Sheets and modals use the same cap. */
export const PHONE_COLUMN_WIDTH = 430;

/**
 * On a wide web page (a laptop browser) the app is shown as one centred phone-sized column,
 * so the live demo looks the way it does on a phone. On a real phone, or a narrow browser,
 * it fills the screen and this component does nothing.
 */
export function WebFrame({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width <= PHONE_COLUMN_WIDTH + 40) return <>{children}</>;
  return (
    <View style={styles.backdrop}>
      <View style={styles.side}>
        <Text style={styles.badge}>Live demo · built for phones</Text>
      </View>
      <View style={styles.phone}>{children}</View>
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: '#DCE4F5',
  },
  side: { flex: 1, padding: 24, alignItems: 'flex-end' },
  badge: {
    color: Colors.primaryDark,
    fontWeight: '700',
    fontSize: 12.5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  phone: {
    width: PHONE_COLUMN_WIDTH,
    maxWidth: '100%',
    overflow: 'hidden',
    backgroundColor: Colors.canvas,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#C7D2EA',
  },
});
