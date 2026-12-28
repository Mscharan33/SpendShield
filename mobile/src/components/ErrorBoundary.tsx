import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale as TouchableOpacity } from './motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme';
import { formStyles } from './ui';

/** Shows a retry screen instead of a blank app when rendering throws. */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.wrap}>
        <Ionicons name="alert-circle-outline" size={44} color={Colors.primary} />
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.body}>Your saved data is still on this device.</Text>
        <Text style={styles.detail} numberOfLines={3}>
          {this.state.error.message}
        </Text>
        <TouchableOpacity
          onPress={() => this.setState({ error: null })}
          style={[formStyles.primaryBtn, { alignSelf: 'stretch' }]}
        >
          <Text style={formStyles.primaryBtnText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 32,
    backgroundColor: Colors.canvas,
  },
  title: { fontSize: 18, fontWeight: '700', color: Colors.ink },
  body: { fontSize: 13.5, color: Colors.muted, textAlign: 'center' },
  detail: { fontSize: 11, color: Colors.mutedLight, textAlign: 'center', marginBottom: 8 },
});
