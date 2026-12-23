import { getAiDraftUrl } from './config';
import type { PriceItem, QuoteDraft, QuoteDraftLine } from '@/domain/types';

export interface QuoteDraftRequest {
  notes: string;
  photoCount: number;
  voiceNoteUri: string | null;
  priceItems: PriceItem[];
  isOnline: boolean;
}

export interface QuoteDraftService {
  generateDraft(request: QuoteDraftRequest): Promise<QuoteDraft>;
}

function keywordLines(notes: string, priceItems: PriceItem[]): QuoteDraftLine[] {
  const haystack = notes.toLowerCase();
  const matches = priceItems.filter((item) => {
    const name = item.name.toLowerCase();
    const category = item.category.toLowerCase();
    return haystack.includes(name) || haystack.split(/\s+/).some((word) => word.length > 3 && name.includes(word)) || haystack.includes(category);
  });
  return matches.slice(0, 6).map((item) => ({
    name: item.name,
    unit: item.unit,
    quantity: 1,
    unitPriceCents: item.defaultRateCents,
    category: item.category,
  }));
}

export function buildLocalFallbackDraft(request: QuoteDraftRequest): QuoteDraft {
  const matched = keywordLines(request.notes, request.priceItems);
  const labour =
    request.priceItems.find((item) => item.name.toLowerCase().includes('journeyperson') && item.unit === 'hr') ??
    request.priceItems.find((item) => item.name.toLowerCase().includes('labour') && item.unit === 'hr');
  const lines: QuoteDraftLine[] = [...matched];

  if (labour && !lines.some((line) => line.name === labour.name)) {
    lines.unshift({
      name: labour.name,
      unit: labour.unit,
      quantity: Math.max(1, request.photoCount),
      unitPriceCents: labour.defaultRateCents,
      category: labour.category,
    });
  }

  if (lines.length === 0) {
    lines.push({
      name: 'On-site extra work',
      unit: 'each',
      quantity: 1,
      unitPriceCents: 0,
      category: 'General',
    });
  }

  const transcript = request.voiceNoteUri
    ? 'Voice note captured on device. No speech-to-text key is configured, so the draft used your typed notes, photos, and saved price list.'
    : 'No voice note was attached. The draft used typed notes, photos, and the saved price list.';

  return {
    source: 'local-fallback',
    transcript,
    notes: request.notes,
    lines,
  };
}

async function callRemoteDraft(request: QuoteDraftRequest): Promise<QuoteDraft> {
  const url = getAiDraftUrl();
  if (!url) {
    throw new Error('AI draft endpoint is not configured');
  }
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      notes: request.notes,
      photoCount: request.photoCount,
      hasVoiceNote: Boolean(request.voiceNoteUri),
      priceItems: request.priceItems.map((item) => ({
        name: item.name,
        unit: item.unit,
        defaultRateCents: item.defaultRateCents,
        category: item.category,
      })),
    }),
  });
  if (!response.ok) {
    throw new Error(`AI draft request failed (${response.status})`);
  }
  const data = (await response.json()) as Partial<QuoteDraft>;
  if (!data.lines || !Array.isArray(data.lines)) {
    throw new Error('AI draft response was missing line items');
  }
  return {
    source: 'remote',
    transcript: data.transcript ?? request.notes,
    notes: data.notes ?? request.notes,
    lines: data.lines,
  };
}

export const quoteDraftService: QuoteDraftService = {
  async generateDraft(request) {
    const canCallRemote = request.isOnline && Boolean(getAiDraftUrl());
    if (!canCallRemote) {
      return buildLocalFallbackDraft(request);
    }
    try {
      return await callRemoteDraft(request);
    } catch {
      return buildLocalFallbackDraft(request);
    }
  },
};
