import { describe, expect, it } from 'vitest';

import { buildLocalFallbackDraft } from '../src/services/aiDraft';
import type { PriceItem } from '../src/domain/types';

const priceItems: PriceItem[] = [
  {
    id: '1',
    name: 'Journeyperson labour',
    unit: 'hr',
    defaultRateCents: 9500,
    category: 'Labour',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: '2',
    name: 'Roof flashing repair',
    unit: 'lf',
    defaultRateCents: 3200,
    category: 'Roofing',
    createdAt: '',
    updatedAt: '',
  },
];

describe('AI quote draft fallback', () => {
  it('builds an editable local draft from notes, photos, and the price list', () => {
    const draft = buildLocalFallbackDraft({
      notes: 'Need roof flashing repair after the leak',
      photoCount: 3,
      voiceNoteUri: 'file://note.m4a',
      priceItems,
      isOnline: false,
    });

    expect(draft.source).toBe('local-fallback');
    expect(draft.lines.some((line) => line.name === 'Roof flashing repair')).toBe(true);
    expect(draft.lines.some((line) => line.name === 'Journeyperson labour' && line.quantity === 3)).toBe(true);
  });
});
