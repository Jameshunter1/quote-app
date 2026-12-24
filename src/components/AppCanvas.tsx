import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

export function AppCanvas({ children }: { children?: ReactNode }) {
  const theme = useTheme();
  const glowId = `canvasGlow${useId().replace(/:/g, '')}`;

  const layers = (
    <>
      <LinearGradient
        colors={[theme.canvasTop, theme.canvasMid, theme.canvasBottom]}
        locations={[0, 0.42, 1]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.88, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="0%" rx="78%" ry="38%">
            <Stop offset="0%" stopColor={theme.canvasGlow} stopOpacity="0.42" />
            <Stop offset="100%" stopColor={theme.canvasGlow} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${glowId})`} />
      </Svg>
      <LinearGradient
        colors={['rgba(255,255,255,0.28)', 'transparent']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.28 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
    </>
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
