import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const red = channel(Number.parseInt(value.slice(0, 2), 16));
  const green = channel(Number.parseInt(value.slice(2, 4), 16));
  const blue = channel(Number.parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(a: string, b: string): number {
  const first = luminance(a);
  const second = luminance(b);
  const [hi, lo] = first > second ? [first, second] : [second, first];
  return (hi + 0.05) / (lo + 0.05);
}

function lightColor(theme: string, name: string): string {
  const lightBlock = theme.split('dark:')[0] ?? theme;
  const match = lightBlock.match(new RegExp(`${name}: '(#[0-9A-Fa-f]{6})'`));
  if (!match?.[1]) {
    throw new Error(`Missing light color ${name}`);
  }
  return match[1];
}

describe('light theme contrast', () => {
  const theme = readFileSync(new URL('../src/constants/theme.ts', import.meta.url), 'utf8');
  const text = lightColor(theme, 'text');
  const textSecondary = lightColor(theme, 'textSecondary');
  const cardFrom = lightColor(theme, 'cardFrom');
  const cardTo = lightColor(theme, 'cardTo');
  const canvas = [lightColor(theme, 'canvasTop'), lightColor(theme, 'canvasMid'), lightColor(theme, 'canvasBottom')];

  it('keeps white cards distinct from the blue canvas', () => {
    for (const stop of canvas) {
      expect(contrast(cardFrom, stop)).toBeGreaterThanOrEqual(3);
      expect(contrast(cardTo, stop)).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps canvas labels readable', () => {
    for (const stop of canvas) {
      expect(contrast(text, stop)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textSecondary, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps primary actions readable', () => {
    expect(contrast('#FFFFFF', lightColor(theme, 'ctaFrom'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#FFFFFF', lightColor(theme, 'ctaTo'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(text, cardFrom)).toBeGreaterThanOrEqual(4.5);
  });
});
