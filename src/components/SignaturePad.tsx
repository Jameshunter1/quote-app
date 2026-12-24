import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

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
    .map((d) => `<path d="${d}" fill="none" stroke="#111111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`)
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

  return (
    <View style={styles.wrap}>
      <Text style={[styles.caption, { color: theme.text }]}>Customer signs here</Text>
      <View
        style={[styles.pad, { borderColor: theme.border, backgroundColor: '#FFFFFF' }]}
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
          <Text style={[styles.placeholder, { color: theme.textSecondary }]}>Draw the signature with a finger</Text>
        ) : null}
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          {strokes.map((stroke, index) => (
            <Path
              key={index}
              d={strokeToPath(stroke)}
              stroke="#111111"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </View>
      <SecondaryButton
        label="Clear signature"
        icon="refresh-outline"
        onPress={() => {
          strokesRef.current = [];
          setStrokes([]);
          onChange('', false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  caption: { fontSize: 15, fontWeight: '800' },
  pad: {
    height: 220,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  placeholder: {
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '600',
  },
});
