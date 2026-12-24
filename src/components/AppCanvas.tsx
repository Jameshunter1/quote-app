import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '@/hooks/use-theme';

export function AppCanvas({ children }: { children?: ReactNode }) {
  const theme = useTheme();

  const layers = (
    <LinearGradient
      colors={[theme.canvasTop, theme.canvasMid, theme.canvasBottom]}
      locations={[0, 0.42, 1]}
      start={{ x: 0.12, y: 0 }}
      end={{ x: 0.88, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );

  if (!children) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {layers}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {layers}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
