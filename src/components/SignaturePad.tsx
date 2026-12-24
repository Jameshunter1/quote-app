import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { SecondaryButton } from './ui';

type Point = { x: number; y: number };

function strokeToPath(points: Point[]): string {
  if (points.length === 0) {
    return '';
  }
  const [first, ...rest] = points;
  return `M ${first.x} ${first.y} ` + rest.map((point) => `L ${point.x} ${point.y}`).join(' ');
}

export function strokesToSvg(strokes: Point[][], width: number, height: number): string {
  const paths = strokes
    .map((stroke) => strokeToPath(stroke))
    .filter(Boolean)
    .map((d) => `<path d="${d}" fill="none" stroke="#0B1F3A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${paths}</svg>`;
}

export function SignaturePad({
  onChange,
}: {
  onChange: (svg: string, hasInk: boolean) => void;
}) {
  const theme = useTheme();
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const sizeRef = useRef({ width: 320, height: 180 });
  const strokesRef = useRef<Point[][]>([]);

  function publish(next: Point[][], hasInk: boolean) {
    onChange(strokesToSvg(next, sizeRef.current.width, sizeRef.current.height), hasInk);
  }

  function replace(next: Point[][]) {
    strokesRef.current = next;
    setStrokes(next);
    publish(next, next.some((stroke) => stroke.length > 1));
  }

  return (
    <View style={styles.wrap}>
      <Text style={[styles.caption, { color: theme.text }]}>Customer signs here</Text>
      <View
        accessibilityLabel="Customer signature pad"
        accessibilityHint="Draw the customer signature above the line"
        style={[styles.pad, { borderColor: theme.accent, backgroundColor: theme.cardFrom }]}
        onLayout={(event) => {
          sizeRef.current = {
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          };
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => {
          const next = [...strokesRef.current, [{ x: event.nativeEvent.locationX, y: event.nativeEvent.locationY }]];
          strokesRef.current = next;
          setStrokes(next);
        }}
        onResponderMove={(event) => {
          const current = strokesRef.current;
          if (current.length === 0) {
            return;
          }
          const last = current[current.length - 1];
          const next = [
            ...current.slice(0, -1),
            [...last, { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY }],
          ];
          strokesRef.current = next;
          setStrokes(next);
          publish(next, true);
        }}
        onResponderRelease={() => {
          publish(
            strokesRef.current,
            strokesRef.current.some((stroke) => stroke.length > 1),
          );
        }}>
        {strokes.length === 0 ? (
          <Text style={[styles.placeholder, { color: theme.textSecondary }]}>Sign above the line</Text>
        ) : null}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Line x1="24" y1="78%" x2="92%" y2="78%" stroke={theme.borderStrong} strokeWidth="1.5" />
          {strokes.map((stroke, index) => (
            <Path
              key={index}
              d={strokeToPath(stroke)}
              stroke="#0B1F3A"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </View>
      <View style={styles.actions}>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label="Undo stroke"
            icon="arrow-undo-outline"
            disabled={strokes.length === 0}
            onPress={() => replace(strokesRef.current.slice(0, -1))}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label="Clear"
            icon="refresh-outline"
            disabled={strokes.length === 0}
            onPress={() => replace([])}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  caption: { fontSize: 15, fontWeight: '800' },
  pad: {
    height: 132,
    borderWidth: 1.5,
    borderRadius: 16,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  placeholder: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
  actions: { flexDirection: 'row', gap: 8 },
});
